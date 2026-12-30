import { useState } from 'react';
import {
  BadgeCheck,
  Ban,
  Building2,
  Calendar,
  Check,
  ExternalLink,
  Flag,
  Link2,
  Mail,
  MapPin,
  MoreHorizontal,
  Pencil,
  QrCode,
  Share2,
  User,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import type {
  AuthorizedPublicProfile,
  ProfileHeaderConfig,
  ProfileThemeTokens,
} from '../../types/profile';
import { getDisplayNameFontFamily, getTechIconKey } from '../../data/techCatalog';
import { sanitizeHttpUrl, sanitizeMediaOrHttpUrl } from '../../utils/profileSanitizer';
import { TechIcon } from './TechIcon';

interface ProfileHeaderBannerProps {
  profileData: AuthorizedPublicProfile;
  headerOverride?: ProfileHeaderConfig;
  theme: ProfileThemeTokens;
  isEditing?: boolean;
  isSelectedInEditor?: boolean;
  onSelectInEditor?: () => void;
  onToggleEditMode?: () => void;
  onToggleFollow: () => void;
  onOpenMessage: () => void;
  onOpenShareModal: () => void;
  onOpenConnections: (tab: 'followers' | 'following') => void;
  onBlockUser: (restrictedOnly: boolean) => void;
  onReportUser: () => void;
  onCopyUrl: () => void;
}

const STATUS_LABEL: Record<string, string> = {
  unset: '',
  available: 'Available for projects',
  building: 'Currently building',
  busy: 'Focused on delivery',
  'open-to-collab': 'Open to collaboration',
  offline: 'Away',
};

const AVAILABILITY_LABEL: Record<string, string> = {
  open: 'Open to Collaborations',
  selective: 'Selective Availability',
  booked: 'Currently Booked',
  'not-looking': 'Not Taking New Projects',
};

export function ProfileHeaderBanner({
  profileData,
  headerOverride,
  theme,
  isEditing = false,
  isSelectedInEditor = false,
  onSelectInEditor,
  onToggleEditMode,
  onToggleFollow,
  onOpenMessage,
  onOpenShareModal,
  onOpenConnections,
  onBlockUser,
  onReportUser,
  onCopyUrl,
}: ProfileHeaderBannerProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { profile, identity, integrations, social, viewerIsOwner } = profileData;
  const header = headerOverride ?? profile.header;
  const vis = header.visibility;

  const avatarShapeClass =
    header.avatarShape === 'circle'
      ? 'rounded-full'
      : header.avatarShape === 'square'
      ? 'rounded-md'
      : 'rounded-xl';

  const statusText = STATUS_LABEL[profile.status] ?? '';
  const joinParsed = profile.joinDate ? new Date(profile.joinDate) : null;
  const joinedFormatted =
    joinParsed && !Number.isNaN(joinParsed.getTime())
      ? joinParsed.toLocaleDateString('en-US', {
          month: 'short',
          year: 'numeric',
        })
      : '';

  const metadataItems: Array<{ key: string; icon?: React.ReactNode; node: React.ReactNode }> = [];
  if (vis.organization && profile.organizationAffiliation) {
    metadataItems.push({
      key: 'org',
      icon: <Building2 className="h-3.5 w-3.5 shrink-0 opacity-60" />,
      node: <span>{profile.organizationAffiliation}</span>,
    });
  }
  if (vis.location && profile.location) {
    metadataItems.push({
      key: 'loc',
      icon: <MapPin className="h-3.5 w-3.5 shrink-0 opacity-60" />,
      node: <span>{profile.location}</span>,
    });
  }
  if (vis.website && profile.website) {
    const cleanSite = profile.website.replace(/^https?:\/\//, '').replace(/\/$/, '');
    metadataItems.push({
      key: 'web',
      icon: <Link2 className="h-3.5 w-3.5 shrink-0 opacity-60" />,
      node: (
        <a
          href={sanitizeHttpUrl(profile.website) || '#'}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex min-w-0 items-center gap-1 underline-offset-4 hover:underline"
          style={{ color: header.accentColor || theme.accentColor }}
        >
          <span className="truncate">{cleanSite}</span>
          <ExternalLink className="h-3 w-3 shrink-0" />
        </a>
      ),
    });
  }
  if (vis.joinDate && joinedFormatted) {
    metadataItems.push({
      key: 'joined',
      icon: <Calendar className="h-3.5 w-3.5 shrink-0 opacity-60" />,
      node: <span>Joined {joinedFormatted}</span>,
    });
  }
  if (vis.status && statusText) {
    metadataItems.push({
      key: 'status',
      node: <span>{statusText}</span>,
    });
  }

  const mobilePos = profile.mobileAvatarPosition ?? 'left';
  const mobileBlockAlign =
    mobilePos === 'center'
      ? 'flex-col items-center text-center lg:flex-col lg:items-start lg:text-left'
      : mobilePos === 'right'
      ? 'flex-row-reverse items-start text-right lg:flex-col lg:items-start lg:text-left'
      : 'flex-row items-start text-left lg:flex-col lg:items-start lg:text-left';

  const displayNameFontFamily = getDisplayNameFontFamily(profile.displayNameFont);

  const hasAvailability = Boolean(
    identity.availability.engagementTypes.length > 0 ||
      identity.availability.responseTime
  );

  const renderMoreMenu = () => (
    <div className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        aria-label="More profile options"
        className="flex h-9 w-9 items-center justify-center text-white/70 transition-colors hover:text-white"
        style={{
          color: theme.textMuted,
        }}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {menuOpen && (
        <div
          className="absolute right-0 top-full z-30 mt-1.5 w-52 rounded-lg border p-1.5"
          style={{
            backgroundColor: '#0A0A0A',
            borderColor: '#202020',
          }}
        >
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onCopyUrl();
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[12.5px] text-white/85 hover:bg-white/[0.06]"
          >
            <Link2 className="h-3.5 w-3.5" style={{ color: theme.accentColor }} />
            Copy /@{profile.username} URL
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onOpenShareModal();
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[12.5px] text-white/85 hover:bg-white/[0.06]"
          >
            <QrCode className="h-3.5 w-3.5" style={{ color: theme.accentColor }} />
            QR Code &amp; Export
          </button>
          {!viewerIsOwner && (
            <>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onBlockUser(true);
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[12.5px] text-white/85 hover:bg-white/[0.06]"
              >
                <Ban className="h-3.5 w-3.5 text-amber-400" />
                Restrict Interactions
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onBlockUser(false);
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[12.5px] text-red-300 hover:bg-red-500/10"
              >
                <Ban className="h-3.5 w-3.5" />
                Block @{profile.displayUsername}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onReportUser();
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[12.5px] text-red-300 hover:bg-red-500/10"
              >
                <Flag className="h-3.5 w-3.5" />
                Report Profile
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );

  return (
    <aside
      onClick={onSelectInEditor}
      aria-label="Profile sidebar"
      className={`pendiv-profile-header border p-5 sm:p-6 transition-colors ${
        onSelectInEditor ? 'cursor-pointer' : ''
      } ${isSelectedInEditor ? 'ring-1' : ''}`}
      style={{
        backgroundColor: theme.surfaceBg,
        borderColor: theme.borderColor,
        borderRadius: `${theme.cardRadiusPx}px`,
        fontFamily: theme.fontBody,
        ['--tw-ring-color' as string]: isSelectedInEditor ? theme.accentColor : undefined,
      }}
    >
      <div className="space-y-5">
        {/* Identity Block: mobile LEFT / CENTER / RIGHT, Desktop ALWAYS LEFT */}
        <div className={`flex gap-4 ${mobileBlockAlign}`}>
          {vis.avatar && (
            <div
              className={`relative h-16 w-16 shrink-0 overflow-hidden border sm:h-20 sm:w-20 ${avatarShapeClass}`}
              style={{
                borderColor: theme.borderColor,
                backgroundColor: '#111113',
              }}
            >
              {profile.avatarUrl ? (
                <img
                  src={sanitizeMediaOrHttpUrl(profile.avatarUrl)}
                  alt={profile.displayName || profile.displayUsername}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div
                  className="flex h-full w-full items-center justify-center text-[22px] font-semibold"
                  style={{
                    backgroundColor: '#18181B',
                    color: theme.textPrimary,
                    fontFamily: displayNameFontFamily,
                  }}
                >
                  {profile.displayName[0]?.toUpperCase() ||
                    profile.displayUsername[0]?.toUpperCase() || (
                      <User className="h-6 w-6 opacity-60" />
                    )}
                </div>
              )}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <div
              className={`flex flex-wrap items-center gap-1.5 ${
                mobilePos === 'center'
                  ? 'justify-center lg:justify-start'
                  : mobilePos === 'right'
                  ? 'justify-end lg:justify-start'
                  : 'justify-start'
              }`}
            >
              <h1
                className="truncate text-[22px] font-semibold leading-[1.2] tracking-[-0.025em]"
                style={{ color: theme.textPrimary, fontFamily: displayNameFontFamily }}
              >
                {profile.displayName || `@${profile.displayUsername}`}
              </h1>
              {vis.verifiedBadge && profile.verified && (
                <BadgeCheck
                  className="h-4 w-4 shrink-0"
                  style={{ color: header.accentColor || theme.accentColor }}
                  aria-label="Verified"
                />
              )}
            </div>
            {profile.displayName && (
              <p className="font-mono text-[12px]" style={{ color: theme.textMuted }}>
                @{profile.displayUsername}
              </p>
            )}
            {vis.title && profile.professionalTitle && (
              <p className="pt-0.5 text-[13.5px] font-medium" style={{ color: theme.textPrimary }}>
                {profile.professionalTitle}
              </p>
            )}
          </div>
        </div>

        {/* Biography */}
        {vis.bio && (profile.bio || viewerIsOwner) && (
          <p className="text-[13.5px] leading-[1.6]" style={{ color: theme.textMuted }}>
            {profile.bio || 'No description provided.'}
          </p>
        )}

        {/* Follower / Following Counts */}
        {(social.followersCount !== null || social.followingCount !== null) && (
          <div className="flex flex-wrap items-center gap-4 text-[12.5px]">
            {social.followersCount !== null && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenConnections('followers');
                }}
                className="underline-offset-4 hover:underline"
                style={{ color: theme.textMuted }}
              >
                <strong
                  className="font-mono font-medium tabular-nums"
                  style={{ color: theme.textPrimary }}
                >
                  {social.followersCount}
                </strong>{' '}
                followers
              </button>
            )}
            {social.followingCount !== null && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenConnections('following');
                }}
                className="underline-offset-4 hover:underline"
                style={{ color: theme.textMuted }}
              >
                <strong
                  className="font-mono font-medium tabular-nums"
                  style={{ color: theme.textPrimary }}
                >
                  {social.followingCount}
                </strong>{' '}
                following
              </button>
            )}
            {social.isMutual && (
              <span className="text-[11.5px]" style={{ color: theme.accentColor }}>
                Mutual
              </span>
            )}
          </div>
        )}

        {/* Primary Actions */}
        <div
          className="flex flex-col gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {viewerIsOwner && onToggleEditMode && (
            <button
              type="button"
              onClick={onToggleEditMode}
              className="inline-flex h-9 w-full items-center justify-center gap-2 px-3.5 text-[13px] font-medium transition-colors"
              style={{
                backgroundColor: isEditing ? theme.canvasBg : theme.buttonBg,
                color: isEditing ? theme.textPrimary : theme.buttonText,
                border: `1px solid ${isEditing ? theme.borderColor : 'transparent'}`,
                borderRadius: `${theme.buttonRadiusPx}px`,
              }}
            >
              {isEditing ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Done Editing
                </>
              ) : (
                <>
                  <Pencil className="h-3.5 w-3.5" />
                  Customize Profile
                </>
              )}
            </button>
          )}

          {!viewerIsOwner && vis.followButton && (
            <button
              type="button"
              onClick={onToggleFollow}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 px-4 text-[13px] font-semibold transition-colors"
              style={{
                backgroundColor: social.isFollowing ? theme.canvasBg : theme.buttonBg,
                color: social.isFollowing ? theme.textPrimary : theme.buttonText,
                border: `1px solid ${social.isFollowing ? theme.borderColor : 'transparent'}`,
                borderRadius: `${theme.buttonRadiusPx}px`,
              }}
            >
              {social.isFollowing ? (
                <>
                  <UserCheck className="h-3.5 w-3.5" /> Following
                </>
              ) : (
                <>
                  <UserPlus className="h-3.5 w-3.5" /> Follow
                </>
              )}
            </button>
          )}

          <div className="flex items-center gap-2">
            {!viewerIsOwner && vis.messageButton && social.canMessage && (
              <button
                type="button"
                onClick={onOpenMessage}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 border px-3 text-[13px] font-medium transition-colors hover:border-[#343434]"
                style={{
                  backgroundColor: theme.canvasBg,
                  borderColor: theme.borderColor,
                  color: theme.textPrimary,
                  borderRadius: `${theme.buttonRadiusPx}px`,
                }}
              >
                <Mail className="h-3.5 w-3.5" />
                Message
              </button>
            )}

            {vis.shareButton && (
              <button
                type="button"
                onClick={onOpenShareModal}
                aria-label="Share profile"
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 border px-3 text-[13px] font-medium transition-colors hover:border-[#343434]"
                style={{
                  backgroundColor: theme.canvasBg,
                  borderColor: theme.borderColor,
                  color: theme.textPrimary,
                  borderRadius: `${theme.buttonRadiusPx}px`,
                }}
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
              </button>
            )}

            {renderMoreMenu()}
          </div>
        </div>

        {/* Organization, Location, Website, Join Date, Status */}
        {metadataItems.length > 0 && (
          <div
            className="space-y-2 border-t pt-4 text-[12.5px]"
            style={{ borderColor: theme.borderColor, color: theme.textMuted }}
          >
            {metadataItems.map((item) => (
              <div key={item.key} className="flex min-w-0 items-center gap-2">
                {item.icon}
                <span className="truncate">{item.node}</span>
              </div>
            ))}
          </div>
        )}

        {/* Collaboration Availability (without Availability Headline) */}
        {hasAvailability && (
          <div
            className="space-y-1.5 border-t pt-4 text-[12.5px]"
            style={{ borderColor: theme.borderColor }}
          >
            <div
              className="text-[11px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: theme.textMuted, fontFamily: theme.fontHeading }}
            >
              Availability
            </div>
            <div className="font-medium" style={{ color: header.accentColor || theme.accentColor }}>
              {AVAILABILITY_LABEL[identity.availability.mode] || identity.availability.mode}
            </div>
            {identity.availability.engagementTypes.length > 0 && (
              <p className="text-[12px]" style={{ color: theme.textMuted }}>
                {identity.availability.engagementTypes.join(' · ')}
              </p>
            )}
            {identity.availability.responseTime && (
              <p className="font-mono text-[11px]" style={{ color: theme.textMuted }}>
                {identity.availability.responseTime}
              </p>
            )}
          </div>
        )}

        {/* Specializations */}
        {identity.specializations.length > 0 && (
          <div className="space-y-2 border-t pt-4" style={{ borderColor: theme.borderColor }}>
            <div
              className="text-[11px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: theme.textMuted, fontFamily: theme.fontHeading }}
            >
              Specializations
            </div>
            <div className="flex flex-wrap gap-1.5">
              {identity.specializations.slice(0, 8).map((spec) => (
                <span
                  key={spec}
                  className="rounded-md border border-[#202020] bg-[#000000] px-2 py-0.5 text-[11.5px] text-[#E4E4E7]"
                >
                  {spec}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Programming Languages & Frameworks with Official Icons */}
        {(identity.programmingLanguages.length > 0 || identity.frameworksAndTech.length > 0) && (
          <div className="space-y-2.5 border-t pt-4" style={{ borderColor: theme.borderColor }}>
            <div
              className="text-[11px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: theme.textMuted, fontFamily: theme.fontHeading }}
            >
              Stack
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[...identity.programmingLanguages, ...identity.frameworksAndTech]
                .slice(0, 16)
                .map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#202020] bg-[#000000] px-2 py-0.5 text-[11.5px] text-[#E4E4E7]"
                  >
                    <TechIcon iconKey={getTechIconKey(item)} className="h-3.5 w-3.5" />
                    <span>{item}</span>
                  </span>
                ))}
            </div>
          </div>
        )}

        {/* Social & External Links */}
        {vis.socialLinks && integrations.length > 0 && (
          <div
            className="space-y-2 border-t pt-4"
            style={{ borderColor: theme.borderColor }}
          >
            <div
              className="text-[11px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: theme.textMuted, fontFamily: theme.fontHeading }}
            >
              Links
            </div>
            <div className="flex flex-wrap gap-x-3.5 gap-y-1.5 text-[12px]">
              {integrations.slice(0, 8).map((item) => (
                <a
                  key={item.id}
                  href={sanitizeHttpUrl(item.url) || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 underline-offset-4 hover:underline"
                  style={{ color: theme.textMuted }}
                >
                  <span>{item.label}</span>
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
