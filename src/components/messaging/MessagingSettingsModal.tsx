import { useState } from 'react';
import { X } from 'lucide-react';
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#A1A1AA] hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <label className="flex cursor-pointer items-start justify-between gap-3">
            <div>
              <div className="text-sm font-medium">Read receipts</div>
              <div className="text-xs text-[#A1A1AA]">
                Let others see when you&rsquo;ve read their messages.
              </div>
            </div>
            <input
              type="checkbox"
              checked={readReceipts}
              onChange={(e) => setReadReceipts(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#0442E7]"
            />
          </label>

          <label className="flex cursor-pointer items-start justify-between gap-3">
            <div>
              <div className="text-sm font-medium">Online presence &amp; typing</div>
              <div className="text-xs text-[#A1A1AA]">
                Share real-time online status and typing indicators.
              </div>
            </div>
            <input
              type="checkbox"
              checked={presence}
              onChange={(e) => setPresence(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#0442E7]"
            />
          </label>

          <label className="flex cursor-pointer items-start justify-between gap-3">
            <div>
              <div className="text-sm font-medium">Notification previews</div>
              <div className="text-xs text-[#A1A1AA]">
                Show message text inside in-app notification alerts.
              </div>
            </div>
            <input
              type="checkbox"
              checked={preview}
              onChange={(e) => setPreview(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#0442E7]"
            />
          </label>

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
                      ? 'bg-[#0442E7] text-white'
                      : 'border border-white/[0.12] bg-[#080808] text-[#A1A1AA] hover:text-white'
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
                className="h-4 w-4 accent-[#0442E7]"
              />
            </label>
            {quietEnabled && (
              <div className="flex items-center gap-3 pt-1">
                <input
                  type="time"
                  value={quietStart}
                  onChange={(e) => setQuietStart(e.target.value)}
                  className="flex-1 rounded-xl border border-white/[0.12] bg-[#080808] px-3 py-2 text-xs text-white focus:border-[#0442E7] focus:outline-none"
                />
                <span className="text-xs text-[#A1A1AA]">to</span>
                <input
                  type="time"
                  value={quietEnd}
                  onChange={(e) => setQuietEnd(e.target.value)}
                  className="flex-1 rounded-xl border border-white/[0.12] bg-[#080808] px-3 py-2 text-xs text-white focus:border-[#0442E7] focus:outline-none"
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
            className="min-h-[40px] rounded-xl bg-[#0442E7] px-4 text-xs font-medium text-white hover:bg-[#0442E7]/90 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save preferences'}
          </button>
        </div>
      </div>
    </div>
  );
}
