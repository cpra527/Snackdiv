import crypto from 'node:crypto';
import express, { type Express, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  decryptSecret,
  encryptSecret,
  evaluatePasswordStrength,
  generateNumericOtp,
  generateOpaqueToken,
  hashPassword,
  isValidUsername,
  normalizeEmail,
  normalizeRecoveryCode,
  normalizeUsername,
  sha256Hex,
  timingSafeEqualHex,
  verifyPassword,
} from './crypto.ts';
import {
  getSupportEmail,
  isGmailConfigured,
  isSenderConfigured,
  sendMagicLinkEmail,
  sendPasswordResetEmail,
  sendVerificationOtpEmail,
} from './emailSender.ts';
import {
  beginOAuthAuthorization,
  consumeOAuthState,
  exchangeOAuthCodeForProfile,
  isGitHubOAuthConfigured,
  isGoogleOAuthConfigured,
  OAUTH_STATE_COOKIE,
  renderOAuthPopupResultHtml,
  type OAuthProvider,
} from './oauth.ts';
import {
  createPasskeyAuthenticationOptions,
  createPasskeyRegistrationOptions,
  getAllowedOrigins,
  getAppBaseUrl,
  verifyPasskeyAuthentication,
  verifyPasskeyRegistration,
} from './passkeys.ts';
import { consumeRateLimit, getLockoutDurationMinutes } from './rateLimit.ts';
import {
  detectSuspiciousLogin,
  extractClientMeta,
  getClientIp,
  notifySuspiciousLoginAsync,
  recordLoginHistory,
  recordSecurityEvent,
} from './security.ts';
import { mutateAuthDb, readAuthDb, toPublicUser } from './store.ts';
import {
  createRecoveryCodeRecords,
  createTotpEnrollment,
  verifyTotpCode,
} from './totp.ts';
import type {
  AuthDatabase,
  AuthProviderName,
  SessionRecord,
  SessionStage,
  UserRecord,
} from './types.ts';

export const AUTH_SESSION_COOKIE = 'pendiv_auth_session';
export const AUTH_SNAPSHOT_COOKIE = 'pendiv_auth_snap';
export const TRUSTED_DEVICE_COOKIE = 'pendiv_trusted_device';
const PASSKEY_CHALLENGE_COOKIE = 'pendiv_pk_sid';

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const PENDING_SESSION_TTL_MS = 1000 * 60 * 20; // 20 minutes
const TRUSTED_DEVICE_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const OTP_TTL_MS = 1000 * 60 * 10; // 10 minutes
const RESET_TTL_MS = 1000 * 60 * 30; // 30 minutes
const MAGIC_TTL_MS = 1000 * 60 * 15; // 15 minutes

interface SessionCookieSnapshot {
  tokenHash: string;
  session: SessionRecord;
  user: {
    id: string;
    fullName: string;
    username: string;
    displayUsername: string;
    email: string;
    avatarUrl: string | null;
    role: 'member' | 'admin';
    emailVerified: boolean;
    emailVerifiedAt: string | null;
    acceptedTermsAt: string | null;
    acceptedPrivacyAt: string | null;
    lastLoginAt: string | null;
    createdAt: string;
    updatedAt: string;
  };
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

function setAuthCookie(
  res: Response,
  rawToken: string,
  ttlMs: number,
  snapshot?: { session: SessionRecord; user: UserRecord }
): void {
  res.cookie(AUTH_SESSION_COOKIE, rawToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
    maxAge: ttlMs,
  });
  if (snapshot) {
    const payload: SessionCookieSnapshot = {
      tokenHash: snapshot.session.tokenHash,
      session: snapshot.session,
      user: {
        id: snapshot.user.id,
        fullName: snapshot.user.fullName,
        username: snapshot.user.username,
        displayUsername: snapshot.user.displayUsername,
        email: snapshot.user.email,
        avatarUrl: snapshot.user.avatarUrl,
        role: snapshot.user.role,
        emailVerified: snapshot.user.emailVerified,
        emailVerifiedAt: snapshot.user.emailVerifiedAt,
        acceptedTermsAt: snapshot.user.acceptedTermsAt,
        acceptedPrivacyAt: snapshot.user.acceptedPrivacyAt,
        lastLoginAt: snapshot.user.lastLoginAt,
        createdAt: snapshot.user.createdAt,
        updatedAt: snapshot.user.updatedAt,
      },
    };
    res.cookie(AUTH_SNAPSHOT_COOKIE, encryptSecret(JSON.stringify(payload)), {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
      maxAge: ttlMs,
    });
  }
}

function clearAuthCookie(res: Response): void {
  const opts = {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    partitioned: true,
    path: '/',
  };
  res.clearCookie(AUTH_SESSION_COOKIE, opts);
  res.clearCookie(AUTH_SNAPSHOT_COOKIE, opts);
}

function setTrustedDeviceCookie(res: Response, rawToken: string): void {
  res.cookie(TRUSTED_DEVICE_COOKIE, rawToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
    maxAge: TRUSTED_DEVICE_TTL_MS,
  });
}

function clearTrustedDeviceCookie(res: Response): void {
  res.clearCookie(TRUSTED_DEVICE_COOKIE, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  });
}

function validateCsrfOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.headers.host;
  if (origin) {
    try {
      const originUrl = new URL(origin);
      const allowedHost = host?.toLowerCase();
      if (allowedHost && originUrl.host.toLowerCase() === allowedHost) {
        return true;
      }
      if (getAllowedOrigins().includes(originUrl.origin)) {
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }
  // Allow same-origin requests without Origin header only when explicit custom header is present
  const xrw = req.headers['x-requested-with'];
  return xrw === 'Pendiv' || xrw === 'Snackdiv';
}

function findSessionFromReq(
  db: AuthDatabase,
  req: Request
): { session: SessionRecord; user: UserRecord; expired?: false } | { expired: true } | null {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[AUTH_SESSION_COOKIE];
  if (!rawToken) return null;
  const hash = sha256Hex(rawToken);
  const session = db.sessions.find((s) => s.tokenHash === hash);
  if (session) {
    if (session.revokedAt) return { expired: true };
    if (new Date(session.expiresAt).getTime() <= Date.now()) return { expired: true };
    const user = db.users.find((u) => u.id === session.userId);
    if (!user) return { expired: true };
    return { session, user };
  }

  // Fallback to encrypted companion session cookie on cold serverless instances
  const snapCookie = cookies[AUTH_SNAPSHOT_COOKIE];
  if (snapCookie) {
    const decrypted = decryptSecret(snapCookie);
    if (decrypted) {
      try {
        const snap = JSON.parse(decrypted) as Partial<SessionCookieSnapshot>;
        if (
          snap &&
          typeof snap.tokenHash === 'string' &&
          timingSafeEqualHex(snap.tokenHash, hash) &&
          snap.session &&
          snap.user &&
          new Date(snap.session.expiresAt).getTime() > Date.now() &&
          !snap.session.revokedAt
        ) {
          let user = db.users.find((u) => u.id === snap.user!.id);
          if (!user) {
            user = {
              ...snap.user,
              failedLoginAttempts: 0,
              lockedUntil: null,
            };
            db.users.push(user);
          }
          const hydratedSession: SessionRecord = { ...snap.session };
          db.sessions.unshift(hydratedSession);
          return { session: hydratedSession, user };
        }
      } catch {
        // invalid snapshot
      }
    }
  }

  return { expired: true };
}

function isTrustedDeviceValid(db: AuthDatabase, req: Request, userId: string): string | null {
  const cookies = parseCookies(req.headers.cookie);
  const raw = cookies[TRUSTED_DEVICE_COOKIE];
  if (!raw) return null;
  const hash = sha256Hex(raw);
  const match = db.trustedDevices.find(
    (d) =>
      d.userId === userId &&
      d.tokenHash === hash &&
      !d.revokedAt &&
      new Date(d.expiresAt).getTime() > Date.now()
  );
  return match ? match.id : null;
}

function createSessionInDb(
  db: AuthDatabase,
  params: {
    userId: string;
    stage: SessionStage;
    authMethod: AuthProviderName;
    pendingReason?: SessionRecord['pendingReason'];
    req: Request;
  }
): { rawToken: string; session: SessionRecord; ttlMs: number } {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = sha256Hex(rawToken);
  const meta = extractClientMeta(params.req);
  const now = Date.now();
  const ttlMs = params.stage === 'authenticated' ? SESSION_TTL_MS : PENDING_SESSION_TTL_MS;
  const session: SessionRecord = {
    id: `sess-${crypto.randomUUID()}`,
    userId: params.userId,
    tokenHash,
    stage: params.stage,
    authMethod: params.authMethod,
    pendingReason: params.pendingReason,
    deviceLabel: meta.deviceLabel,
    browser: meta.browser,
    os: meta.os,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    createdAt: new Date(now).toISOString(),
    lastActiveAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttlMs).toISOString(),
    revokedAt: null,
  };
  db.sessions.unshift(session);
  return { rawToken, session, ttlMs };
}

