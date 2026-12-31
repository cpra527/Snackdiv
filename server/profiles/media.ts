import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_SERVERLESS
  ? path.resolve(os.tmpdir(), 'pendiv-data')
  : path.resolve(process.cwd(), 'data');
export const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB decoded max
const DATA_URL_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i;
export const SAFE_MEDIA_FILE_RE = /^[a-f0-9-]{8,64}\.(png|jpg|jpeg|webp|gif)$/i;

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
};

function detectImageExtension(buf: Buffer): 'png' | 'jpg' | 'webp' | 'gif' | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  // GIF: GIF87a or GIF89a
  if (
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x38 &&
    (buf[4] === 0x37 || buf[4] === 0x39) &&
    buf[5] === 0x61
  ) {
    return 'gif';
  }
  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return 'webp';
  }
  return null;
}

export function saveUploadedImageDataUrl(
  rawDataUrl: unknown
): { ok: true; fileId: string; url: string; contentType: string; size: number } | { ok: false; error: string } {
  if (typeof rawDataUrl !== 'string' || !rawDataUrl.trim()) {
    return { ok: false, error: 'Missing image payload.' };
  }
  const match = rawDataUrl.trim().match(DATA_URL_RE);
  if (!match) {
    return { ok: false, error: 'Only PNG, JPG, WebP, and GIF images are supported.' };
  }

  let buffer: Buffer;
  try {
    buffer = Buffer.from(match[2], 'base64');
  } catch {
    return { ok: false, error: 'Invalid image encoding.' };
  }

  if (buffer.length === 0) {
    return { ok: false, error: 'Uploaded image is empty.' };
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return { ok: false, error: 'Image must be 5 MB or smaller.' };
  }

  const verifiedExt = detectImageExtension(buffer);
  if (!verifiedExt) {
    return { ok: false, error: 'File content does not match a valid image format.' };
  }

  const normalizedDataUrl = `data:${MIME_BY_EXT[verifiedExt]};base64,${buffer.toString('base64')}`;
  if (IS_SERVERLESS) {
    const fileId = `${crypto.randomUUID()}.${verifiedExt}`;
    return {
      ok: true,
      fileId,
      url: normalizedDataUrl,
      contentType: MIME_BY_EXT[verifiedExt],
      size: buffer.length,
    };
  }

  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }

  const fileId = `${crypto.randomUUID()}.${verifiedExt}`;
  const targetPath = path.resolve(UPLOAD_DIR, fileId);
  if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
    return { ok: false, error: 'Invalid upload destination.' };
  }

  fs.writeFileSync(targetPath, buffer);
  return {
    ok: true,
    fileId,
    url: `/api/profiles/media/${fileId}`,
    contentType: MIME_BY_EXT[verifiedExt],
    size: buffer.length,
  };
}

export function resolveUploadedMediaFile(
  fileId: string
): { filePath: string; contentType: string } | null {
  if (!SAFE_MEDIA_FILE_RE.test(fileId)) return null;
  const targetPath = path.resolve(UPLOAD_DIR, fileId);
  if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) return null;
  if (!fs.existsSync(targetPath)) return null;
  const ext = path.extname(fileId).slice(1).toLowerCase();
  const contentType = MIME_BY_EXT[ext];
  if (!contentType) return null;
  return { filePath: targetPath, contentType };
}
