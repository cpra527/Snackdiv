import type { MessageReactionSummary } from '../../types/messaging';

interface ReactionBarProps {
  reactions: MessageReactionSummary[];
  align: 'right' | 'left';
  onToggle: (emoji: string) => void;
}

export function ReactionBar({ reactions, align, onToggle }: ReactionBarProps) {
  if (!reactions || reactions.length === 0) return null;
  return (
    <div
      className={`mt-1 flex flex-wrap gap-1 ${
        align === 'right' ? 'justify-end' : 'justify-start'
      }`}
    >
      {reactions.map((r) => (
        <button
          key={r.emoji}
          type="button"
          onClick={() => onToggle(r.emoji)}
          aria-pressed={r.reactedByMe}
          aria-label={`React with ${r.emoji}, ${r.count}`}
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs transition focus-visible:outline-none ${
            r.reactedByMe
              ? 'bg-[#245BFF] text-[#FFFFFF]'
              : 'bg-[#151515] text-[#FFFFFF] hover:bg-[#242424]'
          }`}
        >
          <span>{r.emoji}</span>
          <span
            className={`tabular-nums text-[11px] ${
              r.reactedByMe ? 'text-[#FFFFFF]/90' : 'text-[#BDBDBD]'
            }`}
          >
            {r.count}
          </span>
        </button>
      ))}
    </div>
  );
}
