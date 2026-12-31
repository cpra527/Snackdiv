import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { decryptSecret, encryptSecret, sha256Hex, timingSafeEqualHex } from './crypto.ts';
import { getAppBaseUrl } from './passkeys.ts';

export type OAuthProvider = 'google' | 'github';

export const OAUTH_STATE_COOKIE = 'pendiv_oauth_nonce';

export type OAuthFlowMode = 'popup' | 'redirect' | 'app';

interface PendingOAuthState {
  provider: OAuthProvider;
  nonceHash: string;
  linkToUserId: string | null;
  requireOtp: boolean;
  flow: OAuthFlowMode;
  appChallenge?: string;
  expiresAt: number;
}

interface SealedOAuthCookie {
  s: string;
  n: string;
  p: OAuthProvider;
  l: string | null;
  r: boolean;
  f?: 'p' | 'r';
  e: number;
}

const STATE_TTL_MS = 10 * 60 * 1000;
const APP_TICKET_TTL_MS = 90 * 1000;
const APP_STATE_PREFIX = 'app1.';
const PKCE_CHALLENGE_RE = /^[A-Za-z0-9_-]{43,64}$/;

declare global {
  var __pendivOAuthStates: Map<string, PendingOAuthState> | undefined;
  var __pendivConsumedOAuthStates: Map<string, number> | undefined;
  var __pendivConsumedAppTickets: Map<string, number> | undefined;
}

function getPendingStates(): Map<string, PendingOAuthState> {
  if (!globalThis.__pendivOAuthStates) {
    globalThis.__pendivOAuthStates = new Map();
  }
  const map = globalThis.__pendivOAuthStates;
  const now = Date.now();
  for (const [k, v] of map.entries()) {
    if (v.expiresAt < now) map.delete(k);
  }
  return map;
}

function getConsumedStates(): Map<string, number> {
  if (!globalThis.__pendivConsumedOAuthStates) {
    globalThis.__pendivConsumedOAuthStates = new Map();
  }
  const map = globalThis.__pendivConsumedOAuthStates;
  const now = Date.now();
  for (const [k, exp] of map.entries()) {
    if (exp < now) map.delete(k);
  }
  return map;
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

export function isGitHubOAuthConfigured(): boolean {
  return Boolean(process.env.GITHUB_CLIENT_ID?.trim() && process.env.GITHUB_CLIENT_SECRET?.trim());
}

export function getOAuthRedirectUri(req: Request): string {
  return `${getAppBaseUrl(req)}/auth/callback`;
}

function hashNonce(nonce: string): string {
  return crypto.createHash('sha256').update(nonce).digest('hex');
}

function getConsumedAppTickets(): Map<string, number> {
  if (!globalThis.__pendivConsumedAppTickets) {
    globalThis.__pendivConsumedAppTickets = new Map();
  }
  const map = globalThis.__pendivConsumedAppTickets;
  const now = Date.now();
  for (const [k, exp] of map.entries()) {
    if (exp < now) map.delete(k);
  }
  return map;
}

export function isValidAppChallenge(challenge: unknown): challenge is string {
  return typeof challenge === 'string' && PKCE_CHALLENGE_RE.test(challenge);
}

export function beginOAuthAuthorization(params: {
  req: Request;
  res: Response;
  provider: OAuthProvider;
  linkToUserId: string | null;
  requireOtp: boolean;
  flow?: OAuthFlowMode;
  appChallenge?: string;
}): { ok: true; authUrl: string } | { ok: false; error: string } {
  const { req, res, provider, linkToUserId, requireOtp, flow = 'popup', appChallenge } = params;

  if (provider === 'google' && !isGoogleOAuthConfigured()) {
    return {
      ok: false,
      error: 'Google sign-in is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Settings → Secrets.',
    };
  }
  if (provider === 'github' && !isGitHubOAuthConfigured()) {
    return {
      ok: false,
      error: 'GitHub sign-in is not configured yet. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in Settings → Secrets.',
    };
  }
  if (flow === 'app' && !isValidAppChallenge(appChallenge)) {
    return {
      ok: false,
      error: 'Invalid app sign-in challenge.',
    };
  }

  const nonce = crypto.randomBytes(24).toString('base64url');
  const expiresAt = Date.now() + STATE_TTL_MS;
  const nonceHash = hashNonce(nonce);

  const state =
    flow === 'app' && appChallenge
      ? `${APP_STATE_PREFIX}${encryptSecret(
          JSON.stringify({
            p: provider,
            n: nonceHash,
            l: linkToUserId,
            r: requireOtp,
            c: appChallenge,
            e: expiresAt,
          })
        )}`
      : crypto.randomBytes(24).toString('base64url');

  const store = getPendingStates();
  store.set(state, {
    provider,
    nonceHash,
    linkToUserId,
    requireOtp,
    flow,
    appChallenge: flow === 'app' ? appChallenge : undefined,
    expiresAt,
  });

  const sealedPayload: SealedOAuthCookie = {
    s: sha256Hex(state),
    n: nonceHash,
    p: provider,
    l: linkToUserId,
    r: requireOtp,
    f: flow === 'redirect' ? 'r' : 'p',
    e: expiresAt,
  };

  // Sealed with AES-256-GCM and path '/' so callbacks work reliably across Vercel serverless instances & iframes
  res.cookie(OAUTH_STATE_COOKIE, encryptSecret(JSON.stringify(sealedPayload)), {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
    maxAge: STATE_TTL_MS,
  });

  const redirectUri = getOAuthRedirectUri(req);

  if (provider === 'google') {
    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID!.trim());
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('access_type', 'online');
    authUrl.searchParams.set('prompt', 'select_account');
    return { ok: true, authUrl: authUrl.toString() };
  }

  const authUrl = new URL('https://github.com/login/oauth/authorize');
  authUrl.searchParams.set('client_id', process.env.GITHUB_CLIENT_ID!.trim());
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('scope', 'read:user user:email');
  authUrl.searchParams.set('state', state);
  return { ok: true, authUrl: authUrl.toString() };
}

