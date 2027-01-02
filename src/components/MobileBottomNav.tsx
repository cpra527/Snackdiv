import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { NavRoute } from '../types/library';
import { getRoutePath, shouldHandleSpaClick } from '../utils/routes';
import { sanitizeMediaOrHttpUrl } from '../utils/profileSanitizer';

interface MobileBottomNavProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  onOpenSearch: () => void;
  isSearchOpen?: boolean;
  profileUsername?: string | null;
  avatarUrl?: string | null;
  unreadMessagesCount?: number;
  inNativeApp?: boolean;
}

const TAP_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 26,
  mass: 0.72,
};

/**
 * Custom animated Home icon: outline when inactive, color-filled with opening/closing door when active.
 */
function AnimatedHomeDoorIcon({
  active,
  animKey,
}: {
  active: boolean;
  animKey: number;
}) {
  return (
    <motion.svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="h-[23px] w-[23px] overflow-visible"
      initial={false}
      animate={active ? { scale: [1, 1.12, 1] } : { scale: 1 }}
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* House roof & walls: outline when inactive, royal-blue color-filled when active */}
      <path
        d="M3.5 10.6L12 3.5L20.5 10.6V19.2C20.5 19.918 19.918 20.5 19.2 20.5H4.8C4.082 20.5 3.5 19.918 3.5 19.2V10.6Z"
        fill={active ? '#7C3AED' : 'none'}
        stroke={active ? '#FFFFFF' : 'rgba(255,255,255,0.62)'}
        strokeWidth={active ? 1.85 : 1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Interior doorway cavity visible when door swings open */}
      <rect
        x="9.35"
        y="12.6"
        width="5.3"
        height="7.9"
        rx="0.6"
        fill={active ? '#0A1E66' : 'rgba(255,255,255,0.12)'}
      />
      {/* Swinging door leaf pivoted from left hinge */}
      <motion.g
        key={animKey}
        initial={{ scaleX: 1 }}
        animate={animKey > 0 ? { scaleX: [1, 0.22, 0.22, 1] } : { scaleX: 1 }}
        transition={{ duration: 0.56, times: [0, 0.34, 0.62, 1], ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '9.35px 16.5px' }}
      >
        <rect
          x="9.35"
          y="12.6"
          width="5.3"
          height="7.9"
          rx="0.5"
          fill={active ? '#FFFFFF' : 'rgba(255,255,255,0.22)'}
          stroke={active ? '#FFFFFF' : 'rgba(255,255,255,0.62)'}
          strokeWidth="1.2"
        />
        <circle cx="13.4" cy="16.55" r="0.6" fill={active ? '#7C3AED' : '#FFFFFF'} />
      </motion.g>
    </motion.svg>
  );
}

/**
 * Custom animated Search icon with lens fill & sweep animation when active or clicked.
 */
function AnimatedSearchIcon({
  active,
  animKey,
}: {
  active: boolean;
  animKey: number;
}) {
  return (
    <motion.svg
      key={animKey}
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="h-[21px] w-[21px]"
      initial={{ rotate: 0, scale: 1 }}
      animate={
        animKey > 0 || active
          ? { rotate: [0, -18, 12, 0], scale: [1, 1.14, 0.98, 1] }
          : { rotate: 0, scale: 1 }
      }
      transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
    >
      <circle
        cx="11"
        cy="11"
        r="6.5"
        fill={active ? 'rgba(31,94,255,0.16)' : 'rgba(255,255,255,0.16)'}
        stroke={active ? '#7C3AED' : '#FFFFFF'}
        strokeWidth="2.1"
      />
      <path
        d="M16 16L20.2 20.2"
        stroke={active ? '#7C3AED' : '#FFFFFF'}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </motion.svg>
  );
}

/**
 * Custom Person icon: outline when inactive, royal-blue color-filled + animated settle when active.
 */
