import { Bell, CheckCheck, X } from 'lucide-react';
import type { MessagingNotificationRecord } from '../../types/messaging';
import { formatConversationTimestamp } from './formatters';

interface NotificationsPanelProps {
  notifications: MessagingNotificationRecord[];
  onMarkRead: (notificationId?: string) => void;
  onOpenConversation: (conversationId: string) => void;
  onClose: () => void;
}

export function NotificationsPanel({
  notifications,
  onMarkRead,
  onOpenConversation,
  onClose,
}: NotificationsPanelProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-label="Message notifications"
    >
      <div className="flex h-full w-full max-w-sm flex-col border-l border-white/[0.12] bg-[#090811] text-white shadow-2xl">
        <div className="flex h-[64px] shrink-0 items-center justify-between border-b border-white/[0.08] px-4">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#C4B5FD]" />
            <h2 className="text-base font-semibold">Notifications</h2>
          </div>
          <div className="flex items-center gap-1">
            {notifications.some((n) => !n.readAt) && (
              <button
                type="button"
                onClick={() => onMarkRead()}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-[#C4B5FD] hover:bg-white/[0.06]"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#A1A1AA] hover:bg-white/[0.08] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {notifications.length === 0 ? (
            <div className="px-6 py-16 text-center text-sm text-[#A1A1AA]">
              No notifications yet.
            </div>
          ) : (
            <div className="space-y-1">
              {notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.readAt) onMarkRead(n.id);
                    onOpenConversation(n.conversationId);
                    onClose();
                  }}
                  className={`block w-full rounded-xl px-3 py-2.5 text-left transition ${
                    n.readAt ? 'bg-transparent hover:bg-white/[0.05]' : 'bg-[#7C3AED]/15 hover:bg-[#7C3AED]/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-white">{n.title}</span>
                    <span className="shrink-0 tabular-nums text-[10px] text-[#8A8A94]">
                      {formatConversationTimestamp(n.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-[#D4D4D8]">{n.preview}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
