import crypto from 'node:crypto';
import express, { type Express, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  decryptSecret,
  encryptSecret,
  generateOpaqueToken,
  normalizeEmail,
  sha256Hex,
  timingSafeEqualHex,
} from './crypto.ts';
import {
  getSupportEmail,
  isGmailConfigured,
} from './emailSender.ts';
import {
  beginOAuthAuthorization,
  consumeAppAuthTicket,
  consumeAppOAuthState,
  consumeOAuthState,
  createAppAuthTicket,
  exchangeOAuthCodeForProfile,
  isAppOAuthState,
  isGitHubOAuthConfigured,
  isGoogleOAuthConfigured,
  isValidAppChallenge,
  OAUTH_STATE_COOKIE,
  renderAppReturnHtml,
  renderOAuthPopupResultHtml,
  type OAuthFlowMode,
  type OAuthProvider,
} from './oauth.ts';
import { verifyFirebaseIdToken } from './firebaseVerify.ts';
import {
  createPasskeyAuthenticationOptions,
  createPasskeyRegistrationOptions,
  getAllowedOrigins,
  getAppBaseUrl,
  verifyPasskeyAuthentication,
  verifyPasskeyRegistration,
} from './passkeys.ts';
import { consumeRateLimit } from './rateLimit.ts';
import {
  detectSuspiciousLogin,
  extractClientMeta,
  getClientIp,
  notifySuspiciousLoginAsync,
  recordLoginHistory,
  recordSecurityEvent,
} from './security.ts';
import { mutateAuthDb, readAuthDb, toPublicUser } from './store.ts';
import type {
  AuthDatabase,
  AuthProviderName,
  PasskeyRecord,
  SessionRecord,
  SessionStage,
  UserRecord,
} from './types.ts';

export const AUTH_SESSION_COOKIE = 'pendiv_auth_session';
export const AUTH_SNAPSHOT_COOKIE = 'pendiv_auth_snap';
export const TRUSTED_DEVICE_COOKIE = 'pendiv_trusted_device';
export const PASSKEY_CHALLENGE_COOKIE = 'pendiv_pk_sid';
export const PASSKEY_VAULT_COOKIE = 'pendiv_pk_vault';

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const PENDING_SESSION_TTL_MS = 1000 * 60 * 20; // 20 minutes
const TRUSTED_DEVICE_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const PASSKEY_VAULT_TTL_MS = 1000 * 60 * 60 * 24 * 365; // 1 year