export function consumeOAuthState(
  state: string,
  cookieValue: string | undefined
): PendingOAuthState | null {
  if (!state || !cookieValue) return null;

  const stateHash = sha256Hex(state);
  const consumed = getConsumedStates();
  if (consumed.has(stateHash)) {
    return null;
  }

  const store = getPendingStates();
  const pending = store.get(state);
  store.delete(state);

  const decrypted = decryptSecret(cookieValue);
  if (decrypted) {
    try {
      const sealed = JSON.parse(decrypted) as Partial<SealedOAuthCookie>;
      if (
        typeof sealed.s === 'string' &&
        typeof sealed.n === 'string' &&
        (sealed.p === 'google' || sealed.p === 'github') &&
        typeof sealed.e === 'number' &&
        sealed.e >= Date.now() &&
        timingSafeEqualHex(sealed.s, stateHash)
      ) {
        if (pending && !timingSafeEqualHex(pending.nonceHash, sealed.n)) {
          return null;
        }
        consumed.set(stateHash, sealed.e);
        return {
          provider: sealed.p,
          nonceHash: sealed.n,
          linkToUserId: typeof sealed.l === 'string' ? sealed.l : null,
          requireOtp: Boolean(sealed.r),
          flow: sealed.f === 'r' ? 'redirect' : 'popup',
          expiresAt: sealed.e,
        };
      }
    } catch {
      return null;
    }
  }

  // Fallback for raw nonce cookie when running in same memory space
  if (!pending || pending.expiresAt < Date.now()) return null;
  const expected = Buffer.from(pending.nonceHash, 'hex');
  const actual = Buffer.from(hashNonce(cookieValue), 'hex');
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    return null;
  }
  consumed.set(stateHash, pending.expiresAt);
  return pending;
}

export function isAppOAuthState(state: string): boolean {
  return typeof state === 'string' && state.startsWith(APP_STATE_PREFIX);
}

export function consumeAppOAuthState(state: string): PendingOAuthState | null {
  if (!isAppOAuthState(state)) return null;
  const stateHash = sha256Hex(state);
  const consumed = getConsumedStates();
  if (consumed.has(stateHash)) return null;

  const decrypted = decryptSecret(state.slice(APP_STATE_PREFIX.length));
  if (!decrypted) return null;
  try {
    const parsed = JSON.parse(decrypted) as {
      p?: unknown;
      n?: unknown;
      l?: unknown;
      r?: unknown;
      c?: unknown;
      e?: unknown;
    };
    if (
      (parsed.p !== 'google' && parsed.p !== 'github') ||
      typeof parsed.n !== 'string' ||
      typeof parsed.e !== 'number' ||
      parsed.e < Date.now() ||
      !isValidAppChallenge(parsed.c)
    ) {
      return null;
    }
    consumed.set(stateHash, parsed.e);
    getPendingStates().delete(state);
    return {
      provider: parsed.p,
      nonceHash: parsed.n,
      linkToUserId: typeof parsed.l === 'string' ? parsed.l : null,
      requireOtp: Boolean(parsed.r),
      flow: 'app',
      appChallenge: parsed.c,
      expiresAt: parsed.e,
    };
  } catch {
    return null;
  }
}

