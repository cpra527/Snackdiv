export type NativePermissionKind = 'camera' | 'audio' | 'call' | 'media' | 'notifications';

interface NativePermissionBridge {
  requestPermissions?: (kind: string) => void;
  hasPermission?: (kind: string) => boolean;
}

declare global {
  interface Window {
    TressleNative?: NativePermissionBridge;
  }
}

export interface NativePermissionResult {
  granted: boolean;
  denied: string[];
  handledByNative: boolean;
}

export function canRequestNativePermissions(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof window.TressleNative?.requestPermissions === 'function';
}

export function hasNativePermission(kind: NativePermissionKind): boolean | null {
  if (typeof window === 'undefined') return null;
  const fn = window.TressleNative?.hasPermission;
  if (typeof fn !== 'function') return null;
  try {
    return Boolean(fn(kind));
  } catch {
    return null;
  }
}

/**
 * Triggers Android OS runtime permission prompts inside the Tressle native APK
 * before invoking WebRTC getUserMedia or media pickers. On regular browsers this
 * is a safe no-op so the browser handles its own prompt.
 */
export function requestNativePermissions(
  kind: NativePermissionKind,
  timeoutMs = 15000
): Promise<NativePermissionResult> {
  if (typeof window === 'undefined') {
    return Promise.resolve({ granted: true, denied: [], handledByNative: false });
  }
  const bridge = window.TressleNative;
  if (!bridge || typeof bridge.requestPermissions !== 'function') {
    return Promise.resolve({ granted: true, denied: [], handledByNative: false });
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (res: NativePermissionResult) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      window.removeEventListener('tressle:permission-result', onResult as EventListener);
      resolve(res);
    };

    const onResult = (ev: CustomEvent<{ kind?: string; granted?: boolean; denied?: string[] }>) => {
      const detail = ev.detail || {};
      if (detail.kind && detail.kind !== kind) return;
      finish({
        granted: Boolean(detail.granted),
        denied: Array.isArray(detail.denied) ? detail.denied : [],
        handledByNative: true,
      });
    };

    const timer = window.setTimeout(() => {
      finish({ granted: true, denied: [], handledByNative: true });
    }, timeoutMs);

    window.addEventListener('tressle:permission-result', onResult as EventListener);
    try {
      bridge.requestPermissions!(kind);
    } catch {
      finish({ granted: true, denied: [], handledByNative: false });
    }
  });
}
