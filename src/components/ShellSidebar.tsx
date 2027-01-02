import { useState } from 'react';
import {
  BookOpen,
  Boxes,
  ChevronDown,
  ChevronsUpDown,
  Code2,
  Compass,
  FolderKanban,
  FolderOpen,
  Home,
  LayoutGrid,
  LayoutTemplate,
  Layers,
  Lock,
  MessageSquare,
  Palette,
  PanelLeftClose,
  Receipt,
  Search,
  Settings,
  Shapes,
  User,
  UserCheck,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { TreeNav, type TreeNavItem } from '@/components/ui/tree-nav';
import type { NavRoute, WorkspaceProject } from '../types/library';
import { EyeTracker } from './EyeTracker';
import { SnackdivLogo } from './SnackdivLogo';
import { getRoutePath, shouldHandleSpaClick } from '../utils/routes';

interface ShellSidebarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  onOpenSearch: () => void;
  onCollapse: () => void;
  projects: WorkspaceProject[];
  onSelectProject: (projectId: string) => void;
  workspaceName: string;
  userName: string;
  userEmail: string;
  onChangeWorkspace: (name: string) => void;
  favoritesCount: number;
  receiptsCount: number;
  docsCount?: number;
  lockedRoutes: Record<NavRoute, boolean>;
  isAuthenticated?: boolean;
  profileUsername?: string | null;
  onOpenAuth?: () => void;
  className?: string;
}

const WORKSPACES = [
  'Tressle · INTEC',
  'INTEC Enterprise UI',
  'Design Systems Lab',
];

const GROUP_TRANSITION = {
  duration: 0.24,
  ease: [0.22, 1, 0.36, 1] as const,
};

