import { useState } from 'react';
import {
  BadgeCheck,
  Ban,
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
  Building2,
  Calendar,
} from 'lucide-react';
import type {
  AuthorizedPublicProfile,
  ProfileHeaderConfig,
  ProfileLayoutVariant,
  ProfileThemeTokens,
} from '../../types/profile';
import { sanitizeHttpUrl } from '../../utils/profileSanitizer';

interface ProfileHeaderBannerProps {
  profileData: AuthorizedPublicProfile;
  layoutVariant?: ProfileLayoutVariant;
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
  layoutVariant = 'classic',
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

  const isSidebar = layoutVariant === 'sidebar';
  const isMinimal = layoutVariant === 'minimal';
  const isMagazine = layoutVariant === 'magazine';

  const showBanner =
    !isMinimal &&
    !isSidebar &&
    vis.banner &&
    header.position !== 'compact-bar';

  const bannerHeightClass =
    header.bannerHeight === 'tall'
      ? 'h-48 sm:h-56'
      : header.bannerHeight === 'compact'
      ? 'h-24 sm:h-32'
      : 'h-36 sm:h-44';

  const avatarShapeClass =
    header.avatarShape === 'circle'
      ? 'rounded-full'
      : header.avatarShape === 'square'
      ? 'rounded-md'
      : 'rounded-xl';

  const alignCenter = !isSidebar && header.alignment === 'center';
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
          className="inline-flex items-center gap-1 underline-offset-4 hover:underline"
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

  const renderAvatar = (sizeClass: string, overlapBanner = false) => {
    if (!vis.avatar) return null;
    return (
      <div
        className={`relative shrink-0 overflow-hidden border ${avatarShapeClass} ${
          overlapBanner ? '-mt-12 sm:-mt-14' : ''
        } ${sizeClass}`}
        style={{
          borderColor: overlapBanner ? theme.canvasBg : theme.borderColor,
          borderWidth: overlapBanner ? '3px' : '1px',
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
            className="flex h-full w-full items-center justify-center text-[24px] font-semibold"
            style={{
              backgroundColor: '#18181B',
              color: theme.textPrimary,
            }}
          >
            {profile.displayName[0]?.toUpperCase() ||
              profile.displayUsername[0]?.toUpperCase() || (
                <User className="h-7 w-7 opacity-60" />
              )}
          </div>
        )}
      </div>
    );
  };

