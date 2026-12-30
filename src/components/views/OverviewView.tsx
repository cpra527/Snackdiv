import { useState } from 'react';
import {
  ArrowRight,
  Download,
  Loader2,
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

const STAR_SPECKS = [
  { top: '10%', left: '12%', size: 2, delay: '0s' },
  { top: '18%', left: '26%', size: 1.5, delay: '2.5s' },
  { top: '14%', left: '42%', size: 2, delay: '5s' },
  { top: '8%', left: '60%', size: 1.5, delay: '1.2s' },
  { top: '20%', left: '76%', size: 2, delay: '3.8s' },
  { top: '13%', left: '89%', size: 1.5, delay: '6.2s' },
  { top: '34%', left: '9%', size: 1.5, delay: '4.1s' },
  { top: '30%', left: '85%', size: 2, delay: '7.4s' },
  { top: '42%', left: '21%', size: 1.5, delay: '2.1s' },
  { top: '46%', left: '74%', size: 1.5, delay: '8.2s' },
  { top: '26%', left: '52%', size: 1.5, delay: '3.1s' },
  { top: '38%', left: '36%', size: 2, delay: '5.7s' },
];

export function OverviewView({
  onNavigate,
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

  return (
    <div className="pendiv-home-sky flex min-h-full w-full flex-col justify-between px-5 pb-8 pt-6 sm:px-8 md:px-12 md:pb-8 md:pt-8">
      {/* Subtle vertical hairline grid */}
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

      {/* Top Header spacer or subtle logo anchor */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1160px] items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          className="inline-flex items-center gap-2.5 text-white transition-opacity hover:opacity-85 whitespace-nowrap"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-white/[0.08] ring-1 ring-white/15">
            <SnackdivLogo className="h-4 w-4" />
          </div>
          <span className="text-[14px] font-semibold tracking-[-0.01em]">Pendiv</span>
        </button>
      </div>

      {/* Center Hero: Pendiv Name + Clean Non-Claymorphic Download & Docs Buttons */}
      <section className="relative z-10 mx-auto my-auto flex w-full max-w-[820px] flex-col items-center justify-center py-16 text-center sm:py-20 md:py-24">
        {/* Glowing Brand Tile */}
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-[18px] bg-gradient-to-b from-[#2563EB] to-[#0A2272] shadow-[0_16px_40px_-8px_rgba(37,99,235,0.7)] ring-1 ring-white/25 sm:h-20 sm:w-20 sm:rounded-[22px]">
          <SnackdivLogo className="h-9 w-9 text-white sm:h-11 sm:w-11" />
        </div>

        {/* Display Title: Pendiv */}
        <h1 className="text-[52px] font-bold leading-none tracking-[-0.035em] text-white sm:text-[68px] md:text-[84px]">
          Pendiv
        </h1>

        {/* Clean, purposeful subtitle */}
        <p className="mt-4 max-w-[500px] text-[15px] leading-relaxed text-white/60 sm:text-[16.5px]">
          INTEC internal design and component workspace for web and Android.
        </p>

        {/* Central Non-Claymorphic Action Buttons */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {showAndroidDownload && (
            <>
              <button
                type="button"
                onClick={handleDownloadApk}
                disabled={downloadingApk}
                aria-label="Download Pendiv Android APK"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-[13.5px] font-semibold text-black transition-all duration-150 hover:bg-slate-100 hover:shadow-[0_4px_24px_rgba(255,255,255,0.3)] active:scale-[0.98] disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {downloadingApk ? (
                  <Loader2 className="h-4 w-4 animate-spin text-black" />
                ) : (
                  <Download className="h-4 w-4 text-black" />
                )}
                <span>{downloadingApk ? 'Preparing APK…' : 'Download Now'}</span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ fill: `#${siAndroid.hex}` }}
                >
                  <path d={siAndroid.path} />
                </svg>
              </button>


            </>
          )}

          <button
            type="button"
            onClick={() => onNavigate('documentation')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1F5EFF] px-5 py-3 text-[13.5px] font-semibold text-white transition-all duration-150 hover:bg-[#3271FF] hover:shadow-[0_4px_24px_rgba(31,94,255,0.5)] active:scale-[0.98] whitespace-nowrap cursor-pointer"
          >
            <span>Documentation</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* Redesigned Clean Footer */}
      <footer className="relative z-10 mx-auto w-full max-w-[1160px] pt-8">
        <div className="flex flex-col items-center justify-between gap-4 border-t border-white/[0.1] pt-6 sm:flex-row text-[12.5px] text-white/55">
          <div className="flex items-center gap-2 text-white/50">
            <span>© 2026 Pendiv</span>
            <span aria-hidden="true">·</span>
            <span>INTEC internal design system</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 font-medium text-white/68">
            <button
              type="button"
              onClick={() => onNavigate('documentation')}
              className="transition-colors hover:text-white"
            >
              Documentation
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="transition-colors hover:text-white"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => onNavigate('terms')}
              className="transition-colors hover:text-white"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="transition-colors hover:text-white"
            >
              Privacy
            </button>
          </div>

          <div className="flex items-center gap-3 text-white/50">
            <a
              href="https://github.com/cpra527/Snackdiv"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="View source repository on GitHub"
              className="flex items-center gap-1.5 transition-colors hover:text-white"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current">
                <path d={siGithub.path} />
              </svg>
              <span>GitHub</span>
            </a>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[11px] text-white/40">v1.2.0</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
