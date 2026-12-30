import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  ExternalLink,
  FolderOpen,
  GitBranch,
  Lock,
  Pin,
  Search,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useProfiles } from '../../contexts/ProfileContext';
import type { ResourceItem } from '../../types/library';
import type {
  AuthorizedPublicProfile,
  CreatorSummaryCard,
  PortfolioProject,
  ProfileTabKey,
} from '../../types/profile';
import { sanitizeHttpUrl } from '../../utils/profileSanitizer';
import { ProfileHeaderBanner } from './ProfileHeaderBanner';
import {
  ConnectionsListModal,
  MessageCreatorModal,
  ProjectDetailModal,
  ReportProfileModal,
  ShareAndQrModal,
  WriteTestimonialModal,
} from './ProfileModals';
import { WidgetRenderer } from './WidgetRenderer';

interface PublicProfileViewProps {
  username: string;
  allResources: ResourceItem[];
  onBackToDirectory: () => void;
  onSelectUsername: (username: string) => void;
  onOpenResource: (res: ResourceItem) => void;
  onOpenStudio: () => void;
  onNotify: (msg: string) => void;
}

export function PublicProfileView({
  username,
  allResources,
  onBackToDirectory,
  onSelectUsername,
  onOpenResource,
  onOpenStudio,
  onNotify,
}: PublicProfileViewProps) {
  const auth = useAuth();
  const profiles = useProfiles();

  const [data, setData] = useState<AuthorizedPublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ message: string; reason?: string } | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTabKey>('overview');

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

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorState(null);

    profiles
      .fetchPublicProfile(username)
      .then((res) => {
        if (!active) return;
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
        if (active) {
          setErrorState({ message: 'Unable to load profile.' });
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [username]);

  // Apply dynamic SEO title & robots meta tag based on owner SEO configuration
  useEffect(() => {
    if (!data) return;
    const prevTitle = document.title;
    const customTitle =
      data.seo.customTitle ||
      `${data.profile.displayName} (@${data.profile.displayUsername}) — Pendiv`;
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
    const nameLower = data.profile.displayName.toLowerCase();
    const handleLower = data.profile.username.toLowerCase();
    const matches = allResources.filter(
      (r) =>
        r.creator.name.toLowerCase() === nameLower ||
        r.creator.handle.replace(/^@/, '').toLowerCase() === handleLower
    );
    return matches;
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

  if (loading) {
    return (
      <div className="mx-auto max-w-[1160px] px-5 py-10 md:px-8">
        <div className="h-56 animate-pulse rounded-2xl border border-white/[0.1] bg-white/[0.03]" />
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="h-44 animate-pulse rounded-xl border border-white/[0.1] bg-white/[0.02] md:col-span-2" />
          <div className="h-44 animate-pulse rounded-xl border border-white/[0.1] bg-white/[0.02]" />
        </div>
      </div>
    );
  }

  if (errorState || !data) {
    return (
      <div className="mx-auto max-w-[760px] px-5 py-16 text-center md:px-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.14] bg-white/[0.03]">
          <Lock className="h-5 w-5 text-white/60" />
        </div>
        <h2 className="text-[22px] font-semibold text-white">
          {errorState?.reason === 'private'
            ? 'Private Profile'
            : errorState?.reason === 'blocked'
            ? 'Profile Unavailable'
            : 'Profile Not Found'}
        </h2>
        <p className="mt-2 text-[14px] text-white/60">
          {errorState?.message || `We couldn’t find @${username} on Pendiv.`}
        </p>
        <button
          type="button"
          onClick={onBackToDirectory}
          className="mt-6 inline-flex h-9 items-center gap-2 rounded-lg border border-white/[0.18] bg-white/[0.04] px-4 text-[13px] font-medium text-white hover:bg-white/[0.08]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Browse Creator Directory
        </button>
      </div>
    );
  }

  const theme = data.publishedLayout.themeTokens;
  const visibleNav = [...data.publishedLayout.navigation]
    .filter((n) => n.visible)
    .sort((a, b) => a.order - b.order);
  const projectCategories = Array.from(new Set(data.projects.map((p) => p.category)));
  const projectStatuses = Array.from(new Set(data.projects.map((p) => p.status)));
  const canvasId = `pendiv-profile-canvas-${data.profile.username}`;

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
    onNotify(res.profile.social.isFollowing ? `Following @${data.profile.displayUsername}` : `Unfollowed @${data.profile.displayUsername}`);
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

  return (
    <div
      id={canvasId}
      className="pendiv-profile-canvas min-h-full transition-colors"
      style={{
        backgroundColor: theme.canvasBg,
        color: theme.textPrimary,
        fontFamily: theme.fontBody,
      }}
    >
      {/* Server-sanitized & strictly canvas-scoped custom CSS */}
      {data.sanitizedCustomCss && <style>{data.sanitizedCustomCss}</style>}

      <div className="mx-auto max-w-[1160px] space-y-6 px-5 py-7 md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToDirectory}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium hover:underline"
            style={{ color: theme.textMuted }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Creator Directory
          </button>
          <span className="font-mono text-[11.5px]" style={{ color: theme.textMuted }}>
            pendiv.vercel.app/@{data.profile.username}
          </span>
        </div>

        {/* Profile Header */}
        <ProfileHeaderBanner
          profileData={data}
          headerOverride={data.publishedLayout.header}
          theme={theme}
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
              if (!restrictedOnly) onBackToDirectory();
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
          onOpenStudio={data.viewerIsOwner ? onOpenStudio : undefined}
        />

        {/* Configurable Profile Navigation */}
        <nav
          aria-label="Profile sections"
          className="flex items-center gap-1 overflow-x-auto border-b pb-1"
          style={{ borderColor: theme.borderColor }}
        >
          {visibleNav.map((nav) => {
            const active = activeTab === nav.key;
            return (
              <button
                key={nav.key}
                type="button"
                onClick={() => setActiveTab(nav.key)}
                className="relative shrink-0 rounded-lg px-3.5 py-2 text-[13px] font-medium transition-colors"
                style={{
                  color: active ? theme.textPrimary : theme.textMuted,
                  backgroundColor: active ? `${theme.accentColor}1E` : 'transparent',
                }}
              >
                {nav.label}
              </button>
            );
          })}
        </nav>

        {/* Active Tab Content */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {[...data.publishedLayout.sections]
              .filter((s) => s.visible)
              .sort((a, b) => a.order - b.order)
              .map((section) => (
                <section
                  key={section.id}
                  className={
                    section.paddingY === 'spacious'
                      ? 'py-4'
                      : section.paddingY === 'compact'
                      ? 'py-1'
                      : 'py-2'
                  }
                >
                  <div
                    className={`grid gap-4 ${
                      section.columns === 1
                        ? 'grid-cols-1'
                        : section.columns === 2
                        ? 'grid-cols-1 lg:grid-cols-2'
                        : 'grid-cols-1 lg:grid-cols-3'
                    }`}
                    style={{ gap: `${theme.sectionGapPx}px` }}
                  >
                    {[...section.widgets]
                      .sort((a, b) => a.order - b.order)
                      .map((widget) => (
                        <WidgetRenderer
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
              ))}
          </div>
        )}

        {activeTab === 'portfolio' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[220px] flex-1 max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
                <input
                  value={projQuery}
                  onChange={(e) => setProjQuery(e.target.value)}
                  placeholder="Search projects or stack…"
                  className="h-9 w-full rounded-lg border bg-transparent pl-9 pr-3 text-[13px] outline-none"
                  style={{ borderColor: theme.borderColor, color: theme.textPrimary }}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={projCategory}
                  onChange={(e) => setProjCategory(e.target.value)}
                  className="h-9 rounded-lg border bg-[#090B10] px-3 text-[12.5px] text-white"
                  style={{ borderColor: theme.borderColor }}
                >
                  <option value="all">All Categories</option>
                  {projectCategories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  value={projStatus}
                  onChange={(e) => setProjStatus(e.target.value)}
                  className="h-9 rounded-lg border bg-[#090B10] px-3 text-[12.5px] text-white"
                  style={{ borderColor: theme.borderColor }}
                >
                  <option value="all">All Statuses</option>
                  {projectStatuses.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            {filteredProjects.length === 0 ? (
              <div className="rounded-xl border p-8 text-center text-[13.5px]" style={{ borderColor: theme.borderColor, color: theme.textMuted }}>
                No public portfolio projects match these filters.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {filteredProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className="flex flex-col justify-between border p-5 transition-all hover:brightness-110"
                    style={{
                      backgroundColor: theme.cardBg,
                      borderColor: theme.borderColor,
                      borderRadius: `${theme.cardRadiusPx}px`,
                    }}
                  >
                    <div>
                      {proj.coverImageUrl && (
                        <img
                          src={sanitizeHttpUrl(proj.coverImageUrl)}
                          alt={proj.title}
                          referrerPolicy="no-referrer"
                          className="mb-4 h-44 w-full rounded-lg border object-cover"
                          style={{ borderColor: theme.borderColor }}
                        />
                      )}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 font-mono text-[11px]" style={{ color: theme.accentColor }}>
                            <span>{proj.category}</span>
                            <span>·</span>
                            <span>{proj.status}</span>
                          </div>
                          <h3 className="mt-1 text-[17px] font-semibold" style={{ color: theme.textPrimary }}>
                            {proj.title}
                          </h3>
                        </div>
                        {proj.pinned && <Pin className="h-4 w-4 shrink-0" style={{ color: theme.accentColor }} />}
                      </div>
                      <p className="mt-2 text-[13px] leading-relaxed" style={{ color: theme.textMuted }}>
                        {proj.description}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {proj.techTags.map((t) => (
                          <span
                            key={t}
                            className="rounded border px-2 py-0.5 font-mono text-[11px]"
                            style={{ borderColor: theme.borderColor, color: theme.textMuted }}
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3" style={{ borderColor: theme.borderColor }}>
                      <div className="flex items-center gap-3 text-[12px]">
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
                        className="text-[12.5px] font-medium hover:underline"
                        style={{ color: theme.accentColor }}
                      >
                        Case Study & Linked Assets →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'publications' && (
          <div className="grid gap-4 md:grid-cols-2">
            {ownerPublications.length === 0 ? (
              <div className="md:col-span-2 rounded-xl border p-8 text-center text-[13.5px]" style={{ borderColor: theme.borderColor, color: theme.textMuted }}>
                No Pendiv UI library publications attributed to @{data.profile.displayUsername} yet.
              </div>
            ) : (
              ownerPublications.map((pub) => (
                <button
                  key={pub.id}
                  type="button"
                  onClick={() => onOpenResource(pub)}
                  className="flex flex-col justify-between border p-5 text-left transition-colors hover:border-white/35"
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: theme.borderColor,
                    borderRadius: `${theme.cardRadiusPx}px`,
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] uppercase" style={{ color: theme.accentColor }}>
                        {pub.category} · {pub.framework}
                      </span>
                      <span className="font-mono text-[11px]" style={{ color: theme.textMuted }}>
                        {pub.version}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-[16px] font-semibold" style={{ color: theme.textPrimary }}>
                      {pub.title}
                    </h3>
                    <p className="mt-1.5 text-[13px]" style={{ color: theme.textMuted }}>
                      {pub.description}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between font-mono text-[11.5px] tabular-nums" style={{ color: theme.textMuted }}>
                    <span>{pub.downloads.toLocaleString()} downloads · {pub.views.toLocaleString()} views</span>
                    <span style={{ color: theme.accentColor }}>Open Resource →</span>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {activeTab === 'collections' && (
          <div className="grid gap-4 md:grid-cols-2">
            {data.collections.length === 0 ? (
              <div className="md:col-span-2 rounded-xl border p-8 text-center text-[13.5px]" style={{ borderColor: theme.borderColor, color: theme.textMuted }}>
                No public collections shared by this creator.
              </div>
            ) : (
              data.collections.map((col) => (
                <div
                  key={col.id}
                  className="border p-5"
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: theme.borderColor,
                    borderRadius: `${theme.cardRadiusPx}px`,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <FolderOpen className="h-4 w-4" style={{ color: col.accentColor || theme.accentColor }} />
                      <h3 className="text-[16px] font-semibold" style={{ color: theme.textPrimary }}>
                        {col.name}
                      </h3>
                    </div>
                    <span className="font-mono text-[11px]" style={{ color: theme.textMuted }}>
                      {col.collaborative ? 'Collaborative' : 'Public'}
                    </span>
                  </div>
                  <p className="mt-2 text-[13px]" style={{ color: theme.textMuted }}>
                    {col.description}
                  </p>
                  <div className="mt-3 font-mono text-[11.5px]" style={{ color: theme.textMuted }}>
                    {col.resourceIds.length} saved items · {col.savesCount} community saves
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'activity' && (
          <div className="space-y-2.5">
            {data.activity.length === 0 ? (
              <div className="rounded-xl border p-8 text-center text-[13.5px]" style={{ borderColor: theme.borderColor, color: theme.textMuted }}>
                No public activity available.
              </div>
            ) : (
              data.activity.map((act) => (
                <div
                  key={act.id}
                  className="flex flex-wrap items-center justify-between gap-3 border px-4 py-3"
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: theme.borderColor,
                    borderRadius: `${theme.cardRadiusPx}px`,
                  }}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10.5px] uppercase" style={{ color: theme.accentColor }}>
                        {act.category}
                      </span>
                      <span className="text-[13.5px] font-medium" style={{ color: theme.textPrimary }}>
                        {act.title}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[12.5px]" style={{ color: theme.textMuted }}>
                      {act.description}
                    </p>
                  </div>
                  <span className="font-mono text-[11px]" style={{ color: theme.textMuted }}>
                    {new Date(act.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'achievements' && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.badges.map((item) => (
              <div
                key={item.definition.id}
                className={`border p-4 ${item.unlocked ? '' : 'opacity-55'}`}
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: theme.borderColor,
                  borderRadius: `${theme.cardRadiusPx}px`,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-lg border"
                      style={{
                        borderColor: item.unlocked ? theme.accentColor : theme.borderColor,
                        backgroundColor: item.unlocked ? `${theme.accentColor}1A` : 'transparent',
                        color: item.unlocked ? theme.accentColor : theme.textMuted,
                      }}
                    >
                      {item.unlocked ? <Award className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                    </span>
                    <div>
                      <h4 className="text-[14px] font-semibold" style={{ color: theme.textPrimary }}>
                        {item.definition.name}
                      </h4>
                      <span className="font-mono text-[10.5px]" style={{ color: theme.accentColor }}>
                        {item.definition.rarity} · {item.definition.category}
                      </span>
                    </div>
                  </div>
                  {item.unlocked && <Check className="h-4 w-4 text-emerald-400" />}
                </div>
                <p className="mt-2.5 text-[12.5px]" style={{ color: theme.textMuted }}>
                  {item.definition.description}
                </p>
                <div className="mt-3">
                  <div className="mb-1 flex justify-between font-mono text-[10.5px]" style={{ color: theme.textMuted }}>
                    <span>{item.definition.criteriaLabel}</span>
                    <span>{item.percent}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${item.percent}%`, backgroundColor: theme.accentColor }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'about' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <WidgetRenderer
              widget={{
                id: 'about-tab-info',
                type: 'about',
                title: 'Professional Identity',
                visible: true,
                enabled: true,
                columnSpan: 2,
                order: 0,
                style: {},
                settings: {},
              }}
              profileData={data}
              theme={theme}
              publications={ownerPublications}
              onOpenProject={(p) => setSelectedProject(p)}
            />
            <WidgetRenderer
              widget={{
                id: 'about-tab-skills',
                type: 'skills',
                title: 'Skills & Endorsements',
                visible: true,
                enabled: true,
                columnSpan: 2,
                order: 1,
                style: {},
                settings: { showEndorseButton: true },
              }}
              profileData={data}
              theme={theme}
              publications={ownerPublications}
              onOpenProject={(p) => setSelectedProject(p)}
              onEndorseSkill={handleEndorseSkill}
            />
            <WidgetRenderer
              widget={{
                id: 'about-tab-exp',
                type: 'experience',
                title: 'Employment History',
                visible: true,
                enabled: true,
                columnSpan: 1,
                order: 2,
                style: {},
                settings: { maxItems: 10 },
              }}
              profileData={data}
              theme={theme}
              publications={ownerPublications}
              onOpenProject={(p) => setSelectedProject(p)}
            />
            <WidgetRenderer
              widget={{
                id: 'about-tab-edu',
                type: 'education',
                title: 'Education & Affiliations',
                visible: true,
                enabled: true,
                columnSpan: 1,
                order: 3,
                style: {},
                settings: { maxItems: 10 },
              }}
              profileData={data}
              theme={theme}
              publications={ownerPublications}
              onOpenProject={(p) => setSelectedProject(p)}
            />
          </div>
        )}
      </div>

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
