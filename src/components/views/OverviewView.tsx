import { useEffect, useState } from 'react';
import type {
  NavRoute,
  ResourceCollection,
  ResourceItem,
  WorkspaceProject,
} from '../../types/library';
import { getRoutePath, shouldHandleSpaClick } from '../../utils/routes';
import {
  type AndroidReleaseStatus,
  fetchAndroidReleaseStatus,
  getInstalledAndroidAppInfo,
  type InstalledAndroidAppInfo,
  isRunningInAndroidApp,
  triggerAndroidApkInstallOrUpdate,
} from '../../utils/androidApp';
import { HomeFeedView } from '../social/HomeFeedView';

interface OverviewViewProps {
  userName: string;
  currentUserId?: string | null;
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
  onOpenProfile?: (username: string) => void;
  isAuthenticated?: boolean;
}

export function OverviewView({
  userName,
  currentUserId = null,
  onNavigate,
  onNotify,
  onOpenAuth,
  onOpenProfile,
  isAuthenticated = false,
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

  const apkButtonLabel = downloadingApk
    ? 'Preparing APK…'
    : inNativeApp
      ? releaseStatus?.latestVersionName
        ? `Update v${releaseStatus.latestVersionName}`
        : 'Update App'
      : 'Download APK';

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
    <div className="flex min-h-full w-full flex-col justify-between bg-[#000000]">
      <div className="flex-1">
        <HomeFeedView
          isAuthenticated={isAuthenticated}
          currentUserId={currentUserId}
          currentUserName={userName}
          inNativeApp={inNativeApp}
          showApkAction={showAndroidAction}
          downloadingApk={downloadingApk}
          apkButtonLabel={apkButtonLabel}
          onApkAction={handleDownloadApk}
          onOpenAuth={onOpenAuth}
          onOpenProfile={onOpenProfile}
          onNotify={onNotify}
        />
      </div>

      {/* Clean Footer (hidden inside Android APK app) */}
      {!inNativeApp && (
        <footer className="mx-auto w-full max-w-[740px] px-4 pb-6 pt-2">
          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#242424] pt-5 text-[12px] text-[#BDBDBD] sm:flex-row">
            <span>© 2027 Tressle</span>
            <div className="flex flex-wrap items-center justify-center gap-5 font-semibold">
              <a
                href={getRoutePath('documentation')}
                onClick={(e) => {
                  if (shouldHandleSpaClick(e)) {
                    e.preventDefault();
                    onNavigate('documentation');
                  }
                }}
                className="text-[#FFFFFF] transition-opacity hover:opacity-80"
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
                className="text-[#FFFFFF] transition-opacity hover:opacity-80"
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
                className="text-[#BDBDBD] transition-opacity hover:opacity-80"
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
                className="text-[#BDBDBD] transition-opacity hover:opacity-80"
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