function createOtpInDb(
  db: AuthDatabase,
  params: {
    userId: string;
    email: string;
    purpose: 'email_verify' | 'login_otp' | 'mfa_email_fallback' | 'account_recovery';
  }
): string {
  const code = generateNumericOtp(6);
  const now = Date.now();
  // Invalidate previous unconsumed codes for same user & purpose
  for (const existing of db.verificationTokens) {
    if (
      existing.userId === params.userId &&
      existing.purpose === params.purpose &&
      !existing.consumedAt
    ) {
      existing.consumedAt = new Date(now).toISOString();
    }
  }
  db.verificationTokens.unshift({
    id: `vt-${crypto.randomUUID()}`,
    userId: params.userId,
    email: params.email,
    purpose: params.purpose,
    codeHash: sha256Hex(code),
    attempts: 0,
    maxAttempts: 5,
    expiresAt: new Date(now + OTP_TTL_MS).toISOString(),
    consumedAt: null,
    createdAt: new Date(now).toISOString(),
  });
  return code;
}

function sanitizeUniqueUsername(db: AuthDatabase, base: string): { lower: string; display: string } {
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 22) || 'member';
  const baseLower = cleaned.toLowerCase();
  let candidate = baseLower;
  let display = cleaned;
  let suffix = 1;
  while (db.users.some((u) => u.username === candidate)) {
    suffix += 1;
    const tag = String(suffix);
    candidate = `${baseLower.slice(0, 22 - tag.length)}${tag}`;
    display = `${cleaned.slice(0, 22 - tag.length)}${tag}`;
  }
  return { lower: candidate, display };
}

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter your full name').max(100),
    username: z.string().trim().min(3, 'Username must be at least 3 characters').max(30),
    email: z.string().trim().email('Enter a valid email address').max(160),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string().min(8).max(128),
    acceptTerms: z.literal(true, { message: 'Accept the Terms of Service to continue' }),
    acceptPrivacy: z.literal(true, { message: 'Accept the Privacy Policy to continue' }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const loginSchema = z
  .object({
    email: z.string().trim().email('Enter a valid email address').max(160).optional(),
    username: z.string().trim().min(1, 'Enter your username').max(30).optional(),
    identifier: z.string().trim().min(1, 'Enter your email or username').max(160).optional(),
    password: z.string().min(1, 'Enter your password').max(128),
  })
  .refine((d) => Boolean((d.email && d.username) || d.identifier), {
    message: 'Enter your email, username, and password.',
    path: ['email'],
  });

const otpVerifySchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
});

const mfaVerifySchema = z.object({
  mode: z.enum(['totp', 'email', 'recovery']),
  code: z.string().trim().min(6).max(32),
  trustDevice: z.boolean().optional(),
});

