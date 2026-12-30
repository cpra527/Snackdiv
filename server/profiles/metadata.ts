import dns from 'node:dns/promises';
import net from 'node:net';
import type { ProjectRepoMeta, ProjectWebsiteMeta } from '../../src/types/profile';
import { sanitizeHttpUrl, sanitizePlainText } from './sanitizers.ts';

const MAX_HTML_BYTES = 512 * 1024;
const REQUEST_TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 2;

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === '::' || lower === '::1') return true;
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
  if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
    return true;
  }
  if (lower.startsWith('ff')) return true;
  if (lower.startsWith('::ffff:')) {
    const mapped = lower.slice(7);
    if (net.isIPv4(mapped)) return isPrivateIpv4(mapped);
    return true;
  }
  return false;
}

export function isBlockedIpAddress(ip: string): boolean {
  const kind = net.isIP(ip);
  if (kind === 4) return isPrivateIpv4(ip);
  if (kind === 6) return isPrivateIpv6(ip);
  return true;
}

export async function validateSafePublicUrl(rawUrl: string): Promise<URL | null> {
  const cleaned = sanitizeHttpUrl(rawUrl);
  if (!cleaned) return null;

  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return null;
  }

  if (net.isIP(host)) {
    return isBlockedIpAddress(host) ? null : parsed;
  }

  try {
    const records = await dns.lookup(host, { all: true });
    if (!records || records.length === 0) return null;
    for (const rec of records) {
      if (isBlockedIpAddress(rec.address)) {
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

async function readResponseTextCapped(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          chunks.push(value.subarray(0, value.byteLength - (total - maxBytes)));
          break;
        }
        chunks.push(value);
      }
    }
  } finally {
    void reader.cancel().catch(() => undefined);
  }

  const combined = new Uint8Array(Math.min(total, maxBytes));
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(combined);
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, h) => String.fromCharCode(parseInt(h, 16)));
}

function extractAttr(tag: string, attrName: string): string | null {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = tag.match(re);
  if (!m) return null;
  return decodeHtmlEntities((m[1] ?? m[2] ?? m[3] ?? '').trim());
}

function extractMetaContent(html: string, keys: string[]): string | undefined {
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const wanted = new Set(keys.map((k) => k.toLowerCase()));
  for (const tag of metaTags) {
    const prop = extractAttr(tag, 'property')?.toLowerCase();
    const name = extractAttr(tag, 'name')?.toLowerCase();
    if ((prop && wanted.has(prop)) || (name && wanted.has(name))) {
      const content = extractAttr(tag, 'content');
      if (content) return content;
    }
  }
  return undefined;
}

function extractFaviconUrl(html: string, baseUrl: URL): string | undefined {
  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
  let fallbackHref: string | null = null;
  for (const tag of linkTags) {
    const rel = extractAttr(tag, 'rel')?.toLowerCase() ?? '';
    const href = extractAttr(tag, 'href');
    if (!href) continue;
    if (rel.includes('apple-touch-icon')) {
      try {
        const resolved = new URL(href, baseUrl);
        if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
          return resolved.toString();
        }
      } catch {
        continue;
      }
    }
    if (!fallbackHref && (rel === 'icon' || rel.includes('shortcut icon') || rel.split(/\s+/).includes('icon'))) {
      fallbackHref = href;
    }
  }
  if (fallbackHref) {
    try {
      const resolved = new URL(fallbackHref, baseUrl);
      if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
        return resolved.toString();
      }
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export async function fetchWebsiteMetadata(
  rawUrl: string
): Promise<{ ok: true; meta: ProjectWebsiteMeta } | { ok: false; error: string; status: number }> {
  let currentUrl = await validateSafePublicUrl(rawUrl);
  if (!currentUrl) {
    return { ok: false, error: 'URL is invalid or not allowed.', status: 400 };
  }

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    let res: Response;
    try {
      res = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: {
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
          'User-Agent': 'PendivMetadataBot/1.0',
        },
      });
    } catch {
      return { ok: false, error: 'Unable to reach website URL.', status: 502 };
    }

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location || hop === MAX_REDIRECTS) {
        return { ok: false, error: 'Too many redirects while fetching metadata.', status: 502 };
      }
      let nextCandidate: string;
      try {
        nextCandidate = new URL(location, currentUrl).toString();
      } catch {
        return { ok: false, error: 'Invalid redirect URL.', status: 400 };
      }
      const nextSafe = await validateSafePublicUrl(nextCandidate);
      if (!nextSafe) {
        return { ok: false, error: 'Redirect target is not allowed.', status: 400 };
      }
      currentUrl = nextSafe;
      continue;
    }

    if (!res.ok) {
      return { ok: false, error: `Website returned HTTP ${res.status}.`, status: 502 };
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
      return {
        ok: true,
        meta: {
          siteName: sanitizePlainText(currentUrl.hostname.replace(/^www\./, ''), 80),
          fetchedAt: new Date().toISOString(),
        },
      };
    }

    const html = await readResponseTextCapped(res, MAX_HTML_BYTES);
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const rawTitle =
      extractMetaContent(html, ['og:title', 'twitter:title']) ||
      (titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, ' ').trim()) : undefined);
    const rawDesc = extractMetaContent(html, ['og:description', 'description', 'twitter:description']);
    const rawSite = extractMetaContent(html, ['og:site_name']);
    const rawImage = extractMetaContent(html, ['og:image', 'twitter:image']);
    const rawFavicon = extractFaviconUrl(html, currentUrl);

    let safeImage: string | undefined;
    if (rawImage) {
      try {
        const resolved = new URL(rawImage, currentUrl);
        if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
          safeImage = sanitizeHttpUrl(resolved.toString()) || undefined;
        }
      } catch {
        safeImage = undefined;
      }
    }

    const safeFavicon = rawFavicon ? sanitizeHttpUrl(rawFavicon) || undefined : undefined;

    return {
      ok: true,
      meta: {
        title: rawTitle ? sanitizePlainText(rawTitle, 140) || undefined : undefined,
        description: rawDesc ? sanitizePlainText(rawDesc, 260) || undefined : undefined,
        siteName: rawSite ? sanitizePlainText(rawSite, 80) || undefined : undefined,
        faviconUrl: safeFavicon,
        imageUrl: safeImage,
        fetchedAt: new Date().toISOString(),
      },
    };
  }

  return { ok: false, error: 'Unable to fetch website metadata.', status: 502 };
}

