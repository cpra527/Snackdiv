import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { getRoutePath, shouldHandleSpaClick } from '../../utils/routes';
import {
  Ban,
  Building2,
  Cake,
  Calendar,
  Camera,
  Check,
  Clock,
  ExternalLink,
  Flag,
  ImagePlus,
  Link2,
  Loader2,
  Mail,
  MapPin,
  MoreHorizontal,
  QrCode,
  Share2,
  User,
  UserCheck,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  AuthorizedPublicProfile,
  ProfileHeaderConfig,
  ProfileThemeTokens,
} from '../../types/profile';
import { getDisplayNameFontFamily, getTechIconKey } from '../../data/techCatalog';
import { sanitizeHttpUrl, sanitizeMediaOrHttpUrl } from '../../utils/profileSanitizer';
import { TechIcon } from './TechIcon';
import { GOLD_BADGE_ICON_URL } from '../views/GoldBadgeView';
import type { EditableProfileField } from './InlineFieldModal';

interface ProfileHeaderBannerProps {
  profileData: AuthorizedPublicProfile;
  headerOverride?: ProfileHeaderConfig;
  theme: ProfileThemeTokens;
  onEditField?: (field: EditableProfileField) => void;
  onUploadAvatarFile?: (file: File) => Promise<void>;
  onUploadBannerFile?: (file: File) => Promise<void>;
  onToggleFollow: () => void;
  onFriendAction?: (action: 'request' | 'accept' | 'decline' | 'remove') => void;
  onOpenMessage: () => void;
  onOpenShareModal: () => void;
  onOpenConnections: (tab: 'followers' | 'following') => void;
  onBlockUser: (restrictedOnly: boolean) => void;
  onReportUser: () => void;
  onCopyUrl: () => void;
  onOpenGoldBadge?: () => void;
  onOpenBirthdayDocs?: () => void;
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
  onEditField,
  onUploadAvatarFile,
  onUploadBannerFile,
  onToggleFollow,
  onFriendAction,
  onOpenMessage,
  onOpenShareModal,
  onOpenConnections,
  onBlockUser,
  onReportUser,
  onCopyUrl,
  onOpenGoldBadge,
  onOpenBirthdayDocs,
}: ProfileHeaderBannerProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [goldPopoverOpen, setGoldPopoverOpen] = useState(false);
  const [birthdayNoticeOpen, setBirthdayNoticeOpen] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const goldPopoverRef = useRef<HTMLDivElement>(null);
  const goldBadgeBtnRef = useRef<HTMLButtonElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const { profile, identity, integrations, social, viewerIsOwner } = profileData;

  const canInlineEdit = Boolean(viewerIsOwner && onEditField);

  useEffect(() => {
    if (!goldPopoverOpen && !menuOpen) return;
    let touchStartX = 0;
    let touchStartY = 0;

    const isInsideGold = (target: Node | null) =>
      Boolean(
        target &&
          (goldPopoverRef.current?.contains(target) ||
            goldBadgeBtnRef.current?.contains(target))
      );

    const isInsideMoreMenu = (target: Node | null) =>
      Boolean(target && moreMenuRef.current?.contains(target));

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (goldPopoverOpen && !isInsideGold(target)) {
        setGoldPopoverOpen(false);
      }
      if (menuOpen && !isInsideMoreMenu(target)) {
        setMenuOpen(false);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) {
        touchStartX = t.clientX;
        touchStartY = t.clientY;
      }
      const target = e.target as Node | null;
      if (goldPopoverOpen && !isInsideGold(target)) {
        setGoldPopoverOpen(false);
      }
      if (menuOpen && !isInsideMoreMenu(target)) {
        setMenuOpen(false);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      const dx = Math.abs(t.clientX - touchStartX);
      const dy = Math.abs(t.clientY - touchStartY);
      if (dx > 12 || dy > 12) {
        if (menuOpen) setMenuOpen(false);
        if (goldPopoverOpen) setGoldPopoverOpen(false);
      }
    };

    const onScroll = () => {
      if (menuOpen) setMenuOpen(false);
      if (goldPopoverOpen) setGoldPopoverOpen(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGoldPopoverOpen(false);
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('scroll', onScroll, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [goldPopoverOpen, menuOpen]);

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

  const mobilePos = profile.mobileAvatarPosition ?? 'left';
  const mobileAvatarRowAlign =
    mobilePos === 'center'
      ? 'justify-center lg:justify-start'
      : mobilePos === 'right'
      ? 'justify-end lg:justify-start'
      : 'justify-start';
  const mobileTextAlign =
    mobilePos === 'center'
      ? 'text-center lg:text-left'
      : mobilePos === 'right'
      ? 'text-right lg:text-left'
      : 'text-left';

  const cardBannerImage = header.bannerImageUrl
    ? sanitizeMediaOrHttpUrl(header.bannerImageUrl)
    : '';

  const displayNameFontFamily = getDisplayNameFontFamily(profile.displayNameFont);

  const hasAvailability = Boolean(
    identity.availability.engagementTypes.length > 0 ||
      identity.availability.responseTime
  );

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUploadAvatarFile) return;
    setUploadingAvatar(true);
    try {
      await onUploadAvatarFile(file);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleBannerSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUploadBannerFile) return;
    setUploadingBanner(true);
    try {
      await onUploadBannerFile(file);
    } finally {
      setUploadingBanner(false);
    }
  };

  const metadataItems: Array<{
    key: string;
    field?: EditableProfileField;
    icon?: React.ReactNode;
    node: React.ReactNode;
  }> = [];

  if (vis.organization && (profile.organizationAffiliation || canInlineEdit)) {
    metadataItems.push({
      key: 'org',
      field: 'organization',
      icon: <Building2 className="h-3.5 w-3.5 shrink-0 opacity-60" />,
      node: (
        <span className={profile.organizationAffiliation ? '' : 'opacity-45'}>
          {profile.organizationAffiliation || 'Add organization'}
        </span>
      ),
    });
  }
  if (vis.location && (profile.location || canInlineEdit)) {
    metadataItems.push({
      key: 'loc',
      field: 'location',
      icon: <MapPin className="h-3.5 w-3.5 shrink-0 opacity-60" />,
      node: (
        <span className={profile.location ? '' : 'opacity-45'}>
          {profile.location || 'Add location'}
        </span>
      ),
    });
  }
  if (vis.website && (profile.website || canInlineEdit)) {
    const cleanSite = profile.website
      ? profile.website.replace(/^https?:\/\//, '').replace(/\/$/, '')
      : '';
    metadataItems.push({
      key: 'web',
      field: 'website',
      icon: <Link2 className="h-3.5 w-3.5 shrink-0 opacity-60" />,
      node: profile.website ? (
        canInlineEdit ? (
          <span className="truncate" style={{ color: header.accentColor || theme.accentColor }}>
            {cleanSite}
          </span>
        ) : (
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
        )
      ) : (
        <span className="opacity-45">Add website</span>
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
  const birthdayValue = profile.birthday ?? '';
  const birthdayLocked = Boolean(birthdayValue || profile.birthdayLocked);
  const birthdayFormatted = (() => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthdayValue);
    if (!m) return '';
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });
  })();

  if (vis.birthday !== false && (birthdayFormatted || canInlineEdit)) {
    metadataItems.push({
      key: 'birthday',
      field: 'birthday',
      icon: <Cake className="h-3.5 w-3.5 shrink-0 opacity-60" />,
      node: (
        <span className={birthdayFormatted ? '' : 'opacity-45'}>
          {birthdayFormatted ? `Born ${birthdayFormatted}` : 'Add birthday'}
        </span>
      ),
    });
  }
  if (vis.status && (statusText || canInlineEdit)) {
    metadataItems.push({
      key: 'status',
      field: 'status',
      node: (
        <span className={statusText ? '' : 'opacity-45'}>
          {statusText || 'Set status'}
        </span>
      ),
    });
  }

  const renderMoreMenu = () => (
    <div ref={moreMenuRef} className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        aria-label="More profile options"
        aria-expanded={menuOpen}
        className="flex h-9 w-9 items-center justify-center border transition-colors hover:border-[#343434]"
        style={{
          backgroundColor: '#090811',
          borderColor: theme.borderColor || '#202020',
          color: '#FFFFFF',
          borderRadius: `${theme.buttonRadiusPx}px`,
        }}
      >
        <MoreHorizontal className="h-4 w-4 text-white" />
      </button>

      {menuOpen && (
        <div
          className="absolute right-0 top-full z-30 mt-1.5 w-52 rounded-xl border p-1.5 shadow-xl"
          style={{
            backgroundColor: '#090811',
            borderColor: '#202020',
          }}
        >
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onCopyUrl();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] text-white/90 hover:bg-white/[0.06]"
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
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] text-white/90 hover:bg-white/[0.06]"
          >
            <QrCode className="h-3.5 w-3.5" style={{ color: theme.accentColor }} />
            Share &amp; QR Code
          </button>
          {!viewerIsOwner && (
            <>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onBlockUser(true);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] text-white/90 hover:bg-white/[0.06]"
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
  );

  return (
    <aside
      aria-label="Profile card"
      className="pendiv-profile-header relative overflow-hidden border shadow-[0_24px_60px_-36px_rgba(124,58,237,0.45)] transition-colors"
      style={{
        backgroundColor: '#0E0C17',
        borderColor: 'rgba(255,255,255,0.1)',
        borderRadius: `${theme.cardRadiusPx}px`,
        fontFamily: theme.fontBody,
      }}
    >
      {/* Hidden file inputs for Profile Picture & Card Image uploads */}
      {viewerIsOwner && onUploadAvatarFile && (
        <input
          ref={avatarInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={handleAvatarSelected}
          className="hidden"
        />
      )}
      {viewerIsOwner && onUploadBannerFile && (
        <input
          ref={bannerInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={handleBannerSelected}
          className="hidden"
        />
      )}

      {/* Full-card background image with top-to-bottom fade into obsidian, or subtle reference aura header */}
      {cardBannerImage ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{ borderRadius: `${Math.max(0, theme.cardRadiusPx - 1)}px` }}
        >
          <img
            src={cardBannerImage}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-top"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(to bottom, rgba(8,7,13,0.18) 0%, rgba(11,10,18,0.68) 42%, #0E0C17 78%, #0E0C17 100%)',
            }}
          />
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="tressle-card-warm pointer-events-none absolute inset-x-0 top-0 h-28 opacity-85"
          style={{
            maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.25) 68%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.25) 68%, transparent 100%)',
          }}
        />
      )}

      {/* Tiny edit icon ONLY for Card Image */}
      {viewerIsOwner && onUploadBannerFile && (
        <button
          type="button"
          onClick={() => bannerInputRef.current?.click()}
          disabled={uploadingBanner}
          aria-label="Change card image"
          title="Change card image"
          className="absolute right-3 top-3 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.18] bg-black/65 text-white/85 backdrop-blur-sm transition-colors hover:bg-black/85 hover:text-white disabled:opacity-60"
        >
          {uploadingBanner ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ImagePlus className="h-3.5 w-3.5" />
          )}
        </button>
      )}

      <div className="relative z-10 space-y-5 p-5 sm:p-6">
        {/* Identity Block */}
        <div className="space-y-3">
          {vis.avatar && (
            <div className={`relative z-10 flex ${mobileAvatarRowAlign}`}>
              <div className="relative shrink-0">
                <div
                  className={`relative h-[76px] w-[76px] shrink-0 overflow-hidden sm:h-[84px] sm:w-[84px] ${avatarShapeClass}`}
                  style={{
                    backgroundColor: '#111113',
                    border: cardBannerImage
                      ? '3px solid rgba(0,0,0,0.72)'
                      : '2px solid #202020',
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
                      className="flex h-full w-full items-center justify-center text-[24px] font-semibold"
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

                {/* Tiny edit icon ONLY for Profile Picture */}
                {viewerIsOwner && onUploadAvatarFile && (
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={uploadingAvatar}
                    aria-label="Change profile picture"
                    title="Change profile picture"
                    className="absolute -bottom-1 -right-1 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-white/[0.2] bg-[#111114] text-white transition-colors hover:bg-[#7C3AED] disabled:opacity-60"
                  >
                    {uploadingAvatar ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Camera className="h-3 w-3" />
                    )}
                  </button>
                )}
              </div>
            </div>
          )}

          <div className={`min-w-0 space-y-1 ${mobileTextAlign}`}>
            <div
              className={`flex flex-wrap items-center gap-1.5 ${mobileAvatarRowAlign}`}
            >
              {canInlineEdit ? (
                <button
                  type="button"
                  onClick={() => onEditField?.('displayName')}
                  className="no-btn-shadow max-w-full truncate text-left text-[22px] font-semibold leading-[1.2] tracking-[-0.025em] transition-opacity hover:opacity-75"
                  style={{ color: theme.textPrimary, fontFamily: displayNameFontFamily }}
                >
                  {profile.displayName || `@${profile.displayUsername}`}
                </button>
              ) : (
                <h1
                  className="truncate text-[22px] font-semibold leading-[1.2] tracking-[-0.025em]"
                  style={{ color: theme.textPrimary, fontFamily: displayNameFontFamily }}
                >
                  {profile.displayName || `@${profile.displayUsername}`}
                </h1>
              )}
              {profile.goldBadge && (
                <button
                  ref={goldBadgeBtnRef}
                  type="button"
                  aria-label="Tressle Gold Badge"
                  aria-expanded={goldPopoverOpen}
                  onClick={(e) => {
                    e.stopPropagation();
                    setGoldPopoverOpen((v) => !v);
                  }}
                  className="no-btn-shadow inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-sm focus:outline-none focus:ring-1 focus:ring-[#8B5CF6]"
                >
                  <img
                    src={GOLD_BADGE_ICON_URL}
                    alt="Gold Badge"
                    className="h-[18px] w-[18px] object-contain"
                  />
                </button>
              )}
            </div>

            <AnimatePresence initial={false}>
              {profile.goldBadge && goldPopoverOpen && (
                <motion.div
                  ref={goldPopoverRef}
                  initial={{ opacity: 0, height: 0, y: -4 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  role="dialog"
                  aria-label="Gold Badge information"
                  onClick={(e) => e.stopPropagation()}
                  className="overflow-hidden pt-1.5"
                >
                  <div className="tressle-glass w-full rounded-xl px-3 py-2.5 text-left text-[12px] leading-[1.5] text-[#D8D5E8]">
                    This account is marked as a representative of Tressle.{' '}
                    <a
                      href={getRoutePath('gold-badge')}
                      onClick={(e) => {
                        if (shouldHandleSpaClick(e)) {
                          e.preventDefault();
                          setGoldPopoverOpen(false);
                          onOpenGoldBadge?.();
                        }
                      }}
                      className="font-medium text-[#C4B5FD] underline-offset-2 hover:underline"
                    >
                      Learn More
                    </a>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {canInlineEdit ? (
              <button
                type="button"
                onClick={() => onEditField?.('username')}
                className="no-btn-shadow block text-[12.5px] transition-opacity hover:opacity-75"
                style={{ color: theme.textMuted }}
              >
                @{profile.displayUsername}
              </button>
            ) : (
              profile.displayName && (
                <p className="text-[12.5px]" style={{ color: theme.textMuted }}>
                  @{profile.displayUsername}
                </p>
              )
            )}

            {vis.title && (profile.professionalTitle || canInlineEdit) && (
              canInlineEdit ? (
                <button
                  type="button"
                  onClick={() => onEditField?.('title')}
                  className={`no-btn-shadow block pt-0.5 text-left text-[13.5px] font-medium transition-opacity hover:opacity-75 ${
                    profile.professionalTitle ? '' : 'opacity-45'
                  }`}
                  style={{ color: theme.textPrimary }}
                >
                  {profile.professionalTitle || 'Add title'}
                </button>
              ) : (
                <p className="pt-0.5 text-[13.5px] font-medium" style={{ color: theme.textPrimary }}>
                  {profile.professionalTitle}
                </p>
              )
            )}
          </div>
        </div>

        {/* Biography */}
        {vis.bio && (profile.bio || canInlineEdit) && (
          canInlineEdit ? (
            <button
              type="button"
              onClick={() => onEditField?.('bio')}
              className={`no-btn-shadow block w-full text-left text-[13.5px] leading-[1.6] transition-opacity hover:opacity-75 ${
                profile.bio ? '' : 'opacity-45'
              }`}
              style={{ color: theme.textMuted }}
            >
              {profile.bio || 'Add bio'}
            </button>
          ) : (
            <p className="text-[13.5px] leading-[1.6]" style={{ color: theme.textMuted }}>
              {profile.bio}
            </p>
          )
        )}

        {/* Follower / Following / Friends Counts */}
        {(social.followersCount !== null ||
          social.followingCount !== null ||
          social.friendsCount !== null) && (
          <div className="flex flex-wrap items-center gap-4 text-[12.5px]">
            {social.followersCount !== null && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenConnections('followers');
                }}
                className="no-btn-shadow underline-offset-4 hover:underline"
                style={{ color: theme.textMuted }}
              >
                <strong
                  className="font-semibold tabular-nums"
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
                className="no-btn-shadow underline-offset-4 hover:underline"
                style={{ color: theme.textMuted }}
              >
                <strong
                  className="font-semibold tabular-nums"
                  style={{ color: theme.textPrimary }}
                >
                  {social.followingCount}
                </strong>{' '}
                following
              </button>
            )}
            {typeof social.friendsCount === 'number' && (
              <span style={{ color: theme.textMuted }}>
                <strong
                  className="font-semibold tabular-nums"
                  style={{ color: theme.textPrimary }}
                >
                  {social.friendsCount}
                </strong>{' '}
                {social.friendsCount === 1 ? 'friend' : 'friends'}
              </span>
            )}
            {social.isMutual && (
              <span className="text-[11.5px]" style={{ color: theme.accentColor }}>
                Mutual
              </span>
            )}
          </div>
        )}

        {/* Primary Actions */}
        <div className="flex flex-col gap-2" onClick={(e) => e.stopPropagation()}>
          {!viewerIsOwner && (vis.followButton || onFriendAction) && (() => {
            const friendStatus = social.friendStatus ?? 'none';
            const showFriendBtn =
              Boolean(onFriendAction) &&
              (friendStatus !== 'none' || social.canAddFriend !== false);
            return (
              <div className="flex items-center gap-2">
                {vis.followButton && (
                  <button
                    type="button"
                    onClick={onToggleFollow}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 px-3 text-[13px] font-semibold transition-colors"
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

                {showFriendBtn && friendStatus === 'incoming-pending' && (
                  <div className="flex flex-1 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onFriendAction?.('accept')}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1 px-2.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#7C3AED]/90"
                      style={{
                        backgroundColor: '#7C3AED',
                        borderRadius: `${theme.buttonRadiusPx}px`,
                      }}
                    >
                      <Check className="h-3.5 w-3.5" /> Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => onFriendAction?.('decline')}
                      aria-label="Decline friend request"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center border transition-colors hover:border-[#343434]"
                      style={{
                        backgroundColor: theme.canvasBg,
                        borderColor: theme.borderColor,
                        color: theme.textMuted,
                        borderRadius: `${theme.buttonRadiusPx}px`,
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {showFriendBtn && friendStatus !== 'incoming-pending' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (friendStatus === 'friends' || friendStatus === 'outgoing-pending') {
                        onFriendAction?.('remove');
                      } else {
                        onFriendAction?.('request');
                      }
                    }}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 border px-3 text-[13px] font-medium transition-colors hover:border-[#343434]"
                    style={{
                      backgroundColor: theme.canvasBg,
                      borderColor: friendStatus === 'friends' ? theme.accentColor : theme.borderColor,
                      color: theme.textPrimary,
                      borderRadius: `${theme.buttonRadiusPx}px`,
                    }}
                  >
                    {friendStatus === 'friends' ? (
                      <>
                        <UserMinus className="h-3.5 w-3.5" /> Friends
                      </>
                    ) : friendStatus === 'outgoing-pending' ? (
                      <>
                        <Clock className="h-3.5 w-3.5" /> Requested
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-3.5 w-3.5" /> Add friend
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })()}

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

        {/* Organization, Location, Website, Join Date, Birthday, Status */}
        {metadataItems.length > 0 && (
          <div
            className="space-y-2 border-t pt-4 text-[12.5px]"
            style={{ borderColor: theme.borderColor, color: theme.textMuted }}
          >
            {metadataItems.map((item) => (
              <div key={item.key} className="min-w-0">
                {canInlineEdit && item.field ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (item.key === 'birthday') {
                        setBirthdayNoticeOpen((v) => !v);
                      } else {
                        onEditField?.(item.field!);
                      }
                    }}
                    className="no-btn-shadow flex w-full min-w-0 items-center gap-2 text-left transition-opacity hover:opacity-75"
                  >
                    {item.icon}
                    <span className="truncate">{item.node}</span>
                  </button>
                ) : (
                  <div className="flex min-w-0 items-center gap-2">
                    {item.icon}
                    <span className="truncate">{item.node}</span>
                  </div>
                )}

                <AnimatePresence initial={false}>
                  {item.key === 'birthday' && birthdayNoticeOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, y: -4 }}
                      animate={{ opacity: 1, height: 'auto', y: 0 }}
                      exit={{ opacity: 0, height: 0, y: -4 }}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      onClick={(e) => e.stopPropagation()}
                      className="overflow-hidden pt-2"
                    >
                      <div className="tressle-glass rounded-xl px-3 py-2.5 text-left text-[12px] leading-[1.5] text-[#D8D5E8]">
                        <p>
                          {birthdayLocked
                            ? 'Birthday can only be added once and cannot be changed.'
                            : 'Can only be changed once.'}{' '}
                          <a
                            href={getRoutePath('documentation')}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setBirthdayNoticeOpen(false);
                              onOpenBirthdayDocs?.();
                            }}
                            className="font-medium text-[#C4B5FD] underline-offset-2 hover:underline"
                          >
                            Learn more
                          </a>
                        </p>
                        <div className="mt-2 flex justify-end">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setBirthdayNoticeOpen(false);
                              if (!birthdayLocked) {
                                onEditField?.('birthday');
                              }
                            }}
                            className="no-btn-shadow bg-transparent px-1 py-0.5 text-[12.5px] font-semibold text-white transition-opacity hover:opacity-80"
                          >
                            Okay
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        )}

        {/* Availability */}
        {(hasAvailability || canInlineEdit) && (
          canInlineEdit ? (
            <button
              type="button"
              onClick={() => onEditField?.('availability')}
              className="no-btn-shadow block w-full space-y-1.5 border-t pt-4 text-left text-[12.5px] transition-opacity hover:opacity-80"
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
              {identity.availability.responseTime ? (
                <p className="text-[11.5px]" style={{ color: theme.textMuted }}>
                  {identity.availability.responseTime}
                </p>
              ) : !hasAvailability ? (
                <p className="text-[12px] opacity-45" style={{ color: theme.textMuted }}>
                  Tap to set availability details
                </p>
              ) : null}
            </button>
          ) : (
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
                <p className="text-[11.5px]" style={{ color: theme.textMuted }}>
                  {identity.availability.responseTime}
                </p>
              )}
            </div>
          )
        )}

        {/* Specializations */}
        {(identity.specializations.length > 0 || canInlineEdit) && (
          canInlineEdit ? (
            <button
              type="button"
              onClick={() => onEditField?.('specializations')}
              className="no-btn-shadow block w-full space-y-2 border-t pt-4 text-left transition-opacity hover:opacity-80"
              style={{ borderColor: theme.borderColor }}
            >
              <div
                className="text-[11px] font-semibold uppercase tracking-[0.06em]"
                style={{ color: theme.textMuted, fontFamily: theme.fontHeading }}
              >
                Specializations
              </div>
              {identity.specializations.length > 0 ? (
                <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[12px] text-[#E4E4E7]">
                  {identity.specializations.slice(0, 8).map((spec, idx) => (
                    <span key={spec}>
                      {spec}
                      {idx < Math.min(identity.specializations.length, 8) - 1 && (
                        <span className="ml-2.5 text-white/25">·</span>
                      )}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[12px] opacity-45" style={{ color: theme.textMuted }}>
                  Add specializations
                </p>
              )}
            </button>
          ) : (
            <div className="space-y-2 border-t pt-4" style={{ borderColor: theme.borderColor }}>
              <div
                className="text-[11px] font-semibold uppercase tracking-[0.06em]"
                style={{ color: theme.textMuted, fontFamily: theme.fontHeading }}
              >
                Specializations
              </div>
              <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[12px] text-[#E4E4E7]">
                {identity.specializations.slice(0, 8).map((spec, idx) => (
                  <span key={spec}>
                    {spec}
                    {idx < Math.min(identity.specializations.length, 8) - 1 && (
                      <span className="ml-2.5 text-white/25">·</span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )
        )}

        {/* Programming Languages & Frameworks */}
        {(identity.programmingLanguages.length > 0 ||
          identity.frameworksAndTech.length > 0 ||
          canInlineEdit) && (
          canInlineEdit ? (
            <button
              type="button"
              onClick={() => onEditField?.('stack')}
              className="no-btn-shadow block w-full space-y-2.5 border-t pt-4 text-left transition-opacity hover:opacity-80"
              style={{ borderColor: theme.borderColor }}
            >
              <div
                className="text-[11px] font-semibold uppercase tracking-[0.06em]"
                style={{ color: theme.textMuted, fontFamily: theme.fontHeading }}
              >
                Stack
              </div>
              {identity.programmingLanguages.length > 0 ||
              identity.frameworksAndTech.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {[...identity.programmingLanguages, ...identity.frameworksAndTech]
                    .slice(0, 16)
                    .map((item) => (
                      <span
                        key={item}
                        className="inline-flex items-center gap-1.5 text-[12px] text-[#E4E4E7]"
                      >
                        <TechIcon iconKey={getTechIconKey(item)} className="h-3.5 w-3.5" />
                        <span>{item}</span>
                      </span>
                    ))}
                </div>
              ) : (
                <p className="text-[12px] opacity-45" style={{ color: theme.textMuted }}>
                  Add languages &amp; tools
                </p>
              )}
            </button>
          ) : (
            <div className="space-y-2.5 border-t pt-4" style={{ borderColor: theme.borderColor }}>
              <div
                className="text-[11px] font-semibold uppercase tracking-[0.06em]"
                style={{ color: theme.textMuted, fontFamily: theme.fontHeading }}
              >
                Stack
              </div>
              <div className="flex flex-wrap gap-2">
                {[...identity.programmingLanguages, ...identity.frameworksAndTech]
                  .slice(0, 16)
                  .map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1.5 text-[12px] text-[#E4E4E7]"
                    >
                      <TechIcon iconKey={getTechIconKey(item)} className="h-3.5 w-3.5" />
                      <span>{item}</span>
                    </span>
                  ))}
              </div>
            </div>
          )
        )}

        {/* Social & External Links */}
        {vis.socialLinks && (integrations.length > 0 || canInlineEdit) && (
          canInlineEdit ? (
            <button
              type="button"
              onClick={() => onEditField?.('links')}
              className="no-btn-shadow block w-full space-y-2 border-t pt-4 text-left transition-opacity hover:opacity-80"
              style={{ borderColor: theme.borderColor }}
            >
              <div
                className="text-[11px] font-semibold uppercase tracking-[0.06em]"
                style={{ color: theme.textMuted, fontFamily: theme.fontHeading }}
              >
                Links
              </div>
              {integrations.length > 0 ? (
                <div className="flex flex-wrap gap-x-3.5 gap-y-1.5 text-[12px]">
                  {integrations.slice(0, 8).map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center gap-1"
                      style={{ color: theme.textMuted }}
                    >
                      <span>{item.label}</span>
                      <ExternalLink className="h-3 w-3 opacity-60" />
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[12px] opacity-45" style={{ color: theme.textMuted }}>
                  Add links
                </p>
              )}
            </button>
          ) : (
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
          )
        )}
      </div>
    </aside>
  );
}
