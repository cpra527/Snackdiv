import { useRef, useState } from 'react';
import { X } from 'lucide-react';

interface TagInputProps {
  label?: string;
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  maxTags?: number;
  maxTagLength?: number;
}

export function TagInput({
  label,
  tags,
  onChange,
  placeholder = 'Type a tag and press Space or Enter…',
  maxTags = 12,
  maxTagLength = 32,
}: TagInputProps) {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const commitTokens = (raw: string) => {
    const parts = raw
      .split(/[\s,]+/)
      .map((s) => s.trim().slice(0, maxTagLength))
      .filter(Boolean);
    if (parts.length === 0) return;

    const existingLower = new Set(tags.map((t) => t.toLowerCase()));
    const next = [...tags];
    for (const part of parts) {
      if (next.length >= maxTags) break;
      const lower = part.toLowerCase();
      if (existingLower.has(lower)) continue;
      existingLower.add(lower);
      next.push(part);
    }
    if (next.length !== tags.length) {
      onChange(next);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === ',') {
      if (input.trim().length > 0) {
        e.preventDefault();
        commitTokens(input);
        setInput('');
      } else if (e.key === ' ') {
        e.preventDefault();
      }
      return;
    }
    if (e.key === 'Backspace' && input.length === 0 && tags.length > 0) {
      e.preventDefault();
      onChange(tags.slice(0, -1));
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    // Handle mobile keyboards that insert trailing spaces or commas without firing keydown Space
    if (/[\s,]$/.test(val)) {
      if (val.trim().length > 0) {
        commitTokens(val);
      }
      setInput('');
      return;
    }
    if (val.includes(' ') || val.includes(',')) {
      commitTokens(val);
      setInput('');
      return;
    }
    setInput(val);
  };

  const handleBlur = () => {
    if (input.trim().length > 0) {
      commitTokens(input);
      setInput('');
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (pasted && /[\s,]/.test(pasted)) {
      e.preventDefault();
      commitTokens(pasted);
      setInput('');
    }
  };

  return (
    <div>
      {label && (
        <div className="mb-1.5 flex items-center justify-between">
          <label className="text-[11.5px] font-medium text-[#A1A1AA]">{label}</label>
          <span className="text-[11px] text-[#71717A] tabular-nums">
            {tags.length}/{maxTags}
          </span>
        </div>
      )}
      <div
        onClick={() => inputRef.current?.focus()}
        className="flex min-h-[42px] cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-[#202020] bg-[#0A0A0A] px-2.5 py-1.5 transition-colors focus-within:border-[#2563EB]"
      >
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-md border border-[#2563EB]/40 bg-[#2563EB]/15 px-2 py-0.5 text-[12px] font-medium text-white"
          >
            <span>{tag}</span>
            <button
              type="button"
              aria-label={`Remove tag ${tag}`}
              onClick={(e) => {
                e.stopPropagation();
                onChange(tags.filter((t) => t !== tag));
              }}
              className="text-[#93C5FD] transition-colors hover:text-white"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        {tags.length < maxTags && (
          <input
            ref={inputRef}
            type="text"
            value={input}
            enterKeyHint="done"
            autoCapitalize="none"
            autoCorrect="off"
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
            onPaste={handlePaste}
            placeholder={tags.length === 0 ? placeholder : 'Add tag…'}
            className="min-w-[110px] flex-1 bg-transparent py-1 text-[12.5px] text-white placeholder:text-[#71717A] focus:outline-none"
          />
        )}
      </div>
      <p className="mt-1 text-[10.5px] text-[#71717A]">
        Press Enter or Space to create a tag chip
      </p>
    </div>
  );
}
