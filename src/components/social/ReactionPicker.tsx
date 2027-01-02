import { POST_REACTIONS, type PostReactionKey, type PostReactionSummary } from '../../types/posts';

interface ReactionPickerProps {
  myReaction: PostReactionKey | null;
  onSelect: (key: PostReactionKey) => void;
  onClose?: () => void;
}

export function ReactionPicker({ myReaction, onSelect, onClose }: ReactionPickerProps) {
  return (
    <div
      role="dialog"
      aria-label="Choose a reaction"
      className="flex flex-wrap items-center gap-1 rounded-2xl bg-[#242424] p-1.5"
      onClick={(e) => e.stopPropagation()}
    >
      {POST_REACTIONS.map((def) => {
        const active = myReaction === def.key;
        return (
          <button
            key={def.key}
            type="button"
            onClick={() => {
              onSelect(def.key);
              onClose?.();
            }}
            title={def.label}
            aria-label={`${def.label} reaction`}
            className={`flex cursor-pointer items-center gap-1 rounded-xl px-2 py-1 text-[12px] font-semibold transition-colors ${
              active
                ? 'bg-[#FF8A00] text-[#000000]'
                : 'bg-[#151515] text-[#FFFFFF] hover:bg-[#383838]'
            }`}
          >
            <span className="text-[14px] leading-none">{def.emoji}</span>
            <span className="hidden sm:inline">{def.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface ReactionSummaryBarProps {
  reactions: PostReactionSummary[];
  onToggleReaction: (key: PostReactionKey) => void;
}

export function ReactionSummaryBar({ reactions, onToggleReaction }: ReactionSummaryBarProps) {
  if (!reactions || reactions.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {reactions.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleReaction(item.key);
          }}
          title={`${item.label} (${item.count})`}
          className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-semibold transition-colors ${
            item.reactedByMe
              ? 'bg-[#FF8A00] text-[#000000]'
              : 'bg-[#242424] text-[#FFFFFF] hover:bg-[#383838]'
          }`}
        >
          <span>{item.emoji}</span>
          <span>{item.count}</span>
        </button>
      ))}
    </div>
  );
}