export function ShellSidebar({
  activeRoute,
  onNavigate,
  onOpenSearch,
  onCollapse,
  projects,
  onSelectProject,
  workspaceName,
  userName,
  userEmail,
  onChangeWorkspace,
  favoritesCount,
  receiptsCount,
  docsCount,
  lockedRoutes,
  isAuthenticated = false,
  profileUsername = null,
  onOpenAuth,
  className = '',
}: ShellSidebarProps) {
  const [wsOpen, setWsOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    library: true,
    build: true,
    workspace: true,
    projects: true,
    community: true,
  });

  const toggleGroup = (key: string) =>
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));

  const routeByHref = new Map<string, NavRoute>();
  const projectByHref = new Map<string, string>();

  const makeTreeItems = (
    entries: Array<{
      route: NavRoute;
      label: string;
      Icon: typeof Home;
      badge?: number;
    }>
  ): TreeNavItem[] =>
    entries.map(({ route, label, Icon, badge }) => {
      const isLocked = Boolean(lockedRoutes[route]);
      const href =
        route === 'profile'
          ? getRoutePath('profile', { username: isAuthenticated ? profileUsername : null })
          : getRoutePath(route);
      routeByHref.set(href, route);
      return {
        label,
        href,
        badge: !isLocked && badge !== undefined && badge > 0 ? String(badge) : undefined,
        locked: isLocked,
        ariaLabel: isLocked ? `${label} (empty)` : label,
        icon: <Icon className="h-[14px] w-[14px]" strokeWidth={1.65} />,
      };
    });

  const handleTreeSelect = (item: TreeNavItem, event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!shouldHandleSpaClick(event)) return;
    event.preventDefault();
    const matchedProject = projectByHref.get(item.href);
    if (matchedProject) {
      onSelectProject(matchedProject);
      return;
    }
    const matchedRoute = routeByHref.get(item.href);
    if (matchedRoute) {
      onNavigate(matchedRoute);
    }
  };

  const topBtn = (route: NavRoute, label: string, Icon: typeof Home) => {
    const active = activeRoute === route;
    const isLocked = Boolean(lockedRoutes[route]);
    return (
      <a
        key={route}
        href={getRoutePath(route)}
        onClick={(e) => {
          if (shouldHandleSpaClick(e)) {
            e.preventDefault();
            onNavigate(route);
          }
        }}
        aria-current={active ? 'page' : undefined}
        aria-label={isLocked ? `${label} (empty)` : label}
        className={`group relative flex w-full items-center justify-between rounded-xl px-2.5 py-[7px] text-left text-[13px] transition-all ${
          active
            ? 'border border-[#8B5CF6]/40 bg-[#7C3AED]/16 font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
            : isLocked
            ? 'border border-transparent text-white/40 hover:bg-white/[0.04] hover:text-white/75'
            : 'border border-transparent text-white/65 hover:bg-white/[0.05] hover:text-white'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon
            className={`h-[15px] w-[15px] shrink-0 transition-colors ${
              active
                ? 'text-[#C4B5FD]'
                : isLocked
                ? 'text-white/40 group-hover:text-white/65'
                : 'text-white/50 group-hover:text-white/85'
            }`}
            strokeWidth={1.7}
          />
          <span className="truncate">{label}</span>
        </span>
        {isLocked && (
          <Lock
            aria-hidden="true"
            className="ml-2 h-3 w-3 shrink-0 text-white/45 group-hover:text-white/45"
            strokeWidth={1.75}
          />
        )}
      </a>
    );
  };

  const groupHeader = (key: string, label: string) => {
    const isOpen = Boolean(openGroups[key]);
    return (
      <button
        type="button"
        onClick={() => toggleGroup(key)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between rounded-md px-2 py-1 text-[11px] font-medium tracking-[0.02em] text-white/45 transition-colors hover:bg-white/[0.03] hover:text-white/75"
      >
        <span>{label}</span>
        <motion.span
          animate={{ rotate: isOpen ? 0 : -90 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="inline-flex items-center justify-center"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </motion.span>
      </button>
    );
  };

  const activeNavHref =
    activeRoute === 'profile'
      ? getRoutePath('profile', { username: isAuthenticated ? profileUsername : null })
      : getRoutePath(activeRoute);
  const displayName = userName.trim();
  const displaySub = userEmail.trim();

  return (
    <aside
      aria-label="Primary sidebar navigation"
      className={`tressle-glass flex w-[268px] shrink-0 flex-col border-r border-white/[0.09] ${className}`}
    >
      {/* Top Workspace Switcher */}
      <div className="relative border-b border-white/[0.08] px-3 py-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setWsOpen((v) => !v)}
            aria-expanded={wsOpen}
            className="flex min-w-0 flex-1 items-center justify-between rounded-xl border border-white/[0.11] bg-white/[0.04] px-2.5 py-2 text-left transition-colors hover:border-[#A78BFA]/40 hover:bg-white/[0.06]"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="bg-intec-brand-tile flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white ring-1 ring-[#A78BFA]/45">
                <SnackdivLogo className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[12.5px] font-semibold text-white">
                  {workspaceName}
                </span>
                <span className="block truncate text-[10.5px] text-white/60">
                  UI Library
                </span>
              </span>
            </span>
            <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-white/45" />
          </button>
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/45 transition-colors hover:bg-white/[0.05] hover:text-white"
          >
            <PanelLeftClose className="h-4 w-4" strokeWidth={1.65} />
          </button>
        </div>

        <AnimatePresence>
          {wsOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.97 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="tressle-glass-strong absolute left-3 right-3 top-full z-40 mt-1.5 origin-top rounded-2xl border p-1.5 shadow-2xl"
            >
              <div className="px-2 py-1 text-[10.5px] font-medium text-white/50">
                Switch workspace
              </div>
              {WORKSPACES.map((ws) => (
                <button
                  key={ws}
                  type="button"
                  onClick={() => {
                    onChangeWorkspace(ws);
                    setWsOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-[12.5px] transition-colors ${
                    workspaceName === ws
                      ? 'bg-intec-soft border border-[#8B5CF6]/40 text-white'
                      : 'border border-transparent text-white/75 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <span className="truncate">{ws}</span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Global Search Trigger */}
      <div className="px-3 pt-2.5 pb-1.5">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex h-9 w-full items-center justify-between rounded-xl border border-white/[0.11] bg-white/[0.04] px-2.5 text-[12.5px] text-white/65 transition-colors hover:border-[#A78BFA]/40 hover:bg-white/[0.06] hover:text-white"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-[#A78BFA]" />
            <span>Search</span>
          </span>
          <kbd className="rounded-md bg-white/[0.09] px-1.5 py-[1px] font-mono text-[10px] text-white/65">
            /
          </kbd>
        </button>
      </div>

      {/* Scrollable Navigation Groups powered by animated TreeNav rails */}
      <nav className="flex-1 space-y-3.5 overflow-y-auto px-2.5 py-2.5">
        <div className="space-y-0.5">
          {topBtn('overview', 'Home', Home)}
          {topBtn('explore', 'Explore', Compass)}
        </div>

        <div className="space-y-0.5">
          {groupHeader('library', 'Library')}
          <AnimatePresence initial={false}>
            {openGroups.library && (
              <motion.div
                key="group-library"
                initial={{ height: 0, opacity: 0, y: -4 }}
                animate={{ height: 'auto', opacity: 1, y: 0 }}
                exit={{ height: 0, opacity: 0, y: -4 }}
                transition={GROUP_TRANSITION}
                className="overflow-hidden"
              >
                <div className="pt-1 pb-0.5">
                  <TreeNav
                    activeHref={activeNavHref}
                    onSelect={handleTreeSelect}
                    items={makeTreeItems([
                      { route: 'components', label: 'Components', Icon: Boxes },
                      { route: 'patterns', label: 'Patterns', Icon: Layers },
                      { route: 'blocks', label: 'Blocks & Sections', Icon: LayoutGrid },
                      { route: 'templates', label: 'Templates', Icon: LayoutTemplate },
                      { route: 'icons', label: 'Icons & Illustrations', Icon: Shapes },
                    ])}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="space-y-0.5">
          {groupHeader('build', 'Build & Docs')}
          <AnimatePresence initial={false}>
            {openGroups.build && (
              <motion.div
                key="group-build"
                initial={{ height: 0, opacity: 0, y: -4 }}
                animate={{ height: 'auto', opacity: 1, y: 0 }}
                exit={{ height: 0, opacity: 0, y: -4 }}
                transition={GROUP_TRANSITION}
                className="overflow-hidden"
              >
                <div className="pt-1 pb-0.5">
                  <TreeNav
                    activeHref={activeNavHref}
                    onSelect={handleTreeSelect}
                    items={makeTreeItems([
                      { route: 'design-systems', label: 'Design Systems', Icon: Palette },
                      { route: 'playground', label: 'Playground', Icon: Code2 },
                      { route: 'documentation', label: 'Documentation', Icon: BookOpen, badge: docsCount },
                    ])}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="space-y-0.5">
          {groupHeader('workspace', 'Personal')}
          <AnimatePresence initial={false}>
            {openGroups.workspace && (
              <motion.div
                key="group-workspace"
                initial={{ height: 0, opacity: 0, y: -4 }}
                animate={{ height: 'auto', opacity: 1, y: 0 }}
                exit={{ height: 0, opacity: 0, y: -4 }}
                transition={GROUP_TRANSITION}
                className="overflow-hidden"
              >
                <div className="pt-1 pb-0.5">
                  <TreeNav
                    activeHref={activeNavHref}
                    onSelect={handleTreeSelect}
                    items={makeTreeItems([
                      {
                        route: 'workspace',
                        label: 'My Workspace',
                        Icon: UserCheck,
                        badge: favoritesCount,
                      },
                      { route: 'projects', label: 'Projects', Icon: FolderKanban },
                      { route: 'collections', label: 'Collections', Icon: FolderOpen },
                      {
                        route: 'receipts',
                        label: 'Receipts & Transactions',
                        Icon: Receipt,
                        badge: receiptsCount,
                      },
                    ])}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Active Projects — honest empty text when none exist */}
        <div className="space-y-0.5">
          {groupHeader('projects', 'Active Projects')}
          <AnimatePresence initial={false}>
            {openGroups.projects && (
              <motion.div
                key="group-projects"
                initial={{ height: 0, opacity: 0, y: -4 }}
                animate={{ height: 'auto', opacity: 1, y: 0 }}
                exit={{ height: 0, opacity: 0, y: -4 }}
                transition={GROUP_TRANSITION}
                className="overflow-hidden"
              >
                <div className="pt-1 pb-0.5">
                  {projects.length === 0 ? (
                    <div className="px-2.5 py-1.5 text-[12px] text-white/45">
                      No projects yet
                    </div>
                  ) : (
                    <TreeNav
                      activeHref={activeRoute === 'projects' ? activeNavHref : undefined}
                      onSelect={handleTreeSelect}
                      items={projects.slice(0, 4).map((proj) => {
                        const href = getRoutePath('projects', { projectId: proj.id });
                        projectByHref.set(href, proj.id);
                        return {
                          label: proj.name,
                          href,
                          badge: proj.resourceIds.length > 0 ? String(proj.resourceIds.length) : undefined,
                          icon: (
                            <span
                              aria-hidden="true"
                              className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                              style={{ backgroundColor: proj.color }}
                            />
                          ),
                        };
                      })}
                    />
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="space-y-0.5">
          {groupHeader('community', 'Platform')}
          <AnimatePresence initial={false}>
            {openGroups.community && (
              <motion.div
                key="group-community"
                initial={{ height: 0, opacity: 0, y: -4 }}
                animate={{ height: 'auto', opacity: 1, y: 0 }}
                exit={{ height: 0, opacity: 0, y: -4 }}
                transition={GROUP_TRANSITION}
                className="overflow-hidden"
              >
                <div className="pt-1 pb-0.5">
                  <TreeNav
                    activeHref={activeNavHref}
                    onSelect={handleTreeSelect}
                    items={makeTreeItems([
                      { route: 'profile', label: isAuthenticated ? 'My Profile' : 'Profile', Icon: UserCheck },
                      { route: 'community', label: 'Community', Icon: MessageSquare },
                      { route: 'settings', label: 'Settings', Icon: Settings },
                    ])}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </nav>

      {/* Bottom User Profile & INTEC Attribution */}
      <div className="border-t border-white/[0.14] p-3">
        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <a
              href={getRoutePath('settings')}
              onClick={(e) => {
                if (shouldHandleSpaClick(e)) {
                  e.preventDefault();
                  onNavigate('settings');
                }
              }}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[10px] px-2 py-1.5 text-left transition-colors hover:bg-white/[0.04]"
            >
              <span className="bg-intec-avatar flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold text-white ring-1 ring-[#A78BFA]/40">
                {displayName ? (
                  displayName[0].toUpperCase()
                ) : (
                  <User className="h-4 w-4 text-white/85" aria-hidden="true" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-medium text-white">
                  {displayName || 'Account'}
                </span>
                <span className="block truncate text-[11px] text-white/45">
                  {displaySub || 'Signed in'}
                </span>
              </span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (onOpenAuth) {
                  onOpenAuth();
                } else {
                  onNavigate('settings');
                }
              }}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[10px] px-2 py-1.5 text-left transition-colors hover:bg-white/[0.04]"
            >
              <span className="bg-intec-avatar flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold text-white ring-1 ring-[#A78BFA]/40">
                <User className="h-4 w-4 text-white/85" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-medium text-white">
                  Sign in to Tressle
                </span>
                <span className="block truncate text-[11px] text-white/45">
                  Account &amp; security
                </span>
              </span>
            </button>
          )}
          <EyeTracker
            size={32}
            shape="Cube"
            eyes="Slant"
            eyeScale={1.25}
            follow={78}
            bounce={24}
            trackWindow
            bubblePlacement="tr"
          />
        </div>
      </div>
    </aside>
  );
}
