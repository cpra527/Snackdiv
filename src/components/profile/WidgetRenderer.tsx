import {
  Award,
  Briefcase,
  Calendar,
  Check,
  Code2,
  ExternalLink,
  FolderOpen,
  GitBranch,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  Mail,
  MessageSquarePlus,
  Pin,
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
  ProfileThemeTokens,
  ProfileWidgetConfig,
} from '../../types/profile';
import { sanitizeHttpUrl } from '../../utils/profileSanitizer';

interface WidgetRendererProps {
  widget: ProfileWidgetConfig;
  profileData: AuthorizedPublicProfile;
  theme: ProfileThemeTokens;
  publications: ResourceItem[];
  onOpenProject: (project: PortfolioProject) => void;
  onOpenPublication?: (resource: ResourceItem) => void;
  onEndorseSkill?: (skillId: string) => void;
  onOpenMessageModal?: (mode: 'message' | 'collaboration-invite') => void;
  onOpenTestimonialModal?: () => void;
  isStudioSelected?: boolean;
  onStudioSelect?: () => void;
}

const RARITY_COLOR: Record<string, string> = {
  Common: '#94A3B8',
  Uncommon: '#34D399',
  Rare: '#60A5FA',
  Epic: '#A78BFA',
  Legendary: '#FBBF24',
};