  const renderMoreMenu = (fullDropdownLeft = false) => (
    <div className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        aria-label="More profile options"
        className="flex h-9 w-9 items-center justify-center border transition-colors hover:border-[#3A3A3A]"
        style={{
          backgroundColor: theme.surfaceBg,
          borderColor: theme.borderColor,
          color: theme.textPrimary,
          borderRadius: `${theme.buttonRadiusPx}px`,
        }}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {menuOpen && (
        <div
          className={`absolute top-full z-30 mt-1.5 w-52 rounded-lg border p-1.5 ${
            fullDropdownLeft ? 'left-0' : 'right-0'
          }`}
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

  const renderPrimaryActions = (stacked = false) => (
    <div
      className={`flex shrink-0 flex-wrap items-center gap-2 ${
        stacked ? 'w-full' : alignCenter ? 'justify-center' : ''
      }`}
      onClick={(e) => e.stopPropagation()}
    >
      {viewerIsOwner && onToggleEditMode && (
        <button
          type="button"
          onClick={onToggleEditMode}
          className={`inline-flex h-9 items-center justify-center gap-2 px-3.5 text-[13px] font-medium transition-colors ${
            stacked ? 'w-full' : ''
          }`}
          style={{
            backgroundColor: isEditing ? theme.surfaceBg : theme.buttonBg,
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
          className={`inline-flex h-9 items-center justify-center gap-1.5 px-4 text-[13px] font-semibold transition-colors ${
            stacked ? 'w-full' : ''
          }`}
          style={{
            backgroundColor: social.isFollowing ? theme.surfaceBg : theme.buttonBg,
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

      <div className={`flex items-center gap-2 ${stacked ? 'w-full' : ''}`}>
        {!viewerIsOwner && vis.messageButton && social.canMessage && (
          <button
            type="button"
            onClick={onOpenMessage}
            className={`inline-flex h-9 items-center justify-center gap-1.5 border px-3 text-[13px] font-medium transition-colors hover:border-[#3A3A3A] ${
              stacked ? 'flex-1' : ''
            }`}
            style={{
              backgroundColor: theme.surfaceBg,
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
            className={`inline-flex h-9 items-center justify-center gap-1.5 border px-3 text-[13px] font-medium transition-colors hover:border-[#3A3A3A] ${
              stacked ? 'flex-1' : ''
            }`}
            style={{
              backgroundColor: theme.surfaceBg,
              borderColor: theme.borderColor,
              color: theme.textPrimary,
              borderRadius: `${theme.buttonRadiusPx}px`,
            }}
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Share</span>
          </button>
        )}

        {renderMoreMenu(stacked)}
      </div>
    </div>
  );

  // ── 1. SIDEBAR RAIL LAYOUT HEADER ────────────────────────────────────────────
  if (isSidebar) {
    return (
      <header
        onClick={onSelectInEditor}
        className={`pendiv-profile-header overflow-hidden border p-6 transition-colors ${
          onSelectInEditor ? 'cursor-pointer' : ''
        } ${isSelectedInEditor ? 'ring-1' : ''}`}
        style={{
          backgroundColor: theme.surfaceBg,
          borderColor: theme.borderColor,
          borderRadius: `${theme.cardRadiusPx}px`,
          ['--tw-ring-color' as string]: isSelectedInEditor ? theme.accentColor : undefined,
        }}
      >
        {header.bannerImageUrl && vis.banner && (
          <div
            className="-mx-6 -mt-6 mb-5 h-24 overflow-hidden border-b"
            style={{ borderColor: theme.borderColor }}
          >
            <img
              src={sanitizeHttpUrl(header.bannerImageUrl)}
              alt={`${profile.displayName || profile.displayUsername} cover`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <div className="space-y-4">
          {renderAvatar('h-20 w-20', false)}

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h1
                className="text-[22px] font-semibold leading-[1.2] tracking-[-0.025em]"
                style={{ color: theme.textPrimary, fontFamily: theme.fontHeading }}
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
              <p className="font-mono text-[12.5px]" style={{ color: theme.textMuted }}>
                @{profile.displayUsername}
              </p>
            )}
            {vis.title && profile.professionalTitle && (
              <p className="pt-1 text-[14px] font-medium" style={{ color: theme.textPrimary }}>
                {profile.professionalTitle}
              </p>
            )}
          </div>

          {vis.bio && (profile.bio || viewerIsOwner) && (
            <p className="text-[13.5px] leading-[1.6]" style={{ color: theme.textMuted }}>
              {profile.bio || 'No description provided.'}
            </p>
          )}

          {(social.followersCount !== null || social.followingCount !== null) && (
            <div className="flex flex-wrap items-center gap-4 pt-1 text-[12.5px]">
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
            </div>
          )}

          <div className="pt-1">{renderPrimaryActions(true)}</div>

          {metadataItems.length > 0 && (
            <div
              className="space-y-2 border-t pt-4 text-[12.5px]"
              style={{ borderColor: theme.borderColor, color: theme.textMuted }}
            >
              {metadataItems.map((item) => (
                <div key={item.key} className="flex items-center gap-2 min-w-0">
                  {item.icon}
                  <span className="truncate">{item.node}</span>
                </div>
              ))}
            </div>
          )}

          {vis.socialLinks && integrations.length > 0 && (
            <div
              className="flex flex-wrap gap-x-3.5 gap-y-1.5 border-t pt-4 text-[12px]"
              style={{ borderColor: theme.borderColor }}
            >
              {integrations.slice(0, 6).map((item) => (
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
          )}
        </div>
      </header>
    );
  }

  // ── 2. MINIMAL LAYOUT HEADER (Typography-focused, no banner box) ─────────────
  if (isMinimal) {
    return (
      <header
        onClick={onSelectInEditor}
        className={`pendiv-profile-header border-b pb-8 transition-colors ${
          onSelectInEditor ? 'cursor-pointer rounded-lg' : ''
        } ${isSelectedInEditor ? 'ring-1 ring-offset-4 ring-offset-transparent' : ''}`}
        style={{
          borderColor: theme.borderColor,
          ['--tw-ring-color' as string]: isSelectedInEditor ? theme.accentColor : undefined,
        }}
      >
        <div
          className={`flex flex-col gap-6 ${
            alignCenter ? 'items-center text-center' : 'md:flex-row md:items-start md:justify-between'
          }`}
        >
          <div className={`min-w-0 flex-1 space-y-3 ${alignCenter ? 'flex flex-col items-center' : ''}`}>
            <div className={`flex items-center gap-4 ${alignCenter ? 'flex-col' : ''}`}>
              {renderAvatar('h-14 w-14', false)}
              <div>
                <div className={`flex flex-wrap items-center gap-2 ${alignCenter ? 'justify-center' : ''}`}>
                  <h1
                    className="text-[28px] font-semibold leading-[1.15] tracking-[-0.03em] sm:text-[34px]"
                    style={{ color: theme.textPrimary, fontFamily: theme.fontHeading }}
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
                <div
                  className={`mt-1 flex flex-wrap items-center gap-x-2 text-[13px] ${
                    alignCenter ? 'justify-center' : ''
                  }`}
                  style={{ color: theme.textMuted }}
                >
                  {profile.displayName && (
                    <span className="font-mono text-[12.5px]">@{profile.displayUsername}</span>
                  )}
                  {vis.title && profile.professionalTitle && (
                    <>
                      {profile.displayName && <span className="opacity-35">·</span>}
                      <span style={{ color: theme.textPrimary }}>{profile.professionalTitle}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {vis.bio && (profile.bio || viewerIsOwner) && (
              <p
                className={`max-w-[60ch] text-[15px] leading-[1.7] ${alignCenter ? 'mx-auto' : ''}`}
                style={{ color: theme.textMuted }}
              >
                {profile.bio || 'No description provided.'}
              </p>
            )}

            {(metadataItems.length > 0 || social.followersCount !== null || integrations.length > 0) && (
              <div
                className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-[12.5px] ${
                  alignCenter ? 'justify-center' : ''
                }`}
                style={{ color: theme.textMuted }}
              >
                {metadataItems.map((item, idx) => (
                  <span key={item.key} className="inline-flex items-center gap-2">
                    {idx > 0 && <span className="opacity-35">·</span>}
                    {item.node}
                  </span>
                ))}
                {social.followersCount !== null && (
                  <>
                    {metadataItems.length > 0 && <span className="opacity-35">·</span>}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenConnections('followers');
                      }}
                      className="hover:underline underline-offset-4"
                    >
                      <strong className="font-mono font-medium tabular-nums" style={{ color: theme.textPrimary }}>
                        {social.followersCount}
                      </strong>{' '}
                      followers
                    </button>
                  </>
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
                    >
                      <span className="opacity-35 mr-1">·</span>
                      <span>{item.label}</span>
                      <ExternalLink className="h-3 w-3 opacity-60" />
                    </a>
                  ))}
              </div>
            )}
          </div>

          <div className="pt-1">{renderPrimaryActions(false)}</div>
        </div>
      </header>
    );
  }

  // ── 3. MAGAZINE LAYOUT HEADER (Editorial masthead) ───────────────────────────
  if (isMagazine) {
    return (
      <header
        onClick={onSelectInEditor}
        className={`pendiv-profile-header space-y-6 transition-colors ${
          onSelectInEditor ? 'cursor-pointer rounded-lg' : ''
        } ${isSelectedInEditor ? 'ring-1 ring-offset-4 ring-offset-transparent' : ''}`}
        style={{
          ['--tw-ring-color' as string]: isSelectedInEditor ? theme.accentColor : undefined,
        }}
      >
        <div
          className="flex flex-col justify-between gap-6 border-b pb-7 md:flex-row md:items-end"
          style={{ borderColor: theme.borderColor }}
        >
          <div className="flex items-start gap-5">
            {renderAvatar('h-20 w-20 sm:h-24 sm:w-24', false)}
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11.5px]" style={{ color: theme.accentColor }}>
                <span>@{profile.displayUsername}</span>
                {vis.location && profile.location && (
                  <>
                    <span className="opacity-40">/</span>
                    <span style={{ color: theme.textMuted }}>{profile.location}</span>
                  </>
                )}
                {vis.status && statusText && (
                  <>
                    <span className="opacity-40">/</span>
                    <span style={{ color: theme.textMuted }}>{statusText}</span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <h1
                  className="text-[32px] font-semibold leading-[1.08] tracking-[-0.035em] sm:text-[42px]"
                  style={{ color: theme.textPrimary, fontFamily: theme.fontHeading }}
                >
                  {profile.displayName || `@${profile.displayUsername}`}
                </h1>
                {vis.verifiedBadge && profile.verified && (
                  <BadgeCheck
                    className="h-5 w-5 shrink-0"
                    style={{ color: header.accentColor || theme.accentColor }}
                    aria-label="Verified"
                  />
                )}
              </div>

              {vis.title && profile.professionalTitle && (
                <p className="text-[16px] font-medium" style={{ color: theme.textPrimary }}>
                  {profile.professionalTitle}
                </p>
              )}

              {vis.bio && (profile.bio || viewerIsOwner) && (
                <p className="max-w-[62ch] text-[14.5px] leading-[1.65]" style={{ color: theme.textMuted }}>
                  {profile.bio || 'No description provided.'}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col items-start gap-3 md:items-end">
            {renderPrimaryActions(false)}
            <div className="flex flex-wrap items-center gap-3 text-[12px]" style={{ color: theme.textMuted }}>
              {social.followersCount !== null && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenConnections('followers');
                  }}
                  className="hover:underline underline-offset-4"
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
                >
                  <strong className="font-mono font-medium tabular-nums" style={{ color: theme.textPrimary }}>
                    {social.followingCount}
                  </strong>{' '}
                  following
                </button>
              )}
              {vis.website && profile.website && (
                <a
                  href={sanitizeHttpUrl(profile.website) || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 underline-offset-4 hover:underline"
                  style={{ color: theme.accentColor }}
                >
                  <span>{profile.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        </div>

        {showBanner && header.bannerImageUrl && (
          <div
            className="aspect-[21/7] w-full overflow-hidden border"
            style={{
              borderColor: theme.borderColor,
              borderRadius: `${theme.cardRadiusPx}px`,
              backgroundColor: theme.surfaceBg,
            }}
          >
            <img
              src={sanitizeHttpUrl(header.bannerImageUrl)}
              alt={`${profile.displayName || profile.displayUsername} feature cover`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        )}
      </header>
    );
  }

  // ── 4. CLASSIC LAYOUT HEADER (Balanced Full-Width) ───────────────────────────
  return (
    <header
      onClick={onSelectInEditor}
      className={`pendiv-profile-header relative transition-colors ${
        onSelectInEditor ? 'cursor-pointer rounded-lg' : ''
      } ${isSelectedInEditor ? 'ring-1 ring-offset-4 ring-offset-transparent' : ''}`}
      style={{
        ['--tw-ring-color' as string]: isSelectedInEditor ? header.accentColor : undefined,
      }}
    >
      {showBanner && (
        <div
          className={`relative w-full overflow-hidden border ${bannerHeightClass}`}
          style={{
            background: header.bannerBackground || theme.surfaceBg,
            borderColor: theme.borderColor,
            borderRadius: `${theme.cardRadiusPx}px`,
          }}
        >
          {header.bannerImageUrl && (
            <img
              src={sanitizeHttpUrl(header.bannerImageUrl)}
              alt={`${profile.displayName || profile.displayUsername} cover`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          )}
        </div>
      )}

      <div className={showBanner ? 'pt-4 pb-2' : 'pt-1 pb-2'}>
        <div
          className={`flex flex-col gap-5 ${
            alignCenter
              ? 'items-center text-center'
              : 'md:flex-row md:items-end md:justify-between'
          }`}
        >
          <div
            className={`flex flex-col gap-4 ${
              alignCenter ? 'items-center' : 'sm:flex-row sm:items-end'
            }`}
          >
            {renderAvatar('h-20 w-20 sm:h-24 sm:w-24', showBanner)}

            <div className={`min-w-0 space-y-1.5 ${alignCenter ? 'max-w-2xl' : ''}`}>
              <div
                className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${
                  alignCenter ? 'justify-center' : ''
                }`}
              >
                <h1
                  className="text-[26px] font-semibold leading-[1.15] tracking-[-0.025em] sm:text-[30px]"
                  style={{
                    color: theme.textPrimary,
                    fontFamily: theme.fontHeading,
                  }}
                >
                  {profile.displayName || `@${profile.displayUsername}`}
                </h1>
                {vis.verifiedBadge && profile.verified && (
                  <span
                    title={profile.verifiedLabel || 'Verified Pendiv Member'}
                    className="inline-flex items-center"
                    style={{ color: header.accentColor || theme.accentColor }}
                  >
                    <BadgeCheck className="h-4 w-4" aria-label="Verified" />
                  </span>
                )}
                {profile.displayName && (
                  <span className="font-mono text-[12.5px]" style={{ color: theme.textMuted }}>
                    @{profile.displayUsername}
                  </span>
                )}
              </div>

              {vis.title && profile.professionalTitle && (
                <p className="text-[14.5px] font-medium" style={{ color: theme.textPrimary }}>
                  {profile.professionalTitle}
                </p>
              )}

              {vis.bio && (profile.bio || viewerIsOwner) && (
                <p
                  className={`max-w-[60ch] text-[13.5px] leading-[1.6] ${
                    alignCenter ? 'mx-auto' : ''
                  }`}
                  style={{ color: theme.textMuted }}
                >
                  {profile.bio || 'No description provided.'}
                </p>
              )}

              {metadataItems.length > 0 && (
                <div
                  className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-[12px] ${
                    alignCenter ? 'justify-center' : ''
                  }`}
                  style={{ color: theme.textMuted }}
                >
                  {metadataItems.map((item, idx) => (
                    <span key={item.key} className="inline-flex items-center gap-1.5">
                      {idx > 0 && <span aria-hidden="true" className="opacity-35">·</span>}
                      {item.node}
                    </span>
                  ))}
                </div>
              )}

              {(social.followersCount !== null ||
                social.followingCount !== null ||
                (vis.socialLinks && integrations.length > 0)) && (
                <div
                  className={`flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[12px] ${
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
                    <span className="text-[12px]" style={{ color: header.accentColor || theme.accentColor }}>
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
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </a>
                    ))}
                </div>
              )}
            </div>
          </div>

          {renderPrimaryActions(false)}
        </div>
      </div>
    </header>
  );
}
