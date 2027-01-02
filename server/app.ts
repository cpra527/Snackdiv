import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import type { ReceiptRecord, ResourceCategory } from '../src/types/library';
import {
  calculatePurchasePricing,
  extractLastFourDigits,
  generateReceiptNumber,
  isEligibleForPurchaseReceipt,
} from '../src/utils/receiptLogic';
import { searchFallbackLocations, type DetectedLocationOption } from '../src/data/locationsCatalog';
import { mountAuthRoutes } from './auth/routes.ts';
import { mountMessagingRoutes } from './messaging/routes.ts';
import { mountPostsRoutes } from './posts/routes.ts';
import { mountProfileRoutes } from './profiles/routes.ts';

dotenv.config();

const SESSION_COOKIE = 'sdv_session';
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_SERVERLESS
  ? path.resolve(os.tmpdir(), 'pendiv-data')
  : path.resolve(process.cwd(), 'data');
const RECEIPTS_FILE = path.resolve(DATA_DIR, 'receipts.json');
if (!RECEIPTS_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid receipts storage path');
}

function readAllReceipts(): ReceiptRecord[] {
  try {
    if (!fs.existsSync(RECEIPTS_FILE)) return [];
    const raw = fs.readFileSync(RECEIPTS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ReceiptRecord[]) : [];
  } catch {
    return [];
  }
}

function writeAllReceipts(records: ReceiptRecord[]): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = path.resolve(DATA_DIR, `receipts.${crypto.randomBytes(4).toString('hex')}.tmp`);
  fs.writeFileSync(tmpFile, JSON.stringify(records, null, 2), 'utf8');
  fs.renameSync(tmpFile, RECEIPTS_FILE);
}

function signSessionId(id: string): string {
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(id).digest('base64url');
  return `${id}.${sig}`;
}

function verifySessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const id = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!/^[a-f0-9]{24,64}$/.test(id)) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(id).digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return id;
  } catch {
    return null;
  }
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

function ensureSession(req: Request, res: Response): string {
  const cookies = parseCookies(req.headers.cookie);
  const existing = verifySessionToken(cookies[SESSION_COOKIE]);
  if (existing) return existing;

  const newId = crypto.randomBytes(16).toString('hex');
  const signed = signSessionId(newId);
  res.cookie(SESSION_COOKIE, signed, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
    maxAge: 1000 * 60 * 60 * 24 * 30,
  });
  return newId;
}

function hasValidCsrf(req: Request): boolean {
  const xrw = req.headers['x-requested-with'];
  if (xrw === 'Pendiv' || xrw === 'Snackdiv') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (!origin || !host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host.split(',')[0].trim();
  } catch {
    return false;
  }
}

