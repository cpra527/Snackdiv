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
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
            r.reactedByMe
              ? 'border-[#7C3AED] bg-[#7C3AED]/20 text-white'
              : 'border-white/[0.14] bg-[#090811] text-[#E4E4E7] hover:bg-white/[0.08]'
          }`}
        >
          <span>{r.emoji}</span>
          <span className="tabular-nums text-[11px] text-[#A1A1AA]">{r.count}</span>
        </button>
      ))}
    </div>
  );
}