interface SessionCookieSnapshot {
  tokenHash: string;
  session: SessionRecord;
  provider?: {
    id: string;
    provider: 'google' | 'github';
    providerAccountId: string;
    email: string;
    displayName: string;
    avatarUrl: string | null;
    linkedAt: string;
    lastUsedAt: string;
  };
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

function buildSealedSnapshot(snapshot: {
  session: SessionRecord;
  user: UserRecord;
  provider?: SessionCookieSnapshot['provider'];
}): string {
  const payload: SessionCookieSnapshot = {
    tokenHash: snapshot.session.tokenHash,
    session: snapshot.session,
    ...(snapshot.provider ? { provider: snapshot.provider } : {}),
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
  return encryptSecret(JSON.stringify(payload));
}

function setAuthCookie(
  res: Response,
  rawToken: string,
  ttlMs: number,
  snapshot?: {
    session: SessionRecord;
    user: UserRecord;
    provider?: SessionCookieSnapshot['provider'];
  }
): string | null {
  res.cookie(AUTH_SESSION_COOKIE, rawToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
    maxAge: ttlMs,
  });
  if (snapshot) {
    const sealed = buildSealedSnapshot(snapshot);
    res.cookie(AUTH_SNAPSHOT_COOKIE, sealed, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
      maxAge: ttlMs,
    });
    return sealed;
  }
  return null;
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

interface PasskeyVaultPayload {
  user: SessionCookieSnapshot['user'];
  providers: Array<NonNullable<SessionCookieSnapshot['provider']>>;
  passkeys: PasskeyRecord[];
}

function setPasskeyVaultCookie(res: Response, db: AuthDatabase, user: UserRecord): void {
  const userPasskeys = db.passkeys.filter((p) => p.userId === user.id);
  const opts = {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    partitioned: true,
    path: '/',
  };
  if (userPasskeys.length === 0) {
    res.clearCookie(PASSKEY_VAULT_COOKIE, opts);
    return;
  }
  const providers = db.providers
    .filter((p) => p.userId === user.id)
    .map((p) => ({
      id: p.id,
      provider: p.provider,
      providerAccountId: p.providerAccountId,
      email: p.email,
      displayName: p.displayName,
      avatarUrl: p.avatarUrl,
      linkedAt: p.linkedAt,
      lastUsedAt: p.lastUsedAt,
    }));
  const payload: PasskeyVaultPayload = {
    user: {
      id: user.id,
      fullName: user.fullName,
      username: user.username,
      displayUsername: user.displayUsername,
      email: user.email,
      avatarUrl: user.avatarUrl,
      role: user.role,
      emailVerified: user.emailVerified,
      emailVerifiedAt: user.emailVerifiedAt,
      acceptedTermsAt: user.acceptedTermsAt,
      acceptedPrivacyAt: user.acceptedPrivacyAt,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
    providers,
    passkeys: userPasskeys,
  };
  res.cookie(PASSKEY_VAULT_COOKIE, encryptSecret(JSON.stringify(payload)), {
    ...opts,
    maxAge: PASSKEY_VAULT_TTL_MS,
  });
}

function readPasskeyVaultFromReq(req: Request): PasskeyVaultPayload | null {
  const cookies = parseCookies(req.headers.cookie);
  const raw = cookies[PASSKEY_VAULT_COOKIE];
  if (!raw) return null;
  const decrypted = decryptSecret(raw);
  if (!decrypted) return null;
  try {
    const parsed = JSON.parse(decrypted) as Partial<PasskeyVaultPayload>;
    if (!parsed || !parsed.user || !Array.isArray(parsed.passkeys)) return null;
    return {
      user: parsed.user,
      providers: Array.isArray(parsed.providers) ? parsed.providers : [],
      passkeys: parsed.passkeys,
    };
  } catch {
    return null;
  }
}

function hydratePasskeyVaultIntoDb(db: AuthDatabase, vault: PasskeyVaultPayload | null): void {
  if (!vault) return;
  let user = db.users.find((u) => u.id === vault.user.id);
  if (!user) {
    user = {
      ...vault.user,
      failedLoginAttempts: 0,
      lockedUntil: null,
    };
    db.users.push(user);
  }
  for (const prv of vault.providers) {
    if (!db.providers.some((p) => p.userId === user!.id && p.provider === prv.provider)) {
      db.providers.push({
        ...prv,
        userId: user.id,
      });
    }
  }
  for (const pk of vault.passkeys) {
    if (pk.userId === user.id && !db.passkeys.some((existing) => existing.id === pk.id)) {
      db.passkeys.push({ ...pk });
    }
  }
}

function setPasskeyChallengeCookie(
  res: Response,
  data: { sid: string; sealedChallenge: string }
): void {
  res.cookie(PASSKEY_CHALLENGE_COOKIE, encryptSecret(JSON.stringify(data)), {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
    maxAge: 5 * 60 * 1000,
  });
}

function readPasskeyChallengeCookie(
  req: Request
): { sid: string; sealedChallenge?: string } | null {
  const cookies = parseCookies(req.headers.cookie);
  const raw = cookies[PASSKEY_CHALLENGE_COOKIE];
  if (!raw) return null;
  const decrypted = decryptSecret(raw);
  if (decrypted) {
    try {
      const parsed = JSON.parse(decrypted) as { sid?: string; sealedChallenge?: string };
      if (parsed && typeof parsed.sid === 'string') {
        return {
          sid: parsed.sid,
          sealedChallenge:
            typeof parsed.sealedChallenge === 'string' ? parsed.sealedChallenge : undefined,
        };
      }
    } catch {
      // fall through
    }
  }
  return { sid: raw };
}

function clearPasskeyChallengeCookie(res: Response): void {
  res.clearCookie(PASSKEY_CHALLENGE_COOKIE, {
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
):
  | {
      session: SessionRecord;
      user: UserRecord;
      rawToken: string;
      hydratedFromSnapshot?: boolean;
      snapshotProvider?: SessionCookieSnapshot['provider'];
      expired?: false;
    }
  | { expired: true }
  | null {
  const cookies = parseCookies(req.headers.cookie);
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const rawToken = cookies[AUTH_SESSION_COOKIE] || bearerToken;
  if (!rawToken) return null;
  const hash = sha256Hex(rawToken);
  const session = db.sessions.find((s) => s.tokenHash === hash);
  if (session) {
    if (session.revokedAt) return { expired: true };
    if (new Date(session.expiresAt).getTime() <= Date.now()) return { expired: true };
    const user = db.users.find((u) => u.id === session.userId);
    if (!user) return { expired: true };
    return { session, user, rawToken };
  }

  // Fallback to encrypted companion session cookie or iframe fallback header on cold serverless instances / cross-origin WS server
  const snapHeader =
    typeof req.headers['x-pendiv-session'] === 'string' ? req.headers['x-pendiv-session'] : '';
  const snapCookie = cookies[AUTH_SNAPSHOT_COOKIE] || snapHeader;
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
          if (
            snap.provider &&
            !db.providers.some(
              (p) => p.userId === user!.id && p.provider === snap.provider!.provider
            )
          ) {
            db.providers.push({
              ...snap.provider,
              userId: user.id,
            });
          }
          const hydratedSession: SessionRecord = { ...snap.session };
          db.sessions.unshift(hydratedSession);
          return {
            session: hydratedSession,
            user,
            rawToken,
            hydratedFromSnapshot: true,
            snapshotProvider: snap.provider,
          };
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
      passwordAuthEnabled: false,
      twoFactorSupported: false,
      supportEmail: getSupportEmail(),
      googleConfigured: isGoogleOAuthConfigured(),
      githubConfigured: isGitHubOAuthConfigured(),
      firebaseAuthEnabled: true,
      passkeysSupported: true,
      appUrl: getAppBaseUrl(req),
    });
  });

