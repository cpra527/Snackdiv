import React from 'react';

interface RichPostTextProps {
  text: string;
  onHashtagClick?: (tag: string) => void;
  onMentionClick?: (username: string) => void;
  className?: string;
}

const TOKEN_RE = /(https?:\/\/[^\s<>"']+|#[a-zA-Z0-9_]{2,32}|@[a-zA-Z0-9_.-]{2,40})/g;

export function RichPostText({
  text,
  onHashtagClick,
  onMentionClick,
  className = 'text-[14.5px] leading-[1.52] text-[#FFFFFF] whitespace-pre-wrap break-words',
}: RichPostTextProps) {
  if (!text) return null;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;
  const re = new RegExp(TOKEN_RE.source, 'g');

  while ((match = re.exec(text)) !== null) {
    const start = match.index;
    const token = match[0];

    if ((token.startsWith('@') || token.startsWith('#')) && start > 0) {
      const prev = text[start - 1];
      if (/[a-zA-Z0-9_]/.test(prev)) {
        continue;
      }
    }

    if (start > lastIndex) {
      nodes.push(text.slice(lastIndex, start));
    }

    if (token.startsWith('http://') || token.startsWith('https://')) {
      const cleaned = token.replace(/[.,;:!?)]+$/, '');
      const trailing = token.slice(cleaned.length);
      let isSafe = false;
      try {
        const parsed = new URL(cleaned);
        isSafe = parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        isSafe = false;
      }
      if (isSafe) {
        nodes.push(
          <a
            key={`lnk-${keyIdx++}`}
            href={cleaned}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="font-medium text-[#BDBDBD] underline decoration-[#383838] underline-offset-2 transition-colors hover:text-[#FFFFFF]"
          >
            {cleaned}
          </a>
        );
      } else {
        nodes.push(cleaned);
      }
      if (trailing) nodes.push(trailing);
    } else if (token.startsWith('#')) {
      const tag = token.slice(1).toLowerCase();
      nodes.push(
        <button
          key={`tag-${keyIdx++}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onHashtagClick?.(tag);
          }}
          className="cursor-pointer font-semibold text-[#FFFFFF] underline decoration-[#383838] underline-offset-2 transition-colors hover:text-[#BDBDBD]"
        >
          {token}
        </button>
      );
    } else if (token.startsWith('@')) {
      const username = token.slice(1);
      nodes.push(
        <button
          key={`men-${keyIdx++}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onMentionClick?.(username);
          }}
          className="cursor-pointer font-semibold text-[#BDBDBD] transition-colors hover:text-[#FFFFFF]"
        >
          {token}
        </button>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = start + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return <p className={className}>{nodes}</p>;
}
