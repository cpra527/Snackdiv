import { generateSecret, generateURI, verifySync } from 'otplib';
import QRCode from 'qrcode';
import {
  decryptSecret,
  encryptSecret,
  generateRecoveryCodes,
  normalizeRecoveryCode,
  sha256Hex,
} from './crypto.ts';
import type { RecoveryCodeRecord } from './types.ts';
import crypto from 'node:crypto';

const TOTP_ISSUER = 'Tressle';

export async function createTotpEnrollment(email: string): Promise<{
  secret: string;
  secretEncrypted: string;
  otpauthUrl: string;
  qrCodeDataUrl: string;
}> {
  const secret = generateSecret();
  const otpauthUrl = generateURI({
    issuer: TOTP_ISSUER,
    label: email,
    secret,
  });
  const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl, {
    width: 240,
    margin: 2,
    color: {
      dark: '#06112d',
      light: '#f5f8ff',
    },
  });
  return {
    secret,
    secretEncrypted: encryptSecret(secret),
    otpauthUrl,
    qrCodeDataUrl,
  };
}

export function verifyTotpCode(secretEncrypted: string, code: string): boolean {
  const clean = code.trim().replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean)) return false;
  const secret = decryptSecret(secretEncrypted);
  if (!secret) return false;
  try {
    const result = verifySync({
      token: clean,
      secret,
      epochTolerance: 30,
    });
    return Boolean(result?.valid);
  } catch {
    return false;
  }
}

export function createRecoveryCodeRecords(userId: string, count = 10): {
  plaintextCodes: string[];
  records: RecoveryCodeRecord[];
} {
  const plaintextCodes = generateRecoveryCodes(count);
  const nowIso = new Date().toISOString();
  const records: RecoveryCodeRecord[] = plaintextCodes.map((code) => ({
    id: `rc-${crypto.randomUUID()}`,
    userId,
    codeHash: sha256Hex(normalizeRecoveryCode(code)),
    usedAt: null,
    createdAt: nowIso,
  }));
  return { plaintextCodes, records };
}
