export interface FavoriteGifItem {
  id: string;
  url: string;
  name: string;
  mimeType: string;
  addedAt: string;
}

const STORAGE_PREFIX = 'tressle_fav_gifs_v1:';
const MAX_FAVORITES = 60;

function storageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

export function loadFavoriteGifs(userId: string | null | undefined): FavoriteGifItem[] {
  if (!userId || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FavoriteGifItem =>
        Boolean(
          item &&
            typeof item === 'object' &&
            typeof (item as FavoriteGifItem).id === 'string' &&
            typeof (item as FavoriteGifItem).url === 'string' &&
            (item as FavoriteGifItem).url.trim().length > 0
        )
    );
  } catch {
    return [];
  }
}

export function saveFavoriteGifs(userId: string | null | undefined, items: FavoriteGifItem[]): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(items.slice(0, MAX_FAVORITES)));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function isGifFavorited(userId: string | null | undefined, url: string): boolean {
  return loadFavoriteGifs(userId).some((item) => item.url === url);
}

export function toggleFavoriteGif(
  userId: string | null | undefined,
  entry: { url: string; name?: string; mimeType?: string }
): { favorited: boolean; items: FavoriteGifItem[] } {
  const cleanUrl = entry.url.trim();
  if (!userId || !cleanUrl) return { favorited: false, items: [] };
  const current = loadFavoriteGifs(userId);
  const exists = current.some((i) => i.url === cleanUrl);
  let next: FavoriteGifItem[];
  if (exists) {
    next = current.filter((i) => i.url !== cleanUrl);
  } else {
    next = [
      {
        id: `gif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        url: cleanUrl,
        name: (entry.name || 'Saved GIF').slice(0, 64),
        mimeType: entry.mimeType || 'image/gif',
        addedAt: new Date().toISOString(),
      },
      ...current,
    ].slice(0, MAX_FAVORITES);
  }
  saveFavoriteGifs(userId, next);
  return { favorited: !exists, items: next };
}

export function isLikelyGifOrSticker(att: { mimeType?: string; originalName?: string; url?: string }): boolean {
  const mime = (att.mimeType || '').toLowerCase();
  const name = (att.originalName || '').toLowerCase();
  const url = (att.url || '').toLowerCase();
  return (
    mime === 'image/gif' ||
    mime === 'image/webp' ||
    name.endsWith('.gif') ||
    name.endsWith('.webp') ||
    url.includes('.gif') ||
    url.includes('.webp')
  );
}
