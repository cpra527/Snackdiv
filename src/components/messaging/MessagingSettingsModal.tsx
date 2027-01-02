import { useEffect, useState } from 'react';
import { Bell, X } from 'lucide-react';
import {
  canRequestNativePermissions,
  hasNativePermission,
  requestNativePermissions,
} from '../../lib/nativePermissions';
import {
  disableWebPushNotifications,
  enableWebPushNotifications,
  getWebPushClientState,
  type WebPushClientState,
} from '../../lib/webPush';
import {
  isRunningInAndroidApp,
  notifyAppUpdateRequired,
  OUTDATED_APK_MESSAGE,
} from '../../utils/androidApp';
import type { DirectMessagePolicy, UserMessagePreferences } from '../../types/messaging';

interface MessagingSettingsModalProps {
  preferences: UserMessagePreferences | null;
  onSave: (patch: Partial<UserMessagePreferences>) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

export function MessagingSettingsModal({
  preferences,
  onSave,
  onClose,
}: MessagingSettingsModalProps) {
  const [readReceipts, setReadReceipts] = useState(preferences?.readReceiptsEnabled ?? true);
  const [presence, setPresence] = useState(preferences?.presenceEnabled ?? true);
  const [preview, setPreview] = useState(preferences?.previewEnabled ?? true);
  const [quietEnabled, setQuietEnabled] = useState(preferences?.quietHoursEnabled ?? false);
  const [quietStart, setQuietStart] = useState(preferences?.quietHoursStart || '22:00');
  const [quietEnd, setQuietEnd] = useState(preferences?.quietHoursEnd || '07:00');
  const [dmPolicy, setDmPolicy] = useState<DirectMessagePolicy>(
    preferences?.allowDirectMessagesFrom || 'everyone'
  );
  const inNativeApp = isRunningInAndroidApp();
  const [pushState, setPushState] = useState<WebPushClientState | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [nativeNotifGranted, setNativeNotifGranted] = useState<boolean | null>(() =>
    hasNativePermission('notifications')
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getWebPushClientState().then((st) => {
      if (active) setPushState(st);
    });
    const syncNativeNotif = () => setNativeNotifGranted(hasNativePermission('notifications'));
    window.addEventListener('tressle:permission-result', syncNativeNotif);
    return () => {
      active = false;
      window.removeEventListener('tressle:permission-result', syncNativeNotif);
    };
  }, []);

  const handleTogglePush = async () => {
    if (inNativeApp) {
      if (!canRequestNativePermissions()) {
        notifyAppUpdateRequired();
        setPushMessage(OUTDATED_APK_MESSAGE);
        return;
      }
      setPushMessage(null);
      setPushBusy(true);
      const res = await requestNativePermissions('notifications');
      setNativeNotifGranted(hasNativePermission('notifications'));
      setPushMessage(
        res.granted
          ? 'Device notifications allowed on Android.'
          : 'Notification permission denied. Allow it in Android App Info.'
      );
      setPushBusy(false);
      return;
    }
    if (!pushState || pushBusy) return;
    setPushMessage(null);
    setPushBusy(true);
    if (pushState.subscribed) {
      await disableWebPushNotifications();
      const next = await getWebPushClientState();
      setPushState(next);
      setPushMessage('Push alerts turned off on this device.');
    } else {
      const res = await enableWebPushNotifications();
      const next = await getWebPushClientState();
      setPushState(next);
      if (!res.ok) {
        setPushMessage(res.error || 'Could not enable push alerts.');
      } else {
        setPushMessage('Push alerts enabled on this device.');
      }
    }
    setPushBusy(false);
  };

  const handleSubmit = async () => {
    setError(null);
    setSaving(true);
    const res = await onSave({
      readReceiptsEnabled: readReceipts,
      presenceEnabled: presence,
      previewEnabled: preview,
      quietHoursEnabled: quietEnabled,
      quietHoursStart: quietStart,
      quietHoursEnd: quietEnd,
      allowDirectMessagesFrom: dmPolicy,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error || 'Failed to save preferences.');
      return;
    }
    onClose();
  };

  const pushStatusText = (() => {
    if (inNativeApp) {
      if (!canRequestNativePermissions()) {
        return 'Update Tressle APK to manage Android notifications.';
      }
      return nativeNotifGranted
        ? 'Allowed on this Android device.'
        : 'Allow Android device notifications for Tressle.';
    }
    if (!pushState) return 'Checking browser support...';
    if (!pushState.supported) return 'Not supported in this browser.';
    if (!pushState.serverConfigured) return 'VAPID keys needed on server.';
    if (pushState.permission === 'denied') return 'Blocked in browser notification settings.';
    if (pushState.subscribed) return 'Active on this device.';
    return 'Off on this device.';
  })();

