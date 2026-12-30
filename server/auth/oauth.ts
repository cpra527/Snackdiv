import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { decryptSecret, encryptSecret, sha256Hex, timingSafeEqualHex } from './crypto.ts';
import { getAppBaseUrl } from './passkeys.ts';

export type OAuthProvider = 'google' | 'github';

export const OAUTH_STATE_COOKIE = 'pendiv_oauth_nonce';

export type OAuthFlowMode = 'popup' | 'redirect';

interface PendingOAuthState {
  provider: OAuthProvider;
  nonceHash: string;
  linkToUserId: string | null;
  requireOtp: boolean;
  flow: OAuthFlowMode;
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

declare global {
  var __pendivOAuthStates: Map<string, PendingOAuthState> | undefined;
  var __pendivConsumedOAuthStates: Map<string, number> | undefined;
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

export function beginOAuthAuthorization(params: {
  req: Request;
  res: Response;
  provider: OAuthProvider;
  linkToUserId: string | null;
  requireOtp: boolean;
  flow?: OAuthFlowMode;
}): { ok: true; authUrl: string } | { ok: false; error: string } {
  const { req, res, provider, linkToUserId, requireOtp, flow = 'popup' } = params;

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

  const state = crypto.randomBytes(24).toString('base64url');
  const nonce = crypto.randomBytes(24).toString('base64url');
  const expiresAt = Date.now() + STATE_TTL_MS;
  const nonceHash = hashNonce(nonce);

  const store = getPendingStates();
  store.set(state, {
    provider,
    nonceHash,
    linkToUserId,
    requireOtp,
    flow,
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
        'User-Agent': 'PenDiv-Auth',
      },
    }),
    fetch('https://api.github.com/user/emails', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'PenDiv-Auth',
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
  <title>PenDiv Authentication</title>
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
    <p>${payload.type === 'OAUTH_AUTH_SUCCESS' ? 'Returning you to PenDiv...' : 'You can close this window and try again.'}</p>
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
