import { useState, useRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  CheckCheck,
  Clock,
  AlertCircle,
  Copy,
  Reply,
  Smile,
  Pencil,
  Forward,
  Flag,
  Trash2,
  MoreHorizontal,
  RotateCw,
  ExternalLink,
} from 'lucide-react';
import { ALLOWED_REACTION_EMOJIS, type ChatMessageView } from '../../types/messaging';
import { formatMessageTime, renderSafeTextWithLinks } from './formatters';
import { MediaGrid } from './MediaGrid';
import { ReactionBar } from './ReactionBar';
import { ReplyPreview } from './ReplyPreview';

const DELETE_EVERYONE_MAX_MS = 30 * 60 * 1000;
const LONG_PRESS_MS = 420;

interface MessageBubbleProps {
  message: ChatMessageView;
  isOutgoing: boolean;
  isGroup: boolean;
  showSenderName: boolean;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  highlighted: boolean;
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

export function MessageBubble({
  message,
  isOutgoing,
  isGroup,
  showSenderName,
  isFirstInGroup,
  isLastInGroup,
  highlighted,
  onReply,
  onEdit,
  onReact,
  onForward,
  onReport,
  onDelete,
  onRetry,
  onJumpToMessage,
  onOpenViewer,
}: MessageBubbleProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [reactOpen, setReactOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    touchStartPosRef.current = null;
  };

  useEffect(() => {
    return () => clearLongPress();
  }, []);

  useEffect(() => {
    if (!menuOpen && !reactOpen) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setReactOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
    };
  }, [menuOpen, reactOpen]);

  if (message.messageType === 'system') {
    return (
      <div className="my-2.5 flex justify-center px-4">
        <span className="rounded-full border border-white/[0.08] bg-[#12101d]/90 px-3 py-1 text-center text-[11px] text-[#A4A1B5] backdrop-blur-md">
          {message.body}
        </span>
      </div>
    );
  }

