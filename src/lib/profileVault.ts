import type {
  ExternalIntegrationLink,
  OwnerProfileBundle,
  ProfessionalIdentity,
  PublicProfileCore,
} from '../types/profile';

export interface StoredProfileVaultEntry {
  userId: string;
  email: string;
  username: string;
  revision: number;
  savedAt: string;
  core: PublicProfileCore;
  identity: ProfessionalIdentity;
  integrations: ExternalIntegrationLink[];
}

const DB_NAME = 'tressle_durable_vault';
const DB_VERSION = 1;
const STORE_NAME = 'profiles';
const LS_PREFIX = 'tressle_profile_vault_v2:';
const LS_EMAIL_PREFIX = 'tressle_profile_email_v2:';
const LS_USERNAME_PREFIX = 'tressle_profile_uname_v2:';

function openVaultDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(key: string, value: StoredProfileVaultEntry): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ key, value });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

async function idbGet(key: string): Promise<StoredProfileVaultEntry | null> {
  const db = await openVaultDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        const row = req.result as { key: string; value?: StoredProfileVaultEntry } | undefined;
        db.close();
        resolve(row?.value ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export function countMeaningfulEdits(
  core: PublicProfileCore,
  identity: ProfessionalIdentity,
  integrations: ExternalIntegrationLink[]
): number {
  let score = 0;
  if ((core.revision ?? 0) > 0) score += 5;
  if (core.professionalTitle.trim()) score += 1;
  if (core.bio.trim()) score += 1;
  if (core.location.trim()) score += 1;
  if (core.website.trim()) score += 1;
  if (core.organizationAffiliation.trim()) score += 1;
  if (core.birthday?.trim()) score += 2;
  if (core.status && core.status !== 'unset') score += 1;
  if (core.statusMessage.trim()) score += 1;
  if (core.avatarUrl?.startsWith('data:image/') || core.avatarUrl?.includes('/api/profiles/media/')) score += 2;
  if (core.header.bannerImageUrl) score += 2;
  if (core.displayNameFont && core.displayNameFont !== 'space-grotesk') score += 1;
  if (core.mobileAvatarPosition && core.mobileAvatarPosition !== 'left') score += 1;
  if (identity.specializations.length > 0) score += 1;
  if (identity.skills.length > 0) score += 1;
  if (identity.programmingLanguages.length > 0 || identity.frameworksAndTech.length > 0) score += 1;
  if (identity.availability.headline.trim() || identity.availability.engagementTypes.length > 0) score += 1;
  if (integrations.length > 0) score += 1;
  return score;
}

export async function saveProfileToVault(
  params: { userId: string; email?: string | null },
  bundle: OwnerProfileBundle
): Promise<void> {
  const email = (params.email || '').trim().toLowerCase();
  const username = (bundle.core.username || '').trim().toLowerCase();
  const entry: StoredProfileVaultEntry = {
    userId: params.userId,
    email,
    username,
    revision: bundle.core.revision ?? 0,
    savedAt: bundle.core.updatedAt || new Date().toISOString(),
    core: bundle.core,
    identity: bundle.identity,
    integrations: bundle.integrations,
  };

  try {
    localStorage.setItem(`${LS_PREFIX}${params.userId}`, JSON.stringify(entry));
    if (email) {
      localStorage.setItem(`${LS_EMAIL_PREFIX}${email}`, JSON.stringify(entry));
    }
    if (username) {
      localStorage.setItem(`${LS_USERNAME_PREFIX}${username}`, JSON.stringify(entry));
    }
  } catch {
    // Quota fallback: IndexedDB below still holds larger avatars/banners cleanly
  }

  await idbPut(`uid:${params.userId}`, entry);
  if (email) {
    await idbPut(`email:${email}`, entry);
  }
  if (username) {
    await idbPut(`uname:${username}`, entry);
  }
}

export async function loadProfileFromVault(params: {
  userId: string;
  email?: string | null;
  username?: string | null;
}): Promise<StoredProfileVaultEntry | null> {
  const email = (params.email || '').trim().toLowerCase();
  const username = (params.username || '').trim().toLowerCase();
  const candidates: StoredProfileVaultEntry[] = [];

  const tryParseLs = (key: string) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const parsed = JSON.parse(raw) as StoredProfileVaultEntry;
      if (parsed && parsed.core && parsed.identity) {
        candidates.push(parsed);
      }
    } catch {
      // ignore malformed cache
    }
  };

  tryParseLs(`${LS_PREFIX}${params.userId}`);
  if (email) tryParseLs(`${LS_EMAIL_PREFIX}${email}`);
  if (username) tryParseLs(`${LS_USERNAME_PREFIX}${username}`);

  const idbEntries = await Promise.all([
    idbGet(`uid:${params.userId}`),
    email ? idbGet(`email:${email}`) : Promise.resolve(null),
    username ? idbGet(`uname:${username}`) : Promise.resolve(null),
  ]);
  for (const item of idbEntries) {
    if (item && item.core && item.identity) {
      candidates.push(item);
    }
  }

  if (candidates.length === 0) return null;

  // Pick the entry with highest revision, breaking ties by richness and savedAt timestamp
  candidates.sort((a, b) => {
    const revDiff = (b.revision ?? 0) - (a.revision ?? 0);
    if (revDiff !== 0) return revDiff;
    const scoreDiff =
      countMeaningfulEdits(b.core, b.identity, b.integrations ?? []) -
      countMeaningfulEdits(a.core, a.identity, a.integrations ?? []);
    if (scoreDiff !== 0) return scoreDiff;
    return new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime();
  });

  return candidates[0];
}
