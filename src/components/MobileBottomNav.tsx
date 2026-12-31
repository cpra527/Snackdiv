import { BookOpen, Compass, FolderKanban, Home, Search, User } from 'lucide-react';
import { motion } from 'motion/react';
import type { NavRoute } from '../types/library';
import { getRoutePath, shouldHandleSpaClick } from '../utils/routes';

interface MobileBottomNavProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  onOpenSearch: () => void;
  profileUsername?: string | null;
  inNativeApp?: boolean;
}

const BOUNCY_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 26,
  mass: 0.8,
};

export function MobileBottomNav({
  activeRoute,
  onNavigate,
  onOpenSearch,
  profileUsername,
  inNativeApp = false,
}: MobileBottomNavProps) {
  const isHome = activeRoute === 'overview';
  const isExplore =
    activeRoute === 'explore' ||
    activeRoute === 'components' ||
    activeRoute === 'patterns' ||
    activeRoute === 'blocks' ||
    activeRoute === 'templates' ||
    activeRoute === 'icons' ||
    (inNativeApp && activeRoute === 'overview');
  const isWorkspace =
    activeRoute === 'workspace' ||
    activeRoute === 'projects' ||
    activeRoute === 'collections' ||
    activeRoute === 'receipts';
  const isDocs = activeRoute === 'documentation';
  const isProfile = activeRoute === 'profile' || activeRoute === 'settings';

  const renderTab = (
    key: string,
    label: string,
    route: NavRoute,
    active: boolean,
    Icon: typeof Home,
    href: string = getRoutePath(route)
  ) => (
    <motion.a
      key={key}
      href={href}
      title={label}
      onClick={(e) => {
        if (shouldHandleSpaClick(e)) {
          e.preventDefault();
          onNavigate(route);
        }
      }}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      whileTap={{ scale: 0.9 }}
      transition={BOUNCY_SPRING}
      className="group relative flex h-full w-full items-center justify-center pt-[16px] cursor-pointer focus-visible:outline-none"
    >
      <span className="relative flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-150 group-hover:bg-white/[0.1]">
        {active && (
          <motion.span
            layoutId="mobile-nav-active-circle"
            transition={BOUNCY_SPRING}
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-[#1F5EFF]"
          />
        )}
        <Icon
          className={`relative z-10 h-[20px] w-[20px] transition-colors ${
            active ? 'text-white' : 'text-white/60 group-hover:text-white'
          }`}
          strokeWidth={active ? 2.15 : 1.75}
        />
      </span>
    </motion.a>
  );

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden pointer-events-none"
    >
      <div className="relative mx-auto h-[72px] w-full max-w-[420px] pointer-events-auto">
        {/* Pure black dock with curved center dome wrapping neatly around the Search circle */}
        <svg
          aria-hidden="true"
          viewBox="0 0 390 72"
          preserveAspectRatio="none"
          className="absolute inset-0 block h-full w-full"
        >
          <path
            d="M22,16 H146 C158,16 166,2 195,2 C224,2 232,16 244,16 H368 A20,20 0 0 1 388,36 V50 A20,20 0 0 1 368,70 H22 A20,20 0 0 1 2,50 V36 A20,20 0 0 1 22,16 Z"
            fill="#000000"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1"
          />
        </svg>

        {/* Centered 5-column icon-only dock sharing one clean horizontal axis */}
        <div className="relative z-10 grid h-full grid-cols-5 items-center px-1.5">
          {inNativeApp ? (
            <>
              {renderTab('explore', 'Explore', 'explore', isExplore, Compass)}
              {renderTab('workspace', 'Workspace', 'workspace', isWorkspace, FolderKanban)}
            </>
          ) : (
            <>
              {renderTab('home', 'Home', 'overview', isHome, Home)}
              {renderTab('explore', 'Explore', 'explore', isExplore, Compass)}
            </>
          )}

          {/* Center Search circle cradled symmetrically inside the pure black arch */}
          <motion.button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search Tressle library"
            title="Search"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.9 }}
            transition={BOUNCY_SPRING}
            className="group relative flex h-full w-full items-center justify-center pt-[4px] cursor-pointer focus-visible:outline-none"
          >
            <span className="flex h-[46px] w-[46px] items-center justify-center rounded-full bg-[#1F5EFF] text-white transition-colors group-hover:bg-[#3271FF]">
              <Search className="h-[20px] w-[20px]" strokeWidth={2.2} />
            </span>
          </motion.button>

          {renderTab('docs', 'Documentation', 'documentation', isDocs, BookOpen)}
          {renderTab(
            'profile',
            'Profile',
            'profile',
            isProfile,
            User,
            getRoutePath('profile', { username: profileUsername })
          )}
        </div>
      </div>
    </nav>
  );
}
