import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type {
  AuthorizedPublicProfile,
  CreatorSummaryCard,
  OwnerProfileBundle,
  PortfolioProject,
  ProfileCollectionSummary,
  ProfileLayoutSnapshot,
  ProfilePrivacySettings,
  ProfileThemeTokens,
  PublicProfileCore,
  PublicStatsDisplayConfig,
  ExternalIntegrationLink,
  ProfessionalIdentity,
  TestimonialStatus,
} from '../types/profile';
import { useAuth } from './AuthContext';

export interface CssPreviewResult {
  css: string;
  warnings: string[];
  blockedPatterns: number;
}

interface ProfileContextValue {
  ownerBundle: OwnerProfileBundle | null;
  ownerLoading: boolean;
  creators: CreatorSummaryCard[];
  creatorsLoading: boolean;
  refreshOwnerBundle: () => Promise<OwnerProfileBundle | null>;
  refreshCreators: (q?: string, availability?: string) => Promise<void>;
  fetchPublicProfile: (username: string) => Promise<
    | { ok: true; data: AuthorizedPublicProfile }
    | { ok: false; error: string; reason?: string; status: number }
  >;
  recordProfileVisit: (username: string) => Promise<void>;
  updateCoreProfile: (
    payload: Partial<PublicProfileCore>
  ) => Promise<{ ok: true; bundle: OwnerProfileBundle } | { ok: false; error: string }>;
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
  init?: RequestInit
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number; reason?: string }> {
  try {
    const res = await fetch(path, {
      credentials: 'include',
      ...init,
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        ...(init?.headers ?? {}),
      },
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string; reason?: string };
    if (!res.ok) {
      return {
        ok: false,
        error: data?.error || `Request failed (${res.status})`,
        reason: data?.reason,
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

export function ProfileProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const [ownerBundle, setOwnerBundle] = useState<OwnerProfileBundle | null>(null);
  const [ownerLoading, setOwnerLoading] = useState(false);
  const [creators, setCreators] = useState<CreatorSummaryCard[]>([]);
  const [creatorsLoading, setCreatorsLoading] = useState(false);

  const refreshCreators = useCallback(async (q = '', availability = 'all') => {
    setCreatorsLoading(true);
    const qs = new URLSearchParams();
    if (q.trim()) qs.set('q', q.trim());
    if (availability && availability !== 'all') qs.set('availability', availability);
    const res = await profileFetch<{ creators: CreatorSummaryCard[] }>(
      `/api/profiles/discover${qs.toString() ? `?${qs.toString()}` : ''}`,
      { method: 'GET' }
    );
    if (res.ok) {
      setCreators(res.data.creators);
    }
    setCreatorsLoading(false);
  }, []);

  const refreshOwnerBundle = useCallback(async (): Promise<OwnerProfileBundle | null> => {
    if (!auth.authenticated) {
      setOwnerBundle(null);
      return null;
    }
    setOwnerLoading(true);
    const res = await profileFetch<OwnerProfileBundle>('/api/profiles/me', { method: 'GET' });
    setOwnerLoading(false);
    if (res.ok) {
      setOwnerBundle(res.data);
      return res.data;
    }
    return null;
  }, [auth.authenticated]);

  useEffect(() => {
    void refreshCreators();
  }, [refreshCreators]);

  useEffect(() => {
    if (auth.authenticated) {
      void refreshOwnerBundle();
    } else {
      setOwnerBundle(null);
    }
  }, [auth.authenticated, refreshOwnerBundle]);

  const fetchPublicProfile = useCallback(async (username: string) => {
    const clean = username.replace(/^@/, '').trim();
    return profileFetch<AuthorizedPublicProfile>(
      `/api/profiles/by-username/${encodeURIComponent(clean)}`,
      { method: 'GET' }
    );
  }, []);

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
      if (!res.ok) return { ok: false as const, error: res.error };
      setOwnerBundle(res.data);
      void refreshCreators();
      return { ok: true as const, bundle: res.data };
    },
    [refreshCreators]
  );

  const updateIdentity = useCallback(async (payload: Partial<ProfessionalIdentity>) => {
    const res = await profileFetch<OwnerProfileBundle>('/api/profiles/me/identity', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { ok: false as const, error: res.error };
    setOwnerBundle(res.data);
    return { ok: true as const, bundle: res.data };
  }, []);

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
      void refreshCreators();
      return { ok: true as const, ...res.data };
    },
    [refreshCreators]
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

  const updateIntegrations = useCallback(async (integrations: ExternalIntegrationLink[]) => {
    const res = await profileFetch<OwnerProfileBundle>('/api/profiles/me/integrations', {
      method: 'PATCH',
      body: JSON.stringify({ integrations }),
    });
    if (res.ok) setOwnerBundle(res.data);
  }, []);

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
      const res = await profileFetch<AuthorizedPublicProfile>(
        `/api/profiles/by-username/${encodeURIComponent(clean)}/follow`,
        { method: 'POST' }
      );
      if (!res.ok) return { ok: false as const, error: res.error };
      void refreshOwnerBundle();
      void refreshCreators();
      return { ok: true as const, profile: res.data };
    },
    [refreshCreators, refreshOwnerBundle]
  );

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
      const res = await profileFetch<{ ok: boolean }>(
        `/api/profiles/by-username/${encodeURIComponent(clean)}/messages`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) return { ok: false, error: res.error };
      void refreshOwnerBundle();
      return { ok: true };
    },
    [refreshOwnerBundle]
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
      void refreshCreators();
      return { ok: true };
    },
    [refreshCreators]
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
        creators,
        creatorsLoading,
        refreshOwnerBundle,
        refreshCreators,
        fetchPublicProfile,
        recordProfileVisit,
        updateCoreProfile,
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
