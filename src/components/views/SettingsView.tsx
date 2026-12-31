import { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  Cookie,
  Database,
  Download,
  FileText,
  Loader2,
  RefreshCw,
  RotateCcw,
  Shield,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { AppSettings, NavRoute, PreviewTheme } from '../../types/library';
import { getRoutePath, shouldHandleSpaClick } from '../../utils/routes';
import {
  type AndroidReleaseStatus,
  fetchAndroidReleaseStatus,
  getInstalledAndroidAppInfo,
  type InstalledAndroidAppInfo,
  isRunningInAndroidApp,
  triggerAndroidApkInstallOrUpdate,
} from '../../utils/androidApp';
import { AccountSecurityPanel } from '../auth/AccountSecurityPanel';
import { SocialLinks } from '../SocialLinks';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (next: Partial<AppSettings>) => void;
  onExportWorkspace: () => void;
  onResetWorkspace: () => void;
  onOpenProfileEditor?: () => void;
  onNavigate?: (route: NavRoute) => void;
  onNotify?: (msg: string) => void;
}

const ABOUT_LINKS: Array<{
  route: NavRoute;
  label: string;
  description: string;
  Icon: typeof BookOpen;
}> = [
  {
    route: 'documentation',
    label: 'Documentation',
    description: 'Guides, updates, and implementation standards for Tressle.',
    Icon: BookOpen,
  },
  {
    route: 'terms',
    label: 'Terms of Service',
    description: 'Platform terms, acceptable use, and licensing rules.',
    Icon: FileText,
  },
  {
    route: 'privacy',
    label: 'Privacy Policy',
    description: 'How account data and preferences are handled.',
    Icon: ShieldCheck,
  },
  {
    route: 'cookies',
    label: 'Cookie Policy',
    description: 'Session cookies, local storage, and privacy controls.',
    Icon: Cookie,
  },
];

