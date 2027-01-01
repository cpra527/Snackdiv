function normalizeHttpBaseFromWs(rawUrl: string | null | undefined): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)
    ? trimmed
    : trimmed.startsWith('localhost') || trimmed.startsWith('127.')
    ? `http://${trimmed}`
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol === 'wss:') parsed.protocol = 'https:';
    else if (parsed.protocol === 'ws:') parsed.protocol = 'http:';
    else if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (typeof window !== 'undefined' && parsed.origin === window.location.origin) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

let cachedBase: string | null = null;
let probePromise: Promise<string | null> | null = null;
let lastCandidate: string | null = null;

export function getCachedPersistentApiBase(): string | null {
  return cachedBase;
}

export function persistentApiUrl(path: string, explicitBase?: string | null): string {
  if (!path.startsWith('/api/')) return path;
  const base = explicitBase ?? cachedBase;
  return base ? `${base}${path}` : path;
}

export async function resolvePersistentApiBase(wsUrlHint?: string | null): Promise<string | null> {
  if (typeof window === 'undefined') return null;

  const envWs = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_WS_URL;
  let candidate = normalizeHttpBaseFromWs(wsUrlHint || envWs);

  if (candidate && candidate !== lastCandidate) {
    lastCandidate = candidate;
    probePromise = null;
    cachedBase = null;
  }

  if (cachedBase && (!candidate || candidate === cachedBase)) {
    return cachedBase;
  }

  if (probePromise && (!candidate || candidate === lastCandidate)) {
    return probePromise;
  }

  probePromise = (async () => {
    if (!candidate) {
      try {
        const infoRes = await fetch('/api/realtime/info', { cache: 'no-store' });
        if (infoRes.ok) {
          const info = (await infoRes.json().catch(() => null)) as { wsUrl?: string | null } | null;
          candidate = normalizeHttpBaseFromWs(info?.wsUrl);
        }
      } catch {
        // Ignore info probe failure
      }
    }

    if (!candidate) {
      return null;
    }

    lastCandidate = candidate;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(`${candidate}/health`, {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (res.ok) {
        cachedBase = candidate;
        return candidate;
      }
    } catch {
      // Cross-origin backend unreachable; fall back to same-origin
    } finally {
      window.clearTimeout(timer);
    }
    return null;
  })();

  const result = await probePromise;
  if (!result) {
    probePromise = null;
  }
  return result;
}
