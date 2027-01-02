import { Bell, CheckCheck, MessageCircle, Repeat2, Sparkles, Vote, X, Heart, AtSign, Quote } from 'lucide-react';
import type { PostNotificationType, PostNotificationView } from '../../types/posts';
import { formatRelativeTime } from './socialApi';

interface PostNotificationsDrawerProps {
  open: boolean;
  notifications: PostNotificationView[];
  loading: boolean;
  onClose: () => void;
  onMarkAllRead: () => void;
  onOpenNotification: (n: PostNotificationView) => void;
}

function getNotifVisual(type: PostNotificationType): { color: string; icon: typeof Bell; textColor: string } {
  switch (type) {
    case 'like':
      return { color: '#FFFFFF', icon: Heart, textColor: '#000000' };
    case 'reaction':
      return { color: '#BDBDBD', icon: Sparkles, textColor: '#000000' };
    case 'reply':
      return { color: '#242424', icon: MessageCircle, textColor: '#FFFFFF' };
    case 'question_reply':
      return { color: '#383838', icon: MessageCircle, textColor: '#FFFFFF' };
    case 'mention':
      return { color: '#FFFFFF', icon: AtSign, textColor: '#000000' };
    case 'repost':
      return { color: '#BDBDBD', icon: Repeat2, textColor: '#000000' };
    case 'quote':
      return { color: '#383838', icon: Quote, textColor: '#FFFFFF' };
    case 'remix':
      return { color: '#FFFFFF', icon: Sparkles, textColor: '#000000' };
    case 'poll_vote':
      return { color: '#242424', icon: Vote, textColor: '#FFFFFF' };
    default:
      return { color: '#383838', icon: Bell, textColor: '#FFFFFF' };
  }
}

export function PostNotificationsDrawer({
  open,
  notifications,
  loading,
  onClose,
  onMarkAllRead,
  onOpenNotification,
}: PostNotificationsDrawerProps) {
  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#000000]/80"
      onClick={onClose}
      role="dialog"
      aria-label="Post notifications"
    >
      <div
        className="flex h-full w-full max-w-[400px] flex-col bg-[#000000]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFFFFF] text-[#000000]">
              <Bell className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-[15px] font-bold text-[#FFFFFF]">Activity</h2>
              <p className="text-[11.5px] text-[#BDBDBD]">
                {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#151515] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#BDBDBD] hover:bg-[#FFFFFF] hover:text-[#000000]"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>Mark read</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-[#151515] text-[#BDBDBD] hover:bg-[#242424] hover:text-[#FFFFFF]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {loading && notifications.length === 0 ? (
            <div className="space-y-2.5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-2xl bg-[#151515]" />
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#151515] text-[#BDBDBD]">
                <Bell className="h-5 w-5" />
              </span>
              <p className="text-[14px] font-semibold text-[#FFFFFF]">No activity yet</p>
              <p className="mt-1 text-[12.5px] text-[#BDBDBD]">
                Likes, reactions, replies, mentions, remixes, and poll votes will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {notifications.map((n) => {
                const vis = getNotifVisual(n.type);
                const Icon = vis.icon;
                const unread = !n.readAt;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => onOpenNotification(n)}
                    className={`flex w-full cursor-pointer items-start gap-3 rounded-2xl p-3 text-left transition-colors ${
                      unread ? 'bg-[#242424] hover:bg-[#383838]' : 'bg-[#151515] hover:bg-[#242424]'
                    }`}
                  >
                    <span
                      style={{ backgroundColor: vis.color, color: vis.textColor }}
                      className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[14px] font-bold"
                    >
                      {n.reactionEmoji ? n.reactionEmoji : <Icon className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[13px] font-semibold text-[#FFFFFF]">{n.title}</p>
                        <span className="shrink-0 text-[11px] text-[#BDBDBD]">
                          {formatRelativeTime(n.createdAt)}
                        </span>
                      </div>
                      {n.preview && (
                        <p className="mt-0.5 line-clamp-2 text-[12px] text-[#BDBDBD]">{n.preview}</p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
