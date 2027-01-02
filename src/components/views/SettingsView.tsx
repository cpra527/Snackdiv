import { useEffect, useMemo, useState, type ComponentType } from 'react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  ChevronRight,
  Cookie,
  Database,
  Download,
  FileText,
  Info,
  Link2,
  Loader2,
  LogOut,
  Palette,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import type { AppSettings, NavRoute, PreviewTheme } from '../../types/library';
import { useAuth } from '../../contexts/AuthContext';
import { useMessaging } from '../../contexts/MessagingContext';
import { useProfiles } from '../../contexts/ProfileContext';
import {
  canRequestNativePermissions,
  hasNativePermission,
  type NativePermissionKind,
  requestNativePermissions,
} from '../../lib/nativePermissions';
import {
  disableWebPushNotifications,
  enableWebPushNotifications,
  getWebPushClientState,
  type WebPushClientState,
} from '../../lib/webPush';
import { getRoutePath, shouldHandleSpaClick } from '../../utils/routes';
import {
  type AndroidReleaseStatus,
  type ApkUpdateProgressDetail,
  fetchAndroidReleaseStatus,
  getInstalledAndroidAppInfo,
  type InstalledAndroidAppInfo,
  isRunningInAndroidApp,
  notifyAppUpdateRequired,
  openWebsiteUrl,
  subscribeApkUpdateProgress,
  triggerAndroidApkInstallOrUpdate,
  UP_TO_DATE_MESSAGE,
  UPDATE_AVAILABLE_MESSAGE,
} from '../../utils/androidApp';
import { AccountSecurityPanel } from '../auth/AccountSecurityPanel';
import { PrivacySecuritySettingsSection } from '../settings/PrivacySecuritySettingsSection';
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

type SettingsPanelId =
  | 'account'
  | 'social'
  | 'privacy'
  | 'profile-appearance'
  | 'connected-apps'
  | 'appearance'
  | 'notifications'
  | 'android-app'
  | 'storage'
  | 'created-by';

interface SettingsRowDef {
  id: string;
  label: string;
  keywords: string;
  Icon: ComponentType<{ className?: string }>;
  panel?: SettingsPanelId;
  route?: NavRoute;
  hint?: string;
}

interface SettingsGroupDef {
  title: string;
  items: SettingsRowDef[];
}

