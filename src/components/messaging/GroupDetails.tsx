import { useState } from 'react';
import {
  Copy,
  Flag,
  LogOut,
  RefreshCw,
  Shield,
  ShieldOff,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  ConversationMemberRole,
  ConversationNotificationLevel,
  ConversationView,
  MessagingDirectoryUser,
} from '../../types/messaging';
import { getInitials } from './formatters';

interface GroupDetailsProps {
  conversation: ConversationView;
  currentUserId: string;
  onClose: () => void;
  onUpdateConversation: (patch: {
    title?: string;
    description?: string;
    inviteEnabled?: boolean;
    rotateInviteCode?: boolean;
    notificationLevel?: ConversationNotificationLevel;
    deleteLocally?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSearchUsers: (q: string) => Promise<MessagingDirectoryUser[]>;
  onAddMembers: (userIds: string[]) => Promise<{ ok: boolean; error?: string }>;
  onUpdateRole: (targetUserId: string, role: ConversationMemberRole) => Promise<{ ok: boolean; error?: string }>;
  onRemoveOrLeave: (targetUserId: string | 'me') => Promise<{ ok: boolean; error?: string }>;
  onReportConversation: () => void;
  onViewProfile?: (username: string) => void;
}

export function GroupDetails({
  conversation,
  currentUserId,
  onClose,
  onUpdateConversation,
  onSearchUsers,
  onAddMembers,
  onUpdateRole,
  onRemoveOrLeave,
  onReportConversation,
  onViewProfile,
}: GroupDetailsProps) {
  const isGroup = conversation.type === 'group';
  const canManage = isGroup && (conversation.myRole === 'owner' || conversation.myRole === 'admin');

  const [title, setTitle] = useState(conversation.title);
  const [description, setDescription] = useState(conversation.description);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [addQuery, setAddQuery] = useState('');
  const [candidates, setCandidates] = useState<MessagingDirectoryUser[]>([]);
  const [searchingAdd, setSearchingAdd] = useState(false);

  const existingMemberIds = new Set(conversation.members.map((m) => m.userId));

  const handleSaveDetails = async () => {
    setError(null);
    setSaving(true);
    const res = await onUpdateConversation({
      title: title.trim(),
      description: description.trim(),
    });
    setSaving(false);
    if (!res.ok) setError(res.error || 'Could not save changes.');
  };

  const handleSearchAdd = async (q: string) => {
    setAddQuery(q);
    if (!q.trim()) {
      setCandidates([]);
      return;
    }
    setSearchingAdd(true);
    const list = await onSearchUsers(q.trim());
    setCandidates(list.filter((u) => !existingMemberIds.has(u.userId)));
    setSearchingAdd(false);
  };

  const handleCopyInvite = () => {
    if (!conversation.inviteCode) return;
    void navigator.clipboard?.writeText(conversation.inviteCode).then(() => {
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 1500);
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-label={isGroup ? 'Group details' : 'Conversation details'}
    >
      <div className="flex h-full w-full max-w-sm flex-col border-l border-white/[0.12] bg-[#000000] text-white shadow-2xl">
        <div className="flex h-[64px] shrink-0 items-center justify-between border-b border-white/[0.08] px-4">
          <h2 className="text-base font-semibold">
            {isGroup ? 'Group details' : 'Conversation info'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#BDBDBD] hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {error && (
            <div className="rounded-xl border border-[#BDBDBD]/30 bg-[#BDBDBD]/10 px-3 py-2 text-xs text-[#BDBDBD]">
              {error}
            </div>
          )}

          {/* Identity summary */}
          <div className="flex flex-col items-center text-center">
            {conversation.avatarUrl ? (
              <img
                src={conversation.avatarUrl}
                alt={conversation.title}
                className="h-16 w-16 rounded-full border border-white/[0.14] object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full border border-white/[0.14] bg-[#000000] text-lg font-semibold">
                {isGroup ? <Users className="h-6 w-6 text-[#BDBDBD]" /> : getInitials(conversation.title)}
              </div>
            )}
            <h3 className="mt-3 text-base font-semibold">{conversation.title}</h3>
            {!isGroup && conversation.directPeer && (
              <div className="mt-0.5 text-xs text-[#BDBDBD]">
                @{conversation.directPeer.displayUsername || conversation.directPeer.username}
              </div>
            )}
            {!isGroup && conversation.directPeer && onViewProfile && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewProfile(conversation.directPeer!.username);
                }}
                className="mt-3 rounded-xl border border-white/[0.14] px-4 py-1.5 text-xs font-medium text-white hover:bg-white/[0.06]"
              >
                View profile
              </button>
            )}
          </div>

