import { useState } from 'react';
import {
  ArrowRight,
  Download,
  Loader2,
} from 'lucide-react';
import { siAndroid } from 'simple-icons';
import type {
  NavRoute,
  ResourceCollection,
  ResourceItem,
  WorkspaceProject,
} from '../../types/library';
import { SnackdivLogo } from '../SnackdivLogo';
import { TressleWordmark } from '../TressleWordmark';
import { getRoutePath, shouldHandleSpaClick } from '../../utils/routes';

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
      onNotify?.('Starting Tressle Android APK download…');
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

      {/* Center Hero: Tressle Name + Clean Flat Download & Docs Buttons */}
      <section className="relative z-10 mx-auto my-auto flex w-full max-w-[820px] flex-col items-center justify-center py-16 text-center sm:py-20 md:py-24">
        {/* Logo without background */}
        <SnackdivLogo className="mb-5 h-12 w-12 text-white sm:h-14 sm:w-14" />

        {/* Custom Display Wordmark: Tressle */}
        <h1 className="flex items-center justify-center">
          <span className="sr-only">Tressle</span>
          <TressleWordmark className="h-12 w-auto sm:h-16 md:h-[76px]" />
        </h1>

        {/* Central Non-Claymorphic Action Buttons */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {showAndroidDownload && (
            <>
              <button
                type="button"
                onClick={handleDownloadApk}
                disabled={downloadingApk}
                aria-label="Download Tressle Android APK"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-[13.5px] font-semibold text-black transition-colors duration-150 hover:bg-slate-100 active:scale-[0.98] disabled:opacity-60 whitespace-nowrap cursor-pointer"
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

          <a
            href={getRoutePath('documentation')}
            onClick={(e) => {
              if (shouldHandleSpaClick(e)) {
                e.preventDefault();
                onNavigate('documentation');
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1F5EFF] px-5 py-3 text-[13.5px] font-semibold text-white transition-colors duration-150 hover:bg-[#3271FF] active:scale-[0.98] whitespace-nowrap cursor-pointer"
          >
            <span>Documentation</span>
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </section>

      {/* Redesigned Clean Footer */}
      <footer className="relative z-10 mx-auto w-full max-w-[1160px] pt-8">
        <div className="flex flex-col items-center justify-between gap-4 border-t border-white/[0.1] pt-6 sm:flex-row text-[12.5px] text-white/55">
          <div className="flex items-center gap-2 text-white/50">
            <span>© 2026 Tressle</span>
            <span aria-hidden="true">·</span>
            <span>INTEC internal design system</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 font-medium text-white/68">
            <a
              href={getRoutePath('documentation')}
              onClick={(e) => {
                if (shouldHandleSpaClick(e)) {
                  e.preventDefault();
                  onNavigate('documentation');
                }
              }}
              className="transition-colors hover:text-white"
            >
              Documentation
            </a>
            <a
              href={getRoutePath('settings')}
              onClick={(e) => {
                if (shouldHandleSpaClick(e)) {
                  e.preventDefault();
                  onNavigate('settings');
                }
              }}
              className="transition-colors hover:text-white"
            >
              Settings
            </a>
            <a
              href={getRoutePath('terms')}
              onClick={(e) => {
                if (shouldHandleSpaClick(e)) {
                  e.preventDefault();
                  onNavigate('terms');
                }
              }}
              className="transition-colors hover:text-white"
            >
              Terms
            </a>
            <a
              href={getRoutePath('privacy')}
              onClick={(e) => {
                if (shouldHandleSpaClick(e)) {
                  e.preventDefault();
                  onNavigate('privacy');
                }
              }}
              className="transition-colors hover:text-white"
            >
              Privacy
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
