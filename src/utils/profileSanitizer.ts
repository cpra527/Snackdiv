export interface CssSanitizationResult {
  css: string;
  warnings: string[];
  blockedPatterns: number;
}

const DANGEROUS_CSS_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /<\/?\s*style\b/gi, label: 'HTML style tag injection' },
  { pattern: /<\/?\s*script\b/gi, label: 'Script tag injection' },
  { pattern: /@import\b/gi, label: '@import external stylesheet' },
  { pattern: /@charset\b/gi, label: '@charset directive' },
  { pattern: /@namespace\b/gi, label: '@namespace directive' },
  { pattern: /expression\s*\(/gi, label: 'CSS expression()' },
  { pattern: /javascript\s*:/gi, label: 'javascript: URI' },
  { pattern: /vbscript\s*:/gi, label: 'vbscript: URI' },
  { pattern: /-moz-binding\s*:/gi, label: '-moz-binding XBL execution' },
  { pattern: /behavior\s*:/gi, label: 'IE behavior property' },
  { pattern: /data\s*:\s*text\/html/gi, label: 'data:text/html URI' },
  { pattern: /position\s*:\s*fixed\b/gi, label: 'position: fixed canvas escape' },
];

export function sanitizeHttpUrl(raw: unknown, allowEmpty = true): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return allowEmpty ? '' : '';
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

const VALID_HOSTNAME_RE =
  /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;

export function isValidLegitWebsiteUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || /^https?:\/\/?$/i.test(trimmed)) return false;
  if (/\s/.test(trimmed)) return false;
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(host)) return false;
    if (!VALID_HOSTNAME_RE.test(host)) return false;
    return true;
  } catch {
    return false;
  }
}

export function sanitizeLegitWebsiteUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || /^https?:\/\/?$/i.test(trimmed)) return '';
  if (!isValidLegitWebsiteUrl(trimmed)) return '';
  return sanitizeHttpUrl(trimmed);
}

export function sanitizeBirthdayIso(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const nowYear = new Date().getUTCFullYear();
  if (year < 1900 || year > nowYear - 13) return '';
  if (month < 1 || month > 12 || day < 1 || day > 31) return '';
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return '';
  }
  return trimmed;
}

