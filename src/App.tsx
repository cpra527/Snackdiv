import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  ChevronRight,
  PanelLeftOpen,
  PanelRight,
  Search,
} from 'lucide-react';
import {
  INITIAL_COLLECTIONS,
  INITIAL_COMMUNITY,
  INITIAL_DESIGN_SYSTEMS,
  INITIAL_DOCS,
  INITIAL_EXPERIMENTS,
  INITIAL_PROJECTS,
  INITIAL_RECEIPTS,
  INITIAL_RESOURCES,
  INITIAL_SETTINGS,
} from './data/librarySeed';
import type {
  AppSettings,
  CommunityPost,
  DesignSystemTokens,
  DocArticle,
  NavRoute,
  PlaygroundExperiment,
  ReceiptRecord,
  ResourceCollection,
  ResourceItem,
  WorkspaceProject,
} from './types/library';
import {
  archiveDocsOnSourceRemoval,
  prepareChangelogDraft,
  prepareDesignSystemDocDraft,
  prepareExperimentDocDraft,
  prepareReceiptApiDocDraft,
  prepareReceiptPrinterIntegrationDocDraft,
  publishValidatedDoc,
  reconcileDocsOnDesignSystemUpdate,
  reconcileDocsOnResourceUpdate,
} from './utils/documentationLogic';
import {
  getSectionAvailability,
  type LibraryAccessState,
  toggleIdInList,
} from './utils/libraryLogic';
import {
  extractProjectIdFromLocation,
  extractUsernameFromLocation,
  getRoutePath,
  resolveRouteFromLocation,
  shouldHandleSpaClick,
} from './utils/routes';
import { CommandSearchModal } from './components/CommandSearchModal';
import { EmptySectionModal } from './components/EmptySectionModal';
import { PurchaseModal, type CheckoutSubmission } from './components/PurchaseModal';
import { ReceiptModal } from './components/ReceiptModal';
import { AuthOverlay } from './components/auth/AuthOverlay';
import { MobileOnboardingFlow } from './components/auth/MobileOnboardingFlow';
import { MobileBottomNav } from './components/MobileBottomNav';
import { isRunningInAndroidApp, useAuth } from './contexts/AuthContext';
import { useProfiles } from './contexts/ProfileContext';
import { SnackdivLogo } from './components/SnackdivLogo';
import { PublicProfileView } from './components/profile/PublicProfileView';
import {
  type PreviewCustomization,
  RightContextPanel,
} from './components/RightContextPanel';
import { ShellSidebar } from './components/ShellSidebar';
import { SocialLinks } from './components/SocialLinks';
import { CatalogView } from './components/views/CatalogView';
import { CommunityView } from './components/views/CommunityView';
import { DesignSystemsView } from './components/views/DesignSystemsView';
import { DocumentationView } from './components/views/DocumentationView';
import { BottomRightPopups } from './components/BottomRightPopups';
import { GoldBadgeView } from './components/views/GoldBadgeView';
import { LegalView } from './components/views/LegalView';
import { OverviewView } from './components/views/OverviewView';
import { PlaygroundView } from './components/views/PlaygroundView';
import { ReceiptsView } from './components/views/ReceiptsView';
import { ResourceDetailView } from './components/views/ResourceDetailView';
import { SettingsView } from './components/views/SettingsView';
import { WorkspaceView } from './components/views/WorkspaceView';

const STORAGE_KEY = 'pendiv_ui_library_state_v1';
const LEGACY_STORAGE_KEY = 'snackdiv_ui_library_state_v2';
const MOBILE_ONBOARDING_KEY = 'pendiv_mobile_onboarding_done_v1';

const ALL_NAV_ROUTES: NavRoute[] = [
  'overview',
  'explore',
  'components',
  'patterns',
  'blocks',
  'templates',
  'icons',
  'design-systems',
  'playground',
  'documentation',
  'workspace',
  'projects',
  'collections',
  'receipts',
  'community',
  'profile',
  'settings',
  'terms',
  'privacy',
  'cookies',
  'license',
  'gold-badge',
];

function routeFromHash(): NavRoute | null {
  return resolveRouteFromLocation();
}

const BASE_DESIGN_SYSTEM_TOKENS: DesignSystemTokens = {
  id: 'ds-base',
  name: 'Base Design System',
  owner: 'Workspace Owner',
  description: 'Neutral starting design token configuration.',
  version: 'v1.0.0',
  updatedAt: 'Today',
  colors: {
    canvas: '#000000',
    surface: '#0B0B0E',
    border: '#22222B',
    text: '#F4F4F5',
    muted: '#848491',
    primary: '#1C34CA',
    secondary: '#3462FF',
  },
  typography: {
    fontFamily: 'Space Grotesk',
    baseSizePx: 14,
    headingScale: 1.25,
  },
  spacing: {
    baseUnitPx: 4,
    containerPaddingPx: 24,
  },
  shape: {
    radiusPx: 12,
    shadowDepth: 'subtle',
  },
  defaultMode: 'dark',
};

interface PersistedState {
  resources: ResourceItem[];
  favorites: string[];
  recentIds: string[];
  designSystems: DesignSystemTokens[];
  collections: ResourceCollection[];
  projects: WorkspaceProject[];
  docs: DocArticle[];
  community: CommunityPost[];
  experiments: PlaygroundExperiment[];
  settings: AppSettings;
}

function emptyState(): PersistedState {
  return {
    resources: INITIAL_RESOURCES,
    favorites: [],
    recentIds: [],
    designSystems: INITIAL_DESIGN_SYSTEMS,
    collections: INITIAL_COLLECTIONS,
    projects: INITIAL_PROJECTS,
    docs: INITIAL_DOCS,
    community: INITIAL_COMMUNITY,
    experiments: INITIAL_EXPERIMENTS,
    settings: INITIAL_SETTINGS,
  };
}

function loadState(): PersistedState {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        resources: Array.isArray(parsed.resources) ? parsed.resources : INITIAL_RESOURCES,
        favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
        recentIds: Array.isArray(parsed.recentIds) ? parsed.recentIds : [],
        designSystems: Array.isArray(parsed.designSystems) ? parsed.designSystems : INITIAL_DESIGN_SYSTEMS,
        collections: Array.isArray(parsed.collections) ? parsed.collections : INITIAL_COLLECTIONS,
        projects: Array.isArray(parsed.projects) ? parsed.projects : INITIAL_PROJECTS,
        docs: Array.isArray(parsed.docs) ? parsed.docs : INITIAL_DOCS,
        community: Array.isArray(parsed.community) ? parsed.community : INITIAL_COMMUNITY,
        experiments: Array.isArray(parsed.experiments) ? parsed.experiments : INITIAL_EXPERIMENTS,
        settings: parsed.settings
          ? {
              ...INITIAL_SETTINGS,
              ...parsed.settings,
              workspaceName:
                parsed.settings.workspaceName === 'Snackdiv · INTEC' ||
                parsed.settings.workspaceName === 'Pendiv · INTEC'
                  ? 'Tressle · INTEC'
                  : parsed.settings.workspaceName || INITIAL_SETTINGS.workspaceName,
            }
          : INITIAL_SETTINGS,
      };
    }
  } catch {
    // Fall back to clean empty state
  }
  return emptyState();
}

