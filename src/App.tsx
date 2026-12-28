import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  ChevronRight,
  Menu,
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
  NavRoute,
  PlaygroundExperiment,
  ReceiptRecord,
  ResourceCollection,
  ResourceItem,
  SubmitResourceInput,
  WorkspaceProject,
} from './types/library';
import {
  getSectionAvailability,
  type LibraryAccessState,
  slugify,
  toggleIdInList,
} from './utils/libraryLogic';
import { CommandSearchModal } from './components/CommandSearchModal';
import { EmptySectionModal } from './components/EmptySectionModal';
import { PurchaseModal, type CheckoutSubmission } from './components/PurchaseModal';
import { ReceiptModal } from './components/ReceiptModal';
import {
  type PreviewCustomization,
  RightContextPanel,
} from './components/RightContextPanel';
import { ShellSidebar } from './components/ShellSidebar';
import { CatalogView } from './components/views/CatalogView';
import { CommunityView } from './components/views/CommunityView';
import { DesignSystemsView } from './components/views/DesignSystemsView';
import { DocumentationView } from './components/views/DocumentationView';
import { OverviewView } from './components/views/OverviewView';
import { PlaygroundView } from './components/views/PlaygroundView';
import { ReceiptsView } from './components/views/ReceiptsView';
import { ResourceDetailView } from './components/views/ResourceDetailView';
import { SettingsView } from './components/views/SettingsView';
import { SubmitResourceView } from './components/views/SubmitResourceView';
import { WorkspaceView } from './components/views/WorkspaceView';

const STORAGE_KEY = 'snackdiv_ui_library_state_v2';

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
  'submit',
  'settings',
];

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
    fontFamily: 'Inter',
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
    community: INITIAL_COMMUNITY,
    experiments: INITIAL_EXPERIMENTS,
    settings: INITIAL_SETTINGS,
  };
}

function loadState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        resources: Array.isArray(parsed.resources) ? parsed.resources : INITIAL_RESOURCES,
        favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
        recentIds: Array.isArray(parsed.recentIds) ? parsed.recentIds : [],
        designSystems: Array.isArray(parsed.designSystems) ? parsed.designSystems : INITIAL_DESIGN_SYSTEMS,
        collections: Array.isArray(parsed.collections) ? parsed.collections : INITIAL_COLLECTIONS,
        projects: Array.isArray(parsed.projects) ? parsed.projects : INITIAL_PROJECTS,
        community: Array.isArray(parsed.community) ? parsed.community : INITIAL_COMMUNITY,
        experiments: Array.isArray(parsed.experiments) ? parsed.experiments : INITIAL_EXPERIMENTS,
        settings: parsed.settings ? { ...INITIAL_SETTINGS, ...parsed.settings } : INITIAL_SETTINGS,
      };
    }
  } catch {
    // Fall back to clean empty state
  }
  return emptyState();
}

const ROUTE_META: Record<NavRoute, { title: string; subtitle: string }> = {
  overview: { title: 'Overview', subtitle: 'Personalized Snackdiv workspace overview.' },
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
  submit: { title: 'Submit Resource', subtitle: 'Publish a resource into your local catalog.' },
  settings: { title: 'Settings', subtitle: 'Workspace preferences and backup.' },
};

