import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Boxes,
  Download,
  FolderKanban,
  FolderOpen,
  Heart,
  Layers,
  Loader2,
  Lock,
  Palette,
  Share2,
} from 'lucide-react';
import { siAndroid } from 'simple-icons';
import type {
  NavRoute,
  ResourceCategory,
  ResourceCollection,
  ResourceItem,
  WorkspaceProject,
} from '../../types/library';
import { formatCompactNumber } from '../../utils/libraryLogic';
import { ClayIcon } from '../ClayIcon';
import { SnackdivLogo } from '../SnackdivLogo';

function isRunningInAndroidApp(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as { Capacitor?: { isNativePlatform?: () => boolean } };
  if (win.Capacitor?.isNativePlatform?.()) return true;
  if (typeof navigator !== 'undefined' && /PendivAndroid/i.test(navigator.userAgent)) {
    return true;
  }
  return false;
}

interface OverviewViewProps {
  userName: string;
  resources: ResourceItem[];
  favorites: string[];
  recentIds: string[];
  collections: ResourceCollection[];
  projects: WorkspaceProject[];
  designSystemsCount: number;
  lockedRoutes: Record<NavRoute, boolean>;
  onNavigate: (route: NavRoute) => void;
  onOpenDetail: (item: ResourceItem) => void;
  onToggleFavorite: (id: string) => void;
  onShareText: (text: string, label: string) => void;
  onNotify?: (message: string) => void;
}

const SHORTCUTS: { label: string; route: NavRoute; variant: 'triple' | 'single' | 'double' | 'stacked' }[] = [
  { label: 'Components', route: 'components', variant: 'triple' },
  { label: 'Patterns', route: 'patterns', variant: 'single' },
  { label: 'Blocks & Sections', route: 'blocks', variant: 'double' },
  { label: 'Templates', route: 'templates', variant: 'stacked' },
  { label: 'Icons & SVG', route: 'icons', variant: 'single' },
  { label: 'Design Systems', route: 'design-systems', variant: 'double' },
];

const CATEGORY_LABELS: Record<ResourceCategory, string> = {
  components: 'Components',
  patterns: 'Patterns',
  blocks: 'Blocks & Sections',
  templates: 'Templates',
  icons: 'Icons & Illustrations',
};

