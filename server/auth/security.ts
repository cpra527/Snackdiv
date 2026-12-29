import crypto from 'node:crypto';
import type { Request } from 'express';
import { sendSuspiciousLoginAlertEmail } from './emailSender.ts';
import type {
  AuthDatabase,
  AuthProviderName,
  LoginHistoryRecord,
  SecurityEventRecord,
  SecurityEventType,
  UserRecord,
} from './types.ts';

export interface ClientMeta {
  ipAddress: string;
  userAgent: string;
  browser: string;
  os: string;
  deviceLabel: string;
}

export function getClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim().length > 0) {
    return xff.split(',')[0].trim().slice(0, 64);
  }
  return (req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

export function parseUserAgent(uaRaw: string | undefined): {
  browser: string;
  os: string;
  deviceLabel: string;
} {
  const ua = uaRaw || '';
  let browser = 'Unknown browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/curl/i.test(ua)) browser = 'cURL';

  let os = 'Unknown OS';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Windows NT/i.test(ua)) os = 'Windows';
  else if (/Linux/i.test(ua)) os = 'Linux';

  const deviceLabel =
    browser === 'Unknown browser' && os === 'Unknown OS'
      ? 'Web device'
      : `${browser} on ${os}`;
  return { browser, os, deviceLabel };
}

export function extractClientMeta(req: Request): ClientMeta {
  const userAgent = String(req.headers['user-agent'] || '').slice(0, 280);
  const parsed = parseUserAgent(userAgent);
  return {
    ipAddress: getClientIp(req),
    userAgent,
    browser: parsed.browser,
    os: parsed.os,
    deviceLabel: parsed.deviceLabel,
  };
}

export function recordSecurityEvent(
  db: AuthDatabase,
  params: {
    userId: string | null;
    type: SecurityEventType;
    severity?: 'info' | 'warning' | 'critical';
    message: string;
    ipAddress: string;
    metadata?: Record<string, string | number | boolean | null>;
  }
): SecurityEventRecord {
  const entry: SecurityEventRecord = {
    id: `evt-${crypto.randomUUID()}`,
    userId: params.userId,
    type: params.type,
    severity: params.severity ?? 'info',
    message: params.message,
    ipAddress: params.ipAddress,
    metadata: params.metadata,
    createdAt: new Date().toISOString(),
  };
  db.securityEvents.unshift(entry);
  return entry;
}

export function detectSuspiciousLogin(
  db: AuthDatabase,
  userId: string,
  meta: ClientMeta
): boolean {
  const priorSuccesses = db.loginHistory.filter(
    (h) => h.userId === userId && h.success
  );
  if (priorSuccesses.length === 0) return false;
  const knownDevice = priorSuccesses.some(
    (h) => h.deviceLabel === meta.deviceLabel && h.os === meta.os
  );
  const knownIp = priorSuccesses.some((h) => h.ipAddress === meta.ipAddress);
  return !knownDevice && !knownIp;
}

export function recordLoginHistory(
  db: AuthDatabase,
  params: {
    userId: string | null;
    emailAttempted: string;
    method: AuthProviderName | 'recovery_code';
    success: boolean;
    suspicious?: boolean;
    reason?: string | null;
    meta: ClientMeta;
  }
): LoginHistoryRecord {
  const entry: LoginHistoryRecord = {
    id: `lh-${crypto.randomUUID()}`,
    userId: params.userId,
    emailAttempted: params.emailAttempted.slice(0, 160),
    method: params.method,
    success: params.success,
    suspicious: Boolean(params.suspicious),
    reason: params.reason ?? null,
    deviceLabel: params.meta.deviceLabel,
    browser: params.meta.browser,
    os: params.meta.os,
    ipAddress: params.meta.ipAddress,
    userAgent: params.meta.userAgent,
    createdAt: new Date().toISOString(),
  };
  db.loginHistory.unshift(entry);
  return entry;
}

export function notifySuspiciousLoginAsync(
  user: UserRecord,
  meta: ClientMeta,
  method: string
): void {
  void sendSuspiciousLoginAlertEmail({
    toEmail: user.email,
    toName: user.fullName,
    deviceLabel: meta.deviceLabel,
    ipAddress: meta.ipAddress,
    method,
    timeIso: new Date().toISOString().replace('T', ' ').slice(0, 19),
  }).catch(() => {
    // Non-blocking security notification
  });
}
