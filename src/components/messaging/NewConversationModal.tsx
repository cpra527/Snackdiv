import { useEffect, useState } from 'react';
import { Check, Link2, Loader2, Search, Users, X } from 'lucide-react';
import type { MessagingDirectoryUser } from '../../types/messaging';
import { getInitials } from './formatters';

export type NewConversationTab = 'direct' | 'group' | 'invite';

interface NewConversationModalProps {
  initialTab?: NewConversationTab;
  onClose: () => void;
  onSearchUsers: (q: string) => Promise<MessagingDirectoryUser[]>;
  onCreateDirect: (user: MessagingDirectoryUser) => Promise<{ ok: boolean; error?: string }>;
  onCreateGroup: (payload: {
    title: string;
    description: string;
    participantIds: string[];
  }) => Promise<{ ok: boolean; error?: string }>;
  onJoinInvite: (inviteCode: string) => Promise<{ ok: boolean; error?: string }>;
}

export function NewConversationModal({
  initialTab = 'direct',
  onClose,
  onSearchUsers,
  onCreateDirect,
  onCreateGroup,
  onJoinInvite,
}: NewConversationModalProps) {
  const [tab, setTab] = useState<NewConversationTab>(initialTab);
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<MessagingDirectoryUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (tab === 'invite') return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoadingUsers(true);
      const list = await onSearchUsers(query.trim());
      if (active) {
        setUsers(list);
        setLoadingUsers(false);
      }
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, tab, onSearchUsers]);

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleStartDirect = async (user: MessagingDirectoryUser) => {
    setError(null);
    setSubmitting(true);
    const res = await onCreateDirect(user);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Could not open conversation.');
      return;
    }
    onClose();
  };

  const handleCreateGroup = async () => {
    setError(null);
    if (groupTitle.trim().length < 2) {
      setError('Enter a group name (at least 2 characters).');
      return;
    }
    if (selectedIds.length === 0) {
      setError('Select at least one member for the group.');
      return;
    }
    setSubmitting(true);
    const res = await onCreateGroup({
      title: groupTitle.trim(),
      description: groupDesc.trim(),
      participantIds: selectedIds,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Could not create group.');
      return;
    }
    onClose();
  };

  const handleJoinInvite = async () => {
    setError(null);
    if (!inviteCode.trim()) {
      setError('Enter an invite code.');
      return;
    }
    setSubmitting(true);
    const res = await onJoinInvite(inviteCode.trim());
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Invite code is invalid or disabled.');
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Start conversation"
    >
      <div className="flex max-h-[86vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/[0.14] bg-[#000000] text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.1] px-4 py-3.5">
          <h2 className="text-base font-semibold">
            {tab === 'direct' ? 'New message' : tab === 'group' ? 'New group' : 'Join group'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#BDBDBD] hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-white/[0.08] px-4 py-2.5">
          {(
            [
              { id: 'direct', label: 'Direct' },
              { id: 'group', label: 'New group' },
              { id: 'invite', label: 'Invite code' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setError(null);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                tab === t.id
                  ? 'bg-[#245BFF] text-white'
                  : 'text-[#BDBDBD] hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="border-b border-[#E50045]/20 bg-[#E50045]/10 px-4 py-2 text-xs text-[#E50045]">
            {error}
          </div>
        )}

        {tab === 'invite' ? (
          <div className="space-y-4 p-4">
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.12] bg-[#000000] px-3 py-2.5 focus-within:border-[#245BFF]">
              <Link2 className="h-4 w-4 text-[#BDBDBD]" />
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="Paste group invite code..."
                className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-[#BDBDBD] focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleJoinInvite()}
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#245BFF] text-sm font-medium text-white transition hover:bg-[#245BFF]/90 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Join group'}
            </button>
          </div>
        ) : (
          <>
            {tab === 'group' && (
              <div className="space-y-2.5 border-b border-white/[0.08] p-4">
                <input
                  type="text"
                  value={groupTitle}
                  onChange={(e) => setGroupTitle(e.target.value.slice(0, 80))}
                  placeholder="Group name"
                  className="w-full rounded-xl border border-white/[0.12] bg-[#000000] px-3 py-2.5 text-sm text-white placeholder-[#BDBDBD] focus:border-[#245BFF] focus:outline-none"
                />
                <input
                  type="text"
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value.slice(0, 300))}
                  placeholder="Optional description"
                  className="w-full rounded-xl border border-white/[0.12] bg-[#000000] px-3 py-2 text-xs text-white placeholder-[#BDBDBD] focus:border-[#245BFF] focus:outline-none"
                />
              </div>
            )}

            <div className="px-4 py-2.5">
              <div className="flex items-center gap-2 rounded-xl border border-white/[0.12] bg-[#000000] px-3 py-2 focus-within:border-[#245BFF]">
                <Search className="h-4 w-4 shrink-0 text-[#BDBDBD]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Find people by name or @username..."
                  className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-[#BDBDBD] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-2 pb-3">
              {loadingUsers ? (
                <div className="flex items-center justify-center py-8 text-xs text-[#BDBDBD]">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Searching directory...
                </div>
              ) : users.length === 0 ? (
                <div className="px-4 py-10 text-center text-xs text-[#BDBDBD]">
                  {query.trim() ? 'No matching users found.' : 'No other Tressle accounts available yet.'}
                </div>
              ) : (
                <div className="space-y-1">
                  {users.map((u) => {
                    const isSelected = selectedIds.includes(u.userId);
                    return (
                      <button
                        key={u.userId}
                        type="button"
                        disabled={submitting || (tab === 'direct' && !u.canMessage)}
                        onClick={() =>
                          tab === 'direct'
                            ? void handleStartDirect(u)
                            : toggleSelected(u.userId)
                        }
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/[0.06] disabled:opacity-45"
                      >
                        <div className="relative h-9 w-9 shrink-0">
                          {u.avatarUrl ? (
                            <img
                              src={u.avatarUrl}
                              alt={u.displayName}
                              className="h-9 w-9 rounded-full border border-white/[0.12] object-cover"
                            />
                          ) : (
                            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.12] bg-[#000000] text-xs font-semibold text-white">
                              {getInitials(u.displayName)}
                            </div>
                          )}
                          {u.isOnline === true && (
                            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#000000] bg-[#79D900]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-white">
                            {u.displayName}
                          </div>
                          <div className="truncate text-xs text-[#BDBDBD]">
                            @{u.displayUsername || u.username}
                            {!u.canMessage && tab === 'direct' ? ' · Messages restricted' : ''}
                          </div>
                        </div>
                        {tab === 'group' && (
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                              isSelected
                                ? 'border-[#245BFF] bg-[#245BFF] text-white'
                                : 'border-white/[0.2]'
                            }`}
                          >
                            {isSelected && <Check className="h-3.5 w-3.5" />}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {tab === 'group' && (
              <div className="border-t border-white/[0.08] p-4">
                <button
                  type="button"
                  disabled={submitting || selectedIds.length === 0 || groupTitle.trim().length < 2}
                  onClick={() => void handleCreateGroup()}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#245BFF] text-sm font-medium text-white transition hover:bg-[#245BFF]/90 disabled:opacity-45"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Users className="h-4 w-4" />
                      Create group ({selectedIds.length})
                    </>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
