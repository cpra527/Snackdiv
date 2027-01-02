import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Loader2,
  RefreshCw,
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
import {
  type AndroidReleaseStatus,
  fetchAndroidReleaseStatus,
  getInstalledAndroidAppInfo,
  type InstalledAndroidAppInfo,
  isRunningInAndroidApp,
  triggerAndroidApkInstallOrUpdate,
} from '../../utils/androidApp';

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

export function OverviewView({
  onNavigate,
  onNotify,
}: OverviewViewProps) {
  const [downloadingApk, setDownloadingApk] = useState(false);
  const inNativeApp = isRunningInAndroidApp();
  const [installedInfo, setInstalledInfo] = useState<InstalledAndroidAppInfo | null>(() =>
    getInstalledAndroidAppInfo()
  );
  const [releaseStatus, setReleaseStatus] = useState<AndroidReleaseStatus | null>(null);

  useEffect(() => {
    if (!inNativeApp) return;
    let active = true;
    const syncInfo = () => {
      const next = getInstalledAndroidAppInfo();
      if (active && next) setInstalledInfo(next);
    };
    window.addEventListener('tressle:app-info', syncInfo);
    const t = window.setTimeout(syncInfo, 600);
    fetchAndroidReleaseStatus().then((status) => {
      if (active && status) setReleaseStatus(status);
    });
    return () => {
      active = false;
      window.removeEventListener('tressle:app-info', syncInfo);
      window.clearTimeout(t);
    };
  }, [inNativeApp]);

  const hasNativeUpdateAvailable = Boolean(
    inNativeApp &&
      releaseStatus?.available &&
      (!installedInfo ||
        (releaseStatus.latestVersionCode !== null &&
          releaseStatus.latestVersionCode > installedInfo.versionCode))
  );

  const showAndroidAction = !inNativeApp || hasNativeUpdateAvailable;

  const handleDownloadApk = async () => {
    if (downloadingApk) return;
    setDownloadingApk(true);
    try {
      const data = await fetchAndroidReleaseStatus();

      if (!data?.available || !data.downloadUrl) {
        onNotify?.(
          'Android APK is not published yet. Run the GitHub Actions APK build and set ANDROID_APK_URL in Vercel.'
        );
        return;
      }

      const mode = triggerAndroidApkInstallOrUpdate(data.downloadUrl, data.fileName);
      onNotify?.(
        mode === 'native'
          ? 'Preparing update — choose Update when Android prompts.'
          : inNativeApp
            ? 'Opening APK update — tap Update when Android prompts.'
            : 'Starting Tressle Android APK download…'
      );
    } catch {
      onNotify?.('Unable to reach download server right now.');
    } finally {
      setDownloadingApk(false);
    }
  };

  return (
    <div className="relative flex min-h-full w-full flex-col justify-between bg-transparent px-5 pb-4 pt-4 sm:px-8 md:px-12 md:pb-8 md:pt-8">
      {/* Center Hero: Tressle Icon + Wordmark Beside It + Action Buttons (Website & Mobile Web only) */}
      {!inNativeApp && (
        <section className="relative z-10 mx-auto my-auto flex w-full max-w-[820px] flex-col items-center justify-center py-12 text-center sm:py-20 md:py-24">
          <motion.div
            initial={{ opacity: 0, filter: 'blur(16px)', y: 12, scale: 0.96 }}
            animate={{ opacity: 1, filter: 'blur(0px)', y: 0, scale: 1 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center justify-center gap-3.5 sm:gap-5"
          >
            {/* Logo without background */}
            <SnackdivLogo className="h-11 w-11 shrink-0 text-white sm:h-14 sm:w-14" />

            {/* Custom Display Wordmark: TRESSLE beside the icon */}
            <h1 className="flex items-center">
              <span className="sr-only">Tressle</span>
              <TressleWordmark className="h-9 w-auto sm:h-12 md:h-14" />
            </h1>
          </motion.div>

          {/* Central Non-Claymorphic Action Buttons */}
          <motion.div
            initial={{ opacity: 0, filter: 'blur(10px)', y: 8 }}
            animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
            transition={{ duration: 0.5, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3"
          >
            {showAndroidAction && (
              <button
                type="button"
                onClick={handleDownloadApk}
                disabled={downloadingApk}
                aria-label={inNativeApp ? 'Update Tressle Android APK' : 'Download Tressle Android APK'}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-[13.5px] font-semibold text-black transition-colors duration-150 hover:bg-slate-100 active:scale-[0.98] disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {downloadingApk ? (
                  <Loader2 className="h-4 w-4 animate-spin text-black" />
                ) : inNativeApp ? (
                  <RefreshCw className="h-4 w-4 text-black" />
                ) : (
                  <img
                    src="/assets/tressle-app-icon-192.png?v=2"
                    alt=""
                    className="h-5 w-5 shrink-0 rounded-[5px] object-cover"
                  />
                )}
                <span>
                  {downloadingApk
                    ? 'Preparing APK…'
                    : inNativeApp
                      ? releaseStatus?.latestVersionName
                        ? `Update to v${releaseStatus.latestVersionName}`
                        : 'Update App'
                      : 'Download Now'}
                </span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ fill: `#${siAndroid.hex}` }}
                >
                  <path d={siAndroid.path} />
                </svg>
              </button>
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
          </motion.div>
        </section>
      )}

      {/* Clean Footer (hidden inside Android APK app) */}
      {!inNativeApp && (
        <footer className="relative z-10 mx-auto w-full max-w-[1160px] pt-8">
          <div className="flex flex-col items-center justify-between gap-4 border-t border-white/[0.1] pt-6 sm:flex-row text-[12.5px] text-white/55">
            <div className="flex items-center gap-2 text-white/50">
              <span>© 2027 Tressle</span>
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
      )}
    </div>
  );
}