export function SettingsView({
  settings,
  onUpdateSettings,
  onExportWorkspace,
  onResetWorkspace,
  onNavigate,
  onNotify,
}: SettingsViewProps) {
  const inNativeApp = isRunningInAndroidApp();
  const [installedInfo, setInstalledInfo] = useState<InstalledAndroidAppInfo | null>(() =>
    getInstalledAndroidAppInfo()
  );
  const [releaseStatus, setReleaseStatus] = useState<AndroidReleaseStatus | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [downloadingUpdate, setDownloadingUpdate] = useState(false);

  const loadAppStatus = async (notifyOnDone = false) => {
    setCheckingUpdate(true);
    try {
      const next = await fetchAndroidReleaseStatus();
      setReleaseStatus(next);
      if (notifyOnDone) {
        if (!next?.available) {
          onNotify?.('No APK release found yet.');
        } else if (
          inNativeApp &&
          installedInfo &&
          next.latestVersionCode !== null &&
          next.latestVersionCode <= installedInfo.versionCode
        ) {
          onNotify?.(`Tressle v${installedInfo.versionName} is up to date.`);
        } else if (next.latestVersionName) {
          onNotify?.(`Tressle v${next.latestVersionName} is available to update.`);
        } else {
          onNotify?.('Latest APK build is ready.');
        }
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  useEffect(() => {
    const syncNative = () => {
      const info = getInstalledAndroidAppInfo();
      if (info) setInstalledInfo(info);
    };
    window.addEventListener('tressle:app-info', syncNative);
    loadAppStatus(false);
    return () => {
      window.removeEventListener('tressle:app-info', syncNative);
    };
  }, []);

  const hasNewerBuild = Boolean(
    releaseStatus?.available &&
      (!inNativeApp ||
        !installedInfo ||
        (releaseStatus.latestVersionCode !== null &&
          releaseStatus.latestVersionCode > installedInfo.versionCode))
  );

  const handleTriggerApkUpdate = async () => {
    if (downloadingUpdate) return;
    setDownloadingUpdate(true);
    try {
      const latest = releaseStatus ?? (await fetchAndroidReleaseStatus());
      if (!latest?.available || !latest.downloadUrl) {
        onNotify?.('Android APK is not published yet.');
        return;
      }
      triggerAndroidApkInstallOrUpdate(latest.downloadUrl, latest.fileName);
      onNotify?.('Opening Tressle APK — choose Update when Android prompts.');
    } finally {
      setDownloadingUpdate(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[820px] flex-col gap-6 px-5 py-6 md:px-8 md:py-7">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-white">
          Settings
        </h1>
        <p className="mt-1 text-[13.5px] text-white/60">
          Manage your account security, preview defaults, storage, and Tressle documentation.
        </p>
      </div>

      {/* Account & Security Management */}
      <AccountSecurityPanel onNotify={onNotify} />

      {/* Preview Preferences */}
      <section className="space-y-4 rounded-2xl border border-white/[0.14] bg-white/[0.03] p-6">
        <h2 className="text-[15px] font-semibold text-white">Preview Defaults</h2>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[13.5px] font-medium text-white/95">
              Default preview canvas theme
            </div>
            <div className="text-[12px] text-white/60">
              Applies when inspecting components and blocks.
            </div>
          </div>
          <div className="inline-flex rounded-lg border border-white/[0.14] bg-[#000000] p-0.5">
            {(['dark', 'light'] as PreviewTheme[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateSettings({ defaultPreviewTheme: mode })}
                className={`rounded-md px-3.5 py-1 text-[12px] font-medium capitalize ${
                  settings.defaultPreviewTheme === mode
                    ? 'bg-white/[0.1] text-white'
                    : 'text-white/60'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Android App & In-Place Updates */}
      <section className="space-y-3.5 rounded-2xl border border-white/[0.14] bg-white/[0.03] p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#6B97FF]" />
            <div>
              <h2 className="text-[15px] font-semibold text-white">Android App &amp; Updates</h2>
              <p className="mt-0.5 text-[12px] text-white/60">
                {inNativeApp && installedInfo
                  ? `Installed version: v${installedInfo.versionName} (build ${installedInfo.versionCode})`
                  : inNativeApp
                    ? 'Running Tressle Android app'
                    : 'Install Tressle on Android or update an existing installation without losing your data.'}
                {releaseStatus?.latestVersionName
                  ? ` · Latest release: v${releaseStatus.latestVersionName}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => loadAppStatus(true)}
              disabled={checkingUpdate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.16] bg-white/[0.04] px-3.5 py-2 text-[12.5px] font-medium text-white/90 hover:bg-white/[0.1] disabled:opacity-60"
            >
              {checkingUpdate ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>Check for updates</span>
            </button>

            {releaseStatus?.available && (
              <button
                type="button"
                onClick={handleTriggerApkUpdate}
                disabled={downloadingUpdate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F5EFF] px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-[#3271FF] disabled:opacity-60"
              >
                {downloadingUpdate ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>
                  {downloadingUpdate
                    ? 'Opening…'
                    : inNativeApp
                      ? hasNewerBuild
                        ? 'Update'
                        : 'Re-download APK'
                      : 'Install / Update APK'}
                </span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* About: Documentation & Legal Policies */}
      <section className="space-y-3 rounded-2xl border border-white/[0.14] bg-white/[0.03] p-6">
        <div>
          <h2 className="text-[15px] font-semibold text-white">About</h2>
          <p className="mt-0.5 text-[12px] text-white/60">
            Documentation and legal policies for Tressle.
          </p>
        </div>

        <div className="divide-y divide-white/[0.08] overflow-hidden rounded-xl border border-white/[0.12] bg-[#000000]/60">
          {ABOUT_LINKS.map(({ route, label, description, Icon }) => (
            <a
              key={route}
              href={getRoutePath(route)}
              onClick={(e) => {
                if (onNavigate && shouldHandleSpaClick(e)) {
                  e.preventDefault();
                  onNavigate(route);
                }
              }}
              className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-white/[0.04]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <Icon className="h-4 w-4 shrink-0 text-[#6B97FF]" />
                <div className="min-w-0">
                  <div className="text-[13.5px] font-medium text-white">{label}</div>
                  <div className="truncate text-[12px] text-white/55">{description}</div>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-white/40" />
            </a>
          ))}
        </div>
      </section>

      {/* Integration Status Transparency */}
      <section className="space-y-3 rounded-2xl border border-white/[0.14] bg-white/[0.03] p-6">
        <h2 className="text-[15px] font-semibold text-white">Storage &amp; Integrations</h2>
        <div className="space-y-2.5 text-[13px]">
          <div className="flex items-start gap-3 rounded-xl border border-white/[0.12] bg-white/[0.02] p-3.5">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#6B97FF]" />
            <div>
              <div className="font-medium text-white">Local Browser Storage (Active)</div>
              <div className="mt-0.5 text-[12px] text-white/60">
                Favorites, collections, projects, design systems, experiments, and submitted resources persist automatically in this browser.
              </div>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-white/[0.12] bg-white/[0.02] p-3.5">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#70A0FF]" />
            <div>
              <div className="font-medium text-white/95">
                Tressle Authentication &amp; Firebase Firestore (Active)
              </div>
              <div className="mt-0.5 text-[12px] text-white/60">
                Google OAuth, GitHub OAuth, and WebAuthn passkeys are active with Firebase Firestore sync.
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-2">
          <button
            type="button"
            onClick={onExportWorkspace}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.16] bg-white/[0.04] px-4 py-2 text-[12.5px] font-medium text-white/95 hover:bg-white/[0.1]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export workspace JSON</span>
          </button>
          <button
            type="button"
            onClick={onResetWorkspace}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#3F2022] bg-[#1B1012] px-4 py-2 text-[12.5px] font-medium text-red-200 hover:bg-[#261417]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Clear workspace data</span>
          </button>
        </div>
      </section>

      {/* Creator & Organization Attribution */}
      <section className="space-y-3 rounded-2xl border border-white/[0.14] bg-white/[0.03] p-6">
        <div>
          <h2 className="text-[15px] font-semibold text-white">Created by</h2>
          <p className="mt-0.5 text-[12px] text-white/60">
            Meet the creator and organization behind Tressle.
          </p>
        </div>
        <SocialLinks variant="cards" />
      </section>
    </div>
  );
}