function AnimatedProfilePersonIcon({
  active,
  animKey,
}: {
  active: boolean;
  animKey: number;
}) {
  return (
    <motion.svg
      key={animKey}
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="h-[22px] w-[22px] overflow-visible"
      initial={false}
      animate={active ? { scale: [1, 1.12, 1], y: [0, -1.5, 0] } : { scale: 1, y: 0 }}
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
    >
      <circle
        cx="12"
        cy="8"
        r="4"
        fill={active ? '#7C3AED' : 'none'}
        stroke={active ? '#FFFFFF' : 'rgba(255,255,255,0.62)'}
        strokeWidth={active ? 1.85 : 1.75}
      />
      <path
        d="M4.5 20.2C4.5 16.65 7.75 14 12 14C16.25 14 19.5 16.65 19.5 20.2"
        fill={active ? '#7C3AED' : 'none'}
        stroke={active ? '#FFFFFF' : 'rgba(255,255,255,0.62)'}
        strokeWidth={active ? 1.85 : 1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </motion.svg>
  );
}

/**
 * Custom animated Chats bubble icon: outline when inactive, royal-blue color-filled when active.
 */
function AnimatedChatsIcon({
  active,
  animKey,
}: {
  active: boolean;
  animKey: number;
}) {
  return (
    <motion.svg
      key={animKey}
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="h-[22px] w-[22px] overflow-visible"
      initial={false}
      animate={active ? { scale: [1, 1.14, 1], y: [0, -1, 0] } : { scale: 1, y: 0 }}
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
    >
      <path
        d="M5 5.5H19C19.828 5.5 20.5 6.172 20.5 7V15.5C20.5 16.328 19.828 17 19 17H9.5L5 20.5V17C4.172 17 3.5 16.328 3.5 15.5V7C3.5 6.172 4.172 5.5 5 5.5Z"
        fill={active ? '#7C3AED' : 'none'}
        stroke={active ? '#FFFFFF' : 'rgba(255,255,255,0.62)'}
        strokeWidth={active ? 1.85 : 1.75}
        strokeLinejoin="round"
      />
      <circle cx="8.5" cy="11.25" r="1.05" fill={active ? '#FFFFFF' : 'rgba(255,255,255,0.62)'} />
      <circle cx="12" cy="11.25" r="1.05" fill={active ? '#FFFFFF' : 'rgba(255,255,255,0.62)'} />
      <circle cx="15.5" cy="11.25" r="1.05" fill={active ? '#FFFFFF' : 'rgba(255,255,255,0.62)'} />
    </motion.svg>
  );
}

export function MobileBottomNav({
  activeRoute,
  onNavigate,
  onOpenSearch,
  isSearchOpen = false,
  profileUsername,
  avatarUrl,
  unreadMessagesCount = 0,
  inNativeApp = false,
}: MobileBottomNavProps) {
  const [homeAnimKey, setHomeAnimKey] = useState(0);
  const [searchAnimKey, setSearchAnimKey] = useState(0);
  const [chatsAnimKey, setChatsAnimKey] = useState(0);
  const [profileAnimKey, setProfileAnimKey] = useState(0);
  const [avatarBroken, setAvatarBroken] = useState(false);

  const safeAvatar = avatarUrl ? sanitizeMediaOrHttpUrl(avatarUrl) : '';

  useEffect(() => {
    setAvatarBroken(false);
  }, [safeAvatar]);

  const isHome = activeRoute === 'overview';
  const isChats = activeRoute === 'messages';
  const isProfile = activeRoute === 'profile' || activeRoute === 'settings';

  const prevHomeRef = useRef(isHome);
  const prevChatsRef = useRef(isChats);
  const prevProfileRef = useRef(isProfile);
  const prevSearchRef = useRef(isSearchOpen);

  useEffect(() => {
    if (isHome && !prevHomeRef.current) {
      setHomeAnimKey((k) => k + 1);
    }
    prevHomeRef.current = isHome;
  }, [isHome]);

  useEffect(() => {
    if (isChats && !prevChatsRef.current) {
      setChatsAnimKey((k) => k + 1);
    }
    prevChatsRef.current = isChats;
  }, [isChats]);

  useEffect(() => {
    if (isProfile && !prevProfileRef.current) {
      setProfileAnimKey((k) => k + 1);
    }
    prevProfileRef.current = isProfile;
  }, [isProfile]);

  useEffect(() => {
    if (isSearchOpen && !prevSearchRef.current) {
      setSearchAnimKey((k) => k + 1);
    }
    prevSearchRef.current = isSearchOpen;
  }, [isSearchOpen]);

  // Website Mobile & Desktop view: no bottom navbar, leave only the footer at the bottom
  if (!inNativeApp) {
    return null;
  }

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="relative z-40 shrink-0 bg-transparent px-5 pt-2 pb-[max(0.875rem,env(safe-area-inset-bottom))] md:hidden"
    >
      {/* Layered frosted dark glass dock matching the reference floating nav */}
      <div className="tressle-glass-dock relative mx-auto grid h-[60px] w-full max-w-[348px] grid-cols-4 items-center rounded-full px-3">
        {/* 1. Home */}
        <motion.a
          href={getRoutePath('overview')}
          data-nav-btn="true"
          title="Home"
          aria-label="Home"
          aria-current={isHome ? 'page' : undefined}
          whileTap={{ scale: 0.86 }}
          transition={TAP_SPRING}
          onClick={(e) => {
            if (shouldHandleSpaClick(e)) {
              e.preventDefault();
              setHomeAnimKey((k) => k + 1);
              onNavigate('overview');
            }
          }}
          className="no-btn-shadow flex h-full w-full items-center justify-center focus-visible:outline-none"
        >
          <span
            className={`relative flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
              isHome ? 'bg-white/[0.11] text-white' : 'text-white/70 hover:text-white'
            }`}
          >
            <AnimatedHomeDoorIcon active={isHome} animKey={homeAnimKey} />
          </span>
        </motion.a>

        {/* 2. Search (signature glowing violet/aurora frosted orb) */}
        <motion.button
          type="button"
          data-nav-btn="true"
          aria-label="Search Tressle"
          title="Search"
          whileTap={{ scale: 0.86 }}
          transition={TAP_SPRING}
          onClick={() => {
            setSearchAnimKey((k) => k + 1);
            onOpenSearch();
          }}
          className="no-btn-shadow flex h-full w-full items-center justify-center focus-visible:outline-none"
        >
          <span
            className={`flex h-11 w-11 items-center justify-center rounded-full transition-all duration-200 ${
              isSearchOpen
                ? 'bg-white text-[#6D28D9] shadow-[0_0_24px_-4px_rgba(196,181,253,0.9)]'
                : 'tressle-aurora-pill p-[1.5px] text-white'
            }`}
          >
            <span
              className={`flex h-full w-full items-center justify-center rounded-full transition-colors ${
                isSearchOpen
                  ? 'bg-white text-[#6D28D9]'
                  : 'bg-[#171326]/90 text-white backdrop-blur-md'
              }`}
            >
              <AnimatedSearchIcon active={isSearchOpen} animKey={searchAnimKey} />
            </span>
          </span>
        </motion.button>

        {/* 3. Chats */}
        <motion.a
          href={getRoutePath('messages')}
          data-nav-btn="true"
          title="Chats"
          aria-label={
            unreadMessagesCount > 0
              ? `Chats (${unreadMessagesCount} unread)`
              : 'Chats'
          }
          aria-current={isChats ? 'page' : undefined}
          whileTap={{ scale: 0.86 }}
          transition={TAP_SPRING}
          onClick={(e) => {
            if (shouldHandleSpaClick(e)) {
              e.preventDefault();
              setChatsAnimKey((k) => k + 1);
              onNavigate('messages');
            }
          }}
          className="no-btn-shadow flex h-full w-full items-center justify-center focus-visible:outline-none"
        >
          <span
            className={`relative flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
              isChats ? 'bg-white/[0.11] text-white' : 'text-white/70 hover:text-white'
            }`}
          >
            <AnimatedChatsIcon active={isChats} animKey={chatsAnimKey} />
            {unreadMessagesCount > 0 && (
              <span className="tressle-grad-sunset absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 tabular-nums text-[9.5px] font-bold text-white ring-2 ring-[#110f1b]">
                {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
              </span>
            )}
          </span>
        </motion.a>

        {/* 4. Profile */}
        <motion.a
          href={getRoutePath('profile', { username: profileUsername })}
          data-nav-btn="true"
          title="Profile"
          aria-label="Profile"
          aria-current={isProfile ? 'page' : undefined}
          whileTap={{ scale: 0.88 }}
          transition={TAP_SPRING}
          onClick={(e) => {
            if (shouldHandleSpaClick(e)) {
              e.preventDefault();
              setProfileAnimKey((k) => k + 1);
              onNavigate('profile');
            }
          }}
          className="no-btn-shadow flex h-full w-full items-center justify-center focus-visible:outline-none"
        >
          <span
            className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
              isProfile ? 'bg-white/[0.08]' : ''
            }`}
          >
            {safeAvatar && !avatarBroken ? (
              <img
                src={safeAvatar}
                alt="Profile"
                referrerPolicy="no-referrer"
                onError={() => setAvatarBroken(true)}
                className={`h-[28px] w-[28px] rounded-full object-cover transition-all ${
                  isProfile
                    ? 'ring-2 ring-[#A78BFA] shadow-[0_0_16px_-2px_rgba(167,139,250,0.75)]'
                    : 'opacity-85 ring-1 ring-white/20'
                }`}
              />
            ) : (
              <AnimatedProfilePersonIcon active={isProfile} animKey={profileAnimKey} />
            )}
          </span>
        </motion.a>
      </div>
    </nav>
  );
}