  router.get('/me', (req, res) => {
    const db = readAuthDb();
    hydratePasskeyVaultIntoDb(db, readPasskeyVaultFromReq(req));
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

    const { session, user, rawToken } = resolved;
    const isAuthenticated = session.stage === 'authenticated';
    let sessionSnapshot: string | null = null;
    if (isAuthenticated) {
      const providerRec = db.providers.find(
        (p) => p.userId === user.id && p.provider === session.authMethod
      );
      sessionSnapshot = buildSealedSnapshot({
        session,
        user,
        provider: providerRec
          ? {
              id: providerRec.id,
              provider: providerRec.provider,
              providerAccountId: providerRec.providerAccountId,
              email: providerRec.email,
              displayName: providerRec.displayName,
              avatarUrl: providerRec.avatarUrl,
              linkedAt: providerRec.linkedAt,
              lastUsedAt: providerRec.lastUsedAt,
            }
          : resolved.snapshotProvider,
      });
    }

    res.json({
      authenticated: isAuthenticated,
      stage: session.stage,
      pendingReason: session.pendingReason ?? null,
      sessionId: session.id,
      user: toPublicUser(db, user),
      expired: false,
      ...(isAuthenticated ? { sessionToken: rawToken, sessionSnapshot } : {}),
    });
  });

  const PASSWORD_AUTH_DISABLED_MSG =
    'Username, email, and password authentication is disabled. Sign in with Google, GitHub, or a passkey.';
  const TWO_FACTOR_DISABLED_MSG = 'Two-factor verification has been removed.';

  router.get('/username-availability', (_req, res) => {
    res.status(410).json({
      available: false,
      valid: false,
      error: PASSWORD_AUTH_DISABLED_MSG,
      message: PASSWORD_AUTH_DISABLED_MSG,
    });
  });

  router.post('/register', (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });

  router.post('/verify-email', (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });

  router.post('/resend-code', (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });

  router.post('/login', (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });

  router.post('/mfa/send-email-code', (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });

  router.post('/mfa/verify', (_req, res) => {
    res.status(410).json({ error: TWO_FACTOR_DISABLED_MSG });
  });

