import { useEffect, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import type { MessageSearchHit } from '../../types/messaging';
import { formatConversationTimestamp, renderHighlightedText } from './formatters';

interface MessageSearchProps {
  conversationId?: string;
  title?: string;
  onSearch: (params: {
    q: string;
    conversationId?: string;
    offset?: number;
  }) => Promise<{ results: MessageSearchHit[]; hasMore: boolean; error?: string }>;
  onJumpToHit: (hit: MessageSearchHit) => void;
  onClose: () => void;
}

export function MessageSearch({
  conversationId,
  title,
  onSearch,
  onJumpToHit,
  onClose,
}: MessageSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MessageSearchHit[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setHasMore(false);
      setSearched(false);
      setError(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      const out = await onSearch({ q: trimmed, conversationId, offset: 0 });
      setLoading(false);
      setSearched(true);
      if (out.error) {
        setError(out.error);
      } else {
        setResults(out.results);
        setHasMore(out.hasMore);
      }
    }, 260);
    return () => window.clearTimeout(timer);
  }, [query, conversationId, onSearch]);

  const loadMore = async () => {
    const trimmed = query.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    const out = await onSearch({ q: trimmed, conversationId, offset: results.length });
    setLoading(false);
    if (!out.error) {
      setResults((prev) => [...prev, ...out.results]);
      setHasMore(out.hasMore);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/80 px-4 pt-14"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Search messages'}
    >
      <div className="flex max-h-[80vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/[0.14] bg-[#000000] text-white shadow-2xl">
        <div className="flex items-center gap-2 border-b border-white/[0.1] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[#BDBDBD]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={conversationId ? 'Search in this conversation...' : 'Search all your messages...'}
            className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-[#BDBDBD] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#BDBDBD] hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {loading && results.length === 0 && (
            <div className="flex items-center justify-center py-10 text-xs text-[#BDBDBD]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Searching...
            </div>
          )}

          {error && <div className="px-3 py-6 text-center text-xs text-[#BDBDBD]">{error}</div>}

          {!loading && !error && !searched && (
            <div className="px-4 py-10 text-center text-xs text-[#BDBDBD]">
              Type a keyword to search authorized message history.
            </div>
          )}

          {!loading && !error && searched && results.length === 0 && (
            <div className="px-4 py-10 text-center text-sm text-[#BDBDBD]">
              No matching results
            </div>
          )}

          <div className="space-y-1">
            {results.map((hit) => (
              <button
                key={hit.messageId}
                type="button"
                onClick={() => {
                  onJumpToHit(hit);
                  onClose();
                }}
                className="block w-full rounded-xl px-3 py-2.5 text-left transition hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-semibold text-white">
                    {conversationId ? hit.senderName : hit.conversationTitle}
                  </span>
                  <span className="shrink-0 tabular-nums text-[11px] text-[#BDBDBD]">
                    {formatConversationTimestamp(hit.createdAt)}
                  </span>
                </div>
                {!conversationId && (
                  <div className="text-[11px] text-[#FFFFFF]">{hit.senderName}</div>
                )}
                <p className="mt-0.5 line-clamp-2 text-xs text-[#BDBDBD]">
                  {renderHighlightedText(hit.body, query)}
                </p>
              </button>
            ))}
          </div>

          {hasMore && (
            <div className="py-2 text-center">
              <button
                type="button"
                onClick={() => void loadMore()}
                disabled={loading}
                className="rounded-lg border border-white/[0.12] px-3 py-1.5 text-xs text-[#BDBDBD] hover:text-white"
              >
                {loading ? 'Loading...' : 'Load more'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