export function parseGitHubRepoUrl(rawUrl: string): { owner: string; repo: string; canonicalUrl: string } | null {
  const cleaned = sanitizeHttpUrl(rawUrl);
  if (!cleaned) return null;
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') return null;

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length < 2) return null;

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, '');
  const validPart = /^[A-Za-z0-9_.-]{1,100}$/;
  if (!validPart.test(owner) || !validPart.test(repo)) return null;
  if (owner === '.' || owner === '..' || repo === '.' || repo === '..') return null;

  return {
    owner,
    repo,
    canonicalUrl: `https://github.com/${owner}/${repo}`,
  };
}

export async function fetchGitHubRepoMetadata(
  rawUrl: string
): Promise<{ ok: true; meta: ProjectRepoMeta; canonicalUrl: string } | { ok: false; error: string; status: number }> {
  const parsed = parseGitHubRepoUrl(rawUrl);
  if (!parsed) {
    return {
      ok: false,
      error: 'Enter a valid GitHub repository URL (https://github.com/owner/repo).',
      status: 400,
    };
  }

  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`;
  let res: Response;
  try {
    res = await fetch(apiUrl, {
      method: 'GET',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'PendivMetadataBot/1.0',
      },
    });
  } catch {
    return { ok: false, error: 'Unable to reach GitHub right now.', status: 502 };
  }

  if (res.status === 404) {
    return { ok: false, error: 'GitHub repository not found or is private.', status: 404 };
  }
  if (!res.ok) {
    return { ok: false, error: `GitHub API returned HTTP ${res.status}.`, status: 502 };
  }

  const json = (await res.json().catch(() => null)) as {
    name?: string;
    full_name?: string;
    description?: string | null;
    stargazers_count?: number;
    language?: string | null;
    owner?: { avatar_url?: string };
  } | null;

  if (!json || typeof json.name !== 'string' || typeof json.full_name !== 'string') {
    return { ok: false, error: 'Unexpected response from GitHub.', status: 502 };
  }

  const safeAvatar = json.owner?.avatar_url ? sanitizeHttpUrl(json.owner.avatar_url) || undefined : undefined;

  return {
    ok: true,
    canonicalUrl: parsed.canonicalUrl,
    meta: {
      fullName: sanitizePlainText(json.full_name, 140),
      name: sanitizePlainText(json.name, 100),
      description: json.description ? sanitizePlainText(json.description, 260) || undefined : undefined,
      avatarUrl: safeAvatar,
      stars: typeof json.stargazers_count === 'number' && Number.isFinite(json.stargazers_count)
        ? json.stargazers_count
        : undefined,
      language: json.language ? sanitizePlainText(json.language, 48) || undefined : undefined,
      fetchedAt: new Date().toISOString(),
    },
  };
}
