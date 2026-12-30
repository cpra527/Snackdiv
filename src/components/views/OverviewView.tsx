import { useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  ArrowRight,
  Boxes,
  Download,
  LayoutGrid,
  Layers,
  Loader2,
  Palette,
  Shapes,
  Sparkles,
} from 'lucide-react';
import { siAndroid, siGithub } from 'simple-icons';
import type {
  NavRoute,
  ResourceCollection,
  ResourceItem,
  WorkspaceProject,
} from '../../types/library';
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
  onOpenSearch?: () => void;
  onOpenAuth?: () => void;
  isAuthenticated?: boolean;
}

const HORIZON_LINKS: { label: string; route: NavRoute; icon: typeof Boxes }[] = [
  { label: 'Components', route: 'components', icon: Boxes },
  { label: 'Patterns', route: 'patterns', icon: Layers },
  { label: 'Blocks', route: 'blocks', icon: LayoutGrid },
  { label: 'Templates', route: 'templates', icon: Sparkles },
  { label: 'Icons', route: 'icons', icon: Shapes },
  { label: 'Systems', route: 'design-systems', icon: Palette },
];

const STAR_SPECKS = [
  { top: '12%', left: '14%', size: 2, delay: '0s' },
  { top: '20%', left: '28%', size: 1.5, delay: '2.5s' },
  { top: '15%', left: '44%', size: 2, delay: '5s' },
  { top: '9%', left: '62%', size: 1.5, delay: '1.2s' },
  { top: '22%', left: '78%', size: 2, delay: '3.8s' },
  { top: '14%', left: '88%', size: 1.5, delay: '6.2s' },
  { top: '36%', left: '10%', size: 1.5, delay: '4.1s' },
  { top: '32%', left: '84%', size: 2, delay: '7.4s' },
  { top: '44%', left: '22%', size: 1.5, delay: '2.1s' },
  { top: '48%', left: '73%', size: 1.5, delay: '8.2s' },
  { top: '28%', left: '54%', size: 1.5, delay: '3.1s' },
  { top: '40%', left: '38%', size: 2, delay: '5.7s' },
];