          {/* Group editable info */}
          {canManage && (
            <div className="space-y-2.5 rounded-2xl border border-white/[0.1] bg-[#000000] p-3.5">
              <div className="text-xs font-semibold text-[#BDBDBD]">Edit group</div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value.slice(0, 80))}
                placeholder="Group name"
                className="w-full rounded-xl border border-white/[0.12] bg-[#000000] px-3 py-2 text-sm text-white focus:border-[#BDBDBD] focus:outline-none"
              />
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value.slice(0, 300))}
                placeholder="Description"
                className="w-full resize-none rounded-xl border border-white/[0.12] bg-[#000000] px-3 py-2 text-xs text-white focus:border-[#BDBDBD] focus:outline-none"
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveDetails()}
                className="w-full rounded-xl bg-[#BDBDBD] py-2 text-xs font-medium text-[#000000] hover:bg-[#BDBDBD]/90 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          )}

          {/* Notification level */}
          <div className="rounded-2xl border border-white/[0.1] bg-[#000000] p-3.5">
            <div className="mb-2 text-xs font-semibold text-[#BDBDBD]">Notifications</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['all', 'mentions', 'mute'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => void onUpdateConversation({ notificationLevel: lvl })}
                  className={`rounded-lg py-2 text-xs font-medium capitalize transition ${
                    conversation.notificationLevel === lvl
                      ? 'bg-[#BDBDBD] text-[#000000]'
                      : 'border border-white/[0.1] bg-[#000000] text-[#BDBDBD] hover:text-white'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          {/* Group invite link */}
          {canManage && (
            <div className="space-y-2.5 rounded-2xl border border-white/[0.1] bg-[#000000] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#BDBDBD]">Invite code</span>
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateConversation({ inviteEnabled: !conversation.inviteCode })
                  }
                  className="text-xs font-medium text-[#BDBDBD] hover:underline"
                >
                  {conversation.inviteCode ? 'Disable' : 'Enable'}
                </button>
              </div>
              {conversation.inviteCode && (
                <div className="flex items-center gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-lg border border-white/[0.1] bg-[#000000] px-2.5 py-2 text-xs text-white">
                    {conversation.inviteCode}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    aria-label="Copy invite code"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.12] bg-[#000000] hover:bg-white/[0.08]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onUpdateConversation({ rotateInviteCode: true })}
                    aria-label="Rotate invite code"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.12] bg-[#000000] hover:bg-white/[0.08]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              {copiedInvite && <p className="text-[11px] text-[#BDBDBD]">Invite code copied.</p>}
            </div>
          )}

          {/* Group member list */}
          {isGroup && (
            <div className="space-y-2.5 rounded-2xl border border-white/[0.1] bg-[#000000] p-3.5">
              <div className="text-xs font-semibold text-[#BDBDBD]">
                Members ({conversation.members.length})
              </div>

              {canManage && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 rounded-xl border border-white/[0.12] bg-[#000000] px-2.5 py-1.5">
                    <UserPlus className="h-3.5 w-3.5 text-[#BDBDBD]" />
                    <input
                      type="text"
                      value={addQuery}
                      onChange={(e) => void handleSearchAdd(e.target.value)}
                      placeholder="Add member by name..."
                      className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder-[#BDBDBD] focus:outline-none"
                    />
                  </div>
                  {!searchingAdd && candidates.length > 0 && (
                    <div className="space-y-1 rounded-xl border border-white/[0.1] bg-[#000000] p-1">
                      {candidates.slice(0, 5).map((u) => (
                        <button
                          key={u.userId}
                          type="button"
                          onClick={async () => {
                            const res = await onAddMembers([u.userId]);
                            if (!res.ok) setError(res.error || 'Could not add member.');
                            setAddQuery('');
                            setCandidates([]);
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/[0.08]"
                        >
                          <span className="truncate">{u.displayName}</span>
                          <span className="text-[#BDBDBD]">Add</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="divide-y divide-white/[0.06]">
                {conversation.members.map((m) => {
                  const isMe = m.userId === currentUserId;
                  const canPromote = conversation.myRole === 'owner' && !isMe && m.role !== 'owner';
                  const canRemove =
                    !isMe &&
                    ((conversation.myRole === 'owner' && m.role !== 'owner') ||
                      (conversation.myRole === 'admin' && m.role === 'member'));
                  return (
                    <div key={m.userId} className="flex items-center justify-between gap-2 py-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        {m.avatarUrl ? (
                          <img
                            src={m.avatarUrl}
                            alt={m.displayName}
                            className="h-8 w-8 rounded-full border border-white/[0.12] object-cover"
                          />
                        ) : (
                          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.12] bg-[#000000] text-[11px] font-semibold">
                            {getInitials(m.displayName)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-white">
                            {m.displayName}
                            {isMe ? ' (you)' : ''}
                          </div>
                          <div className="text-[10px] capitalize text-[#BDBDBD]">{m.role}</div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {canPromote && (
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateRole(m.userId, m.role === 'admin' ? 'member' : 'admin')
                            }
                            aria-label={m.role === 'admin' ? 'Demote to member' : 'Promote to admin'}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#BDBDBD] hover:bg-white/[0.08] hover:text-white"
                          >
                            {m.role === 'admin' ? (
                              <ShieldOff className="h-3.5 w-3.5" />
                            ) : (
                              <Shield className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                        {canRemove && (
                          <button
                            type="button"
                            onClick={() => void onRemoveOrLeave(m.userId)}
                            aria-label={`Remove ${m.displayName}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#BDBDBD] hover:bg-[#BDBDBD]/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Safety & lifecycle actions */}
          <div className="space-y-2 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              onClick={onReportConversation}
              className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl border border-white/[0.1] bg-[#000000] px-3.5 text-xs font-medium text-[#BDBDBD] hover:bg-[#BDBDBD]/10"
            >
              <Flag className="h-4 w-4" />
              Report conversation
            </button>
            {isGroup && (
              <button
                type="button"
                onClick={async () => {
                  await onRemoveOrLeave('me');
                  onClose();
                }}
                className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl border border-white/[0.1] bg-[#000000] px-3.5 text-xs font-medium text-[#BDBDBD] hover:bg-[#BDBDBD]/10"
              >
                <LogOut className="h-4 w-4" />
                Leave group
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await onUpdateConversation({ deleteLocally: true });
                onClose();
              }}
              className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl border border-white/[0.1] bg-[#000000] px-3.5 text-xs font-medium text-[#BDBDBD] hover:bg-white/[0.06] hover:text-white"
            >
              <Trash2 className="h-4 w-4" />
              Clear chat from my inbox
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
