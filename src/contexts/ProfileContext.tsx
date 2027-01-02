import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  AuthorizedPublicProfile,
  OwnerProfileBundle,
  PortfolioProject,
  ProfileCollectionSummary,
  ProfileLayoutSnapshot,
  ProfilePrivacySettings,
  ProfileThemeTokens,
  ProjectRepoMeta,
  ProjectWebsiteMeta,
  PublicProfileCore,
  PublicStatsDisplayConfig,
  ExternalIntegrationLink,
  ProfessionalIdentity,
  TestimonialStatus,
} from '../types/profile';
import {
  loadFirestoreOwnerProfile,
  lookupPublicDirectoryUserByUsername,
  saveFirestoreOwnerProfile,
  searchPublicDirectoryUsers,
  type FirestoreUserProfileDoc,
} from '../lib/firestoreProfiles';
import { persistentApiUrl, resolvePersistentApiBase } from '../lib/persistentApi';
import {
  createDefaultHeaderConfig,
  createDefaultNavigation,
  createDefaultSnapshot,
} from '../data/profilePresets';
import {
  countMeaningfulEdits,
  loadProfileFromVault,
  saveProfileToVault,
} from '../lib/profileVault';
import { getInMemoryAuthHeaders } from '../lib/sessionBridge';
import { useAuth } from './AuthContext';
import { useRealtime } from './RealtimeContext';

export interface CssPreviewResult {
  css: string;
  warnings: string[];
  blockedPatterns: number;
}

export interface DirectoryPerson {
  userId: string;
  username: string;
  displayUsername: string;
  displayName: string;
  avatarUrl: string | null;
  professionalTitle: string;
  bio?: string;
  goldBadge: boolean;
  followerCount: number;
  allowFriendRequests: string;
  allowDirectMessages: string;
}

interface ProfileContextValue {
  ownerBundle: OwnerProfileBundle | null;
  ownerLoading: boolean;
  refreshOwnerBundle: () => Promise<OwnerProfileBundle | null>;
  searchPeopleDirectory: (q: string) => Promise<DirectoryPerson[]>;
  ensurePeerProfile: (person: DirectoryPerson) => Promise<{
    ok: boolean;
    username?: string;
    userId?: string;
    profile?: AuthorizedPublicProfile;
  }>;
  fetchPublicProfile: (username: string) => Promise<
    | { ok: true; data: AuthorizedPublicProfile }
    | { ok: false; error: string; reason?: string; status: number }
  >;
  recordProfileVisit: (username: string) => Promise<void>;
  updateCoreProfile: (
    payload: Partial<PublicProfileCore>
  ) => Promise<
    | { ok: true; bundle: OwnerProfileBundle }
    | { ok: false; error: string; nextAllowedAt?: string; status?: number }
  >;
  uploadProfileImage: (
    dataUrl: string
  ) => Promise<{ ok: true; url: string } | { ok: false; error: string }>;
  fetchWebsiteMetadata: (
    url: string
  ) => Promise<{ ok: true; meta: ProjectWebsiteMeta } | { ok: false; error: string }>;
  fetchGitHubRepoMetadata: (
    url: string
  ) => Promise<
    { ok: true; meta: ProjectRepoMeta; canonicalUrl: string } | { ok: false; error: string }
  >;
  updateIdentity: (
    payload: Partial<ProfessionalIdentity>
  ) => Promise<{ ok: true; bundle: OwnerProfileBundle } | { ok: false; error: string }>;
  createProject: (
    project: Partial<PortfolioProject>
  ) => Promise<{ ok: true; bundle: OwnerProfileBundle } | { ok: false; error: string }>;
  updateProject: (
    id: string,
    patch: Partial<PortfolioProject>
  ) => Promise<{ ok: true; bundle: OwnerProfileBundle } | { ok: false; error: string }>;
  deleteProject: (id: string) => Promise<{ ok: boolean; error?: string }>;
  reorderProjects: (orderedIds: string[]) => Promise<void>;
  saveStudioDraft: (
    draft: ProfileLayoutSnapshot
  ) => Promise<{ ok: true; bundle: OwnerProfileBundle; cssSanitization: CssPreviewResult } | { ok: false; error: string }>;
  publishStudioLayout: (
    label: string,
    draft?: ProfileLayoutSnapshot
  ) => Promise<{ ok: true; bundle: OwnerProfileBundle; cssSanitization: CssPreviewResult } | { ok: false; error: string }>;
  restoreStudioVersion: (
    versionId: string,
    publishImmediately?: boolean
  ) => Promise<{ ok: true; bundle: OwnerProfileBundle } | { ok: false; error: string }>;
  saveNamedLayout: (name: string) => Promise<{ ok: boolean; error?: string }>;
  saveCustomTheme: (theme: ProfileThemeTokens) => Promise<{ ok: boolean; error?: string }>;
  updateFeaturedBadges: (featuredIds: string[]) => Promise<void>;
  updateProfileCollections: (collections: ProfileCollectionSummary[]) => Promise<void>;
  updateIntegrations: (integrations: ExternalIntegrationLink[]) => Promise<void>;
  updatePrivacyAndStats: (payload: {
    privacy?: Partial<ProfilePrivacySettings>;
    publicStatsConfig?: Partial<PublicStatsDisplayConfig>;
    publicationStats?: {
      publicationsCount: number;
      publicationViews: number;
      publicationDownloads: number;
      publicationLikes: number;
    };
  }) => Promise<{ ok: boolean; error?: string }>;
  toggleActivityPublic: (activityId: string, isPublic: boolean) => Promise<void>;
  moderateTestimonial: (id: string, status: TestimonialStatus) => Promise<void>;
  deleteTestimonial: (id: string) => Promise<void>;
  respondCollabInvite: (id: string, status: 'accepted' | 'declined') => Promise<void>;
  unblockUser: (targetUserId: string) => Promise<void>;
  toggleFollow: (
    username: string
  ) => Promise<{ ok: true; profile: AuthorizedPublicProfile } | { ok: false; error: string }>;
  sendFriendRequest: (
    username: string
  ) => Promise<{ ok: true; profile: AuthorizedPublicProfile } | { ok: false; error: string }>;
  acceptFriendRequest: (
    username: string
  ) => Promise<{ ok: true; profile: AuthorizedPublicProfile } | { ok: false; error: string }>;
  declineFriendRequest: (
    username: string
  ) => Promise<{ ok: true; profile: AuthorizedPublicProfile } | { ok: false; error: string }>;
  removeFriend: (
    username: string
  ) => Promise<{ ok: true; profile: AuthorizedPublicProfile } | { ok: false; error: string }>;
  endorseSkill: (
    username: string,
    skillId: string
  ) => Promise<{ ok: true; profile: AuthorizedPublicProfile } | { ok: false; error: string }>;
  submitTestimonial: (
    username: string,
    relationship: string,
    text: string
  ) => Promise<
    | { ok: true; moderationPending: boolean; profile: AuthorizedPublicProfile | null }
    | { ok: false; error: string }
  >;
  sendDirectMessage: (
    username: string,
    payload: { body: string; kind?: 'message' | 'collaboration-invite'; projectTitle?: string; roleProposed?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  blockOrRestrictUser: (username: string, restrictedOnly: boolean) => Promise<{ ok: boolean; error?: string }>;
  reportProfile: (username: string, reason: string, details: string) => Promise<{ ok: boolean; error?: string }>;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

async function profileFetch<T>(
  path: string,
  init?: RequestInit,
  wsUrlHint?: string | null
): Promise<
  | { ok: true; data: T }
  | { ok: false; error: string; status: number; reason?: string; nextAllowedAt?: string }
> {
  try {
    const base = path.startsWith('/api/') ? await resolvePersistentApiBase(wsUrlHint) : null;
    const url = persistentApiUrl(path, base);
    const res = await fetch(url, {
      credentials: 'include',
      cache: 'no-store',
      ...init,
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        ...getInMemoryAuthHeaders(),
        ...(init?.headers ?? {}),
      },
    });
    const data = (await res.json().catch(() => ({}))) as T & {
      error?: string;
      reason?: string;
      nextAllowedAt?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        error: data?.error || `Request failed (${res.status})`,
        reason: data?.reason,
        nextAllowedAt: data?.nextAllowedAt,
        status: res.status,
      };
    }
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error',
      status: 0,
    };
  }
}