  const pushToggleDisabled = inNativeApp
    ? pushBusy || Boolean(nativeNotifGranted)
    : pushBusy ||
      !pushState ||
      !pushState.supported ||
      (!pushState.subscribed && (!pushState.serverConfigured || pushState.permission === 'denied'));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Messaging settings"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white/[0.14] bg-[#000000] text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.1] px-4 py-3.5">
          <h2 className="text-base font-semibold">Messaging privacy</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#BDBDBD] hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-4">
          {error && (
            <div className="rounded-xl border border-[#E50045]/30 bg-[#E50045]/10 px-3 py-2 text-xs text-[#E50045]">
              {error}
            </div>
          )}

          <label className="flex cursor-pointer items-start justify-between gap-3">
            <div>
              <div className="text-sm font-medium">Read receipts</div>
              <div className="text-xs text-[#BDBDBD]">
                Let others see when you&rsquo;ve read their messages.
              </div>
            </div>
            <input
              type="checkbox"
              checked={readReceipts}
              onChange={(e) => setReadReceipts(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#FF168B]"
            />
          </label>

          <label className="flex cursor-pointer items-start justify-between gap-3">
            <div>
              <div className="text-sm font-medium">Online presence &amp; typing</div>
              <div className="text-xs text-[#BDBDBD]">
                Share real-time online status and typing indicators.
              </div>
            </div>
            <input
              type="checkbox"
              checked={presence}
              onChange={(e) => setPresence(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#FF168B]"
            />
          </label>

          <label className="flex cursor-pointer items-start justify-between gap-3">
            <div>
              <div className="text-sm font-medium">Notification previews</div>
              <div className="text-xs text-[#BDBDBD]">
                Show message text inside in-app and OS push alerts.
              </div>
            </div>
            <input
              type="checkbox"
              checked={preview}
              onChange={(e) => setPreview(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#FF168B]"
            />
          </label>

          <div className="space-y-2 border-t border-white/[0.08] pt-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-medium">
                  <Bell className="h-3.5 w-3.5 text-[#BDBDBD]" />
                  <span>OS push notifications</span>
                </div>
                <div className="mt-0.5 text-xs text-[#BDBDBD]">{pushStatusText}</div>
              </div>
              <button
                type="button"
                disabled={pushToggleDisabled}
                onClick={() => void handleTogglePush()}
                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-45 ${
                  pushState?.subscribed
                    ? 'border border-[#383838] bg-[#151515] text-white hover:bg-[#242424]'
                    : 'bg-[#FF8A00] text-[#000000] font-semibold hover:bg-[#FF8A00]/90'
                }`}
              >
                {inNativeApp
                  ? pushBusy
                    ? 'Requesting...'
                    : nativeNotifGranted
                      ? 'Allowed'
                      : 'Allow'
                  : pushBusy
                    ? 'Updating...'
                    : pushState?.subscribed
                      ? 'Disable'
                      : 'Enable'}
              </button>
            </div>
            {pushMessage && <p className="text-xs text-[#BDBDBD]">{pushMessage}</p>}
          </div>

          <div className="space-y-2 border-t border-white/[0.08] pt-3">
            <div className="text-sm font-medium">Who can message you directly</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'everyone', label: 'Everyone' },
                  { id: 'followers', label: 'Followers' },
                  { id: 'none', label: 'No one' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDmPolicy(opt.id)}
                  className={`rounded-xl py-2 text-xs font-medium transition ${
                    dmPolicy === opt.id
                      ? 'bg-[#FF168B] text-[#FFFFFF]'
                      : 'border border-[#242424] bg-[#151515] text-[#BDBDBD] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 border-t border-white/[0.08] pt-3">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span className="text-sm font-medium">Quiet hours</span>
              <input
                type="checkbox"
                checked={quietEnabled}
                onChange={(e) => setQuietEnabled(e.target.checked)}
                className="h-4 w-4 accent-[#FF8A00]"
              />
            </label>
            {quietEnabled && (
              <div className="flex items-center gap-3 pt-1">
                <input
                  type="time"
                  value={quietStart}
                  onChange={(e) => setQuietStart(e.target.value)}
                  className="flex-1 rounded-xl border border-[#242424] bg-[#151515] px-3 py-2 text-xs text-white focus:border-[#FF8A00] focus:outline-none"
                />
                <span className="text-xs text-[#BDBDBD]">to</span>
                <input
                  type="time"
                  value={quietEnd}
                  onChange={(e) => setQuietEnd(e.target.value)}
                  className="flex-1 rounded-xl border border-[#242424] bg-[#151515] px-3 py-2 text-xs text-white focus:border-[#FF8A00] focus:outline-none"
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-white/[0.1] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-white/[0.14] px-4 text-xs font-medium text-white hover:bg-white/[0.06]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSubmit()}
            className="min-h-[40px] rounded-xl bg-[#FFFFFF] px-4 text-xs font-semibold text-[#000000] hover:bg-[#BDBDBD] disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save preferences'}
          </button>
        </div>
      </div>
    </div>
  );
}