export function OverviewView({
  userName,
  onNavigate,
  onNotify,
  onOpenSearch,
  onOpenAuth,
  isAuthenticated = false,
}: OverviewViewProps) {
  const [downloadingApk, setDownloadingApk] = useState(false);
  const [query, setQuery] = useState('');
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

  const trimmedQuery = query.trim();

  const handleComposerSubmit = (e?: FormEvent) => {
    e?.preventDefault();
    if (trimmedQuery || isAuthenticated) {
      onOpenSearch?.();
      return;
    }
    onOpenAuth?.();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleComposerSubmit();
    }
  };

  const firstName = userName.trim().split(' ')[0];
  const heroTitle =
    isAuthenticated && firstName
      ? `Welcome Back, ${firstName}`
      : 'Build Interfaces People Love';

  const ctaLabel = trimmedQuery || isAuthenticated ? 'Search' : 'Login';

  return (
    <div className="pendiv-home-sky flex min-h-full w-full flex-col justify-between px-5 pb-8 pt-6 md:px-10 md:pb-10 md:pt-7">
      {/* Subtle vertical hairline grid matching reference */}
      <div aria-hidden="true" className="pendiv-home-grid" />

      {/* Quiet drifting starlight specks */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {STAR_SPECKS.map((s, idx) => (
          <span
            key={idx}
            className="pendiv-star-speck absolute rounded-full bg-white"
            style={{
              top: s.top,
              left: s.left,
              width: `${s.size}px`,
              height: `${s.size}px`,
              animationDelay: s.delay,
            }}
          />
        ))}
      </div>

      {/* Top Home Action Row (Brand + Downloads + Docs) */}
      <header className="relative z-10 mx-auto flex w-full max-w-[1160px] flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          className="inline-flex items-center gap-2.5 text-white transition-opacity hover:opacity-85 whitespace-nowrap shrink-0"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-white/[0.1] shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)] ring-1 ring-white/20">
            <SnackdivLogo className="h-4.5 w-4.5" />
          </div>
          <span className="text-[15px] font-semibold tracking-[-0.02em]">Pendiv</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {showAndroidDownload && (
            <>
              <button
                type="button"
                onClick={handleDownloadApk}
                disabled={downloadingApk}
                aria-label="Download Pendiv Android APK"
                className="pendiv-clay-chip-dark relative inline-flex h-9 items-center gap-1.5 rounded-full pl-3.5 pr-6 text-[12px] font-medium text-white disabled:opacity-60 whitespace-nowrap shrink-0"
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
                  className="pointer-events-none absolute right-2 top-1.5 h-2.5 w-2.5"
                  style={{ fill: `#${siAndroid.hex}` }}
                >
                  <path d={siAndroid.path} />
                </svg>
              </button>
              <a
                href="https://github.com/cpra527/Snackdiv/releases/download/android-latest/Pendiv.apk"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Download Pendiv Android APK from GitHub"
                className="pendiv-clay-chip-dark inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-medium text-white whitespace-nowrap shrink-0"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-3.5 w-3.5 shrink-0 fill-white"
                >
                  <path d={siGithub.path} />
                </svg>
                <span>Download with GitHub</span>
              </a>
            </>
          )}
          <button
            type="button"
            onClick={() => onNavigate('documentation')}
            className="pendiv-clay-chip-dark inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-medium text-white/90 hover:text-white whitespace-nowrap shrink-0"
          >
            <span>Documentation</span>
          </button>
        </div>
      </header>

      {/* Center Reference 1 Hero + Pure-White Claymorphic Composer Card */}
      <section className="relative z-10 mx-auto flex w-full max-w-[760px] flex-1 flex-col items-center justify-center py-12 text-center md:py-16">
        <button
          type="button"
          onClick={() => onNavigate('documentation')}
          className="group mb-5 inline-flex items-center gap-2 text-[12.5px] font-medium text-white/75 transition-colors hover:text-white"
        >
          <span className="font-semibold text-[#60A5FA]">Workspace</span>
          <span aria-hidden="true" className="text-white/35">·</span>
          <span>Pendiv on Web &amp; Android</span>
          <ArrowRight className="h-3.5 w-3.5 text-white/55 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-white" />
        </button>

        <h1 className="max-w-[680px] text-[36px] font-semibold leading-[1.08] tracking-[-0.03em] text-white [text-wrap:balance] sm:text-[46px] md:text-[54px]">
          {heroTitle}
        </h1>

        <p className="mt-4 max-w-[500px] text-[14.5px] leading-relaxed text-white/62 md:text-[15.5px]">
          Design, organize, and ship clean interfaces from a single Pendiv workspace built for web and Android.
        </p>

        {/* Central White Claymorphic Card */}
        <form
          onSubmit={handleComposerSubmit}
          className="pendiv-clay-composer mt-9 flex w-full max-w-[580px] flex-col justify-between rounded-[22px] p-4 text-left sm:p-5"
        >
          <label htmlFor="pendiv-home-search" className="sr-only">
            Search Pendiv workspace
          </label>
          <textarea
            id="pendiv-home-search"
            rows={3}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search components, documentation, or jump anywhere in Pendiv…"
            className="w-full resize-none bg-transparent text-[14.5px] leading-relaxed text-[#0b1020] placeholder-[#64748b] focus:outline-none sm:text-[15px]"
          />

          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-[12px] font-medium text-[#475569]">
              <button
                type="button"
                onClick={() => onNavigate('documentation')}
                className="transition-colors hover:text-[#0f172a]"
              >
                Docs
              </button>
              <span aria-hidden="true" className="text-[#cbd5e1]">·</span>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="transition-colors hover:text-[#0f172a]"
              >
                Settings
              </button>
            </div>

            <button
              type="submit"
              className="pendiv-clay-btn-dark inline-flex h-10 min-w-[92px] items-center justify-center rounded-full px-5 text-[13px] font-semibold whitespace-nowrap shrink-0"
            >
              {ctaLabel}
            </button>
          </div>
        </form>
      </section>

      {/* Bottom Luminous Horizon Shortcut Row */}
      <footer className="relative z-10 mx-auto w-full max-w-[960px] pt-4">
        <nav
          aria-label="Workspace sections"
          className="flex flex-wrap items-center justify-center gap-x-7 gap-y-3 sm:gap-x-10"
        >
          {HORIZON_LINKS.map(({ label, route, icon: Icon }) => (
            <button
              key={route}
              type="button"
              onClick={() => onNavigate(route)}
              className="group inline-flex items-center gap-1.5 text-[13px] font-semibold tracking-[-0.01em] text-[#0b1736]/80 transition-all duration-150 hover:-translate-y-0.5 hover:text-[#06102b] whitespace-nowrap shrink-0"
            >
              <Icon className="h-3.5 w-3.5 opacity-75 transition-opacity group-hover:opacity-100" strokeWidth={2} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </footer>
    </div>
  );
}