export function SettingsView({
  settings,
  onUpdateSettings,
  onExportWorkspace,
  onResetWorkspace,
  onOpenProfileEditor,
  onNavigate,
  onNotify,
}: SettingsViewProps) {
  const auth = useAuth();
  const messaging = useMessaging();
  const profiles = useProfiles();
  const inNativeApp = isRunningInAndroidApp();

  // On mobile (< lg), start at the Discord-style hub (null). On desktop, show 'account' beside the rail.
  const [activePanel, setActivePanel] = useState<SettingsPanelId | null>(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      return 'account';
    }
    return null;
  });
  const [searchQuery, setSearchQuery] = useState('');

  // Android release state
  const [installedInfo, setInstalledInfo] = useState<InstalledAndroidAppInfo | null>(() =>
    getInstalledAndroidAppInfo()
  );
  const [releaseStatus, setReleaseStatus] = useState<AndroidReleaseStatus | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [downloadingUpdate, setDownloadingUpdate] = useState(false);
  const [updateProgress, setUpdateProgress] = useState<ApkUpdateProgressDetail | null>(null);

  // Web push state
  const [pushState, setPushState] = useState<WebPushClientState | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [quietEnabled, setQuietEnabled] = useState(
    messaging.preferences?.quietHoursEnabled ?? false
  );
  const [quietStart, setQuietStart] = useState(
    messaging.preferences?.quietHoursStart || '22:00'
  );
  const [quietEnd, setQuietEnd] = useState(
    messaging.preferences?.quietHoursEnd || '07:00'
  );
  const [savingNotifPrefs, setSavingNotifPrefs] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const nativePermSupported = canRequestNativePermissions();
  const [nativePerms, setNativePerms] = useState<{
    notifications: boolean | null;
    camera: boolean | null;
    audio: boolean | null;
    media: boolean | null;
  }>(() => ({
    notifications: hasNativePermission('notifications'),
    camera: hasNativePermission('camera'),
    audio: hasNativePermission('audio'),
    media: hasNativePermission('media'),
  }));
  const [requestingPerm, setRequestingPerm] = useState<NativePermissionKind | null>(null);

  useEffect(() => {
    if (!messaging.preferences) return;
    setQuietEnabled(messaging.preferences.quietHoursEnabled ?? false);
    setQuietStart(messaging.preferences.quietHoursStart || '22:00');
    setQuietEnd(messaging.preferences.quietHoursEnd || '07:00');
  }, [messaging.preferences]);

  const loadAppStatus = async (notifyOnDone = false) => {
    setCheckingUpdate(true);
    try {
      const currentInstalled = getInstalledAndroidAppInfo() ?? installedInfo;
      if (currentInstalled && currentInstalled !== installedInfo) {
        setInstalledInfo(currentInstalled);
      }
      const next = await fetchAndroidReleaseStatus(notifyOnDone);
      setReleaseStatus(next);
      if (notifyOnDone) {
        if (!next?.available) {
          onNotify?.('Unable to check for updates right now.');
          return;
        }
        if (inNativeApp) {
          if (
            currentInstalled &&
            next.latestVersionCode !== null &&
            currentInstalled.versionCode >= next.latestVersionCode
          ) {
            onNotify?.(UP_TO_DATE_MESSAGE);
          } else {
            onNotify?.(UPDATE_AVAILABLE_MESSAGE);
          }
        } else {
          onNotify?.(UPDATE_AVAILABLE_MESSAGE);
        }
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const refreshNativePerms = () => {
    setNativePerms({
      notifications: hasNativePermission('notifications'),
      camera: hasNativePermission('camera'),
      audio: hasNativePermission('audio'),
      media: hasNativePermission('media'),
    });
  };

  useEffect(() => {
    const syncNative = () => {
      const info = getInstalledAndroidAppInfo();
      if (info) setInstalledInfo(info);
      refreshNativePerms();
    };
    const onPermResult = () => {
      refreshNativePerms();
    };
    window.addEventListener('tressle:app-info', syncNative);
    window.addEventListener('tressle:permission-result', onPermResult);
    const unsubscribeApk = subscribeApkUpdateProgress((detail) => {
      setUpdateProgress(detail);
      if (detail.status === 'downloading') {
        setDownloadingUpdate(true);
      } else if (detail.status === 'permission-required') {
        setDownloadingUpdate(false);
        onNotify?.('Allow installing updates from Tressle, then return to continue.');
      } else if (detail.status === 'installing') {
        setDownloadingUpdate(false);
        onNotify?.('Choose Update when Android prompts.');
      } else if (detail.status === 'error') {
        setDownloadingUpdate(false);
        onNotify?.(detail.message || 'Update failed. Please try again.');
      }
    });
    refreshNativePerms();
    void loadAppStatus(false);
    void getWebPushClientState().then((st) => setPushState(st));
    return () => {
      window.removeEventListener('tressle:app-info', syncNative);
      window.removeEventListener('tressle:permission-result', onPermResult);
      unsubscribeApk();
    };
  }, []);

  useEffect(() => {
    const onConsumeBack = (ev: Event) => {
      if (ev.defaultPrevented) return;
      if (typeof window !== 'undefined' && window.innerWidth < 1024 && activePanel !== null) {
        ev.preventDefault();
        setActivePanel(null);
      }
    };
    window.addEventListener('tressle:consume-back', onConsumeBack);
    return () => window.removeEventListener('tressle:consume-back', onConsumeBack);
  }, [activePanel]);

  const handleRequestNativePerm = async (kind: NativePermissionKind, label: string) => {
    if (requestingPerm) return;
    if (!canRequestNativePermissions()) {
      notifyAppUpdateRequired();
      return;
    }
    setRequestingPerm(kind);
    try {
      const res = await requestNativePermissions(kind);
      refreshNativePerms();
      if (res.granted) {
        onNotify?.(`${label} permission granted on this device.`);
      } else {
        onNotify?.(`${label} permission was denied. You can allow it in Android App Info.`);
      }
    } finally {
      setRequestingPerm(null);
    }
  };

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
    setUpdateProgress(null);
    try {
      const latest = releaseStatus ?? (await fetchAndroidReleaseStatus(true));
      if (!latest?.available || !latest.downloadUrl) {
        onNotify?.('No update is available right now.');
        setDownloadingUpdate(false);
        return;
      }
      const mode = triggerAndroidApkInstallOrUpdate(latest.downloadUrl, latest.fileName);
      if (mode === 'native') {
        onNotify?.('Preparing update — choose Update when Android prompts.');
      } else {
        onNotify?.(
          inNativeApp
            ? 'Opening update download — choose Update once downloaded.'
            : 'Starting Tressle APK download…'
        );
        setDownloadingUpdate(false);
      }
    } catch {
      onNotify?.('Unable to start update right now.');
      setDownloadingUpdate(false);
    }
  };

  const handleTogglePush = async () => {
    if (!pushState || pushBusy) return;
    setPushBusy(true);
    try {
      if (pushState.subscribed) {
        await disableWebPushNotifications();
        setPushState(await getWebPushClientState());
        onNotify?.('Push alerts turned off on this device.');
      } else {
        const res = await enableWebPushNotifications();
        setPushState(await getWebPushClientState());
        onNotify?.(
          res.ok
            ? 'Push alerts enabled on this device.'
            : res.error || 'Could not enable push alerts.'
        );
      }
    } finally {
      setPushBusy(false);
    }
  };

  const handleSaveQuietHours = async () => {
    if (!auth.authenticated || savingNotifPrefs) return;
    setSavingNotifPrefs(true);
    const res = await messaging.updatePreferences({
      quietHoursEnabled: quietEnabled,
      quietHoursStart: quietStart,
      quietHoursEnd: quietEnd,
    });
    setSavingNotifPrefs(false);
    onNotify?.(res.ok ? 'Notification schedule saved.' : res.error || 'Could not save.');
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await auth.logout();
      onNotify?.('Signed out.');
      onNavigate?.('overview');
    } finally {
      setLoggingOut(false);
    }
  };

  const versionHint = inNativeApp && installedInfo ? `v${installedInfo.versionName}` : undefined;

  const groups = useMemo<SettingsGroupDef[]>(
    () => [
      {
        title: 'Account Settings',
        items: [
          {
            id: 'account',
            label: 'Account',
            keywords: 'account security email username passkey password login sessions delete 2fa mfa',
            Icon: UserCircle2,
            panel: 'account',
            hint: auth.authenticated && auth.user?.username ? `@${auth.user.username}` : undefined,
          },
          {
            id: 'social',
            label: 'Content & Social',
            keywords:
              'friends add friend request mutual followers following visibility public private social profile list',
            Icon: Users,
            panel: 'social',
          },
          {
            id: 'privacy',
            label: 'Data & Privacy',
            keywords:
              'privacy security direct message dm typing indicator online presence read receipt blocked block unblock',
            Icon: Shield,
            panel: 'privacy',
          },
          {
            id: 'profile-appearance',
            label: 'Profile Appearance',
            keywords: 'avatar banner bio theme customize profile editor header font',
            Icon: Palette,
            panel: 'profile-appearance',
          },
          {
            id: 'connected-apps',
            label: 'Connected Apps',
            keywords: 'oauth google github linked accounts integrations connections',
            Icon: Link2,
            panel: 'connected-apps',
          },
        ],
      },
      {
        title: 'App Settings',
        items: [
          {
            id: 'appearance',
            label: 'Appearance',
            keywords: 'theme dark light preview default canvas display',
            Icon: SlidersHorizontal,
            panel: 'appearance',
            hint: settings.defaultPreviewTheme === 'light' ? 'Light' : 'Dark',
          },
          {
            id: 'notifications',
            label: 'Notifications',
            keywords: 'push alerts notifications quiet hours sound schedule previews',
            Icon: Bell,
            panel: 'notifications',
          },
          {
            id: 'android-app',
            label: 'App Updates',
            keywords: 'apk android download install update version build phone mobile',
            Icon: Smartphone,
            panel: 'android-app',
            hint: hasNewerBuild ? 'Update' : versionHint,
          },
          {
            id: 'storage',
            label: 'Storage & Data',
            keywords: 'export json reset clear cache storage backup firestore local',
            Icon: Database,
            panel: 'storage',
          },
        ],
      },
      {
        title: 'About & Legal',
        items: [
          {
            id: 'documentation',
            label: 'Documentation',
            keywords: 'docs guides help manual',
            Icon: BookOpen,
            route: 'documentation',
          },
          {
            id: 'terms',
            label: 'Terms of Service',
            keywords: 'terms tos legal rules license',
            Icon: FileText,
            route: 'terms',
          },
          {
            id: 'privacy-policy',
            label: 'Privacy Policy',
            keywords: 'privacy policy legal data handling',
            Icon: ShieldCheck,
            route: 'privacy',
          },
          {
            id: 'cookies',
            label: 'Cookie Policy',
            keywords: 'cookie policy legal storage session',
            Icon: Cookie,
            route: 'cookies',
          },
          {
            id: 'created-by',
            label: 'Created by',
            keywords: 'creator author social links github about tressle',
            Icon: Info,
            panel: 'created-by',
          },
        ],
      },
    ],
    [auth.authenticated, auth.user?.username, hasNewerBuild, settings.defaultPreviewTheme, versionHint]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredGroups = useMemo(() => {
    if (!normalizedQuery) return groups;
    return groups
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            item.label.toLowerCase().includes(normalizedQuery) ||
            group.title.toLowerCase().includes(normalizedQuery) ||
            item.keywords.includes(normalizedQuery)
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [groups, normalizedQuery]);

  const activeItem = useMemo(() => {
    if (!activePanel) return null;
    for (const group of groups) {
      const found = group.items.find((item) => item.panel === activePanel);
      if (found) return found;
    }
    return null;
  }, [activePanel, groups]);

  const handleAnchorClick = (item: SettingsRowDef, e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!item.route) return;
    if (inNativeApp) {
      e.preventDefault();
      openWebsiteUrl(getRoutePath(item.route));
      return;
    }
    if (onNavigate && shouldHandleSpaClick(e)) {
      e.preventDefault();
      onNavigate(item.route);
    }
  };

  const renderPanelContent = (panel: SettingsPanelId) => {
    switch (panel) {
      case 'account':
        return <AccountSecurityPanel onNotify={onNotify} />;

      case 'social':
        return <PrivacySecuritySettingsSection section="social" onNotify={onNotify} />;

      case 'privacy':
        return <PrivacySecuritySettingsSection section="privacy" onNotify={onNotify} />;

      case 'profile-appearance':
        return (
          <div className="space-y-4">
            <div>
              <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-white">
                Profile Appearance
              </h2>
              <p className="mt-0.5 text-[13px] text-white/60">
                Customize your avatar, banner, bio, display name font, and public profile layout.
              </p>
            </div>
            <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#111019] p-5">
              <div className="text-[13.5px] leading-relaxed text-white/75">
                Changes made to your profile sync across devices automatically so others see your updated avatar and details right away.
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!auth.authenticated) {
                    auth.openAuth('signin');
                    return;
                  }
                  onOpenProfileEditor?.();
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#7C3AED] px-5 py-2.5 text-[13.5px] font-semibold text-white transition hover:bg-[#7C3AED]/90"
              >
                <Palette className="h-4 w-4" />
                <span>{auth.authenticated ? 'Open Profile Editor' : 'Sign in to edit profile'}</span>
              </button>
            </div>
          </div>
        );

      case 'connected-apps':
        return (
          <div className="space-y-4">
            <div>
              <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-white">
                Connected Apps
              </h2>
              <p className="mt-0.5 text-[13px] text-white/60">
                Sign-in providers and linked accounts connected to Tressle.
              </p>
            </div>
            <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111019]">
              <div className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3">
                <div>
                  <div className="text-[14px] font-medium text-white">Google</div>
                  <div className="text-[12px] text-white/55">
                    {auth.capabilities.googleConfigured
                      ? 'Available for sign-in and account linking.'
                      : 'Not configured on this server.'}
                  </div>
                </div>
                <span className="text-[12px] font-medium text-white/60">
                  {auth.capabilities.googleConfigured ? 'Enabled' : 'Off'}
                </span>
              </div>
              <div className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3">
                <div>
                  <div className="text-[14px] font-medium text-white">GitHub</div>
                  <div className="text-[12px] text-white/55">
                    {auth.capabilities.githubConfigured
                      ? 'Available for sign-in and account linking.'
                      : 'Not configured on this server.'}
                  </div>
                </div>
                <span className="text-[12px] font-medium text-white/60">
                  {auth.capabilities.githubConfigured ? 'Enabled' : 'Off'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActivePanel('account')}
                className="flex min-h-[54px] w-full items-center justify-between px-4 py-3 text-left transition hover:bg-white/[0.04]"
              >
                <span className="text-[14px] font-medium text-[#C4B5FD]">
                  Manage linked providers in Account
                </span>
                <ChevronRight className="h-4 w-4 text-white/40" />
              </button>
            </div>
          </div>
        );

      case 'appearance':
        return (
          <div className="space-y-4">
            <div>
              <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-white">
                Appearance
              </h2>
              <p className="mt-0.5 text-[13px] text-white/60">
                Choose the default preview canvas theme when inspecting components and blocks.
              </p>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-[#111019] p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-[14px] font-medium text-white">
                    Default preview canvas theme
                  </div>
                  <div className="text-[12px] text-white/55">
                    Applies across component and layout previews.
                  </div>
                </div>
                <div className="inline-flex rounded-xl border border-white/[0.12] bg-[#090811] p-1">
                  {(['dark', 'light'] as PreviewTheme[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ defaultPreviewTheme: mode });
                        onNotify?.(
                          `Default preview theme set to ${mode === 'light' ? 'Light' : 'Dark'}.`
                        );
                      }}
                      className={`min-h-[36px] rounded-lg px-4 py-1.5 text-[13px] font-medium capitalize transition ${
                        settings.defaultPreviewTheme === mode
                          ? 'bg-white/[0.12] text-white'
                          : 'text-white/55 hover:text-white'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );

      case 'notifications':
        return (
          <div className="space-y-5">
            <div>
              <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-white">
                Notifications
              </h2>
              <p className="mt-0.5 text-[13px] text-white/60">
                Manage push alerts and quiet hours for messages on this device.
              </p>
            </div>

            {inNativeApp ? (
              <div className="space-y-4">
                <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111019]">
                  <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-4">
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium text-white">
                        Device Notifications (Android)
                      </div>
                      <div className="text-[12px] text-white/55">
                        {!nativePermSupported
                          ? 'Update your Tressle Android app to manage OS notification permission.'
                          : nativePerms.notifications
                            ? 'Allowed for Tressle on this Android device.'
                            : 'Allow Tressle to send notifications on this Android device.'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={requestingPerm === 'notifications' || Boolean(nativePerms.notifications)}
                      onClick={() => void handleRequestNativePerm('notifications', 'Notifications')}
                      className="min-h-[40px] shrink-0 rounded-xl border border-white/[0.14] bg-white/[0.06] px-4 py-2 text-[13px] font-medium text-white transition hover:bg-white/[0.12] disabled:opacity-60"
                    >
                      {requestingPerm === 'notifications'
                        ? 'Requesting…'
                        : nativePerms.notifications
                          ? 'Allowed'
                          : 'Allow notifications'}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="px-1 text-[12.5px] font-medium text-white/50">
                    Device Permissions (Android)
                  </div>
                  <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111019]">
                    {(
                      [
                        {
                          kind: 'camera' as NativePermissionKind,
                          label: 'Camera',
                          desc: 'Used for video calls inside chats.',
                          granted: nativePerms.camera,
                        },
                        {
                          kind: 'audio' as NativePermissionKind,
                          label: 'Microphone',
                          desc: 'Used for voice and video calls.',
                          granted: nativePerms.audio,
                        },
                        {
                          kind: 'media' as NativePermissionKind,
                          label: 'Photos & Videos',
                          desc: 'Used to share images, videos, and GIFs from your device.',
                          granted: nativePerms.media,
                        },
                      ] as const
                    ).map((perm) => (
                      <div
                        key={perm.kind}
                        className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5"
                      >
                        <div className="min-w-0">
                          <div className="text-[14px] font-medium text-white">{perm.label}</div>
                          <div className="text-[12px] text-white/55">
                            {!nativePermSupported
                              ? 'Update Tressle APK to prompt this permission directly.'
                              : perm.granted
                                ? 'Granted in Android App Info.'
                                : perm.desc}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={requestingPerm === perm.kind || Boolean(perm.granted)}
                          onClick={() => void handleRequestNativePerm(perm.kind, perm.label)}
                          className="min-h-[38px] shrink-0 rounded-xl border border-white/[0.14] bg-white/[0.06] px-3.5 py-1.5 text-[12.5px] font-medium text-white transition hover:bg-white/[0.12] disabled:opacity-60"
                        >
                          {requestingPerm === perm.kind
                            ? 'Requesting…'
                            : perm.granted
                              ? 'Allowed'
                              : 'Allow'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111019]">
                <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-4">
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium text-white">Push notifications</div>
                    <div className="text-[12px] text-white/55">
                      {!pushState
                        ? 'Checking device support…'
                        : !pushState.supported
                          ? 'Not supported on this browser.'
                          : !pushState.serverConfigured
                            ? 'Push server keys are not configured.'
                            : pushState.permission === 'denied'
                              ? 'Blocked in browser or device notification settings.'
                              : pushState.subscribed
                                ? 'Enabled on this device.'
                                : 'Turned off on this device.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={
                      pushBusy ||
                      !pushState ||
                      !pushState.supported ||
                      (!pushState.subscribed &&
                        (!pushState.serverConfigured || pushState.permission === 'denied'))
                    }
                    onClick={() => void handleTogglePush()}
                    className="min-h-[40px] shrink-0 rounded-xl border border-white/[0.14] bg-white/[0.06] px-4 py-2 text-[13px] font-medium text-white transition hover:bg-white/[0.12] disabled:opacity-50"
                  >
                    {pushBusy
                      ? 'Updating…'
                      : pushState?.subscribed
                        ? 'Turn off'
                        : 'Enable'}
                  </button>
                </div>
              </div>
            )}

            {auth.authenticated && (
              <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#111019] p-5">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <div>
                    <div className="text-[14px] font-medium text-white">Quiet hours</div>
                    <div className="text-[12px] text-white/55">
                      Silence message notifications during a scheduled window.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={quietEnabled}
                    onChange={(e) => setQuietEnabled(e.target.checked)}
                    className="h-4.5 w-4.5 shrink-0 accent-[#7C3AED]"
                  />
                </label>

                {quietEnabled && (
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <label className="space-y-1">
                      <span className="text-[12px] text-white/60">From</span>
                      <input
                        type="time"
                        value={quietStart}
                        onChange={(e) => setQuietStart(e.target.value)}
                        className="h-10 w-full rounded-xl border border-white/[0.12] bg-[#090811] px-3 text-[13px] text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[12px] text-white/60">Until</span>
                      <input
                        type="time"
                        value={quietEnd}
                        onChange={(e) => setQuietEnd(e.target.value)}
                        className="h-10 w-full rounded-xl border border-white/[0.12] bg-[#090811] px-3 text-[13px] text-white"
                      />
                    </label>
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    disabled={savingNotifPrefs}
                    onClick={() => void handleSaveQuietHours()}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#7C3AED]/90 disabled:opacity-60"
                  >
                    {savingNotifPrefs && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Save schedule</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        );

      case 'android-app':
        return (
          <div className="space-y-4">
            <div>
              <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-white">
                App Updates
              </h2>
              <p className="mt-0.5 text-[13px] text-white/60">
                Check your Tressle version and update in place without losing your data.
              </p>
            </div>
            <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#111019] p-5">
              <div className="flex items-center gap-3.5">
                <img
                  src="/assets/tressle-app-icon-192.png?v=2"
                  alt="Tressle"
                  className="h-12 w-12 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0">
                  <div className="text-[14.5px] font-semibold text-white">Tressle</div>
                  <div className="text-[13px] text-white/65">
                    {inNativeApp && installedInfo
                      ? `Installed: v${installedInfo.versionName} (build ${installedInfo.versionCode})`
                      : inNativeApp
                        ? 'Running Tressle Android app'
                        : 'Android APK'}
                    {releaseStatus?.latestVersionName
                      ? ` · Latest: v${releaseStatus.latestVersionName}`
                      : ''}
                  </div>
                </div>
              </div>

              {updateProgress?.status === 'downloading' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[12px] text-white/70">
                    <span>Downloading update…</span>
                    {updateProgress.percent > 0 && <span>{updateProgress.percent}%</span>}
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full bg-[#7C3AED] transition-[width] duration-150"
                      style={{ width: `${Math.max(4, updateProgress.percent)}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void loadAppStatus(true)}
                  disabled={checkingUpdate}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/[0.14] bg-white/[0.05] px-4 py-2 text-[13px] font-medium text-white hover:bg-white/[0.1] disabled:opacity-60"
                >
                  {checkingUpdate ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  <span>Check for updates</span>
                </button>

                {releaseStatus?.available && (
                  <button
                    type="button"
                    onClick={() => void handleTriggerApkUpdate()}
                    disabled={downloadingUpdate}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#7C3AED]/90 disabled:opacity-60"
                  >
                    {downloadingUpdate ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    <span>
                      {downloadingUpdate
                        ? updateProgress?.status === 'downloading' && updateProgress.percent > 0
                          ? `Updating ${updateProgress.percent}%…`
                          : 'Updating…'
                        : 'Update'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        );

      case 'storage':
        return (
          <div className="space-y-4">
            <div>
              <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-white">
                Storage &amp; Data
              </h2>
              <p className="mt-0.5 text-[13px] text-white/60">
                Inspect where your workspace data lives, export a backup, or clear local data.
              </p>
            </div>
            <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111019]">
              <div className="flex items-start gap-3 px-4 py-4">
                <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#C4B5FD]" />
                <div>
                  <div className="text-[14px] font-medium text-white">Local Browser Storage</div>
                  <div className="mt-0.5 text-[12px] text-white/55">
                    Favorites, collections, projects, design systems, and drafts save automatically on this device.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 px-4 py-4">
                <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#C4B5FD]" />
                <div>
                  <div className="text-[14px] font-medium text-white">
                    Account &amp; Cloud Sync
                  </div>
                  <div className="mt-0.5 text-[12px] text-white/55">
                    Google OAuth, GitHub OAuth, and passkeys are active with Firebase Firestore sync.
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={onExportWorkspace}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/[0.14] bg-white/[0.05] px-4 py-2 text-[13px] font-medium text-white hover:bg-white/[0.1]"
              >
                <Download className="h-4 w-4" />
                <span>Export workspace JSON</span>
              </button>
              <button
                type="button"
                onClick={onResetWorkspace}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-[13px] font-medium text-red-200 hover:bg-red-500/15"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Clear workspace data</span>
              </button>
            </div>
          </div>
        );

      case 'created-by':
        return (
          <div className="space-y-4">
            <div>
              <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-white">
                Created by
              </h2>
              <p className="mt-0.5 text-[13px] text-white/60">
                Meet the creator and organization behind Tressle.
              </p>
            </div>
            <SocialLinks variant="cards" />
          </div>
        );
    }
  };

  const renderMenuList = (isDesktopRail: boolean) => (
    <div className="space-y-5">
      {/* Search bar matching Discord settings */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search"
          aria-label="Search settings"
          className="h-11 w-full rounded-2xl border border-white/[0.1] bg-[#111019]/90 pl-10 pr-9 text-[14px] text-white placeholder:text-white/45 focus:border-[#8B5CF6]/60 focus:outline-none"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-white/50 hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* User Profile Card right under Search */}
      {auth.authenticated && auth.user && (
        <button
          type="button"
          onClick={() => {
            if (onOpenProfileEditor) {
              onOpenProfileEditor();
            } else {
              setActivePanel('account');
            }
          }}
          className="tressle-card-interactive flex w-full items-center justify-between gap-3 rounded-2xl p-3.5 text-left"
        >
          <div className="flex min-w-0 items-center gap-3">
            {profiles?.ownerBundle?.core.avatarUrl || auth.user.avatarUrl ? (
              <img
                src={(profiles.ownerBundle?.core.avatarUrl || auth.user.avatarUrl)!}
                alt={auth.user.fullName || auth.user.username}
                referrerPolicy="no-referrer"
                className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-[#8B5CF6]/45"
              />
            ) : (
              <span className="bg-intec-avatar flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white ring-2 ring-white/15">
                {(auth.user.fullName.trim()[0] || auth.user.username[0] || 'U').toUpperCase()}
              </span>
            )}
            <div className="min-w-0 truncate">
              <div className="truncate text-[14.5px] font-semibold text-white">
                {profiles?.ownerBundle?.core.displayName || auth.user.fullName || auth.user.username}
              </div>
              <div className="truncate text-[12.5px] text-white/55">
                @{profiles?.ownerBundle?.core.username || auth.user.username}
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-white/45" />
        </button>
      )}

      {filteredGroups.length === 0 ? (
        <div className="tressle-surface rounded-2xl px-4 py-8 text-center text-[13.5px] text-white/55">
          No settings match &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        filteredGroups.map((group) => (
          <section key={group.title} className="space-y-2">
            <h2 className="px-1 text-[12.5px] font-medium text-white/50">{group.title}</h2>
            <div className="tressle-surface divide-y divide-white/[0.06] overflow-hidden rounded-2xl">
              {group.items.map((item) => {
                const { Icon } = item;
                const isSelected = isDesktopRail && item.panel === activePanel;
                const content = (
                  <>
                    <div className="flex min-w-0 items-center gap-3.5">
                      <Icon
                        className={`h-[19px] w-[19px] shrink-0 ${
                          isSelected ? 'text-[#C4B5FD]' : 'text-white/80'
                        }`}
                      />
                      <span className="truncate text-[14.5px] font-medium text-white">
                        {item.label}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {item.hint && (
                        <span
                          className={`text-[12.5px] ${
                            item.hint === 'Update' ? 'font-semibold text-[#C4B5FD]' : 'text-white/45'
                          }`}
                        >
                          {item.hint}
                        </span>
                      )}
                      <ChevronRight className="h-4 w-4 text-white/40" />
                    </div>
                  </>
                );

                if (item.route) {
                  return (
                    <a
                      key={item.id}
                      href={getRoutePath(item.route)}
                      onClick={(e) => handleAnchorClick(item, e)}
                      className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 transition hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/40"
                    >
                      {content}
                    </a>
                  );
                }

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.panel) setActivePanel(item.panel);
                    }}
                    className={`flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#A78BFA]/50 ${
                      isSelected ? 'bg-[#7C3AED]/18' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    {content}
                  </button>
                );
              })}
            </div>
          </section>
        ))
      )}

      {auth.authenticated && (
        <div className="pt-3 pb-4">
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
            className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-white px-5 py-3.5 text-[15px] font-semibold text-red-600 shadow-[0_14px_30px_-14px_rgba(255,255,255,0.45)] transition hover:bg-[#f7f4ff] disabled:opacity-60"
          >
            <LogOut className="h-4 w-4 shrink-0 text-red-600" />
            <span>{loggingOut ? 'Signing out…' : 'Log Out'}</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
      {/* Header bar */}
      <div className="mb-5 flex items-center gap-3">
        {activePanel && (
          <button
            type="button"
            onClick={() => setActivePanel(null)}
            aria-label="Back to Settings"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white/80 transition hover:bg-white/[0.08] hover:text-white lg:hidden"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <h1 className="truncate text-[22px] font-semibold tracking-[-0.02em] text-white lg:text-[24px]">
          <span className="lg:hidden">{activeItem ? activeItem.label : 'Settings'}</span>
          <span className="hidden lg:inline">Settings</span>
        </h1>
      </div>

      {/* Desktop two-column Discord layout */}
      <div className="hidden lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-8">
        <aside className="sticky top-6 max-h-[calc(100vh-5rem)] overflow-y-auto pb-8 pr-1">
          {renderMenuList(true)}
        </aside>
        <main className="min-w-0 pb-12">
          {renderPanelContent(activePanel ?? 'account')}
        </main>
      </div>

      {/* Mobile single-column Discord hub with drill-down sub-pages */}
      <div className="pb-12 lg:hidden">
        {activePanel ? renderPanelContent(activePanel) : renderMenuList(false)}
      </div>
    </div>
  );
}
