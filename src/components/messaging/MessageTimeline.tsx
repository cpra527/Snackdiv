import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown, Loader2 } from 'lucide-react';
import type { ChatMessageView } from '../../types/messaging';
import type { TypingUserEntry } from '../../contexts/MessagingContext';
import { DateDivider } from './DateDivider';
import { MessageGroup } from './MessageGroup';
import { isDifferentDay } from './formatters';

function playSubtleTypingChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.085);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.032, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
    osc.onended = () => {
      void ctx.close().catch(() => {});
    };
  } catch {
    // Ignore autoplay restrictions
  }
}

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
  onLoadOlder: () => Promise<void>;
  onReply: (message: ChatMessageView) => void;
  onEdit: (message: ChatMessageView) => void;
  onReact: (messageId: string, emoji: string) => void;
  onForward: (message: ChatMessageView) => void;
  onReport: (message: ChatMessageView) => void;
  onDelete: (message: ChatMessageView, scope: 'me' | 'everyone') => void;
  onRetry: (message: ChatMessageView) => void;
  onJumpToMessage: (messageId: string) => void;
  onOpenViewer: (attachmentId: string) => void;
  onFavoriteGif?: (attachmentId: string) => void;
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
  onLoadOlder,
  onReply,
  onEdit,
  onReact,
  onForward,
  onReport,
  onDelete,
  onRetry,
  onJumpToMessage,
  onOpenViewer,
  onFavoriteGif,
}: MessageTimelineProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showNewPill, setShowNewPill] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const prevScrollHeightRef = useRef(0);
  const prependingRef = useRef(false);
  const prevLastIdRef = useRef<string | null>(null);
  const nearBottomRef = useRef(true);
  const prevTypingActiveRef = useRef(false);

  // Play a subtle audio chime once when remote typing begins
  useEffect(() => {
    const isNowTyping = typingUsers.length > 0;
    if (isNowTyping && !prevTypingActiveRef.current) {
      playSubtleTypingChime();
      const el = scrollRef.current;
      if (el && nearBottomRef.current) {
        requestAnimationFrame(() => {
          el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
        });
      }
    }
    prevTypingActiveRef.current = isNowTyping;
  }, [typingUsers.length]);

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
    <div className="relative flex min-h-0 flex-1 flex-col bg-[#000000]">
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
            <Loader2 className="h-4 w-4 animate-spin text-[#BDBDBD]" />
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
              className="rounded-lg border border-white/[0.12] bg-[#000000] px-3 py-1.5 text-xs text-[#BDBDBD] hover:text-white"
            >
              Load earlier messages
            </button>
          </div>
        )}

        {loading && messages.length === 0 ? (
          <div className="flex flex-col gap-3 px-5 py-6">
            <div className="h-10 w-2/3 self-start rounded-2xl border border-white/[0.1] bg-[#000000]" />
            <div className="h-10 w-1/2 self-end rounded-2xl bg-[#FFFFFF]/40" />
            <div className="h-14 w-3/5 self-start rounded-2xl border border-white/[0.1] bg-[#000000]" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full min-h-[220px] flex-col items-center justify-center px-6 text-center">
            <p className="text-sm font-medium text-white">No messages yet</p>
            <p className="mt-1 text-xs text-[#BDBDBD]">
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
                onReply={onReply}
                onEdit={onEdit}
                onReact={onReact}
                onForward={onForward}
                onReport={onReport}
                onDelete={onDelete}
                onRetry={onRetry}
                onJumpToMessage={onJumpToMessage}
                onOpenViewer={onOpenViewer}
                onFavoriteGif={onFavoriteGif}
              />
            )
          )
        )}

        <AnimatePresence initial={false}>
          {typingUsers.length > 0 && (
            <motion.div
              key="typing-indicator"
              initial={{ opacity: 0, y: 8, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.94 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="mt-1.5 flex items-center gap-2 px-3 sm:px-5"
              role="status"
              aria-live="polite"
            >
              <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-white/[0.12] bg-[#000000] px-3.5 py-2.5">
                {[0, 1, 2].map((dot) => (
                  <motion.span
                    key={dot}
                    className="h-1.5 w-1.5 rounded-full bg-[#FFFFFF]"
                    animate={{
                      y: [0, -4, 0],
                      opacity: [0.45, 1, 0.45],
                      scale: [0.9, 1.18, 0.9],
                    }}
                    transition={{
                      duration: 0.9,
                      repeat: Infinity,
                      delay: dot * 0.16,
                      ease: 'easeInOut',
                    }}
                  />
                ))}
              </div>
              <span className="text-[11px] text-[#BDBDBD]">
                {typingUsers.length === 1
                  ? `${typingUsers[0].username ? `@${typingUsers[0].username}` : 'Typing'}`
                  : `${typingUsers.length} typing`}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {showNewPill && (
        <button
          type="button"
          onClick={scrollToBottom}
          className="absolute bottom-4 left-1/2 z-20 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#000000] shadow-lg transition hover:bg-[#FFFFFF]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <ArrowDown className="h-3.5 w-3.5" />
          New messages
        </button>
      )}
    </div>
  );
}