  const handleCopy = () => {
    if (!message.body) return;
    void navigator.clipboard?.writeText(message.body).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    });
    setMenuOpen(false);
  };

  const canDeleteForEveryoneNow =
    isOutgoing &&
    !message.deletedForEveryone &&
    message.canDeleteForEveryone &&
    Date.now() - new Date(message.createdAt).getTime() <= DELETE_EVERYONE_MAX_MS;

  const startLongPress = (clientX: number, clientY: number) => {
    if (message.deletedForEveryone || message.deliveryStatus === 'sending') return;
    clearLongPress();
    touchStartPosRef.current = { x: clientX, y: clientY };
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      setMenuOpen(false);
      setReactOpen(true);
      try {
        navigator.vibrate?.(12);
      } catch {
        // ignore
      }
    }, LONG_PRESS_MS);
  };

  const moveLongPress = (clientX: number, clientY: number) => {
    const start = touchStartPosRef.current;
    if (!start) return;
    if (Math.hypot(clientX - start.x, clientY - start.y) > 10) {
      clearLongPress();
    }
  };

  // Bubble corner radius tuned for grouped threads
  const cornerClasses = isOutgoing
    ? `rounded-2xl ${!isFirstInGroup ? 'rounded-tr-md' : ''} ${!isLastInGroup ? 'rounded-br-md' : ''}`
    : `rounded-2xl ${!isFirstInGroup ? 'rounded-tl-md' : ''} ${!isLastInGroup ? 'rounded-bl-md' : ''}`;

  // Outgoing: violet-to-blue reference gradient with subtle luminous glow.
  // Incoming: frosted obsidian glass with crisp hairline border.
  const bubbleSurface = isOutgoing
    ? 'tressle-grad-violet-blue text-white border border-[#C4B5FD]/25 shadow-[0_8px_22px_-12px_rgba(124,58,237,0.7)]'
    : 'bg-[#151322]/85 text-[#F6F5FA] border border-white/[0.1] backdrop-blur-md';

  const deliveryIcon = () => {
    if (!isOutgoing) return null;
    if (message.deliveryStatus === 'sending') {
      return <Clock className="h-3 w-3 text-white/70" aria-label="Sending" />;
    }
    if (message.deliveryStatus === 'failed') {
      return <AlertCircle className="h-3 w-3 text-red-300" aria-label="Failed to send" />;
    }
    if (message.deliveryStatus === 'read') {
      return <CheckCheck className="h-3.5 w-3.5 text-white" aria-label="Read" />;
    }
    if (message.deliveryStatus === 'delivered') {
      return <CheckCheck className="h-3.5 w-3.5 text-white/70" aria-label="Delivered" />;
    }
    return <Check className="h-3.5 w-3.5 text-white/75" aria-label="Sent" />;
  };

  return (
    <div
      id={`msg-${message.id}`}
      ref={containerRef}
      className={`group relative flex w-full flex-col px-3 sm:px-5 ${
        isOutgoing ? 'items-end' : 'items-start'
      } ${highlighted ? 'rounded-xl bg-[#7C3AED]/15 py-1 transition-colors duration-700' : ''}`}
    >
      {showSenderName && !isOutgoing && isGroup && (
        <span className="mb-1 ml-1 text-[11px] font-medium text-[#A1A1AA]">
          {message.senderName}
        </span>
      )}

      <div
        className={`flex max-w-[85%] items-end gap-2 sm:max-w-[72%] ${
          isOutgoing ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        <div className="relative min-w-0">
          <div
            onTouchStart={(e) => {
              const t = e.touches[0];
              if (t) startLongPress(t.clientX, t.clientY);
            }}
            onTouchMove={(e) => {
              const t = e.touches[0];
              if (t) moveLongPress(t.clientX, t.clientY);
            }}
            onTouchEnd={clearLongPress}
            onTouchCancel={clearLongPress}
            onMouseDown={(e) => {
              if (e.button === 0) startLongPress(e.clientX, e.clientY);
            }}
            onMouseMove={(e) => moveLongPress(e.clientX, e.clientY)}
            onMouseUp={clearLongPress}
            onMouseLeave={clearLongPress}
            onContextMenu={(e) => {
              if (message.deletedForEveryone || message.deliveryStatus === 'sending') return;
              e.preventDefault();
              setMenuOpen(false);
              setReactOpen(true);
            }}
            className={`${bubbleSurface} ${cornerClasses} select-none px-3.5 py-2 text-[14px] leading-relaxed sm:select-text ${
              message.deletedForEveryone ? 'opacity-70 italic' : ''
            }`}
          >
            {message.forwardedFromMessageId && !message.deletedForEveryone && (
              <div
                className={`mb-1 flex items-center gap-1 text-[11px] ${
                  isOutgoing ? 'text-white/75' : 'text-[#A1A1AA]'
                }`}
              >
                <Forward className="h-3 w-3" />
                <span>Forwarded</span>
              </div>
            )}

            {message.replyTo && !message.deletedForEveryone && (
              <ReplyPreview
                reply={message.replyTo}
                variant={isOutgoing ? 'bubble-outgoing' : 'bubble-incoming'}
                onJump={() => onJumpToMessage(message.replyTo!.id)}
              />
            )}

            {message.deletedForEveryone ? (
              <p className="text-[13px] text-white/70">This message was deleted.</p>
            ) : (
              <>
                {message.attachments && message.attachments.length > 0 && (
                  <div className={message.body ? 'mb-2' : ''}>
                    <MediaGrid
                      attachments={message.attachments}
                      isOutgoing={isOutgoing}
                      onOpenViewer={onOpenViewer}
                    />
                  </div>
                )}

                {message.body && (
                  <p className="whitespace-pre-wrap break-words">
                    {renderSafeTextWithLinks(message.body, isOutgoing)}
                  </p>
                )}

                {message.linkPreview && (
                  <a
                    href={message.linkPreview.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className={`mt-2 block overflow-hidden rounded-xl border transition ${
                      isOutgoing
                        ? 'border-white/25 bg-[#050508]/30 hover:bg-[#050508]/45'
                        : 'border-white/[0.1] bg-[#0b0a12]/90 hover:bg-white/[0.05]'
                    }`}
                  >
                    {message.linkPreview.imageUrl && (
                      <img
                        src={message.linkPreview.imageUrl}
                        alt=""
                        loading="lazy"
                        className="max-h-36 w-full object-cover"
                      />
                    )}
                    <div className="px-3 py-2">
                      <div className="flex items-center gap-1.5 text-[11px] text-white/65">
                        <ExternalLink className="h-3 w-3 shrink-0" />
                        <span className="truncate">
                          {message.linkPreview.siteName || message.linkPreview.url}
                        </span>
                      </div>
                      {message.linkPreview.title && (
                        <div className="mt-0.5 line-clamp-1 text-xs font-semibold text-white">
                          {message.linkPreview.title}
                        </div>
                      )}
                      {message.linkPreview.description && (
                        <div className="mt-0.5 line-clamp-2 text-[11px] text-white/75">
                          {message.linkPreview.description}
                        </div>
                      )}
                    </div>
                  </a>
                )}
              </>
            )}

            <div
              className={`mt-1 flex items-center justify-end gap-1.5 text-[10px] leading-none ${
                isOutgoing ? 'text-white/75' : 'text-[#8A8A94]'
              }`}
            >
              {message.editedAt && !message.deletedForEveryone && <span>(edited)</span>}
              <span className="tabular-nums">{formatMessageTime(message.createdAt)}</span>
              {deliveryIcon()}
            </div>
          </div>

          {message.deliveryStatus === 'failed' && (
            <div className="mt-1 flex items-center justify-end gap-2 text-xs">
              <span className="text-red-400">Failed to send</span>
              <button
                type="button"
                onClick={() => onRetry(message)}
                className="inline-flex items-center gap-1 rounded-md border border-red-400/40 bg-red-500/10 px-2 py-0.5 text-[11px] font-medium text-red-200 hover:bg-red-500/20"
              >
                <RotateCw className="h-3 w-3" />
                Retry
              </button>
              <button
                type="button"
                onClick={() => onDelete(message, 'me')}
                className="text-[11px] text-[#A1A1AA] hover:text-white"
              >
                Discard
              </button>
            </div>
          )}

          {!message.deletedForEveryone && (
            <ReactionBar
              reactions={message.reactions}
              align={isOutgoing ? 'right' : 'left'}
              onToggle={(emoji) => onReact(message.id, emoji)}
            />
          )}

          <AnimatePresence>
            {reactOpen && !message.deletedForEveryone && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.94 }}
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className={`tressle-glass-strong absolute bottom-full z-30 mb-1.5 flex items-center gap-0.5 rounded-2xl p-1.5 shadow-2xl ${
                  isOutgoing ? 'right-0' : 'left-0'
                }`}
                role="menu"
                aria-label="Pick a reaction"
              >
                {ALLOWED_REACTION_EMOJIS.map((emoji, idx) => (
                  <motion.button
                    key={emoji}
                    type="button"
                    initial={{ opacity: 0, scale: 0.35, y: 6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{
                      delay: idx * 0.04,
                      type: 'spring',
                      stiffness: 560,
                      damping: 22,
                    }}
                    whileTap={{ scale: 1.25 }}
                    onClick={() => {
                      onReact(message.id, emoji);
                      setReactOpen(false);
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-[18px] transition-colors hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    aria-label={`React with ${emoji}`}
                  >
                    {emoji}
                  </motion.button>
                ))}
                <motion.button
                  type="button"
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: ALLOWED_REACTION_EMOJIS.length * 0.04, duration: 0.12 }}
                  onClick={() => {
                    setReactOpen(false);
                    setMenuOpen(true);
                  }}
                  aria-label="More options"
                  className="ml-0.5 flex h-9 w-9 items-center justify-center rounded-xl border-l border-white/[0.1] text-[#A1A1AA] hover:bg-white/[0.08] hover:text-white"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.96 }}
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className={`tressle-glass-strong absolute bottom-full z-30 mb-1.5 w-48 overflow-hidden rounded-2xl py-1 text-xs text-white shadow-2xl ${
                  isOutgoing ? 'right-0' : 'left-0'
                }`}
                role="menu"
              >
                {!message.deletedForEveryone && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onReply(message);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-white/[0.08]"
                    >
                      <Reply className="h-3.5 w-3.5 text-[#A1A1AA]" />
                      Reply
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setReactOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-white/[0.08]"
                    >
                      <Smile className="h-3.5 w-3.5 text-[#A1A1AA]" />
                      Add reaction
                    </button>
                    {message.body && (
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-white/[0.08]"
                      >
                        <Copy className="h-3.5 w-3.5 text-[#A1A1AA]" />
                        {copied ? 'Copied' : 'Copy text'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onForward(message);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-white/[0.08]"
                    >
                      <Forward className="h-3.5 w-3.5 text-[#A1A1AA]" />
                      Forward
                    </button>
                  </>
                )}
                {message.canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      onEdit(message);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-white/[0.08]"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#A1A1AA]" />
                    Edit message
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onDelete(message, 'me');
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-white/[0.08]"
                >
                  <Trash2 className="h-3.5 w-3.5 text-[#A1A1AA]" />
                  Delete for me
                </button>
                {canDeleteForEveryoneNow && (
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(message, 'everyone');
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete for everyone
                  </button>
                )}
                {!isOutgoing && !message.deletedForEveryone && (
                  <button
                    type="button"
                    onClick={() => {
                      onReport(message);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 border-t border-white/[0.08] px-3 py-2 text-left text-red-400 hover:bg-red-500/10"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Report
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Hover / focus quick actions */}
        {message.deliveryStatus !== 'sending' && (
          <div
            className={`mb-0.5 flex shrink-0 items-center gap-0.5 transition-opacity ${
              menuOpen || reactOpen
                ? 'opacity-100'
                : 'opacity-60 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100'
            }`}
          >
            {!message.deletedForEveryone && (
              <>
                <button
                  type="button"
                  onClick={() => setReactOpen((v) => !v)}
                  aria-label="React"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <Smile className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onReply(message)}
                  aria-label="Reply"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <Reply className="h-3.5 w-3.5" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setReactOpen(false);
                setMenuOpen((v) => !v);
              }}
              aria-label="More message actions"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
