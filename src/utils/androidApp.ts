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

interface TressleWindowBridge {
  Capacitor?: { isNativePlatform?: () => boolean };
  __tressleAppInfo?: { versionCode?: unknown; versionName?: unknown };
  TressleNative?: {
    getVersionCode?: () => number;
    getVersionName?: () => string;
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

export async function fetchAndroidReleaseStatus(): Promise<AndroidReleaseStatus | null> {
  try {
    const res = await fetch('/api/app/android-status', { cache: 'no-store' });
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
): void {
  if (typeof window === 'undefined') return;
  const absoluteUrl = new URL(downloadUrl, window.location.origin).toString();
  const win = window as TressleWindowBridge;

  if (isRunningInAndroidApp() && win.TressleNative?.openExternalUrl) {
    try {
      const opened = win.TressleNative.openExternalUrl(absoluteUrl);
      if (opened) return;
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