export function isValidDetectedLocationFormat(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.length < 2 || trimmed.length > 80) return false;
  if (!/[\p{L}]{2,}/u.test(trimmed)) return false;
  if (/[<>{}\[\]|\\`~^=]/.test(trimmed)) return false;
  return true;
}

const SAFE_UPLOADED_MEDIA_RE = /^\/api\/profiles\/media\/[a-f0-9-]{8,64}\.(png|jpg|jpeg|webp|gif)$/i;
const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]{16,350000}$/i;

export function sanitizeMediaOrHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmedRaw = raw.trim();
  if (!trimmedRaw) return '';
  if (trimmedRaw.length <= 360000 && SAFE_IMAGE_DATA_URL_RE.test(trimmedRaw)) {
    return trimmedRaw;
  }
  const trimmed = trimmedRaw.slice(0, 500);
  if (SAFE_UPLOADED_MEDIA_RE.test(trimmed)) {
    return trimmed;
  }
  return sanitizeHttpUrl(trimmed);
}

export function sanitizeColorValue(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().slice(0, 140);
  if (!trimmed) return fallback;
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/.test(trimmed)) {
    return trimmed;
  }
  if (
    /^linear-gradient\(\s*\d{1,3}deg(?:\s*,\s*(?:#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))(?:\s+\d{1,3}%)?){2,4}\s*\)$/i.test(
      trimmed
    )
  ) {
    return trimmed;
  }
  return fallback;
}

function scopeSingleSelectorBlock(selectorList: string, scopePrefix: string): string {
  return selectorList
    .split(',')
    .map((sel) => sel.trim())
    .filter(Boolean)
    .map((sel) => {
      const cleaned = sel
        .replace(/\b(html|body|:root)\b/gi, '')
        .replace(/[<>]/g, '')
        .trim();
      if (!cleaned) return scopePrefix;
      if (cleaned.startsWith(scopePrefix)) return cleaned;
      return `${scopePrefix} ${cleaned}`;
    })
    .join(', ');
}

function sanitizeDeclarations(declarations: string, warnings: string[]): { text: string; blocked: number } {
  let blocked = 0;
  const safeParts: string[] = [];

  const decls = declarations.split(';');
  for (const rawDecl of decls) {
    const decl = rawDecl.trim();
    if (!decl) continue;
    const colon = decl.indexOf(':');
    if (colon <= 0) continue;

    const prop = decl.slice(0, colon).trim().toLowerCase();
    let val = decl.slice(colon + 1).trim();

    if (!/^[a-z-]{1,48}$/.test(prop)) {
      blocked += 1;
      continue;
    }

    if (
      /url\s*\(/i.test(val) &&
      !/^url\(\s*['"]?https:\/\/[^'")<>\s]+['"]?\s*\)$/i.test(val)
    ) {
      warnings.push(`Blocked unsafe url() in "${prop}"`);
      blocked += 1;
      continue;
    }

    if (/expression\s*\(|javascript:|vbscript:|-moz-binding/i.test(val)) {
      blocked += 1;
      continue;
    }

    if (prop === 'position' && /\bfixed\b/i.test(val)) {
      val = 'relative';
      warnings.push('Converted position: fixed to relative to keep layout contained');
    }

    if (prop === 'z-index') {
      const num = Number(val);
      if (!Number.isFinite(num) || num > 40) {
        val = '40';
      }
    }

    safeParts.push(`${prop}: ${val}`);
  }

  return { text: safeParts.join('; '), blocked };
}

export function sanitizeProfileCss(
  rawCss: unknown,
  scopeSelector = '.pendiv-profile-canvas'
): CssSanitizationResult {
  if (typeof rawCss !== 'string' || !rawCss.trim()) {
    return { css: '', warnings: [], blockedPatterns: 0 };
  }

  let working = rawCss.slice(0, 16000);
  const warnings: string[] = [];
  let blockedPatterns = 0;

  working = working.replace(/\/\*[\s\S]*?\*\//g, '');

  for (const rule of DANGEROUS_CSS_PATTERNS) {
    if (rule.pattern.test(working)) {
      blockedPatterns += 1;
      warnings.push(`Removed disallowed ${rule.label}`);
      working = working.replace(rule.pattern, '');
    }
  }

  const safeScope = /^[.#][a-zA-Z0-9_-]{2,64}$/.test(scopeSelector)
    ? scopeSelector
    : '.pendiv-profile-canvas';

  const outputBlocks: string[] = [];
  let i = 0;
  const len = working.length;

  while (i < len) {
    const nextOpen = working.indexOf('{', i);
    if (nextOpen === -1) break;
    const header = working.slice(i, nextOpen).trim();
    if (!header) {
      i = nextOpen + 1;
      continue;
    }

    let depth = 1;
    let cursor = nextOpen + 1;
    while (cursor < len && depth > 0) {
      if (working[cursor] === '{') depth += 1;
      else if (working[cursor] === '}') depth -= 1;
      cursor += 1;
    }
    const body = working.slice(nextOpen + 1, cursor - 1).trim();
    i = cursor;

    if (header.startsWith('@media')) {
      const safeMediaHeader = header.replace(/[<>;]/g, '');
      const inner = sanitizeProfileCss(body, safeScope);
      warnings.push(...inner.warnings);
      blockedPatterns += inner.blockedPatterns;
      if (inner.css) {
        outputBlocks.push(`${safeMediaHeader} {\n${inner.css}\n}`);
      }
      continue;
    }

    if (header.startsWith('@')) {
      blockedPatterns += 1;
      warnings.push(`Blocked unsupported at-rule "${header.split(/\s+/)[0]}"`);
      continue;
    }

    const scopedSel = scopeSingleSelectorBlock(header, safeScope);
    const declResult = sanitizeDeclarations(body, warnings);
    blockedPatterns += declResult.blocked;
    if (scopedSel && declResult.text) {
      outputBlocks.push(`${scopedSel} { ${declResult.text}; }`);
    }
  }

  return {
    css: outputBlocks.join('\n'),
    warnings: Array.from(new Set(warnings)),
    blockedPatterns,
  };
}

export function sanitizePlainText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}
