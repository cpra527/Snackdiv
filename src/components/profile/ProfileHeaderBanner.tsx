import { useState } from 'react';
import {
  BadgeCheck,
  Ban,
  Check,
  ExternalLink,
  Flag,
  Link2,
  Mail,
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
import { sanitizeHttpUrl } from '../../utils/profileSanitizer';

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
  const { profile, integrations, social, viewerIsOwner } = profileData;
  const header = headerOverride ?? profile.header;
  const vis = header.visibility;

  const showBanner = vis.banner && header.position !== 'compact-bar';

  const bannerHeightClass =
    header.bannerHeight === 'tall'
      ? 'h-48 sm:h-60'
      : header.bannerHeight === 'compact'
      ? 'h-24 sm:h-32'
      : 'h-36 sm:h-48';

  const avatarShapeClass =
    header.avatarShape === 'circle'
      ? 'rounded-full'
      : header.avatarShape === 'square'
      ? 'rounded-md'
      : 'rounded-xl';

  const alignCenter = header.alignment === 'center';
  const statusText = STATUS_LABEL[profile.status] ?? '';
  const joinParsed = profile.joinDate ? new Date(profile.joinDate) : null;
  const joinedFormatted =
    joinParsed && !Number.isNaN(joinParsed.getTime())
      ? joinParsed.toLocaleDateString('en-US', {
          month: 'short',
          year: 'numeric',
        })
      : '';

  const metadataItems: Array<{ key: string; node: React.ReactNode }> = [];
  if (vis.organization && profile.organizationAffiliation) {
    metadataItems.push({
      key: 'org',
      node: <span>{profile.organizationAffiliation}</span>,
    });
  }
  if (vis.location && profile.location) {
    metadataItems.push({
      key: 'loc',
      node: <span>{profile.location}</span>,
    });
  }
  if (vis.website && profile.website) {
    const cleanSite = profile.website.replace(/^https?:\/\//, '').replace(/\/$/, '');
    metadataItems.push({
      key: 'web',
      node: (
        <a
          href={sanitizeHttpUrl(profile.website) || '#'}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 underline-offset-4 hover:underline"
          style={{ color: header.accentColor }}
        >
          <span>{cleanSite}</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      ),
    });
  }
  if (vis.joinDate && joinedFormatted) {
    metadataItems.push({
      key: 'joined',
      node: <span>Joined {joinedFormatted}</span>,
    });
  }
  if (vis.status && statusText) {
    metadataItems.push({
      key: 'status',
      node: <span>{statusText}</span>,
    });
  }

  return (
    <header
      onClick={onSelectInEditor}
      className={`pendiv-profile-header relative transition-all ${
        onSelectInEditor ? 'cursor-pointer rounded-xl' : ''
      } ${
        isSelectedInEditor ? 'ring-1 ring-offset-4 ring-offset-transparent' : ''
      }`}
      style={{
        ['--tw-ring-color' as string]: isSelectedInEditor ? header.accentColor : undefined,
      }}
    >
      {/* Atmospheric Editorial Cover */}
      {showBanner && (
        <div
          className={`relative w-full overflow-hidden rounded-xl ${bannerHeightClass}`}
          style={{
            background: header.bannerBackground || 'linear-gradient(135deg, #070B19 0%, #1C34CA 100%)',
          }}
        >
          {header.bannerImageUrl && (
            <img
              src={sanitizeHttpUrl(header.bannerImageUrl)}
              alt={`${profile.displayName} cover`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          )}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `linear-gradient(to top, ${theme.canvasBg}CC 0%, transparent 65%)`,
            }}
          />
        </div>
      )}

      {/* Unboxed Editorial Masthead */}
      <div
        className={`${
          header.position === 'hero-editorial' ? 'pt-8 pb-4' : showBanner ? 'pt-5 pb-3' : 'pt-2 pb-3'
        }`}
      >
        <div
          className={`flex flex-col gap-6 ${
            alignCenter
              ? 'items-center text-center'
              : 'md:flex-row md:items-end md:justify-between'
          }`}
        >
          <div
            className={`flex flex-col gap-5 ${
              alignCenter ? 'items-center' : 'sm:flex-row sm:items-end'
            }`}
          >
            {vis.avatar && (
              <div
                className={`relative shrink-0 overflow-hidden border ${avatarShapeClass} ${
                  showBanner ? '-mt-14 sm:-mt-16' : ''
                } h-20 w-20 sm:h-24 sm:w-24`}
                style={{
                  borderColor: theme.canvasBg,
                  backgroundColor: theme.surfaceBg,
                }}
              >
                {profile.avatarUrl ? (
                  <img
                    src={sanitizeHttpUrl(profile.avatarUrl)}
                    alt={profile.displayName || profile.displayUsername}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center text-[26px] font-semibold text-white"
                    style={{
                      background: `linear-gradient(145deg, ${header.accentColor}40, ${theme.surfaceBg})`,
                    }}
                  >
                    {profile.displayName[0]?.toUpperCase() ||
                      profile.displayUsername[0]?.toUpperCase() || (
                        <User className="h-8 w-8 opacity-80" />
                      )}
                  </div>
                )}
              </div>
            )}

            <div className={`min-w-0 space-y-2 ${alignCenter ? 'max-w-2xl' : ''}`}>
              <div
                className={`flex flex-wrap items-baseline gap-x-2.5 gap-y-1 ${
                  alignCenter ? 'justify-center' : ''
                }`}
              >
                <h1
                  className="text-[28px] font-semibold leading-[1.12] tracking-[-0.03em] sm:text-[34px]"
                  style={{
                    color: theme.textPrimary,
                    fontFamily: theme.fontHeading,
                    textWrap: 'balance',
                  }}
                >
                  {profile.displayName || `@${profile.displayUsername}`}
                </h1>
                {vis.verifiedBadge && profile.verified && (
                  <span
                    title={profile.verifiedLabel || 'Verified Pendiv Member'}
                    className="inline-flex translate-y-0.5 items-center"
                    style={{ color: header.accentColor }}
                  >
                    <BadgeCheck className="h-4 w-4" aria-label="Verified" />
                  </span>
                )}
                {profile.displayName && (
                  <span className="font-mono text-[13px]" style={{ color: theme.textMuted }}>
                    @{profile.displayUsername}
                  </span>
                )}
              </div>

              {vis.title && profile.professionalTitle && (
                <p className="text-[15px] font-medium sm:text-[16px]" style={{ color: theme.textPrimary }}>
                  {profile.professionalTitle}
                </p>
              )}

              {vis.bio && profile.bio && (
                <p
                  className={`max-w-[62ch] text-[14px] leading-[1.65] ${
                    alignCenter ? 'mx-auto' : ''
                  }`}
                  style={{ color: theme.textMuted }}
                >
                  {profile.bio}
                </p>
              )}

              {/* Quiet Editorial Metadata Line (Unboxed, Middot-Separated) */}
              {metadataItems.length > 0 && (
                <div
                  className={`flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-[12.5px] ${
                    alignCenter ? 'justify-center' : ''
                  }`}
                  style={{ color: theme.textMuted }}
                >
                  {metadataItems.map((item, idx) => (
                    <span key={item.key} className="inline-flex items-center gap-2">
                      {idx > 0 && <span aria-hidden="true" className="opacity-40">·</span>}
                      {item.node}
                    </span>
                  ))}
                </div>
              )}

              {/* Network Counts & External Links */}
              <div
                className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5 text-[12.5px] ${
                  alignCenter ? 'justify-center' : ''
                }`}
              >
                {social.followersCount !== null && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenConnections('followers');
                    }}
                    className="hover:underline underline-offset-4"
                    style={{ color: theme.textMuted }}
                  >
                    <strong className="font-mono font-medium tabular-nums" style={{ color: theme.textPrimary }}>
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
                    className="hover:underline underline-offset-4"
                    style={{ color: theme.textMuted }}
                  >
                    <strong className="font-mono font-medium tabular-nums" style={{ color: theme.textPrimary }}>
                      {social.followingCount}
                    </strong>{' '}
                    following
                  </button>
                )}
                {social.isMutual && (
                  <span className="text-[12px]" style={{ color: header.accentColor }}>
                    Mutual connection
                  </span>
                )}
                {vis.socialLinks &&
                  integrations.slice(0, 4).map((item) => (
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
                      <ExternalLink className="h-3 w-3 opacity-70" />
                    </a>
                  ))}
              </div>
            </div>
          </div>

          {/* Primary Profile Action Bar */}
          <div
            className={`flex shrink-0 flex-wrap items-center gap-2 ${
              alignCenter ? 'justify-center' : ''
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {viewerIsOwner && onToggleEditMode && (
              <button
                type="button"
                onClick={onToggleEditMode}
                className="inline-flex h-10 items-center gap-2 px-4 text-[13px] font-semibold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: isEditing ? 'transparent' : theme.buttonBg,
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
                    Edit Profile
                  </>
                )}
              </button>
            )}

            {!viewerIsOwner && vis.followButton && (
              <button
                type="button"
                onClick={onToggleFollow}
                className="inline-flex h-10 items-center gap-1.5 px-4 text-[13px] font-semibold transition-all"
                style={{
                  backgroundColor: social.isFollowing ? 'transparent' : theme.buttonBg,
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

            {!viewerIsOwner && vis.messageButton && social.canMessage && (
              <button
                type="button"
                onClick={onOpenMessage}
                className="inline-flex h-10 items-center gap-1.5 border px-3.5 text-[13px] font-medium transition-colors hover:opacity-85"
                style={{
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
                className="inline-flex h-10 items-center gap-1.5 border px-3.5 text-[13px] font-medium transition-colors hover:opacity-85"
                style={{
                  borderColor: theme.borderColor,
                  color: theme.textPrimary,
                  borderRadius: `${theme.buttonRadiusPx}px`,
                }}
              >
                <Share2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Share</span>
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="More profile options"
                className="flex h-10 w-10 items-center justify-center border transition-colors hover:opacity-85"
                style={{
                  borderColor: theme.borderColor,
                  color: theme.textPrimary,
                  borderRadius: `${theme.buttonRadiusPx}px`,
                }}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>

              {menuOpen && (
                <div
                  className="absolute right-0 top-full z-30 mt-1.5 w-52 rounded-xl border bg-[#07090F] p-1.5 shadow-2xl"
                  style={{ borderColor: 'rgba(255,255,255,0.18)' }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onCopyUrl();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] text-white/85 hover:bg-white/[0.06]"
                  >
                    <Link2 className="h-3.5 w-3.5 text-[#6B97FF]" />
                    Copy /@{profile.username} URL
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenShareModal();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] text-white/85 hover:bg-white/[0.06]"
                  >
                    <QrCode className="h-3.5 w-3.5 text-[#6B97FF]" />
                    QR Code & Export
                  </button>
                  {!viewerIsOwner && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onBlockUser(true);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] text-white/85 hover:bg-white/[0.06]"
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
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] text-red-300 hover:bg-red-500/10"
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
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] text-red-300 hover:bg-red-500/10"
                      >
                        <Flag className="h-3.5 w-3.5" />
                        Report Profile
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