  router.post('/magic-link/request', (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG, configured: false });
  });

  router.post('/magic-link/verify', (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });

  router.post('/forgot-password', (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG, configured: false });
  });

  router.post('/reset-password', (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });

  router.post('/recovery/verify', (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });

  router.post('/firebase', async (req, res) => {
    const ip = getClientIp(req);
    const rl = await consumeRateLimit(`fb:${ip}`, 30, 300);
    if (!rl.allowed) {
      res.status(429).json({ error: `Too many sign-in attempts. Wait ${rl.retryAfterSeconds}s.` });
      return;
    }

    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken) {
      res.status(400).json({ error: 'Missing Firebase ID token.' });
      return;
    }

    try {
      const profile = await verifyFirebaseIdToken(idToken);
      const meta = extractClientMeta(req);

      const outcome = await mutateAuthDb((db) => {
        const nowIso = new Date().toISOString();
        let providerLink = db.providers.find(
          (p) =>
            p.provider === 'google' &&
            (p.providerAccountId === profile.uid || p.email === profile.email)
        );
        let user = providerLink
          ? db.users.find((u) => u.id === providerLink!.userId)
          : db.users.find((u) => u.email === profile.email);

        if (!user) {
          const { lower, display } = sanitizeUniqueUsername(
            db,
            profile.displayName || profile.email.split('@')[0]
          );
          user = {
            id: `usr-fb-${profile.uid.slice(0, 28)}`,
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
            provider: 'google',
            providerAccountId: profile.uid,
            email: profile.email,
            displayName: profile.displayName,
            avatarUrl: profile.avatarUrl,
            linkedAt: nowIso,
            lastUsedAt: nowIso,
          };
          db.providers.push(providerLink);
        } else {
          providerLink.providerAccountId = profile.uid;
          providerLink.lastUsedAt = nowIso;
        }

        const suspicious = detectSuspiciousLogin(db, user.id, meta);
        user.lastLoginAt = nowIso;
        const sess = createSessionInDb(db, {
          userId: user.id,
          stage: 'authenticated',
          authMethod: 'google',
          req,
        });
        recordLoginHistory(db, {
          userId: user.id,
          emailAttempted: user.email,
          method: 'google',
          success: true,
          suspicious,
          meta,
        });
        recordSecurityEvent(db, {
          userId: user.id,
          type: 'auth.oauth_login',
          message: 'Signed in via Google.',
          ipAddress: ip,
        });

        return {
          publicUser: toPublicUser(db, user),
          rawUser: user,
          providerLink,
          session: sess.session,
          rawToken: sess.rawToken,
          ttlMs: sess.ttlMs,
        };
      });

      const sealedSnapshot = setAuthCookie(res, outcome.rawToken, outcome.ttlMs, {
        session: outcome.session,
        user: outcome.rawUser,
        provider: outcome.providerLink,
      });

      res.json({
        authenticated: true,
        stage: 'authenticated',
        user: outcome.publicUser,
        sessionToken: outcome.rawToken,
        sessionSnapshot: sealedSnapshot,
      });
    } catch (err) {
      res.status(401).json({
        error: err instanceof Error ? err.message : 'Google sign-in verification failed.',
      });
    }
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

  router.post('/change-password', (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });

  // ── TOTP Two-Factor Authentication (Removed) ───────────────────────────────
  router.post('/totp/setup', (_req, res) => {
    res.status(410).json({ error: TWO_FACTOR_DISABLED_MSG });
  });

  router.post('/totp/confirm', (_req, res) => {
    res.status(410).json({ error: TWO_FACTOR_DISABLED_MSG });
  });

  router.post('/totp/disable', (_req, res) => {
    res.status(410).json({ error: TWO_FACTOR_DISABLED_MSG });
  });

  router.post('/recovery-codes/regenerate', (_req, res) => {
    res.status(410).json({ error: TWO_FACTOR_DISABLED_MSG });
  });

  // ── WebAuthn Passkeys ──────────────────────────────────────────────────────
  router.post('/passkeys/register/options', async (req, res) => {
    const db = readAuthDb();
    hydratePasskeyVaultIntoDb(db, readPasskeyVaultFromReq(req));
    const resolved = findSessionFromReq(db, req);
    if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') {
      res.status(401).json({ error: 'Sign in first to register a passkey.' });
      return;
    }
    const existing = db.passkeys.filter((p) => p.userId === resolved.user.id);
    const { options, challengeKey, sealedChallenge } = await createPasskeyRegistrationOptions(
      req,
      resolved.user,
      existing
    );
    setPasskeyChallengeCookie(res, { sid: challengeKey, sealedChallenge });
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
    const challengeCookie = readPasskeyChallengeCookie(req);
    clearPasskeyChallengeCookie(res);
    const name =
      typeof req.body?.name === 'string' && req.body.name.trim()
        ? req.body.name.trim().slice(0, 60)
        : 'Passkey device';
    const verified = await verifyPasskeyRegistration({
      userId: resolvedSnap.user.id,
      response: req.body?.response,
      sealedChallenge: challengeCookie?.sealedChallenge,
    });
    if (!verified.verified || !verified.credentialId || !verified.publicKeyBase64) {
      res.status(400).json({ error: verified.error || 'Could not register passkey.' });
      return;
    }

    const vault = readPasskeyVaultFromReq(req);
    const updated = await mutateAuthDb((db) => {
      hydratePasskeyVaultIntoDb(db, vault);
      const resolvedInDb = findSessionFromReq(db, req);
      const user =
        (resolvedInDb && !('expired' in resolvedInDb) ? resolvedInDb.user : null) ??
        db.users.find((u) => u.id === resolvedSnap.user.id);
      if (!user) {
        return { error: 'Session expired. Please sign in again.', status: 401 as const };
      }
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
      return {
        status: 200 as const,
        user: toPublicUser(db, user),
        rawUser: user,
        dbSnapshot: db,
      };
    });

    if ('error' in updated) {
      res.status(updated.status).json({ error: updated.error });
      return;
    }
    setPasskeyVaultCookie(res, updated.dbSnapshot, updated.rawUser);
    res.json({ ok: true, user: updated.user });
  });

  router.patch('/passkeys/:id', async (req, res) => {
    const ip = getClientIp(req);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 60) : '';
    if (!name) {
      res.status(400).json({ error: 'Enter a valid passkey name.' });
      return;
    }
    const vault = readPasskeyVaultFromReq(req);
    const result = await mutateAuthDb((db) => {
      hydratePasskeyVaultIntoDb(db, vault);
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') return null;
      const pk = db.passkeys.find((p) => p.id === req.params.id && p.userId === resolved.user.id);
      if (!pk) return null;
      pk.name = name;
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: 'auth.passkey_renamed',
        message: `Renamed passkey to "${name}".`,
        ipAddress: ip,
      });
      return { user: resolved.user, db };
    });
    if (!result) {
      res.status(404).json({ error: 'Passkey not found.' });
      return;
    }
    setPasskeyVaultCookie(res, result.db, result.user);
    res.json({ ok: true });
  });

  router.delete('/passkeys/:id', async (req, res) => {
    const ip = getClientIp(req);
    const vault = readPasskeyVaultFromReq(req);
    const result = await mutateAuthDb((db) => {
      hydratePasskeyVaultIntoDb(db, vault);
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') return null;
      const idx = db.passkeys.findIndex((p) => p.id === req.params.id && p.userId === resolved.user.id);
      if (idx === -1) return null;
      const removed = db.passkeys[idx];
      db.passkeys.splice(idx, 1);
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: 'auth.passkey_removed',
        severity: 'warning',
        message: `Removed passkey "${removed.name}".`,
        ipAddress: ip,
      });
      return { user: resolved.user, db };
    });
    if (!result) {
      res.status(404).json({ error: 'Passkey not found.' });
      return;
    }
    setPasskeyVaultCookie(res, result.db, result.user);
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
    hydratePasskeyVaultIntoDb(db, readPasskeyVaultFromReq(req));
    let allowed = db.passkeys;
    if (emailRaw) {
      const user = db.users.find((u) => u.email === emailRaw);
      allowed = user ? db.passkeys.filter((p) => p.userId === user.id) : [];
    }
    const sid = generateOpaqueToken(16);
    const { options, sealedChallenge } = await createPasskeyAuthenticationOptions(
      req,
      sid,
      allowed
    );
    setPasskeyChallengeCookie(res, { sid, sealedChallenge });
    res.json({ options });
  });

  router.post('/passkeys/login/verify', async (req, res) => {
    const ip = getClientIp(req);
    const challengeCookie = readPasskeyChallengeCookie(req);
    if (!challengeCookie) {
      res.status(400).json({ error: 'Passkey challenge session missing. Try again.' });
      return;
    }
    clearPasskeyChallengeCookie(res);
    const response = req.body?.response;
    const credId = typeof response?.id === 'string' ? response.id : '';
    const vault = readPasskeyVaultFromReq(req);
    const dbSnap = readAuthDb();
    hydratePasskeyVaultIntoDb(dbSnap, vault);
    const passkey = dbSnap.passkeys.find((p) => p.id === credId);
    if (!passkey) {
      res.status(401).json({ error: 'Passkey not recognized for any Tressle account.' });
      return;
    }

    const verified = await verifyPasskeyAuthentication({
      challengeSessionId: challengeCookie.sid,
      response,
      credential: passkey,
      sealedChallenge: challengeCookie.sealedChallenge,
    });
    if (!verified.verified) {
      res.status(401).json({ error: verified.error || 'Passkey verification failed.' });
      return;
    }

    const meta = extractClientMeta(req);
    const outcome = await mutateAuthDb((db) => {
      hydratePasskeyVaultIntoDb(db, vault);
      const pk = db.passkeys.find((p) => p.id === passkey.id);
      if (!pk) return null;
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
      const providerLink = db.providers.find((p) => p.userId === user.id);
      return {
        user: toPublicUser(db, user),
        rawUser: user,
        providerLink,
        suspicious,
        session: sess.session,
        rawToken: sess.rawToken,
        ttlMs: sess.ttlMs,
        dbSnapshot: db,
      };
    });

    if (!outcome) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const sealedSnapshot = setAuthCookie(res, outcome.rawToken, outcome.ttlMs, {
      session: outcome.session,
      user: outcome.rawUser,
      provider: outcome.providerLink,
    });
    setPasskeyVaultCookie(res, outcome.dbSnapshot, outcome.rawUser);
    if (outcome.suspicious) {
      notifySuspiciousLoginAsync(outcome.rawUser, meta, 'Passkey');
    }
    res.json({
      authenticated: true,
      stage: 'authenticated',
      user: outcome.user,
      sessionToken: outcome.rawToken,
      sessionSnapshot: sealedSnapshot,
    });
  });

  // ── Google & GitHub OAuth Popup Start & Unlink ─────────────────────────────
  router.get('/oauth/:provider/start', (req, res) => {
    const provider = req.params.provider;
    if (provider !== 'google' && provider !== 'github') {
      res.status(400).json({ error: 'Unsupported OAuth provider.' });
      return;
    }

    const mode = req.query.mode === 'link' ? 'link' : 'login';
    const flow: OAuthFlowMode =
      req.query.flow === 'app' ? 'app' : req.query.flow === 'redirect' ? 'redirect' : 'popup';
    const appChallenge =
      typeof req.query.appChallenge === 'string' ? req.query.appChallenge.trim() : undefined;
    const requireOtp = false;
    let linkToUserId: string | null = null;

    if (flow === 'app' && !isValidAppChallenge(appChallenge)) {
      res.status(400).json({ error: 'Invalid app sign-in challenge.' });
      return;
    }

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
      flow,
      appChallenge,
    });
    if (!result.ok) {
      res.status(503).json({ error: result.error, configured: false });
      return;
    }
    res.json({ authUrl: result.authUrl, provider });
  });

  // Exchange a single-use PKCE-bound ticket handed back to the Android app via deep link
  router.post('/oauth/app-exchange', async (req, res) => {
    const schema = z.object({
      ticket: z.string().min(10).max(16384),
      codeVerifier: z.string().min(32).max(160),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid app sign-in handoff.' });
      return;
    }

    const redeemed = consumeAppAuthTicket(parsed.data.ticket, parsed.data.codeVerifier);
    if (!redeemed) {
      res.status(401).json({ error: 'Sign-in link expired or could not be verified. Please try again.' });
      return;
    }

    if (redeemed.mode === 'link') {
      res.json({ ok: true, mode: 'link' });
      return;
    }

    const sessionData = redeemed.sessionData as SessionRecord | undefined;
    const userData = redeemed.userData as UserRecord | undefined;
    const providerData = redeemed.providerData as (SessionCookieSnapshot['provider'] & { userId?: string }) | undefined;

    if (!redeemed.rawToken || !sessionData || !userData) {
      res.status(401).json({ error: 'Incomplete sign-in session. Please try again.' });
      return;
    }

    const publicUser = await mutateAuthDb((db) => {
      let existingUser = db.users.find((u) => u.id === userData.id);
      if (!existingUser) {
        existingUser = { ...userData };
        db.users.push(existingUser);
      }
      if (providerData) {
        const hasProvider = db.providers.some(
          (p) => p.provider === providerData.provider && p.providerAccountId === providerData.providerAccountId
        );
        if (!hasProvider) {
          db.providers.push({
            id: providerData.id,
            userId: existingUser.id,
            provider: providerData.provider,
            providerAccountId: providerData.providerAccountId,
            email: providerData.email,
            displayName: providerData.displayName,
            avatarUrl: providerData.avatarUrl,
            linkedAt: providerData.linkedAt,
            lastUsedAt: providerData.lastUsedAt,
          });
        }
      }
      if (!db.sessions.some((s) => s.id === sessionData.id)) {
        db.sessions.push({ ...sessionData });
      }
      return toPublicUser(db, existingUser);
    });

    const ttlMs = redeemed.ttlMs > 0 ? redeemed.ttlMs : SESSION_TTL_MS;
    const sealedSnapshot = setAuthCookie(res, redeemed.rawToken, ttlMs, {
      session: sessionData,
      user: userData,
      provider: providerData
        ? {
            id: providerData.id,
            provider: providerData.provider,
            providerAccountId: providerData.providerAccountId,
            email: providerData.email,
            displayName: providerData.displayName,
            avatarUrl: providerData.avatarUrl,
            linkedAt: providerData.linkedAt,
            lastUsedAt: providerData.lastUsedAt,
          }
        : undefined,
    });

    res.json({
      authenticated: true,
      stage: 'authenticated',
      user: publicUser,
      sessionToken: redeemed.rawToken,
      sessionSnapshot: sealedSnapshot,
    });
  });

  router.delete('/oauth/:provider', async (req, res) => {
    const ip = getClientIp(req);
    const provider = req.params.provider;
    if (provider !== 'google' && provider !== 'github') {
      res.status(400).json({ error: 'Unsupported OAuth provider.' });
      return;
    }

    const vault = readPasskeyVaultFromReq(req);
    const outcome = await mutateAuthDb((db) => {
      hydratePasskeyVaultIntoDb(db, vault);
      const resolved = findSessionFromReq(db, req);
      if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') {
        return { error: 'Authentication required.', status: 401 as const };
      }
      const userId = resolved.user.id;
      const otherProviders = db.providers.filter((p) => p.userId === userId && p.provider !== provider);
      const hasPasskeys = db.passkeys.some((p) => p.userId === userId);
      if (otherProviders.length === 0 && !hasPasskeys) {
        return {
          error: 'Connect another provider or passkey before unlinking your only sign-in method.',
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
      return { status: 200 as const, user: toPublicUser(db, resolved.user), rawUser: resolved.user, db };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    setPasskeyVaultCookie(res, outcome.db, outcome.rawUser);
    res.json({ ok: true, user: outcome.user });
  });

  // ── Account Security Dashboard Data ────────────────────────────────────────
  router.get('/security', (req, res) => {
    const db = readAuthDb();
    hydratePasskeyVaultIntoDb(db, readPasskeyVaultFromReq(req));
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
      partitioned: true,
      path: '/',
    });

    const oauthErr = typeof req.query.error === 'string' ? req.query.error : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const isAppFlow = isAppOAuthState(state);

    const sendCallbackError = (
      errorMsg: string,
      provider?: OAuthProvider,
      flow: OAuthFlowMode = 'popup'
    ) => {
      if (flow === 'app' || isAppFlow) {
        res.status(200).send(renderAppReturnHtml({ ok: false, error: errorMsg }));
        return;
      }
      if (flow === 'redirect') {
        res.redirect(302, `/#auth/error?message=${encodeURIComponent(errorMsg)}`);
        return;
      }
      res.status(200).send(
        renderOAuthPopupResultHtml({
          type: 'OAUTH_AUTH_ERROR',
          provider,
          error: errorMsg,
        })
      );
    };

    if (oauthErr) {
      sendCallbackError('Authorization was cancelled or denied.', undefined, isAppFlow ? 'app' : 'popup');
      return;
    }

    const pending = isAppFlow ? consumeAppOAuthState(state) : consumeOAuthState(state, cookieNonce);
    if (!pending || !code) {
      sendCallbackError(
        'Security check failed (state mismatch or expired). Please try again.',
        undefined,
        isAppFlow ? 'app' : 'popup'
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
          const stableProviderHash = sha256Hex(`${profile.provider}:${profile.providerAccountId}`).slice(0, 24);
          user = {
            id: `usr-${profile.provider}-${stableProviderHash}`,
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
          providerLink,
          user,
          suspicious,
        };
      });

      if ('error' in outcome && outcome.error) {
        sendCallbackError(outcome.error, pending.provider as OAuthProvider, pending.flow);
        return;
      }

      if (pending.flow === 'app' && pending.appChallenge) {
        if ('suspicious' in outcome && outcome.suspicious && outcome.user) {
          notifySuspiciousLoginAsync(outcome.user, meta, pending.provider);
        }
        const ticket = createAppAuthTicket({
          provider: pending.provider,
          mode: outcome.mode ?? 'login',
          rawToken: outcome.rawToken ?? null,
          ttlMs: outcome.ttlMs ?? 0,
          sessionData: 'session' in outcome ? outcome.session : undefined,
          userData: 'user' in outcome ? outcome.user : undefined,
          providerData: 'providerLink' in outcome ? outcome.providerLink : undefined,
          appChallenge: pending.appChallenge,
        });
        res.status(200).send(renderAppReturnHtml({ ok: true, ticket }));
        return;
      }

      if (outcome.rawToken) {
        setAuthCookie(
          res,
          outcome.rawToken,
          outcome.ttlMs,
          'session' in outcome && outcome.session && 'user' in outcome && outcome.user
            ? {
                session: outcome.session,
                user: outcome.user,
                provider: 'providerLink' in outcome ? outcome.providerLink : undefined,
              }
            : undefined
        );
      }
      if ('suspicious' in outcome && outcome.suspicious && outcome.user) {
        notifySuspiciousLoginAsync(outcome.user, meta, pending.provider);
      }

      if (pending.flow === 'redirect') {
        res.redirect(302, '/');
        return;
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
      sendCallbackError(
        err instanceof Error ? err.message : 'OAuth sign-in failed.',
        pending.provider,
        pending.flow
      );
    }
  };

  app.get('/auth/callback', handleOAuthCallback);
  app.get('/auth/callback/', handleOAuthCallback);
}

export function isValidCsrfRequest(req: Request): boolean {
  return validateCsrfOrigin(req);
}

export function resolveAuthenticatedSession(
  req: Request
): { session: SessionRecord; user: UserRecord; db: AuthDatabase } | null {
  const db = readAuthDb();
  hydratePasskeyVaultIntoDb(db, readPasskeyVaultFromReq(req));
  const resolved = findSessionFromReq(db, req);
  if (!resolved || 'expired' in resolved || resolved.session.stage !== 'authenticated') {
    return null;
  }
  if (resolved.hydratedFromSnapshot) {
    const snapUser = resolved.user;
    const snapSession = resolved.session;
    const snapProvider = resolved.snapshotProvider;
    void mutateAuthDb((persistDb) => {
      if (!persistDb.users.some((u) => u.id === snapUser.id)) {
        persistDb.users.push({ ...snapUser });
      }
      if (!persistDb.sessions.some((s) => s.tokenHash === snapSession.tokenHash)) {
        persistDb.sessions.unshift({ ...snapSession });
      }
      if (
        snapProvider &&
        !persistDb.providers.some(
          (p) => p.userId === snapUser.id && p.provider === snapProvider.provider
        )
      ) {
        persistDb.providers.push({ ...snapProvider, userId: snapUser.id });
      }
    }).catch(() => undefined);
  }
  return { session: resolved.session, user: resolved.user, db };
}