const ROUTE_META: Record<NavRoute, { title: string; subtitle: string }> = {
  overview: { title: 'Home', subtitle: 'Tressle design and component workspace.' },
  explore: {
    title: 'Explore',
    subtitle: 'Discover UI components, patterns, blocks, templates, and vector assets.',
  },
  components: {
    title: 'Components',
    subtitle: 'Reusable interface elements engineered for dark-first and light-mode apps.',
  },
  patterns: {
    title: 'Patterns',
    subtitle: 'Complete authentication, onboarding, checkout, and empty-state flows.',
  },
  blocks: {
    title: 'Blocks & Sections',
    subtitle: 'Hero sections, pricing matrices, bento grids, and structured footers.',
  },
  templates: {
    title: 'Templates',
    subtitle: 'Full-page dashboard, docs portal, and ecommerce storefront layouts.',
  },
  icons: {
    title: 'Icons & Illustrations',
    subtitle: 'Scalable SVG glyphs, frosted glass folders, and minimal vector assets.',
  },
  'design-systems': { title: 'Design Systems', subtitle: 'Token builder and live system previews.' },
  playground: { title: 'Playground', subtitle: 'Isolated sandbox editor and live preview.' },
  documentation: { title: 'Documentation', subtitle: 'Guides and implementation standards.' },
  workspace: { title: 'My Workspace', subtitle: 'Saved favorites, collections, and projects.' },
  projects: { title: 'Projects', subtitle: 'Organize resources by active project.' },
  collections: { title: 'Collections', subtitle: 'Personal shareable resource sets.' },
  receipts: {
    title: 'Receipts & Transactions',
    subtitle: 'Verified download receipts, Premium purchase records, and refunds.',
  },
  community: { title: 'Community', subtitle: 'Discussions, showcases, and requests.' },
  profile: { title: 'Profile', subtitle: 'Creator portfolio & identity.' },
  settings: { title: 'Settings', subtitle: 'Workspace preferences and backup.' },
  terms: { title: 'Terms of Service', subtitle: 'Tressle platform terms and licensing rules.' },
  privacy: { title: 'Privacy Policy', subtitle: 'Tressle privacy practices and updates.' },
  cookies: { title: 'Cookie Policy', subtitle: 'Tressle cookie disclosures and preference settings.' },
  license: { title: 'License Agreement', subtitle: 'Tressle resource licensing categories and rules.' },
  'gold-badge': { title: 'Gold Badge', subtitle: 'Official Tressle account recognition.' },
};

