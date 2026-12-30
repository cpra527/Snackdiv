import {
  ArrowUpRight,
  Award,
  Briefcase,
  Check,
  Layers,
  Mail,
  MessageSquarePlus,
  Play,
  Rocket,
  Sparkles,
  ThumbsUp,
  UserCheck,
  Users,
} from 'lucide-react';
import type { ResourceItem } from '../../types/library';
import type {
  AuthorizedPublicProfile,
  PortfolioProject,
  ProfileLayoutVariant,
  ProfileThemeTokens,
  ProfileWidgetConfig,
} from '../../types/profile';
import { sanitizeHttpUrl } from '../../utils/profileSanitizer';

interface ProfileSectionRendererProps {
  widget: ProfileWidgetConfig;
  profileData: AuthorizedPublicProfile;
  layoutVariant?: ProfileLayoutVariant;
  theme: ProfileThemeTokens;
  publications: ResourceItem[];
  onOpenProject: (project: PortfolioProject) => void;
  onOpenPublication?: (resource: ResourceItem) => void;
  onEndorseSkill?: (skillId: string) => void;
  onOpenMessageModal?: (mode: 'message' | 'collaboration-invite') => void;
  onOpenTestimonialModal?: () => void;
  isSelectedInEditor?: boolean;
  onSelectInEditor?: () => void;
}

export function hasWidgetContent(
  widget: ProfileWidgetConfig,
  profileData: AuthorizedPublicProfile,
  publications: ResourceItem[]
): boolean {
  const {
    profile,
    identity,
    projects,
    integrations,
    collections,
    badges,
    testimonials,
    activity,
    publicStats,
    social,
    viewerIsOwner,
  } = profileData;

  switch (widget.type) {
    case 'about':
      return Boolean(
        profile.bio ||
          identity.experienceLevel ||
          identity.spokenLanguages.length > 0 ||
          identity.specializations.length > 0 ||
          identity.interests.length > 0
      );
    case 'featured-projects':
      return projects.length > 0;
    case 'publications':
      return publications.length > 0;
    case 'skills':
      return widget.settings.featuredOnly
        ? identity.skills.some((s) => s.featured)
        : identity.skills.length > 0;
    case 'tech-stack':
      return identity.programmingLanguages.length > 0 || identity.frameworksAndTech.length > 0;
    case 'badges':
      return badges.some((b) => b.unlocked && (!widget.settings.featuredOnly || b.featured));
    case 'statistics':
      return Object.keys(publicStats).length > 0;
    case 'social-links':
      return integrations.length > 0;
    case 'github':
      return integrations.some((i) => i.platform === 'github');
    case 'collections':
      return collections.length > 0;
    case 'experience':
      return identity.employmentHistory.length > 0;
    case 'education':
      return identity.education.length > 0;
    case 'testimonials':
      return testimonials.length > 0 || Boolean(social.canRecommend);
    case 'availability':
      return Boolean(
        identity.availability.headline ||
          identity.availability.engagementTypes.length > 0 ||
          identity.availability.responseTime
      );
    case 'activity':
      return activity.length > 0;
    case 'timeline':
      return identity.employmentHistory.length > 0 || projects.length > 0;
    case 'contact':
      return Boolean(social.canMessage && !viewerIsOwner);
    case 'custom-text':
      return Boolean(
        String(widget.settings.heading || '').trim() || String(widget.settings.body || '').trim()
      );
    case 'image-gallery': {
      const customImgs = Array.isArray(widget.settings.images) ? widget.settings.images : [];
      return customImgs.length > 0 || projects.some((p) => Boolean(p.coverImageUrl));
    }
    case 'video-showcase':
      return Boolean(sanitizeHttpUrl(widget.settings.videoUrl));
    case 'repository-showcase':
      return projects.some((p) => Boolean(p.repoUrl));
    default:
      return false;
  }
}

