import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AttachmentMediaType } from '../../src/types/messaging';

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_SERVERLESS
  ? path.resolve(os.tmpdir(), 'pendiv-data')
  : path.resolve(process.cwd(), 'data');
export const MESSAGING_MEDIA_DIR = path.resolve(DATA_DIR, 'messaging_media');

let customMediaDirOverride: string | null = null;
export function setMessagingMediaDirForTests(dirPath: string | null): void {
  customMediaDirOverride = dirPath ? path.resolve(dirPath) : null;
}

function resolveMediaDir(): string {
  return customMediaDirOverride ?? MESSAGING_MEDIA_DIR;
}

export const MAX_ATTACHMENT_BYTES_BY_TYPE: Record<AttachmentMediaType, number> = {
  image: 5 * 1024 * 1024, // 5 MB
  video: 15 * 1024 * 1024, // 15 MB
  file: 8 * 1024 * 1024, // 8 MB
};

const DATA_URL_RE = /^data:([a-z0-9.+\-\/]+);base64,([A-Za-z0-9+/=\s]+)$/i;
const SAFE_STORAGE_KEY_RE = /^[a-z0-9_-]{8,96}\.(png|jpg|webp|gif|mp4|webm|mov|pdf|zip|txt|json|csv|md)$/i;

export interface VerifiedBinaryAttachment {
  mediaType: AttachmentMediaType;
  ext: string;
  mimeType: string;
  byteSize: number;
  width?: number;
  height?: number;
  buffer: Buffer;
}

function parsePngDimensions(buf: Buffer): { width: number; height: number } | undefined {
  if (buf.length < 24) return undefined;
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width > 0 && width <= 20000 && height > 0 && height <= 20000) {
    return { width, height };
  }
  return undefined;
}

function parseGifDimensions(buf: Buffer): { width: number; height: number } | undefined {
  if (buf.length < 10) return undefined;
  const width = buf.readUInt16LE(6);
  const height = buf.readUInt16LE(8);
  if (width > 0 && width <= 20000 && height > 0 && height <= 20000) {
    return { width, height };
  }
  return undefined;
}

function parseWebpDimensions(buf: Buffer): { width: number; height: number } | undefined {
  if (buf.length < 30) return undefined;
  const chunk = buf.subarray(12, 16).toString('ascii');
  if (chunk === 'VP8X' && buf.length >= 30) {
    const wMinus1 = buf[24] | (buf[25] << 8) | (buf[26] << 16);
    const hMinus1 = buf[27] | (buf[28] << 8) | (buf[29] << 16);
    return { width: wMinus1 + 1, height: hMinus1 + 1 };
  }
  if (chunk === 'VP8 ' && buf.length >= 30) {
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    if (width > 0 && height > 0) return { width, height };
  }
  if (chunk === 'VP8L' && buf.length >= 25) {
    const bits = buf.readUInt32LE(21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    if (width > 0 && height > 0) return { width, height };
  }
  return undefined;
}

function parseJpegDimensions(buf: Buffer): { width: number; height: number } | undefined {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return undefined;
  let offset = 2;
  while (offset + 4 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    while (offset < buf.length && buf[offset] === 0xff) offset += 1;
    if (offset >= buf.length) break;
    const marker = buf[offset];
    offset += 1;
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > buf.length) break;
    const len = buf.readUInt16BE(offset);
    if (len < 2 || offset + len > buf.length) break;
    if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7)) {
      if (len >= 7) {
        const height = buf.readUInt16BE(offset + 3);
        const width = buf.readUInt16BE(offset + 5);
        if (width > 0 && width <= 20000 && height > 0 && height <= 20000) {
          return { width, height };
        }
      }
      break;
    }
    offset += len;
  }
  return undefined;
}

function isExecutableOrHtmlPolyglot(buf: Buffer): boolean {
  if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a) return true; // MZ PE/EXE
  if (buf.length >= 4 && buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) return true; // ELF
  if (buf.length >= 2 && buf[0] === 0x23 && buf[1] === 0x21) return true; // #! script
  if (
    buf.length >= 4 &&
    ((buf[0] === 0xfe && buf[1] === 0xed && buf[2] === 0xfa) ||
      (buf[0] === 0xcf && buf[1] === 0xfa && buf[2] === 0xed))
  ) {
    return true; // Mach-O
  }
  const headText = buf.subarray(0, Math.min(512, buf.length)).toString('utf8').toLowerCase();
  if (
    headText.includes('<html') ||
    headText.includes('<!doctype html') ||
    headText.includes('<script') ||
    headText.includes('<svg')
  ) {
    return true;
  }
  return false;
}

