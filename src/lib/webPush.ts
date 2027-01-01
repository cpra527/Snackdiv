import { getInMemoryAuthHeaders } from './sessionBridge';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function authHeaders(json = false): Record<string, string> {
  return {
    'X-Requested-With': 'Pendiv',
    ...(json ? { 'Content-Type': 'application/json' } : {}),
    ...getInMemoryAuthHeaders(),
  };
}

export interface WebPushClientState {
  supported: boolean;
  serverConfigured: boolean;
  permission: NotificationPermission | 'unsupported';
  subscribed: boolean;
  publicKey: string | null;
  source: 'env' | 'local-file' | 'none';
}

export async function getWebPushClientState(): Promise<WebPushClientState> {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window)
  ) {
    return {
      supported: false,
      serverConfigured: false,
      permission: 'unsupported',
      subscribed: false,
      publicKey: null,
      source: 'none',
    };
  }

  let serverConfigured = false;
  let publicKey: string | null = null;
  let source: 'env' | 'local-file' | 'none' = 'none';
  try {
    const res = await fetch('/api/messaging/push/status', {
      credentials: 'include',
      headers: authHeaders(false),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        configured?: boolean;
        publicKey?: string | null;
        source?: 'env' | 'local-file' | 'none';
      };
      serverConfigured = Boolean(data.configured);
      publicKey = data.publicKey ?? null;
      source = data.source ?? 'none';
    }
  } catch {
    // keep default
  }

  let subscribed = false;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    if (reg) {
      const sub = await reg.pushManager.getSubscription();
      subscribed = Boolean(sub);
    }
  } catch {
    subscribed = false;
  }

  return {
    supported: true,
    serverConfigured,
    permission: Notification.permission,
    subscribed,
    publicKey,
    source,
  };
}

export async function enableWebPushNotifications(): Promise<{ ok: boolean; error?: string }> {
  const state = await getWebPushClientState();
  if (!state.supported) {
    return { ok: false, error: 'Push notifications are not supported in this browser.' };
  }
  if (!state.serverConfigured || !state.publicKey) {
    return {
      ok: false,
      error: 'Push server keys (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY) are not configured on this host yet.',
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { ok: false, error: 'Notification permission was denied in your browser.' };
  }

  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(state.publicKey),
    });
  }

  const json = sub.toJSON();
  const res = await fetch('/api/messaging/push/subscribe', {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify({
      endpoint: sub.endpoint,
      keys: json.keys,
    }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: data.error || 'Could not save push subscription.' };
  }
  return { ok: true };
}

export async function disableWebPushNotifications(): Promise<{ ok: boolean }> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return { ok: true };
  try {
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    const sub = await reg?.pushManager.getSubscription();
    const endpoint = sub?.endpoint;
    if (sub) {
      await sub.unsubscribe();
    }
    await fetch('/api/messaging/push/unsubscribe', {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(true),
      body: JSON.stringify({ endpoint }),
    });
  } catch {
    // non-fatal
  }
  return { ok: true };
}