export function WidgetRenderer({
  widget,
  profileData,
  theme,
  publications,
  onOpenProject,
  onOpenPublication,
  onEndorseSkill,
  onOpenMessageModal,
  onOpenTestimonialModal,
  isStudioSelected,
  onStudioSelect,
}: WidgetRendererProps) {
  if (!widget.enabled || (!widget.visible && !onStudioSelect)) return null;

  const { profile, identity, projects, integrations, collections, badges, testimonials, activity, publicStats, endorsementCounts, social } =
    profileData;

  const cardBg = widget.style.backgroundColor || theme.cardBg;
  const textColor = widget.style.textColor || theme.textPrimary;
  const accentColor = widget.style.accentColor || theme.accentColor;
  const borderColor = widget.style.borderColor || theme.borderColor;
  const radius = widget.style.borderRadiusPx ?? theme.cardRadiusPx;
  const pad = widget.style.paddingPx ?? theme.cardPaddingPx;
  const alignClass = widget.style.alignment === 'center' ? 'text-center' : 'text-left';

  const variantStyle =
    widget.style.cardVariant === 'minimal'
      ? { backgroundColor: 'transparent', borderColor: 'transparent' }
      : widget.style.cardVariant === 'glass'
      ? { backgroundColor: 'rgba(255,255,255,0.03)', backdropFilter: 'blur(10px)', borderColor }
      : widget.style.cardVariant === 'elevated'
      ? { backgroundColor: cardBg, borderColor, boxShadow: '0 16px 36px -18px rgba(0,0,0,0.65)' }
      : { backgroundColor: cardBg, borderColor };

  const spanClass =
    widget.columnSpan === 3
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
          <div className="space-y-3.5">
            <p className="text-[13.5px] leading-relaxed" style={{ color: theme.textMuted }}>
              {profile.bio || 'No biography added yet.'}
            </p>
            {identity.specializations.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {identity.specializations.map((spec) => (
                  <span
                    key={spec}
                    className="rounded-md border px-2 py-0.5 text-[11.5px] font-medium"
                    style={{ borderColor: `${accentColor}45`, color: textColor, backgroundColor: `${accentColor}14` }}
                  >
                    {spec}
                  </span>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1 text-[12px]" style={{ color: theme.textMuted }}>
              <span>Level: <strong style={{ color: textColor }}>{identity.experienceLevel}</strong></span>
              {identity.spokenLanguages.length > 0 && (
                <span>Languages: <strong style={{ color: textColor }}>{identity.spokenLanguages.join(', ')}</strong></span>
              )}
              {identity.interests.length > 0 && (
                <span>Interests: <strong style={{ color: textColor }}>{identity.interests.slice(0, 3).join(', ')}</strong></span>
              )}
            </div>
          </div>
        );

      case 'featured-projects': {
        const maxItems = Number(widget.settings.maxItems) || 4;
        const list = projects.slice(0, maxItems);
        if (list.length === 0) {
          return <p className="text-[13px]" style={{ color: theme.textMuted }}>No public portfolio projects published yet.</p>;
        }
        return (
          <div className="grid gap-3 sm:grid-cols-2">
            {list.map((proj) => (
              <button
                key={proj.id}
                type="button"
                onClick={() => onOpenProject(proj)}
                className="group flex flex-col justify-between rounded-xl border p-4 text-left transition-all hover:brightness-110"
                style={{ borderColor, backgroundColor: theme.surfaceBg }}
              >
                <div>
                  {proj.coverImageUrl && (
                    <div className="mb-3 h-32 w-full overflow-hidden rounded-lg border" style={{ borderColor }}>
                      <img
                        src={proj.coverImageUrl}
                        alt={proj.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-[14.5px] font-semibold" style={{ color: textColor }}>
                      {proj.title}
                    </h4>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {proj.pinned && <Pin className="h-3.5 w-3.5" style={{ color: accentColor }} />}
                      <span
                        className="rounded px-1.5 py-0.5 font-mono text-[10.5px]"
                        style={{ backgroundColor: `${accentColor}1E`, color: accentColor }}
                      >
                        {proj.status}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[12.5px]" style={{ color: theme.textMuted }}>
                    {proj.description}
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px]" style={{ color: theme.textMuted }}>
                  <span className="truncate">{proj.techTags.slice(0, 3).join(' · ')}</span>
                  <span className="font-medium" style={{ color: accentColor }}>
                    Inspect →
                  </span>
                </div>
              </button>
            ))}
          </div>
        );
      }

      case 'publications': {
        const maxItems = Number(widget.settings.maxItems) || 4;
        const list = publications.slice(0, maxItems);
        if (list.length === 0) {
          return <p className="text-[13px]" style={{ color: theme.textMuted }}>No Pendiv UI publications linked yet.</p>;
        }
        return (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {list.map((pub) => (
              <button
                key={pub.id}
                type="button"
                onClick={() => onOpenPublication?.(pub)}
                className="flex flex-col justify-between rounded-lg border p-3 text-left transition-colors hover:border-white/30"
                style={{ borderColor, backgroundColor: theme.surfaceBg }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-medium" style={{ color: textColor }}>
                      {pub.title}
                    </span>
                    <span className="font-mono text-[10.5px]" style={{ color: accentColor }}>
                      {pub.framework}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[12px]" style={{ color: theme.textMuted }}>
                    {pub.description}
                  </p>
                </div>
                <div className="mt-2.5 flex items-center gap-3 font-mono text-[11px] tabular-nums" style={{ color: theme.textMuted }}>
                  <span>{pub.downloads.toLocaleString()} downloads</span>
                  <span>·</span>
                  <span>{pub.license}</span>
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
          return <p className="text-[13px]" style={{ color: theme.textMuted }}>No skills configured yet.</p>;
        }
        const pctByLevel: Record<string, number> = {
          Beginner: 32,
          Intermediate: 58,
          Advanced: 82,
          Expert: 96,
        };
        return (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {skills.map((skill) => {
              const endorseInfo = endorsementCounts[skill.id] ?? { count: 0, endorsedByViewer: false };
              return (
                <div
                  key={skill.id}
                  className="rounded-lg border p-3"
                  style={{ borderColor, backgroundColor: theme.surfaceBg }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[13px] font-medium" style={{ color: textColor }}>
                        {skill.name}
                      </span>
                      <span className="ml-2 text-[11px] capitalize" style={{ color: theme.textMuted }}>
                        {skill.proficiency}
                      </span>
                    </div>
                    {social.canEndorse && onEndorseSkill ? (
                      <button
                        type="button"
                        onClick={() => onEndorseSkill(skill.id)}
                        className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] transition-colors"
                        style={{
                          borderColor: endorseInfo.endorsedByViewer ? accentColor : borderColor,
                          color: endorseInfo.endorsedByViewer ? accentColor : theme.textMuted,
                          backgroundColor: endorseInfo.endorsedByViewer ? `${accentColor}1A` : 'transparent',
                        }}
                      >
                        <ThumbsUp className="h-3 w-3" />
                        <span>{endorseInfo.count}</span>
                      </button>
                    ) : (
                      <span className="font-mono text-[11px] tabular-nums" style={{ color: theme.textMuted }}>
                        {endorseInfo.count} endorsed
                      </span>
                    )}
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full transition-all"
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
          <div className="space-y-3">
            <div>
              <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider" style={{ color: theme.textMuted }}>
                Languages
              </div>
              <div className="flex flex-wrap gap-1.5">
                {identity.programmingLanguages.map((lang) => (
                  <span
                    key={lang}
                    className="rounded-md border px-2 py-0.5 font-mono text-[11.5px]"
                    style={{ borderColor, color: textColor }}
                  >
                    {lang}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider" style={{ color: theme.textMuted }}>
                Frameworks & Tools
              </div>
              <div className="flex flex-wrap gap-1.5">
                {identity.frameworksAndTech.map((fw) => (
                  <span
                    key={fw}
                    className="rounded-md border px-2 py-0.5 font-mono text-[11.5px]"
                    style={{ borderColor: `${accentColor}40`, color: textColor, backgroundColor: `${accentColor}12` }}
                  >
                    {fw}
                  </span>
                ))}
              </div>
            </div>
          </div>
        );

      case 'badges': {
        const unlocked = badges.filter((b) => b.unlocked);
        const list = widget.settings.featuredOnly ? unlocked.filter((b) => b.featured) : unlocked;
        if (list.length === 0) {
          return <p className="text-[13px]" style={{ color: theme.textMuted }}>No achievements unlocked yet.</p>;
        }
        return (
          <div className="grid gap-2">
            {list.slice(0, Number(widget.settings.maxItems) || 6).map((item) => (
              <div
                key={item.definition.id}
                className="flex items-center gap-3 rounded-lg border px-3 py-2"
                style={{ borderColor, backgroundColor: theme.surfaceBg }}
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                  style={{
                    borderColor: `${RARITY_COLOR[item.definition.rarity]}55`,
                    color: RARITY_COLOR[item.definition.rarity],
                    backgroundColor: `${RARITY_COLOR[item.definition.rarity]}15`,
                  }}
                >
                  {renderBadgeIcon(item.definition.iconName)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12.5px] font-semibold" style={{ color: textColor }}>
                    {item.definition.name}
                  </div>
                  <div className="font-mono text-[10.5px]" style={{ color: RARITY_COLOR[item.definition.rarity] }}>
                    {item.definition.rarity}
                  </div>
                </div>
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
          entries.push({ label: 'Saves', value: publicStats.collectionSaves });

        if (entries.length === 0) {
          return <p className="text-[13px]" style={{ color: theme.textMuted }}>Creator chose to keep statistics private.</p>;
        }
        return (
          <div className="grid grid-cols-2 gap-2.5">
            {entries.slice(0, 6).map((stat) => (
              <div
                key={stat.label}
                className="rounded-lg border p-2.5"
                style={{ borderColor, backgroundColor: theme.surfaceBg }}
              >
                <div className="font-mono text-[18px] font-semibold tabular-nums" style={{ color: textColor }}>
                  {stat.value.toLocaleString()}
                </div>
                <div className="text-[11px]" style={{ color: theme.textMuted }}>
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        );
      }

      case 'social-links':
        return integrations.length === 0 ? (
          <p className="text-[13px]" style={{ color: theme.textMuted }}>No external links added.</p>
        ) : (
          <div className="space-y-2">
            {integrations.map((link) => {
              const safeUrl = sanitizeHttpUrl(link.url);
              return (
                <a
                  key={link.id}
                  href={safeUrl || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-lg border px-3 py-2 text-[12.5px] transition-colors hover:border-white/35"
                  style={{ borderColor, backgroundColor: theme.surfaceBg, color: textColor }}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Globe className="h-3.5 w-3.5 shrink-0" style={{ color: accentColor }} />
                    <span className="truncate font-medium">{link.label}</span>
                  </span>
                  <span className="ml-2 flex items-center gap-1 truncate font-mono text-[11px]" style={{ color: theme.textMuted }}>
                    <span className="truncate">{link.handle}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </span>
                </a>
              );
            })}
          </div>
        );

      case 'github': {
        const gh = integrations.find((i) => i.platform === 'github');
        if (!gh) {
          return <p className="text-[13px]" style={{ color: theme.textMuted }}>GitHub not connected.</p>;
        }
        return (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GitBranch className="h-4 w-4" style={{ color: accentColor }} />
                <span className="font-mono text-[13px] font-medium" style={{ color: textColor }}>
                  {gh.handle || `@${profile.username}`}
                </span>
              </div>
              {gh.connected && (
                <span className="inline-flex items-center gap-1 font-mono text-[10.5px]" style={{ color: '#34D399' }}>
                  <Check className="h-3 w-3" /> Connected
                </span>
              )}
            </div>
            {gh.metadata?.featuredRepo && (
              <div className="rounded-lg border p-2.5 font-mono text-[12px]" style={{ borderColor, backgroundColor: theme.surfaceBg, color: textColor }}>
                Featured repo: {gh.metadata.featuredRepo}
              </div>
            )}
            <div className="flex items-center justify-between text-[12px]" style={{ color: theme.textMuted }}>
              <span>{gh.metadata?.reposCount ?? projects.filter((p) => Boolean(p.repoUrl)).length} public repos</span>
              <a
                href={sanitizeHttpUrl(gh.url) || '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium hover:underline"
                style={{ color: accentColor }}
              >
                Open GitHub →
              </a>
            </div>
          </div>
        );
      }

      case 'collections':
        return collections.length === 0 ? (
          <p className="text-[13px]" style={{ color: theme.textMuted }}>No public collections shared.</p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {collections.slice(0, Number(widget.settings.maxItems) || 4).map((col) => (
              <div
                key={col.id}
                className="rounded-lg border p-3"
                style={{ borderColor, backgroundColor: theme.surfaceBg }}
              >
                <div className="flex items-center gap-2">
                  <FolderOpen className="h-4 w-4 shrink-0" style={{ color: col.accentColor || accentColor }} />
                  <span className="truncate text-[13.5px] font-semibold" style={{ color: textColor }}>
                    {col.name}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[12px]" style={{ color: theme.textMuted }}>
                  {col.description}
                </p>
                <div className="mt-2 font-mono text-[11px]" style={{ color: theme.textMuted }}>
                  {col.resourceIds.length} items · {col.collaborative ? 'Collaborative' : 'Curated'}
                </div>
              </div>
            ))}
          </div>
        );

      case 'experience':
        return identity.employmentHistory.length === 0 ? (
          <p className="text-[13px]" style={{ color: theme.textMuted }}>No employment history listed yet.</p>
        ) : (
          <div className="space-y-3">
            {identity.employmentHistory.slice(0, Number(widget.settings.maxItems) || 4).map((emp) => (
              <div key={emp.id} className="border-l-2 pl-3" style={{ borderColor: accentColor }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13.5px] font-semibold" style={{ color: textColor }}>
                    {emp.role} · {emp.organization}
                  </span>
                  <span className="font-mono text-[11px]" style={{ color: theme.textMuted }}>
                    {emp.startDate} — {emp.current ? 'Present' : emp.endDate}
                  </span>
                </div>
                <p className="mt-1 text-[12.5px]" style={{ color: theme.textMuted }}>
                  {emp.summary}
                </p>
              </div>
            ))}
          </div>
        );

      case 'education':
        return identity.education.length === 0 ? (
          <p className="text-[13px]" style={{ color: theme.textMuted }}>No education entries listed.</p>
        ) : (
          <div className="space-y-2.5">
            {identity.education.slice(0, Number(widget.settings.maxItems) || 3).map((edu) => (
              <div key={edu.id} className="flex items-start gap-2.5">
                <GraduationCap className="mt-0.5 h-4 w-4 shrink-0" style={{ color: accentColor }} />
                <div>
                  <div className="text-[13px] font-semibold" style={{ color: textColor }}>
                    {edu.institution}
                  </div>
                  <div className="text-[12px]" style={{ color: theme.textMuted }}>
                    {edu.degree} in {edu.field} ({edu.startDate}–{edu.current ? 'Present' : edu.endDate})
                  </div>
                </div>
              </div>
            ))}
          </div>
        );

      case 'testimonials':
        return (
          <div className="space-y-3">
            {testimonials.length === 0 ? (
              <p className="text-[13px]" style={{ color: theme.textMuted }}>No peer recommendations approved yet.</p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {testimonials.slice(0, 4).map((t) => (
                  <div
                    key={t.id}
                    className="rounded-lg border p-3"
                    style={{ borderColor, backgroundColor: theme.surfaceBg }}
                  >
                    <p className="text-[12.5px] leading-relaxed" style={{ color: textColor }}>
                      “{t.text}”
                    </p>
                    <div className="mt-2.5 flex items-center justify-between text-[11px]" style={{ color: theme.textMuted }}>
                      <span className="font-medium" style={{ color: textColor }}>{t.authorName}</span>
                      <span>{t.relationship}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {social.canRecommend && onOpenTestimonialModal && (
              <button
                type="button"
                onClick={onOpenTestimonialModal}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors hover:border-white/35"
                style={{ borderColor, color: textColor }}
              >
                <MessageSquarePlus className="h-3.5 w-3.5" style={{ color: accentColor }} />
                Write recommendation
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
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 font-mono text-[12px] font-semibold" style={{ color: accentColor }}>
              <Calendar className="h-3.5 w-3.5" />
              <span>{modeLabel[identity.availability.mode] || identity.availability.mode}</span>
            </div>
            <p className="text-[13px]" style={{ color: textColor }}>
              {identity.availability.headline}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {identity.availability.engagementTypes.map((t) => (
                <span
                  key={t}
                  className="rounded border px-2 py-0.5 text-[11px]"
                  style={{ borderColor, color: theme.textMuted }}
                >
                  {t}
                </span>
              ))}
            </div>
            <p className="font-mono text-[11px]" style={{ color: theme.textMuted }}>
              {identity.availability.responseTime}
            </p>
          </div>
        );
      }

      case 'activity':
        return activity.length === 0 ? (
          <p className="text-[13px]" style={{ color: theme.textMuted }}>No public activity recorded.</p>
        ) : (
          <div className="space-y-2">
            {activity.slice(0, Number(widget.settings.maxItems) || 5).map((act) => (
              <div
                key={act.id}
                className="flex items-start justify-between gap-3 rounded-lg border px-3 py-2"
                style={{ borderColor, backgroundColor: theme.surfaceBg }}
              >
                <div className="min-w-0">
                  <div className="truncate text-[12.5px] font-medium" style={{ color: textColor }}>
                    {act.title}
                  </div>
                  <div className="truncate text-[11.5px]" style={{ color: theme.textMuted }}>
                    {act.description}
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[10.5px]" style={{ color: theme.textMuted }}>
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
          <p className="text-[13px]" style={{ color: theme.textMuted }}>Timeline has no entries yet.</p>
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => (
              <div key={item.id} className="flex gap-3">
                <span className="w-16 shrink-0 font-mono text-[11px]" style={{ color: accentColor }}>
                  {item.date || '—'}
                </span>
                <div className="min-w-0 flex-1 border-l pl-3" style={{ borderColor }}>
                  <div className="text-[13px] font-medium" style={{ color: textColor }}>{item.title}</div>
                  <div className="line-clamp-1 text-[12px]" style={{ color: theme.textMuted }}>{item.sub}</div>
                </div>
              </div>
            ))}
          </div>
        );
      }

      case 'contact':
        return (
          <div className="space-y-3">
            <p className="text-[13px]" style={{ color: theme.textMuted }}>
              {String(widget.settings.headline || 'Reach out directly for design systems, product engineering, or collaborations.')}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!social.canMessage && !profileData.viewerIsOwner}
                onClick={() => onOpenMessageModal?.('message')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-semibold transition-opacity disabled:opacity-45"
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
                onClick={() => onOpenMessageModal?.('collaboration-invite')}
                className="inline-flex items-center gap-1.5 border px-3 py-1.5 text-[12px] font-medium transition-colors disabled:opacity-45"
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
              <h4 className="text-[15px] font-semibold" style={{ color: textColor }}>
                {String(widget.settings.heading)}
              </h4>
            )}
            <p className="whitespace-pre-line text-[13.5px] leading-relaxed" style={{ color: theme.textMuted }}>
              {String(widget.settings.body || 'Custom editorial text block.')}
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
            <div className="flex items-center gap-2 rounded-lg border border-dashed p-4 text-[12.5px]" style={{ borderColor, color: theme.textMuted }}>
              <ImageIcon className="h-4 w-4" />
              <span>Add screenshot URLs in Profile Studio or cover images on projects to populate this gallery.</span>
            </div>
          );
        }
        return (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {gallery.map((img, i) => (
              <div key={`${img.url}-${i}`} className="overflow-hidden rounded-lg border" style={{ borderColor }}>
                <img
                  src={sanitizeHttpUrl(img.url)}
                  alt={img.caption || 'Gallery item'}
                  referrerPolicy="no-referrer"
                  className="h-28 w-full object-cover"
                />
                {img.caption && (
                  <div className="truncate px-2 py-1 text-[11px]" style={{ color: theme.textMuted }}>
                    {img.caption}
                  </div>
                )}
              </div>
            ))}
          </div>
        );
      }

      case 'video-showcase': {
        const videoUrl = sanitizeHttpUrl(widget.settings.videoUrl);
        return (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-[13.5px] font-medium" style={{ color: textColor }}>
              <Play className="h-4 w-4" style={{ color: accentColor }} />
              <span>{String(widget.settings.title || 'Product Demo Walkthrough')}</span>
            </div>
            <p className="text-[12.5px]" style={{ color: theme.textMuted }}>
              {String(widget.settings.caption || 'Interactive reel & engineering walkthrough')}
            </p>
            {videoUrl ? (
              <a
                href={videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-medium"
                style={{ borderColor, color: accentColor }}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Watch Demo Reel
              </a>
            ) : (
              <div className="rounded-lg border border-dashed p-3 text-[12px]" style={{ borderColor, color: theme.textMuted }}>
                Attach a demo video URL inside Profile Studio properties.
              </div>
            )}
          </div>
        );
      }

      case 'repository-showcase': {
        const repos = projects.filter((p) => Boolean(p.repoUrl)).slice(0, Number(widget.settings.maxItems) || 3);
        if (repos.length === 0) {
          return <p className="text-[13px]" style={{ color: theme.textMuted }}>No public repositories linked on portfolio projects.</p>;
        }
        return (
          <div className="space-y-2">
            {repos.map((repo) => (
              <a
                key={repo.id}
                href={sanitizeHttpUrl(repo.repoUrl) || '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between rounded-lg border px-3 py-2.5 transition-colors hover:border-white/35"
                style={{ borderColor, backgroundColor: theme.surfaceBg }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-mono text-[12.5px] font-medium" style={{ color: textColor }}>
                    <Code2 className="h-3.5 w-3.5 shrink-0" style={{ color: accentColor }} />
                    <span className="truncate">{repo.title}</span>
                  </div>
                  <div className="mt-0.5 truncate text-[11.5px]" style={{ color: theme.textMuted }}>
                    {repo.techTags.slice(0, 3).join(' · ')}
                  </div>
                </div>
                <ExternalLink className="ml-2 h-3.5 w-3.5 shrink-0" style={{ color: theme.textMuted }} />
              </a>
            ))}
          </div>
        );
      }
    }
  };

  return (
    <div
      onClick={onStudioSelect}
      className={`${spanClass} ${alignClass} relative border transition-all ${
        onStudioSelect ? 'cursor-pointer hover:ring-2 hover:ring-[#3462FF]/60' : ''
      } ${isStudioSelected ? 'ring-2 ring-[#3462FF]' : ''} ${!widget.visible ? 'opacity-50' : ''}`}
      style={{
        ...variantStyle,
        borderRadius: `${radius}px`,
        padding: `${pad}px`,
        fontFamily: theme.fontBody,
      }}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3
          className="text-[14px] font-semibold tracking-[-0.01em]"
          style={{ color: textColor, fontFamily: theme.fontHeading }}
        >
          {widget.title}
        </h3>
        {!widget.visible && (
          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white/65">
            Hidden
          </span>
        )}
      </div>
      {renderBody()}
    </div>
  );
}
