import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Image as ImageIcon,
  Lock,
  Settings,
  User,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useProfiles } from '../../contexts/ProfileContext';
import { useRealtime } from '../../contexts/RealtimeContext';
import {
  createDefaultHeaderConfig,
  createDefaultNavigation,
  createDefaultSnapshot,
} from '../../data/profilePresets';
import {
  loadFirestoreOwnerProfile,
  type FirestoreUserProfileDoc,
} from '../../lib/firestoreProfiles';
import type { AuthUser } from '../../types/auth';
import type { ResourceItem } from '../../types/library';
import type {
  AuthorizedPublicProfile,
  CreatorSummaryCard,
  OwnerProfileBundle,
  PortfolioProject,
  ProfileTabKey,
  ProfileWidgetConfig,
  PublicProfileCore,
} from '../../types/profile';
import { sanitizeProfileCss } from '../../utils/profileSanitizer';
import { ProfileSkeleton } from '../SkeletonLoader';
import {
  InlineFieldModal,
  type EditableProfileField,
  type ProfileEditableValues,
} from './InlineFieldModal';
import { ProfileHeaderBanner } from './ProfileHeaderBanner';
import {
  ConnectionsListModal,
  MessageCreatorModal,
  ProjectDetailModal,
  ReportProfileModal,
  ShareAndQrModal,
  WriteTestimonialModal,
} from './ProfileModals';
import { hasWidgetContent, ProfileSectionRenderer } from './ProfileSectionRenderer';

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function compressFileToDataUrl(file: File, maxWidth: number, maxHeight: number): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.type === 'image/gif' && file.size <= 3.5 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read image file.'));
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const outType = file.type === 'image/png' ? 'image/png' : 'image/webp';
        let quality = 0.82;
        let dataUrl = canvas.toDataURL(outType, quality);
        if (outType === 'image/webp' && !dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        // Keep payload compact enough for Firestore + durable vault inline storage
        if (dataUrl.length > 260_000) {
          quality = 0.72;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Could not decode selected image.'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

function buildOwnerFallbackProfile(bundle: OwnerProfileBundle): AuthorizedPublicProfile {
  const layout = structuredClone(bundle.studio.published);
  layout.layoutVariant = 'sidebar';
  return {
    profile: structuredClone(bundle.core),
    identity: structuredClone(bundle.identity),
    publishedLayout: layout,
    sanitizedCustomCss: sanitizeProfileCss(layout.customCss, `#pendiv-profile-canvas-${bundle.core.username}`).css,
    projects: bundle.projects.filter((p) => !p.archived),
    integrations: bundle.integrations.filter((i) => i.visible),
    collections: bundle.collections,
    badges: bundle.badges,
    testimonials: bundle.testimonials,
    endorsementCounts: bundle.endorsementCounts,
    activity: bundle.activity,
    publicStats: {
      profileViews: bundle.analytics.totalProfileViews,
      uniqueVisitors: bundle.analytics.uniqueVisitors,
      followersCount: bundle.analytics.followersCount,
      followingCount: bundle.analytics.followingCount,
      projectsCount: bundle.projects.length,
      publicationsCount: 0,
      totalDownloads: bundle.analytics.publicationDownloads,
      totalLikes: bundle.analytics.publicationLikes,
      collectionSaves: bundle.analytics.collectionSaves,
    },
    social: {
      followersCount: bundle.analytics.followersCount,
      followingCount: bundle.analytics.followingCount,
      isFollowing: false,
      followsViewer: false,
      isMutual: false,
      canMessage: false,
      canEndorse: false,
      canRecommend: false,
      viewerBlocked: false,
      viewerRestricted: false,
      friendsCount: 0,
      friendStatus: 'none',
      canAddFriend: false,
    },
    seo: bundle.privacy.seo,
    customDomain: bundle.privacy.customDomain,
    viewerIsOwner: true,
  };
}

function buildAuthUserFallbackProfile(
  user: AuthUser,
  fsDoc?: FirestoreUserProfileDoc | null
): AuthorizedPublicProfile {
  const clean = (fsDoc?.username || user.username).replace(/^@/, '').trim().toLowerCase();
  const displayUsername = fsDoc?.displayUsername || user.username.replace(/^@/, '').trim() || clean;
  const nowIso = new Date().toISOString();
  const header = createDefaultHeaderConfig(fsDoc?.accentColor || '#BDBDBD');
  if (fsDoc?.bannerImageUrl) header.bannerImageUrl = fsDoc.bannerImageUrl;
  if (fsDoc?.bannerBackground) header.bannerBackground = fsDoc.bannerBackground;
  const layout = createDefaultSnapshot('Sidebar Layout', 'portfolio', 'sidebar');
  return {
    profile: {
      userId: user.id,
      username: clean,
      displayUsername,
      displayName: fsDoc?.displayName || user.fullName || displayUsername,
      displayNameFont: (fsDoc?.displayNameFont as PublicProfileCore['displayNameFont']) || 'space-grotesk',
      mobileAvatarPosition: fsDoc?.mobileAvatarPosition || 'left',
      avatarUrl: fsDoc?.avatarUrl || user.avatarUrl || null,
      verified: false,
      goldBadge: false,
      professionalTitle: fsDoc?.professionalTitle || '',
      bio: fsDoc?.bio || '',
      location: fsDoc?.location || '',
      website: fsDoc?.website || '',
      organizationAffiliation: fsDoc?.organizationAffiliation || '',
      joinDate: fsDoc?.createdAt || user.createdAt || nowIso,
      birthday: fsDoc?.birthday || '',
      birthdayLocked: Boolean(fsDoc?.birthdayLocked || fsDoc?.birthday),
      status: fsDoc?.status || 'unset',
      statusMessage: fsDoc?.statusMessage || '',
      header,
      navigation: createDefaultNavigation(),
      revision: fsDoc?.revision ?? 0,
      updatedAt: fsDoc?.updatedAt || nowIso,
    },
    identity: {
      title: fsDoc?.professionalTitle || '',
      specializations: Array.isArray(fsDoc?.specializations) ? fsDoc.specializations : [],
      skills: Array.isArray(fsDoc?.skills) ? fsDoc.skills : [],
      programmingLanguages: Array.isArray(fsDoc?.programmingLanguages) ? fsDoc.programmingLanguages : [],
      frameworksAndTech: Array.isArray(fsDoc?.frameworksAndTech) ? fsDoc.frameworksAndTech : [],
      experienceLevel: '',
      interests: [],
      education: [],
      employmentHistory: [],
      organizations: [],
      spokenLanguages: [],
      availability: fsDoc?.availability || {
        mode: 'open',
        headline: '',
        responseTime: '',
        engagementTypes: [],
        hourlyOrProjectNote: '',
      },
    },
    publishedLayout: layout,
    sanitizedCustomCss: '',
    projects: [],
    integrations: Array.isArray(fsDoc?.integrations) ? fsDoc.integrations : [],
    collections: [],
    badges: [],
    testimonials: [],
    endorsementCounts: {},
    activity: [],
    publicStats: {
      profileViews: 0,
      uniqueVisitors: 0,
      followersCount: 0,
      followingCount: 0,
      projectsCount: 0,
      publicationsCount: 0,
      totalDownloads: 0,
      totalLikes: 0,
      collectionSaves: 0,
    },
    social: {
      followersCount: 0,
      followingCount: 0,
      isFollowing: false,
      followsViewer: false,
      isMutual: false,
      canMessage: false,
      canEndorse: false,
      canRecommend: false,
      viewerBlocked: false,
      viewerRestricted: false,
      friendsCount: 0,
      friendStatus: 'none',
      canAddFriend: false,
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
    viewerIsOwner: true,
  };
}

interface PublicProfileViewProps {
  username: string | null;
  allResources: ResourceItem[];
  openEditorSignal?: number;
  onOpenOverview: () => void;
  onOpenSettings?: () => void;
  onSelectUsername: (username: string) => void;
  onOpenResource: (res: ResourceItem) => void;
  onOpenGoldBadge?: () => void;
  onOpenBirthdayDocs?: () => void;
  onOpenDirectChat?: (username: string) => void;
  onNotify: (msg: string) => void;
}

const REMOVED_PROFILE_TABS = new Set<ProfileTabKey>([
  'portfolio',
  'publications',
  'activity',
  'collections',
  'achievements',
]);

const REMOVED_PROFILE_WIDGETS = new Set<string>([
  'statistics',
  'featured-projects',
  'publications',
  'activity',
  'repository-showcase',
  'collections',
  'badges',
]);

export function PublicProfileView({
  username,
  allResources,
  openEditorSignal = 0,
  onOpenOverview,
  onOpenSettings,
  onSelectUsername,
  onOpenResource,
  onOpenGoldBadge,
  onOpenBirthdayDocs,
  onOpenDirectChat,
  onNotify,
}: PublicProfileViewProps) {
  const auth = useAuth();
  const profiles = useProfiles();
  const realtime = useRealtime();
  const fetchSeqRef = useRef(0);
  const viewerAuthKey = auth.authenticated && auth.user ? auth.user.id : 'guest';

  const [data, setData] = useState<AuthorizedPublicProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(username) || auth.loading);
  const [errorState, setErrorState] = useState<{ message: string; reason?: string } | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTabKey>('overview');

  // Direct inline field modal (owner only)
  const [editingField, setEditingField] = useState<EditableProfileField | null>(null);
  const [selectedProject, setSelectedProject] = useState<PortfolioProject | null>(null);

  // Modals
  const [shareOpen, setShareOpen] = useState(false);
  const [messageModal, setMessageModal] = useState<{
    open: boolean;
    mode: 'message' | 'collaboration-invite';
  }>({ open: false, mode: 'message' });
  const [testimonialOpen, setTestimonialOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [connectionsModal, setConnectionsModal] = useState<{
    open: boolean;
    title: string;
    users: CreatorSummaryCard[];
  }>({ open: false, title: '', users: [] });

  const loadProfile = useCallback(
    async (targetUsername: string, recordVisit = false) => {
      const res = await profiles.fetchPublicProfile(targetUsername);
      if (!res.ok) {
        setData(null);
        setErrorState({ message: res.error, reason: res.reason });
        return null;
      }
      setData(res.data);
      setErrorState(null);
      if (recordVisit) {
        void profiles.recordProfileVisit(targetUsername);
      }
      return res.data;
    },
    [profiles.fetchPublicProfile, profiles.recordProfileVisit]
  );

  // Triggered by Threads-style pull-to-refresh on the Profile tab
  useEffect(() => {
    const onRefresh = () => {
      if (!username) return;
      const clean = username.replace(/^@/, '').trim().toLowerCase();
      if (clean) {
        void loadProfile(clean, false);
      }
    };
    window.addEventListener('tressle:refresh-profile', onRefresh);
    return () => window.removeEventListener('tressle:refresh-profile', onRefresh);
  }, [username, loadProfile]);

  const authUserRef = useRef(auth.user);
  authUserRef.current = auth.user;
  const authAuthenticatedRef = useRef(auth.authenticated);
  authAuthenticatedRef.current = auth.authenticated;
  const ownerBundleRef = useRef(profiles.ownerBundle);
  ownerBundleRef.current = profiles.ownerBundle;
  const refreshOwnerBundleRef = useRef(profiles.refreshOwnerBundle);
  refreshOwnerBundleRef.current = profiles.refreshOwnerBundle;

  useEffect(() => {
    const seq = ++fetchSeqRef.current;
    // Synchronously clear any previous account/profile state before resolving next view
    setData(null);
    setErrorState(null);
    setEditingField(null);
    setSelectedProject(null);
    setShareOpen(false);

    if (auth.loading) {
      setLoading(true);
      return;
    }

    if (!username) {
      setLoading(false);
      return;
    }

    const cleanRequested = username.replace(/^@/, '').trim().toLowerCase();

    const recoverOwnProfile = async (): Promise<AuthorizedPublicProfile | null> => {
      const currentUser = authUserRef.current;
      const currentBundle = ownerBundleRef.current;
      if (!authAuthenticatedRef.current || !currentUser) return null;
      const matchesHandle =
        currentUser.username.replace(/^@/, '').trim().toLowerCase() === cleanRequested ||
        currentBundle?.core.username.replace(/^@/, '').trim().toLowerCase() === cleanRequested ||
        currentBundle?.core.displayUsername?.replace(/^@/, '').trim().toLowerCase() === cleanRequested;
      if (!matchesHandle) return null;
      if (currentBundle) return buildOwnerFallbackProfile(currentBundle);
      const refreshed = await refreshOwnerBundleRef.current().catch(() => null);
      if (refreshed) return buildOwnerFallbackProfile(refreshed);
      const fsDoc = await loadFirestoreOwnerProfile().catch(() => null);
      return buildAuthUserFallbackProfile(currentUser, fsDoc);
    };

    setLoading(true);
    profiles
      .fetchPublicProfile(username)
      .then(async (res) => {
        if (seq !== fetchSeqRef.current) return;
        if (!res.ok) {
          const recovered = await recoverOwnProfile();
          if (seq !== fetchSeqRef.current) return;
          if (recovered) {
            setData(recovered);
            setErrorState(null);
            setLoading(false);
            return;
          }
          setData(null);
          setErrorState({ message: res.error, reason: res.reason });
        } else {
          setData(res.data);
          const visibleNav = [...res.data.publishedLayout.navigation]
            .filter((n) => n.visible && !REMOVED_PROFILE_TABS.has(n.key))
            .sort((a, b) => a.order - b.order);
          if (visibleNav.length > 0 && !visibleNav.some((n) => n.key === activeTab)) {
            setActiveTab(visibleNav[0].key);
          }
          void profiles.recordProfileVisit(username);
        }
        setLoading(false);
      })
      .catch(async () => {
        if (seq !== fetchSeqRef.current) return;
        const recovered = await recoverOwnProfile();
        if (seq !== fetchSeqRef.current) return;
        if (recovered) {
          setData(recovered);
          setErrorState(null);
        } else {
          setErrorState({ message: 'Unable to load profile.' });
        }
        setLoading(false);
      });
  }, [username, viewerAuthKey, auth.loading, profiles.fetchPublicProfile, profiles.recordProfileVisit]);

  // Real-time WebSocket subscription for live profile updates on this profile room
  useEffect(() => {
    const clean = (data?.profile.username || username || '').replace(/^@/, '').trim().toLowerCase();
    if (!clean) return;
    const room = `profile:${clean}`;
    realtime.joinRoom(room);
    const unsub = realtime.onProfileUpdated((ev) => {
      if (ev.username.toLowerCase() !== clean) return;
      setData((prev) => {
        if (!prev) return prev;
        if ((prev.profile.revision ?? 0) > ev.revision) return prev;
        return {
          ...prev,
          profile: prev.viewerIsOwner
            ? ev.core
            : {
                ...prev.profile,
                displayName: ev.core.displayName,
                displayNameFont: ev.core.displayNameFont,
                mobileAvatarPosition: ev.core.mobileAvatarPosition,
                avatarUrl: ev.core.header.visibility.avatar ? ev.core.avatarUrl : null,
                professionalTitle: ev.core.header.visibility.title ? ev.core.professionalTitle : '',
                bio: ev.core.header.visibility.bio ? ev.core.bio : '',
                location: ev.core.header.visibility.location ? ev.core.location : '',
                website: ev.core.header.visibility.website ? ev.core.website : '',
                organizationAffiliation: ev.core.header.visibility.organization
                  ? ev.core.organizationAffiliation
                  : '',
                birthday: ev.core.header.visibility.birthday === false ? '' : ev.core.birthday || '',
                birthdayLocked: Boolean(ev.core.birthdayLocked || ev.core.birthday),
                status: ev.core.header.visibility.status ? ev.core.status : 'unset',
                statusMessage: ev.core.header.visibility.status ? ev.core.statusMessage : '',
                revision: ev.revision,
                updatedAt: ev.updatedAt,
                header: {
                  ...ev.core.header,
                  bannerImageUrl: ev.core.header.visibility.banner ? ev.core.header.bannerImageUrl : null,
                },
              },
          identity: ev.identity,
          integrations: prev.viewerIsOwner
            ? ev.integrations
            : ev.core.header.visibility.socialLinks
            ? ev.integrations.filter((i) => i.visible)
            : [],
        };
      });
    });
    const unsubNudge = realtime.onProfileNudge((ev) => {
      if (ev.username.toLowerCase() !== clean) return;
      void loadProfile(clean, false);
    });
    const refetchOnVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadProfile(clean, false);
      }
    };
    window.addEventListener('focus', refetchOnVisible);
    document.addEventListener('visibilitychange', refetchOnVisible);
    return () => {
      unsub();
      unsubNudge();
      window.removeEventListener('focus', refetchOnVisible);
      document.removeEventListener('visibilitychange', refetchOnVisible);
      realtime.leaveRoom(room);
    };
  }, [data?.profile.username, username, realtime, loadProfile]);

  // Recover owner view if ownerBundle arrives after a transient fetch error or hydrates newer edits
  useEffect(() => {
    if (!auth.authenticated || !auth.user || !username || !profiles.ownerBundle) return;
    if (profiles.ownerBundle.core.username.toLowerCase() !== username.toLowerCase() &&
        auth.user.username.toLowerCase() !== username.toLowerCase()) {
      return;
    }
    const bundleRev = profiles.ownerBundle.core.revision ?? 0;
    const dataRev = data?.profile.revision ?? 0;
    if (
      (!data && !loading) ||
      (data?.viewerIsOwner && (bundleRev > dataRev || profiles.ownerBundle.core.updatedAt > data.profile.updatedAt))
    ) {
      setData(buildOwnerFallbackProfile(profiles.ownerBundle));
      setErrorState(null);
    }
  }, [data, loading, auth.authenticated, auth.user, username, profiles.ownerBundle]);

  // Keep unused prop referenced cleanly without opening any drawer
  useEffect(() => {
    void openEditorSignal;
  }, [openEditorSignal]);

  // Dynamic SEO title & robots meta tag based on owner SEO configuration
  useEffect(() => {
    if (!data) return;
    const prevTitle = document.title;
    const labelName = data.profile.displayName || `@${data.profile.displayUsername}`;
    const customTitle =
      data.seo.customTitle ||
      `${labelName} (@${data.profile.displayUsername}) — Tressle`;
    document.title = customTitle;

    let robotsMeta = document.querySelector('meta[name="robots"]');
    let created = false;
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.setAttribute('name', 'robots');
      document.head.appendChild(robotsMeta);
      created = true;
    }
    const prevRobots = robotsMeta.getAttribute('content') || 'index,follow';
    robotsMeta.setAttribute(
      'content',
      data.seo.allowSearchIndexing ? 'index,follow' : 'noindex,nofollow'
    );

    return () => {
      document.title = prevTitle;
      if (created) robotsMeta?.remove();
      else robotsMeta?.setAttribute('content', prevRobots);
    };
  }, [data]);

  const ownerPublications = useMemo(() => {
    if (!data) return [];
    const nameLower = data.profile.displayName.trim().toLowerCase();
    const handleLower = data.profile.username.toLowerCase();
    return allResources.filter(
      (r) =>
        (nameLower.length > 0 && r.creator.name.toLowerCase() === nameLower) ||
        r.creator.handle.replace(/^@/, '').toLowerCase() === handleLower
    );
  }, [allResources, data]);

  const handleSavedOwnerData = async () => {
    const freshBundle = await profiles.refreshOwnerBundle();
    const targetUsername = freshBundle?.core.username || data?.profile.username || username;
    if (!targetUsername) return;
    if (username && targetUsername.toLowerCase() !== username.toLowerCase()) {
      onSelectUsername(targetUsername);
    } else {
      await loadProfile(targetUsername, false);
    }
  };

  const handleUploadAvatarFile = async (file: File) => {
    if (!data?.viewerIsOwner) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      onNotify('Please select a PNG, JPG, WebP, or GIF image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      onNotify('Image must be smaller than 8 MB.');
      return;
    }
    try {
      const dataUrl = await compressFileToDataUrl(file, 360, 360);
      const uploaded = await profiles.uploadProfileImage(dataUrl);
      if (!uploaded.ok) {
        onNotify(uploaded.error);
        return;
      }
      const res = await profiles.updateCoreProfile({ avatarUrl: uploaded.url });
      if (!res.ok) {
        onNotify(res.error);
        return;
      }
      await handleSavedOwnerData();
      onNotify('Profile picture updated');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleUploadBannerFile = async (file: File) => {
    if (!data?.viewerIsOwner) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      onNotify('Please select a PNG, JPG, WebP, or GIF image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      onNotify('Image must be smaller than 8 MB.');
      return;
    }
    try {
      const dataUrl = await compressFileToDataUrl(file, 880, 1180);
      const uploaded = await profiles.uploadProfileImage(dataUrl);
      if (!uploaded.ok) {
        onNotify(uploaded.error);
        return;
      }
      const res = await profiles.updateCoreProfile({
        header: {
          ...data.profile.header,
          bannerImageUrl: uploaded.url,
          bannerBackground: '#000000',
        },
      });
      if (!res.ok) {
        onNotify(res.error);
        return;
      }
      await handleSavedOwnerData();
      onNotify('Card image updated');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleSaveInlineField = async (
    field: EditableProfileField,
    values: ProfileEditableValues
  ): Promise<boolean> => {
    if (!data?.viewerIsOwner) return false;
    try {
      if (field === 'displayName') {
        const res = await profiles.updateCoreProfile({
          displayName: values.displayName,
          displayNameFont: values.displayNameFont,
        });
        if (!res.ok) {
          onNotify(res.error);
          return false;
        }
      } else if (field === 'username') {
        const res = await profiles.updateCoreProfile({ username: values.username });
        if (!res.ok) {
          onNotify(res.error);
          return false;
        }
      } else if (field === 'title') {
        const coreRes = await profiles.updateCoreProfile({ professionalTitle: values.title });
        if (!coreRes.ok) {
          onNotify(coreRes.error);
          return false;
        }
        await profiles.updateIdentity({ title: values.title });
      } else if (field === 'bio') {
        const res = await profiles.updateCoreProfile({ bio: values.bio });
        if (!res.ok) {
          onNotify(res.error);
          return false;
        }
      } else if (field === 'organization') {
        const res = await profiles.updateCoreProfile({
          organizationAffiliation: values.organization,
        });
        if (!res.ok) {
          onNotify(res.error);
          return false;
        }
      } else if (field === 'location') {
        const res = await profiles.updateCoreProfile({ location: values.location });
        if (!res.ok) {
          onNotify(res.error);
          return false;
        }
      } else if (field === 'website') {
        const res = await profiles.updateCoreProfile({ website: values.website });
        if (!res.ok) {
          onNotify(res.error);
          return false;
        }
      } else if (field === 'birthday') {
        const res = await profiles.updateCoreProfile({ birthday: values.birthday });
        if (!res.ok) {
          onNotify(res.error);
          return false;
        }
      } else if (field === 'status') {
        const res = await profiles.updateCoreProfile({ status: values.status });
        if (!res.ok) {
          onNotify(res.error);
          return false;
        }
      } else if (field === 'availability') {
        const engagementTypes = values.engagementTypes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const res = await profiles.updateIdentity({
          availability: {
            ...data.identity.availability,
            mode: values.availabilityMode,
            responseTime: values.responseTime,
            engagementTypes,
          },
        });
        if (!res.ok) {
          onNotify(res.error);
          return false;
        }
      } else if (field === 'specializations') {
        const res = await profiles.updateIdentity({ specializations: values.specializations });
        if (!res.ok) {
          onNotify(res.error);
          return false;
        }
      } else if (field === 'stack') {
        const res = await profiles.updateIdentity({
          programmingLanguages: values.programmingLanguages,
          frameworksAndTech: values.frameworksAndTech,
        });
        if (!res.ok) {
          onNotify(res.error);
          return false;
        }
      } else if (field === 'links') {
        await profiles.updateIntegrations(values.links);
      }

      await handleSavedOwnerData();
      onNotify('Saved');
      return true;
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save changes.');
      return false;
    }
  };

  if (auth.loading || loading || (auth.authenticated && !username)) {
    return <ProfileSkeleton />;
  }

  if (!username && !auth.authenticated) {
    const guestNavLabels = [
      'Overview',
      'About',
    ];
    return (
      <div className="min-h-full w-full bg-[#000000] text-[#FFFFFF]">
        <div className="mx-auto max-w-[1160px] px-5 py-8 md:px-10 md:py-10">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[310px_minmax(0,1fr)] lg:items-start lg:gap-10">
            {/* Neutral Empty Left Sidebar Card (Pure Black, Zero Personal Data) */}
            <aside
              aria-label="Profile card placeholder"
              className="overflow-hidden rounded-xl border border-[#242424] bg-[#000000] p-6"
            >
              <div className="flex items-center gap-4">
                <div className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-full border-2 border-[#242424] bg-[#151515]">
                  <User className="h-7 w-7 text-white/40" aria-hidden="true" />
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <div className="h-4 w-32 rounded bg-white/[0.06]" />
                <div className="h-3 w-20 rounded bg-white/[0.04]" />
              </div>
              <div className="mt-6 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => auth.openAuth('signin')}
                  className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-[#FFFFFF] px-4 text-[13px] font-semibold text-[#000000] transition-colors hover:bg-[#BDBDBD]"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => auth.openAuth('signup')}
                  className="inline-flex h-9 w-full items-center justify-center rounded-lg border border-[#242424] bg-[#000000] px-4 text-[13px] font-medium text-white transition-colors hover:border-[#383838]"
                >
                  Create Account
                </button>
              </div>
            </aside>

            {/* Right Main Content Area */}
            <div className="min-w-0 space-y-6">

              <nav
                aria-label="Profile sections"
                className="flex items-center gap-6 overflow-x-auto border-b border-[#242424]"
              >
                {guestNavLabels.map((label, idx) => (
                  <span
                    key={label}
                    className={`relative h-10 shrink-0 whitespace-nowrap pt-2 text-[13.5px] font-medium ${
                      idx === 0 ? 'text-white' : 'text-[#BDBDBD]'
                    }`}
                  >
                    {label}
                    {idx === 0 && (
                      <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#BDBDBD]" />
                    )}
                  </span>
                ))}
              </nav>

              <div className="flex flex-col items-center justify-center rounded-xl border border-[#242424] bg-[#000000] px-6 py-16 text-center">
                <User className="mb-4 h-7 w-7 text-white/45" aria-hidden="true" />
                <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-white">
                  Welcome to Tressle
                </h1>
                <p className="mt-2 max-w-[44ch] text-[13.5px] leading-[1.6] text-[#BDBDBD]">
                  Create an account to build your profile, showcase your work, and connect with the community.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => auth.openAuth('signin')}
                    className="inline-flex h-9 items-center justify-center rounded-lg bg-[#FFFFFF] px-4 text-[13px] font-semibold text-[#000000] transition-colors hover:bg-[#BDBDBD]"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => auth.openAuth('signup')}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-[#242424] bg-[#000000] px-4 text-[13px] font-medium text-white transition-colors hover:border-[#383838]"
                  >
                    Create Account
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (errorState || !data) {
    return (
      <div className="mx-auto max-w-[680px] px-5 py-20 text-center md:px-8">
        <Lock className="mx-auto mb-4 h-6 w-6 text-white/55" />
        <h2 className="text-[22px] font-semibold tracking-tight text-white">
          {errorState?.reason === 'private'
            ? 'Private Profile'
            : errorState?.reason === 'blocked'
            ? 'Profile Unavailable'
            : 'Profile Not Found'}
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-white/60">
          {errorState?.message || `We couldn’t find @${username} on Tressle.`}
        </p>
        <button
          type="button"
          onClick={onOpenOverview}
          className="mt-6 inline-flex h-9 items-center gap-2 rounded-lg border border-[#242424] bg-[#000000] px-4 text-[13px] font-medium text-white hover:border-[#383838]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </button>
      </div>
    );
  }

  const activeLayout = data.publishedLayout;
  const theme = activeLayout.themeTokens;
  const canvasId = `pendiv-profile-canvas-${data.profile.username}`;
  const cssPreview = { css: data.sanitizedCustomCss, warnings: [], blockedPatterns: 0 };

  const editableValues: ProfileEditableValues = {
    displayName: data.profile.displayName,
    displayNameFont: data.profile.displayNameFont ?? 'space-grotesk',
    username: data.profile.displayUsername,
    title: data.profile.professionalTitle,
    bio: data.profile.bio,
    organization: data.profile.organizationAffiliation,
    location: data.profile.location,
    website: data.profile.website,
    birthday: data.profile.birthday ?? '',
    status: data.profile.status,
    availabilityMode: data.identity.availability.mode,
    responseTime: data.identity.availability.responseTime,
    engagementTypes: data.identity.availability.engagementTypes.join(', '),
    specializations: data.identity.specializations,
    programmingLanguages: data.identity.programmingLanguages,
    frameworksAndTech: data.identity.frameworksAndTech,
    links: data.integrations,
  };

  const visibleNav = [...activeLayout.navigation]
    .filter((n) => n.visible && !REMOVED_PROFILE_TABS.has(n.key))
    .sort((a, b) => a.order - b.order);

  const requireSignedIn = (actionLabel: string): boolean => {
    if (auth.authenticated) return true;
    onNotify(`Sign in to ${actionLabel}`);
    auth.openAuth('signin');
    return false;
  };

  const handleToggleFollow = async () => {
    if (!requireSignedIn('follow creators')) return;
    const res = await profiles.toggleFollow(data.profile.username);
    if (!res.ok) {
      onNotify(res.error);
      return;
    }
    setData(res.profile);
    onNotify(
      res.profile.social.isFollowing
        ? `Following @${data.profile.displayUsername}`
        : `Unfollowed @${data.profile.displayUsername}`
    );
  };

  const handleFriendAction = async (action: 'request' | 'accept' | 'decline' | 'remove') => {
    if (!requireSignedIn('manage friends')) return;
    const targetUsername = data.profile.username;
    const display = data.profile.displayUsername;
    const res =
      action === 'request'
        ? await profiles.sendFriendRequest(targetUsername)
        : action === 'accept'
        ? await profiles.acceptFriendRequest(targetUsername)
        : action === 'decline'
        ? await profiles.declineFriendRequest(targetUsername)
        : await profiles.removeFriend(targetUsername);
    if (!res.ok) {
      onNotify(res.error);
      return;
    }
    if (res.profile) {
      setData(res.profile);
    }
    const status = res.profile?.social.friendStatus;
    if (action === 'request') {
      onNotify(status === 'friends' ? `You are now friends with @${display}` : `Friend request sent to @${display}`);
    } else if (action === 'accept') {
      onNotify(`Accepted friend request from @${display}`);
    } else if (action === 'decline') {
      onNotify(`Declined friend request from @${display}`);
    } else {
      onNotify(
        data.social.friendStatus === 'outgoing-pending'
          ? `Canceled friend request to @${display}`
          : `Removed @${display} from friends`
      );
    }
  };

  const handleEndorseSkill = async (skillId: string) => {
    if (!requireSignedIn('endorse skills')) return;
    const res = await profiles.endorseSkill(data.profile.username, skillId);
    if (!res.ok) {
      onNotify(res.error);
      return;
    }
    setData(res.profile);
    onNotify('Updated skill endorsement');
  };

  const handleOpenConnections = async (tab: 'followers' | 'following') => {
    const res = await fetch(
      `/api/profiles/by-username/${encodeURIComponent(data.profile.username)}/connections`,
      { credentials: 'include' }
    );
    if (!res.ok) return;
    const json = (await res.json()) as {
      followersVisible: boolean;
      followingVisible: boolean;
      followers: CreatorSummaryCard[];
      following: CreatorSummaryCard[];
    };
    setConnectionsModal({
      open: true,
      title:
        tab === 'followers'
          ? `Followers of @${data.profile.displayUsername}`
          : `Following by @${data.profile.displayUsername}`,
      users: tab === 'followers' ? json.followers : json.following,
    });
  };

  const aboutSyntheticWidgets: ProfileWidgetConfig[] = [
    {
      id: 'about-tab-info',
      type: 'about',
      title: 'Professional Identity',
      visible: true,
      enabled: true,
      columnSpan: 2,
      order: 0,
      style: {},
      settings: {},
    },
    {
      id: 'about-tab-availability',
      type: 'availability',
      title: 'Availability',
      visible: true,
      enabled: true,
      columnSpan: 1,
      order: 1,
      style: {},
      settings: {},
    },
    {
      id: 'about-tab-skills',
      type: 'skills',
      title: 'Skills & Endorsements',
      visible: true,
      enabled: true,
      columnSpan: 2,
      order: 2,
      style: {},
      settings: { showEndorseButton: true },
    },
    {
      id: 'about-tab-stack',
      type: 'tech-stack',
      title: 'Technology Stack',
      visible: true,
      enabled: true,
      columnSpan: 1,
      order: 3,
      style: {},
      settings: {},
    },
    {
      id: 'about-tab-exp',
      type: 'experience',
      title: 'Experience',
      visible: true,
      enabled: true,
      columnSpan: 2,
      order: 4,
      style: {},
      settings: { maxItems: 10 },
    },
    {
      id: 'about-tab-edu',
      type: 'education',
      title: 'Education',
      visible: true,
      enabled: true,
      columnSpan: 1,
      order: 5,
      style: {},
      settings: { maxItems: 10 },
    },
  ];

  const canvasContainerMaxWidth = 'max-w-[1160px]';

  const renderSectionBlock = (
    section: (typeof activeLayout.sections)[number],
    secIndex: number,
    forceSingleColumn = false,
    maxCols: 1 | 2 | 3 = 3
  ) => {
    const effectiveCols = forceSingleColumn ? 1 : Math.min(section.columns, maxCols);
    return (
      <section
        key={section.id}
        className={`${secIndex > 0 ? 'border-t pt-9' : ''} ${
          section.paddingY === 'spacious'
            ? 'py-4'
            : section.paddingY === 'compact'
            ? 'py-1'
            : 'py-2'
        }`}
        style={{
          borderColor: theme.borderColor,
        }}
      >
        <div
          className={`grid ${
            effectiveCols === 1
              ? 'grid-cols-1'
              : effectiveCols === 2
              ? 'grid-cols-1 lg:grid-cols-2'
              : 'grid-cols-1 lg:grid-cols-3'
          }`}
          style={{ gap: `${Math.max(24, theme.sectionGapPx)}px` }}
        >
          {[...section.widgets]
            .filter((w) => !REMOVED_PROFILE_WIDGETS.has(w.type))
            .sort((a, b) => a.order - b.order)
            .map((widget) => (
              <ProfileSectionRenderer
                key={widget.id}
                widget={widget}
                profileData={data}
                theme={theme}
                publications={ownerPublications}
                onOpenProject={(proj) => setSelectedProject(proj)}
                onOpenPublication={onOpenResource}
                onEndorseSkill={handleEndorseSkill}
                onOpenMessageModal={(mode) => {
                  if (!requireSignedIn('send messages')) return;
                  if (mode === 'message' && onOpenDirectChat) {
                    onOpenDirectChat(data.profile.username);
                    return;
                  }
                  setMessageModal({ open: true, mode });
                }}
                onOpenTestimonialModal={() => {
                  if (!requireSignedIn('write recommendations')) return;
                  setTestimonialOpen(true);
                }}
              />
            ))}
        </div>
      </section>
    );
  };

  const renderProfileSidebar = () => (
    <ProfileHeaderBanner
      profileData={data}
      headerOverride={activeLayout.header}
      theme={theme}
      onEditField={data.viewerIsOwner ? (field) => setEditingField(field) : undefined}
      onUploadAvatarFile={data.viewerIsOwner ? handleUploadAvatarFile : undefined}
      onUploadBannerFile={data.viewerIsOwner ? handleUploadBannerFile : undefined}
      onToggleFollow={handleToggleFollow}
      onFriendAction={(action) => void handleFriendAction(action)}
      onOpenMessage={() => {
        if (!requireSignedIn('message creators')) return;
        if (onOpenDirectChat) {
          onOpenDirectChat(data.profile.username);
          return;
        }
        setMessageModal({ open: true, mode: 'message' });
      }}
      onOpenShareModal={() => setShareOpen(true)}
      onOpenConnections={handleOpenConnections}
      onBlockUser={async (restrictedOnly) => {
        if (!requireSignedIn('manage restrictions')) return;
        const res = await profiles.blockOrRestrictUser(data.profile.username, restrictedOnly);
        if (res.ok) {
          onNotify(
            restrictedOnly
              ? `Restricted @${data.profile.displayUsername}`
              : `Blocked @${data.profile.displayUsername}`
          );
          if (!restrictedOnly) onOpenOverview();
        } else {
          onNotify(res.error || 'Action failed');
        }
      }}
      onReportUser={() => {
        if (!requireSignedIn('submit a report')) return;
        setReportOpen(true);
      }}
      onCopyUrl={async () => {
        try {
          await navigator.clipboard.writeText(
            `${window.location.origin}/@${data.profile.username}`
          );
          onNotify(`Copied /@${data.profile.username}`);
        } catch {
          onNotify('Clipboard unavailable');
        }
      }}
      onOpenGoldBadge={onOpenGoldBadge}
      onOpenBirthdayDocs={onOpenBirthdayDocs}
    />
  );

  const renderUnderlineNav = () => (
    <nav
      aria-label="Profile sections"
      className="flex items-center gap-6 overflow-x-auto border-b"
      style={{ borderColor: theme.borderColor }}
    >
      {visibleNav.map((nav) => {
        const active = activeTab === nav.key;
        return (
          <button
            key={nav.key}
            type="button"
            onClick={() => setActiveTab(nav.key)}
            className="relative h-11 shrink-0 whitespace-nowrap text-[13.5px] font-medium transition-colors"
            style={{
              color: active ? theme.textPrimary : theme.textMuted,
            }}
          >
            {nav.label}
            {active && (
              <span
                className="absolute bottom-0 left-0 right-0 h-[2px]"
                style={{ backgroundColor: theme.accentColor }}
              />
            )}
          </button>
        );
      })}
    </nav>
  );

  const renderEmptyOverview = () => (
    <div
      className="flex flex-col items-center justify-center rounded-lg border px-6 py-14 text-center"
      style={{
        backgroundColor: theme.surfaceBg,
        borderColor: theme.borderColor,
      }}
    >
      <ImageIcon className="mb-4 h-6 w-6 opacity-50" aria-hidden="true" />
      <p className="text-[16px] font-semibold tracking-[-0.015em]" style={{ color: theme.textPrimary }}>
        {data.viewerIsOwner ? 'Your profile is empty' : 'Nothing shared on this profile yet.'}
      </p>
      {data.viewerIsOwner && (
        <p className="mx-auto mt-1.5 max-w-[44ch] text-[13.5px]" style={{ color: theme.textMuted }}>
          Tap any detail on your profile card to update it directly.
        </p>
      )}
    </div>
  );

  return (
    <div className="flex min-h-full w-full flex-col bg-transparent">
      {/* Main Profile Canvas (Direct Live View — Zero Editor Chrome / No Preview Badge) */}
      <div className="min-w-0 flex-1">
        <div
          id={canvasId}
          className="pendiv-profile-canvas min-h-full w-full transition-colors"
          style={{
            backgroundColor: theme.canvasBg === '#000000' ? 'transparent' : theme.canvasBg,
            color: theme.textPrimary,
            fontFamily: theme.fontBody,
          }}
        >
          {/* Server-sanitized & strictly canvas-scoped custom CSS */}
          {cssPreview.css && <style>{cssPreview.css}</style>}

          <div className={`mx-auto ${canvasContainerMaxWidth} space-y-8 px-5 py-8 md:px-10 md:py-10`}>
            {/* Minimal Profile Header Row */}
            <div className="flex items-center justify-between gap-3 text-[12px]" style={{ color: theme.textMuted }}>
              <button
                type="button"
                onClick={onOpenOverview}
                className="no-btn-shadow inline-flex items-center gap-1.5 font-medium transition-opacity hover:opacity-80"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Tressle</span>
              </button>
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  aria-label="Open settings"
                  title="Settings"
                  className="no-btn-shadow inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#242424] bg-[#151515] text-[#FFFFFF] transition-colors hover:border-[#383838] hover:bg-[#242424]"
                >
                  <Settings className="h-4 w-4" />
                </button>
              )}
            </div>

            {(() => {
              const tabContent = (
                <>
                  {/* Overview Tab */}
                  {activeTab === 'overview' && (() => {
                    const visibleOverviewSections = [...activeLayout.sections]
                      .sort((a, b) => a.order - b.order)
                      .filter((section) => {
                        if (!section.visible) return false;
                        return section.widgets.some(
                          (w) =>
                            w.enabled &&
                            w.visible &&
                            !REMOVED_PROFILE_WIDGETS.has(w.type) &&
                            hasWidgetContent(w, data, ownerPublications)
                        );
                      });

                    if (visibleOverviewSections.length === 0) {
                      return renderEmptyOverview();
                    }

                    return (
                      <div className="space-y-10">
                        {visibleOverviewSections.map((section, secIndex) =>
                          renderSectionBlock(section, secIndex, false, 2)
                        )}
                      </div>
                    );
                  })()}

                  {/* Overview Tab Ends Here; About Tab Next */}

                  {/* About Tab */}
                  {activeTab === 'about' && (
                    aboutSyntheticWidgets.some((w) => hasWidgetContent(w, data, ownerPublications)) ? (
                      <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
                        {aboutSyntheticWidgets.map((w) => (
                          <ProfileSectionRenderer
                            key={w.id}
                            widget={w}
                            profileData={data}
                            theme={theme}
                            publications={ownerPublications}
                            onOpenProject={(p) => setSelectedProject(p)}
                            onEndorseSkill={handleEndorseSkill}
                          />
                        ))}
                      </div>
                    ) : (
                      <p
                        className="border-t py-12 text-center text-[13.5px]"
                        style={{ borderColor: theme.borderColor, color: theme.textMuted }}
                      >
                        No background, skills, or career details added yet.
                      </p>
                    )
                  )}
                </>
              );

              return (
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-[310px_minmax(0,1fr)] lg:items-start lg:gap-10">
                  <div className="lg:sticky lg:top-8">{renderProfileSidebar()}</div>
                  <div className="min-w-0 space-y-6">
                    {renderUnderlineNav()}
                    {tabContent}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Direct Click-to-Edit Field Popup Modal (Owner Only) */}
      {data.viewerIsOwner && (
        <InlineFieldModal
          field={editingField}
          initialValues={editableValues}
          onClose={() => setEditingField(null)}
          onSave={handleSaveInlineField}
          onNotify={onNotify}
        />
      )}

      {/* Interactive Modals */}
      <ProjectDetailModal
        project={selectedProject}
        allResources={allResources}
        onClose={() => setSelectedProject(null)}
        onOpenResource={onOpenResource}
      />

      <ShareAndQrModal
        open={shareOpen}
        profileData={data}
        onClose={() => setShareOpen(false)}
        onNotify={onNotify}
      />

      <MessageCreatorModal
        open={messageModal.open}
        mode={messageModal.mode}
        targetName={data.profile.displayName}
        onClose={() => setMessageModal((prev) => ({ ...prev, open: false }))}
        onSend={async (payload) => {
          const res = await profiles.sendDirectMessage(data.profile.username, payload);
          onNotify(
            res.ok
              ? payload.kind === 'collaboration-invite'
                ? 'Collaboration invite sent'
                : 'Message sent'
              : res.error || 'Could not send message'
          );
        }}
      />

      <WriteTestimonialModal
        open={testimonialOpen}
        targetName={data.profile.displayName}
        onClose={() => setTestimonialOpen(false)}
        onSubmit={async (relationship, text) => {
          const res = await profiles.submitTestimonial(data.profile.username, relationship, text);
          if (!res.ok) {
            onNotify(res.error);
            return;
          }
          if (res.profile) setData(res.profile);
          onNotify(
            res.moderationPending
              ? 'Submitted! Visible once approved by the creator.'
              : 'Recommendation published on profile!'
          );
        }}
      />

      <ConnectionsListModal
        open={connectionsModal.open}
        title={connectionsModal.title}
        users={connectionsModal.users}
        onClose={() => setConnectionsModal((prev) => ({ ...prev, open: false }))}
        onSelectUsername={onSelectUsername}
      />

      <ReportProfileModal
        open={reportOpen}
        targetUsername={data.profile.displayUsername}
        onClose={() => setReportOpen(false)}
        onSubmit={async (reason, details) => {
          const res = await profiles.reportProfile(data.profile.username, reason, details);
          onNotify(res.ok ? 'Report submitted for review' : res.error || 'Report failed');
        }}
      />
    </div>
  );
}
