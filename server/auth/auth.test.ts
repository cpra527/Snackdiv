import assert from 'node:assert/strict';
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
import { mountAuthRoutes } from './routes.ts';
import { beginOAuthAuthorization, consumeOAuthState, OAUTH_STATE_COOKIE } from './oauth.ts';
import { getAppBaseUrl } from './passkeys.ts';
import { setAuthDbFileForTests } from './store.ts';
import vercelHandler from '../../api/index.ts';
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
  it('hashes and verifies passwords with Argon2id', async () => {
    const hash = await hashPassword('StrongP@ssword2026!');
    assert.ok(hash.startsWith('$argon2id$'), 'Expected Argon2id hash prefix');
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

  it('evaluates password strength accurately', () => {
    assert.equal(evaluatePasswordStrength('12345').score, 0);
    assert.equal(evaluatePasswordStrength('password123').score, 1);
    assert.ok(evaluatePasswordStrength('Str0ng!PenDiv#2026').score >= 3);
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
      origin: 'https://pendiv.vercel.app',
      xrw: null,
    });
    assert.equal(allowedVercel.res.status, 200);

    const prevAppUrl = process.env.APP_URL;
    process.env.APP_URL = 'https://ais-dev.example.run.app';
    try {
      const vercelUrl = getAppBaseUrl({
        headers: { 'x-forwarded-host': 'pendiv.vercel.app', 'x-forwarded-proto': 'https' },
      } as any);
      assert.equal(vercelUrl, 'https://pendiv.vercel.app');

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

  it('reports honest unconfigured status for external providers without secrets', async () => {
    const caps = await api('/api/auth/capabilities');
    assert.equal(caps.res.status, 200);
    assert.equal(caps.data.gmailConfigured, false);
    assert.equal(caps.data.supportEmail, 'pendivsupport@gmail.com');
    assert.equal(caps.data.senderConfigured, false);

    const oauth = await api('/api/auth/oauth/google/start');
    assert.equal(oauth.res.status, 503);

    const magic = await api('/api/auth/magic-link/request', {
      method: 'POST',
      body: { email: 'user@example.com' },
    });
    assert.equal(magic.res.status, 503);
  });

  it('supports registration, username check, duplicate detection, and rejects weak passwords', async () => {
    const weak = await api('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Alex Rivera',
        username: 'alex_dev',
        email: 'alex@pendiv.test',
        password: 'password',
        confirmPassword: 'password',
        acceptTerms: true,
        acceptPrivacy: true,
      },
    });
    assert.equal(weak.res.status, 400);

    const avail1 = await api('/api/auth/username-availability?username=alex_dev');
    assert.equal(avail1.data.available, true);

    const reg = await api('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Alex Rivera',
        username: 'alex_dev',
        email: 'alex@pendiv.test',
        password: 'Str0ng!PenDiv#2026',
        confirmPassword: 'Str0ng!PenDiv#2026',
        acceptTerms: true,
        acceptPrivacy: true,
      },
    });
    assert.equal(reg.res.status, 201);
    assert.equal(reg.data.stage, 'authenticated');
    assert.equal(reg.data.authenticated, true);

    const avail2 = await api('/api/auth/username-availability?username=alex_dev');
    assert.equal(avail2.data.available, false);

    const dup = await api('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Alex Two',
        username: 'alex_two',
        email: 'alex@pendiv.test',
        password: 'Str0ng!PenDiv#2026',
        confirmPassword: 'Str0ng!PenDiv#2026',
        acceptTerms: true,
        acceptPrivacy: true,
      },
    });
    assert.equal(dup.res.status, 409);
  });

  it('rejects invalid credentials and applies progressive lockout', async () => {
    assert.equal(getLockoutDurationMinutes(4), 0);
    assert.equal(getLockoutDurationMinutes(5), 15);
    assert.equal(getLockoutDurationMinutes(8), 30);

    for (let i = 0; i < 4; i += 1) {
      const fail = await api('/api/auth/login', {
        method: 'POST',
        body: { identifier: 'alex@pendiv.test', password: 'WrongPassword!123' },
      });
      assert.equal(fail.res.status, 401);
    }
    const fifth = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'alex@pendiv.test', password: 'WrongPassword!123' },
    });
    assert.equal(fifth.res.status, 401);

    const locked = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'alex@pendiv.test', password: 'Str0ng!PenDiv#2026' },
    });
    assert.equal(locked.res.status, 423);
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

  it('completes recovery code authentication, session listing, and logout', async () => {
    // Seed a verified user + recovery code directly inside isolated tmp DB for full end-to-end test
    const rawDb = JSON.parse(fs.readFileSync(tmpDbFile, 'utf8'));
    const user = rawDb.users.find((u: any) => u.email === 'alex@pendiv.test');
    user.emailVerified = true;
    user.lockedUntil = null;
    user.failedLoginAttempts = 0;
    const { plaintextCodes, records } = createRecoveryCodeRecords(user.id, 2);
    rawDb.recoveryCodes.push(...records);
    fs.writeFileSync(tmpDbFile, JSON.stringify(rawDb, null, 2));

    const rec = await api('/api/auth/recovery/verify', {
      method: 'POST',
      body: { email: 'alex@pendiv.test', recoveryCode: plaintextCodes[0] },
    });
    assert.equal(rec.res.status, 200);
    assert.equal(rec.data.authenticated, true);

    // Same recovery code must NOT work twice
    const reuse = await api('/api/auth/recovery/verify', {
      method: 'POST',
      body: { email: 'alex@pendiv.test', recoveryCode: plaintextCodes[0] },
    });
    assert.equal(reuse.res.status, 401);

    // Authenticated security dashboard works
    const sec = await api('/api/auth/security', { cookie: rec.cookie });
    assert.equal(sec.res.status, 200);
    assert.ok(sec.data.sessions.length >= 1);
    assert.ok(sec.data.loginHistory.length >= 1);

    // Logout invalidates the session
    const out = await api('/api/auth/logout', { method: 'POST', cookie: rec.cookie });
    assert.equal(out.res.status, 200);

    const meAfter = await api('/api/auth/me', { cookie: rec.cookie });
    assert.equal(meAfter.data.authenticated, false);
    assert.equal(meAfter.data.expired, true);
  });

  it('requires matching email and username on password login and authenticates directly', async () => {
    const mismatch = await api('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'alex@pendiv.test',
        username: 'wrong_username',
        password: 'Str0ng!PenDiv#2026',
      },
    });
    assert.equal(mismatch.res.status, 401);

    const matched = await api('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'alex@pendiv.test',
        username: 'alex_dev',
        password: 'Str0ng!PenDiv#2026',
      },
    });
    assert.equal(matched.res.status, 200);
    assert.equal(matched.data.stage, 'authenticated');
    assert.equal(matched.data.authenticated, true);
    assert.equal(matched.data.user.username, 'alex_dev');

    // Simulate cold Vercel serverless instance wiping local JSON DB
    fs.writeFileSync(tmpDbFile, JSON.stringify({ version: 1, users: [], sessions: [] }));
    const meCold = await api('/api/auth/me', { cookie: matched.cookie });
    assert.equal(meCold.res.status, 200);
    assert.equal(meCold.data.authenticated, true);
    assert.equal(meCold.data.user.username, 'alex_dev');
  });

  it('verifies sealed OAuth state cookies across cold serverless instances and mounts Vercel handler', async () => {
    const prevId = process.env.GOOGLE_CLIENT_ID;
    const prevSecret = process.env.GOOGLE_CLIENT_SECRET;
    process.env.GOOGLE_CLIENT_ID = 'test-client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret-long-enough-123';
    try {
      let cookieVal = '';
      const mockReq = {
        headers: { 'x-forwarded-host': 'pendiv.vercel.app', 'x-forwarded-proto': 'https' },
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
      });
      assert.equal(started.ok, true);
      if (!started.ok) return;
      const u = new URL(started.authUrl);
      assert.equal(u.searchParams.get('redirect_uri'), 'https://pendiv.vercel.app/auth/callback');
      const state = u.searchParams.get('state') || '';

      // Clear in-memory state map to simulate hitting a different Vercel lambda instance
      (globalThis as any).__pendivOAuthStates?.clear();

      const consumed = consumeOAuthState(state, cookieVal);
      assert.ok(consumed);
      assert.equal(consumed.provider, 'google');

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
});
