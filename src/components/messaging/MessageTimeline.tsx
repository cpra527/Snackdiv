import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, Loader2 } from 'lucide-react';
import type { ChatMessageView } from '../../types/messaging';
import type { TypingUserEntry } from '../../contexts/MessagingContext';
import { DateDivider } from './DateDivider';
import { MessageGroup } from './MessageGroup';
import { isDifferentDay } from './formatters';

interface MessageTimelineProps {
  conversationId: string;
  messages: ChatMessageView[];
  currentUserId: string;
  isGroup: boolean;
  loading: boolean;
  loadingOlder: boolean;
  hasMoreOlder: boolean;
  typingUsers: TypingUserEntry[];
  highlightedMessageId: string | null;
  selectMode: boolean;
  selectedIds: Set<string>;
  onLoadOlder: () => Promise<void>;
  onToggleSelect: (id: string) => void;
  onReply: (message: ChatMessageView) => void;
  onEdit: (message: ChatMessageView) => void;
  onReact: (messageId: string, emoji: string) => void;
  onForward: (message: ChatMessageView) => void;
  onReport: (message: ChatMessageView) => void;
  onDelete: (message: ChatMessageView, scope: 'me' | 'everyone') => void;
  onRetry: (message: ChatMessageView) => void;
  onJumpToMessage: (messageId: string) => void;
  onOpenViewer: (attachmentId: string) => void;
}

type TimelineBlock =
  | { kind: 'date'; key: string; isoDate: string }
  | { kind: 'group'; key: string; messages: ChatMessageView[] };

