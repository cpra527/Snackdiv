import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  BellOff,
  Check,
  CheckCheck,
  MailOpen,
  MoreHorizontal,
  Pin,
  Trash2,
  Users,
} from 'lucide-react';
import type { ConversationView } from '../../types/messaging';
import { formatConversationTimestamp, getInitials } from './formatters';

interface ConversationRowProps {
  conversation: ConversationView;
  active: boolean;
  currentUserId: string;
  peerOnline?: boolean;
  onSelect: () => void;
  onTogglePin: () => void;
  onToggleMute: () => void;
  onToggleArchive: () => void;
  onToggleUnread: () => void;
  onDeleteLocal: () => void;
}

export function ConversationRow({
  conversation,
  active,
  currentUserId,
  peerOnline,
  onSelect,
  onTogglePin,
  onToggleMute,
  onToggleArchive,
  onToggleUnread,
  onDeleteLocal,
}: ConversationRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [swipeX, setSwipeX] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const touchStartXRef = useRef<number | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent | TouchEvent) => {
      if (rowRef.current && !rowRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
    };
  }, [menuOpen]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const dx = e.touches[0].clientX - touchStartXRef.current;
    if (dx < 0) {
      setSwipeX(Math.max(-132, dx));
    } else if (swipeX < 0) {
      setSwipeX(Math.min(0, swipeX + dx));
    }
  };
  const handleTouchEnd = () => {
    touchStartXRef.current = null;
    if (swipeX < -60) setSwipeX(-132);
    else setSwipeX(0);
  };

  const isOwnLast = conversation.lastMessageSenderId === currentUserId;
  const previewText = conversation.lastMessagePreview
    ? conversation.lastMessagePreview
    : conversation.type === 'group'
    ? `${conversation.members.length} members`
    : 'No messages yet';

  return (
    <div ref={rowRef} className="relative overflow-hidden">
      {/* Touch swipe-revealed actions */}
      <div className="absolute inset-y-0 right-0 flex w-[132px] items-stretch md:hidden">
        <button
          type="button"
          onClick={() => {
            onTogglePin();
            setSwipeX(0);
          }}
          aria-label={conversation.isPinned ? 'Unpin conversation' : 'Pin conversation'}
          className="flex flex-1 items-center justify-center bg-[#BDBDBD] text-[#000000]"
        >
          <Pin className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            onToggleArchive();
            setSwipeX(0);
          }}
          aria-label={conversation.isArchived ? 'Unarchive conversation' : 'Archive conversation'}
          className="flex flex-1 items-center justify-center bg-[#151515] text-white"
        >
          <Archive className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setConfirmDelete(true);
            setSwipeX(0);
          }}
          aria-label="Delete conversation locally"
          className="flex flex-1 items-center justify-center bg-[#FFFFFF] text-[#000000]"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ transform: `translateX(${swipeX}px)` }}
        className={`group relative flex min-h-[68px] items-center gap-3 px-3.5 py-2.5 transition-transform duration-150 ${
          active ? 'bg-white/[0.08]' : 'bg-[#000000] hover:bg-white/[0.04]'
        }`}
      >
        <button
          type="button"
          onClick={onSelect}
          className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
        >
          <div className="relative h-11 w-11 shrink-0">
            {conversation.avatarUrl ? (
              <img
                src={conversation.avatarUrl}
                alt={conversation.title}
                className="h-11 w-11 rounded-full object-cover border border-white/[0.12]"
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/[0.12] bg-[#000000] text-xs font-semibold text-white">
                {conversation.type === 'group' ? (
                  <Users className="h-4 w-4 text-[#BDBDBD]" />
                ) : (
                  getInitials(conversation.title)
                )}
              </div>
            )}
            {conversation.type === 'direct' && peerOnline === true && (
              <span
                className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#000000] bg-[#BDBDBD]"
                aria-label="Online"
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-sm font-semibold text-white">
                  {conversation.title}
                </span>
                {conversation.isPinned && (
                  <Pin className="h-3 w-3 shrink-0 text-[#BDBDBD]" aria-label="Pinned" />
                )}
                {conversation.isMuted && (
                  <BellOff className="h-3 w-3 shrink-0 text-[#BDBDBD]" aria-label="Muted" />
                )}
              </div>
              <span className="shrink-0 tabular-nums text-[11px] text-[#BDBDBD]">
                {formatConversationTimestamp(conversation.lastMessageAt)}
              </span>
            </div>

            <div className="mt-0.5 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1">
                {isOwnLast && conversation.lastMessageDeliveryStatus && (
                  <span className="shrink-0 text-[#BDBDBD]">
                    {conversation.lastMessageDeliveryStatus === 'read' ? (
                      <CheckCheck className="h-3.5 w-3.5 text-[#BDBDBD]" />
                    ) : conversation.lastMessageDeliveryStatus === 'delivered' ? (
                      <CheckCheck className="h-3.5 w-3.5" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                  </span>
                )}
                <span
                  className={`truncate text-xs ${
                    conversation.unreadCount > 0 ? 'font-medium text-white' : 'text-[#BDBDBD]'
                  }`}
                >
                  {previewText}
                </span>
              </div>

              {conversation.unreadCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[#FFFFFF] px-1.5 tabular-nums text-[11px] font-semibold text-[#000000]">
                  {conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}
                </span>
              )}
            </div>
          </div>
        </button>

        {/* Desktop overflow menu trigger */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen((v) => !v);
          }}
          aria-label={`Conversation actions for ${conversation.title}`}
          className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#BDBDBD] transition hover:bg-white/[0.1] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white md:flex md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>

        {menuOpen && (
          <div
            className="absolute right-3 top-12 z-30 w-44 overflow-hidden rounded-xl border border-white/[0.14] bg-[#000000] py-1 text-xs text-white shadow-2xl"
            role="menu"
          >
            <button
              type="button"
              onClick={() => {
                onTogglePin();
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-white/[0.08]"
            >
              <Pin className="h-3.5 w-3.5 text-[#BDBDBD]" />
              {conversation.isPinned ? 'Unpin' : 'Pin'}
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleMute();
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-white/[0.08]"
            >
              <BellOff className="h-3.5 w-3.5 text-[#BDBDBD]" />
              {conversation.isMuted ? 'Unmute' : 'Mute'}
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleUnread();
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-white/[0.08]"
            >
              <MailOpen className="h-3.5 w-3.5 text-[#BDBDBD]" />
              {conversation.unreadCount > 0 ? 'Mark as read' : 'Mark as unread'}
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleArchive();
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-white/[0.08]"
            >
              <Archive className="h-3.5 w-3.5 text-[#BDBDBD]" />
              {conversation.isArchived ? 'Unarchive' : 'Archive'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setConfirmDelete(true);
              }}
              className="flex w-full items-center gap-2.5 border-t border-white/[0.08] px-3 py-2 text-left text-[#BDBDBD] hover:bg-[#BDBDBD]/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete chat
            </button>
          </div>
        )}
      </div>

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`del-title-${conversation.id}`}
        >
          <div className="w-full max-w-sm rounded-2xl border border-white/[0.14] bg-[#000000] p-5 text-white shadow-2xl">
            <h3 id={`del-title-${conversation.id}`} className="text-base font-semibold">
              Remove conversation from your inbox?
            </h3>
            <p className="mt-2 text-sm text-[#BDBDBD]">
              This only clears the chat history for your account. Other participants keep their copy.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[40px] rounded-xl border border-white/[0.14] px-4 py-2 text-sm font-medium text-white hover:bg-white/[0.06]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  onDeleteLocal();
                }}
                className="min-h-[40px] rounded-xl bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#000000] hover:bg-[#BDBDBD]"
              >
                Delete for me
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