export function ProfileSectionRenderer({
  widget,
  profileData,
  layoutVariant = 'classic',
  theme,
  publications,
  onOpenProject,
  onOpenPublication,
  onEndorseSkill,
  onOpenMessageModal,
  onOpenTestimonialModal,
  isSelectedInEditor = false,
  onSelectInEditor,
}: ProfileSectionRendererProps) {
  if (!widget.enabled || (!widget.visible && !onSelectInEditor)) return null;
  if (!onSelectInEditor && !hasWidgetContent(widget, profileData, publications)) return null;

  const {
    profile,
    identity,
    projects,
    integrations,
    collections,
    badges,
    testimonials,
    activity,
    publicStats,
    endorsementCounts,
    social,
  } = profileData;

  const textColor = widget.style.textColor || theme.textPrimary;
  const accentColor = widget.style.accentColor || theme.accentColor;
  const borderColor = widget.style.borderColor || theme.borderColor;
  const alignClass = widget.style.alignment === 'center' ? 'text-center' : 'text-left';

  const spanClass =
    layoutVariant === 'minimal'
      ? 'lg:col-span-1'
      : widget.columnSpan === 3
      ? 'lg:col-span-3'
      : widget.columnSpan === 2
      ? 'lg:col-span-2'
      : 'lg:col-span-1';

  const renderBadgeIcon = (iconName: string) => {
    switch (iconName) {
      case 'Rocket':
        return <Rocket className="h-4 w-4" />;
      case 'Sparkles':
        return <Sparkles className="h-4 w-4" />;
      case 'Layers':
        return <Layers className="h-4 w-4" />;
      case 'Briefcase':
        return <Briefcase className="h-4 w-4" />;
      case 'Users':
        return <Users className="h-4 w-4" />;
      case 'UserCheck':
        return <UserCheck className="h-4 w-4" />;
      default:
        return <Award className="h-4 w-4" />;
    }
  };

  const renderBody = () => {
    switch (widget.type) {
      case 'about':
        return (
          <div className="space-y-4">
            {profile.bio && (
              <p className="max-w-[65ch] text-[14.5px] leading-[1.7]" style={{ color: theme.textMuted }}>
                {profile.bio}
              </p>
            )}
            {(identity.experienceLevel ||
              identity.spokenLanguages.length > 0 ||
              identity.specializations.length > 0 ||
              identity.interests.length > 0) && (
              <dl
                className={`grid gap-x-8 gap-y-3 text-[13px] sm:grid-cols-2 ${
                  profile.bio ? 'border-t pt-4' : ''
                }`}
                style={{ borderColor }}
              >
                {identity.experienceLevel && (
                  <div>
                    <dt className="text-[12px] font-medium" style={{ color: theme.textMuted }}>
                      Experience Level
                    </dt>
                    <dd className="mt-0.5 font-medium" style={{ color: textColor }}>
                      {identity.experienceLevel}
                    </dd>
                  </div>
                )}
                {identity.spokenLanguages.length > 0 && (
                  <div>
                    <dt className="text-[12px] font-medium" style={{ color: theme.textMuted }}>
                      Languages
                    </dt>
                    <dd className="mt-0.5 font-medium" style={{ color: textColor }}>
                      {identity.spokenLanguages.join(' · ')}
                    </dd>
                  </div>
                )}
                {identity.specializations.length > 0 && (
                  <div className="sm:col-span-2">
                    <dt className="text-[12px] font-medium" style={{ color: theme.textMuted }}>
                      Specializations
                    </dt>
                    <dd className="mt-0.5 font-medium" style={{ color: textColor }}>
                      {identity.specializations.join(' · ')}
                    </dd>
                  </div>
                )}
                {identity.interests.length > 0 && (
                  <div className="sm:col-span-2">
                    <dt className="text-[12px] font-medium" style={{ color: theme.textMuted }}>
                      Focus Areas
                    </dt>
                    <dd className="mt-0.5" style={{ color: theme.textMuted }}>
                      {identity.interests.join(' · ')}
                    </dd>
                  </div>
                )}
              </dl>
            )}
          </div>
        );

      case 'featured-projects': {
        const maxItems = Number(widget.settings.maxItems) || 4;
        const list = projects.slice(0, maxItems);
        if (list.length === 0) {
          return (
            <p className="text-[13.5px]" style={{ color: theme.textMuted }}>
              No public portfolio projects published yet.
            </p>
          );
        }

        if (layoutVariant === 'minimal') {
          return (
            <div className="divide-y border-t" style={{ borderColor }}>
              {list.map((proj) => (
                <button
                  key={proj.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenProject(proj);
                  }}
                  className="group flex w-full flex-col justify-between gap-2 py-5 text-left transition-opacity hover:opacity-80 sm:flex-row sm:items-baseline"
                  style={{ borderColor }}
                >
                  <div className="min-w-0 max-w-xl">
                    <div className="font-mono text-[11px]" style={{ color: accentColor }}>
                      {proj.category} · {proj.status}
                    </div>
                    <h4
                      className="mt-1 text-[17px] font-semibold tracking-[-0.015em]"
                      style={{ color: textColor, fontFamily: theme.fontHeading }}
                    >
                      {proj.title}
                    </h4>
                    <p className="mt-1 text-[13.5px] leading-[1.6]" style={{ color: theme.textMuted }}>
                      {proj.description}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 font-mono text-[11.5px]" style={{ color: accentColor }}>
                    <span>Case Study</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </div>
                </button>
              ))}
            </div>
          );
        }

        return (
          <div className="grid gap-6 sm:grid-cols-2">
            {list.map((proj, index) => (
              <article
                key={proj.id}
                className={`group flex flex-col justify-between overflow-hidden border transition-colors hover:border-[#343434] ${
                  layoutVariant === 'magazine' && index === 0 ? 'sm:col-span-2' : ''
                }`}
                style={{
                  borderColor,
                  backgroundColor: theme.surfaceBg,
                  borderRadius: `${theme.cardRadiusPx}px`,
                }}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenProject(proj);
                  }}
                  className="flex h-full flex-col justify-between text-left"
                >
                  <div>
                    {proj.coverImageUrl ? (
                      <div
                        className={`${
                          layoutVariant === 'magazine' && index === 0 ? 'aspect-[21/9]' : 'aspect-[16/10]'
                        } w-full overflow-hidden border-b`}
                        style={{ borderColor }}
                      >
                        <img
                          src={sanitizeHttpUrl(proj.coverImageUrl)}
                          alt={proj.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div
                        className={`flex ${
                          layoutVariant === 'magazine' && index === 0 ? 'aspect-[21/7]' : 'aspect-[16/7]'
                        } items-end border-b px-5 pb-4`}
                        style={{
                          borderColor,
                          backgroundColor: theme.cardBg,
                        }}
                      >
                        <span className="font-mono text-[11.5px] font-medium" style={{ color: accentColor }}>
                          {proj.category}
                        </span>
                      </div>
                    )}
                    <div className="p-5">
                      <div className="flex items-center justify-between gap-2 text-[11.5px]" style={{ color: theme.textMuted }}>
                        <span>
                          {proj.category} · {proj.status}
                        </span>
                        {proj.pinned && (
                          <span className="font-mono text-[10.5px]" style={{ color: accentColor }}>
                            Pinned
                          </span>
                        )}
                      </div>
                      <h4
                        className={`mt-1.5 font-semibold tracking-[-0.015em] ${
                          layoutVariant === 'magazine' && index === 0 ? 'text-[21px]' : 'text-[17px]'
                        }`}
                        style={{ color: textColor, fontFamily: theme.fontHeading }}
                      >
                        {proj.title}
                      </h4>
                      <p className="mt-1.5 line-clamp-2 text-[13px] leading-[1.6]" style={{ color: theme.textMuted }}>
                        {proj.description}
                      </p>
                    </div>
                  </div>
                  <div
                    className="flex items-center justify-between border-t px-5 py-3 text-[12px]"
                    style={{ borderColor, color: theme.textMuted }}
                  >
                    <span className="truncate font-mono text-[11px]">
                      {proj.techTags.slice(0, 3).join(' · ')}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-medium" style={{ color: accentColor }}>
                      Case Study <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              </article>
            ))}
          </div>
        );
      }

      case 'publications': {
        const maxItems = Number(widget.settings.maxItems) || 4;
        const list = publications.slice(0, maxItems);
        if (list.length === 0) {
          return (
            <p className="text-[13.5px]" style={{ color: theme.textMuted }}>
              No Pendiv publications linked yet.
            </p>
          );
        }
        return (
          <div className="divide-y border-t" style={{ borderColor }}>
            {list.map((pub) => (
              <button
                key={pub.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenPublication?.(pub);
                }}
                className="group flex w-full items-baseline justify-between gap-4 py-3.5 text-left transition-opacity hover:opacity-80"
                style={{ borderColor }}
              >
                <div className="min-w-0">
                  <div className="text-[14.5px] font-medium" style={{ color: textColor }}>
                    {pub.title}
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[12.5px]" style={{ color: theme.textMuted }}>
                    {pub.description}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3 font-mono text-[11.5px] tabular-nums" style={{ color: theme.textMuted }}>
                  <span className="hidden sm:inline">{pub.framework}</span>
                  <span>{pub.downloads.toLocaleString()} dl</span>
                  <ArrowUpRight className="h-3.5 w-3.5" style={{ color: accentColor }} />
                </div>
              </button>
            ))}
          </div>
        );
      }

      case 'skills': {
        const skills = widget.settings.featuredOnly
          ? identity.skills.filter((s) => s.featured)
          : identity.skills;
        if (skills.length === 0) {
          return (
            <p className="text-[13.5px]" style={{ color: theme.textMuted }}>
              No skills configured yet.
            </p>
          );
        }
        const pctByLevel: Record<string, number> = {
          Beginner: 32,
          Intermediate: 58,
          Advanced: 82,
          Expert: 96,
        };
        return (
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {skills.map((skill) => {
              const endorseInfo = endorsementCounts[skill.id] ?? { count: 0, endorsedByViewer: false };
              return (
                <div key={skill.id} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[13.5px] font-medium" style={{ color: textColor }}>
                        {skill.name}
                      </span>
                      <span className="text-[11.5px]" style={{ color: theme.textMuted }}>
                        {skill.proficiency}
                      </span>
                    </div>
                    {social.canEndorse && onEndorseSkill ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEndorseSkill(skill.id);
                        }}
                        className="inline-flex items-center gap-1 font-mono text-[11px] underline-offset-4 hover:underline"
                        style={{
                          color: endorseInfo.endorsedByViewer ? accentColor : theme.textMuted,
                        }}
                      >
                        <ThumbsUp className="h-3 w-3" />
                        <span className="tabular-nums">{endorseInfo.count}</span>
                      </button>
                    ) : (
                      <span className="font-mono text-[11px] tabular-nums" style={{ color: theme.textMuted }}>
                        {endorseInfo.count} endorsed
                      </span>
                    )}
                  </div>
                  <div className="h-[2px] w-full overflow-hidden" style={{ backgroundColor: borderColor }}>
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${pctByLevel[skill.proficiency] ?? 75}%`,
                        backgroundColor: accentColor,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        );
      }

      case 'tech-stack':
        return (
          <dl className="space-y-3 text-[13px]">
            {identity.programmingLanguages.length > 0 && (
              <div>
                <dt className="text-[12px] font-medium" style={{ color: theme.textMuted }}>
                  Languages
                </dt>
                <dd className="mt-1 font-mono text-[12.5px] leading-relaxed" style={{ color: textColor }}>
                  {identity.programmingLanguages.join(' · ')}
                </dd>
              </div>
            )}
            {identity.frameworksAndTech.length > 0 && (
              <div className="border-t pt-3" style={{ borderColor }}>
                <dt className="text-[12px] font-medium" style={{ color: theme.textMuted }}>
                  Frameworks & Systems
                </dt>
                <dd className="mt-1 font-mono text-[12.5px] leading-relaxed" style={{ color: textColor }}>
                  {identity.frameworksAndTech.join(' · ')}
                </dd>
              </div>
            )}
          </dl>
        );

      case 'badges': {
        const unlocked = badges.filter((b) => b.unlocked);
        const list = widget.settings.featuredOnly ? unlocked.filter((b) => b.featured) : unlocked;
        if (list.length === 0) {
          return (
            <p className="text-[13.5px]" style={{ color: theme.textMuted }}>
              No achievements unlocked yet.
            </p>
          );
        }
        return (
          <div className="divide-y border-t" style={{ borderColor }}>
            {list.slice(0, Number(widget.settings.maxItems) || 6).map((item) => (
              <div key={item.definition.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span style={{ color: accentColor }}>{renderBadgeIcon(item.definition.iconName)}</span>
                  <span className="truncate text-[13px] font-medium" style={{ color: textColor }}>
                    {item.definition.name}
                  </span>
                </div>
                <span className="shrink-0 font-mono text-[11px]" style={{ color: theme.textMuted }}>
                  {item.definition.rarity}
                </span>
              </div>
            ))}
          </div>
        );
      }

      case 'statistics': {
        const entries: Array<{ label: string; value: number }> = [];
        if (publicStats.followersCount !== undefined)
          entries.push({ label: 'Followers', value: publicStats.followersCount });
        if (publicStats.profileViews !== undefined)
          entries.push({ label: 'Profile Views', value: publicStats.profileViews });
        if (publicStats.projectsCount !== undefined)
          entries.push({ label: 'Projects', value: publicStats.projectsCount });
        if (publicStats.publicationsCount !== undefined)
          entries.push({ label: 'Publications', value: publicStats.publicationsCount });
        if (publicStats.totalDownloads !== undefined)
          entries.push({ label: 'Downloads', value: publicStats.totalDownloads });
        if (publicStats.collectionSaves !== undefined)
          entries.push({ label: 'Collection Saves', value: publicStats.collectionSaves });

        if (entries.length === 0) {
          return (
            <p className="text-[13px]" style={{ color: theme.textMuted }}>
              Statistics are set to private.
            </p>
          );
        }
        return (
          <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
            {entries.slice(0, 6).map((stat) => (
              <div key={stat.label}>
                <div className="font-mono text-[24px] font-semibold tracking-tight tabular-nums" style={{ color: textColor }}>
                  {stat.value.toLocaleString()}
                </div>
                <div className="mt-0.5 text-[12px]" style={{ color: theme.textMuted }}>
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        );
      }

      case 'social-links':
        return integrations.length === 0 ? (
          <p className="text-[13px]" style={{ color: theme.textMuted }}>
            No external links added.
          </p>
        ) : (
          <div className="divide-y border-t" style={{ borderColor }}>
            {integrations.map((link) => (
              <a
                key={link.id}
                href={sanitizeHttpUrl(link.url) || '#'}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="group flex items-center justify-between gap-3 py-2.5 text-[13px] transition-opacity hover:opacity-80"
                style={{ borderColor, color: textColor }}
              >
                <span className="font-medium">{link.label}</span>
                <span className="flex items-center gap-1.5 font-mono text-[11.5px]" style={{ color: theme.textMuted }}>
                  <span className="truncate max-w-[160px]">{link.handle}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" style={{ color: accentColor }} />
                </span>
              </a>
            ))}
          </div>
        );

      case 'github': {
        const gh = integrations.find((i) => i.platform === 'github');
        if (!gh) {
          return (
            <p className="text-[13px]" style={{ color: theme.textMuted }}>
              GitHub is not linked yet.
            </p>
          );
        }
        return (
          <div className="space-y-2.5 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="font-mono font-medium" style={{ color: textColor }}>
                {gh.handle || `@${profile.username}`}
              </span>
              {gh.connected && (
                <span className="inline-flex items-center gap-1 font-mono text-[11px]" style={{ color: accentColor }}>
                  <Check className="h-3 w-3" /> Linked
                </span>
              )}
            </div>
            {gh.metadata?.featuredRepo && (
              <p className="font-mono text-[12px]" style={{ color: theme.textMuted }}>
                Featured: {gh.metadata.featuredRepo}
              </p>
            )}
            <div className="flex items-center justify-between pt-1 text-[12px]" style={{ color: theme.textMuted }}>
              <span className="tabular-nums">
                {gh.metadata?.reposCount ?? projects.filter((p) => Boolean(p.repoUrl)).length} repositories
              </span>
              <a
                href={sanitizeHttpUrl(gh.url) || '#'}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 font-medium hover:underline"
                style={{ color: accentColor }}
              >
                GitHub <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        );
      }

      case 'collections':
        return collections.length === 0 ? (
          <p className="text-[13px]" style={{ color: theme.textMuted }}>
            No public collections shared.
          </p>
        ) : (
          <div className="divide-y border-t" style={{ borderColor }}>
            {collections.slice(0, Number(widget.settings.maxItems) || 4).map((col) => (
              <div key={col.id} className="flex items-baseline justify-between gap-4 py-3" style={{ borderColor }}>
                <div className="min-w-0">
                  <div className="text-[14px] font-medium" style={{ color: textColor }}>
                    {col.name}
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[12.5px]" style={{ color: theme.textMuted }}>
                    {col.description}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11.5px] tabular-nums" style={{ color: theme.textMuted }}>
                  {col.resourceIds.length} items
                </span>
              </div>
            ))}
          </div>
        );

      case 'experience':
        return identity.employmentHistory.length === 0 ? (
          <p className="text-[13px]" style={{ color: theme.textMuted }}>
            No employment history listed yet.
          </p>
        ) : (
          <div className="divide-y border-t" style={{ borderColor }}>
            {identity.employmentHistory.slice(0, Number(widget.settings.maxItems) || 4).map((emp) => (
              <div
                key={emp.id}
                className="flex flex-col gap-1 py-4 sm:flex-row sm:gap-6"
                style={{ borderColor }}
              >
                <div className="w-36 shrink-0 font-mono text-[11.5px] tabular-nums" style={{ color: theme.textMuted }}>
                  {emp.startDate} — {emp.current ? 'Present' : emp.endDate}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[14.5px] font-medium" style={{ color: textColor }}>
                    {emp.role} · {emp.organization}
                  </div>
                  {emp.summary && (
                    <p className="mt-1 text-[13px] leading-[1.6]" style={{ color: theme.textMuted }}>
                      {emp.summary}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        );

      case 'education':
        return identity.education.length === 0 ? (
          <p className="text-[13px]" style={{ color: theme.textMuted }}>
            No education entries listed.
          </p>
        ) : (
          <div className="divide-y border-t" style={{ borderColor }}>
            {identity.education.slice(0, Number(widget.settings.maxItems) || 3).map((edu) => (
              <div key={edu.id} className="py-3" style={{ borderColor }}>
                <div className="text-[13.5px] font-medium" style={{ color: textColor }}>
                  {edu.institution}
                </div>
                <div className="mt-0.5 text-[12.5px]" style={{ color: theme.textMuted }}>
                  {edu.degree} in {edu.field} ·{' '}
                  <span className="font-mono text-[11.5px] tabular-nums">
                    {edu.startDate}–{edu.current ? 'Present' : edu.endDate}
                  </span>
                </div>
              </div>
            ))}
          </div>
        );

      case 'testimonials':
        return (
          <div className="space-y-5">
            {testimonials.length === 0 ? (
              <p className="text-[13.5px]" style={{ color: theme.textMuted }}>
                No recommendations published yet.
              </p>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2">
                {testimonials.slice(0, 4).map((t) => (
                  <blockquote key={t.id} className="space-y-2 border-t pt-4" style={{ borderColor }}>
                    <p className="text-[14px] leading-[1.65]" style={{ color: textColor }}>
                      “{t.text}”
                    </p>
                    <footer className="text-[12px]" style={{ color: theme.textMuted }}>
                      <span className="font-medium" style={{ color: textColor }}>
                        {t.authorName}
                      </span>{' '}
                      · {t.relationship}
                    </footer>
                  </blockquote>
                ))}
              </div>
            )}
            {social.canRecommend && onOpenTestimonialModal && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenTestimonialModal();
                }}
                className="inline-flex items-center gap-1.5 text-[12.5px] font-medium underline-offset-4 hover:underline"
                style={{ color: accentColor }}
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                Write a recommendation
              </button>
            )}
          </div>
        );

      case 'availability': {
        const modeLabel: Record<string, string> = {
          open: 'Open to Collaborations',
          selective: 'Selective Availability',
          booked: 'Currently Booked',
          'not-looking': 'Not Taking New Projects',
        };
        return (
          <div className="space-y-2.5 text-[13px]">
            <div className="font-medium" style={{ color: accentColor }}>
              {modeLabel[identity.availability.mode] || identity.availability.mode}
            </div>
            <p className="leading-[1.6]" style={{ color: textColor }}>
              {identity.availability.headline}
            </p>
            {identity.availability.engagementTypes.length > 0 && (
              <p className="text-[12.5px]" style={{ color: theme.textMuted }}>
                {identity.availability.engagementTypes.join(' · ')}
              </p>
            )}
            {identity.availability.responseTime && (
              <p className="font-mono text-[11.5px]" style={{ color: theme.textMuted }}>
                {identity.availability.responseTime}
              </p>
            )}
          </div>
        );
      }

      case 'activity':
        return activity.length === 0 ? (
          <p className="text-[13px]" style={{ color: theme.textMuted }}>
            No public activity recorded.
          </p>
        ) : (
          <div className="divide-y border-t" style={{ borderColor }}>
            {activity.slice(0, Number(widget.settings.maxItems) || 5).map((act) => (
              <div key={act.id} className="flex items-baseline justify-between gap-4 py-2.5" style={{ borderColor }}>
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium" style={{ color: textColor }}>
                    {act.title}
                  </div>
                  <div className="truncate text-[12px]" style={{ color: theme.textMuted }}>
                    {act.description}
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[11px] tabular-nums" style={{ color: theme.textMuted }}>
                  {new Date(act.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </span>
              </div>
            ))}
          </div>
        );

      case 'timeline': {
        const items = [
          ...identity.employmentHistory.map((e) => ({
            id: e.id,
            date: e.startDate,
            title: `${e.role} at ${e.organization}`,
            sub: e.summary,
          })),
          ...projects.map((p) => ({
            id: p.id,
            date: p.startDate || p.createdAt.slice(0, 7),
            title: `Shipped ${p.title}`,
            sub: p.description,
          })),
        ].slice(0, Number(widget.settings.maxItems) || 6);
        return items.length === 0 ? (
          <p className="text-[13px]" style={{ color: theme.textMuted }}>
            Timeline has no entries yet.
          </p>
        ) : (
          <div className="divide-y border-t" style={{ borderColor }}>
            {items.map((item) => (
              <div key={item.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:gap-5" style={{ borderColor }}>
                <span className="w-24 shrink-0 font-mono text-[11.5px] tabular-nums" style={{ color: accentColor }}>
                  {item.date || '—'}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-medium" style={{ color: textColor }}>
                    {item.title}
                  </div>
                  <div className="line-clamp-1 text-[12.5px]" style={{ color: theme.textMuted }}>
                    {item.sub}
                  </div>
                </div>
              </div>
            ))}
          </div>
        );
      }

      case 'contact':
        return (
          <div className="space-y-3.5">
            <p className="text-[13.5px] leading-[1.6]" style={{ color: theme.textMuted }}>
              {String(
                widget.settings.headline ||
                  'Reach out directly for design systems, product engineering, or collaborations.'
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!social.canMessage && !profileData.viewerIsOwner}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenMessageModal?.('message');
                }}
                className="inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold transition-opacity disabled:opacity-45"
                style={{
                  backgroundColor: theme.buttonBg,
                  color: theme.buttonText,
                  borderRadius: `${theme.buttonRadiusPx}px`,
                }}
              >
                <Mail className="h-3.5 w-3.5" />
                {String(widget.settings.ctaLabel || 'Message')}
              </button>
              <button
                type="button"
                disabled={!social.canMessage && !profileData.viewerIsOwner}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenMessageModal?.('collaboration-invite');
                }}
                className="inline-flex h-9 items-center gap-1.5 border px-3.5 text-[12.5px] font-medium transition-colors disabled:opacity-45"
                style={{
                  borderColor,
                  color: textColor,
                  borderRadius: `${theme.buttonRadiusPx}px`,
                }}
              >
                Invite to collaborate
              </button>
            </div>
          </div>
        );

      case 'custom-text':
        return (
          <div className="space-y-2">
            {Boolean(widget.settings.heading) && (
              <h4 className="text-[16px] font-semibold" style={{ color: textColor }}>
                {String(widget.settings.heading)}
              </h4>
            )}
            <p className="max-w-[65ch] whitespace-pre-line text-[14px] leading-[1.7]" style={{ color: theme.textMuted }}>
              {String(widget.settings.body || 'Editorial note or statement.')}
            </p>
          </div>
        );

      case 'image-gallery': {
        const customImgs = Array.isArray(widget.settings.images)
          ? (widget.settings.images as Array<{ url: string; caption: string }>)
          : [];
        const fallbackImgs = projects
          .filter((p) => Boolean(p.coverImageUrl))
          .map((p) => ({ url: p.coverImageUrl, caption: p.title }));
        const gallery = [...customImgs, ...fallbackImgs].slice(0, 6);
        if (gallery.length === 0) {
          return (
            <p className="text-[13px]" style={{ color: theme.textMuted }}>
              No gallery imagery added yet.
            </p>
          );
        }
        return (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {gallery.map((img, i) => (
              <figure
                key={`${img.url}-${i}`}
                className="overflow-hidden border"
                style={{ borderColor, borderRadius: `${theme.cardRadiusPx}px` }}
              >
                <img
                  src={sanitizeHttpUrl(img.url)}
                  alt={img.caption || 'Gallery item'}
                  referrerPolicy="no-referrer"
                  className="aspect-[4/3] w-full object-cover"
                />
                {img.caption && (
                  <figcaption className="truncate px-2.5 py-1.5 text-[11.5px]" style={{ color: theme.textMuted }}>
                    {img.caption}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        );
      }

      case 'video-showcase': {
        const videoUrl = sanitizeHttpUrl(widget.settings.videoUrl);
        return (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-[14px] font-medium" style={{ color: textColor }}>
              <Play className="h-4 w-4" style={{ color: accentColor }} />
              <span>{String(widget.settings.title || 'Product Demo Walkthrough')}</span>
            </div>
            <p className="text-[13px]" style={{ color: theme.textMuted }}>
              {String(widget.settings.caption || 'Interactive reel & engineering walkthrough')}
            </p>
            {videoUrl ? (
              <a
                href={videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium hover:underline"
                style={{ color: accentColor }}
              >
                Watch Demo Reel <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            ) : (
              <p className="text-[12.5px]" style={{ color: theme.textMuted }}>
                Add a demo reel URL in Edit Profile to link a walkthrough.
              </p>
            )}
          </div>
        );
      }

      case 'repository-showcase': {
        const repos = projects
          .filter((p) => Boolean(p.repoUrl))
          .slice(0, Number(widget.settings.maxItems) || 3);
        if (repos.length === 0) {
          return (
            <p className="text-[13px]" style={{ color: theme.textMuted }}>
              No public repositories linked on projects yet.
            </p>
          );
        }
        return (
          <div className="divide-y border-t" style={{ borderColor }}>
            {repos.map((repo) => (
              <a
                key={repo.id}
                href={sanitizeHttpUrl(repo.repoUrl) || '#'}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="group flex items-baseline justify-between gap-3 py-2.5 transition-opacity hover:opacity-80"
                style={{ borderColor }}
              >
                <div className="min-w-0">
                  <div className="truncate font-mono text-[13px] font-medium" style={{ color: textColor }}>
                    {repo.title}
                  </div>
                  <div className="truncate text-[12px]" style={{ color: theme.textMuted }}>
                    {repo.techTags.slice(0, 3).join(' · ')}
                  </div>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" style={{ color: accentColor }} />
              </a>
            ))}
          </div>
        );
      }
    }
  };

  return (
    <div
      onClick={onSelectInEditor}
      className={`${spanClass} ${alignClass} relative transition-all ${
        onSelectInEditor ? 'cursor-pointer rounded-lg p-2 -m-2 hover:bg-white/[0.02]' : ''
      } ${isSelectedInEditor ? 'ring-1' : ''} ${!widget.visible ? 'opacity-45' : ''}`}
      style={{
        fontFamily: theme.fontBody,
        ['--tw-ring-color' as string]: isSelectedInEditor ? accentColor : undefined,
      }}
    >
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3
          className="text-[13px] font-semibold tracking-[-0.01em]"
          style={{ color: theme.textMuted }}
        >
          {widget.title}
        </h3>
        {!widget.visible && (
          <span className="font-mono text-[10.5px]" style={{ color: theme.textMuted }}>
            Hidden
          </span>
        )}
      </div>
      {renderBody()}
    </div>
  );
}
