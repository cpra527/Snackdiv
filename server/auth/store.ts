import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AuthDatabase, PublicUser, UserRecord } from './types.ts';

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_SERVERLESS
  ? path.resolve(os.tmpdir(), 'pendiv-data')
  : path.resolve(process.cwd(), 'data');
const AUTH_DB_FILE = path.resolve(DATA_DIR, 'auth.json');
if (!AUTH_DB_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid authentication storage path');
}

function createEmptyDb(): AuthDatabase {
  return {
    version: 1,
    users: [],
    credentials: [],
    providers: [],
    sessions: [],
    verificationTokens: [],
    passwordResetTokens: [],
    magicLinkTokens: [],
    twoFactor: [],
    recoveryCodes: [],
    passkeys: [],
    trustedDevices: [],
    loginHistory: [],
    securityEvents: [],
    rateLimits: [],
  };
}

let customFileOverride: string | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function resolveDbFile(): string {
  if (customFileOverride) return customFileOverride;
  return AUTH_DB_FILE;
}

/**
 * Allows automated tests to isolate storage into a temp file without touching data/auth.json.
 */
export function setAuthDbFileForTests(filePath: string | null): void {
  if (filePath === null) {
    customFileOverride = null;
    return;
  }
  const resolved = path.resolve(filePath);
  customFileOverride = resolved;
}

export function readAuthDb(): AuthDatabase {
  const file = resolveDbFile();
  try {
    if (!fs.existsSync(file)) return createEmptyDb();
    const raw = fs.readFileSync(file, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AuthDatabase>;
    return {
      version: 1,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      credentials: Array.isArray(parsed.credentials) ? parsed.credentials : [],
      providers: Array.isArray(parsed.providers) ? parsed.providers : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      verificationTokens: Array.isArray(parsed.verificationTokens) ? parsed.verificationTokens : [],
      passwordResetTokens: Array.isArray(parsed.passwordResetTokens) ? parsed.passwordResetTokens : [],
      magicLinkTokens: Array.isArray(parsed.magicLinkTokens) ? parsed.magicLinkTokens : [],
      twoFactor: Array.isArray(parsed.twoFactor) ? parsed.twoFactor : [],
      recoveryCodes: Array.isArray(parsed.recoveryCodes) ? parsed.recoveryCodes : [],
      passkeys: Array.isArray(parsed.passkeys) ? parsed.passkeys : [],
      trustedDevices: Array.isArray(parsed.trustedDevices) ? parsed.trustedDevices : [],
      loginHistory: Array.isArray(parsed.loginHistory) ? parsed.loginHistory : [],
      securityEvents: Array.isArray(parsed.securityEvents) ? parsed.securityEvents : [],
      rateLimits: Array.isArray(parsed.rateLimits) ? parsed.rateLimits : [],
    };
  } catch {
    return createEmptyDb();
  }
}

function writeAuthDbSync(db: AuthDatabase): void {
  const file = resolveDbFile();
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  // Bound log tables to keep storage compact and responsive
  if (db.loginHistory.length > 500) {
    db.loginHistory = db.loginHistory.slice(0, 500);
  }
  if (db.securityEvents.length > 800) {
    db.securityEvents = db.securityEvents.slice(0, 800);
  }
  const now = Date.now();
  db.rateLimits = db.rateLimits.filter((b) => b.resetAt > now);

  const tmp = path.resolve(dir, `${path.basename(file)}.${crypto.randomBytes(4).toString('hex')}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, file);
}

export async function mutateAuthDb<T>(mutator: (db: AuthDatabase) => T | Promise<T>): Promise<T> {
  let result!: T;
  let caught: unknown;
  let hasError = false;

  const task = writeQueue.then(async () => {
    try {
      const db = readAuthDb();
      result = await mutator(db);
      writeAuthDbSync(db);
    } catch (err) {
      hasError = true;
      caught = err;
    }
  });

  writeQueue = task.then(() => undefined, () => undefined);
  await task;
  if (hasError) throw caught;
  return result;
}

export function toPublicUser(db: AuthDatabase, user: UserRecord): PublicUser {
  const hasPassword = db.credentials.some((c) => c.userId === user.id);
  const totp = db.twoFactor.find((t) => t.userId === user.id);
  const passkeysCount = db.passkeys.filter((p) => p.userId === user.id).length;
  const recoveryCodesRemaining = db.recoveryCodes.filter(
    (rc) => rc.userId === user.id && rc.usedAt === null
  ).length;
  const linkedProviders = db.providers
    .filter((p) => p.userId === user.id)
    .map((p) => ({
      provider: p.provider,
      email: p.email,
      displayName: p.displayName,
      avatarUrl: p.avatarUrl,
      linkedAt: p.linkedAt,
      lastUsedAt: p.lastUsedAt,
    }));

  return {
    id: user.id,
    fullName: user.fullName,
    username: user.displayUsername,
    email: user.email,
    avatarUrl: user.avatarUrl,
    role: user.role,
    emailVerified: user.emailVerified,
    hasPassword,
    twoFactorEnabled: Boolean(totp?.enabled),
    passkeysCount,
    recoveryCodesRemaining,
    linkedProviders,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}
