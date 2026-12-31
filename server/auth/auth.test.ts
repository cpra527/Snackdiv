import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import express from 'express';
import { generateSync } from 'otplib';
import {
  decryptSecret,
  encryptSecret,
  evaluatePasswordStrength,
  hashPassword,
  verifyPassword,
} from './crypto.ts';
import { mountAuthRoutes, PASSKEY_VAULT_COOKIE } from './routes.ts';
import {
  beginOAuthAuthorization,
  consumeAppAuthTicket,
  consumeAppOAuthState,
  consumeOAuthState,
  createAppAuthTicket,
  isAppOAuthState,
  OAUTH_STATE_COOKIE,
} from './oauth.ts';
import { getAppBaseUrl, sealChallengePayload, unsealChallengePayload } from './passkeys.ts';
import { setAuthDbFileForTests } from './store.ts';
import vercelHandler from '../vercel-entry.ts';
import { createRecoveryCodeRecords, createTotpEnrollment, verifyTotpCode } from './totp.ts';
import { consumeRateLimit, getLockoutDurationMinutes } from './rateLimit.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pendiv-auth-test-'));
const tmpDbFile = path.join(tmpDir, 'auth.json');

let server: ReturnType<express.Express['listen']>;
let baseUrl = '';

function extractCookies(res: Response): string {
  const setCookies = res.headers.getSetCookie?.() ?? [];
  return setCookies.map((c) => c.split(';')[0]).join('; ');
}

function mergeCookies(prev: string, res: Response): string {
  const map = new Map<string, string>();
  for (const chunk of prev.split(';')) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) map.set(trimmed.slice(0, eq), trimmed.slice(eq + 1));
  }
  const incoming = extractCookies(res);
  for (const chunk of incoming.split(';')) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) map.set(trimmed.slice(0, eq), trimmed.slice(eq + 1));
  }
  return Array.from(map.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

async function api(
  urlPath: string,
  options: {
    method?: string;
    body?: unknown;
    cookie?: string;
    origin?: string | null;
    xrw?: string | null;
  } = {}
) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.cookie) headers.Cookie = options.cookie;
  if (options.origin !== null) {
    headers.Origin = options.origin ?? baseUrl;
  }
  if (options.xrw !== null) {
    headers['X-Requested-With'] = options.xrw ?? 'Pendiv';
  }
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, any>;
  return { res, data, cookie: mergeCookies(options.cookie ?? '', res) };
}

