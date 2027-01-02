import { X } from 'lucide-react';
import type { MessageReplySnippet } from '../../types/messaging';

interface ReplyPreviewProps {
  reply: MessageReplySnippet;
  variant: 'bubble-outgoing' | 'bubble-incoming' | 'composer';
  onJump?: () => void;
  onCancel?: () => void;
}

export function ReplyPreview({ reply, variant, onJump, onCancel }: ReplyPreviewProps) {
  const summary = reply.deletedForEveryone
    ? 'Message deleted'
    : reply.body.trim()
    ? reply.body.trim()
    : reply.hasAttachments
    ? 'Attachment'
    : 'Message';

  if (variant === 'composer') {
    return (
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.1] bg-[#090811] px-4 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium text-[#C4B5FD]">
            Replying to {reply.senderName}
          </div>
          <div className="truncate text-xs text-[#A1A1AA]">{summary}</div>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel reply"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#A1A1AA] transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    );
  }

  const isOut = variant === 'bubble-outgoing';
  return (
    <button
      type="button"
      onClick={onJump}
      className={`mb-1.5 block w-full rounded-lg px-2.5 py-1.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
        isOut
          ? 'bg-black/25 hover:bg-black/35 text-white/90'
          : 'border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.08] text-white/90'
      }`}
    >
      <div className={`text-[11px] font-semibold ${isOut ? 'text-white/90' : 'text-[#C4B5FD]'}`}>
        {reply.senderName}
      </div>
      <div className="line-clamp-1 text-xs text-white/75">{summary}</div>
    </button>
  );
}