function isCleanTextBuffer(buf: Buffer): boolean {
  for (let i = 0; i < Math.min(buf.length, 65536); i += 1) {
    const b = buf[i];
    if (b === 0) return false;
    if (b < 0x09 || (b > 0x0d && b < 0x20)) return false;
  }
  return true;
}

export function inspectMagicBytes(
  buf: Buffer,
  originalName: string
): Omit<VerifiedBinaryAttachment, 'buffer'> | null {
  if (buf.length === 0) return null;
  if (isExecutableOrHtmlPolyglot(buf)) return null;

  // PNG
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    const dims = parsePngDimensions(buf);
    return {
      mediaType: 'image',
      ext: 'png',
      mimeType: 'image/png',
      byteSize: buf.length,
      ...dims,
    };
  }

  // JPEG
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    const dims = parseJpegDimensions(buf);
    return {
      mediaType: 'image',
      ext: 'jpg',
      mimeType: 'image/jpeg',
      byteSize: buf.length,
      ...dims,
    };
  }

  // GIF87a / GIF89a
  if (
    buf.length >= 6 &&
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x38 &&
    (buf[4] === 0x37 || buf[4] === 0x39) &&
    buf[5] === 0x61
  ) {
    const dims = parseGifDimensions(buf);
    return {
      mediaType: 'image',
      ext: 'gif',
      mimeType: 'image/gif',
      byteSize: buf.length,
      ...dims,
    };
  }

  // WEBP
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    const dims = parseWebpDimensions(buf);
    return {
      mediaType: 'image',
      ext: 'webp',
      mimeType: 'image/webp',
      byteSize: buf.length,
      ...dims,
    };
  }

  // WEBM (EBML)
  if (
    buf.length >= 4 &&
    buf[0] === 0x1a &&
    buf[1] === 0x45 &&
    buf[2] === 0xdf &&
    buf[3] === 0xa3
  ) {
    return {
      mediaType: 'video',
      ext: 'webm',
      mimeType: 'video/webm',
      byteSize: buf.length,
    };
  }

  // MP4 / QuickTime MOV (ftyp box at offset 4)
  if (
    buf.length >= 12 &&
    buf[4] === 0x66 &&
    buf[5] === 0x74 &&
    buf[6] === 0x79 &&
    buf[7] === 0x70
  ) {
    const brand = buf.subarray(8, 12).toString('ascii');
    if (brand === 'qt  ') {
      return {
        mediaType: 'video',
        ext: 'mov',
        mimeType: 'video/quicktime',
        byteSize: buf.length,
      };
    }
    return {
      mediaType: 'video',
      ext: 'mp4',
      mimeType: 'video/mp4',
      byteSize: buf.length,
    };
  }

  // PDF (%PDF-)
  if (
    buf.length >= 5 &&
    buf[0] === 0x25 &&
    buf[1] === 0x50 &&
    buf[2] === 0x44 &&
    buf[3] === 0x46 &&
    buf[4] === 0x2d
  ) {
    return {
      mediaType: 'file',
      ext: 'pdf',
      mimeType: 'application/pdf',
      byteSize: buf.length,
    };
  }

  // ZIP (PK..)
  if (
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    (buf[2] === 0x03 || buf[2] === 0x05) &&
    (buf[3] === 0x04 || buf[3] === 0x06)
  ) {
    return {
      mediaType: 'file',
      ext: 'zip',
      mimeType: 'application/zip',
      byteSize: buf.length,
    };
  }

  // Plain UTF-8 text documents (strictly extension-allowlisted & control-char screened)
  const lowerExt = path.extname(originalName).toLowerCase();
  if (['.txt', '.md', '.csv', '.json'].includes(lowerExt) && isCleanTextBuffer(buf)) {
    const ext = lowerExt.slice(1);
    const mimeByTextExt: Record<string, string> = {
      txt: 'text/plain; charset=utf-8',
      md: 'text/markdown; charset=utf-8',
      csv: 'text/csv; charset=utf-8',
      json: 'application/json; charset=utf-8',
    };
    if (ext === 'json') {
      try {
        JSON.parse(buf.toString('utf8'));
      } catch {
        return null;
      }
    }
    return {
      mediaType: 'file',
      ext,
      mimeType: mimeByTextExt[ext] || 'text/plain; charset=utf-8',
      byteSize: buf.length,
    };
  }

  return null;
}

export function sanitizeOriginalFileName(raw: unknown): string {
  const str = typeof raw === 'string' ? path.basename(raw.trim()) : 'attachment';
  const cleaned = str.replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_').slice(0, 120);
  return cleaned || 'attachment';
}