export function MessageTimeline({
  conversationId,
  messages,
  currentUserId,
  isGroup,
  loading,
  loadingOlder,
  hasMoreOlder,
  typingUsers,
  highlightedMessageId,
  selectMode,
  selectedIds,
  onLoadOlder,
  onToggleSelect,
  onReply,
  onEdit,
  onReact,
  onForward,
  onReport,
  onDelete,
  onRetry,
  onJumpToMessage,
  onOpenViewer,
}: MessageTimelineProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showNewPill, setShowNewPill] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const prevScrollHeightRef = useRef(0);
  const prependingRef = useRef(false);
  const prevLastIdRef = useRef<string | null>(null);
  const nearBottomRef = useRef(true);

  // Build date dividers + consecutive sender groups
  const blocks = useMemo<TimelineBlock[]>(() => {
    const out: TimelineBlock[] = [];
    let currentGroup: ChatMessageView[] = [];
    const flushGroup = () => {
      if (currentGroup.length > 0) {
        out.push({ kind: 'group', key: `grp-${currentGroup[0].id}`, messages: currentGroup });
        currentGroup = [];
      }
    };

    for (let i = 0; i < messages.length; i += 1) {
      const msg = messages[i];
      const prev = messages[i - 1];
      if (!prev || isDifferentDay(prev.createdAt, msg.createdAt)) {
        flushGroup();
        out.push({ kind: 'date', key: `date-${msg.id}`, isoDate: msg.createdAt });
      }
      if (msg.messageType === 'system') {
        flushGroup();
        out.push({ kind: 'group', key: `sys-${msg.id}`, messages: [msg] });
        continue;
      }
      const sameSender =
        currentGroup.length > 0 &&
        currentGroup[currentGroup.length - 1].senderId === msg.senderId &&
        currentGroup[currentGroup.length - 1].messageType !== 'system';
      const withinWindow =
        sameSender &&
        new Date(msg.createdAt).getTime() -
          new Date(currentGroup[currentGroup.length - 1].createdAt).getTime() <
          5 * 60 * 1000;
      if (sameSender && withinWindow) {
        currentGroup.push(msg);
      } else {
        flushGroup();
        currentGroup = [msg];
      }
    }
    flushGroup();
    return out;
  }, [messages]);

  // Reset scroll to bottom when switching conversation
  useEffect(() => {
    prevLastIdRef.current = null;
    nearBottomRef.current = true;
    setShowNewPill(false);
    const el = scrollRef.current;
    if (el) {
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight;
      });
    }
  }, [conversationId]);

  // Preserve scroll position when older messages are prepended
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (prependingRef.current) {
      const delta = el.scrollHeight - prevScrollHeightRef.current;
      el.scrollTop += delta;
      prependingRef.current = false;
      return;
    }

    const lastMsg = messages[messages.length - 1];
    if (!lastMsg) return;
    if (prevLastIdRef.current !== lastMsg.id) {
      const isInitial = prevLastIdRef.current === null;
      const isOwn = lastMsg.senderId === currentUserId;
      prevLastIdRef.current = lastMsg.id;

      if (!isInitial && !isOwn) {
        setLiveAnnouncement(`${lastMsg.senderName}: ${lastMsg.body || 'Sent an attachment'}`);
      }

      if (isInitial || isOwn || nearBottomRef.current) {
        el.scrollTop = el.scrollHeight;
        setShowNewPill(false);
      } else {
        setShowNewPill(true);
      }
    }
  }, [messages, currentUserId]);

  // Scroll highlighted jump target into view
  useEffect(() => {
    if (!highlightedMessageId) return;
    const node = document.getElementById(`msg-${highlightedMessageId}`);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedMessageId]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    nearBottomRef.current = distFromBottom < 120;
    if (nearBottomRef.current && showNewPill) {
      setShowNewPill(false);
    }
    if (el.scrollTop < 72 && hasMoreOlder && !loadingOlder && !prependingRef.current) {
      prependingRef.current = true;
      prevScrollHeightRef.current = el.scrollHeight;
      void onLoadOlder();
    }
  };

  const scrollToBottom = () => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    setShowNewPill(false);
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-[#080808]">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto overscroll-contain pb-4 pt-3"
      >
        {loadingOlder && (
          <div className="flex justify-center py-3">
            <Loader2 className="h-4 w-4 animate-spin text-[#A1A1AA]" />
          </div>
        )}

        {hasMoreOlder && !loadingOlder && (
          <div className="flex justify-center py-2">
            <button
              type="button"
              onClick={() => {
                const el = scrollRef.current;
                if (el) {
                  prependingRef.current = true;
                  prevScrollHeightRef.current = el.scrollHeight;
                }
                void onLoadOlder();
              }}
              className="rounded-lg border border-white/[0.12] bg-[#000000] px-3 py-1.5 text-xs text-[#A1A1AA] hover:text-white"
            >
              Load earlier messages
            </button>
          </div>
        )}

        {loading && messages.length === 0 ? (
          <div className="flex flex-col gap-3 px-5 py-6">
            <div className="h-10 w-2/3 self-start rounded-2xl border border-white/[0.1] bg-[#000000]" />
            <div className="h-10 w-1/2 self-end rounded-2xl bg-[#0442E7]/40" />
            <div className="h-14 w-3/5 self-start rounded-2xl border border-white/[0.1] bg-[#000000]" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full min-h-[220px] flex-col items-center justify-center px-6 text-center">
            <p className="text-sm font-medium text-white">No messages yet</p>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              Send a message below to start the conversation.
            </p>
          </div>
        ) : (
          blocks.map((block) =>
            block.kind === 'date' ? (
              <DateDivider key={block.key} isoDate={block.isoDate} />
            ) : (
              <MessageGroup
                key={block.key}
                messages={block.messages}
                currentUserId={currentUserId}
                isGroup={isGroup}
                highlightedMessageId={highlightedMessageId}
                selectMode={selectMode}
                selectedIds={selectedIds}
                onToggleSelect={onToggleSelect}
                onReply={onReply}
                onEdit={onEdit}
                onReact={onReact}
                onForward={onForward}
                onReport={onReport}
                onDelete={onDelete}
                onRetry={onRetry}
                onJumpToMessage={onJumpToMessage}
                onOpenViewer={onOpenViewer}
              />
            )
          )
        )}

        {typingUsers.length > 0 && (
          <div className="px-4 py-1.5 text-xs text-[#A1A1AA]">
            {typingUsers.length === 1
              ? `${typingUsers[0].username || 'Someone'} is typing...`
              : `${typingUsers.length} people are typing...`}
          </div>
        )}
      </div>

      {showNewPill && (
        <button
          type="button"
          onClick={scrollToBottom}
          className="absolute bottom-4 left-1/2 z-20 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#0442E7] px-3.5 py-2 text-xs font-medium text-white shadow-lg transition hover:bg-[#0442E7]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <ArrowDown className="h-3.5 w-3.5" />
          New messages
        </button>
      )}
    </div>
  );
}
