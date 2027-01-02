import { useState } from 'react';
import { Forward, Users, X } from 'lucide-react';
import type { ConversationView } from '../../types/messaging';
import { getInitials } from './formatters';

interface ForwardModalProps {
  conversations: ConversationView[];
  onSelectTarget: (conversationId: string) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

export function ForwardModal({ conversations, onSelectTarget, onClose }: ForwardModalProps) {
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sendable = conversations.filter((c) => c.canSend);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Forward message"
    >
      <div className="flex max-h-[80vh] w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-white/[0.14] bg-[#000000] text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.1] px-4 py-3.5">
          <div className="flex items-center gap-2">
            <Forward className="h-4 w-4 text-[#FFFFFF]" />
            <h2 className="text-base font-semibold">Forward to...</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close forward modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#BDBDBD] hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="border-b border-[#BDBDBD]/20 bg-[#BDBDBD]/10 px-4 py-2 text-xs text-[#BDBDBD]">
            {error}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-2">
          {sendable.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-[#BDBDBD]">
              No other conversations available to forward to.
            </div>
          ) : (
            <div className="space-y-1">
              {sendable.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={submittingId !== null}
                  onClick={async () => {
                    setError(null);
                    setSubmittingId(c.id);
                    const res = await onSelectTarget(c.id);
                    setSubmittingId(null);
                    if (!res.ok) {
                      setError(res.error || 'Could not forward message.');
                      return;
                    }
                    onClose();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/[0.06] disabled:opacity-50"
                >
                  {c.avatarUrl ? (
                    <img
                      src={c.avatarUrl}
                      alt={c.title}
                      className="h-9 w-9 rounded-full border border-white/[0.12] object-cover"
                    />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.12] bg-[#000000] text-xs font-semibold">
                      {c.type === 'group' ? <Users className="h-4 w-4 text-[#BDBDBD]" /> : getInitials(c.title)}
                    </div>
                  )}
                  <span className="truncate text-sm font-medium text-white">{c.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