function mergeRecoveredDocIntoBundle(
  base: OwnerProfileBundle,
  fsDoc: FirestoreUserProfileDoc
): OwnerProfileBundle {
  const next = structuredClone(base);
  next.core.displayName = fsDoc.displayName ?? next.core.displayName;
  next.core.displayUsername = fsDoc.displayUsername || next.core.displayUsername;
  if (fsDoc.displayNameFont) {
    next.core.displayNameFont = fsDoc.displayNameFont as PublicProfileCore['displayNameFont'];
  }
  if (fsDoc.mobileAvatarPosition) {
    next.core.mobileAvatarPosition = fsDoc.mobileAvatarPosition;
  }
  next.core.avatarUrl = fsDoc.avatarUrl ? fsDoc.avatarUrl : next.core.avatarUrl;
  next.core.professionalTitle = fsDoc.professionalTitle ?? next.core.professionalTitle;
  next.core.bio = fsDoc.bio ?? next.core.bio;
  next.core.location = fsDoc.location ?? next.core.location;
  next.core.website = fsDoc.website ?? next.core.website;
  next.core.organizationAffiliation = fsDoc.organizationAffiliation ?? next.core.organizationAffiliation;
  if (fsDoc.birthday && !next.core.birthdayLocked) {
    next.core.birthday = fsDoc.birthday;
    next.core.birthdayLocked = Boolean(fsDoc.birthdayLocked || fsDoc.birthday);
  }
  if (fsDoc.status) next.core.status = fsDoc.status;
  if (typeof fsDoc.statusMessage === 'string') next.core.statusMessage = fsDoc.statusMessage;
  if (typeof fsDoc.bannerImageUrl === 'string') {
    next.core.header.bannerImageUrl = fsDoc.bannerImageUrl || null;
  }
  if (fsDoc.bannerBackground) next.core.header.bannerBackground = fsDoc.bannerBackground;
  if (fsDoc.accentColor) next.core.header.accentColor = fsDoc.accentColor;
  next.core.revision = Math.max(next.core.revision ?? 0, fsDoc.revision ?? 1);
  next.core.updatedAt = fsDoc.updatedAt || next.core.updatedAt;
  if (fsDoc.availability) {
    next.identity.availability = fsDoc.availability;
  }
  if (Array.isArray(fsDoc.specializations)) next.identity.specializations = fsDoc.specializations;
  if (Array.isArray(fsDoc.skills)) next.identity.skills = fsDoc.skills;
  if (Array.isArray(fsDoc.programmingLanguages)) {
    next.identity.programmingLanguages = fsDoc.programmingLanguages;
  }
  if (Array.isArray(fsDoc.frameworksAndTech)) {
    next.identity.frameworksAndTech = fsDoc.frameworksAndTech;
  }
  next.identity.title = next.core.professionalTitle;
  if (Array.isArray(fsDoc.integrations)) next.integrations = fsDoc.integrations;
  return next;
}

