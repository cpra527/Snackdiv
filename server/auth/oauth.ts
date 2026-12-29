import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { getAppBaseUrl } from './passkeys.ts';

export type OAuthProvider = 'google' | 'github';

export const OAUTH_STATE_COOKIE = 'pendiv_oauth_nonce';

interface PendingOAuthState {
  provider: OAuthProvider;
  nonceHash: string;
  linkToUserId: string | null;
  requireOtp: boolean;
  expiresAt: number;
}

const STATE_TTL_MS = 10 * 60 * 1000;

declare global {
  var __pendivOAuthStates: Map<string, PendingOAuthState> | undefined;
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
}): { ok: true; authUrl: string } | { ok: false; error: string } {
  const { req, res, provider, linkToUserId, requireOtp } = params;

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
  const store = getPendingStates();
  store.set(state, {
    provider,
    nonceHash: hashNonce(nonce),
    linkToUserId,
    requireOtp,
    expiresAt: Date.now() + STATE_TTL_MS,
  });

  // MUST stay unpartitioned so top-level OAuth popup redirect can read it back
  res.cookie(OAUTH_STATE_COOKIE, nonce, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/auth/callback',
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
  cookieNonce: string | undefined
): PendingOAuthState | null {
  if (!state || !cookieNonce) return null;
  const store = getPendingStates();
  const pending = store.get(state);
  store.delete(state);
  if (!pending || pending.expiresAt < Date.now()) return null;

  const expected = Buffer.from(pending.nonceHash, 'hex');
  const actual = Buffer.from(hashNonce(cookieNonce), 'hex');
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    return null;
  }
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
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(data, window.location.origin);
        }
      } catch (e) {}
      setTimeout(function(){ window.close(); }, 180);
    })();
  </script>
</body>
</html>`;
}