export function parseAndVerifyAttachmentPayload(
  rawDataUrlOrBase64: unknown,
  originalName: string
): { ok: true; verified: VerifiedBinaryAttachment } | { ok: false; error: string } {
  if (typeof rawDataUrlOrBase64 !== 'string' || !rawDataUrlOrBase64.trim()) {
    return { ok: false, error: 'Missing attachment content.' };
  }
  const trimmed = rawDataUrlOrBase64.trim();
  const dataMatch = trimmed.match(DATA_URL_RE);
  const b64 = dataMatch ? dataMatch[2].replace(/\s+/g, '') : trimmed;
  if (!/^[A-Za-z0-9+/=]+$/.test(b64)) {
    return { ok: false, error: 'Malformed base64 attachment payload.' };
  }

  let buffer: Buffer;
  try {
    buffer = Buffer.from(b64, 'base64');
  } catch {
    return { ok: false, error: 'Could not decode attachment payload.' };
  }

  if (buffer.length === 0) {
    return { ok: false, error: 'Attachment file is empty.' };
  }

  const maxAbsolute = Math.max(...Object.values(MAX_ATTACHMENT_BYTES_BY_TYPE));
  if (buffer.length > maxAbsolute) {
    return { ok: false, error: 'Attachment exceeds maximum allowed 15 MB size.' };
  }

  const inspected = inspectMagicBytes(buffer, originalName);
  if (!inspected) {
    return {
      ok: false,
      error: 'Unsupported or potentially unsafe file format. Only PNG, JPG, WebP, GIF, MP4, WebM, MOV, PDF, ZIP, TXT, MD, CSV, and JSON are permitted.',
    };
  }

  const limit = MAX_ATTACHMENT_BYTES_BY_TYPE[inspected.mediaType];
  if (buffer.length > limit) {
    const limitMb = Math.round(limit / (1024 * 1024));
    return {
      ok: false,
      error: `${inspected.mediaType} attachments must be ${limitMb} MB or smaller.`,
    };
  }

  return {
    ok: true,
    verified: {
      ...inspected,
      buffer,
    },
  };
}

export function writeAttachmentBinary(
  attachmentId: string,
  ext: string,
  buffer: Buffer
): { storageKey: string; inlineBase64?: string } {
  const safeId = attachmentId.replace(/[^a-zA-Z0-9_-]/g, '');
  const storageKey = `${safeId}.${ext}`;
  if (!SAFE_STORAGE_KEY_RE.test(storageKey)) {
    throw new Error('Invalid attachment storage key');
  }

  const mediaDir = resolveMediaDir();
  if (!fs.existsSync(mediaDir)) {
    fs.mkdirSync(mediaDir, { recursive: true });
  }
  const destPath = path.resolve(mediaDir, storageKey);
  if (!destPath.startsWith(mediaDir + path.sep)) {
    throw new Error('Confined attachment storage violation');
  }
  fs.writeFileSync(destPath, buffer, { mode: 0o600 });

  return {
    storageKey,
    ...(IS_SERVERLESS && buffer.length <= 2 * 1024 * 1024
      ? { inlineBase64: buffer.toString('base64') }
      : {}),
  };
}

export function readAttachmentBinary(
  storageKey: string | null | undefined,
  inlineBase64?: string
): Buffer | null {
  if (storageKey && SAFE_STORAGE_KEY_RE.test(storageKey)) {
    const mediaDir = resolveMediaDir();
    const targetPath = path.resolve(mediaDir, storageKey);
    if (targetPath.startsWith(mediaDir + path.sep) && fs.existsSync(targetPath)) {
      return fs.readFileSync(targetPath);
    }
  }
  if (inlineBase64) {
    try {
      return Buffer.from(inlineBase64, 'base64');
    } catch {
      return null;
    }
  }
  return null;
}

export function deleteAttachmentBinary(storageKey: string | null | undefined): void {
  if (!storageKey || !SAFE_STORAGE_KEY_RE.test(storageKey)) return;
  try {
    const mediaDir = resolveMediaDir();
    const targetPath = path.resolve(mediaDir, storageKey);
    if (targetPath.startsWith(mediaDir + path.sep) && fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
  } catch {
    // Best-effort file cleanup
  }
}

export function computeContentDisposition(mimeType: string, originalName: string): string {
  const safeName = sanitizeOriginalFileName(originalName).replace(/"/g, '');
  const isInlineSafe =
    mimeType.startsWith('image/') ||
    mimeType.startsWith('video/') ||
    mimeType === 'application/pdf';
  return `${isInlineSafe ? 'inline' : 'attachment'}; filename="${safeName}"`;
}

export function createUploadToken(): string {
  return crypto.randomBytes(16).toString('hex');
}