function buildDirectoryFallbackProfile(
  person: DirectoryPerson,
  viewerUserId: string | null
): AuthorizedPublicProfile {
  const clean = person.username.replace(/^@/, '').trim().toLowerCase() || 'user';
  const nowIso = new Date().toISOString();
  const snapshot = createDefaultSnapshot('Sidebar Layout', 'portfolio', 'sidebar');
  return {
    profile: {
      userId: person.userId,
      username: clean,
      displayUsername: person.displayUsername || clean,
      displayName: person.displayName || person.displayUsername || clean,
      displayNameFont: 'space-grotesk',
      mobileAvatarPosition: 'left',
      avatarUrl: person.avatarUrl ?? null,
      verified: false,
      goldBadge: Boolean(person.goldBadge),
      professionalTitle: person.professionalTitle || '',
      bio: person.bio || '',
      location: '',
      website: '',
      organizationAffiliation: '',
      joinDate: nowIso,
      birthday: '',
      birthdayLocked: false,
      status: 'unset',
      statusMessage: '',
      header: createDefaultHeaderConfig('#FFFFFF'),
      navigation: createDefaultNavigation(),
      revision: 0,
      updatedAt: nowIso,
    },
    identity: {
      title: person.professionalTitle || '',
      specializations: [],
      skills: [],
      programmingLanguages: [],
      frameworksAndTech: [],
      experienceLevel: '',
      interests: [],
      education: [],
      employmentHistory: [],
      organizations: [],
      spokenLanguages: [],
      availability: {
        mode: 'open',
        headline: '',
        responseTime: '',
        engagementTypes: [],
        hourlyOrProjectNote: '',
      },
    },
    publishedLayout: snapshot,
    sanitizedCustomCss: '',
    projects: [],
    integrations: [],
    collections: [],
    badges: [],
    testimonials: [],
    endorsementCounts: {},
    activity: [],
    publicStats: {
      followersCount: person.followerCount || 0,
      followingCount: 0,
      projectsCount: 0,
      publicationsCount: 0,
    },
    social: {
      followersCount: person.followerCount || 0,
      followingCount: 0,
      friendsCount: 0,
      isFollowing: false,
      followsViewer: false,
      isMutual: false,
      friendStatus: 'none',
      canAddFriend:
        Boolean(viewerUserId) &&
        viewerUserId !== person.userId &&
        person.allowFriendRequests !== 'none',
      canMessage:
        Boolean(viewerUserId) &&
        viewerUserId !== person.userId &&
        person.allowDirectMessages !== 'none',
      canEndorse: false,
      canRecommend: false,
      viewerBlocked: false,
      viewerRestricted: false,
    },
    seo: {
      customTitle: '',
      metaDescription: '',
      ogImageUrl: '',
      allowSearchIndexing: true,
    },
    customDomain: {
      domain: '',
      verified: false,
      dnsTxtRecord: '',
      status: 'unconfigured',
    },
    viewerIsOwner: viewerUserId === person.userId,
  };
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const realtime = useRealtime();
  const [ownerBundle, setOwnerBundle] = useState<OwnerProfileBundle | null>(null);
  const [ownerLoading, setOwnerLoading] = useState(false);
  const ownerSeqRef = useRef(0);
  const directoryCacheRef = useRef<Map<string, DirectoryPerson>>(new Map());
  const ensurePeerPromisesRef = useRef<
    Map<
      string,
      Promise<{
        ok: boolean;
        username?: string;
        userId?: string;
        profile?: AuthorizedPublicProfile;
      }>
    >
  >(new Map());
  const profileCacheByUsernameRef = useRef<Map<string, AuthorizedPublicProfile>>(new Map());
  const currentUserId = auth.authenticated && auth.user ? auth.user.id : null;
  const currentUserIdRef = useRef<string | null>(currentUserId);
  currentUserIdRef.current = currentUserId;
  const currentUserEmailRef = useRef<string | null>(auth.user?.email ?? null);
  currentUserEmailRef.current = auth.user?.email ?? null;

  const persistOwnerBundleDurably = useCallback(
    (bundle: OwnerProfileBundle, shouldBroadcast = true) => {
      void saveProfileToVault(
        { userId: bundle.core.userId, email: currentUserEmailRef.current },
        bundle
      );
      void saveFirestoreOwnerProfile(bundle);
      if (shouldBroadcast) {
        realtime.broadcastLocalProfileUpdate(bundle);
        realtime.sendProfileNudge({
          username: bundle.core.username,
          revision: bundle.core.revision ?? 0,
          avatarUrl: bundle.core.avatarUrl ?? null,
        });
      }
    },
    [realtime]
  );

  const commitOwnerBundle = useCallback(
    (bundle: OwnerProfileBundle, shouldBroadcast = true) => {
      setOwnerBundle(bundle);
      persistOwnerBundleDurably(bundle, shouldBroadcast);
    },
    [persistOwnerBundleDurably]
  );

  const refreshOwnerBundle = useCallback(async (): Promise<OwnerProfileBundle | null> => {
    const reqId = ++ownerSeqRef.current;
    const expectedUserId = currentUserIdRef.current;
    if (!auth.authenticated || !expectedUserId) {
      setOwnerBundle(null);
      setOwnerLoading(false);
      return null;
    }
    setOwnerLoading(true);
    const [res, vaultEntry, firestoreDoc] = await Promise.all([
      profileFetch<OwnerProfileBundle>(
        '/api/profiles/me',
        { method: 'GET' },
        realtime.resolvedWsUrl
      ),
      loadProfileFromVault({
        userId: expectedUserId,
        email: currentUserEmailRef.current,
        username: auth.user?.username ?? null,
      }),
      loadFirestoreOwnerProfile(),
    ]);
    if (reqId !== ownerSeqRef.current || currentUserIdRef.current !== expectedUserId) {
      return null;
    }
    setOwnerLoading(false);
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        setOwnerBundle(null);
      }
      return null;
    }
    if (res.data.core.userId !== expectedUserId) {
      setOwnerBundle(null);
      return null;
    }

    let chosen = res.data;
    const serverRev = chosen.core.revision ?? 0;
    const serverScore = countMeaningfulEdits(chosen.core, chosen.identity, chosen.integrations);
    let needsServerHydration = false;

    if (firestoreDoc) {
      const fsRev = firestoreDoc.revision ?? 0;
      if (fsRev > serverRev || (serverRev === 0 && serverScore === 0 && fsRev > 0)) {
        chosen = mergeRecoveredDocIntoBundle(chosen, firestoreDoc);
        needsServerHydration = true;
      }
    }

    if (vaultEntry) {
      const chosenRev = chosen.core.revision ?? 0;
      const chosenScore = countMeaningfulEdits(chosen.core, chosen.identity, chosen.integrations);
      const vaultScore = countMeaningfulEdits(
        vaultEntry.core,
        vaultEntry.identity,
        vaultEntry.integrations ?? []
      );
      if (
        vaultEntry.revision > chosenRev ||
        (chosenRev === 0 && vaultScore > chosenScore)
      ) {
        const merged = structuredClone(chosen);
        merged.core = {
          ...merged.core,
          ...vaultEntry.core,
          userId: chosen.core.userId,
          goldBadge: chosen.core.goldBadge,
          verified: chosen.core.verified,
          verifiedLabel: chosen.core.verifiedLabel,
          revision: Math.max(vaultEntry.revision, 1),
        };
        merged.identity = {
          ...merged.identity,
          ...vaultEntry.identity,
        };
        merged.integrations = Array.isArray(vaultEntry.integrations)
          ? vaultEntry.integrations
          : merged.integrations;
        chosen = merged;
        needsServerHydration = true;
      }
    }

    setOwnerBundle(chosen);
    persistOwnerBundleDurably(chosen, false);

    if (needsServerHydration) {
      const hydrateRes = await profileFetch<OwnerProfileBundle>('/api/profiles/me/hydrate', {
        method: 'POST',
        body: JSON.stringify({
          core: chosen.core,
          identity: chosen.identity,
          integrations: chosen.integrations,
        }),
      });
      if (
        reqId === ownerSeqRef.current &&
        currentUserIdRef.current === expectedUserId &&
        hydrateRes.ok &&
        hydrateRes.data.core.userId === expectedUserId
      ) {
        setOwnerBundle(hydrateRes.data);
        persistOwnerBundleDurably(hydrateRes.data, false);
        return hydrateRes.data;
      }
    }

    return chosen;
  }, [auth.authenticated, auth.user?.username, persistOwnerBundleDurably, realtime.resolvedWsUrl]);

  useEffect(() => {
    ownerSeqRef.current += 1;
    setOwnerBundle(null);
    if (auth.authenticated && currentUserId) {
      void refreshOwnerBundle();
    } else {
      setOwnerLoading(false);
    }
  }, [auth.authenticated, currentUserId, refreshOwnerBundle]);

  useEffect(() => {
    const unsubProfile = realtime.onProfileUpdated((ev) => {
      if (!currentUserIdRef.current || ev.userId !== currentUserIdRef.current) return;
      setOwnerBundle((prev) => {
        if (!prev) return prev;
        if ((prev.core.revision ?? 0) > ev.revision) return prev;
        const next: OwnerProfileBundle = {
          ...prev,
          core: ev.core,
          identity: ev.identity,
          integrations: ev.integrations,
        };
        void saveProfileToVault(
          { userId: next.core.userId, email: currentUserEmailRef.current },
          next
        );
        return next;
      });
    });

    const unsubChat = realtime.onChatMessage((ev) => {
      if (!currentUserIdRef.current) return;
      setOwnerBundle((prev) => {
        if (!prev) return prev;
        const existingMsgs = prev.messagesByThread[ev.threadId] ?? [];
        if (existingMsgs.some((m) => m.id === ev.message.id)) return prev;
        return {
          ...prev,
          messagesByThread: {
            ...prev.messagesByThread,
            [ev.threadId]: [...existingMsgs, ev.message],
          },
        };
      });
    });

    const unsubProfileNudge = realtime.onProfileNudge((ev) => {
      if (!currentUserIdRef.current || ev.userId !== currentUserIdRef.current) return;
      void refreshOwnerBundle();
    });

    const handleVisibilityOrFocus = () => {
      if (!currentUserIdRef.current) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void refreshOwnerBundle();
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      unsubProfile();
      unsubChat();
      unsubProfileNudge();
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [realtime, refreshOwnerBundle]);

  const cacheDirectoryPerson = useCallback((person: DirectoryPerson) => {
    const primary = person.username.replace(/^@/, '').trim().toLowerCase();
    if (primary) directoryCacheRef.current.set(primary, person);
    const displayKey = (person.displayUsername || '').replace(/^@/, '').trim().toLowerCase();
    if (displayKey) directoryCacheRef.current.set(displayKey, person);
  }, []);

  const ensurePeerProfile = useCallback(
    async (person: DirectoryPerson) => {
      cacheDirectoryPerson(person);
      const key = person.username.replace(/^@/, '').trim().toLowerCase();
      const existingPromise = ensurePeerPromisesRef.current.get(key);
      if (existingPromise) {
        return existingPromise;
      }

      const task = (async () => {
        const res = await profileFetch<{
          ok: boolean;
          username: string;
          userId: string;
          profile?: AuthorizedPublicProfile;
        }>(
          '/api/profiles/ensure-peer',
          {
            method: 'POST',
            body: JSON.stringify({
              userId: person.userId,
              username: person.username,
              displayUsername: person.displayUsername,
              displayName: person.displayName,
              avatarUrl: person.avatarUrl,
              professionalTitle: person.professionalTitle,
              bio: person.bio || '',
              allowFriendRequests: person.allowFriendRequests,
              allowDirectMessages: person.allowDirectMessages,
            }),
          },
          realtime.resolvedWsUrl
        );
        if (!res.ok) return { ok: false };
        if (res.data.profile) {
          profileCacheByUsernameRef.current.set(key, res.data.profile);
          const resolvedHandle = res.data.username.replace(/^@/, '').trim().toLowerCase();
          if (resolvedHandle) {
            profileCacheByUsernameRef.current.set(resolvedHandle, res.data.profile);
          }
        }
        return {
          ok: true,
          username: res.data.username,
          userId: res.data.userId,
          profile: res.data.profile,
        };
      })().finally(() => {
        ensurePeerPromisesRef.current.delete(key);
      });

      ensurePeerPromisesRef.current.set(key, task);
      return task;
    },
    [cacheDirectoryPerson, realtime.resolvedWsUrl]
  );

  const searchPeopleDirectory = useCallback(
    async (q: string): Promise<DirectoryPerson[]> => {
      const [backendRes, firestoreEntries] = await Promise.all([
        profileFetch<{ users: DirectoryPerson[] }>(
          `/api/profiles/directory?q=${encodeURIComponent(q)}`,
          { method: 'GET' },
          realtime.resolvedWsUrl
        ),
        searchPublicDirectoryUsers(q, null),
      ]);

      const merged: DirectoryPerson[] = [];
      const seenUsernames = new Set<string>();

      if (backendRes.ok && Array.isArray(backendRes.data.users)) {
        for (const u of backendRes.data.users) {
          const handle = u.username.toLowerCase();
          if (seenUsernames.has(handle)) continue;
          seenUsernames.add(handle);
          cacheDirectoryPerson(u);
          merged.push(u);
        }
      }

      for (const fsUser of firestoreEntries) {
        const handle = fsUser.username.toLowerCase();
        if (seenUsernames.has(handle)) continue;
        seenUsernames.add(handle);
        const item: DirectoryPerson = {
          userId: fsUser.uid,
          username: fsUser.username,
          displayUsername: fsUser.displayUsername || fsUser.username,
          displayName: fsUser.displayName || fsUser.displayUsername || fsUser.username,
          avatarUrl: fsUser.avatarUrl || null,
          professionalTitle: fsUser.professionalTitle || '',
          bio: fsUser.bio || '',
          goldBadge: Boolean(fsUser.goldBadge),
          followerCount: 0,
          allowFriendRequests: fsUser.allowFriendRequests || 'everyone',
          allowDirectMessages: fsUser.allowDirectMessages || 'everyone',
        };
        cacheDirectoryPerson(item);
        merged.push(item);
      }

      return merged.slice(0, 25);
    },
    [cacheDirectoryPerson, realtime.resolvedWsUrl]
  );

  const fetchPublicProfile = useCallback(
    async (username: string) => {
      const clean = username.replace(/^@/, '').trim();
      const cleanLower = clean.toLowerCase();

      const inFlightEnsure = ensurePeerPromisesRef.current.get(cleanLower);
      if (inFlightEnsure) {
        const ensuredInFlight = await inFlightEnsure.catch(() => ({
          ok: false as const,
          profile: undefined,
        }));
        if (ensuredInFlight.ok && ensuredInFlight.profile) {
          return { ok: true as const, data: ensuredInFlight.profile };
        }
      }

      const firstTry = await profileFetch<AuthorizedPublicProfile>(
        `/api/profiles/by-username/${encodeURIComponent(clean)}`,
        { method: 'GET' },
        realtime.resolvedWsUrl
      );
      if (firstTry.ok || (firstTry.status !== 404 && firstTry.status !== 0)) {
        return firstTry;
      }

      const cachedProfile = profileCacheByUsernameRef.current.get(cleanLower);
      if (cachedProfile) {
        return { ok: true as const, data: cachedProfile };
      }

      let candidate: DirectoryPerson | undefined = directoryCacheRef.current.get(cleanLower);
      if (!candidate) {
        const fsEntry = await lookupPublicDirectoryUserByUsername(cleanLower);
        if (fsEntry) {
          candidate = {
            userId: fsEntry.uid,
            username: fsEntry.username,
            displayUsername: fsEntry.displayUsername || fsEntry.username,
            displayName: fsEntry.displayName || fsEntry.displayUsername || fsEntry.username,
            avatarUrl: fsEntry.avatarUrl || null,
            professionalTitle: fsEntry.professionalTitle || '',
            bio: fsEntry.bio || '',
            goldBadge: Boolean(fsEntry.goldBadge),
            followerCount: 0,
            allowFriendRequests: fsEntry.allowFriendRequests || 'everyone',
            allowDirectMessages: fsEntry.allowDirectMessages || 'everyone',
          };
        }
      }

      if (!candidate) {
        const dirResults = await searchPeopleDirectory(cleanLower);
        candidate = dirResults.find(
          (p) =>
            p.username.toLowerCase() === cleanLower ||
            (p.displayUsername || '').toLowerCase() === cleanLower
        );
      }

      if (!candidate) {
        return firstTry;
      }

      cacheDirectoryPerson(candidate);
      const ensured = await ensurePeerProfile(candidate);
      if (ensured.ok && ensured.profile) {
        return { ok: true as const, data: ensured.profile };
      }

      if (ensured.ok && ensured.username) {
        const secondTry = await profileFetch<AuthorizedPublicProfile>(
          `/api/profiles/by-username/${encodeURIComponent(ensured.username)}`,
          { method: 'GET' },
          realtime.resolvedWsUrl
        );
        if (secondTry.ok || (secondTry.status !== 404 && secondTry.status !== 0)) {
          return secondTry;
        }
      }

      return {
        ok: true as const,
        data: buildDirectoryFallbackProfile(candidate, currentUserIdRef.current),
      };
    },
    [cacheDirectoryPerson, ensurePeerProfile, realtime.resolvedWsUrl, searchPeopleDirectory]
  );

  const recordProfileVisit = useCallback(async (username: string) => {
    const clean = username.replace(/^@/, '').trim();
    if (!clean) return;
    let timezone = '';
    try {
      timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch {
      timezone = '';
    }
    await profileFetch(`/api/profiles/by-username/${encodeURIComponent(clean)}/visit`, {
      method: 'POST',
      body: JSON.stringify({
        source: typeof document !== 'undefined' && document.referrer ? 'Referral' : 'Direct',
        timezone,
      }),
    });
  }, []);

  const updateCoreProfile = useCallback(
    async (payload: Partial<PublicProfileCore>) => {
      const res = await profileFetch<OwnerProfileBundle>('/api/profiles/me/core', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        return {
          ok: false as const,
          error: res.error,
          nextAllowedAt: res.nextAllowedAt,
          status: res.status,
        };
      }
      commitOwnerBundle(res.data);
      return { ok: true as const, bundle: res.data };
    },
    [commitOwnerBundle]
  );

  const uploadProfileImage = useCallback(async (dataUrl: string) => {
    const res = await profileFetch<{ url: string }>('/api/profiles/me/upload-image', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    });
    if (!res.ok) return { ok: false as const, error: res.error };
    return { ok: true as const, url: res.data.url };
  }, []);

  const fetchWebsiteMetadata = useCallback(async (url: string) => {
    const res = await profileFetch<{ meta: ProjectWebsiteMeta }>(
      '/api/profiles/me/metadata/website',
      {
        method: 'POST',
        body: JSON.stringify({ url }),
      }
    );
    if (!res.ok) return { ok: false as const, error: res.error };
    return { ok: true as const, meta: res.data.meta };
  }, []);

  const fetchGitHubRepoMetadata = useCallback(async (url: string) => {
    const res = await profileFetch<{ meta: ProjectRepoMeta; canonicalUrl: string }>(
      '/api/profiles/me/metadata/github',
      {
        method: 'POST',
        body: JSON.stringify({ url }),
      }
    );
    if (!res.ok) return { ok: false as const, error: res.error };
    return { ok: true as const, meta: res.data.meta, canonicalUrl: res.data.canonicalUrl };
  }, []);

  const updateIdentity = useCallback(async (payload: Partial<ProfessionalIdentity>) => {
    const res = await profileFetch<OwnerProfileBundle>('/api/profiles/me/identity', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { ok: false as const, error: res.error };
    commitOwnerBundle(res.data);
    return { ok: true as const, bundle: res.data };
  }, [commitOwnerBundle]);

  const createProject = useCallback(async (project: Partial<PortfolioProject>) => {
    const res = await profileFetch<OwnerProfileBundle>('/api/profiles/me/projects', {
      method: 'POST',
      body: JSON.stringify(project),
    });
    if (!res.ok) return { ok: false as const, error: res.error };
    setOwnerBundle(res.data);
    return { ok: true as const, bundle: res.data };
  }, []);

  const updateProject = useCallback(async (id: string, patch: Partial<PortfolioProject>) => {
    const res = await profileFetch<OwnerProfileBundle>(
      `/api/profiles/me/projects/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
    if (!res.ok) return { ok: false as const, error: res.error };
    setOwnerBundle(res.data);
    return { ok: true as const, bundle: res.data };
  }, []);

  const deleteProject = useCallback(async (id: string) => {
    const res = await profileFetch<OwnerProfileBundle>(
      `/api/profiles/me/projects/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
    if (!res.ok) return { ok: false, error: res.error };
    setOwnerBundle(res.data);
    return { ok: true };
  }, []);

  const reorderProjects = useCallback(async (orderedIds: string[]) => {
    const res = await profileFetch<OwnerProfileBundle>('/api/profiles/me/projects/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds }),
    });
    if (res.ok) setOwnerBundle(res.data);
  }, []);

  const saveStudioDraft = useCallback(async (draft: ProfileLayoutSnapshot) => {
    const res = await profileFetch<{
      bundle: OwnerProfileBundle;
      cssSanitization: CssPreviewResult;
    }>('/api/profiles/me/studio/draft', {
      method: 'PATCH',
      body: JSON.stringify({ draft }),
    });
    if (!res.ok) return { ok: false as const, error: res.error };
    setOwnerBundle(res.data.bundle);
    return { ok: true as const, ...res.data };
  }, []);

  const publishStudioLayout = useCallback(
    async (label: string, draft?: ProfileLayoutSnapshot) => {
      const res = await profileFetch<{
        bundle: OwnerProfileBundle;
        cssSanitization: CssPreviewResult;
      }>('/api/profiles/me/studio/publish', {
        method: 'POST',
        body: JSON.stringify({ label, draft }),
      });
      if (!res.ok) return { ok: false as const, error: res.error };
      setOwnerBundle(res.data.bundle);
      return { ok: true as const, ...res.data };
    },
    []
  );

  const restoreStudioVersion = useCallback(
    async (versionId: string, publishImmediately = false) => {
      const res = await profileFetch<OwnerProfileBundle>(
        `/api/profiles/me/studio/versions/${encodeURIComponent(versionId)}/restore`,
        {
          method: 'POST',
          body: JSON.stringify({ publishImmediately }),
        }
      );
      if (!res.ok) return { ok: false as const, error: res.error };
      setOwnerBundle(res.data);
      return { ok: true as const, bundle: res.data };
    },
    []
  );

  const saveNamedLayout = useCallback(async (name: string) => {
    const res = await profileFetch<OwnerProfileBundle>('/api/profiles/me/studio/layouts', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
    if (!res.ok) return { ok: false, error: res.error };
    setOwnerBundle(res.data);
    return { ok: true };
  }, []);

  const saveCustomTheme = useCallback(async (theme: ProfileThemeTokens) => {
    const res = await profileFetch<OwnerProfileBundle>('/api/profiles/me/studio/themes', {
      method: 'POST',
      body: JSON.stringify({ theme }),
    });
    if (!res.ok) return { ok: false, error: res.error };
    setOwnerBundle(res.data);
    return { ok: true };
  }, []);

  const updateFeaturedBadges = useCallback(async (featuredIds: string[]) => {
    const res = await profileFetch<OwnerProfileBundle>('/api/profiles/me/badges/featured', {
      method: 'PATCH',
      body: JSON.stringify({ featuredIds }),
    });
    if (res.ok) setOwnerBundle(res.data);
  }, []);

  const updateProfileCollections = useCallback(async (collections: ProfileCollectionSummary[]) => {
    const res = await profileFetch<OwnerProfileBundle>('/api/profiles/me/collections', {
      method: 'PATCH',
      body: JSON.stringify({ collections }),
    });
    if (res.ok) setOwnerBundle(res.data);
  }, []);

  const updateIntegrations = useCallback(
    async (integrations: ExternalIntegrationLink[]) => {
      const res = await profileFetch<OwnerProfileBundle>('/api/profiles/me/integrations', {
        method: 'PATCH',
        body: JSON.stringify({ integrations }),
      });
      if (res.ok) commitOwnerBundle(res.data);
    },
    [commitOwnerBundle]
  );

  const updatePrivacyAndStats = useCallback(
    async (payload: {
      privacy?: Partial<ProfilePrivacySettings>;
      publicStatsConfig?: Partial<PublicStatsDisplayConfig>;
      publicationStats?: {
        publicationsCount: number;
        publicationViews: number;
        publicationDownloads: number;
        publicationLikes: number;
      };
    }) => {
      const res = await profileFetch<OwnerProfileBundle>('/api/profiles/me/privacy', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      if (!res.ok) return { ok: false, error: res.error };
      setOwnerBundle(res.data);
      return { ok: true };
    },
    []
  );

  const toggleActivityPublic = useCallback(async (activityId: string, isPublic: boolean) => {
    const res = await profileFetch<OwnerProfileBundle>(
      `/api/profiles/me/activity/${encodeURIComponent(activityId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ isPublic }),
      }
    );
    if (res.ok) setOwnerBundle(res.data);
  }, []);

  const moderateTestimonial = useCallback(async (id: string, status: TestimonialStatus) => {
    const res = await profileFetch<OwnerProfileBundle>(
      `/api/profiles/me/testimonials/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }
    );
    if (res.ok) setOwnerBundle(res.data);
  }, []);

  const deleteTestimonial = useCallback(async (id: string) => {
    const res = await profileFetch<OwnerProfileBundle>(
      `/api/profiles/me/testimonials/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
    if (res.ok) setOwnerBundle(res.data);
  }, []);

  const respondCollabInvite = useCallback(async (id: string, status: 'accepted' | 'declined') => {
    const res = await profileFetch<OwnerProfileBundle>(
      `/api/profiles/me/invites/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }
    );
    if (res.ok) setOwnerBundle(res.data);
  }, []);

  const unblockUser = useCallback(async (targetUserId: string) => {
    const res = await profileFetch<OwnerProfileBundle>(
      `/api/profiles/me/blocks/${encodeURIComponent(targetUserId)}`,
      { method: 'DELETE' }
    );
    if (res.ok) setOwnerBundle(res.data);
  }, []);

  const toggleFollow = useCallback(
    async (username: string) => {
      const clean = username.replace(/^@/, '').trim();
      let res = await profileFetch<AuthorizedPublicProfile>(
        `/api/profiles/by-username/${encodeURIComponent(clean)}/follow`,
        { method: 'POST' },
        realtime.resolvedWsUrl
      );
      if (!res.ok && res.status === 404) {
        const cachedPeer = directoryCacheRef.current.get(clean.toLowerCase());
        if (cachedPeer) {
          await ensurePeerProfile(cachedPeer);
          res = await profileFetch<AuthorizedPublicProfile>(
            `/api/profiles/by-username/${encodeURIComponent(clean)}/follow`,
            { method: 'POST' },
            realtime.resolvedWsUrl
          );
        }
      }
      if (!res.ok) return { ok: false as const, error: res.error };
      void refreshOwnerBundle();
      return { ok: true as const, profile: res.data };
    },
    [ensurePeerProfile, realtime.resolvedWsUrl, refreshOwnerBundle]
  );

  const sendFriendRequest = useCallback(async (username: string) => {
    const clean = username.replace(/^@/, '').trim();
    let res = await profileFetch<AuthorizedPublicProfile>(
      `/api/profiles/by-username/${encodeURIComponent(clean)}/friend-request`,
      { method: 'POST' },
      realtime.resolvedWsUrl
    );
    if (!res.ok && res.status === 404) {
      const cachedPeer = directoryCacheRef.current.get(clean.toLowerCase());
      if (cachedPeer) {
        await ensurePeerProfile(cachedPeer);
        res = await profileFetch<AuthorizedPublicProfile>(
          `/api/profiles/by-username/${encodeURIComponent(clean)}/friend-request`,
          { method: 'POST' },
          realtime.resolvedWsUrl
        );
      }
    }
    if (!res.ok) return { ok: false as const, error: res.error };
    void refreshOwnerBundle();
    return { ok: true as const, profile: res.data };
  }, [ensurePeerProfile, realtime.resolvedWsUrl, refreshOwnerBundle]);

  const acceptFriendRequest = useCallback(async (username: string) => {
    const clean = username.replace(/^@/, '').trim();
    const res = await profileFetch<AuthorizedPublicProfile>(
      `/api/profiles/by-username/${encodeURIComponent(clean)}/friend-accept`,
      { method: 'POST' },
      realtime.resolvedWsUrl
    );
    if (!res.ok) return { ok: false as const, error: res.error };
    void refreshOwnerBundle();
    return { ok: true as const, profile: res.data };
  }, [realtime.resolvedWsUrl, refreshOwnerBundle]);

  const declineFriendRequest = useCallback(async (username: string) => {
    const clean = username.replace(/^@/, '').trim();
    const res = await profileFetch<AuthorizedPublicProfile>(
      `/api/profiles/by-username/${encodeURIComponent(clean)}/friend-decline`,
      { method: 'POST' },
      realtime.resolvedWsUrl
    );
    if (!res.ok) return { ok: false as const, error: res.error };
    void refreshOwnerBundle();
    return { ok: true as const, profile: res.data };
  }, [realtime.resolvedWsUrl, refreshOwnerBundle]);

  const removeFriend = useCallback(async (username: string) => {
    const clean = username.replace(/^@/, '').trim();
    const res = await profileFetch<AuthorizedPublicProfile>(
      `/api/profiles/by-username/${encodeURIComponent(clean)}/friend`,
      { method: 'DELETE' },
      realtime.resolvedWsUrl
    );
    if (!res.ok) return { ok: false as const, error: res.error };
    void refreshOwnerBundle();
    return { ok: true as const, profile: res.data };
  }, [realtime.resolvedWsUrl, refreshOwnerBundle]);

  const endorseSkill = useCallback(async (username: string, skillId: string) => {
    const clean = username.replace(/^@/, '').trim();
    const res = await profileFetch<AuthorizedPublicProfile>(
      `/api/profiles/by-username/${encodeURIComponent(clean)}/endorse`,
      {
        method: 'POST',
        body: JSON.stringify({ skillId }),
      }
    );
    if (!res.ok) return { ok: false as const, error: res.error };
    return { ok: true as const, profile: res.data };
  }, []);

  const submitTestimonial = useCallback(
    async (username: string, relationship: string, text: string) => {
      const clean = username.replace(/^@/, '').trim();
      const res = await profileFetch<{
        moderationPending: boolean;
        profile: AuthorizedPublicProfile | null;
      }>(`/api/profiles/by-username/${encodeURIComponent(clean)}/testimonials`, {
        method: 'POST',
        body: JSON.stringify({ relationship, text }),
      });
      if (!res.ok) return { ok: false as const, error: res.error };
      return { ok: true as const, ...res.data };
    },
    []
  );

  const sendDirectMessage = useCallback(
    async (
      username: string,
      payload: { body: string; kind?: 'message' | 'collaboration-invite'; projectTitle?: string; roleProposed?: string }
    ) => {
      const clean = username.replace(/^@/, '').trim();
      let res = await profileFetch<{ ok: boolean }>(
        `/api/profiles/by-username/${encodeURIComponent(clean)}/messages`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
        realtime.resolvedWsUrl
      );
      if (!res.ok && res.status === 404) {
        const cachedPeer = directoryCacheRef.current.get(clean.toLowerCase());
        if (cachedPeer) {
          await ensurePeerProfile(cachedPeer);
          res = await profileFetch<{ ok: boolean }>(
            `/api/profiles/by-username/${encodeURIComponent(clean)}/messages`,
            {
              method: 'POST',
              body: JSON.stringify(payload),
            },
            realtime.resolvedWsUrl
          );
        }
      }
      if (!res.ok) return { ok: false, error: res.error };
      void refreshOwnerBundle();
      return { ok: true };
    },
    [ensurePeerProfile, realtime.resolvedWsUrl, refreshOwnerBundle]
  );

  const blockOrRestrictUser = useCallback(
    async (username: string, restrictedOnly: boolean) => {
      const clean = username.replace(/^@/, '').trim();
      const res = await profileFetch<OwnerProfileBundle>(
        `/api/profiles/by-username/${encodeURIComponent(clean)}/block`,
        {
          method: 'POST',
          body: JSON.stringify({ restrictedOnly }),
        }
      );
      if (!res.ok) return { ok: false, error: res.error };
      setOwnerBundle(res.data);
      return { ok: true };
    },
    []
  );

  const reportProfile = useCallback(async (username: string, reason: string, details: string) => {
    const clean = username.replace(/^@/, '').trim();
    const res = await profileFetch<{ ok: boolean }>(
      `/api/profiles/by-username/${encodeURIComponent(clean)}/report`,
      {
        method: 'POST',
        body: JSON.stringify({ reason, details }),
      }
    );
    if (!res.ok) return { ok: false, error: res.error };
    return { ok: true };
  }, []);

  return (
    <ProfileContext.Provider
      value={{
        ownerBundle,
        ownerLoading,
        refreshOwnerBundle,
        searchPeopleDirectory,
        ensurePeerProfile,
        fetchPublicProfile,
        recordProfileVisit,
        updateCoreProfile,
        uploadProfileImage,
        fetchWebsiteMetadata,
        fetchGitHubRepoMetadata,
        updateIdentity,
        createProject,
        updateProject,
        deleteProject,
        reorderProjects,
        saveStudioDraft,
        publishStudioLayout,
        restoreStudioVersion,
        saveNamedLayout,
        saveCustomTheme,
        updateFeaturedBadges,
        updateProfileCollections,
        updateIntegrations,
        updatePrivacyAndStats,
        toggleActivityPublic,
        moderateTestimonial,
        deleteTestimonial,
        respondCollabInvite,
        unblockUser,
        toggleFollow,
        sendFriendRequest,
        acceptFriendRequest,
        declineFriendRequest,
        removeFriend,
        endorseSkill,
        submitTestimonial,
        sendDirectMessage,
        blockOrRestrictUser,
        reportProfile,
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfiles(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfiles must be used inside ProfileProvider');
  return ctx;
}