export interface AppAuthTicketPayload {
  provider: OAuthProvider;
  mode: 'login' | 'link';
  rawToken: string | null;
  ttlMs: number;
  sessionData?: unknown;
  userData?: unknown;
  providerData?: unknown;
  appChallenge: string;
}

export function createAppAuthTicket(payload: AppAuthTicketPayload): string {
  const expiresAt = Date.now() + APP_TICKET_TTL_MS;
  return encryptSecret(
    JSON.stringify({
      ...payload,
      j: crypto.randomBytes(12).toString('base64url'),
      e: expiresAt,
    })
  );
}

export function consumeAppAuthTicket(
  ticket: string,
  codeVerifier: string
): AppAuthTicketPayload | null {
  if (!ticket || typeof codeVerifier !== 'string' || codeVerifier.length < 32 || codeVerifier.length > 160) {
    return null;
  }
  const ticketHash = sha256Hex(ticket);
  const consumed = getConsumedAppTickets();
  if (consumed.has(ticketHash)) return null;

  const decrypted = decryptSecret(ticket);
  if (!decrypted) return null;
  try {
    const parsed = JSON.parse(decrypted) as Partial<AppAuthTicketPayload> & { e?: number };
    if (
      typeof parsed.e !== 'number' ||
      parsed.e < Date.now() ||
      (parsed.provider !== 'google' && parsed.provider !== 'github') ||
      (parsed.mode !== 'login' && parsed.mode !== 'link') ||
      !isValidAppChallenge(parsed.appChallenge)
    ) {
      return null;
    }

    const expectedChallenge = Buffer.from(parsed.appChallenge);
    const actualChallenge = Buffer.from(
      crypto.createHash('sha256').update(codeVerifier).digest('base64url')
    );
    if (
      expectedChallenge.length !== actualChallenge.length ||
      !crypto.timingSafeEqual(expectedChallenge, actualChallenge)
    ) {
      return null;
    }

    consumed.set(ticketHash, parsed.e);
    return {
      provider: parsed.provider,
      mode: parsed.mode,
      rawToken: typeof parsed.rawToken === 'string' ? parsed.rawToken : null,
      ttlMs: typeof parsed.ttlMs === 'number' ? parsed.ttlMs : 0,
      sessionData: parsed.sessionData,
      userData: parsed.userData,
      providerData: parsed.providerData,
      appChallenge: parsed.appChallenge,
    };
  } catch {
    return null;
  }
}

export interface OAuthProfile {
  provider: OAuthProvider;
  providerAccountId: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  avatarUrl: string | null;
}

export async function exchangeOAuthCodeForProfile(params: {
  req: Request;
  provider: OAuthProvider;
  code: string;
}): Promise<OAuthProfile> {
  const redirectUri = getOAuthRedirectUri(params.req);

  if (params.provider === 'google') {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: params.code,
        client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
        client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    const tokenData = (await tokenRes.json()) as { access_token?: string; error_description?: string };
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || 'Google token exchange failed.');
    }
    const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };
    if (!profileRes.ok || !profile.sub || !profile.email) {
      throw new Error('Could not retrieve Google account profile.');
    }
    return {
      provider: 'google',
      providerAccountId: String(profile.sub),
      email: profile.email.toLowerCase(),
      emailVerified: Boolean(profile.email_verified),
      displayName: profile.name || profile.email.split('@')[0],
      avatarUrl: profile.picture || null,
    };
  }

  // GitHub
  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID!.trim(),
      client_secret: process.env.GITHUB_CLIENT_SECRET!.trim(),
      code: params.code,
      redirect_uri: redirectUri,
    }),
  });
  const tokenData = (await tokenRes.json()) as { access_token?: string; error_description?: string };
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.error_description || 'GitHub token exchange failed.');
  }

  const [userRes, emailsRes] = await Promise.all([
    fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Tressle-Auth',
      },
    }),
    fetch('https://api.github.com/user/emails', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Tressle-Auth',
      },
    }),
  ]);
  const ghUser = (await userRes.json()) as {
    id?: number;
    login?: string;
    name?: string | null;
    email?: string | null;
    avatar_url?: string | null;
  };
  if (!userRes.ok || !ghUser.id) {
    throw new Error('Could not retrieve GitHub account profile.');
  }

  let primaryEmail = ghUser.email || '';
  let emailVerified = false;
  if (emailsRes.ok) {
    const emails = (await emailsRes.json()) as Array<{
      email: string;
      primary: boolean;
      verified: boolean;
    }>;
    const primary = emails.find((e) => e.primary && e.verified) ?? emails.find((e) => e.verified) ?? emails[0];
    if (primary) {
      primaryEmail = primary.email;
      emailVerified = primary.verified;
    }
  }
  if (!primaryEmail) {
    throw new Error('GitHub account has no accessible email address.');
  }

  return {
    provider: 'github',
    providerAccountId: String(ghUser.id),
    email: primaryEmail.toLowerCase(),
    emailVerified,
    displayName: ghUser.name || ghUser.login || primaryEmail.split('@')[0],
    avatarUrl: ghUser.avatar_url || null,
  };
}