const resetPasswordSchema = z
  .object({
    token: z.string().trim().optional(),
    email: z.string().trim().email().optional(),
    code: z.string().trim().optional(),
    newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string().min(8).max(128),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export function mountAuthRoutes(app: Express): void {
  const router = express.Router();

  // Security headers for auth responses
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // CSRF check for all state-changing auth endpoints
  router.use((req, res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      if (!validateCsrfOrigin(req)) {
        const ip = getClientIp(req);
        void mutateAuthDb((db) => {
          recordSecurityEvent(db, {
            userId: null,
            type: 'auth.csrf_rejected',
            severity: 'warning',
            message: `Blocked ${req.method} ${req.path} due to invalid request origin.`,
            ipAddress: ip,
          });
        }).catch(() => undefined);
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }
    }
    next();
  });

  router.get('/capabilities', (req, res) => {
    const gmailConfigured = isGmailConfigured();
    res.json({
      senderConfigured: gmailConfigured,
      gmailConfigured,
      supportEmail: getSupportEmail(),
      googleConfigured: isGoogleOAuthConfigured(),
      githubConfigured: isGitHubOAuthConfigured(),
      passkeysSupported: true,
      appUrl: getAppBaseUrl(req),
    });
  });

  router.get('/me', (req, res) => {
    const db = readAuthDb();
    const resolved = findSessionFromReq(db, req);
    if (!resolved) {
      res.json({ authenticated: false, stage: null, user: null, expired: false });
      return;
    }
    if ('expired' in resolved) {
      clearAuthCookie(res);
      res.json({ authenticated: false, stage: null, user: null, expired: true });
      return;
    }

    const { session, user } = resolved;
    res.json({
      authenticated: session.stage === 'authenticated',
      stage: session.stage,
      pendingReason: session.pendingReason ?? null,
      sessionId: session.id,
      user: toPublicUser(db, user),
      expired: false,
    });
  });

  router.get('/username-availability', async (req, res) => {
    const ip = getClientIp(req);
    const rl = await consumeRateLimit(`uname:${ip}`, 40, 60);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Too many requests. Try again shortly.' });
      return;
    }

    const raw = typeof req.query.username === 'string' ? req.query.username : '';
    const normalized = normalizeUsername(raw);
    if (!isValidUsername(normalized)) {
      res.json({
        available: false,
        valid: false,
        message: 'Use 3–30 letters, numbers, dots, underscores, or hyphens.',
      });
      return;
    }
    const db = readAuthDb();
    const taken = db.users.some((u) => u.username === normalized);
    res.json({
      available: !taken,
      valid: true,
      message: taken ? 'Username is already taken.' : 'Username is available.',
    });
  });

  router.post('/register', async (req, res) => {
    const ip = getClientIp(req);
    const rl = await consumeRateLimit(`register:${ip}`, 10, 300);
    if (!rl.allowed) {
      res.status(429).json({
        error: `Too many signup attempts. Please wait ${rl.retryAfterSeconds}s.`,
      });
      return;
    }

    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please check your registration details.',
      });
      return;
    }

    const { fullName, password } = parsed.data;
    const email = normalizeEmail(parsed.data.email);
    const username = normalizeUsername(parsed.data.username);

    if (!isValidUsername(username)) {
      res.status(400).json({
        error: 'Username must be 3–30 characters using letters, numbers, dots, underscores, or hyphens.',
      });
      return;
    }

    const strength = evaluatePasswordStrength(password);
    if (strength.score < 2) {
      res.status(400).json({
        error: strength.feedback[0] || 'Choose a stronger password.',
      });
      return;
    }

    const passwordHash = await hashPassword(password);
    const nowIso = new Date().toISOString();

    const outcome = await mutateAuthDb((db) => {
      if (db.users.some((u) => u.email === email)) {
        return { error: 'An account with this email already exists.', status: 409 as const };
      }
      if (db.users.some((u) => u.username === username)) {
        return { error: 'This username is already taken.', status: 409 as const };
      }

      const user: UserRecord = {
        id: `usr-${crypto.randomUUID()}`,
        fullName,
        username,
        displayUsername: parsed.data.username.trim(),
        email,
        avatarUrl: null,
        role: 'member',
        emailVerified: true,
        emailVerifiedAt: nowIso,
        acceptedTermsAt: nowIso,
        acceptedPrivacyAt: nowIso,
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      db.users.push(user);
      db.credentials.push({
        id: `cred-${crypto.randomUUID()}`,
        userId: user.id,
        passwordHash,
        algorithm: 'argon2id',
        updatedAt: nowIso,
      });

      const created = createSessionInDb(db, {
        userId: user.id,
        stage: 'authenticated',
        authMethod: 'password',
        req,
      });

      recordLoginHistory(db, {
        userId: user.id,
        emailAttempted: user.email,
        method: 'password',
        success: true,
        reason: 'Account created',
        meta: extractClientMeta(req),
      });

      recordSecurityEvent(db, {
        userId: user.id,
        type: 'user.registered',
        message: 'New account created with Argon2id password protection.',
        ipAddress: ip,
      });

      return {
        status: 201 as const,
        user: toPublicUser(db, user),
        rawUser: user,
        session: created.session,
        sessionToken: created.rawToken,
        sessionTtl: created.ttlMs,
      };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    setAuthCookie(res, outcome.sessionToken, outcome.sessionTtl, {
      session: outcome.session,
      user: outcome.rawUser,
    });

    res.status(201).json({
      authenticated: true,
      stage: 'authenticated',
      pendingReason: null,
      user: outcome.user,
      emailDelivery: null,
    });
  });

  router.post('/verify-email', async (req, res) => {
    const ip = getClientIp(req);
    const rl = await consumeRateLimit(`verify:${ip}`, 15, 300);
    if (!rl.allowed) {
      res.status(429).json({ error: `Too many verification attempts. Wait ${rl.retryAfterSeconds}s.` });
      return;
    }

    const parsed = otpVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Enter the 6-digit code.' });
      return;
    }

    const candidateHash = sha256Hex(parsed.data.code);

    const outcome = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved) {
        return { error: 'Verification session expired. Sign in again to request a new code.', status: 401 as const };
      }
      const { session, user } = resolved;
      const token = db.verificationTokens.find(
        (t) =>
          t.userId === user.id &&
          (t.purpose === 'email_verify' || t.purpose === 'login_otp') &&
          !t.consumedAt
      );
      if (!token) {
        return { error: 'No active verification code found. Request a new code.', status: 400 as const };
      }
      if (new Date(token.expiresAt).getTime() <= Date.now()) {
        token.consumedAt = new Date().toISOString();
        return { error: 'That code has expired. Request a fresh one.', status: 400 as const };
      }
      if (token.attempts >= token.maxAttempts) {
        token.consumedAt = new Date().toISOString();
        return { error: 'Too many invalid attempts. Request a new code.', status: 429 as const };
      }

      if (!timingSafeEqualHex(token.codeHash, candidateHash)) {
        token.attempts += 1;
        recordSecurityEvent(db, {
          userId: user.id,
          type: 'auth.mfa_failed',
          severity: 'warning',
          message: 'Incorrect email verification code submitted.',
          ipAddress: ip,
        });
        return {
          error: `Incorrect code. ${Math.max(0, token.maxAttempts - token.attempts)} attempts remaining.`,
          status: 400 as const,
        };
      }

      const nowIso = new Date().toISOString();
      token.consumedAt = nowIso;
      if (!user.emailVerified) {
        user.emailVerified = true;
        user.emailVerifiedAt = nowIso;
      }
      user.lastLoginAt = nowIso;
      user.updatedAt = nowIso;

      // Upgrade to full authenticated session (rotate session token!)
      session.revokedAt = nowIso;
      const upgraded = createSessionInDb(db, {
        userId: user.id,
        stage: 'authenticated',
        authMethod: session.authMethod,
        req,
      });

      const meta = extractClientMeta(req);
      const suspicious = detectSuspiciousLogin(db, user.id, meta);
      recordLoginHistory(db, {
        userId: user.id,
        emailAttempted: user.email,
        method: session.authMethod,
        success: true,
        suspicious,
        meta,
      });
      recordSecurityEvent(db, {
        userId: user.id,
        type: token.purpose === 'email_verify' ? 'user.email_verified' : 'auth.login_success',
        message:
          token.purpose === 'email_verify'
            ? 'Email address verified and session activated.'
            : 'Email sign-in verification code accepted.',
        ipAddress: ip,
      });

      return {
        status: 200 as const,
        user: toPublicUser(db, user),
        rawUser: user,
        session: upgraded.session,
        rawToken: upgraded.rawToken,
        ttlMs: upgraded.ttlMs,
        suspicious,
        meta,
        authMethod: session.authMethod,
      };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    setAuthCookie(res, outcome.rawToken, outcome.ttlMs, {
      session: outcome.session,
      user: outcome.rawUser,
    });
    if (outcome.suspicious) {
      notifySuspiciousLoginAsync(outcome.rawUser, outcome.meta, outcome.authMethod);
    }

    res.json({
      authenticated: true,
      stage: 'authenticated',
      user: outcome.user,
    });
  });

  router.post('/resend-code', async (req, res) => {
    const ip = getClientIp(req);
    const rl = await consumeRateLimit(`resend:${ip}`, 6, 300);
    if (!rl.allowed) {
      res.status(429).json({
        error: `Please wait ${rl.retryAfterSeconds}s before requesting another code.`,
      });
      return;
    }

    const dbRes = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved) {
        return { error: 'Session expired. Please sign in again.', status: 401 as const };
      }
      const { session, user } = resolved;
      const purpose: 'email_verify' | 'login_otp' | 'mfa_email_fallback' =
        session.pendingReason === 'email_verification'
          ? 'email_verify'
          : session.pendingReason === 'totp'
          ? 'mfa_email_fallback'
          : 'login_otp';
      const code = createOtpInDb(db, { userId: user.id, email: user.email, purpose });
      return { status: 200 as const, user, code, purpose };
    });

    if ('error' in dbRes) {
      res.status(dbRes.status).json({ error: dbRes.error });
      return;
    }

    const emailDelivery = await sendVerificationOtpEmail({
      toEmail: dbRes.user.email,
      toName: dbRes.user.fullName,
      code: dbRes.code,
      purpose: dbRes.purpose,
    });

    res.json({ ok: true, emailDelivery });
  });

  router.post('/login', async (req, res) => {
    const ip = getClientIp(req);
    const rl = await consumeRateLimit(`login:${ip}`, 20, 300);
    if (!rl.allowed) {
      void mutateAuthDb((db) => {
        recordSecurityEvent(db, {
          userId: null,
          type: 'auth.rate_limited',
          severity: 'warning',
          message: 'Login rate limit reached.',
          ipAddress: ip,
        });
      });
      res.status(429).json({
        error: `Too many sign-in attempts. Please wait ${rl.retryAfterSeconds}s.`,
      });
      return;
    }

    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Enter your credentials.' });
      return;
    }

    const emailInput = parsed.data.email ? normalizeEmail(parsed.data.email) : '';
    const usernameInput = parsed.data.username ? normalizeUsername(parsed.data.username) : '';
    const identifier = parsed.data.identifier ? parsed.data.identifier.trim().toLowerCase() : emailInput;
    const password = parsed.data.password;
    const meta = extractClientMeta(req);

    // Pre-fetch user & credential without holding lock during Argon2 verification
    const snap = readAuthDb();
    const targetUser =
      emailInput && usernameInput
        ? snap.users.find((u) => u.email === emailInput && u.username === usernameInput)
        : snap.users.find((u) => u.email === identifier || u.username === identifier);
    const credential = targetUser
      ? snap.credentials.find((c) => c.userId === targetUser.id)
      : undefined;

    if (targetUser?.lockedUntil && new Date(targetUser.lockedUntil).getTime() > Date.now()) {
      const minsLeft = Math.max(
        1,
        Math.ceil((new Date(targetUser.lockedUntil).getTime() - Date.now()) / 60000)
      );
      res.status(423).json({
        error: `Account temporarily locked due to repeated failed attempts. Try again in ${minsLeft} min.`,
      });
      return;
    }

    const validPassword = credential
      ? await verifyPassword(credential.passwordHash, password)
      : false;

    if (!targetUser || !credential || !validPassword) {
      await mutateAuthDb((db) => {
        const user = db.users.find((u) => u.email === identifier || u.username === identifier);
        if (user) {
          user.failedLoginAttempts += 1;
          const lockMins = getLockoutDurationMinutes(user.failedLoginAttempts);
          if (lockMins > 0) {
            user.lockedUntil = new Date(Date.now() + lockMins * 60000).toISOString();
            recordSecurityEvent(db, {
              userId: user.id,
              type: 'auth.login_locked',
              severity: 'critical',
              message: `Account locked for ${lockMins} minutes after ${user.failedLoginAttempts} failed logins.`,
              ipAddress: ip,
            });
          } else {
            recordSecurityEvent(db, {
              userId: user.id,
              type: 'auth.login_failed',
              severity: 'warning',
              message: 'Invalid password login attempt.',
              ipAddress: ip,
            });
          }
        }
        recordLoginHistory(db, {
          userId: user?.id ?? null,
          emailAttempted: identifier,
          method: 'password',
          success: false,
          reason: 'Invalid credentials',
          meta,
        });
      });

      res.status(401).json({ error: 'Invalid email/username or password.' });
      return;
    }

    // Credentials valid — prompt for TOTP Authenticator if enabled on a non-trusted device, else sign in
    const outcome = await mutateAuthDb((db) => {
      const user = db.users.find((u) => u.id === targetUser.id)!;
      user.failedLoginAttempts = 0;
      user.lockedUntil = null;
      const totp = db.twoFactor.find((t) => t.userId === user.id && t.enabled);
      const trustedId = isTrustedDeviceValid(db, req, user.id);

      if (trustedId) {
        const td = db.trustedDevices.find((d) => d.id === trustedId);
        if (td) td.lastUsedAt = new Date().toISOString();
      }

      if (totp && !trustedId) {
        const sess = createSessionInDb(db, {
          userId: user.id,
          stage: 'pending_mfa',
          authMethod: 'password',
          pendingReason: 'totp',
          req,
        });
        return {
          stage: 'pending_mfa' as const,
          pendingReason: 'totp' as const,
          session: sess.session,
          sessionToken: sess.rawToken,
          sessionTtl: sess.ttlMs,
          user: toPublicUser(db, user),
          rawUser: user,
          suspicious: false,
        };
      }

      const suspicious = detectSuspiciousLogin(db, user.id, meta);
      user.lastLoginAt = new Date().toISOString();
      const sess = createSessionInDb(db, {
        userId: user.id,
        stage: 'authenticated',
        authMethod: 'password',
        req,
      });
      recordLoginHistory(db, {
        userId: user.id,
        emailAttempted: user.email,
        method: 'password',
        success: true,
        suspicious,
        reason: trustedId ? 'Trusted device' : null,
        meta,
      });
      recordSecurityEvent(db, {
        userId: user.id,
        type: suspicious ? 'auth.suspicious_login' : 'auth.login_success',
        severity: suspicious ? 'warning' : 'info',
        message: 'Signed in with email, username, and password.',
        ipAddress: ip,
      });

      return {
        stage: 'authenticated' as const,
        pendingReason: null,
        session: sess.session,
        sessionToken: sess.rawToken,
        sessionTtl: sess.ttlMs,
        user: toPublicUser(db, user),
        rawUser: user,
        suspicious,
      };
    });

    setAuthCookie(res, outcome.sessionToken, outcome.sessionTtl, {
      session: outcome.session,
      user: outcome.rawUser,
    });

    if (outcome.suspicious) {
      notifySuspiciousLoginAsync(outcome.rawUser, meta, 'Email & Password');
    }

    res.json({
      authenticated: outcome.stage === 'authenticated',
      stage: outcome.stage,
      pendingReason: outcome.pendingReason,
      user: outcome.user,
      emailDelivery: null,
    });
  });

  router.post('/mfa/send-email-code', async (req, res) => {
    const ip = getClientIp(req);
    const rl = await consumeRateLimit(`mfa-email:${ip}`, 6, 300);
    if (!rl.allowed) {
      res.status(429).json({ error: `Wait ${rl.retryAfterSeconds}s before requesting another code.` });
      return;
    }

    const result = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved || resolved.session.stage === 'authenticated') {
        return { error: 'No pending verification session found.', status: 401 as const };
      }
      const code = createOtpInDb(db, {
        userId: resolved.user.id,
        email: resolved.user.email,
        purpose: 'mfa_email_fallback',
      });
      return { status: 200 as const, user: resolved.user, code };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    const emailDelivery = await sendVerificationOtpEmail({
      toEmail: result.user.email,
      toName: result.user.fullName,
      code: result.code,
      purpose: 'mfa_email_fallback',
    });
    res.json({ ok: true, emailDelivery });
  });

  router.post('/mfa/verify', async (req, res) => {
    const ip = getClientIp(req);
    const rl = await consumeRateLimit(`mfa:${ip}`, 15, 300);
    if (!rl.allowed) {
      res.status(429).json({ error: `Too many attempts. Please wait ${rl.retryAfterSeconds}s.` });
      return;
    }

    const parsed = mfaVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid verification or recovery code.' });
      return;
    }

    const meta = extractClientMeta(req);
    const { mode, code, trustDevice } = parsed.data;

    const outcome = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved) {
        return { error: 'Verification session expired. Please sign in again.', status: 401 as const };
      }
      const { session, user } = resolved;
      const nowIso = new Date().toISOString();
      let verified = false;
      let eventType: 'auth.mfa_verified' | 'auth.recovery_code_used' = 'auth.mfa_verified';

      if (mode === 'totp') {
        const totp = db.twoFactor.find((t) => t.userId === user.id && t.enabled);
        if (!totp) {
          return { error: 'Authenticator 2FA is not enabled for this account.', status: 400 as const };
        }
        verified = verifyTotpCode(totp.secretEncrypted, code);
      } else if (mode === 'email') {
        const token = db.verificationTokens.find(
          (t) =>
            t.userId === user.id &&
            (t.purpose === 'login_otp' || t.purpose === 'mfa_email_fallback' || t.purpose === 'email_verify') &&
            !t.consumedAt
        );
        if (!token || new Date(token.expiresAt).getTime() <= Date.now()) {
          return { error: 'Code expired or missing. Request a new email code.', status: 400 as const };
        }
        if (token.attempts >= token.maxAttempts) {
          token.consumedAt = nowIso;
          return { error: 'Too many invalid attempts. Request a new code.', status: 429 as const };
        }
        if (timingSafeEqualHex(token.codeHash, sha256Hex(code.trim()))) {
          token.consumedAt = nowIso;
          verified = true;
          if (!user.emailVerified) {
            user.emailVerified = true;
            user.emailVerifiedAt = nowIso;
          }
        } else {
          token.attempts += 1;
        }
      } else if (mode === 'recovery') {
        const normalizedHash = sha256Hex(normalizeRecoveryCode(code));
        const rc = db.recoveryCodes.find(
          (item) => item.userId === user.id && !item.usedAt && timingSafeEqualHex(item.codeHash, normalizedHash)
        );
        if (rc) {
          rc.usedAt = nowIso;
          verified = true;
          eventType = 'auth.recovery_code_used';
        }
      }

      if (!verified) {
        recordSecurityEvent(db, {
          userId: user.id,
          type: 'auth.mfa_failed',
          severity: 'warning',
          message: `Failed ${mode} verification attempt.`,
          ipAddress: ip,
        });
        return { error: 'Invalid verification code. Please try again.', status: 401 as const };
      }

      const suspicious = detectSuspiciousLogin(db, user.id, meta);
      user.lastLoginAt = nowIso;
      user.updatedAt = nowIso;
      session.revokedAt = nowIso;

      const upgraded = createSessionInDb(db, {
        userId: user.id,
        stage: 'authenticated',
        authMethod: session.authMethod,
        req,
      });

      let trustedDeviceToken: string | null = null;
      if (trustDevice) {
        trustedDeviceToken = generateOpaqueToken(32);
        db.trustedDevices.unshift({
          id: `td-${crypto.randomUUID()}`,
          userId: user.id,
          tokenHash: sha256Hex(trustedDeviceToken),
          label: meta.deviceLabel,
          browser: meta.browser,
          os: meta.os,
          ipAddress: meta.ipAddress,
          createdAt: nowIso,
          lastUsedAt: nowIso,
          expiresAt: new Date(Date.now() + TRUSTED_DEVICE_TTL_MS).toISOString(),
          revokedAt: null,
        });
        recordSecurityEvent(db, {
          userId: user.id,
          type: 'auth.trusted_device_added',
          message: `Trusted device added: ${meta.deviceLabel}.`,
          ipAddress: ip,
        });
      }

      recordLoginHistory(db, {
        userId: user.id,
        emailAttempted: user.email,
        method: mode === 'recovery' ? 'recovery_code' : session.authMethod,
        success: true,
        suspicious,
        meta,
      });
      recordSecurityEvent(db, {
        userId: user.id,
        type: eventType,
        severity: mode === 'recovery' ? 'warning' : 'info',
        message:
          mode === 'recovery'
            ? 'Signed in using a single-use recovery code.'
            : `Completed ${mode.toUpperCase()} verification.`,
        ipAddress: ip,
      });

      return {
        status: 200 as const,
        user: toPublicUser(db, user),
        rawUser: user,
        session: upgraded.session,
        rawToken: upgraded.rawToken,
        ttlMs: upgraded.ttlMs,
        trustedDeviceToken,
        suspicious,
        method: session.authMethod,
      };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    setAuthCookie(res, outcome.rawToken, outcome.ttlMs, {
      session: outcome.session,
      user: outcome.rawUser,
    });
    if (outcome.trustedDeviceToken) {
      setTrustedDeviceCookie(res, outcome.trustedDeviceToken);
    }
    if (outcome.suspicious) {
      notifySuspiciousLoginAsync(outcome.rawUser, meta, outcome.method);
    }

    res.json({
      authenticated: true,
      stage: 'authenticated',
      user: outcome.user,
    });
  });

  router.post('/magic-link/request', async (req, res) => {
    const ip = getClientIp(req);
    const rl = await consumeRateLimit(`magic:${ip}`, 8, 300);
    if (!rl.allowed) {
      res.status(429).json({ error: `Too many magic link requests. Wait ${rl.retryAfterSeconds}s.` });
      return;
    }

    const emailParsed = z.string().trim().email().safeParse(req.body?.email);
    if (!emailParsed.success) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    const email = normalizeEmail(emailParsed.data);

    if (!isSenderConfigured()) {
      res.status(503).json({
        error: 'Email link delivery is disabled. Sign in with Google, GitHub, or Email + Username + Password.',
        configured: false,
      });
      return;
    }

    const rawToken = generateOpaqueToken(32);
    const recordInfo = await mutateAuthDb((db) => {
      const user = db.users.find((u) => u.email === email) ?? null;
      db.magicLinkTokens.unshift({
        id: `ml-${crypto.randomUUID()}`,
        userId: user?.id ?? null,
        email,
        tokenHash: sha256Hex(rawToken),
        expiresAt: new Date(Date.now() + MAGIC_TTL_MS).toISOString(),
        consumedAt: null,
        createdAt: new Date().toISOString(),
      });
      recordSecurityEvent(db, {
        userId: user?.id ?? null,
        type: 'auth.magic_link_sent',
        message: 'Magic sign-in link requested.',
        ipAddress: ip,
      });
      return { name: user?.fullName || email.split('@')[0] };
    });

    const magicUrl = `${getAppBaseUrl(req)}/#auth/magic?token=${encodeURIComponent(rawToken)}`;
    const delivery = await sendMagicLinkEmail({
      toEmail: email,
      toName: recordInfo.name,
      magicUrl,
    });

    if (!delivery.sent) {
      res.status(502).json({ error: delivery.error || 'Could not send magic link email.' });
      return;
    }
    res.json({ ok: true, message: 'If that email can receive mail, a sign-in link is on its way.' });
  });

  router.post('/magic-link/verify', async (req, res) => {
    const ip = getClientIp(req);
    const tokenRaw = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    if (!tokenRaw) {
      res.status(400).json({ error: 'Missing magic sign-in token.' });
      return;
    }
    const tokenHash = sha256Hex(tokenRaw);
    const meta = extractClientMeta(req);

    const outcome = await mutateAuthDb((db) => {
      const ml = db.magicLinkTokens.find((t) => t.tokenHash === tokenHash);
      if (!ml || ml.consumedAt || new Date(ml.expiresAt).getTime() <= Date.now()) {
        return { error: 'This magic link is invalid or has expired.', status: 400 as const };
      }
      const nowIso = new Date().toISOString();
      ml.consumedAt = nowIso;

      let user =
        (ml.userId && db.users.find((u) => u.id === ml.userId)) ||
        db.users.find((u) => u.email === ml.email);

      if (!user) {
        const { lower, display } = sanitizeUniqueUsername(db, ml.email.split('@')[0]);
        user = {
          id: `usr-${crypto.randomUUID()}`,
          fullName: display,
          username: lower,
          displayUsername: display,
          email: ml.email,
          avatarUrl: null,
          role: 'member',
          emailVerified: true,
          emailVerifiedAt: nowIso,
          acceptedTermsAt: nowIso,
          acceptedPrivacyAt: nowIso,
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: nowIso,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        db.users.push(user);
      } else {
        user.emailVerified = true;
        user.emailVerifiedAt = user.emailVerifiedAt ?? nowIso;
        user.updatedAt = nowIso;
      }

      const totp = db.twoFactor.find((t) => t.userId === user!.id && t.enabled);
      const trustedId = isTrustedDeviceValid(db, req, user.id);

      if (totp && !trustedId) {
        const sess = createSessionInDb(db, {
          userId: user.id,
          stage: 'pending_mfa',
          authMethod: 'magic_link',
          pendingReason: 'totp',
          req,
        });
        return {
          status: 200 as const,
          stage: 'pending_mfa' as const,
          pendingReason: 'totp' as const,
          user: toPublicUser(db, user),
          rawUser: user,
          session: sess.session,
          rawToken: sess.rawToken,
          ttlMs: sess.ttlMs,
        };
      }

      const suspicious = detectSuspiciousLogin(db, user.id, meta);
      user.lastLoginAt = nowIso;
      const sess = createSessionInDb(db, {
        userId: user.id,
        stage: 'authenticated',
        authMethod: 'magic_link',
        req,
      });
      recordLoginHistory(db, {
        userId: user.id,
        emailAttempted: user.email,
        method: 'magic_link',
        success: true,
        suspicious,
        meta,
      });
      recordSecurityEvent(db, {
        userId: user.id,
        type: 'auth.magic_link_used',
        message: 'Signed in via single-use magic link.',
        ipAddress: ip,
      });

      return {
        status: 200 as const,
        stage: 'authenticated' as const,
        pendingReason: null,
        user: toPublicUser(db, user),
        rawUser: user,
        suspicious,
        session: sess.session,
        rawToken: sess.rawToken,
        ttlMs: sess.ttlMs,
      };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    setAuthCookie(res, outcome.rawToken, outcome.ttlMs, {
      session: outcome.session,
      user: outcome.rawUser,
    });
    if ('suspicious' in outcome && outcome.suspicious && 'rawUser' in outcome && outcome.rawUser) {
      notifySuspiciousLoginAsync(outcome.rawUser, meta, 'Magic Link');
    }

    res.json({
      authenticated: outcome.stage === 'authenticated',
      stage: outcome.stage,
      pendingReason: outcome.pendingReason,
      user: outcome.user,
    });
  });

  router.post('/forgot-password', async (req, res) => {
    const ip = getClientIp(req);
    const rl = await consumeRateLimit(`forgot:${ip}`, 8, 300);
    if (!rl.allowed) {
      res.status(429).json({ error: `Please wait ${rl.retryAfterSeconds}s before trying again.` });
      return;
    }

    const emailParsed = z.string().trim().email().safeParse(req.body?.email);
    if (!emailParsed.success) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    const email = normalizeEmail(emailParsed.data);

    if (!isSenderConfigured()) {
      res.status(503).json({
        error: `Email delivery is disabled. Use a saved recovery code or contact ${getSupportEmail()} for account assistance.`,
        configured: false,
      });
      return;
    }

    const rawToken = generateOpaqueToken(32);
    const code = generateNumericOtp(6);

    const found = await mutateAuthDb((db) => {
      const user = db.users.find((u) => u.email === email);
      if (!user) return null;
      const nowIso = new Date().toISOString();
      for (const existing of db.passwordResetTokens) {
        if (existing.userId === user.id && !existing.consumedAt) {
          existing.consumedAt = nowIso;
        }
      }
      db.passwordResetTokens.unshift({
        id: `pr-${crypto.randomUUID()}`,
        userId: user.id,
        email: user.email,
        tokenHash: sha256Hex(rawToken),
        codeHash: sha256Hex(code),
        attempts: 0,
        maxAttempts: 5,
        expiresAt: new Date(Date.now() + RESET_TTL_MS).toISOString(),
        consumedAt: null,
        createdAt: nowIso,
      });
      recordSecurityEvent(db, {
        userId: user.id,
        type: 'auth.password_reset_requested',
        message: 'Password reset instructions requested.',
        ipAddress: ip,
      });
      return user;
    });

    if (found) {
      const resetUrl = `${getAppBaseUrl(req)}/#auth/reset?token=${encodeURIComponent(rawToken)}&email=${encodeURIComponent(email)}`;
      await sendPasswordResetEmail({
        toEmail: found.email,
        toName: found.fullName,
        resetUrl,
        code,
      });
    }

    // Always return non-enumerating confirmation message
    res.json({
      ok: true,
      message: 'If an account matches that email, password reset instructions have been sent.',
    });
  });

  router.post('/reset-password', async (req, res) => {
    const ip = getClientIp(req);
    const rl = await consumeRateLimit(`reset:${ip}`, 10, 300);
    if (!rl.allowed) {
      res.status(429).json({ error: `Too many attempts. Wait ${rl.retryAfterSeconds}s.` });
      return;
    }

    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Check your reset details.' });
      return;
    }

    const { token, email, code, newPassword } = parsed.data;
    const strength = evaluatePasswordStrength(newPassword);
    if (strength.score < 2) {
      res.status(400).json({ error: strength.feedback[0] || 'Choose a stronger password.' });
      return;
    }

    const newHash = await hashPassword(newPassword);

    const outcome = await mutateAuthDb((db) => {
      const nowIso = new Date().toISOString();
      let resetRec = null as (typeof db.passwordResetTokens)[number] | null;

      if (token && token.length >= 16) {
        const hash = sha256Hex(token);
        resetRec = db.passwordResetTokens.find((r) => !r.consumedAt && timingSafeEqualHex(r.tokenHash, hash)) ?? null;
      } else if (email && code && /^\d{6}$/.test(code)) {
        const normalizedEmail = normalizeEmail(email);
        const candidate = db.passwordResetTokens.find((r) => r.email === normalizedEmail && !r.consumedAt);
        if (candidate) {
          if (candidate.attempts >= candidate.maxAttempts) {
            candidate.consumedAt = nowIso;
            return { error: 'Too many invalid attempts. Request a new reset code.', status: 429 as const };
          }
          if (timingSafeEqualHex(candidate.codeHash, sha256Hex(code))) {
            resetRec = candidate;
          } else {
            candidate.attempts += 1;
            return { error: 'Invalid reset code.', status: 400 as const };
          }
        }
      }

      if (!resetRec || new Date(resetRec.expiresAt).getTime() <= Date.now()) {
        return { error: 'Reset link or code is invalid or expired.', status: 400 as const };
      }

      const user = db.users.find((u) => u.id === resetRec!.userId);
      if (!user) return { error: 'Account not found.', status: 404 as const };

      resetRec.consumedAt = nowIso;
      const existingCred = db.credentials.find((c) => c.userId === user.id);
      if (existingCred) {
        existingCred.passwordHash = newHash;
        existingCred.updatedAt = nowIso;
      } else {
        db.credentials.push({
          id: `cred-${crypto.randomUUID()}`,
          userId: user.id,
          passwordHash: newHash,
          algorithm: 'argon2id',
          updatedAt: nowIso,
        });
      }

      user.failedLoginAttempts = 0;
      user.lockedUntil = null;
      user.updatedAt = nowIso;

      // Revoke ALL active sessions & trusted devices after password reset
      for (const s of db.sessions) {
        if (s.userId === user.id && !s.revokedAt) s.revokedAt = nowIso;
      }
      for (const td of db.trustedDevices) {
        if (td.userId === user.id && !td.revokedAt) td.revokedAt = nowIso;
      }

      recordSecurityEvent(db, {
        userId: user.id,
        type: 'auth.password_reset_completed',
        severity: 'warning',
        message: 'Password reset completed. All active sessions were revoked.',
        ipAddress: ip,
      });

      return { status: 200 as const };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    clearAuthCookie(res);
    clearTrustedDeviceCookie(res);
    res.json({ ok: true, message: 'Password updated. Sign in with your new password.' });
  });

  router.post('/recovery/verify', async (req, res) => {
    const ip = getClientIp(req);
    const rl = await consumeRateLimit(`recover:${ip}`, 8, 300);
    if (!rl.allowed) {
      res.status(429).json({ error: `Too many recovery attempts. Wait ${rl.retryAfterSeconds}s.` });
      return;
    }

    const emailParsed = z.string().trim().email().safeParse(req.body?.email);
    const codeRaw = typeof req.body?.recoveryCode === 'string' ? req.body.recoveryCode : '';
    const normalizedCode = normalizeRecoveryCode(codeRaw);
    if (!emailParsed.success || normalizedCode.length < 8) {
      res.status(400).json({ error: 'Enter your account email and a valid recovery code.' });
      return;
    }

    const email = normalizeEmail(emailParsed.data);
    const meta = extractClientMeta(req);
    const codeHash = sha256Hex(normalizedCode);

    const outcome = await mutateAuthDb((db) => {
      const user = db.users.find((u) => u.email === email);
      if (!user) return { error: 'Invalid email or recovery code.', status: 401 as const };
      const rc = db.recoveryCodes.find(
        (item) => item.userId === user.id && !item.usedAt && timingSafeEqualHex(item.codeHash, codeHash)
      );
      if (!rc) {
        recordSecurityEvent(db, {
          userId: user.id,
          type: 'auth.mfa_failed',
          severity: 'warning',
          message: 'Failed account recovery code attempt.',
          ipAddress: ip,
        });
        return { error: 'Invalid email or recovery code.', status: 401 as const };
      }

      const nowIso = new Date().toISOString();
      rc.usedAt = nowIso;
      user.failedLoginAttempts = 0;
      user.lockedUntil = null;
      user.lastLoginAt = nowIso;
      user.updatedAt = nowIso;

      const sess = createSessionInDb(db, {
        userId: user.id,
        stage: 'authenticated',
        authMethod: 'password',
        req,
      });

      recordLoginHistory(db, {
        userId: user.id,
        emailAttempted: user.email,
        method: 'recovery_code',
        success: true,
        suspicious: true,
        reason: 'Account recovery code used',
        meta,
      });
      recordSecurityEvent(db, {
        userId: user.id,
        type: 'auth.account_recovered',
        severity: 'critical',
        message: 'Account access restored via single-use recovery code.',
        ipAddress: ip,
      });

      return {
        status: 200 as const,
        user: toPublicUser(db, user),
        rawUser: user,
        session: sess.session,
        rawToken: sess.rawToken,
        ttlMs: sess.ttlMs,
      };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    setAuthCookie(res, outcome.rawToken, outcome.ttlMs, {
      session: outcome.session,
      user: outcome.rawUser,
    });
    notifySuspiciousLoginAsync(outcome.rawUser, meta, 'Account Recovery Code');
    res.json({
      authenticated: true,
      stage: 'authenticated',
      user: outcome.user,
    });
  });

  router.post('/logout', async (req, res) => {
    const ip = getClientIp(req);
    await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (resolved && !('expired' in resolved)) {
        resolved.session.revokedAt = new Date().toISOString();
        recordSecurityEvent(db, {
          userId: resolved.user.id,
          type: 'auth.logout',
          message: 'Signed out current session.',
          ipAddress: ip,
        });
      }
    });
    clearAuthCookie(res);
    res.json({ ok: true });
  });

  router.post('/logout-all', async (req, res) => {
    const ip = getClientIp(req);
    const ok = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') {
        return false;
      }
      const nowIso = new Date().toISOString();
      for (const s of db.sessions) {
        if (s.userId === resolved.user.id && !s.revokedAt) s.revokedAt = nowIso;
      }
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: 'auth.logout_all',
        severity: 'warning',
        message: 'Revoked all active sessions across devices.',
        ipAddress: ip,
      });
      return true;
    });
    if (!ok) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    clearAuthCookie(res);
    res.json({ ok: true });
  });

  router.patch('/profile', async (req, res) => {
    const parsed = z.object({ fullName: z.string().trim().min(2).max(100) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid full name.' });
      return;
    }
    const result = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') {
        return null;
      }
      resolved.user.fullName = parsed.data.fullName;
      resolved.user.updatedAt = new Date().toISOString();
      return toPublicUser(db, resolved.user);
    });
    if (!result) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    res.json({ user: result });
  });

  router.post('/change-password', async (req, res) => {
    const ip = getClientIp(req);
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'New passwords do not match.' });
      return;
    }
    const strength = evaluatePasswordStrength(newPassword);
    if (strength.score < 2) {
      res.status(400).json({ error: strength.feedback[0] || 'Choose a stronger password.' });
      return;
    }

    const snap = readAuthDb();
    const resolvedSnap = findSessionFromReq(snap, req);
    if (!resolvedSnap || 'expired' in resolvedSnap || resolvedSnap.session.stage !== 'authenticated') {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const existingCred = snap.credentials.find((c) => c.userId === resolvedSnap.user.id);
    if (existingCred) {
      const ok = await verifyPassword(existingCred.passwordHash, currentPassword);
      if (!ok) {
        res.status(400).json({ error: 'Current password is incorrect.' });
        return;
      }
    }

    const newHash = await hashPassword(newPassword);
    await mutateAuthDb((db) => {
      const nowIso = new Date().toISOString();
      const cred = db.credentials.find((c) => c.userId === resolvedSnap.user.id);
      if (cred) {
        cred.passwordHash = newHash;
        cred.updatedAt = nowIso;
      } else {
        db.credentials.push({
          id: `cred-${crypto.randomUUID()}`,
          userId: resolvedSnap.user.id,
          passwordHash: newHash,
          algorithm: 'argon2id',
          updatedAt: nowIso,
        });
      }
      for (const s of db.sessions) {
        if (s.userId === resolvedSnap.user.id && s.id !== resolvedSnap.session.id && !s.revokedAt) {
          s.revokedAt = nowIso;
        }
      }
      recordSecurityEvent(db, {
        userId: resolvedSnap.user.id,
        type: 'auth.password_changed',
        severity: 'warning',
        message: 'Account password updated; other active sessions revoked.',
        ipAddress: ip,
      });
    });

    res.json({ ok: true, message: 'Password updated successfully.' });
  });

  // ── TOTP Two-Factor Authentication ──────────────────────────────────────────
  router.post('/totp/setup', async (req, res) => {
    const snap = readAuthDb();
    const resolved = findSessionFromReq(snap, req);
    if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const enrollment = await createTotpEnrollment(resolved.user.email);
    await mutateAuthDb((db) => {
      const existing = db.twoFactor.find((t) => t.userId === resolved.user.id);
      const nowIso = new Date().toISOString();
      if (existing) {
        existing.pendingSecretEncrypted = enrollment.secretEncrypted;
        existing.updatedAt = nowIso;
      } else {
        db.twoFactor.push({
          userId: resolved.user.id,
          enabled: false,
          secretEncrypted: '',
          pendingSecretEncrypted: enrollment.secretEncrypted,
          verifiedAt: null,
          updatedAt: nowIso,
        });
      }
    });
    res.json({
      qrCodeDataUrl: enrollment.qrCodeDataUrl,
      manualSecret: enrollment.secret,
      otpauthUrl: enrollment.otpauthUrl,
    });
  });

  router.post('/totp/confirm', async (req, res) => {
    const ip = getClientIp(req);
    const parsed = otpVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter the 6-digit code from your authenticator app.' });
      return;
    }

    const result = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') {
        return { error: 'Authentication required.', status: 401 as const };
      }
      const tf = db.twoFactor.find((t) => t.userId === resolved.user.id);
      if (!tf || !tf.pendingSecretEncrypted) {
        return { error: 'Start 2FA setup first.', status: 400 as const };
      }
      if (!verifyTotpCode(tf.pendingSecretEncrypted, parsed.data.code)) {
        return { error: 'Invalid authenticator code. Check your clock and try again.', status: 400 as const };
      }

      const nowIso = new Date().toISOString();
      tf.enabled = true;
      tf.secretEncrypted = tf.pendingSecretEncrypted;
      tf.pendingSecretEncrypted = null;
      tf.verifiedAt = nowIso;
      tf.updatedAt = nowIso;

      // Replace recovery codes with fresh batch of 10
      db.recoveryCodes = db.recoveryCodes.filter((rc) => rc.userId !== resolved.user.id);
      const { plaintextCodes, records } = createRecoveryCodeRecords(resolved.user.id, 10);
      db.recoveryCodes.push(...records);

      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: 'auth.mfa_enabled',
        message: 'Enabled TOTP two-factor authentication and generated 10 recovery codes.',
        ipAddress: ip,
      });

      return {
        status: 200 as const,
        recoveryCodes: plaintextCodes,
        user: toPublicUser(db, resolved.user),
      };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, recoveryCodes: result.recoveryCodes, user: result.user });
  });

  router.post('/totp/disable', async (req, res) => {
    const ip = getClientIp(req);
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const result = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') {
        return { error: 'Authentication required.', status: 401 as const };
      }
      const tf = db.twoFactor.find((t) => t.userId === resolved.user.id && t.enabled);
      if (!tf) return { error: '2FA is not currently enabled.', status: 400 as const };
      if (!verifyTotpCode(tf.secretEncrypted, code)) {
        return { error: 'Enter a valid current 6-digit authenticator code to disable 2FA.', status: 400 as const };
      }
      tf.enabled = false;
      tf.secretEncrypted = '';
      tf.pendingSecretEncrypted = null;
      tf.updatedAt = new Date().toISOString();
      db.recoveryCodes = db.recoveryCodes.filter((rc) => rc.userId !== resolved.user.id);
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: 'auth.mfa_disabled',
        severity: 'warning',
        message: 'Disabled TOTP two-factor authentication.',
        ipAddress: ip,
      });
      return { status: 200 as const, user: toPublicUser(db, resolved.user) };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, user: result.user });
  });

  router.post('/recovery-codes/regenerate', async (req, res) => {
    const ip = getClientIp(req);
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const result = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') {
        return { error: 'Authentication required.', status: 401 as const };
      }
      const tf = db.twoFactor.find((t) => t.userId === resolved.user.id && t.enabled);
      if (tf && !verifyTotpCode(tf.secretEncrypted, code)) {
        return { error: 'Enter your current 6-digit authenticator code to regenerate codes.', status: 400 as const };
      }
      db.recoveryCodes = db.recoveryCodes.filter((rc) => rc.userId !== resolved.user.id);
      const { plaintextCodes, records } = createRecoveryCodeRecords(resolved.user.id, 10);
      db.recoveryCodes.push(...records);
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: 'auth.recovery_codes_regenerated',
        severity: 'warning',
        message: 'Regenerated 10 single-use recovery codes.',
        ipAddress: ip,
      });
      return {
        status: 200 as const,
        recoveryCodes: plaintextCodes,
        user: toPublicUser(db, resolved.user),
      };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, recoveryCodes: result.recoveryCodes, user: result.user });
  });

  // ── WebAuthn Passkeys ──────────────────────────────────────────────────────
  router.post('/passkeys/register/options', async (req, res) => {
    const db = readAuthDb();
    const resolved = findSessionFromReq(db, req);
    if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') {
      res.status(401).json({ error: 'Sign in first to register a passkey.' });
      return;
    }
    const existing = db.passkeys.filter((p) => p.userId === resolved.user.id);
    const { options } = await createPasskeyRegistrationOptions(req, resolved.user, existing);
    res.json({ options });
  });

  router.post('/passkeys/register/verify', async (req, res) => {
    const ip = getClientIp(req);
    const dbSnap = readAuthDb();
    const resolvedSnap = findSessionFromReq(dbSnap, req);
    if (!resolvedSnap || 'expired' in resolvedSnap || resolvedSnap.session.stage !== 'authenticated') {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const name =
      typeof req.body?.name === 'string' && req.body.name.trim()
        ? req.body.name.trim().slice(0, 60)
        : 'Passkey device';
    const verified = await verifyPasskeyRegistration({
      userId: resolvedSnap.user.id,
      response: req.body?.response,
    });
    if (!verified.verified || !verified.credentialId || !verified.publicKeyBase64) {
      res.status(400).json({ error: verified.error || 'Could not register passkey.' });
      return;
    }

    const updated = await mutateAuthDb((db) => {
      const user = db.users.find((u) => u.id === resolvedSnap.user.id)!;
      if (db.passkeys.some((p) => p.id === verified.credentialId)) {
        return { error: 'This passkey is already registered.', status: 409 as const };
      }
      db.passkeys.unshift({
        id: verified.credentialId!,
        userId: user.id,
        name,
        publicKeyBase64: verified.publicKeyBase64!,
        counter: verified.counter ?? 0,
        transports: verified.transports ?? [],
        deviceType: verified.deviceType || 'singleDevice',
        backedUp: Boolean(verified.backedUp),
        createdAt: new Date().toISOString(),
        lastUsedAt: null,
      });
      recordSecurityEvent(db, {
        userId: user.id,
        type: 'auth.passkey_registered',
        message: `Registered passkey "${name}".`,
        ipAddress: ip,
      });
      return { status: 200 as const, user: toPublicUser(db, user) };
    });

    if ('error' in updated) {
      res.status(updated.status).json({ error: updated.error });
      return;
    }
    res.json({ ok: true, user: updated.user });
  });

  router.patch('/passkeys/:id', async (req, res) => {
    const ip = getClientIp(req);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 60) : '';
    if (!name) {
      res.status(400).json({ error: 'Enter a valid passkey name.' });
      return;
    }
    const ok = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') return false;
      const pk = db.passkeys.find((p) => p.id === req.params.id && p.userId === resolved.user.id);
      if (!pk) return false;
      pk.name = name;
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: 'auth.passkey_renamed',
        message: `Renamed passkey to "${name}".`,
        ipAddress: ip,
      });
      return true;
    });
    if (!ok) {
      res.status(404).json({ error: 'Passkey not found.' });
      return;
    }
    res.json({ ok: true });
  });

  router.delete('/passkeys/:id', async (req, res) => {
    const ip = getClientIp(req);
    const ok = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') return false;
      const idx = db.passkeys.findIndex((p) => p.id === req.params.id && p.userId === resolved.user.id);
      if (idx === -1) return false;
      const removed = db.passkeys[idx];
      db.passkeys.splice(idx, 1);
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: 'auth.passkey_removed',
        severity: 'warning',
        message: `Removed passkey "${removed.name}".`,
        ipAddress: ip,
      });
      return true;
    });
    if (!ok) {
      res.status(404).json({ error: 'Passkey not found.' });
      return;
    }
    res.json({ ok: true });
  });

  router.post('/passkeys/login/options', async (req, res) => {
    const ip = getClientIp(req);
    const rl = await consumeRateLimit(`pk-opt:${ip}`, 20, 300);
    if (!rl.allowed) {
      res.status(429).json({ error: `Too many requests. Wait ${rl.retryAfterSeconds}s.` });
      return;
    }
    const emailRaw = typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : '';
    const db = readAuthDb();
    let allowed = db.passkeys;
    if (emailRaw) {
      const user = db.users.find((u) => u.email === emailRaw);
      allowed = user ? db.passkeys.filter((p) => p.userId === user.id) : [];
    }
    const sid = generateOpaqueToken(16);
    res.cookie(PASSKEY_CHALLENGE_COOKIE, sid, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
      maxAge: 5 * 60 * 1000,
    });
    const options = await createPasskeyAuthenticationOptions(req, sid, allowed);
    res.json({ options });
  });

  router.post('/passkeys/login/verify', async (req, res) => {
    const ip = getClientIp(req);
    const cookies = parseCookies(req.headers.cookie);
    const sid = cookies[PASSKEY_CHALLENGE_COOKIE];
    if (!sid) {
      res.status(400).json({ error: 'Passkey challenge session missing. Try again.' });
      return;
    }
    const response = req.body?.response;
    const credId = typeof response?.id === 'string' ? response.id : '';
    const dbSnap = readAuthDb();
    const passkey = dbSnap.passkeys.find((p) => p.id === credId);
    if (!passkey) {
      res.status(401).json({ error: 'Passkey not recognized for any PenDiv account.' });
      return;
    }

    const verified = await verifyPasskeyAuthentication({
      challengeSessionId: sid,
      response,
      credential: passkey,
    });
    if (!verified.verified) {
      res.status(401).json({ error: verified.error || 'Passkey verification failed.' });
      return;
    }

    const meta = extractClientMeta(req);
    const outcome = await mutateAuthDb((db) => {
      const pk = db.passkeys.find((p) => p.id === passkey.id)!;
      const user = db.users.find((u) => u.id === pk.userId);
      if (!user) return null;
      const nowIso = new Date().toISOString();
      pk.counter = verified.newCounter ?? pk.counter + 1;
      pk.lastUsedAt = nowIso;
      user.lastLoginAt = nowIso;
      user.updatedAt = nowIso;

      const suspicious = detectSuspiciousLogin(db, user.id, meta);
      const sess = createSessionInDb(db, {
        userId: user.id,
        stage: 'authenticated',
        authMethod: 'passkey',
        req,
      });
      recordLoginHistory(db, {
        userId: user.id,
        emailAttempted: user.email,
        method: 'passkey',
        success: true,
        suspicious,
        meta,
      });
      recordSecurityEvent(db, {
        userId: user.id,
        type: 'auth.passkey_login',
        message: `Signed in with passkey "${pk.name}".`,
        ipAddress: ip,
      });
      return {
        user: toPublicUser(db, user),
        rawUser: user,
        suspicious,
        session: sess.session,
        rawToken: sess.rawToken,
        ttlMs: sess.ttlMs,
      };
    });

    if (!outcome) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    setAuthCookie(res, outcome.rawToken, outcome.ttlMs, {
      session: outcome.session,
      user: outcome.rawUser,
    });
    if (outcome.suspicious) {
      notifySuspiciousLoginAsync(outcome.rawUser, meta, 'Passkey');
    }
    res.json({ authenticated: true, stage: 'authenticated', user: outcome.user });
  });

  // ── Google & GitHub OAuth Popup Start & Unlink ─────────────────────────────
  router.get('/oauth/:provider/start', (req, res) => {
    const provider = req.params.provider;
    if (provider !== 'google' && provider !== 'github') {
      res.status(400).json({ error: 'Unsupported OAuth provider.' });
      return;
    }

    const mode = req.query.mode === 'link' ? 'link' : 'login';
    const requireOtp = false;
    let linkToUserId: string | null = null;

    if (mode === 'link') {
      const db = readAuthDb();
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') {
        res.status(401).json({ error: 'Sign in first to link another provider.' });
        return;
      }
      linkToUserId = resolved.user.id;
    }

    const result = beginOAuthAuthorization({
      req,
      res,
      provider,
      linkToUserId,
      requireOtp,
    });
    if (!result.ok) {
      res.status(503).json({ error: result.error, configured: false });
      return;
    }
    res.json({ authUrl: result.authUrl, provider });
  });

  router.delete('/oauth/:provider', async (req, res) => {
    const ip = getClientIp(req);
    const provider = req.params.provider;
    if (provider !== 'google' && provider !== 'github') {
      res.status(400).json({ error: 'Unsupported OAuth provider.' });
      return;
    }

    const outcome = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') {
        return { error: 'Authentication required.', status: 401 as const };
      }
      const userId = resolved.user.id;
      const hasPassword = db.credentials.some((c) => c.userId === userId);
      const otherProviders = db.providers.filter((p) => p.userId === userId && p.provider !== provider);
      const hasPasskeys = db.passkeys.some((p) => p.userId === userId);
      if (!hasPassword && otherProviders.length === 0 && !hasPasskeys) {
        return {
          error: 'Add a password or passkey before unlinking your only sign-in method.',
          status: 400 as const,
        };
      }
      const before = db.providers.length;
      db.providers = db.providers.filter((p) => !(p.userId === userId && p.provider === provider));
      if (db.providers.length === before) {
        return { error: 'Provider is not linked.', status: 404 as const };
      }
      recordSecurityEvent(db, {
        userId,
        type: 'auth.oauth_unlinked',
        severity: 'warning',
        message: `Unlinked ${provider} account.`,
        ipAddress: ip,
      });
      return { status: 200 as const, user: toPublicUser(db, resolved.user) };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ ok: true, user: outcome.user });
  });

  // ── Account Security Dashboard Data ────────────────────────────────────────
  router.get('/security', (req, res) => {
    const db = readAuthDb();
    const resolved = findSessionFromReq(db, req);
    if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const userId = resolved.user.id;
    const currentTdId = isTrustedDeviceValid(db, req, userId);

    const sessions = db.sessions
      .filter(
        (s) =>
          s.userId === userId &&
          !s.revokedAt &&
          s.stage === 'authenticated' &&
          new Date(s.expiresAt).getTime() > Date.now()
      )
      .map((s) => ({
        id: s.id,
        current: s.id === resolved.session.id,
        authMethod: s.authMethod,
        deviceLabel: s.deviceLabel,
        browser: s.browser,
        os: s.os,
        ipAddress: s.ipAddress,
        createdAt: s.createdAt,
        lastActiveAt: s.lastActiveAt,
        expiresAt: s.expiresAt,
      }));

    const trustedDevices = db.trustedDevices
      .filter(
        (d) =>
          d.userId === userId &&
          !d.revokedAt &&
          new Date(d.expiresAt).getTime() > Date.now()
      )
      .map((d) => ({
        id: d.id,
        current: d.id === currentTdId,
        label: d.label,
        browser: d.browser,
        os: d.os,
        ipAddress: d.ipAddress,
        createdAt: d.createdAt,
        lastUsedAt: d.lastUsedAt,
        expiresAt: d.expiresAt,
      }));

    const passkeys = db.passkeys
      .filter((p) => p.userId === userId)
      .map((p) => ({
        id: p.id,
        name: p.name,
        deviceType: p.deviceType,
        backedUp: p.backedUp,
        createdAt: p.createdAt,
        lastUsedAt: p.lastUsedAt,
      }));

    const loginHistory = db.loginHistory
      .filter((h) => h.userId === userId)
      .slice(0, 40);

    const securityEvents = db.securityEvents
      .filter((e) => e.userId === userId)
      .slice(0, 50);

    res.json({
      user: toPublicUser(db, resolved.user),
      sessions,
      trustedDevices,
      passkeys,
      loginHistory,
      securityEvents,
    });
  });

  router.delete('/sessions/:id', async (req, res) => {
    const ip = getClientIp(req);
    const ok = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') return false;
      const target = db.sessions.find(
        (s) => s.id === req.params.id && s.userId === resolved.user.id && !s.revokedAt
      );
      if (!target) return false;
      target.revokedAt = new Date().toISOString();
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: 'auth.session_revoked',
        message: `Revoked session on ${target.deviceLabel}.`,
        ipAddress: ip,
      });
      return true;
    });
    if (!ok) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }
    res.json({ ok: true });
  });

  router.delete('/trusted-devices/:id', async (req, res) => {
    const ip = getClientIp(req);
    const ok = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') return false;
      const td = db.trustedDevices.find(
        (d) => d.id === req.params.id && d.userId === resolved.user.id && !d.revokedAt
      );
      if (!td) return false;
      td.revokedAt = new Date().toISOString();
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: 'auth.trusted_device_revoked',
        message: `Removed trusted device: ${td.label}.`,
        ipAddress: ip,
      });
      return true;
    });
    if (!ok) {
      res.status(404).json({ error: 'Trusted device not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.use('/api/auth', router);

  // ── Top-level OAuth Callback Route (both with & without trailing slash) ────
  const handleOAuthCallback = async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const cookies = parseCookies(req.headers.cookie);
    const cookieNonce = cookies[OAUTH_STATE_COOKIE];

    res.clearCookie(OAUTH_STATE_COOKIE, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
    });

    const oauthErr = typeof req.query.error === 'string' ? req.query.error : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';

    if (oauthErr) {
      res.status(200).send(
        renderOAuthPopupResultHtml({
          type: 'OAUTH_AUTH_ERROR',
          error: 'Authorization was cancelled or denied.',
        })
      );
      return;
    }

    const pending = consumeOAuthState(state, cookieNonce);
    if (!pending || !code) {
      res.status(200).send(
        renderOAuthPopupResultHtml({
          type: 'OAUTH_AUTH_ERROR',
          error: 'Security check failed (state mismatch or expired). Please try again.',
        })
      );
      return;
    }

    try {
      const profile = await exchangeOAuthCodeForProfile({
        req,
        provider: pending.provider,
        code,
      });
      const meta = extractClientMeta(req);

      const outcome = await mutateAuthDb((db) => {
        const nowIso = new Date().toISOString();

        // Linking to an existing signed-in account
        if (pending.linkToUserId) {
          const user = db.users.find((u) => u.id === pending.linkToUserId);
          if (!user) return { error: 'Target account no longer exists.' };
          const takenByOther = db.providers.find(
            (p) =>
              p.provider === profile.provider &&
              p.providerAccountId === profile.providerAccountId &&
              p.userId !== user.id
          );
          if (takenByOther) {
            return { error: `This ${profile.provider} account is already linked to another user.` };
          }
          const existing = db.providers.find(
            (p) => p.userId === user.id && p.provider === profile.provider
          );
          if (existing) {
            existing.providerAccountId = profile.providerAccountId;
            existing.email = profile.email;
            existing.displayName = profile.displayName;
            existing.avatarUrl = profile.avatarUrl;
            existing.lastUsedAt = nowIso;
          } else {
            db.providers.push({
              id: `prv-${crypto.randomUUID()}`,
              userId: user.id,
              provider: profile.provider,
              providerAccountId: profile.providerAccountId,
              email: profile.email,
              displayName: profile.displayName,
              avatarUrl: profile.avatarUrl,
              linkedAt: nowIso,
              lastUsedAt: nowIso,
            });
          }
          recordSecurityEvent(db, {
            userId: user.id,
            type: 'auth.oauth_linked',
            message: `Linked ${profile.provider} (${profile.email}).`,
            ipAddress: ip,
          });
          return { mode: 'link' as const, stage: 'authenticated' as const, rawToken: null, ttlMs: 0 };
        }

        // Login or create account
        let providerLink = db.providers.find(
          (p) =>
            p.provider === profile.provider && p.providerAccountId === profile.providerAccountId
        );
        let user = providerLink
          ? db.users.find((u) => u.id === providerLink!.userId)
          : db.users.find((u) => u.email === profile.email);

        if (!user) {
          const { lower, display } = sanitizeUniqueUsername(db, profile.displayName || profile.email.split('@')[0]);
          user = {
            id: `usr-${crypto.randomUUID()}`,
            fullName: profile.displayName,
            username: lower,
            displayUsername: display,
            email: profile.email,
            avatarUrl: profile.avatarUrl,
            role: 'member',
            emailVerified: profile.emailVerified,
            emailVerifiedAt: profile.emailVerified ? nowIso : null,
            acceptedTermsAt: nowIso,
            acceptedPrivacyAt: nowIso,
            failedLoginAttempts: 0,
            lockedUntil: null,
            lastLoginAt: nowIso,
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          db.users.push(user);
        } else {
          if (!user.avatarUrl && profile.avatarUrl) user.avatarUrl = profile.avatarUrl;
          if (!user.emailVerified && profile.emailVerified) {
            user.emailVerified = true;
            user.emailVerifiedAt = nowIso;
          }
          user.updatedAt = nowIso;
        }

        if (!providerLink) {
          providerLink = {
            id: `prv-${crypto.randomUUID()}`,
            userId: user.id,
            provider: profile.provider,
            providerAccountId: profile.providerAccountId,
            email: profile.email,
            displayName: profile.displayName,
            avatarUrl: profile.avatarUrl,
            linkedAt: nowIso,
            lastUsedAt: nowIso,
          };
          db.providers.push(providerLink);
        } else {
          providerLink.lastUsedAt = nowIso;
        }

        const suspicious = detectSuspiciousLogin(db, user.id, meta);
        user.lastLoginAt = nowIso;
        const sess = createSessionInDb(db, {
          userId: user.id,
          stage: 'authenticated',
          authMethod: profile.provider,
          req,
        });
        recordLoginHistory(db, {
          userId: user.id,
          emailAttempted: user.email,
          method: profile.provider,
          success: true,
          suspicious,
          meta,
        });
        recordSecurityEvent(db, {
          userId: user.id,
          type: 'auth.oauth_login',
          message: `Signed in via ${profile.provider}.`,
          ipAddress: ip,
        });
        return {
          mode: 'login' as const,
          stage: 'authenticated' as const,
          session: sess.session,
          rawToken: sess.rawToken,
          ttlMs: sess.ttlMs,
          user,
          suspicious,
        };
      });

      if ('error' in outcome) {
        res.status(200).send(
          renderOAuthPopupResultHtml({
            type: 'OAUTH_AUTH_ERROR',
            provider: pending.provider as OAuthProvider,
            error: outcome.error,
          })
        );
        return;
      }

      if (outcome.rawToken) {
        setAuthCookie(
          res,
          outcome.rawToken,
          outcome.ttlMs,
          'session' in outcome && outcome.session && 'user' in outcome && outcome.user
            ? { session: outcome.session, user: outcome.user }
            : undefined
        );
      }
      if ('suspicious' in outcome && outcome.suspicious && outcome.user) {
        notifySuspiciousLoginAsync(outcome.user, meta, pending.provider);
      }

      res.status(200).send(
        renderOAuthPopupResultHtml({
          type: 'OAUTH_AUTH_SUCCESS',
          provider: pending.provider,
          stage: outcome.stage,
          mode: outcome.mode,
        })
      );
    } catch (err) {
      res.status(200).send(
        renderOAuthPopupResultHtml({
          type: 'OAUTH_AUTH_ERROR',
          provider: pending.provider,
          error: err instanceof Error ? err.message : 'OAuth sign-in failed.',
        })
      );
    }
  };

  app.get('/auth/callback', handleOAuthCallback);
  app.get('/auth/callback/', handleOAuthCallback);
}