before(async () => {
  setAuthDbFileForTests(tmpDbFile);
  const app = express();
  app.use(express.json());
  mountAuthRoutes(app);
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr !== 'string') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  setAuthDbFileForTests(null);
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('PenDiv Authentication & Security Suite', () => {
  it('hashes and verifies secrets cleanly with pure Node scrypt', async () => {
    const hash = await hashPassword('StrongP@ssword2026!');
    assert.ok(hash.startsWith('scrypt$v1$'), 'Expected scrypt hash prefix');
    assert.equal(await verifyPassword(hash, 'StrongP@ssword2026!'), true);
    assert.equal(await verifyPassword(hash, 'WrongPassword!'), false);
  });

  it('encrypts and decrypts TOTP secrets with AES-256-GCM', async () => {
    const encrypted = encryptSecret('JBSWY3DPEHPK3PXP');
    assert.ok(encrypted.startsWith('v1:'));
    assert.notEqual(encrypted.includes('JBSWY3DPEHPK3PXP'), true);
    assert.equal(decryptSecret(encrypted), 'JBSWY3DPEHPK3PXP');
    assert.equal(decryptSecret('tampered:value:here:nope'), null);
  });

  it('generates and verifies real TOTP codes and recovery codes', async () => {
    const enrollment = await createTotpEnrollment('alex@pendiv.dev');
    assert.ok(enrollment.qrCodeDataUrl.startsWith('data:image/png;base64,'));
    const validCode = generateSync({ secret: enrollment.secret });
    assert.equal(verifyTotpCode(enrollment.secretEncrypted, validCode), true);
    assert.equal(verifyTotpCode(enrollment.secretEncrypted, '000000'), false);

    const { plaintextCodes, records } = createRecoveryCodeRecords('usr-test', 10);
    assert.equal(plaintextCodes.length, 10);
    assert.equal(records.length, 10);
    assert.ok(records[0].codeHash.length === 64);
  });

  it('evaluates password strength and lockout curves accurately', () => {
    assert.equal(evaluatePasswordStrength('12345').score, 0);
    assert.equal(evaluatePasswordStrength('password123').score, 1);
    assert.ok(evaluatePasswordStrength('Str0ng!PenDiv#2026').score >= 3);
    assert.equal(getLockoutDurationMinutes(4), 0);
    assert.equal(getLockoutDurationMinutes(5), 15);
    assert.equal(getLockoutDurationMinutes(8), 30);
  });

  it('enforces CSRF origin validation on mutations', async () => {
    const blocked = await api('/api/auth/logout', {
      method: 'POST',
      origin: 'https://evil.example',
      xrw: null,
    });
    assert.equal(blocked.res.status, 403);

    const allowedVercel = await api('/api/auth/logout', {
      method: 'POST',
      origin: 'https://tressles.vercel.app',
      xrw: null,
    });
    assert.equal(allowedVercel.res.status, 200);

    const prevAppUrl = process.env.APP_URL;
    process.env.APP_URL = 'https://ais-dev.example.run.app';
    try {
      const vercelUrl = getAppBaseUrl({
        headers: { 'x-forwarded-host': 'tressles.vercel.app', 'x-forwarded-proto': 'https' },
      } as any);
      assert.equal(vercelUrl, 'https://tressles.vercel.app');

      const spoofedUrl = getAppBaseUrl({
        headers: { 'x-forwarded-host': 'evil.example', 'x-forwarded-proto': 'https' },
      } as any);
      assert.equal(spoofedUrl, 'https://ais-dev.example.run.app');
    } finally {
      if (prevAppUrl === undefined) delete process.env.APP_URL;
      else process.env.APP_URL = prevAppUrl;
    }
  });

  it('blocks unauthorized access to security dashboard', async () => {
    const unauth = await api('/api/auth/security');
    assert.equal(unauth.res.status, 401);
  });

  it('reports capabilities with password auth disabled and disables email/username/password endpoints', async () => {
    const caps = await api('/api/auth/capabilities');
    assert.equal(caps.res.status, 200);
    assert.equal(caps.data.gmailConfigured, false);
    assert.equal(caps.data.passwordAuthEnabled, false);
    assert.equal(caps.data.supportEmail, 'pendivsupport@gmail.com');
    assert.equal(caps.data.senderConfigured, false);

    const reg = await api('/api/auth/register', { method: 'POST', body: {} });
    assert.equal(reg.res.status, 410);

    const login = await api('/api/auth/login', { method: 'POST', body: {} });
    assert.equal(login.res.status, 410);

    const uname = await api('/api/auth/username-availability?username=alex');
    assert.equal(uname.res.status, 410);

    const magic = await api('/api/auth/magic-link/request', {
      method: 'POST',
      body: { email: 'user@example.com' },
    });
    assert.equal(magic.res.status, 410);

    const forgot = await api('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'user@example.com' },
    });
    assert.equal(forgot.res.status, 410);
    assert.equal(caps.data.twoFactorSupported, false);

    for (const pathDisabled of [
      '/api/auth/totp/setup',
      '/api/auth/totp/confirm',
      '/api/auth/totp/disable',
      '/api/auth/recovery-codes/regenerate',
      '/api/auth/mfa/verify',
    ]) {
      const r = await api(pathDisabled, { method: 'POST', body: {} });
      assert.equal(r.res.status, 410, `Expected 410 for ${pathDisabled}`);
    }
  });

  it('seals WebAuthn challenges and hydrates passkeys from encrypted vault cookie across cold instances', async () => {
    const sealed = sealChallengePayload({
      challenge: 'abc123challenge',
      userId: 'usr-1',
      type: 'register',
      rpID: 'tressles.vercel.app',
      expectedOrigin: 'https://tressles.vercel.app',
      expiresAt: Date.now() + 60_000,
    });
    const unsealed = unsealChallengePayload(sealed);
    assert.ok(unsealed);
    assert.equal(unsealed.challenge, 'abc123challenge');
    assert.equal(unsealed.userId, 'usr-1');

    const nowIso = new Date().toISOString();
    const vaultPayload = encryptSecret(
      JSON.stringify({
        user: {
          id: 'usr-pk-1',
          fullName: 'Alex Rivera',
          username: 'alex',
          displayUsername: 'alex',
          email: 'alex@pendiv.dev',
          avatarUrl: null,
          role: 'member',
          emailVerified: true,
          emailVerifiedAt: nowIso,
          acceptedTermsAt: nowIso,
          acceptedPrivacyAt: nowIso,
          lastLoginAt: nowIso,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        providers: [],
        passkeys: [
          {
            id: 'cred-serverless-1',
            userId: 'usr-pk-1',
            name: 'MacBook Touch ID',
            publicKeyBase64: 'AAAA',
            counter: 1,
            transports: ['internal'],
            deviceType: 'multiDevice',
            backedUp: true,
            createdAt: nowIso,
            lastUsedAt: null,
          },
        ],
      })
    );

    const optRes = await api('/api/auth/passkeys/login/options', {
      method: 'POST',
      body: { email: 'alex@pendiv.dev' },
      cookie: `${PASSKEY_VAULT_COOKIE}=${encodeURIComponent(vaultPayload)}`,
    });
    assert.equal(optRes.res.status, 200);
    assert.ok(Array.isArray(optRes.data.options?.allowCredentials));
    assert.equal(optRes.data.options.allowCredentials[0]?.id, 'cred-serverless-1');
  });

  it('rate limits bursts accurately', async () => {
    const r1 = await consumeRateLimit('test-key-rl', 2, 60);
    const r2 = await consumeRateLimit('test-key-rl', 2, 60);
    const r3 = await consumeRateLimit('test-key-rl', 2, 60);
    assert.equal(r1.allowed, true);
    assert.equal(r2.allowed, true);
    assert.equal(r3.allowed, false);
    assert.ok(r3.retryAfterSeconds > 0);
  });

  it('returns OAuth authorization URLs cleanly for Google and GitHub and hydrates serverless handler', async () => {
    const prevId = process.env.GOOGLE_CLIENT_ID;
    const prevSecret = process.env.GOOGLE_CLIENT_SECRET;
    process.env.GOOGLE_CLIENT_ID = 'test-client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret-long-enough-123';
    try {
      const startRes = await api('/api/auth/oauth/google/start');
      assert.equal(startRes.res.status, 200);
      assert.ok(String(startRes.data.authUrl).includes('accounts.google.com'));

      let cookieVal = '';
      const mockReq = {
        headers: { 'x-forwarded-host': 'tressles.vercel.app', 'x-forwarded-proto': 'https' },
      } as any;
      const mockRes = {
        cookie: (name: string, val: string) => {
          if (name === OAUTH_STATE_COOKIE) cookieVal = val;
        },
      } as any;

      const started = beginOAuthAuthorization({
        req: mockReq,
        res: mockRes,
        provider: 'google',
        linkToUserId: null,
        requireOtp: false,
        flow: 'redirect',
      });
      assert.equal(started.ok, true);
      if (!started.ok) return;
      const u = new URL(started.authUrl);
      assert.equal(u.searchParams.get('redirect_uri'), 'https://tressles.vercel.app/auth/callback');
      const state = u.searchParams.get('state') || '';

      // Clear in-memory state map to simulate hitting a different Vercel lambda instance
      (globalThis as any).__pendivOAuthStates?.clear();

      const consumed = consumeOAuthState(state, cookieVal);
      assert.ok(consumed);
      assert.equal(consumed.provider, 'google');
      assert.equal(consumed.flow, 'redirect');

      // Replay must be rejected
      assert.equal(consumeOAuthState(state, cookieVal), null);
    } finally {
      if (prevId === undefined) delete process.env.GOOGLE_CLIENT_ID;
      else process.env.GOOGLE_CLIENT_ID = prevId;
      if (prevSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
      else process.env.GOOGLE_CLIENT_SECRET = prevSecret;
    }

    assert.equal(typeof vercelHandler, 'function');
  });

  it('supports stateless Android app OAuth state and single-use PKCE handoff tickets', () => {
    const prevId = process.env.GOOGLE_CLIENT_ID;
    const prevSecret = process.env.GOOGLE_CLIENT_SECRET;
    process.env.GOOGLE_CLIENT_ID = 'test-client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret-long-enough-123';
    try {
      const verifier = crypto.randomBytes(32).toString('base64url');
      const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
      const wrongVerifier = crypto.randomBytes(32).toString('base64url');

      const mockReq = {
        headers: { 'x-forwarded-host': 'tressles.vercel.app', 'x-forwarded-proto': 'https' },
      } as any;
      const mockRes = {
        cookie: () => undefined,
      } as any;

      const started = beginOAuthAuthorization({
        req: mockReq,
        res: mockRes,
        provider: 'google',
        linkToUserId: null,
        requireOtp: false,
        flow: 'app',
        appChallenge: challenge,
      });
      assert.equal(started.ok, true);
      if (!started.ok) return;

      const state = new URL(started.authUrl).searchParams.get('state') || '';
      assert.equal(isAppOAuthState(state), true);

      // Simulate Chrome callback hitting a fresh serverless instance without WebView cookies
      (globalThis as any).__pendivOAuthStates?.clear();
      const pending = consumeAppOAuthState(state);
      assert.ok(pending);
      assert.equal(pending.flow, 'app');
      assert.equal(pending.provider, 'google');
      assert.equal(pending.appChallenge, challenge);

      // Replaying state must fail
      assert.equal(consumeAppOAuthState(state), null);

      const ticket = createAppAuthTicket({
        provider: 'google',
        mode: 'login',
        rawToken: 'tok-test-123',
        ttlMs: 60_000,
        appChallenge: challenge,
      });

      // Wrong PKCE verifier must fail without consuming ticket
      assert.equal(consumeAppAuthTicket(ticket, wrongVerifier), null);

      // Valid verifier redeems exactly once
      const redeemed = consumeAppAuthTicket(ticket, verifier);
      assert.ok(redeemed);
      assert.equal(redeemed.rawToken, 'tok-test-123');
      assert.equal(consumeAppAuthTicket(ticket, verifier), null);
    } finally {
      if (prevId === undefined) delete process.env.GOOGLE_CLIENT_ID;
      else process.env.GOOGLE_CLIENT_ID = prevId;
      if (prevSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
      else process.env.GOOGLE_CLIENT_SECRET = prevSecret;
    }
  });
});