export function OverviewView({
  userName,
  resources,
  favorites,
  recentIds,
  collections,
  projects,
  designSystemsCount,
  lockedRoutes,
  onNavigate,
  onOpenDetail,
  onToggleFavorite,
  onShareText,
  onNotify,
}: OverviewViewProps) {
  const [downloadingApk, setDownloadingApk] = useState(false);
  const showAndroidDownload = !isRunningInAndroidApp();

  const handleDownloadApk = async () => {
    if (downloadingApk) return;
    setDownloadingApk(true);
    try {
      const res = await fetch('/api/app/android-status', { cache: 'no-store' });
      const data = (await res.json().catch(() => null)) as {
        available?: boolean;
        downloadUrl?: string | null;
        fileName?: string;
      } | null;

      if (!res.ok || !data?.available || !data.downloadUrl) {
        onNotify?.(
          'Android APK is not published yet. Run the GitHub Actions APK build and set ANDROID_APK_URL in Vercel.'
        );
        return;
      }

      const anchor = document.createElement('a');
      anchor.href = data.downloadUrl;
      anchor.download = data.fileName || 'Pendiv.apk';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      onNotify?.('Starting Pendiv Android APK download…');
    } catch {
      onNotify?.('Unable to reach download server right now.');
    } finally {
      setDownloadingApk(false);
    }
  };
  const popular = [...resources].sort((a, b) => b.downloads - a.downloads).slice(0, 4);
  const recentlyViewed = recentIds
    .map((id) => resources.find((r) => r.id === id))
    .filter((r): r is ResourceItem => Boolean(r))
    .slice(0, 4);

  const greeting = userName.trim()
    ? `Welcome back, ${userName.trim().split(' ')[0]}`
    : 'Pendiv';

  const categoryCounts = (Object.keys(CATEGORY_LABELS) as ResourceCategory[]).map((cat) => ({
    cat,
    label: CATEGORY_LABELS[cat],
    count: resources.filter((r) => r.category === cat).length,
  }));
  const maxCatCount = Math.max(1, ...categoryCounts.map((c) => c.count));

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-7 px-5 py-6 md:px-8 md:py-7">
      {/* Greeting & Primary Quick Actions */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="bg-intec-brand-tile flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-[#4A78FF]/45">
            <SnackdivLogo className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-white">
              {greeting}
            </h1>
            <p className="mt-0.5 text-[13.5px] text-white/60">
              Pendiv · INTEC internal design and component workspace.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {showAndroidDownload && (
            <button
              type="button"
              onClick={handleDownloadApk}
              disabled={downloadingApk}
              aria-label="Download Pendiv Android APK"
              className="relative hidden items-center gap-1.5 rounded-lg border border-white/[0.18] bg-[#0A0A0A] py-2 pl-3.5 pr-6 text-[12.5px] font-medium text-white transition-colors hover:border-[#3DDC84]/60 hover:bg-[#111312] disabled:opacity-60 whitespace-nowrap shrink-0 lg:inline-flex"
            >
              {downloadingApk ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-white/75" />
              ) : (
                <Download className="h-3.5 w-3.5 text-white/80" />
              )}
              <span>{downloadingApk ? 'Preparing…' : 'Download Now'}</span>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="pointer-events-none absolute right-1.5 top-1 h-3 w-3"
                style={{ fill: `#${siAndroid.hex}` }}
              >
                <path d={siAndroid.path} />
              </svg>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] px-3.5 py-2 text-[12.5px] font-medium text-white/90 transition-colors hover:border-white/[0.36] hover:text-white whitespace-nowrap shrink-0"
          >
            <span>Explore Catalog</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('documentation')}
            className="btn-intec inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12.5px] font-medium text-white whitespace-nowrap shrink-0"
          >
            <span>Documentation</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Top KPI Cards — strictly real counts (zero when empty) */}
      <section
        aria-label="Library metrics"
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        {[
          { label: 'Resources', value: resources.length, icon: Boxes },
          { label: 'Favorites', value: favorites.length, icon: Heart },
          { label: 'Projects', value: projects.length, icon: FolderKanban },
          { label: 'Systems', value: designSystemsCount, icon: Palette },
        ].map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="flex items-center justify-between gap-2 rounded-[14px] border border-white/[0.18] bg-[#000000] p-4"
          >
            <div className="min-w-0">
              <div className="truncate text-[12px] text-white/60 whitespace-nowrap">{label}</div>
              <div className="mt-1.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-white tabular-nums">
                {value}
              </div>
            </div>
            <Icon className="h-5 w-5 shrink-0 text-white/65" strokeWidth={1.6} />
          </div>
        ))}
      </section>

      {/* Library Activity / Real Category Breakdown + Collections */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-[1.55fr_1fr]">
        <div className="flex flex-col rounded-[16px] border border-white/[0.18] bg-[#000000] p-5">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-white">Library Inventory</h2>
              <p className="mt-0.5 text-[12px] text-white/60">
                Published resources grouped by category
              </p>
            </div>
          </div>

          {resources.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.18] bg-[#000000] px-5 py-12 text-center">
              <Activity className="h-6 w-6 text-white/45" strokeWidth={1.5} />
              <h3 className="mt-3 text-[14px] font-medium text-white/90">No activity yet</h3>
              <p className="mt-1 max-w-xs text-[12.5px] leading-relaxed text-white/60">
                Real counts and category breakdowns appear automatically once resources are published.
              </p>
            </div>
          ) : (
            <div className="flex flex-1 flex-col justify-center space-y-3.5 py-2">
              {categoryCounts.map(({ cat, label, count }) => (
                <div key={cat} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <button
                      type="button"
                      onClick={() => onNavigate(cat)}
                      className="text-white/90 hover:text-white"
                    >
                      {label}
                    </button>
                    <span className="font-mono text-white/75 tabular-nums">{count}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.09]">
                    <div
                      className="bg-intec-progress h-full rounded-full transition-all"
                      style={{ width: `${(count / maxCatCount) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Collections Panel */}
        <div className="flex flex-col rounded-[16px] border border-white/[0.18] bg-[#000000] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-white">Your Collections</h2>
            <button
              type="button"
              onClick={() => onNavigate('collections')}
              className="text-[12px] text-white/60 hover:text-white"
            >
              Manage
            </button>
          </div>
          {collections.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.18] bg-[#000000] px-5 py-10 text-center">
              <FolderOpen className="h-6 w-6 text-white/45" strokeWidth={1.5} />
              <div className="mt-2.5 text-[13.5px] font-medium text-white/90">
                No collections yet
              </div>
              <p className="mt-1 text-[12px] text-white/60">
                Collections appear here once created.
              </p>
            </div>
          ) : (
            <div className="flex-1 space-y-2.5">
              {collections.slice(0, 3).map((col) => (
                <div
                  key={col.id}
                  className="flex flex-col gap-2.5 rounded-xl border border-white/[0.18] bg-white/[0.03] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                          style={{ backgroundColor: col.accentColor }}
                        />
                        <span className="truncate text-[13.5px] font-medium text-white">
                          {col.name}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-[12px] text-white/60">
                        {col.description}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[11.5px] text-white/60 tabular-nums">
                      {col.resourceIds.length}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onShareText(`pendiv://collections/${col.id}`, col.name)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.09] py-1.5 text-[11.5px] font-medium text-white/90 hover:bg-white/[0.12]"
                    >
                      <Share2 className="h-3 w-3" />
                      <span>Share</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('collections')}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/[0.18] bg-transparent py-1.5 text-[11.5px] font-medium text-white/75 hover:text-white"
                    >
                      <span>Open</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Shortcut Icons Row — all shortcuts remain visible and trigger modal when empty */}
      <section className="rounded-[16px] border border-white/[0.18] bg-[#000000] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-white">Shortcut</h2>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="text-[12px] text-white/60 hover:text-white"
          >
            View all
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {SHORTCUTS.map((s) => {
            const isLocked = Boolean(lockedRoutes[s.route]);
            return (
              <button
                key={s.route}
                type="button"
                onClick={() => onNavigate(s.route)}
                aria-label={isLocked ? `${s.label} (empty)` : s.label}
                className={`group flex flex-col items-center justify-start rounded-2xl border border-transparent px-1 py-3.5 text-center transition-all hover:border-white/[0.16] hover:bg-white/[0.04] ${
                  isLocked ? 'opacity-95 hover:opacity-100' : ''
                }`}
              >
                <ClayIcon
                  route={s.route}
                  size="md"
                  className="shrink-0"
                />
                <span className="mt-3 inline-flex items-start justify-center gap-1 text-[12px] leading-snug font-medium text-white/90 group-hover:text-white">
                  {isLocked && (
                    <Lock
                      aria-hidden="true"
                      className="mt-[2.5px] h-3 w-3 shrink-0 text-white/45"
                      strokeWidth={1.75}
                    />
                  )}
                  <span>{s.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Published & Recently Viewed Resources */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-white">Published Resources</h2>
            <button
              type="button"
              onClick={() => onNavigate('components')}
              className="text-[12px] text-white/60 hover:text-white"
            >
              Browse all
            </button>
          </div>
          {popular.length === 0 ? (
            <div className="rounded-[14px] border border-dashed border-white/[0.18] bg-[#000000] px-5 py-10 text-center">
              <div className="text-[13.5px] font-medium text-white/90">
                No resources published yet
              </div>
              <p className="mt-1 text-[12px] text-white/60">
                Publish your first component or asset to populate the library.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.12] overflow-hidden rounded-[14px] border border-white/[0.18] bg-[#000000]">
              {popular.map((item) => {
                const fav = favorites.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-white/[0.025]"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDetail(item)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-[13.5px] font-medium text-white">
                        {item.title}
                      </div>
                      <div className="mt-0.5 text-[12px] text-white/60">
                        {item.category} · {item.framework} · {formatCompactNumber(item.downloads)} downloads
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(item.id)}
                      aria-label={fav ? `Unfavorite ${item.title}` : `Favorite ${item.title}`}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        fav ? 'text-[#6B97FF]' : 'text-white/45 hover:text-white'
                      }`}
                    >
                      <Heart className="h-4 w-4" fill={fav ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-white">Recently Viewed</h2>
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="text-[12px] text-white/60 hover:text-white"
            >
              My Workspace
            </button>
          </div>
          {recentlyViewed.length === 0 ? (
            <div className="rounded-[14px] border border-dashed border-white/[0.18] bg-[#000000] px-5 py-10 text-center">
              <div className="text-[13.5px] font-medium text-white/90">
                No recent activity yet
              </div>
              <p className="mt-1 text-[12px] text-white/60">
                Resources you open will appear here for quick access.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.12] overflow-hidden rounded-[14px] border border-white/[0.18] bg-[#000000]">
              {recentlyViewed.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenDetail(item)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.025]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Layers className="h-4 w-4 shrink-0 text-white/70" />
                    <div className="min-w-0">
                      <div className="truncate text-[13.5px] font-medium text-white">
                        {item.title}
                      </div>
                      <div className="mt-0.5 text-[12px] text-white/60">
                        {item.subcategory} · {item.version}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-white/45" />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