export function renderOAuthPopupResultHtml(payload: {
  type: 'OAUTH_AUTH_SUCCESS' | 'OAUTH_AUTH_ERROR';
  provider?: OAuthProvider;
  stage?: string;
  mode?: 'login' | 'link';
  error?: string;
}): string {
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Tressle Authentication</title>
  <style>
    body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#07080b;color:#f4f6fb;font-family:system-ui,-apple-system,sans-serif;}
    .card{padding:24px 28px;border-radius:14px;border:1px solid rgba(255,255,255,.14);background:#0d1220;text-align:center;max-width:340px;}
    h1{margin:0 0 8px;font-size:16px;}
    p{margin:0;font-size:13px;color:#94a3b8;}
  </style>
</head>
<body>
  <div class="card">
    <h1>${payload.type === 'OAUTH_AUTH_SUCCESS' ? 'Authentication complete' : 'Authentication cancelled'}</h1>
    <p>${payload.type === 'OAUTH_AUTH_SUCCESS' ? 'Returning you to Tressle...' : 'You can close this window and try again.'}</p>
  </div>
  <script>
    (function(){
      var data = ${safeJson};
      var sentToOpener = false;
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(data, window.location.origin);
          sentToOpener = true;
        }
      } catch (e) {}
      if (sentToOpener) {
        setTimeout(function(){ window.close(); }, 300);
      } else {
        var nextUrl = data.type === 'OAUTH_AUTH_SUCCESS'
          ? '/'
          : '/#auth/error?message=' + encodeURIComponent(data.error || 'Authentication failed.');
        setTimeout(function(){ window.location.replace(nextUrl); }, 250);
      }
    })();
  </script>
</body>
</html>`;
}

export function renderAppReturnHtml(params: {
  ok: boolean;
  ticket?: string;
  error?: string;
}): string {
  const qs = params.ok && params.ticket
    ? `ticket=${encodeURIComponent(params.ticket)}`
    : `error=${encodeURIComponent(params.error || 'Authentication failed.')}`;
  const deepLink = `app.pendiv.android://auth/callback?${qs}`;
  const intentLink = `intent://auth/callback?${qs}#Intent;scheme=app.pendiv.android;package=app.pendiv.android;end`;
  const safeDeepLinkJson = JSON.stringify(deepLink).replace(/</g, '\\u003c');
  const safeIntentAttr = intentLink
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const safeTitle = params.ok ? 'Returning to Tressle…' : 'Sign-in cancelled';
  const safeSubtitle = params.ok
    ? 'Tap the button below if the Tressle app does not open automatically.'
    : 'Tap the button below to return to the Tressle app and try again.';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Tressle</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#000000;color:#ffffff;font-family:system-ui,-apple-system,sans-serif;padding:24px;box-sizing:border-box;}
    .card{width:100%;max-width:360px;border:1px solid #202020;background:#0A0A0A;border-radius:14px;padding:24px;text-align:center;}
    h1{margin:0 0 8px;font-size:18px;font-weight:600;letter-spacing:-0.01em;}
    p{margin:0 0 20px;font-size:13px;line-height:1.5;color:#A1A1AA;}
    a.btn{display:inline-flex;align-items:center;justify-content:center;width:100%;height:42px;border-radius:10px;background:#2563EB;color:#ffffff;text-decoration:none;font-size:13.5px;font-weight:600;}
  </style>
</head>
<body>
  <div class="card">
    <h1>${safeTitle}</h1>
    <p>${safeSubtitle}</p>
    <a class="btn" href="${safeIntentAttr}">Open Tressle App</a>
  </div>
  <script>
    (function(){
      var target = ${safeDeepLinkJson};
      try { window.location.href = target; } catch (e) {}
    })();
  </script>
</body>
</html>`;
}
