export interface AndroidReleaseStatus {
  available: boolean;
  downloadUrl: string | null;
  fileName: string;
  latestBuildNumber: number | null;
  latestVersionCode: number | null;
  latestVersionName: string | null;
}

export interface InstalledAndroidAppInfo {
  versionCode: number;
  versionName: string;
}

export interface ApkUpdateProgressDetail {
  status: 'downloading' | 'permission-required' | 'installing' | 'error';
  percent: number;
  message?: string;
}

export const OUTDATED_APK_MESSAGE = 'We require you to update to the new version';
export const UPDATE_AVAILABLE_MESSAGE = 'New version is out, please update the app';
export const UP_TO_DATE_MESSAGE = 'You are already running the latest version of Tressle';

interface TressleWindowBridge {
  Capacitor?: { isNativePlatform?: () => boolean };
  __tressleAppInfo?: { versionCode?: unknown; versionName?: unknown };
  TressleNative?: {
    getVersionCode?: () => number;
    getVersionName?: () => string;
    canInstallApkUpdates?: () => boolean;
    installApkUpdate?: (url: string) => boolean;
    openExternalUrl?: (url: string) => boolean;
  };
}

export function isRunningInAndroidApp(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as TressleWindowBridge;
  if (win.Capacitor?.isNativePlatform?.()) return true;
  if (win.TressleNative || win.__tressleAppInfo) return true;
  if (typeof navigator !== 'undefined' && /PendivAndroid/i.test(navigator.userAgent)) {
    return true;
  }
  return false;
}

export function canInstallApkUpdatesInApp(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as TressleWindowBridge;
  if (!isRunningInAndroidApp()) return false;
  try {
    if (typeof win.TressleNative?.canInstallApkUpdates === 'function') {
      return Boolean(win.TressleNative.canInstallApkUpdates());
    }
  } catch {
    return false;
  }
  return typeof win.TressleNative?.installApkUpdate === 'function';
}

export function notifyAppUpdateRequired(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('tressle:notify', {
      detail: {
        message: OUTDATED_APK_MESSAGE,
        variant: 'warning',
      },
    })
  );
}

export function subscribeApkUpdateProgress(
  listener: (detail: ApkUpdateProgressDetail) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (ev: Event) => {
    const detail = (ev as CustomEvent<Partial<ApkUpdateProgressDetail>>).detail;
    if (!detail || !detail.status) return;
    listener({
      status: detail.status,
      percent: typeof detail.percent === 'number' ? detail.percent : 0,
      message: typeof detail.message === 'string' ? detail.message : undefined,
    });
  };
  window.addEventListener('tressle:apk-update-progress', handler);
  return () => window.removeEventListener('tressle:apk-update-progress', handler);
}

export function getInstalledAndroidAppInfo(): InstalledAndroidAppInfo | null {
  if (typeof window === 'undefined') return null;
  const win = window as TressleWindowBridge;

  try {
    if (win.TressleNative?.getVersionCode && win.TressleNative?.getVersionName) {
      const code = Number(win.TressleNative.getVersionCode());
      const name = String(win.TressleNative.getVersionName() || '').trim();
      if (Number.isFinite(code) && code > 0 && name) {
        return { versionCode: code, versionName: name };
      }
    }
  } catch {
    // Ignore native bridge read errors
  }

  const injected = win.__tressleAppInfo;
  if (injected && typeof injected.versionCode === 'number' && injected.versionCode > 0) {
    return {
      versionCode: injected.versionCode,
      versionName:
        typeof injected.versionName === 'string' && injected.versionName.trim()
          ? injected.versionName.trim()
          : '1.0',
    };
  }

  return null;
}

export async function fetchAndroidReleaseStatus(
  fresh = false
): Promise<AndroidReleaseStatus | null> {
  try {
    const url = fresh ? '/api/app/android-status?fresh=1' : '/api/app/android-status';
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as Partial<AndroidReleaseStatus> | null;
    if (!data) return null;
    return {
      available: Boolean(data.available),
      downloadUrl: typeof data.downloadUrl === 'string' ? data.downloadUrl : null,
      fileName: typeof data.fileName === 'string' && data.fileName ? data.fileName : 'Tressle.apk',
      latestBuildNumber:
        typeof data.latestBuildNumber === 'number' ? data.latestBuildNumber : null,
      latestVersionCode:
        typeof data.latestVersionCode === 'number' ? data.latestVersionCode : null,
      latestVersionName:
        typeof data.latestVersionName === 'string' ? data.latestVersionName : null,
    };
  } catch {
    return null;
  }
}

export function triggerAndroidApkInstallOrUpdate(
  downloadUrl: string,
  fileName = 'Tressle.apk'
): 'native' | 'browser' {
  if (typeof window === 'undefined') return 'browser';
  const absoluteUrl = new URL(downloadUrl, window.location.origin).toString();
  const win = window as TressleWindowBridge;

  if (isRunningInAndroidApp() && typeof win.TressleNative?.installApkUpdate === 'function') {
    try {
      const started = win.TressleNative.installApkUpdate(absoluteUrl);
      if (started) return 'native';
    } catch {
      // Fall back to external browser download if older bridge throws
    }
  }

  if (isRunningInAndroidApp() && win.TressleNative?.openExternalUrl) {
    try {
      const opened = win.TressleNative.openExternalUrl(absoluteUrl);
      if (opened) return 'browser';
    } catch {
      // Fall back to standard browser link trigger
    }
  }

  const anchor = document.createElement('a');
  anchor.href = absoluteUrl;
  if (!isRunningInAndroidApp()) {
    anchor.download = fileName;
  } else {
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
  }
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  return 'browser';
}

export function openWebsiteUrl(pathOrUrl: string): boolean {
  if (typeof window === 'undefined') return false;
  const targetUrl = new URL(pathOrUrl, 'https://tressles.vercel.app').toString();
  const win = window as TressleWindowBridge;
  if (isRunningInAndroidApp() && win.TressleNative?.openExternalUrl) {
    try {
      if (win.TressleNative.openExternalUrl(targetUrl)) {
        return true;
      }
    } catch {
      // Fallback below
    }
  }
  const anchor = document.createElement('a');
  anchor.href = targetUrl;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  return true;
}
