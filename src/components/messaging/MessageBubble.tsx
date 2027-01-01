import { useState, useRef, useEffect } from 'react';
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

interface MessageBubbleProps {
  message: ChatMessageView;
  isOutgoing: boolean;
  isGroup: boolean;
  showSenderName: boolean;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  highlighted: boolean;
  selectMode: boolean;
  selected: boolean;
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

export function MessageBubble({
  message,
  isOutgoing,
  isGroup,
  showSenderName,
  isFirstInGroup,
  isLastInGroup,
  highlighted,
  selectMode,
  selected,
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
}: MessageBubbleProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [reactOpen, setReactOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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
        <span className="rounded-lg border border-white/[0.1] bg-[#000000] px-3 py-1 text-center text-[11px] text-[#A1A1AA]">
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

  // Bubble corner radius tuned for grouped threads
  const cornerClasses = isOutgoing
    ? `rounded-2xl ${!isFirstInGroup ? 'rounded-tr-md' : ''} ${!isLastInGroup ? 'rounded-br-md' : ''}`
    : `rounded-2xl ${!isFirstInGroup ? 'rounded-tl-md' : ''} ${!isLastInGroup ? 'rounded-bl-md' : ''}`;

  // EXACT MANDATORY BUBBLE COLORS:
  // Outgoing: solid #0442E7 (no gradient), white text.
  // Incoming: solid #000000 with subtle hairline border (never gray fill).
  const bubbleSurface = isOutgoing
    ? 'bg-[#0442E7] text-white'
    : 'bg-[#000000] text-[#F4F4F5] border border-white/[0.12]';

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
      } ${highlighted ? 'rounded-xl bg-[#0442E7]/15 py-1 transition-colors duration-700' : ''}`}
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
        {selectMode && (
          <input
            type="checkbox"
            checked={selected}
            onChange={() => onToggleSelect(message.id)}
            aria-label="Select message"
            className="mb-2 h-4 w-4 shrink-0 cursor-pointer accent-[#0442E7]"
          />
        )}

        <div className="relative min-w-0">
          <div
            onClick={selectMode ? () => onToggleSelect(message.id) : undefined}
            className={`${bubbleSurface} ${cornerClasses} px-3.5 py-2 text-[14px] leading-relaxed ${
              message.deletedForEveryone ? 'opacity-70 italic' : ''
            } ${selectMode ? 'cursor-pointer' : ''} ${
              selected ? 'ring-2 ring-white' : ''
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
                        ? 'border-white/25 bg-black/25 hover:bg-black/35'
                        : 'border-white/[0.12] bg-[#080808] hover:bg-white/[0.04]'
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

          {reactOpen && !message.deletedForEveryone && (
            <div
              className={`absolute bottom-full z-30 mb-1.5 flex items-center gap-0.5 rounded-xl border border-white/[0.14] bg-[#000000] p-1 shadow-xl ${
                isOutgoing ? 'right-0' : 'left-0'
              }`}
              role="menu"
              aria-label="Pick a reaction"
            >
              {ALLOWED_REACTION_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    onReact(message.id, emoji);
                    setReactOpen(false);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-base transition hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  aria-label={`React with ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {menuOpen && (
            <div
              className={`absolute bottom-full z-30 mb-1.5 w-48 overflow-hidden rounded-xl border border-white/[0.14] bg-[#000000] py-1 text-xs text-white shadow-2xl ${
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
                  onToggleSelect(message.id);
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-white/[0.08]"
              >
                <Check className="h-3.5 w-3.5 text-[#A1A1AA]" />
                Select
              </button>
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
              {message.canDeleteForEveryone && !message.deletedForEveryone && (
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
            </div>
          )}
        </div>

        {/* Hover / focus quick actions */}
        {!selectMode && message.deliveryStatus !== 'sending' && (
          <div
            className={`mb-0.5 flex shrink-0 items-center gap-0.5 transition-opacity ${
              menuOpen || reactOpen ? 'opacity-100' : 'opacity-60 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100'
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
