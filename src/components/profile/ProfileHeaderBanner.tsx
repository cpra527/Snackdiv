import { useState } from 'react';
import {
  BadgeCheck,
  Ban,
  Building2,
  Calendar,
  ExternalLink,
  Flag,
  Globe,
  Link2,
  Mail,
  MapPin,
  MoreHorizontal,
  QrCode,
  Share2,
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
  onToggleFollow: () => void;
  onOpenMessage: () => void;
  onOpenShareModal: () => void;
  onOpenConnections: (tab: 'followers' | 'following') => void;
  onBlockUser: (restrictedOnly: boolean) => void;
  onReportUser: () => void;
  onCopyUrl: () => void;
  onOpenStudio?: () => void;
}

const STATUS_META: Record<string, { label: string; color: string }> = {
  available: { label: 'Available', color: '#34D399' },
  building: { label: 'Building', color: '#60A5FA' },
  busy: { label: 'Focused', color: '#FBBF24' },
  'open-to-collab': { label: 'Open to collab', color: '#A78BFA' },
  offline: { label: 'Away', color: '#94A3B8' },
};

export function ProfileHeaderBanner({
  profileData,
  headerOverride,
  theme,
  onToggleFollow,
  onOpenMessage,
  onOpenShareModal,
  onOpenConnections,
  onBlockUser,
  onReportUser,
  onCopyUrl,
  onOpenStudio,
}: ProfileHeaderBannerProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { profile, integrations, social, viewerIsOwner } = profileData;
  const header = headerOverride ?? profile.header;
  const vis = header.visibility;

  const bannerHeightClass =
    header.bannerHeight === 'tall'
      ? 'h-48 sm:h-56'
      : header.bannerHeight === 'compact'
      ? 'h-24 sm:h-28'
      : 'h-36 sm:h-44';

  const avatarShapeClass =
    header.avatarShape === 'circle'
      ? 'rounded-full'
      : header.avatarShape === 'square'
      ? 'rounded-lg'
      : 'rounded-2xl';

  const alignCenter = header.alignment === 'center';
  const alignSplit = header.alignment === 'split';
  const statusInfo = STATUS_META[profile.status] ?? STATUS_META.building;
  const joinedFormatted = new Date(profile.joinDate).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });

  return (
    <section
      className="pendiv-profile-header overflow-hidden border"
      style={{
        backgroundColor: theme.surfaceBg,
        borderColor: theme.borderColor,
        borderRadius: `${theme.cardRadiusPx}px`,
      }}
    >
      {/* Customizable Banner */}
      {vis.banner && header.position !== 'compact-bar' && (
        <div
          className={`relative w-full overflow-hidden ${bannerHeightClass}`}
          style={{
            background: header.bannerBackground || 'linear-gradient(135deg, #070B19 0%, #1C34CA 100%)',
          }}
        >
          {header.bannerImageUrl && (
            <img
              src={sanitizeHttpUrl(header.bannerImageUrl)}
              alt={`${profile.displayName} banner`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-90"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
        </div>
      )}

      <div className="px-5 pb-6 pt-5 sm:px-7">
        <div
          className={`flex flex-col gap-5 ${
            alignCenter
              ? 'items-center text-center'
              : alignSplit
              ? 'md:flex-row md:items-end md:justify-between'
              : 'md:flex-row md:items-end md:justify-between'
          }`}
        >
          {/* Identity Stack */}
          <div
            className={`flex flex-col gap-4 ${
              alignCenter ? 'items-center' : 'sm:flex-row sm:items-end'
            }`}
          >
            {vis.avatar && (
              <div
                className={`relative shrink-0 overflow-hidden border-2 bg-[#0A0D16] ${avatarShapeClass} ${
                  vis.banner && header.position !== 'compact-bar' ? '-mt-14 sm:-mt-16' : ''
                } h-24 w-24 sm:h-28 sm:w-28`}
                style={{ borderColor: theme.surfaceBg }}
              >
                {profile.avatarUrl ? (
                  <img
                    src={sanitizeHttpUrl(profile.avatarUrl)}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center text-[32px] font-bold text-white"
                    style={{
                      background: `linear-gradient(135deg, ${header.accentColor}, #0D1638)`,
                    }}
                  >
                    {profile.displayName[0]?.toUpperCase() ?? 'P'}
                  </div>
                )}
              </div>
            )}

            <div className={`min-w-0 space-y-1.5 ${alignCenter ? 'max-w-2xl' : ''}`}>
              <div className={`flex flex-wrap items-center gap-2 ${alignCenter ? 'justify-center' : ''}`}>
                <h1
                  className="text-[24px] font-semibold tracking-[-0.025em] sm:text-[28px]"
                  style={{ color: theme.textPrimary, fontFamily: theme.fontHeading }}
                >
                  {profile.displayName}
                </h1>
                {vis.verifiedBadge && profile.verified && (
                  <span
                    title={profile.verifiedLabel || 'Verified Pendiv Creator'}
                    className="inline-flex items-center gap-1 text-[12px] font-medium"
                    style={{ color: header.accentColor }}
                  >
                    <BadgeCheck className="h-4 w-4" />
                  </span>
                )}
                <span className="font-mono text-[13px]" style={{ color: theme.textMuted }}>
                  /@{profile.displayUsername}
                </span>
                {vis.status && (
                  <span
                    className="inline-flex items-center gap-1.5 text-[11.5px] font-medium"
                    style={{ color: statusInfo.color }}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: statusInfo.color }}
                    />
                    {statusInfo.label}
                  </span>
                )}
              </div>

              {vis.title && profile.professionalTitle && (
                <p className="text-[14.5px] font-medium" style={{ color: theme.textPrimary }}>
                  {profile.professionalTitle}
                </p>
              )}

              {vis.bio && profile.bio && (
                <p className="max-w-2xl text-[13.5px] leading-relaxed" style={{ color: theme.textMuted }}>
                  {profile.bio}
                </p>
              )}

              {/* Metadata Row — cleanly separated with inline middots */}
              <div
                className={`flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[12px] ${
                  alignCenter ? 'justify-center' : ''
                }`}
                style={{ color: theme.textMuted }}
              >
                {vis.organization && profile.organizationAffiliation && (
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5" />
                    {profile.organizationAffiliation}
                  </span>
                )}
                {vis.location && profile.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {profile.location}
                  </span>
                )}
                {vis.website && profile.website && (
                  <a
                    href={sanitizeHttpUrl(profile.website) || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:underline"
                    style={{ color: header.accentColor }}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    {profile.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                  </a>
                )}
                {vis.joinDate && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    Joined {joinedFormatted}
                  </span>
                )}
              </div>

              {/* Followers / Following & Social Links */}
              <div
                className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-[12.5px] ${
                  alignCenter ? 'justify-center' : ''
                }`}
              >
                {social.followersCount !== null && (
                  <button
                    type="button"
                    onClick={() => onOpenConnections('followers')}
                    className="hover:underline"
                    style={{ color: theme.textMuted }}
                  >
                    <strong className="font-mono tabular-nums" style={{ color: theme.textPrimary }}>
                      {social.followersCount}
                    </strong>{' '}
                    followers
                  </button>
                )}
                {social.followingCount !== null && (
                  <button
                    type="button"
                    onClick={() => onOpenConnections('following')}
                    className="hover:underline"
                    style={{ color: theme.textMuted }}
                  >
                    <strong className="font-mono tabular-nums" style={{ color: theme.textPrimary }}>
                      {social.followingCount}
                    </strong>{' '}
                    following
                  </button>
                )}
                {social.isMutual && (
                  <span className="font-mono text-[11px]" style={{ color: header.accentColor }}>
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
                      className="inline-flex items-center gap-1 text-[12px] hover:underline"
                      style={{ color: theme.textMuted }}
                    >
                      <span>{item.label}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
              </div>
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {viewerIsOwner && onOpenStudio && (
              <button
                type="button"
                onClick={onOpenStudio}
                className="inline-flex h-9 items-center gap-2 px-3.5 text-[12.5px] font-semibold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: theme.buttonBg,
                  color: theme.buttonText,
                  borderRadius: `${theme.buttonRadiusPx}px`,
                }}
              >
                Open Profile Studio
              </button>
            )}

            {!viewerIsOwner && vis.followButton && (
              <button
                type="button"
                onClick={onToggleFollow}
                className="inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold transition-all"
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
                className="inline-flex h-9 items-center gap-1.5 border px-3 text-[12.5px] font-medium transition-colors hover:border-white/40"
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
                aria-label="Share profile and QR code"
                className="inline-flex h-9 items-center gap-1.5 border px-3 text-[12.5px] font-medium transition-colors hover:border-white/40"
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
                aria-label="Additional profile actions"
                className="flex h-9 w-9 items-center justify-center border transition-colors hover:border-white/40"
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
                    QR Code & Embed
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
    </section>
  );
}
