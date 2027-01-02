import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { generateVAPIDKeys, sendNotification, setVapidDetails } from 'web-push';
import { mutateMessagingDb, readMessagingDb } from './store.ts';

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const VAPID_FILE = path.resolve(process.cwd(), 'data', 'vapid.json');

interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
  source: 'env' | 'local-file';
}

let cachedVapid: VapidConfig | null | undefined = undefined;
let configured = false;

function resolveVapidConfig(): VapidConfig | null {
  if (cachedVapid !== undefined) return cachedVapid;

  const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:noreply@tressle.app';

  if (envPub && envPriv) {
    cachedVapid = { publicKey: envPub, privateKey: envPriv, subject, source: 'env' };
  } else if (!IS_SERVERLESS) {
    try {
      if (fs.existsSync(VAPID_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf8')) as {
          publicKey?: string;
          privateKey?: string;
        };
        if (parsed.publicKey && parsed.privateKey) {
          cachedVapid = {
            publicKey: parsed.publicKey,
            privateKey: parsed.privateKey,
            subject,
            source: 'local-file',
          };
        }
      }
      if (!cachedVapid) {
        const keys = generateVAPIDKeys();
        const dir = path.dirname(VAPID_FILE);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(
          VAPID_FILE,
          JSON.stringify({ publicKey: keys.publicKey, privateKey: keys.privateKey }, null, 2),
          { encoding: 'utf8', mode: 0o600 }
        );
        cachedVapid = {
          publicKey: keys.publicKey,
          privateKey: keys.privateKey,
          subject,
          source: 'local-file',
        };
      }
    } catch {
      cachedVapid = null;
    }
  } else {
    cachedVapid = null;
  }

  if (cachedVapid && !configured) {
    try {
      setVapidDetails(cachedVapid.subject, cachedVapid.publicKey, cachedVapid.privateKey);
      configured = true;
    } catch {
      cachedVapid = null;
    }
  }

  return cachedVapid;
}

export function getWebPushStatus(): {
  configured: boolean;
  publicKey: string | null;
  source: 'env' | 'local-file' | 'none';
} {
  const cfg = resolveVapidConfig();
  return {
    configured: Boolean(cfg),
    publicKey: cfg?.publicKey ?? null,
    source: cfg?.source ?? 'none',
  };
}

export async function saveUserPushSubscription(params: {
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsedUrl = new URL(params.endpoint);
    if (parsedUrl.protocol !== 'https:') {
      return { ok: false, error: 'Push endpoint must use HTTPS.' };
    }
  } catch {
    return { ok: false, error: 'Invalid push endpoint URL.' };
  }

  if (!params.p256dh || !params.auth) {
    return { ok: false, error: 'Missing push encryption keys.' };
  }

  await mutateMessagingDb((db) => {
    const nowIso = new Date().toISOString();
    const existing = db.pushSubscriptions.find(
      (s) => s.userId === params.userId && s.endpoint === params.endpoint
    );
    if (existing) {
      existing.p256dh = params.p256dh;
      existing.auth = params.auth;
      existing.userAgent = params.userAgent.slice(0, 200);
      existing.updatedAt = nowIso;
    } else {
      db.pushSubscriptions.push({
        id: `psub-${crypto.randomUUID()}`,
        userId: params.userId,
        endpoint: params.endpoint,
        p256dh: params.p256dh,
        auth: params.auth,
        userAgent: params.userAgent.slice(0, 200),
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
    // Keep max 10 devices per user
    const userSubs = db.pushSubscriptions.filter((s) => s.userId === params.userId);
    if (userSubs.length > 10) {
      const oldestIds = new Set(
        userSubs
          .sort((a, b) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime())
          .slice(0, userSubs.length - 10)
          .map((s) => s.id)
      );
      db.pushSubscriptions = db.pushSubscriptions.filter((s) => !oldestIds.has(s.id));
    }
  });
  return { ok: true };
}

export async function removeUserPushSubscription(userId: string, endpoint?: string): Promise<void> {
  await mutateMessagingDb((db) => {
    db.pushSubscriptions = db.pushSubscriptions.filter((s) => {
      if (s.userId !== userId) return true;
      if (!endpoint) return false;
      return s.endpoint !== endpoint;
    });
  });
}

export function countUserPushSubscriptions(userId: string): number {
  const db = readMessagingDb();
  return db.pushSubscriptions.filter((s) => s.userId === userId).length;
}

export async function dispatchWebPushToUser(
  userId: string,
  payload: {
    title: string;
    body: string;
    url: string;
    tag?: string;
  }
): Promise<void> {
  const cfg = resolveVapidConfig();
  if (!cfg) return;

  const db = readMessagingDb();
  const subs = db.pushSubscriptions.filter((s) => s.userId === userId);
  if (subs.length === 0) return;

  const jsonPayload = JSON.stringify({
    title: payload.title.slice(0, 100),
    body: payload.body.slice(0, 180),
    url: payload.url.startsWith('/') ? payload.url : '/messages',
    tag: payload.tag || 'tressle-msg',
    icon: '/assets/tressle-app-icon-192.png?v=2',
    badge: '/assets/tressle-favicon.png?v=2',
  });

  const expiredEndpoints: string[] = [];
  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          jsonPayload,
          { TTL: 60 * 60 * 12 }
        );
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          expiredEndpoints.push(sub.endpoint);
        }
      }
    })
  );

  if (expiredEndpoints.length > 0) {
    const expiredSet = new Set(expiredEndpoints);
    await mutateMessagingDb((mDb) => {
      mDb.pushSubscriptions = mDb.pushSubscriptions.filter(
        (s) => !(s.userId === userId && expiredSet.has(s.endpoint))
      );
    });
  }
}
