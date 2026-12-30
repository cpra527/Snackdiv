import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Check,
  ExternalLink,
  GitBranch,
  Image as ImageIcon,
  Lock,
  Monitor,
  Pencil,
  Pin,
  Redo2,
  Search,
  Smartphone,
  Sparkles,
  Tablet,
  Undo2,
  User,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useProfiles } from '../../contexts/ProfileContext';
import type { ResourceItem } from '../../types/library';
import type {
  AuthorizedPublicProfile,
  CreatorSummaryCard,
  PortfolioProject,
  ProfileLayoutSnapshot,
  ProfileTabKey,
  ProfileWidgetConfig,
} from '../../types/profile';
import { sanitizeHttpUrl, sanitizeProfileCss } from '../../utils/profileSanitizer';
import {
  ProfileEditorDrawer,
  type EditorSelectionTarget,
  type EditorTabKey,
} from './ProfileEditorDrawer';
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

interface PublicProfileViewProps {
  username: string | null;
  allResources: ResourceItem[];
  onOpenOverview: () => void;
  onSelectUsername: (username: string) => void;
  onOpenResource: (res: ResourceItem) => void;
  onNotify: (msg: string) => void;
}

export function PublicProfileView({
  username,
  allResources,
  onOpenOverview,
  onSelectUsername,
  onOpenResource,
  onNotify,
}: PublicProfileViewProps) {
  const auth = useAuth();
  const profiles = useProfiles();
  const fetchSeqRef = useRef(0);
  const viewerAuthKey = auth.authenticated && auth.user ? auth.user.id : 'guest';

  const [data, setData] = useState<AuthorizedPublicProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(username) || auth.loading);
  const [errorState, setErrorState] = useState<{ message: string; reason?: string } | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTabKey>('overview');

  // Inline Owner Customization State (strictly inactive for non-owners)
  const [editOpen, setEditOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [editorTab, setEditorTab] = useState<EditorTabKey>('layout');
  const [selectedTarget, setSelectedTarget] = useState<EditorSelectionTarget>({ kind: 'header' });
  const [draft, setDraft] = useState<ProfileLayoutSnapshot | null>(null);
  const [undoStack, setUndoStack] = useState<ProfileLayoutSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<ProfileLayoutSnapshot[]>([]);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Portfolio filtering
  const [projCategory, setProjCategory] = useState('all');
  const [projStatus, setProjStatus] = useState('all');
  const [projQuery, setProjQuery] = useState('');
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

  useEffect(() => {
    const seq = ++fetchSeqRef.current;
    // Synchronously clear any previous account/profile state before resolving next view
    setData(null);
    setErrorState(null);
    setEditOpen(false);
    setPreviewMode(false);
    setDraft(null);
    setUndoStack([]);
    setRedoStack([]);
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

    setLoading(true);
    profiles
      .fetchPublicProfile(username)
      .then((res) => {
        if (seq !== fetchSeqRef.current) return;
        if (!res.ok) {
          setData(null);
          setErrorState({ message: res.error, reason: res.reason });
        } else {
          setData(res.data);
          const visibleNav = [...res.data.publishedLayout.navigation]
            .filter((n) => n.visible)
            .sort((a, b) => a.order - b.order);
          if (visibleNav.length > 0 && !visibleNav.some((n) => n.key === activeTab)) {
            setActiveTab(visibleNav[0].key);
          }
          void profiles.recordProfileVisit(username);
        }
        setLoading(false);
      })
      .catch(() => {
        if (seq === fetchSeqRef.current) {
          setErrorState({ message: 'Unable to load profile.' });
          setLoading(false);
        }
      });
  }, [username, viewerAuthKey, auth.loading, profiles.fetchPublicProfile, profiles.recordProfileVisit]);

  // Keep draft initialized strictly for matching authenticated owner
  useEffect(() => {
    if (
      data?.viewerIsOwner &&
      profiles.ownerBundle &&
      profiles.ownerBundle.core.userId === data.profile.userId &&
      !draft
    ) {
      setDraft(structuredClone(profiles.ownerBundle.studio.draft));
    }
    if ((!data || !data.viewerIsOwner) && editOpen) {
      setEditOpen(false);
      setPreviewMode(false);
    }
  }, [data, profiles.ownerBundle, draft, editOpen]);

  // Dynamic SEO title & robots meta tag based on owner SEO configuration
  useEffect(() => {
    if (!data) return;
    const prevTitle = document.title;
    const labelName = data.profile.displayName || `@${data.profile.displayUsername}`;
    const customTitle =
      data.seo.customTitle ||
      `${labelName} (@${data.profile.displayUsername}) — Pendiv`;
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

  const filteredProjects = useMemo(() => {
    if (!data) return [];
    return data.projects.filter((p) => {
      if (projCategory !== 'all' && p.category !== projCategory) return false;
      if (projStatus !== 'all' && p.status !== projStatus) return false;
      if (projQuery.trim()) {
        const hay = `${p.title} ${p.description} ${p.techTags.join(' ')}`.toLowerCase();
        if (!hay.includes(projQuery.trim().toLowerCase())) return false;
      }
      return true;
    });
  }, [data, projCategory, projStatus, projQuery]);

  const commitDraft = useCallback(
    (updater: (prev: ProfileLayoutSnapshot) => ProfileLayoutSnapshot) => {
      setDraft((prev) => {
        if (!prev) return prev;
        setUndoStack((u) => [...u.slice(-19), structuredClone(prev)]);
        setRedoStack([]);
        return updater(structuredClone(prev));
      });
    },
    []
  );

  const handleUndo = () => {
    if (undoStack.length === 0 || !draft) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, structuredClone(draft)]);
    setDraft(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || !draft) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, structuredClone(draft)]);
    setDraft(next);
  };

  const handleToggleEditMode = async () => {
    if (!data?.viewerIsOwner) return;
    if (!editOpen) {
      let bundle = profiles.ownerBundle;
      if (!bundle) {
        bundle = await profiles.refreshOwnerBundle();
      }
      if (bundle) {
        setDraft(structuredClone(bundle.studio.draft));
      }
      setPreviewMode(false);
      setEditOpen(true);
    } else {
      setEditOpen(false);
      setPreviewMode(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!draft) return;
    setSavingDraft(true);
    const res = await profiles.saveStudioDraft(draft);
    setSavingDraft(false);
    if (!res.ok) {
      onNotify(res.error);
      return;
    }
    onNotify(
      res.cssSanitization.blockedPatterns > 0
        ? `Draft saved (${res.cssSanitization.blockedPatterns} unsafe CSS rule(s) stripped)`
        : 'Draft saved'
    );
  };

  const handlePublish = async () => {
    if (!draft) return;
    setPublishing(true);
    const res = await profiles.publishStudioLayout(
      `Published ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      draft
    );
    setPublishing(false);
    if (!res.ok) {
      onNotify(res.error);
      return;
    }
    await loadProfile(res.bundle.core.username, false);
    onNotify('Published live profile changes');
  };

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

  if (auth.loading || loading || (auth.authenticated && !username)) {
    return (
      <div className="mx-auto max-w-[1060px] px-5 py-12 md:px-10">
        <div className="h-40 animate-pulse rounded-xl bg-white/[0.03]" />
        <div className="mt-8 space-y-4">
          <div className="h-7 w-52 animate-pulse rounded bg-white/[0.04]" />
          <div className="h-4 w-80 animate-pulse rounded bg-white/[0.03]" />
        </div>
      </div>
    );
  }

  if (!username && !auth.authenticated) {
    const guestNavLabels = [
      'Overview',
      'Portfolio',
      'Publications',
      'Collections',
      'Activity',
      'Achievements',
      'About',
    ];
    return (
      <div className="min-h-full w-full bg-[#000000] text-[#F4F4F5]">
        <div className="mx-auto max-w-[1060px] space-y-6 px-5 py-8 md:px-10 md:py-10">
          {/* Neutral Empty Profile Frame (No Personal Data) */}
          <div className="relative">
            <div className="h-36 w-full rounded-lg border border-[#202020] bg-[#0A0A0A] sm:h-44" />
            <div className="flex flex-col gap-4 pt-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-end gap-4">
                <div className="-mt-12 flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-[3px] border-[#000000] bg-[#18181B] sm:-mt-14 sm:h-24 sm:w-24">
                  <User className="h-7 w-7 text-white/40" aria-hidden="true" />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => auth.openAuth('signin')}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-[#2563EB] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => auth.openAuth('signup')}
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-[#202020] bg-[#0A0A0A] px-4 text-[13px] font-medium text-white transition-colors hover:border-[#343434]"
                >
                  Create Account
                </button>
              </div>
            </div>
          </div>

          <nav
            aria-label="Profile sections"
            className="flex items-center gap-6 overflow-x-auto border-b border-[#202020]"
          >
            {guestNavLabels.map((label, idx) => (
              <span
                key={label}
                className={`relative h-10 shrink-0 whitespace-nowrap pt-2 text-[13.5px] font-medium ${
                  idx === 0 ? 'text-white' : 'text-[#71717A]'
                }`}
              >
                {label}
                {idx === 0 && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#2563EB]" />
                )}
              </span>
            ))}
          </nav>

          <div className="flex flex-col items-center justify-center rounded-lg border border-[#202020] bg-[#0A0A0A] px-6 py-16 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#202020] bg-[#000000]">
              <User className="h-5 w-5 text-white/55" aria-hidden="true" />
            </div>
            <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-white">
              Welcome to Pendiv
            </h1>
            <p className="mt-2 max-w-[44ch] text-[13.5px] leading-[1.6] text-[#9CA3AF]">
              Create an account to build your profile, showcase your work, and connect with the community.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => auth.openAuth('signin')}
                className="inline-flex h-9 items-center justify-center rounded-lg bg-[#2563EB] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => auth.openAuth('signup')}
                className="inline-flex h-9 items-center justify-center rounded-lg border border-[#202020] bg-[#000000] px-4 text-[13px] font-medium text-white transition-colors hover:border-[#343434]"
              >
                Create Account
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (errorState || !data) {
    return (
      <div className="mx-auto max-w-[680px] px-5 py-20 text-center md:px-8">
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.14] bg-white/[0.03]">
          <Lock className="h-5 w-5 text-white/60" />
        </div>
        <h2 className="text-[22px] font-semibold tracking-tight text-white">
          {errorState?.reason === 'private'
            ? 'Private Profile'
            : errorState?.reason === 'blocked'
            ? 'Profile Unavailable'
            : 'Profile Not Found'}
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-white/60">
          {errorState?.message || `We couldn’t find @${username} on Pendiv.`}
        </p>
        <button
          type="button"
          onClick={onOpenOverview}
          className="mt-6 inline-flex h-9 items-center gap-2 rounded-lg border border-white/[0.18] bg-white/[0.04] px-4 text-[13px] font-medium text-white hover:bg-white/[0.08]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Overview
        </button>
      </div>
    );
  }

  const isInlineEditing = Boolean(data.viewerIsOwner && editOpen && draft);
  const showEditorChrome = isInlineEditing && !previewMode;
  const activeLayout = isInlineEditing && draft ? draft : data.publishedLayout;
  const layoutVariant = activeLayout.layoutVariant ?? 'classic';
  const theme = activeLayout.themeTokens;
  const canvasId = `pendiv-profile-canvas-${data.profile.username}`;
  const cssPreview = isInlineEditing && draft
    ? sanitizeProfileCss(draft.customCss, `#${canvasId}`)
    : { css: data.sanitizedCustomCss, warnings: [], blockedPatterns: 0 };

  const visibleNav = [...activeLayout.navigation]
    .filter((n) => n.visible)
    .sort((a, b) => a.order - b.order);

  const projectCategories = Array.from(new Set(data.projects.map((p) => p.category)));
  const projectStatuses = Array.from(new Set(data.projects.map((p) => p.status)));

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

  const viewportWrapperClass =
    viewport === 'mobile'
      ? 'mx-auto max-w-[395px] border-x shadow-2xl'
      : viewport === 'tablet'
      ? 'mx-auto max-w-[780px] border-x shadow-2xl'
      : 'w-full';

  const canvasContainerMaxWidth =
    layoutVariant === 'minimal'
      ? 'max-w-[760px]'
      : layoutVariant === 'sidebar' || layoutVariant === 'magazine'
      ? 'max-w-[1160px]'
      : 'max-w-[1060px]';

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
        onClick={
          showEditorChrome
            ? () => {
                setSelectedTarget({ kind: 'section', sectionId: section.id });
                if (editorTab !== 'layout' && editorTab !== 'style') {
                  setEditorTab('layout');
                }
              }
            : undefined
        }
        className={`${secIndex > 0 ? 'border-t pt-9' : ''} ${
          section.paddingY === 'spacious'
            ? 'py-4'
            : section.paddingY === 'compact'
            ? 'py-1'
            : 'py-2'
        } ${!section.visible && showEditorChrome ? 'opacity-45' : ''} ${
          showEditorChrome &&
          selectedTarget.kind === 'section' &&
          selectedTarget.sectionId === section.id
            ? 'ring-1 ring-offset-8 ring-offset-transparent rounded-lg'
            : ''
        }`}
        style={{
          borderColor: theme.borderColor,
          ['--tw-ring-color' as string]: theme.accentColor,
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
            .sort((a, b) => a.order - b.order)
            .map((widget) => (
              <ProfileSectionRenderer
                key={widget.id}
                widget={widget}
                profileData={data}
                layoutVariant={layoutVariant}
                theme={theme}
                publications={ownerPublications}
                onOpenProject={(proj) => setSelectedProject(proj)}
                onOpenPublication={onOpenResource}
                onEndorseSkill={handleEndorseSkill}
                onOpenMessageModal={(mode) => {
                  if (!requireSignedIn('send messages')) return;
                  setMessageModal({ open: true, mode });
                }}
                onOpenTestimonialModal={() => {
                  if (!requireSignedIn('write recommendations')) return;
                  setTestimonialOpen(true);
                }}
                isSelectedInEditor={
                  showEditorChrome &&
                  selectedTarget.kind === 'widget' &&
                  selectedTarget.widgetId === widget.id
                }
                onSelectInEditor={
                  showEditorChrome
                    ? () => {
                        setSelectedTarget({
                          kind: 'widget',
                          sectionId: section.id,
                          widgetId: widget.id,
                        });
                        if (editorTab !== 'layout' && editorTab !== 'style') {
                          setEditorTab('layout');
                        }
                      }
                    : undefined
                }
              />
            ))}
        </div>
      </section>
    );
  };

  const renderProfileHeader = () => (
    <ProfileHeaderBanner
      profileData={data}
      layoutVariant={layoutVariant}
      headerOverride={activeLayout.header}
      theme={theme}
      isEditing={editOpen}
      isSelectedInEditor={showEditorChrome && selectedTarget.kind === 'header'}
      onSelectInEditor={
        showEditorChrome
          ? () => {
              setSelectedTarget({ kind: 'header' });
              if (editorTab !== 'layout' && editorTab !== 'style') {
                setEditorTab('layout');
              }
            }
          : undefined
      }
      onToggleEditMode={data.viewerIsOwner ? handleToggleEditMode : undefined}
      onToggleFollow={handleToggleFollow}
      onOpenMessage={() => {
        if (!requireSignedIn('message creators')) return;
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
    />
  );

  const renderUnderlineNav = () => (
    <nav
      aria-label="Profile sections"
      className={`flex items-center overflow-x-auto border-b ${
        layoutVariant === 'minimal' ? 'gap-7' : 'gap-6'
      }`}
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
      <div
        className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border"
        style={{
          backgroundColor: theme.canvasBg,
          borderColor: theme.borderColor,
        }}
      >
        <ImageIcon className="h-5 w-5 opacity-55" />
      </div>
      <p className="text-[16px] font-semibold tracking-[-0.015em]" style={{ color: theme.textPrimary }}>
        {data.viewerIsOwner ? 'Your profile is empty' : 'Nothing shared on this profile yet.'}
      </p>
      {data.viewerIsOwner && (
        <>
          <p className="mx-auto mt-1.5 max-w-[44ch] text-[13.5px]" style={{ color: theme.textMuted }}>
            Add your information, projects, and more to make your profile stand out.
          </p>
          <button
            type="button"
            onClick={handleToggleEditMode}
            className="mt-5 inline-flex h-9 items-center gap-2 px-4 text-[13px] font-semibold transition-opacity hover:opacity-90"
            style={{
              backgroundColor: theme.buttonBg,
              color: theme.buttonText,
              borderRadius: `${theme.buttonRadiusPx}px`,
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            Customize Profile
          </button>
        </>
      )}
    </div>
  );

  return (
    <div className="flex min-h-full w-full flex-col bg-[#000000] lg:flex-row">
      {/* Main Portfolio Canvas */}
      <div className="min-w-0 flex-1">
        {/* Owner-Only Inline Editor Control Strip */}
        {isInlineEditing && (
          <div className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b border-[#202020] bg-[#000000]/95 px-4 py-2.5 backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[11.5px] font-medium text-[#2563EB]">
                {previewMode ? 'Previewing Live Profile' : 'Editing Profile'}
              </span>
              <span className="hidden text-white/20 sm:inline">·</span>
              <div className="hidden items-center gap-0.5 rounded-md border border-[#202020] bg-[#0A0A0A] p-0.5 sm:flex">
                {(
                  [
                    ['desktop', Monitor, 'Desktop'],
                    ['tablet', Tablet, 'Tablet'],
                    ['mobile', Smartphone, 'Mobile'],
                  ] as const
                ).map(([key, Icon, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setViewport(key)}
                    aria-label={label}
                    title={label}
                    className={`rounded px-2 py-1 text-[11px] transition-colors ${
                      viewport === key ? 'bg-[#2563EB] text-white' : 'text-white/55 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={undoStack.length === 0}
                  aria-label="Undo change"
                  title="Undo"
                  className="flex h-7 w-7 items-center justify-center rounded border border-[#202020] bg-[#0A0A0A] text-white/75 hover:text-white disabled:opacity-30"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={redoStack.length === 0}
                  aria-label="Redo change"
                  title="Redo"
                  className="flex h-7 w-7 items-center justify-center rounded border border-[#202020] bg-[#0A0A0A] text-white/75 hover:text-white disabled:opacity-30"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewMode((v) => !v)}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#202020] bg-[#0A0A0A] px-2.5 text-[11.5px] font-medium text-white/85 hover:border-[#343434]"
              >
                {previewMode ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" /> Exit Preview
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" /> Preview
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={savingDraft}
                className="hidden h-7 items-center rounded-md border border-[#202020] bg-[#0A0A0A] px-2.5 text-[11.5px] font-medium text-white/85 hover:border-[#343434] sm:inline-flex disabled:opacity-50"
              >
                {savingDraft ? 'Saving…' : 'Save Draft'}
              </button>
              <button
                type="button"
                onClick={handlePublish}
                disabled={publishing}
                className="inline-flex h-7 items-center rounded-md bg-[#2563EB] px-3 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                {publishing ? 'Publishing…' : 'Publish'}
              </button>
            </div>
          </div>
        )}

        <div
          id={canvasId}
          className={`pendiv-profile-canvas min-h-full transition-colors ${viewportWrapperClass}`}
          style={{
            backgroundColor: theme.canvasBg,
            color: theme.textPrimary,
            fontFamily: theme.fontBody,
            borderColor: viewport !== 'desktop' ? theme.borderColor : undefined,
          }}
        >
          {/* Server-sanitized & strictly canvas-scoped custom CSS */}
          {cssPreview.css && <style>{cssPreview.css}</style>}

          <div className={`mx-auto ${canvasContainerMaxWidth} space-y-8 px-5 py-8 md:px-10 md:py-10`}>
            {/* Minimal Canonical Address Row */}
            <div className="flex items-center justify-between gap-3 text-[12px]" style={{ color: theme.textMuted }}>
              <button
                type="button"
                onClick={onOpenOverview}
                className="inline-flex items-center gap-1.5 font-medium transition-opacity hover:opacity-80"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Pendiv</span>
              </button>
              <span className="font-mono text-[11.5px]">
                pendiv.vercel.app/@{data.profile.username}
              </span>
            </div>

            {(() => {
              const tabContent = (
                <>
                  {/* Overview Tab */}
                  {activeTab === 'overview' && (() => {
                    const visibleOverviewSections = [...activeLayout.sections]
                      .sort((a, b) => a.order - b.order)
                      .filter((section) => {
                        if (showEditorChrome) return true;
                        if (!section.visible) return false;
                        return section.widgets.some(
                          (w) => w.enabled && w.visible && hasWidgetContent(w, data, ownerPublications)
                        );
                      });

                    if (visibleOverviewSections.length === 0 && !showEditorChrome) {
                      return renderEmptyOverview();
                    }

                    if (layoutVariant === 'magazine') {
                      const allWidgets = visibleOverviewSections.flatMap((s) =>
                        [...s.widgets]
                          .sort((a, b) => a.order - b.order)
                          .filter(
                            (w) =>
                              showEditorChrome ||
                              (w.enabled && w.visible && hasWidgetContent(w, data, ownerPublications))
                          )
                          .map((w) => ({ sectionId: s.id, widget: w }))
                      );
                      const leadWidget =
                        allWidgets.find((x) => x.widget.type === 'featured-projects') ??
                        allWidgets.find((x) => x.widget.type === 'image-gallery') ??
                        allWidgets[0];
                      const secondaryTypes = new Set([
                        'publications',
                        'about',
                        'availability',
                        'social-links',
                        'testimonials',
                      ]);
                      const rightColumnWidgets = allWidgets
                        .filter(
                          (x) =>
                            x.widget.id !== leadWidget?.widget.id &&
                            secondaryTypes.has(x.widget.type)
                        )
                        .slice(0, 3);
                      const usedIds = new Set([
                        leadWidget?.widget.id,
                        ...rightColumnWidgets.map((x) => x.widget.id),
                      ]);
                      const remainingWidgets = allWidgets.filter((x) => !usedIds.has(x.widget.id));

                      return (
                        <div className="space-y-12">
                          {leadWidget && (
                            <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
                              <div className="min-w-0">
                                <ProfileSectionRenderer
                                  widget={leadWidget.widget}
                                  profileData={data}
                                  layoutVariant="magazine"
                                  theme={theme}
                                  publications={ownerPublications}
                                  onOpenProject={(proj) => setSelectedProject(proj)}
                                  onOpenPublication={onOpenResource}
                                  onEndorseSkill={handleEndorseSkill}
                                  onOpenMessageModal={(mode) => {
                                    if (!requireSignedIn('send messages')) return;
                                    setMessageModal({ open: true, mode });
                                  }}
                                  onOpenTestimonialModal={() => {
                                    if (!requireSignedIn('write recommendations')) return;
                                    setTestimonialOpen(true);
                                  }}
                                  isSelectedInEditor={
                                    showEditorChrome &&
                                    selectedTarget.kind === 'widget' &&
                                    selectedTarget.widgetId === leadWidget.widget.id
                                  }
                                  onSelectInEditor={
                                    showEditorChrome
                                      ? () => {
                                          setSelectedTarget({
                                            kind: 'widget',
                                            sectionId: leadWidget.sectionId,
                                            widgetId: leadWidget.widget.id,
                                          });
                                          if (editorTab !== 'layout' && editorTab !== 'style') {
                                            setEditorTab('layout');
                                          }
                                        }
                                      : undefined
                                  }
                                />
                              </div>
                              {rightColumnWidgets.length > 0 && (
                                <div
                                  className="space-y-8 border-t pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0"
                                  style={{ borderColor: theme.borderColor }}
                                >
                                  {rightColumnWidgets.map(({ sectionId, widget }) => (
                                    <ProfileSectionRenderer
                                      key={widget.id}
                                      widget={widget}
                                      profileData={data}
                                      layoutVariant="magazine"
                                      theme={theme}
                                      publications={ownerPublications}
                                      onOpenProject={(proj) => setSelectedProject(proj)}
                                      onOpenPublication={onOpenResource}
                                      onEndorseSkill={handleEndorseSkill}
                                      onOpenMessageModal={(mode) => {
                                        if (!requireSignedIn('send messages')) return;
                                        setMessageModal({ open: true, mode });
                                      }}
                                      onOpenTestimonialModal={() => {
                                        if (!requireSignedIn('write recommendations')) return;
                                        setTestimonialOpen(true);
                                      }}
                                      isSelectedInEditor={
                                        showEditorChrome &&
                                        selectedTarget.kind === 'widget' &&
                                        selectedTarget.widgetId === widget.id
                                      }
                                      onSelectInEditor={
                                        showEditorChrome
                                          ? () => {
                                              setSelectedTarget({
                                                kind: 'widget',
                                                sectionId,
                                                widgetId: widget.id,
                                              });
                                              if (editorTab !== 'layout' && editorTab !== 'style') {
                                                setEditorTab('layout');
                                              }
                                            }
                                          : undefined
                                      }
                                    />
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {remainingWidgets.length > 0 && (
                            <div
                              className="grid grid-cols-1 gap-8 border-t pt-10 lg:grid-cols-3"
                              style={{ borderColor: theme.borderColor }}
                            >
                              {remainingWidgets.map(({ sectionId, widget }) => (
                                <ProfileSectionRenderer
                                  key={widget.id}
                                  widget={widget}
                                  profileData={data}
                                  layoutVariant="magazine"
                                  theme={theme}
                                  publications={ownerPublications}
                                  onOpenProject={(proj) => setSelectedProject(proj)}
                                  onOpenPublication={onOpenResource}
                                  onEndorseSkill={handleEndorseSkill}
                                  onOpenMessageModal={(mode) => {
                                    if (!requireSignedIn('send messages')) return;
                                    setMessageModal({ open: true, mode });
                                  }}
                                  onOpenTestimonialModal={() => {
                                    if (!requireSignedIn('write recommendations')) return;
                                    setTestimonialOpen(true);
                                  }}
                                  isSelectedInEditor={
                                    showEditorChrome &&
                                    selectedTarget.kind === 'widget' &&
                                    selectedTarget.widgetId === widget.id
                                  }
                                  onSelectInEditor={
                                    showEditorChrome
                                      ? () => {
                                          setSelectedTarget({
                                            kind: 'widget',
                                            sectionId,
                                            widgetId: widget.id,
                                          });
                                          if (editorTab !== 'layout' && editorTab !== 'style') {
                                            setEditorTab('layout');
                                          }
                                        }
                                      : undefined
                                  }
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div className={layoutVariant === 'minimal' ? 'space-y-12' : 'space-y-10'}>
                        {visibleOverviewSections.map((section, secIndex) =>
                          renderSectionBlock(
                            section,
                            secIndex,
                            layoutVariant === 'minimal',
                            layoutVariant === 'sidebar' ? 2 : 3
                          )
                        )}
                      </div>
                    );
                  })()}

                  {/* Portfolio Tab */}
                  {activeTab === 'portfolio' && (
                    <div className="space-y-8">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="relative min-w-[220px] flex-1 max-w-sm">
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
                          <input
                            value={projQuery}
                            onChange={(e) => setProjQuery(e.target.value)}
                            placeholder="Filter projects or stack…"
                            className="h-9 w-full rounded-lg border bg-transparent pl-9 pr-3 text-[13px] outline-none"
                            style={{
                              borderColor: theme.borderColor,
                              color: theme.textPrimary,
                            }}
                          />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <select
                            value={projCategory}
                            onChange={(e) => setProjCategory(e.target.value)}
                            className="h-9 rounded-lg border px-3 text-[12.5px] outline-none"
                            style={{
                              borderColor: theme.borderColor,
                              backgroundColor: theme.surfaceBg,
                              color: theme.textPrimary,
                            }}
                          >
                            <option value="all">All Categories</option>
                            {projectCategories.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          <select
                            value={projStatus}
                            onChange={(e) => setProjStatus(e.target.value)}
                            className="h-9 rounded-lg border px-3 text-[12.5px] outline-none"
                            style={{
                              borderColor: theme.borderColor,
                              backgroundColor: theme.surfaceBg,
                              color: theme.textPrimary,
                            }}
                          >
                            <option value="all">All Statuses</option>
                            {projectStatuses.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {filteredProjects.length === 0 ? (
                        <p className="border-t py-12 text-center text-[13.5px]" style={{ borderColor: theme.borderColor, color: theme.textMuted }}>
                          No public portfolio projects match these filters.
                        </p>
                      ) : (
                        <div className={`grid gap-7 ${layoutVariant === 'minimal' ? 'grid-cols-1' : 'md:grid-cols-2'}`}>
                          {filteredProjects.map((proj) => (
                            <article
                              key={proj.id}
                              className="group flex flex-col justify-between overflow-hidden border transition-colors hover:border-[#343434]"
                              style={{
                                backgroundColor: theme.surfaceBg,
                                borderColor: theme.borderColor,
                                borderRadius: `${theme.cardRadiusPx}px`,
                              }}
                            >
                              <div>
                                {proj.coverImageUrl ? (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedProject(proj)}
                                    className="block aspect-[16/10] w-full overflow-hidden border-b text-left"
                                    style={{ borderColor: theme.borderColor }}
                                  >
                                    <img
                                      src={sanitizeHttpUrl(proj.coverImageUrl)}
                                      alt={proj.title}
                                      referrerPolicy="no-referrer"
                                      className="h-full w-full object-cover"
                                    />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedProject(proj)}
                                    className="flex aspect-[16/7] w-full items-end border-b px-5 pb-4 text-left"
                                    style={{
                                      borderColor: theme.borderColor,
                                      backgroundColor: theme.cardBg,
                                    }}
                                  >
                                    <span className="font-mono text-[11.5px] font-medium" style={{ color: theme.accentColor }}>
                                      {proj.category}
                                    </span>
                                  </button>
                                )}

                                <div className="p-5">
                                  <div className="flex items-center justify-between gap-2 text-[11.5px]" style={{ color: theme.textMuted }}>
                                    <span>
                                      {proj.category} · {proj.status}
                                    </span>
                                    {proj.pinned && (
                                      <span className="inline-flex items-center gap-1 font-mono text-[10.5px]" style={{ color: theme.accentColor }}>
                                        <Pin className="h-3 w-3" /> Pinned
                                      </span>
                                    )}
                                  </div>
                                  <h3
                                    className="mt-1.5 text-[18px] font-semibold tracking-[-0.015em]"
                                    style={{ color: theme.textPrimary, fontFamily: theme.fontHeading }}
                                  >
                                    {proj.title}
                                  </h3>
                                  <p className="mt-2 line-clamp-2 text-[13.5px] leading-[1.6]" style={{ color: theme.textMuted }}>
                                    {proj.description}
                                  </p>
                                  {proj.techTags.length > 0 && (
                                    <p className="mt-3 font-mono text-[11.5px]" style={{ color: theme.textMuted }}>
                                      {proj.techTags.join(' · ')}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div
                                className="flex items-center justify-between border-t px-5 py-3 text-[12px]"
                                style={{ borderColor: theme.borderColor }}
                              >
                                <div className="flex items-center gap-4">
                                  {proj.websiteUrl && (
                                    <a
                                      href={sanitizeHttpUrl(proj.websiteUrl)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 hover:underline"
                                      style={{ color: theme.accentColor }}
                                    >
                                      <ExternalLink className="h-3.5 w-3.5" /> Live
                                    </a>
                                  )}
                                  {proj.repoUrl && (
                                    <a
                                      href={sanitizeHttpUrl(proj.repoUrl)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 hover:underline"
                                      style={{ color: theme.textMuted }}
                                    >
                                      <GitBranch className="h-3.5 w-3.5" /> Code
                                    </a>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setSelectedProject(proj)}
                                  className="inline-flex items-center gap-1 font-medium hover:underline"
                                  style={{ color: theme.accentColor }}
                                >
                                  Case Study <ArrowUpRight className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </article>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Publications Tab */}
                  {activeTab === 'publications' && (
                    <div>
                      {ownerPublications.length === 0 ? (
                        <p className="border-t py-12 text-center text-[13.5px]" style={{ borderColor: theme.borderColor, color: theme.textMuted }}>
                          No Pendiv UI library publications attributed to @{data.profile.displayUsername} yet.
                        </p>
                      ) : (
                        <div className="divide-y border-t" style={{ borderColor: theme.borderColor }}>
                          {ownerPublications.map((pub) => (
                            <button
                              key={pub.id}
                              type="button"
                              onClick={() => onOpenResource(pub)}
                              className="group flex w-full flex-col justify-between gap-2 py-5 text-left transition-opacity hover:opacity-80 sm:flex-row sm:items-baseline"
                              style={{ borderColor: theme.borderColor }}
                            >
                              <div className="min-w-0 max-w-2xl">
                                <div className="font-mono text-[11.5px]" style={{ color: theme.accentColor }}>
                                  {pub.category} · {pub.framework} · {pub.version}
                                </div>
                                <h3 className="mt-1 text-[16px] font-semibold" style={{ color: theme.textPrimary }}>
                                  {pub.title}
                                </h3>
                                <p className="mt-1 text-[13px] leading-[1.6]" style={{ color: theme.textMuted }}>
                                  {pub.description}
                                </p>
                              </div>
                              <div className="flex shrink-0 items-center gap-4 font-mono text-[11.5px] tabular-nums" style={{ color: theme.textMuted }}>
                                <span>{pub.downloads.toLocaleString()} downloads</span>
                                <span>{pub.views.toLocaleString()} views</span>
                                <ArrowUpRight className="h-4 w-4" style={{ color: theme.accentColor }} />
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Collections Tab */}
                  {activeTab === 'collections' && (
                    <div>
                      {data.collections.length === 0 ? (
                        <p className="border-t py-12 text-center text-[13.5px]" style={{ borderColor: theme.borderColor, color: theme.textMuted }}>
                          No public collections shared by this creator.
                        </p>
                      ) : (
                        <div className={`grid gap-8 ${layoutVariant === 'minimal' ? 'grid-cols-1' : 'sm:grid-cols-2'}`}>
                          {data.collections.map((col) => (
                            <div
                              key={col.id}
                              className="border-t-2 pt-4"
                              style={{ borderColor: col.accentColor || theme.accentColor }}
                            >
                              <div className="flex items-baseline justify-between gap-3">
                                <h3 className="text-[16px] font-semibold" style={{ color: theme.textPrimary }}>
                                  {col.name}
                                </h3>
                                <span className="font-mono text-[11px]" style={{ color: theme.textMuted }}>
                                  {col.collaborative ? 'Collaborative' : 'Curated'}
                                </span>
                              </div>
                              <p className="mt-1.5 text-[13.5px] leading-[1.6]" style={{ color: theme.textMuted }}>
                                {col.description}
                              </p>
                              <div className="mt-3 font-mono text-[11.5px] tabular-nums" style={{ color: theme.textMuted }}>
                                {col.resourceIds.length} items · {col.savesCount} saves
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Activity Tab */}
                  {activeTab === 'activity' && (
                    <div>
                      {data.activity.length === 0 ? (
                        <p className="border-t py-12 text-center text-[13.5px]" style={{ borderColor: theme.borderColor, color: theme.textMuted }}>
                          No public activity available.
                        </p>
                      ) : (
                        <div className="divide-y border-t" style={{ borderColor: theme.borderColor }}>
                          {data.activity.map((act) => (
                            <div
                              key={act.id}
                              className="flex flex-col justify-between gap-1.5 py-4 sm:flex-row sm:items-baseline"
                              style={{ borderColor: theme.borderColor }}
                            >
                              <div className="min-w-0">
                                <div className="flex items-baseline gap-2.5">
                                  <span className="font-mono text-[11px] capitalize" style={{ color: theme.accentColor }}>
                                    {act.category}
                                  </span>
                                  <span className="text-[14px] font-medium" style={{ color: theme.textPrimary }}>
                                    {act.title}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-[13px]" style={{ color: theme.textMuted }}>
                                  {act.description}
                                </p>
                              </div>
                              <span className="shrink-0 font-mono text-[11.5px] tabular-nums" style={{ color: theme.textMuted }}>
                                {new Date(act.createdAt).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Achievements Tab */}
                  {activeTab === 'achievements' && (
                    <div
                      className={`grid gap-6 ${
                        layoutVariant === 'minimal'
                          ? 'grid-cols-1'
                          : layoutVariant === 'sidebar'
                          ? 'sm:grid-cols-2'
                          : 'sm:grid-cols-2 lg:grid-cols-3'
                      }`}
                    >
                      {data.badges.map((item) => (
                        <div
                          key={item.definition.id}
                          className={`border-t pt-4 ${item.unlocked ? '' : 'opacity-50'}`}
                          style={{ borderColor: item.unlocked ? theme.accentColor : theme.borderColor }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span style={{ color: item.unlocked ? theme.accentColor : theme.textMuted }}>
                                {item.unlocked ? <Award className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                              </span>
                              <div>
                                <h4 className="text-[14px] font-semibold" style={{ color: theme.textPrimary }}>
                                  {item.definition.name}
                                </h4>
                                <span className="font-mono text-[11px]" style={{ color: theme.textMuted }}>
                                  {item.definition.rarity} · {item.definition.category}
                                </span>
                              </div>
                            </div>
                            {item.unlocked && <Check className="h-4 w-4 text-emerald-400" />}
                          </div>
                          <p className="mt-2 text-[12.5px] leading-[1.6]" style={{ color: theme.textMuted }}>
                            {item.definition.description}
                          </p>
                          <div className="mt-3">
                            <div className="mb-1 flex justify-between font-mono text-[10.5px] tabular-nums" style={{ color: theme.textMuted }}>
                              <span>{item.definition.criteriaLabel}</span>
                              <span>{item.percent}%</span>
                            </div>
                            <div className="h-[2px] w-full overflow-hidden" style={{ backgroundColor: theme.borderColor }}>
                              <div
                                className="h-full"
                                style={{ width: `${item.percent}%`, backgroundColor: theme.accentColor }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* About Tab */}
                  {activeTab === 'about' && (
                    aboutSyntheticWidgets.some((w) => hasWidgetContent(w, data, ownerPublications)) ? (
                      <div
                        className={`grid gap-10 ${
                          layoutVariant === 'minimal'
                            ? 'grid-cols-1'
                            : layoutVariant === 'sidebar'
                            ? 'lg:grid-cols-2'
                            : 'lg:grid-cols-3'
                        }`}
                      >
                        {aboutSyntheticWidgets.map((w) => (
                          <ProfileSectionRenderer
                            key={w.id}
                            widget={w}
                            profileData={data}
                            layoutVariant={layoutVariant}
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

              if (layoutVariant === 'sidebar') {
                return (
                  <div className="grid grid-cols-1 gap-8 lg:grid-cols-[296px_minmax(0,1fr)] lg:items-start lg:gap-10">
                    <div className="lg:sticky lg:top-8">{renderProfileHeader()}</div>
                    <div className="min-w-0 space-y-8">
                      {renderUnderlineNav()}
                      {tabContent}
                    </div>
                  </div>
                );
              }

              return (
                <>
                  {renderProfileHeader()}
                  {renderUnderlineNav()}
                  {tabContent}
                </>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Owner-Only Inline Customization Drawer */}
      {showEditorChrome && profiles.ownerBundle && draft && (
        <div className="fixed inset-0 z-40 lg:sticky lg:top-0 lg:z-20 lg:h-[calc(100vh-56px)] lg:w-[410px] xl:w-[440px] lg:shrink-0">
          <ProfileEditorDrawer
            key={profiles.ownerBundle.core.userId}
            bundle={profiles.ownerBundle}
            draft={draft}
            allResources={allResources}
            editorTab={editorTab}
            onChangeEditorTab={setEditorTab}
            selectedTarget={selectedTarget}
            onSelectTarget={setSelectedTarget}
            cssPreview={cssPreview}
            onCommitDraft={commitDraft}
            onResetDraft={(next) => setDraft(next)}
            onSaveDraft={handleSaveDraft}
            onPublish={handlePublish}
            saving={savingDraft}
            publishing={publishing}
            onPreviewToggle={() => setPreviewMode(true)}
            onClose={() => {
              setEditOpen(false);
              setPreviewMode(false);
            }}
            onSavedOwnerData={handleSavedOwnerData}
            onSelectUsername={onSelectUsername}
            onNotify={onNotify}
          />
        </div>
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