export default function App() {
  const auth = useAuth();
  const profiles = useProfiles();
  const inNativeApp = isRunningInAndroidApp();
  const [state, setState] = useState<PersistedState>(loadState);
  const [activeRoute, setActiveRoute] = useState<NavRoute>(() => {
    const resolved = routeFromHash();
    if (inNativeApp && (!resolved || resolved === 'overview')) return 'explore';
    return resolved ?? 'overview';
  });
  const [activeProfileUsername, setActiveProfileUsername] = useState<string | null>(
    () => extractUsernameFromLocation()
  );
  const [openProfileEditorSignal, setOpenProfileEditorSignal] = useState(0);
  const prevAuthUserRef = useRef<{ id: string; username: string } | null>(null);
  const [detailResourceId, setDetailResourceId] = useState<string | null>(null);
  const [inspectorResourceId, setInspectorResourceId] = useState<string | null>(null);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [docInitialMode, setDocInitialMode] = useState<'reader' | 'pipeline' | 'updates'>('reader');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    () => extractProjectIdFromLocation()
  );
  const [sidebarOpen, setSidebarOpen] = useState(
    () => (typeof window !== 'undefined' ? window.innerWidth >= 1024 : true)
  );
  const [rightPanelOpen, setRightPanelOpen] = useState(
    () => (typeof window !== 'undefined' ? window.innerWidth >= 1280 : true)
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [emptyModalRoute, setEmptyModalRoute] = useState<NavRoute | null>(null);
  const [onboardingDismissed, setOnboardingDismissed] = useState(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.localStorage.getItem(MOBILE_ONBOARDING_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [receipts, setReceipts] = useState<ReceiptRecord[]>(INITIAL_RECEIPTS);
  const [sessionAuth, setSessionAuth] = useState<{ authenticated: boolean; sessionPrefix?: string }>({
    authenticated: false,
  });
  const [activeReceipt, setActiveReceipt] = useState<ReceiptRecord | null>(null);
  const [checkoutResource, setCheckoutResource] = useState<ResourceItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [customization, setCustomization] = useState<PreviewCustomization>({
    accentColor: '#1C34CA',
    radiusPx: 12,
    previewTheme: state.settings.defaultPreviewTheme,
    viewport: 'desktop',
  });

  // Load authenticated HMAC sdv_session identity and session-scoped receipts from server
  useEffect(() => {
    let active = true;
    fetch('/api/session', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && data.authenticated) {
          setSessionAuth({
            authenticated: true,
            sessionPrefix: typeof data.sessionPrefix === 'string' ? data.sessionPrefix : undefined,
          });
        }
      })
      .catch(() => {
        // Offline / client-only fallback
      });

    fetch('/api/receipts', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.receipts)) {
          setReceipts(data.receipts as ReceiptRecord[]);
        }
      })
      .catch(() => {
        // Leave receipts empty if backend is unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  // Automatically close right contextual panel when shrinking below xl (1280px)
  // so mobile/tablet viewports never get blocked by an unexpected drawer backdrop
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 1280px)');
    const handleViewportChange = (e: MediaQueryListEvent) => {
      if (!e.matches) {
        setRightPanelOpen(false);
      }
    };
    if (!mq.matches) {
      setRightPanelOpen(false);
    }
    mq.addEventListener('change', handleViewportChange);
    return () => mq.removeEventListener('change', handleViewportChange);
  }, []);

  const dismissMobileOnboarding = () => {
    setOnboardingDismissed(true);
    try {
      window.localStorage.setItem(MOBILE_ONBOARDING_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (auth.loading) return;
    const prev = prevAuthUserRef.current;

    if (!auth.authenticated || !auth.user) {
      if (prev) {
        // User signed out — immediately clear any authenticated profile view
        if (
          activeProfileUsername &&
          activeProfileUsername.toLowerCase() === prev.username.toLowerCase()
        ) {
          setActiveProfileUsername(null);
          if (typeof window !== 'undefined' && window.location.pathname.startsWith('/@')) {
            try {
              window.history.replaceState(null, '', '/');
            } catch {
              // ignore
            }
          }
        }
        prevAuthUserRef.current = null;
      }
      return;
    }

    const nextUsername = auth.user.username.toLowerCase();
    if (!prev) {
      // Signed in from guest state: if currently viewing the empty guest profile, load own profile
      if (activeRoute === 'profile' && !activeProfileUsername) {
        setActiveProfileUsername(nextUsername);
        try {
          window.history.replaceState(null, '', `/@${nextUsername}`);
        } catch {
          // ignore
        }
      }
    } else if (prev.id !== auth.user.id) {
      // Account switched: switch off old account's profile immediately
      if (
        activeRoute === 'profile' &&
        (!activeProfileUsername || activeProfileUsername.toLowerCase() === prev.username.toLowerCase())
      ) {
        setActiveProfileUsername(nextUsername);
        try {
          window.history.replaceState(null, '', `/@${nextUsername}`);
        } catch {
          // ignore
        }
      }
    }

    prevAuthUserRef.current = { id: auth.user.id, username: auth.user.username };
  }, [auth.loading, auth.authenticated, auth.user, activeRoute, activeProfileUsername]);

  useEffect(() => {
    const syncFromLocation = () => {
      const urlUser = extractUsernameFromLocation();
      if (urlUser) {
        setActiveProfileUsername(urlUser);
        setActiveRoute('profile');
        setDetailResourceId(null);
        return;
      }
      const next = routeFromHash();
      if (next) {
        setActiveRoute(next);
        setSelectedProjectId(next === 'projects' ? extractProjectIdFromLocation() : null);
        setDetailResourceId(null);
      }
    };
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('popstate', syncFromLocation);
    };
  }, []);

  // Persist state locally
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  // Global keyboard shortcuts (Cmd/Ctrl+K or '/' for search, Escape to close overlays)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (!inInput && e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2400);
  };

  const detailResource = useMemo(
    () => state.resources.find((r) => r.id === detailResourceId) ?? null,
    [state.resources, detailResourceId]
  );

  // Keep browser tab title synced with the current page for history, tabs, and long-press previews
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (detailResource) {
      document.title = `${detailResource.title} — Tressle`;
      return;
    }
    if (activeRoute === 'profile' && activeProfileUsername) {
      document.title = `@${activeProfileUsername} — Tressle`;
      return;
    }
    if (inNativeApp && activeRoute === 'overview') {
      document.title = `${ROUTE_META.explore.title} — Tressle`;
      return;
    }
    if (activeRoute === 'overview') {
      document.title = 'Tressle';
      return;
    }
    document.title = `${ROUTE_META[activeRoute].title} — Tressle`;
  }, [activeRoute, activeProfileUsername, detailResource, inNativeApp]);

  const inspectorResource = useMemo(() => {
    const targetId = inspectorResourceId ?? detailResourceId;
    return targetId ? state.resources.find((r) => r.id === targetId) ?? null : null;
  }, [state.resources, inspectorResourceId, detailResourceId]);

  const recentResources = useMemo(
    () =>
      state.recentIds
        .map((id) => state.resources.find((r) => r.id === id))
        .filter((r): r is ResourceItem => Boolean(r)),
    [state.recentIds, state.resources]
  );

  const publishedDocs = useMemo(
    () => state.docs.filter((d) => d.status === 'published'),
    [state.docs]
  );

  const accessState = useMemo<LibraryAccessState>(
    () => ({
      resources: state.resources,
      favorites: state.favorites,
      designSystems: state.designSystems,
      collections: state.collections,
      projects: state.projects,
      docs: state.docs,
      community: state.community,
      experiments: state.experiments,
      receipts,
    }),
    [
      state.resources,
      state.favorites,
      state.designSystems,
      state.collections,
      state.projects,
      state.docs,
      state.community,
      state.experiments,
      receipts,
    ]
  );

  const lockedRoutes = useMemo(() => {
    const map = {} as Record<NavRoute, boolean>;
    for (const route of ALL_NAV_ROUTES) {
      map[route] = !getSectionAvailability(route, accessState).accessible;
    }
    return map;
  }, [accessState]);

  // If the current section becomes empty (e.g. last item removed), return cleanly to Overview
  useEffect(() => {
    if (!detailResource && !getSectionAvailability(activeRoute, accessState).accessible) {
      setActiveRoute('overview');
    }
  }, [activeRoute, accessState, detailResource]);

  const openPublicProfile = (username: string) => {
    const clean = username.replace(/^@/, '').trim().toLowerCase();
    if (!clean) return;
    setActiveProfileUsername(clean);
    setActiveRoute('profile');
    setDetailResourceId(null);
    try {
      window.history.pushState(null, '', getRoutePath('profile', { username: clean }));
    } catch {
      window.location.hash = `#/@${clean}`;
    }
  };

  const handleNavigate = (
    route: NavRoute,
    options?: { docMode?: 'reader' | 'pipeline' | 'updates' }
  ) => {
    const targetRoute: NavRoute = inNativeApp && route === 'overview' ? 'explore' : route;
    const availability = getSectionAvailability(targetRoute, accessState);
    if (!availability.accessible) {
      setEmptyModalRoute(targetRoute);
      return;
    }
    if (targetRoute === 'profile') {
      const targetUser =
        auth.authenticated
          ? profiles.ownerBundle?.core.username || auth.user?.username || activeProfileUsername
          : null;
      if (targetUser) {
        openPublicProfile(targetUser);
      } else {
        setActiveProfileUsername(null);
        setActiveRoute('profile');
        setDetailResourceId(null);
        if (typeof window !== 'undefined') {
          try {
            window.history.pushState(null, '', getRoutePath('profile'));
          } catch {
            // ignore
          }
        }
      }
      return;
    }
    if (targetRoute === 'documentation') {
      setDocInitialMode(options?.docMode ?? 'reader');
    }
    setActiveRoute(targetRoute);
    setDetailResourceId(null);
    if (typeof window !== 'undefined') {
      const targetPath = getRoutePath(targetRoute);
      if (window.location.pathname !== targetPath || window.location.hash || window.location.search) {
        try {
          window.history.pushState(null, '', targetPath);
        } catch {
          // ignore
        }
      }
    }
  };

  const handleOpenDetail = (item: ResourceItem) => {
    setDetailResourceId(item.id);
    setInspectorResourceId(item.id);
    setState((prev) => ({
      ...prev,
      recentIds: [item.id, ...prev.recentIds.filter((id) => id !== item.id)].slice(0, 10),
      resources: prev.resources.map((r) =>
        r.id === item.id ? { ...r, views: r.views + 1 } : r
      ),
    }));
  };

  const handleSelectForInspector = (item: ResourceItem) => {
    setInspectorResourceId(item.id);
    setRightPanelOpen(true);
  };

  const handleToggleFavorite = (id: string) => {
    const already = state.favorites.includes(id);
    setState((prev) => ({ ...prev, favorites: toggleIdInList(prev.favorites, id) }));
    showToast(already ? 'Removed from favorites' : 'Saved to favorites');
  };

  const handleToggleInCollection = (colId: string, resId: string) => {
    setState((prev) => ({
      ...prev,
      collections: prev.collections.map((c) =>
        c.id === colId
          ? { ...c, resourceIds: toggleIdInList(c.resourceIds, resId), updatedAt: 'Just now' }
          : c
      ),
    }));
    showToast('Updated collection');
  };

  const handleToggleInProject = (projId: string, resId: string) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projId
          ? { ...p, resourceIds: toggleIdInList(p.resourceIds, resId), updatedAt: 'Just now' }
          : p
      ),
    }));
    showToast('Updated project');
  };

  const handleCopyCode = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${label}`);
    } catch {
      showToast('Copy unavailable in this browser context');
    }
  };

  const triggerFileDownload = (resource: ResourceItem) => {
    const ext = resource.framework === 'SVG' ? 'svg' : resource.language === 'HTML' ? 'html' : 'tsx';
    const blob = new Blob([resource.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${resource.slug}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return ext;
  };

  const appendReceiptCapabilityDocs = (prevDocs: DocArticle[], authorName: string): DocArticle[] => {
    const additions: DocArticle[] = [];
    if (!prevDocs.some((d) => d.id === 'doc-api-receipts' && d.status !== 'archived')) {
      additions.push(
        publishValidatedDoc(prepareReceiptApiDocDraft(authorName), 'Automated Release Pipeline')
      );
      additions.push(
        publishValidatedDoc(
          prepareChangelogDraft({
            action: 'added',
            subjectTitle: 'Receipts API Reference',
            subjectType: 'api',
            version: 'v1.0.0',
            author: authorName,
            details: 'Automatically documented verified Receipts REST endpoints (/api/session, /api/receipts, /api/receipts/download, /api/receipts/purchase, /api/receipts/:id/refund).',
            sourceId: 'api-receipts-v1',
          }),
          'Automated Release Pipeline'
        )
      );
    }
    if (!prevDocs.some((d) => d.id === 'doc-integration-receipt-printer' && d.status !== 'archived')) {
      additions.push(
        publishValidatedDoc(
          prepareReceiptPrinterIntegrationDocDraft(authorName),
          'Automated Release Pipeline'
        )
      );
      additions.push(
        publishValidatedDoc(
          prepareChangelogDraft({
            action: 'added',
            subjectTitle: 'Thermal Receipt Printer Integration',
            subjectType: 'integration',
            version: 'v1.0.0',
            author: authorName,
            details: 'Automatically documented interactive thermal-paper ReceiptPrinter integration after verified receipt generation.',
            sourceId: 'integration-receipt-printer-v1',
          }),
          'Automated Release Pipeline'
        )
      );
    }
    return additions.length > 0 ? [...additions, ...prevDocs] : prevDocs;
  };

  const handleDownloadCode = async (resource: ResourceItem) => {
    if (resource.tier === 'Premium') {
      setCheckoutResource(resource);
      return;
    }
    const ext = triggerFileDownload(resource);
    const authorName = state.settings.userName.trim() || 'Workspace Owner';

    const idempotencyKey =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `dl-${resource.id}-${Date.now()}`;

    try {
      const res = await fetch('/api/receipts/download', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'Pendiv',
        },
        body: JSON.stringify({
          resourceId: resource.id,
          resourceName: resource.title,
          resourceCategory: resource.category,
          resourceVersion: resource.version,
          resourceLicense: resource.license,
          customerName: authorName,
          customerEmail: state.settings.userEmail.trim(),
          idempotencyKey,
        }),
      });
      if (!res.ok) {
        throw new Error('Could not record download receipt');
      }
      const data = (await res.json()) as { receipt: ReceiptRecord; duplicate?: boolean };
      setState((prev) => ({
        ...prev,
        resources: prev.resources.map((r) =>
          r.id === resource.id ? { ...r, downloads: r.downloads + 1 } : r
        ),
        docs: appendReceiptCapabilityDocs(prev.docs, authorName),
      }));
      setReceipts((prev) => {
        if (prev.some((r) => r.id === data.receipt.id)) return prev;
        return [data.receipt, ...prev];
      });
      setActiveReceipt(data.receipt);
      showToast(`Downloaded ${resource.slug}.${ext} · Receipt ready`);
    } catch {
      setState((prev) => ({
        ...prev,
        resources: prev.resources.map((r) =>
          r.id === resource.id ? { ...r, downloads: r.downloads + 1 } : r
        ),
      }));
      showToast(`Downloaded ${resource.slug}.${ext} (receipt service unavailable)`);
    }
  };

  const handleConfirmPurchase = async (payload: CheckoutSubmission) => {
    if (payload.paymentOutcome === 'cancelled') {
      setCheckoutResource(null);
      showToast('Checkout cancelled — no receipt was generated');
      return;
    }

    const res = await fetch('/api/receipts/purchase', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
      },
      body: JSON.stringify({
        resourceId: payload.resource.id,
        resourceName: payload.resource.title,
        resourceCategory: payload.resource.category,
        resourceVersion: payload.resource.version,
        resourceLicense: payload.resource.license,
        unitPrice: payload.resource.price && payload.resource.price > 0 ? payload.resource.price : 29,
        quantity: payload.quantity,
        currency: payload.resource.currency || 'USD',
        discountCode: payload.discountCode,
        customerName: payload.customerName,
        customerEmail: payload.customerEmail,
        paymentMethodBrand: payload.paymentMethodBrand,
        paymentLast4: payload.last4.replace(/\D/g, '').slice(-4),
        paymentStatus: payload.paymentOutcome,
        idempotencyKey: payload.idempotencyKey,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Payment failed — no receipt was generated.');
    }

    const receipt = data.receipt as ReceiptRecord;
    const authorName = state.settings.userName.trim() || 'Workspace Owner';
    setReceipts((prev) => {
      if (prev.some((r) => r.id === receipt.id)) return prev;
      return [receipt, ...prev];
    });
    setState((prev) => ({
      ...prev,
      resources: prev.resources.map((r) =>
        r.id === payload.resource.id ? { ...r, downloads: r.downloads + 1 } : r
      ),
      docs: appendReceiptCapabilityDocs(prev.docs, authorName),
    }));
    triggerFileDownload(payload.resource);
    setCheckoutResource(null);
    setActiveReceipt(receipt);
    showToast(`Payment verified · Receipt ${receipt.receiptNumber}`);
  };

  const handleRequestRefund = async (receiptId: string, reason: string) => {
    try {
      const res = await fetch(`/api/receipts/${encodeURIComponent(receiptId)}/refund`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'Pendiv',
        },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Refund failed');
        return;
      }
      const updated = data.receipt as ReceiptRecord;
      setReceipts((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setActiveReceipt(updated);
      showToast(`Refunded ${updated.receiptNumber}`);
    } catch {
      showToast('Refund service unavailable');
    }
  };

  const handleUpdateResource = (updated: ResourceItem) => {
    setState((prev) => ({
      ...prev,
      resources: prev.resources.map((r) => (r.id === updated.id ? updated : r)),
      docs: reconcileDocsOnResourceUpdate(prev.docs, updated),
    }));
    showToast(`Updated ${updated.title} (${updated.version}) · Documentation synced`);
  };

  const handleDeleteResource = (resourceId: string) => {
    const target = state.resources.find((r) => r.id === resourceId);
    if (!target) return;
    const authorName = state.settings.userName.trim() || 'Workspace Owner';
    setState((prev) => ({
      ...prev,
      resources: prev.resources.filter((r) => r.id !== resourceId),
      favorites: prev.favorites.filter((id) => id !== resourceId),
      recentIds: prev.recentIds.filter((id) => id !== resourceId),
      collections: prev.collections.map((c) => ({
        ...c,
        resourceIds: c.resourceIds.filter((id) => id !== resourceId),
      })),
      projects: prev.projects.map((p) => ({
        ...p,
        resourceIds: p.resourceIds.filter((id) => id !== resourceId),
      })),
      docs: archiveDocsOnSourceRemoval(
        prev.docs,
        'resource',
        target.id,
        target.title,
        authorName
      ),
    }));
    if (detailResourceId === resourceId) setDetailResourceId(null);
    if (inspectorResourceId === resourceId) setInspectorResourceId(null);
    showToast(`Removed ${target.title} · Linked docs archived`);
  };

  const handleExportWorkspace = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pendiv-workspace-export.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Exported workspace JSON');
  };

  const handleResetWorkspace = async () => {
    setState(emptyState());
    setReceipts([]);
    setActiveReceipt(null);
    setCheckoutResource(null);
    setActiveRoute('overview');
    setDetailResourceId(null);
    setInspectorResourceId(null);
    setSelectedDocId(null);
    setSelectedProjectId(null);
    try {
      await fetch('/api/receipts', {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'X-Requested-With': 'Pendiv' },
      });
    } catch {
      // Ignore if offline
    }
    showToast('Cleared workspace data');
  };

  const currentBreadcrumb = detailResource
    ? `${ROUTE_META[detailResource.category].title}`
    : ROUTE_META[inNativeApp && activeRoute === 'overview' ? 'explore' : activeRoute].title;

  // Native mobile app flow: pure black splash -> onboarding -> auth -> straight into the app (never shows Home landing page)
  if (inNativeApp && auth.loading) {
    return (
      <div className="flex h-[100dvh] w-full items-center justify-center bg-[#000000] text-white">
        <SnackdivLogo className="h-12 w-12 text-white" />
      </div>
    );
  }

  if (inNativeApp && !auth.authenticated) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="h-[100dvh] w-full overflow-hidden bg-[#000000] text-[#F4F4F5]">
          {!auth.authView && (
            <MobileOnboardingFlow
              key="native-app-onboarding"
              requireAuth
              initialStage={onboardingDismissed ? 'auth' : 'slides'}
              onComplete={dismissMobileOnboarding}
            />
          )}
          <AuthOverlay />
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="flex h-screen w-full overflow-hidden bg-[#000000] text-[#F4F4F5]">
      {/* Tablet & Desktop Collapsible Left Sidebar (hidden completely on mobile) */}
      <AnimatePresence initial={false}>
        {sidebarOpen && (
          <motion.div
            key="desktop-sidebar"
            initial={{ width: 0, opacity: 0, x: -16 }}
            animate={{ width: 268, opacity: 1, x: 0 }}
            exit={{ width: 0, opacity: 0, x: -16 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="hidden shrink-0 overflow-hidden md:block"
          >
            <ShellSidebar
              activeRoute={activeRoute}
              onNavigate={handleNavigate}
              onOpenSearch={() => setSearchOpen(true)}
              onCollapse={() => setSidebarOpen(false)}
              projects={state.projects}
              onSelectProject={(projId) => {
                if (!getSectionAvailability('projects', accessState).accessible) {
                  setEmptyModalRoute('projects');
                  return;
                }
                setSelectedProjectId(projId);
                setActiveRoute('projects');
                setDetailResourceId(null);
                if (typeof window !== 'undefined') {
                  try {
                    window.history.pushState(null, '', getRoutePath('projects', { projectId: projId }));
                  } catch {
                    // ignore
                  }
                }
              }}
              workspaceName={state.settings.workspaceName}
              userName={auth.authenticated && auth.user ? auth.user.fullName : ''}
              userEmail={auth.authenticated && auth.user ? auth.user.email : ''}
              onChangeWorkspace={(workspaceName) =>
                setState((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, workspaceName },
                }))
              }
              favoritesCount={state.favorites.length}
              receiptsCount={receipts.length}
              docsCount={publishedDocs.length}
              lockedRoutes={lockedRoutes}
              isAuthenticated={auth.authenticated}
              profileUsername={
                auth.authenticated
                  ? profiles.ownerBundle?.core.username || auth.user?.username || null
                  : null
              }
              onOpenAuth={() => auth.openAuth('signin')}
              className="flex h-full"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Frame */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Contextual Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-white/[0.14] bg-[#000000] px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <AnimatePresence initial={false}>
              {!sidebarOpen && (
                <motion.button
                  key="expand-sidebar-btn"
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Expand sidebar"
                  initial={{ opacity: 0, width: 0, scale: 0.9 }}
                  animate={{ opacity: 1, width: 32, scale: 1 }}
                  exit={{ opacity: 0, width: 0, scale: 0.9 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="hidden h-8 items-center justify-center overflow-hidden rounded-lg text-white/60 hover:bg-white/[0.06] hover:text-white md:flex"
                >
                  <PanelLeftOpen className="h-[17px] w-[17px] shrink-0" />
                </motion.button>
              )}
            </AnimatePresence>

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
              <a
                href={getRoutePath('overview')}
                onClick={(e) => {
                  if (shouldHandleSpaClick(e)) {
                    e.preventDefault();
                    handleNavigate('overview');
                  }
                }}
                className="hidden text-white/60 transition-colors hover:text-white sm:inline whitespace-nowrap"
              >
                Tressle
              </a>
              <ChevronRight className="hidden h-3.5 w-3.5 text-white/45 sm:inline" />
              {detailResource ? (
                <a
                  href={getRoutePath(detailResource.category)}
                  onClick={(e) => {
                    if (shouldHandleSpaClick(e)) {
                      e.preventDefault();
                      handleNavigate(detailResource.category);
                    }
                  }}
                  className="truncate whitespace-nowrap text-white/60 hover:text-white"
                >
                  {currentBreadcrumb}
                </a>
              ) : (
                <span className="truncate whitespace-nowrap font-medium text-white">
                  {currentBreadcrumb}
                </span>
              )}
              {detailResource && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/45" />
                  <span className="truncate font-medium text-white">
                    {detailResource.title}
                  </span>
                </>
              )}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open global search"
              className="inline-flex h-8 items-center gap-2 rounded-lg border border-white/[0.18] bg-white/[0.03] px-2.5 text-[12px] text-white/60 transition-colors hover:border-white/[0.36] hover:text-white"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden rounded bg-white/[0.09] px-1.5 py-[1px] font-mono text-[10px] sm:inline">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setRightPanelOpen((v) => !v)}
              aria-label={rightPanelOpen ? 'Hide contextual panel' : 'Show contextual panel'}
              aria-pressed={rightPanelOpen}
              className={`flex h-8 w-8 items-center justify-center transition-colors ${
                rightPanelOpen
                  ? 'text-[#3B82F6]'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              <PanelRight className="h-4 w-4" />
            </button>

            {auth.authenticated && auth.user ? (
              <a
                href={getRoutePath('settings')}
                onClick={(e) => {
                  if (shouldHandleSpaClick(e)) {
                    e.preventDefault();
                    handleNavigate('settings');
                  }
                }}
                aria-label="Open account security settings"
                className="inline-flex h-8 items-center gap-2 rounded-lg px-2 text-[12px] font-medium text-white transition-colors hover:bg-white/[0.06]"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#1F5EFF] text-[10.5px] font-semibold text-white">
                  {(auth.user.fullName.trim()[0] || auth.user.username[0] || 'U').toUpperCase()}
                </span>
                <span className="hidden max-w-[100px] truncate sm:inline">
                  {auth.user.username}
                </span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => auth.openAuth('signin')}
                className="inline-flex h-8 items-center justify-center rounded-lg bg-[#1F5EFF] px-3 text-[12px] font-semibold text-white transition-colors hover:bg-[#3271FF]"
              >
                Sign in
              </button>
            )}

            <a
              href={getRoutePath('overview')}
              onClick={(e) => {
                if (shouldHandleSpaClick(e)) {
                  e.preventDefault();
                  handleNavigate('overview');
                }
              }}
              aria-label="Tressle Home"
              title="Tressle"
              className="group flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/[0.18] bg-[#000000] transition-colors hover:border-white/[0.4]"
            >
              <img
                src="/assets/aistudio/Untitled22_20261231164330_58e7fd5b.png"
                alt="Tressle"
                draggable={false}
                className="sd-brand-logo h-full w-full object-cover"
              />
            </a>
          </div>
        </header>

        {/* Scrollable Workspace + Optional Right Contextual Panel */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <main className="flex min-w-0 flex-1 flex-col overflow-y-auto bg-[#000000] pb-28 md:pb-0">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={detailResource ? `detail-${detailResource.id}` : `route-${activeRoute}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="flex min-h-full flex-1 flex-col"
              >
            {detailResource ? (
              <ResourceDetailView
                resource={detailResource}
                allResources={state.resources}
                isFavorite={state.favorites.includes(detailResource.id)}
                onToggleFavorite={handleToggleFavorite}
                collections={state.collections}
                projects={state.projects}
                onToggleInCollection={handleToggleInCollection}
                onToggleInProject={handleToggleInProject}
                customization={customization}
                onUpdateCustomization={(next) =>
                  setCustomization((prev) => ({ ...prev, ...next }))
                }
                onBack={() => setDetailResourceId(null)}
                onOpenResource={handleOpenDetail}
                onShare={handleCopyCode}
                onDownload={handleDownloadCode}
                onPurchase={(item) => setCheckoutResource(item)}
                onUpdateResource={handleUpdateResource}
                onDeleteResource={handleDeleteResource}
              />
            ) : !inNativeApp && activeRoute === 'overview' ? (
              <OverviewView
                userName={state.settings.userName}
                resources={state.resources}
                favorites={state.favorites}
                recentIds={state.recentIds}
                collections={state.collections}
                projects={state.projects}
                designSystemsCount={state.designSystems.length}
                lockedRoutes={lockedRoutes}
                onNavigate={handleNavigate}
                onOpenDetail={handleOpenDetail}
                onToggleFavorite={handleToggleFavorite}
                onShareText={handleCopyCode}
                onNotify={showToast}
                onOpenSearch={() => setSearchOpen(true)}
                onOpenAuth={() => auth.openAuth('signin')}
                isAuthenticated={auth.authenticated}
              />
            ) : (inNativeApp && activeRoute === 'overview') ||
              activeRoute === 'explore' ||
              activeRoute === 'components' ||
              activeRoute === 'patterns' ||
              activeRoute === 'blocks' ||
              activeRoute === 'templates' ||
              activeRoute === 'icons' ? (
              <CatalogView
                key={inNativeApp && activeRoute === 'overview' ? 'explore' : activeRoute}
                title={ROUTE_META[inNativeApp && activeRoute === 'overview' ? 'explore' : activeRoute].title}
                subtitle={ROUTE_META[inNativeApp && activeRoute === 'overview' ? 'explore' : activeRoute].subtitle}
                lockedCategory={
                  activeRoute === 'explore' || activeRoute === 'overview'
                    ? undefined
                    : activeRoute
                }
                resources={state.resources}
                favorites={state.favorites}
                selectedResourceId={inspectorResource?.id ?? null}
                customization={customization}
                onUpdateCustomization={(next) =>
                  setCustomization((prev) => ({ ...prev, ...next }))
                }
                onSelectForInspector={handleSelectForInspector}
                onOpenDetail={handleOpenDetail}
                onToggleFavorite={handleToggleFavorite}
              />
            ) : activeRoute === 'design-systems' ? (
              <DesignSystemsView
                systems={state.designSystems}
                onUpdateSystem={(updated) => {
                  setState((prev) => ({
                    ...prev,
                    designSystems: prev.designSystems.map((ds) =>
                      ds.id === updated.id ? updated : ds
                    ),
                    docs: reconcileDocsOnDesignSystemUpdate(prev.docs, updated),
                  }));
                  showToast(`Updated ${updated.name} · Customization docs synced`);
                }}
                onCreateSystem={(name) => {
                  const base = state.designSystems[0] ?? BASE_DESIGN_SYSTEM_TOKENS;
                  const created: DesignSystemTokens = {
                    ...base,
                    id: `ds-${Date.now()}`,
                    name,
                    owner: state.settings.userName.trim() || 'Workspace Owner',
                    version: 'v1.0.0',
                    updatedAt: 'Today',
                  };
                  const publishedTokenDoc = publishValidatedDoc(
                    prepareDesignSystemDocDraft(created),
                    'Automated Release Pipeline',
                    `Automatically generated token documentation for "${created.name}".`
                  );
                  const publishedChg = publishValidatedDoc(
                    prepareChangelogDraft({
                      action: 'added',
                      subjectTitle: created.name,
                      subjectType: 'design-system',
                      version: created.version,
                      author: created.owner,
                      details: `Created design system "${created.name}" (${created.typography.fontFamily}, ${created.defaultMode} mode). Customization documentation published automatically.`,
                      sourceId: created.id,
                    }),
                    'Automated Release Pipeline'
                  );
                  setState((prev) => ({
                    ...prev,
                    designSystems: [...prev.designSystems, created],
                    docs: [publishedTokenDoc, publishedChg, ...prev.docs],
                  }));
                  showToast(`Created ${name} · Customization docs published`);
                }}
                onDeleteSystem={(id) => {
                  const target = state.designSystems.find((ds) => ds.id === id);
                  const authorName = state.settings.userName.trim() || 'Workspace Owner';
                  setState((prev) => ({
                    ...prev,
                    designSystems: prev.designSystems.filter((ds) => ds.id !== id),
                    docs: target
                      ? archiveDocsOnSourceRemoval(
                          prev.docs,
                          'design-system',
                          id,
                          target.name,
                          authorName
                        )
                      : prev.docs,
                  }));
                  showToast('Deleted design system · Linked docs archived');
                }}
              />
            ) : activeRoute === 'playground' ? (
              <PlaygroundView
                experiments={state.experiments}
                onSaveExperiment={(exp) => {
                  const authorName = state.settings.userName.trim() || 'Workspace Owner';
                  const publishedExpDoc = publishValidatedDoc(
                    prepareExperimentDocDraft(exp, authorName),
                    'Automated Release Pipeline',
                    `Automatically documented sandbox experiment "${exp.name}".`
                  );
                  const publishedChg = publishValidatedDoc(
                    prepareChangelogDraft({
                      action: 'added',
                      subjectTitle: exp.name,
                      subjectType: 'experiment',
                      version: 'v1.0.0',
                      author: authorName,
                      details: `Saved Playground experiment "${exp.name}". Tool Documentation published automatically.`,
                      sourceId: exp.id,
                    }),
                    'Automated Release Pipeline'
                  );
                  setState((prev) => ({
                    ...prev,
                    experiments: [exp, ...prev.experiments],
                    docs: [publishedExpDoc, publishedChg, ...prev.docs],
                  }));
                  showToast(`Saved ${exp.name} · Tool docs published`);
                }}
              />
            ) : activeRoute === 'documentation' ? (
              <DocumentationView
                docs={state.docs}
                initialDocId={selectedDocId}
                initialMode={docInitialMode}
                authorName={state.settings.userName}
                sessionAuthenticated={sessionAuth.authenticated}
                sessionPrefix={sessionAuth.sessionPrefix}
                resources={state.resources}
                designSystems={state.designSystems}
                experiments={state.experiments}
                hasReceipts={receipts.length > 0}
                onSyncAutomatedDocs={(newDocs) => {
                  setState((prev) => ({
                    ...prev,
                    docs: [...newDocs, ...prev.docs],
                  }));
                }}
                onArchiveDoc={(docId) => {
                  const target = state.docs.find((d) => d.id === docId);
                  if (!target || target.status === 'archived') return;
                  const nowIso = new Date().toISOString();
                  const actor = state.settings.userName.trim() || 'Workspace Owner';
                  const archived: DocArticle = {
                    ...target,
                    status: 'archived',
                    archivedAt: nowIso,
                    updatedAt: nowIso,
                    archivedReason: 'Archived via Release Pipeline governance.',
                    revisions: [
                      {
                        version: target.version,
                        updatedAt: nowIso,
                        author: actor,
                        note: 'Archived via Release Pipeline audit.',
                        status: 'archived',
                      },
                      ...target.revisions,
                    ],
                  };
                  const chg = publishValidatedDoc(
                    prepareChangelogDraft({
                      action: 'archived',
                      subjectTitle: target.title,
                      subjectType: target.sourceType,
                      version: target.version,
                      author: actor,
                      details: `Archived documentation article "${target.title}" from ${target.section}.`,
                      sourceId: target.sourceId ?? target.id,
                      nowIso,
                    }),
                    'Automated Release Pipeline'
                  );
                  setState((prev) => ({
                    ...prev,
                    docs: [chg, ...prev.docs.map((d) => (d.id === docId ? archived : d))],
                  }));
                  showToast(`Archived "${target.title}"`);
                }}
                onOpenResource={(resId) => {
                  const target = state.resources.find((r) => r.id === resId);
                  if (target) handleOpenDetail(target);
                }}
                onOpenLegal={(tab) => handleNavigate(tab)}
                onNotify={showToast}
              />
            ) : activeRoute === 'workspace' ||
              activeRoute === 'projects' ||
              activeRoute === 'collections' ? (
              <WorkspaceView
                mode={activeRoute}
                resources={state.resources}
                favorites={state.favorites}
                collections={state.collections}
                projects={state.projects}
                experiments={state.experiments}
                receipts={receipts}
                selectedProjectId={selectedProjectId}
                onOpenResource={handleOpenDetail}
                onCreateCollection={(name, description) => {
                  setState((prev) => ({
                    ...prev,
                    collections: [
                      {
                        id: `col-${Date.now()}`,
                        name,
                        description,
                        accentColor: '#1C34CA',
                        resourceIds: [],
                        updatedAt: 'Today',
                      },
                      ...prev.collections,
                    ],
                  }));
                  showToast(`Created collection ${name}`);
                }}
                onDeleteCollection={(id) => {
                  setState((prev) => ({
                    ...prev,
                    collections: prev.collections.filter((c) => c.id !== id),
                  }));
                  showToast('Deleted collection');
                }}
                onCreateProject={(name, client) => {
                  setState((prev) => ({
                    ...prev,
                    projects: [
                      {
                        id: `proj-${Date.now()}`,
                        name,
                        client,
                        description: 'Active Tressle project board.',
                        color: '#3462FF',
                        resourceIds: [],
                        updatedAt: 'Today',
                      },
                      ...prev.projects,
                    ],
                  }));
                  showToast(`Created project ${name}`);
                }}
                onDeleteProject={(id) => {
                  setState((prev) => ({
                    ...prev,
                    projects: prev.projects.filter((p) => p.id !== id),
                  }));
                  showToast('Deleted project');
                }}
                onOpenPlayground={() => handleNavigate('playground')}
                onOpenReceipts={() => handleNavigate('receipts')}
                onViewReceipt={(rcpt) => setActiveReceipt(rcpt)}
              />
            ) : activeRoute === 'receipts' ? (
              <ReceiptsView
                receipts={receipts}
                onViewReceipt={(rcpt) => setActiveReceipt(rcpt)}
                onCopyText={handleCopyCode}
              />
            ) : activeRoute === 'community' ? (
              <CommunityView
                posts={state.community}
                authorName={state.settings.userName}
                onUpvote={(id) =>
                  setState((prev) => ({
                    ...prev,
                    community: prev.community.map((post) =>
                      post.id === id
                        ? {
                            ...post,
                            upvotedByMe: !post.upvotedByMe,
                            upvotes: post.upvotedByMe ? post.upvotes - 1 : post.upvotes + 1,
                          }
                        : post
                    ),
                  }))
                }
                onAddPost={(newPost) => {
                  setState((prev) => ({
                    ...prev,
                    community: [
                      {
                        ...newPost,
                        id: `post-${Date.now()}`,
                        createdAt: 'Just now',
                        upvotes: 1,
                        comments: 0,
                        upvotedByMe: true,
                      },
                      ...prev.community,
                    ],
                  }));
                  showToast('Posted discussion');
                }}
              />
            ) : activeRoute === 'profile' ? (
              <PublicProfileView
                username={activeProfileUsername}
                allResources={state.resources}
                openEditorSignal={openProfileEditorSignal}
                onOpenOverview={() => handleNavigate('overview')}
                onSelectUsername={openPublicProfile}
                onOpenResource={handleOpenDetail}
                onOpenGoldBadge={() => handleNavigate('gold-badge')}
                onNotify={showToast}
              />
            ) : activeRoute === 'gold-badge' ? (
              <GoldBadgeView
                backLabel={activeProfileUsername ? `Back to @${activeProfileUsername}` : 'Back to Home'}
                backHref={
                  activeProfileUsername
                    ? getRoutePath('profile', { username: activeProfileUsername })
                    : getRoutePath('overview')
                }
                onBack={() => {
                  if (activeProfileUsername) {
                    openPublicProfile(activeProfileUsername);
                  } else {
                    handleNavigate('overview');
                  }
                }}
              />
            ) : activeRoute === 'terms' ||
              activeRoute === 'privacy' ||
              activeRoute === 'cookies' ||
              activeRoute === 'license' ? (
              <LegalView
                mode={activeRoute}
                onSwitchMode={(next) => handleNavigate(next)}
                onOpenSettings={() => handleNavigate('settings')}
                onNotify={showToast}
              />
            ) : (
              <SettingsView
                settings={state.settings}
                onUpdateSettings={(next) => {
                  setState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, ...next },
                  }));
                  if (next.defaultPreviewTheme) {
                    setCustomization((c) => ({
                      ...c,
                      previewTheme: next.defaultPreviewTheme!,
                    }));
                  }
                }}
                onExportWorkspace={handleExportWorkspace}
                onResetWorkspace={handleResetWorkspace}
                onOpenProfileEditor={() => {
                  if (auth.authenticated && auth.user) {
                    const target = profiles.ownerBundle?.core.username || auth.user.username;
                    if (target) {
                      openPublicProfile(target);
                      setOpenProfileEditorSignal((n) => n + 1);
                      return;
                    }
                  }
                  auth.openAuth('signin');
                }}
                onNotify={showToast}
              />
            )}
              </motion.div>
            </AnimatePresence>
            {!detailResource && activeRoute === 'documentation' && (
              <footer className="mx-auto mt-auto flex w-full max-w-[1160px] flex-wrap items-center justify-between gap-3 border-t border-white/[0.1] px-5 py-4 text-[12px] text-white/45 md:px-8">
                <div className="flex flex-wrap items-center gap-2.5">
                  <a
                    href={getRoutePath('terms')}
                    onClick={(e) => {
                      if (shouldHandleSpaClick(e)) {
                        e.preventDefault();
                        handleNavigate('terms');
                      }
                    }}
                    className="text-white/55 transition-colors hover:text-white hover:underline whitespace-nowrap"
                  >
                    Terms of Service
                  </a>
                  <span aria-hidden="true" className="text-white/30">
                    ·
                  </span>
                  <a
                    href={getRoutePath('privacy')}
                    onClick={(e) => {
                      if (shouldHandleSpaClick(e)) {
                        e.preventDefault();
                        handleNavigate('privacy');
                      }
                    }}
                    className="text-white/55 transition-colors hover:text-white hover:underline whitespace-nowrap"
                  >
                    Privacy Policy
                  </a>
                  <span aria-hidden="true" className="text-white/30">
                    ·
                  </span>
                  <a
                    href={getRoutePath('cookies')}
                    onClick={(e) => {
                      if (shouldHandleSpaClick(e)) {
                        e.preventDefault();
                        handleNavigate('cookies');
                      }
                    }}
                    className="text-white/55 transition-colors hover:text-white hover:underline whitespace-nowrap"
                  >
                    Cookie Policy
                  </a>
                  <span aria-hidden="true" className="text-white/30">
                    ·
                  </span>
                  <a
                    href={getRoutePath('license')}
                    onClick={(e) => {
                      if (shouldHandleSpaClick(e)) {
                        e.preventDefault();
                        handleNavigate('license');
                      }
                    }}
                    className="text-white/55 transition-colors hover:text-white hover:underline whitespace-nowrap"
                  >
                    License Agreement
                  </a>
                </div>
                <SocialLinks variant="inline" />
              </footer>
            )}
          </main>

          <RightContextPanel
            open={rightPanelOpen}
            onClose={() => setRightPanelOpen(false)}
            selectedResource={inspectorResource}
            favorites={state.favorites}
            onToggleFavorite={handleToggleFavorite}
            collections={state.collections}
            projects={state.projects}
            onToggleInCollection={handleToggleInCollection}
            onToggleInProject={handleToggleInProject}
            customization={customization}
            onUpdateCustomization={(next) =>
              setCustomization((prev) => ({ ...prev, ...next }))
            }
            onOpenDetail={handleOpenDetail}
            recentResources={recentResources}
            onCopyCode={handleCopyCode}
            onDownloadCode={handleDownloadCode}
            onPurchaseResource={(item) => setCheckoutResource(item)}
            isDetailView={Boolean(detailResource && detailResource.id === inspectorResource?.id)}
          />
        </div>
      </div>

      {/* Global Search Modal */}
      <CommandSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        resources={state.resources}
        docs={publishedDocs}
        projects={state.projects}
        onSelectResource={handleOpenDetail}
        onSelectDoc={(docId) => {
          setSelectedDocId(docId);
          setDocInitialMode('reader');
          setActiveRoute('documentation');
          setDetailResourceId(null);
        }}
        onSelectProject={(projId) => {
          if (!getSectionAvailability('projects', accessState).accessible) {
            setEmptyModalRoute('projects');
            return;
          }
          setSelectedProjectId(projId);
          setActiveRoute('projects');
          setDetailResourceId(null);
        }}
      />

      {/* Empty-Section Access Modal */}
      {(() => {
        const info = emptyModalRoute
          ? getSectionAvailability(emptyModalRoute, accessState)
          : null;
        return (
          <EmptySectionModal
            route={emptyModalRoute}
            sectionTitle={info?.title ?? ''}
            explanation={info?.explanation ?? ''}
            onClose={() => setEmptyModalRoute(null)}
          />
        );
      })()}

      {/* Premium Checkout Confirmation Modal */}
      <PurchaseModal
        resource={checkoutResource}
        defaultName={state.settings.userName}
        defaultEmail={state.settings.userEmail}
        onClose={() => setCheckoutResource(null)}
        onConfirm={handleConfirmPurchase}
      />

      {/* Interactive Thermal Receipt Printer Modal */}
      <ReceiptModal
        receipt={activeReceipt}
        onClose={() => setActiveReceipt(null)}
        onRequestRefund={handleRequestRefund}
        onNotify={showToast}
      />

      {/* Curved Mobile Bottom Navigation Bar (Web Mobile, Android, iOS) */}
      <MobileBottomNav
        activeRoute={activeRoute}
        onNavigate={handleNavigate}
        onOpenSearch={() => setSearchOpen(true)}
        inNativeApp={inNativeApp}
        profileUsername={
          auth.authenticated
            ? profiles.ownerBundle?.core.username || auth.user?.username || null
            : null
        }
      />

      {/* Transient action toast */}
      <BottomRightPopups toast={toast} />

      {/* Swipe-to-Right Onboarding Carousel & Authentication Flow (Website + Mobile + App) */}
      <AnimatePresence>
        {!auth.loading &&
          !auth.authenticated &&
          !onboardingDismissed &&
          !auth.authView && (
            <MobileOnboardingFlow
              key="pendiv-mobile-onboarding"
              onComplete={dismissMobileOnboarding}
            />
          )}
      </AnimatePresence>

      {/* Authentication Split-Panel Overlay */}
      <AuthOverlay />
    </div>
    </MotionConfig>
  );
}
