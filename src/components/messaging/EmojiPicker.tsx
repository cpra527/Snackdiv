import { ALLOWED_REACTION_EMOJIS } from '../../types/messaging';

const COMPOSER_EMOJIS = [
  ...ALLOWED_REACTION_EMOJIS,
  '😀', '😅', '😍', '🤝', '🙏', '✨', '💯', '✅', '🎯', '⚡', '💬', '📌',
];

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
  onClose: () => void;
}

export function EmojiPicker({ onSelect, onClose }: EmojiPickerProps) {
  return (
    <div
      className="w-64 rounded-2xl border border-white/[0.14] bg-[#000000] p-2.5 shadow-2xl"
      role="dialog"
      aria-label="Emoji picker"
    >
      <div className="mb-1.5 flex items-center justify-between px-1">
        <span className="text-[11px] font-medium text-[#BDBDBD]">Insert emoji</span>
        <button
          type="button"
          onClick={onClose}
          className="text-[11px] text-[#BDBDBD] hover:text-white"
        >
          Close
        </button>
      </div>
      <div className="grid grid-cols-6 gap-1">
        {COMPOSER_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onSelect(emoji)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-lg transition hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