export default function App() {
  const [state, setState] = useState<PersistedState>(loadState);
  const [activeRoute, setActiveRoute] = useState<NavRoute>('overview');
  const [detailResourceId, setDetailResourceId] = useState<string | null>(null);
  const [inspectorResourceId, setInspectorResourceId] = useState<string | null>(null);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(
    () => (typeof window !== 'undefined' ? window.innerWidth >= 1280 : true)
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [emptyModalRoute, setEmptyModalRoute] = useState<NavRoute | null>(null);
  const [receipts, setReceipts] = useState<ReceiptRecord[]>(INITIAL_RECEIPTS);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptRecord | null>(null);
  const [checkoutResource, setCheckoutResource] = useState<ResourceItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [customization, setCustomization] = useState<PreviewCustomization>({
    accentColor: '#1C34CA',
    radiusPx: 12,
    previewTheme: state.settings.defaultPreviewTheme,
    viewport: 'desktop',
  });

  // Load authenticated session-scoped receipts from server
  useEffect(() => {
    let active = true;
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
        setMobileNavOpen(false);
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

  const accessState = useMemo<LibraryAccessState>(
    () => ({
      resources: state.resources,
      favorites: state.favorites,
      designSystems: state.designSystems,
      collections: state.collections,
      projects: state.projects,
      docs: INITIAL_DOCS,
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

  const handleNavigate = (route: NavRoute) => {
    const availability = getSectionAvailability(route, accessState);
    if (!availability.accessible) {
      setEmptyModalRoute(route);
      setMobileNavOpen(false);
      return;
    }
    setActiveRoute(route);
    setDetailResourceId(null);
    setMobileNavOpen(false);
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

  const handleDownloadCode = async (resource: ResourceItem) => {
    if (resource.tier === 'Premium') {
      setCheckoutResource(resource);
      return;
    }
    const ext = triggerFileDownload(resource);
    setState((prev) => ({
      ...prev,
      resources: prev.resources.map((r) =>
        r.id === resource.id ? { ...r, downloads: r.downloads + 1 } : r
      ),
    }));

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
          'X-Requested-With': 'Snackdiv',
        },
        body: JSON.stringify({
          resourceId: resource.id,
          resourceName: resource.title,
          resourceCategory: resource.category,
          resourceVersion: resource.version,
          resourceLicense: resource.license,
          customerName: state.settings.userName.trim() || 'Workspace Owner',
          customerEmail: state.settings.userEmail.trim(),
          idempotencyKey,
        }),
      });
      if (!res.ok) {
        throw new Error('Could not record download receipt');
      }
      const data = (await res.json()) as { receipt: ReceiptRecord; duplicate?: boolean };
      setReceipts((prev) => {
        if (prev.some((r) => r.id === data.receipt.id)) return prev;
        return [data.receipt, ...prev];
      });
      setActiveReceipt(data.receipt);
      showToast(`Downloaded ${resource.slug}.${ext} · Receipt ready`);
    } catch {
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
        'X-Requested-With': 'Snackdiv',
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
    setReceipts((prev) => {
      if (prev.some((r) => r.id === receipt.id)) return prev;
      return [receipt, ...prev];
    });
    setState((prev) => ({
      ...prev,
      resources: prev.resources.map((r) =>
        r.id === payload.resource.id ? { ...r, downloads: r.downloads + 1 } : r
      ),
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
          'X-Requested-With': 'Snackdiv',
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

  const handleCreateResource = (input: SubmitResourceInput) => {
    const authorName = state.settings.userName.trim() || 'Workspace Owner';
    const handle = `@${authorName.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'owner'}`;
    const newItem: ResourceItem = {
      id: `res-${Date.now()}`,
      title: input.title.trim(),
      slug: slugify(input.title),
      category: input.category,
      subcategory: input.subcategory.trim(),
      description: input.description.trim(),
      longDescription: input.description.trim(),
      framework: input.framework,
      language: input.language,
      styling: input.styling,
      license: input.license,
      tier: input.tier,
      accessibility: 'WCAG AA',
      responsive: true,
      version: 'v1.0.0',
      updatedAt: new Date().toISOString(),
      views: 1,
      downloads: 0,
      creator: {
        name: authorName,
        handle,
        role: 'Publisher',
        initial: authorName[0]?.toUpperCase() ?? 'W',
        avatarBg: 'bg-intec-avatar text-white ring-[#4A78FF]/40',
      },
      tags: input.tagsRaw
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
      code: input.code.trim(),
      docsMarkdown: 'Published locally inside Snackdiv UI Library. Ready for customization and reuse.',
      propsSpec: [],
      previewWidget: input.category === 'icons' ? 'icon-pack-ui' : 'button-group',
      price: input.tier === 'Premium' ? input.price ?? 29 : 0,
      currency: input.currency ?? 'USD',
    };
    setState((prev) => ({
      ...prev,
      resources: [newItem, ...prev.resources],
      favorites: [newItem.id, ...prev.favorites],
    }));
    setActiveRoute(input.category);
    handleOpenDetail(newItem);
    showToast(`Published ${newItem.title}`);
  };

  const handleExportWorkspace = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'snackdiv-workspace-export.json';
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
        headers: { 'X-Requested-With': 'Snackdiv' },
      });
    } catch {
      // Ignore if offline
    }
    showToast('Cleared workspace data');
  };

  const currentBreadcrumb = detailResource
    ? `${ROUTE_META[detailResource.category].title}`
    : ROUTE_META[activeRoute].title;

  return (
    <MotionConfig reducedMotion="user">
    <div className="flex h-screen w-full overflow-hidden bg-[#000000] text-[#F4F4F5]">
      {/* Desktop Collapsible Left Sidebar */}
      <AnimatePresence initial={false}>
        {sidebarOpen && (
          <motion.div
            key="desktop-sidebar"
            initial={{ width: 0, opacity: 0, x: -16 }}
            animate={{ width: 268, opacity: 1, x: 0 }}
            exit={{ width: 0, opacity: 0, x: -16 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="hidden shrink-0 overflow-hidden lg:block"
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
              }}
              workspaceName={state.settings.workspaceName}
              userName={state.settings.userName}
              userEmail={state.settings.userEmail}
              onChangeWorkspace={(workspaceName) =>
                setState((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, workspaceName },
                }))
              }
              favoritesCount={state.favorites.length}
              receiptsCount={receipts.length}
              lockedRoutes={lockedRoutes}
              className="flex h-full"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation drawer"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
              onClick={() => setMobileNavOpen(false)}
            />
            <motion.div
              initial={{ x: -272 }}
              animate={{ x: 0 }}
              exit={{ x: -272 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 h-full"
            >
              <ShellSidebar
                activeRoute={activeRoute}
                onNavigate={handleNavigate}
                onOpenSearch={() => {
                  setMobileNavOpen(false);
                  setSearchOpen(true);
                }}
                onCollapse={() => setMobileNavOpen(false)}
                projects={state.projects}
                onSelectProject={(projId) => {
                  setMobileNavOpen(false);
                  if (!getSectionAvailability('projects', accessState).accessible) {
                    setEmptyModalRoute('projects');
                    return;
                  }
                  setSelectedProjectId(projId);
                  setActiveRoute('projects');
                  setDetailResourceId(null);
                }}
                workspaceName={state.settings.workspaceName}
                userName={state.settings.userName}
                userEmail={state.settings.userEmail}
                onChangeWorkspace={(workspaceName) =>
                  setState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, workspaceName },
                  }))
                }
                favoritesCount={state.favorites.length}
                receiptsCount={receipts.length}
                lockedRoutes={lockedRoutes}
                className="h-full"
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Frame */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Contextual Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-white/[0.14] bg-[#000000] px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setRightPanelOpen(false);
                setMobileNavOpen(true);
              }}
              aria-label="Open navigation menu"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-white/60 hover:bg-white/[0.06] hover:text-white lg:hidden"
            >
              <Menu className="h-[18px] w-[18px]" />
            </button>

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
                  className="hidden h-8 items-center justify-center overflow-hidden rounded-lg text-white/60 hover:bg-white/[0.06] hover:text-white lg:flex"
                >
                  <PanelLeftOpen className="h-[17px] w-[17px] shrink-0" />
                </motion.button>
              )}
            </AnimatePresence>

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
              <button
                type="button"
                onClick={() => handleNavigate('overview')}
                className="hidden text-white/60 transition-colors hover:text-white sm:inline whitespace-nowrap"
              >
                Snackdiv
              </button>
              <ChevronRight className="hidden h-3.5 w-3.5 text-white/45 sm:inline" />
              <button
                type="button"
                onClick={() => {
                  if (detailResource) handleNavigate(detailResource.category);
                }}
                className={`truncate whitespace-nowrap ${
                  detailResource ? 'text-white/60 hover:text-white' : 'font-medium text-white'
                }`}
              >
                {currentBreadcrumb}
              </button>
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
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                rightPanelOpen
                  ? 'bg-intec-soft border-[#3462FF]/45 text-[#B8D0FF]'
                  : 'border-white/[0.18] bg-white/[0.03] text-white/60 hover:text-white'
              }`}
            >
              <PanelRight className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Workspace + Optional Right Contextual Panel */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <main className="min-w-0 flex-1 overflow-y-auto bg-[#000000]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={detailResource ? `detail-${detailResource.id}` : `route-${activeRoute}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="min-h-full"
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
              />
            ) : activeRoute === 'overview' ? (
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
              />
            ) : activeRoute === 'explore' ||
              activeRoute === 'components' ||
              activeRoute === 'patterns' ||
              activeRoute === 'blocks' ||
              activeRoute === 'templates' ||
              activeRoute === 'icons' ? (
              <CatalogView
                key={activeRoute}
                title={ROUTE_META[activeRoute].title}
                subtitle={ROUTE_META[activeRoute].subtitle}
                lockedCategory={activeRoute === 'explore' ? undefined : activeRoute}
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
                onUpdateSystem={(updated) =>
                  setState((prev) => ({
                    ...prev,
                    designSystems: prev.designSystems.map((ds) =>
                      ds.id === updated.id ? updated : ds
                    ),
                  }))
                }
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
                  setState((prev) => ({
                    ...prev,
                    designSystems: [...prev.designSystems, created],
                  }));
                  showToast(`Created ${name}`);
                }}
                onDeleteSystem={(id) => {
                  setState((prev) => ({
                    ...prev,
                    designSystems: prev.designSystems.filter((ds) => ds.id !== id),
                  }));
                  showToast('Deleted design system');
                }}
              />
            ) : activeRoute === 'playground' ? (
              <PlaygroundView
                experiments={state.experiments}
                onSaveExperiment={(exp) => {
                  setState((prev) => ({
                    ...prev,
                    experiments: [exp, ...prev.experiments],
                  }));
                  showToast(`Saved ${exp.name}`);
                }}
              />
            ) : activeRoute === 'documentation' ? (
              <DocumentationView docs={INITIAL_DOCS} initialDocId={selectedDocId} />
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
                        description: 'Active Snackdiv UI Library project board.',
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
            ) : activeRoute === 'submit' ? (
              <SubmitResourceView onSubmit={handleCreateResource} />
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
              />
            )}
              </motion.div>
            </AnimatePresence>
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
        docs={INITIAL_DOCS}
        projects={state.projects}
        onSelectResource={handleOpenDetail}
        onSelectDoc={(docId) => {
          if (!getSectionAvailability('documentation', accessState).accessible) {
            setEmptyModalRoute('documentation');
            return;
          }
          setSelectedDocId(docId);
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
            canSubmitResource={info?.canSubmitResource ?? false}
            onClose={() => setEmptyModalRoute(null)}
            onGoToSubmit={() => handleNavigate('submit')}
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

      {/* Minimal Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="app-toast"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-5 right-5 z-50 rounded-xl border border-white/[0.18] bg-white/[0.03] px-4 py-2.5 text-[12.5px] font-medium text-white shadow-2xl"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