const VALID_CATEGORIES = new Set<string>([
  'components',
  'patterns',
  'blocks',
  'templates',
  'icons',
  'collection',
]);

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use((req, _res, next) => {
    if (req.body !== undefined && typeof req.body === 'object') {
      (req as { _body?: boolean })._body = true;
    }
    next();
  });
  app.use('/api', (req, res, next) => {
    if (!req.path.startsWith('/profiles/media/')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    next();
  });

  app.use('/api/profiles/me/upload-image', express.json({ limit: '8mb' }));
  app.use('/api/profiles/me/hydrate', express.json({ limit: '2mb' }));
  app.use('/api/profiles/me/core', express.json({ limit: '1mb' }));
  app.use('/api/messaging/attachments/:id/complete', express.json({ limit: '22mb' }));
  app.use('/api/posts/media/upload', express.json({ limit: '22mb' }));
  app.use(express.json({ limit: '250kb' }));

  mountAuthRoutes(app);
  mountProfileRoutes(app);
  mountMessagingRoutes(app);
  mountPostsRoutes(app);

  app.get('/api/realtime/info', (_req, res) => {
    const rawWsUrl = process.env.PUBLIC_WS_URL?.trim() || '';
    let customWsUrl: string | null = null;
    if (rawWsUrl) {
      const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(rawWsUrl)
        ? rawWsUrl
        : rawWsUrl.startsWith('localhost') || rawWsUrl.startsWith('127.')
        ? `ws://${rawWsUrl}`
        : `wss://${rawWsUrl}`;
      try {
        const parsed = new URL(withScheme);
        if (parsed.protocol === 'http:') parsed.protocol = 'ws:';
        else if (parsed.protocol === 'https:') parsed.protocol = 'wss:';
        if (!parsed.pathname || parsed.pathname === '/') {
          parsed.pathname = '/ws';
        }
        customWsUrl = parsed.toString();
      } catch {
        customWsUrl = null;
      }
    }
    res.json({
      transport: 'ws',
      wsSupported: !IS_SERVERLESS || Boolean(customWsUrl),
      wsPath: '/ws',
      wsUrl: customWsUrl,
    });
  });

  app.get('/api/session', (req, res) => {
    const ownerId = ensureSession(req, res);
    res.json({
      authenticated: true,
      sessionPrefix: ownerId.slice(0, 8),
      authMethod: 'sdv_session_hmac',
    });
  });

  const DEFAULT_ANDROID_APK_URL =
    'https://github.com/cpra527/Snackdiv/releases/latest/download/Tressle.apk';

  const resolveAndroidApkUrl = (discoveredAssetUrl?: string | null): string | null => {
    const candidates = [
      process.env.ANDROID_APK_URL?.trim(),
      discoveredAssetUrl?.trim(),
      DEFAULT_ANDROID_APK_URL,
    ];
    for (const raw of candidates) {
      if (!raw) continue;
      try {
        const parsed = new URL(raw);
        if (parsed.protocol !== 'https:') continue;
        if (!parsed.pathname.toLowerCase().endsWith('.apk')) continue;
        return parsed.toString();
      } catch {
        continue;
      }
    }
    return null;
  };

  let cachedReleaseMeta: {
    expiresAt: number;
    latestBuildNumber: number | null;
    latestVersionCode: number | null;
    latestVersionName: string | null;
    assetDownloadUrl: string | null;
  } | null = null;

  const fetchLatestReleaseMeta = async (forceRefresh = false) => {
    const now = Date.now();
    if (!forceRefresh && cachedReleaseMeta && cachedReleaseMeta.expiresAt > now) {
      return cachedReleaseMeta;
    }

    const envVersionCodeRaw = process.env.ANDROID_APK_VERSION_CODE?.trim();
    const envVersionCode = envVersionCodeRaw ? Number(envVersionCodeRaw) : null;
    const envVersionName = process.env.ANDROID_APK_VERSION_NAME?.trim() || null;

    let latestBuildNumber: number | null = null;
    let latestVersionCode: number | null = null;
    let latestVersionName: string | null = null;
    let assetDownloadUrl: string | null = null;

    try {
      const resp = await fetch(
        'https://api.github.com/repos/cpra527/Snackdiv/releases/latest',
        {
          headers: {
            Accept: 'application/vnd.github+json',
            'User-Agent': 'Tressle-Server',
          },
          signal: AbortSignal.timeout(4000),
        }
      );
      if (resp.ok) {
        const json = (await resp.json().catch(() => null)) as {
          tag_name?: string;
          assets?: Array<{ name?: string; browser_download_url?: string }>;
        } | null;
        const match = typeof json?.tag_name === 'string'
          ? json.tag_name.match(/android-build-(\d+)/i)
          : null;
        const buildNum = match ? Number(match[1]) : null;
        const apkAsset = Array.isArray(json?.assets)
          ? json.assets.find((a) => a?.name?.toLowerCase() === 'tressle.apk') ??
            json.assets.find(
              (a) =>
                typeof a?.browser_download_url === 'string' &&
                a.browser_download_url.toLowerCase().endsWith('.apk')
            )
          : undefined;
        if (buildNum && Number.isFinite(buildNum) && buildNum > 0) {
          latestBuildNumber = buildNum;
          latestVersionCode = 100 + buildNum;
          latestVersionName = `1.0.${buildNum}`;
        }
        assetDownloadUrl = apkAsset?.browser_download_url ?? null;
      }
    } catch {
      // Fall through to Atom feed fallback
    }

    // Resilient fallback when GitHub REST API is rate-limited (e.g., shared Vercel IPs)
    if (latestVersionCode === null) {
      try {
        const atomResp = await fetch('https://github.com/cpra527/Snackdiv/releases.atom', {
          headers: {
            Accept: 'application/atom+xml, application/xml, text/xml',
            'User-Agent': 'Tressle-Server',
          },
          signal: AbortSignal.timeout(4500),
        });
        if (atomResp.ok) {
          const xml = await atomResp.text();
          let bestBuild = 0;
          const re = /releases\/tag\/android-build-(\d+)/gi;
          let m: RegExpExecArray | null;
          while ((m = re.exec(xml)) !== null) {
            const n = Number(m[1]);
            if (Number.isFinite(n) && n > bestBuild) bestBuild = n;
          }
          if (bestBuild > 0) {
            latestBuildNumber = bestBuild;
            latestVersionCode = 100 + bestBuild;
            latestVersionName = `1.0.${bestBuild}`;
            if (!assetDownloadUrl) {
              assetDownloadUrl = `https://github.com/cpra527/Snackdiv/releases/download/android-build-${bestBuild}/Tressle.apk`;
            }
          }
        }
      } catch {
        // Keep whatever metadata we have
      }
    }

    if (
      envVersionCode !== null &&
      Number.isFinite(envVersionCode) &&
      envVersionCode > 0 &&
      (latestVersionCode === null || envVersionCode > latestVersionCode)
    ) {
      latestVersionCode = envVersionCode;
      latestVersionName = envVersionName || latestVersionName;
    } else if (envVersionName && !latestVersionName) {
      latestVersionName = envVersionName;
    }

    cachedReleaseMeta = {
      expiresAt: now + (latestVersionCode !== null ? 60_000 : 15_000),
      latestBuildNumber,
      latestVersionCode,
      latestVersionName,
      assetDownloadUrl,
    };
    return cachedReleaseMeta;
  };

  app.get('/api/app/android-status', async (req, res) => {
    const fresh = req.query.fresh === '1' || req.query.fresh === 'true';
    const meta = await fetchLatestReleaseMeta(fresh);
    const url = resolveAndroidApkUrl(meta.assetDownloadUrl);
    res.json({
      available: Boolean(url),
      downloadUrl: url ? '/api/app/android-download/Tressle.apk' : null,
      fileName: 'Tressle.apk',
      latestBuildNumber: meta.latestBuildNumber,
      latestVersionCode: meta.latestVersionCode,
      latestVersionName: meta.latestVersionName,
    });
  });

  const handleAndroidApkDownload = async (_req: Request, res: Response) => {
    const meta = await fetchLatestReleaseMeta();
    const url = resolveAndroidApkUrl(meta.assetDownloadUrl);
    if (!url) {
      res.status(404).json({
        error:
          'Android APK has not been published yet. Run the GitHub Actions APK build and set ANDROID_APK_URL in Vercel.',
      });
      return;
    }
    if (!IS_SERVERLESS) {
      try {
        const upstream = await fetch(url, {
          headers: { 'User-Agent': 'Tressle-Server' },
          redirect: 'follow',
          signal: AbortSignal.timeout(25_000),
        });
        if (upstream.ok && upstream.body) {
          res.setHeader('Content-Type', 'application/vnd.android.package-archive');
          res.setHeader('Content-Disposition', 'attachment; filename="Tressle.apk"');
          const len = upstream.headers.get('content-length');
          if (len) res.setHeader('Content-Length', len);
          const buffer = Buffer.from(await upstream.arrayBuffer());
          res.send(buffer);
          return;
        }
      } catch {
        // Fall through to redirect if streaming fails
      }
    }
    res.setHeader('Content-Disposition', 'attachment; filename="Tressle.apk"');
    res.redirect(302, url);
  };

  app.get('/api/app/android-download', handleAndroidApkDownload);
  app.get('/api/app/android-download/Tressle.apk', handleAndroidApkDownload);

  app.get('/api/locations/search', async (req, res) => {
    const raw = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    const fallback = searchFallbackLocations(raw);
    if (raw.length < 2) {
      res.json({ locations: fallback });
      return;
    }

    const dedup = new Map<string, DetectedLocationOption>();
    try {
      const apiUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        raw
      )}&count=8&language=en&format=json`;
      const resp = await fetch(apiUrl, {
        headers: { 'User-Agent': 'Tressle-Server' },
        signal: AbortSignal.timeout(2500),
      });
      if (resp.ok) {
        const json = (await resp.json().catch(() => null)) as {
          results?: Array<{
            name?: string;
            admin1?: string;
            country?: string;
          }>;
        } | null;
        if (Array.isArray(json?.results)) {
          for (const item of json.results) {
            const name = typeof item.name === 'string' ? item.name.trim() : '';
            const admin1 = typeof item.admin1 === 'string' ? item.admin1.trim() : '';
            const country = typeof item.country === 'string' ? item.country.trim() : '';
            if (!name || !country) continue;
            const parts =
              admin1 && admin1.toLowerCase() !== name.toLowerCase() && admin1.toLowerCase() !== country.toLowerCase()
                ? [name, admin1, country]
                : name.toLowerCase() === country.toLowerCase()
                ? [name]
                : [name, country];
            const label = parts.join(', ');
            const key = label.toLowerCase();
            if (!dedup.has(key)) {
              dedup.set(key, {
                label,
                city: name,
                region: admin1 || undefined,
                country,
              });
            }
          }
        }
      }
    } catch {
      // Fallback catalog handles offline / timeout smoothly
    }

    for (const item of fallback) {
      const key = item.label.toLowerCase();
      if (!dedup.has(key)) dedup.set(key, item);
    }

    res.json({ locations: Array.from(dedup.values()).slice(0, 12) });
  });

  app.get('/api/receipts', (req, res) => {
    const ownerId = ensureSession(req, res);
    const receipts = readAllReceipts().filter((r) => r.ownerId === ownerId);
    res.json({ receipts });
  });

  app.post('/api/receipts/download', (req, res) => {
    if (!hasValidCsrf(req)) {
      res.status(403).json({ error: 'Invalid request origin' });
      return;
    }
    const ownerId = ensureSession(req, res);
    const body = req.body ?? {};

    const resourceId = typeof body.resourceId === 'string' ? body.resourceId.trim().slice(0, 120) : '';
    const resourceName = typeof body.resourceName === 'string' ? body.resourceName.trim().slice(0, 160) : '';
    const resourceCategory = typeof body.resourceCategory === 'string' && VALID_CATEGORIES.has(body.resourceCategory)
      ? (body.resourceCategory as ResourceCategory | 'collection')
      : 'components';
    const resourceVersion = typeof body.resourceVersion === 'string' ? body.resourceVersion.trim().slice(0, 32) : 'v1.0.0';
    const resourceLicense = typeof body.resourceLicense === 'string' ? body.resourceLicense.trim().slice(0, 48) : 'MIT';
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 120) : 'Workspace Owner';
    const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim().slice(0, 160) : '';
    const idempotencyKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim().length >= 6
        ? body.idempotencyKey.trim().slice(0, 120)
        : `dl-${crypto.randomUUID()}`;

    if (!resourceId || !resourceName) {
      res.status(400).json({ error: 'Missing required resource metadata.' });
      return;
    }

    const records = readAllReceipts();
    const existing = records.find(
      (r) => r.ownerId === ownerId && r.idempotencyKey === idempotencyKey
    );
    if (existing) {
      res.json({ receipt: existing, duplicate: true });
      return;
    }

    const suffix = crypto.randomBytes(3).toString('hex');
    const nowIso = new Date().toISOString();
    const receipt: ReceiptRecord = {
      id: `rcpt-${crypto.randomUUID()}`,
      receiptNumber: generateReceiptNumber('download', suffix),
      ownerId,
      kind: 'download',
      status: 'completed',
      isPaymentReceipt: false,
      idempotencyKey,
      transactionId: `DL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      issuedAt: nowIso,
      resourceId,
      resourceName,
      resourceCategory,
      resourceVersion,
      resourceLicense,
      customerName: customerName || 'Workspace Owner',
      customerEmail,
      quantity: 1,
      currency: 'USD',
      originalPrice: 0,
      discountAmount: 0,
      taxAmount: 0,
      feeAmount: 0,
      totalPaid: 0,
      verifiedByServer: true,
    };

    records.unshift(receipt);
    writeAllReceipts(records);
    res.status(201).json({ receipt, duplicate: false });
  });

  app.post('/api/receipts/purchase', (req, res) => {
    if (!hasValidCsrf(req)) {
      res.status(403).json({ error: 'Invalid request origin' });
      return;
    }
    const ownerId = ensureSession(req, res);
    const body = req.body ?? {};

    if (!isEligibleForPurchaseReceipt(body.paymentStatus)) {
      res.status(400).json({
        error: 'No receipt issued. Receipts are generated only after verified payment success.',
      });
      return;
    }

    const resourceId = typeof body.resourceId === 'string' ? body.resourceId.trim().slice(0, 120) : '';
    const resourceName = typeof body.resourceName === 'string' ? body.resourceName.trim().slice(0, 160) : '';
    const resourceCategory = typeof body.resourceCategory === 'string' && VALID_CATEGORIES.has(body.resourceCategory)
      ? (body.resourceCategory as ResourceCategory | 'collection')
      : 'components';
    const resourceVersion = typeof body.resourceVersion === 'string' ? body.resourceVersion.trim().slice(0, 32) : 'v1.0.0';
    const resourceLicense = typeof body.resourceLicense === 'string' ? body.resourceLicense.trim().slice(0, 48) : 'INTEC Pro';
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 120) : 'Workspace Owner';
    const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim().slice(0, 160) : '';
    const unitPrice = Number(body.unitPrice);
    const quantity = Math.max(1, Math.min(100, Math.floor(Number(body.quantity) || 1)));
    const currency = typeof body.currency === 'string' && /^[A-Z]{3}$/.test(body.currency.toUpperCase())
      ? body.currency.toUpperCase()
      : 'USD';
    const discountCode = typeof body.discountCode === 'string' ? body.discountCode.trim().slice(0, 32) : '';
    const paymentMethodBrand =
      typeof body.paymentMethodBrand === 'string' ? body.paymentMethodBrand.trim().slice(0, 24) : 'Card';

    const rawLast4 = typeof body.paymentLast4 === 'string' ? body.paymentLast4.replace(/\D/g, '') : '';
    if (rawLast4.length > 4 || typeof body.cardNumber === 'string' || typeof body.cvv === 'string') {
      res.status(400).json({ error: 'Only masked last 4 digits are accepted.' });
      return;
    }

    const idempotencyKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim().length >= 6
        ? body.idempotencyKey.trim().slice(0, 120)
        : '';

    if (!resourceId || !resourceName || !Number.isFinite(unitPrice) || unitPrice <= 0) {
      res.status(400).json({ error: 'Invalid purchase details.' });
      return;
    }
    if (!idempotencyKey) {
      res.status(400).json({ error: 'Missing idempotency key.' });
      return;
    }

    const records = readAllReceipts();
    const existing = records.find(
      (r) => r.ownerId === ownerId && r.idempotencyKey === idempotencyKey
    );
    if (existing) {
      res.json({ receipt: existing, duplicate: true });
      return;
    }

    const pricing = calculatePurchasePricing(unitPrice, quantity, discountCode, 0.08, 0);
    const suffix = crypto.randomBytes(3).toString('hex');
    const receipt: ReceiptRecord = {
      id: `rcpt-${crypto.randomUUID()}`,
      receiptNumber: generateReceiptNumber('purchase', suffix),
      ownerId,
      kind: 'purchase',
      status: 'completed',
      isPaymentReceipt: true,
      idempotencyKey,
      transactionId: `TX-${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
      issuedAt: new Date().toISOString(),
      resourceId,
      resourceName,
      resourceCategory,
      resourceVersion,
      resourceLicense,
      customerName: customerName || 'Workspace Owner',
      customerEmail,
      quantity,
      currency,
      originalPrice: pricing.originalPrice,
      discountAmount: pricing.discountAmount,
      discountCode: pricing.discountAmount > 0 ? discountCode.toUpperCase() : undefined,
      taxAmount: pricing.taxAmount,
      feeAmount: pricing.feeAmount,
      totalPaid: pricing.totalPaid,
      paymentMethodBrand: paymentMethodBrand || 'Card',
      paymentLast4: extractLastFourDigits(rawLast4),
      paymentStatus: 'succeeded',
      verifiedByServer: true,
    };

    records.unshift(receipt);
    writeAllReceipts(records);
    res.status(201).json({ receipt, duplicate: false });
  });

  app.post('/api/receipts/:id/refund', (req, res) => {
    if (!hasValidCsrf(req)) {
      res.status(403).json({ error: 'Invalid request origin' });
      return;
    }
    const ownerId = ensureSession(req, res);
    const receiptId = req.params.id;
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 180)
        : 'Requested by workspace owner';

    const records = readAllReceipts();
    const index = records.findIndex((r) => r.id === receiptId && r.ownerId === ownerId);
    if (index === -1) {
      res.status(404).json({ error: 'Receipt not found.' });
      return;
    }

    const current = records[index];
    if (!current.isPaymentReceipt) {
      res.status(400).json({ error: 'Free download receipts cannot be refunded.' });
      return;
    }
    if (current.status === 'refunded') {
      res.json({ receipt: current });
      return;
    }

    const updated: ReceiptRecord = {
      ...current,
      status: 'refunded',
      refundedAt: new Date().toISOString(),
      refundAmount: current.totalPaid,
      refundReference: `RF-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      refundReason: reason,
    };
    records[index] = updated;
    writeAllReceipts(records);
    res.json({ receipt: updated });
  });

  app.delete('/api/receipts', (req, res) => {
    if (!hasValidCsrf(req)) {
      res.status(403).json({ error: 'Invalid request origin' });
      return;
    }
    const ownerId = ensureSession(req, res);
    const remaining = readAllReceipts().filter((r) => r.ownerId !== ownerId);
    writeAllReceipts(remaining);
    res.json({ ok: true });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: express.NextFunction) => {
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    if (!res.headersSent) {
      res.status(500).json({ error: message });
    }
  });

  return app;
}
