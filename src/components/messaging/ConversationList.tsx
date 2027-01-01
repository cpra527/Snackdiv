import {
  Bell,
  Search,
  Settings,
  SquarePen,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import type { ConversationView } from '../../types/messaging';
import type { InboxFilter } from '../../contexts/MessagingContext';
import { ConversationRow } from './ConversationRow';
import { EmptyState } from './EmptyState';

interface ConversationListProps {
  conversations: ConversationView[];
  currentUserId: string;
  activeConversationId: string | null;
  filter: InboxFilter;
  searchQuery: string;
  loading: boolean;
  error: string | null;
  isOffline: boolean;
  notificationsUnread: number;
  presenceByUserId: Record<string, boolean>;
  onFilterChange: (f: InboxFilter) => void;
  onSearchQueryChange: (q: string) => void;
  onOpenGlobalSearch: () => void;
  onSelectConversation: (id: string) => void;
  onNewDirect: () => void;
  onNewGroup: () => void;
  onOpenNotifications: () => void;
  onOpenSettings: () => void;
  onRetryLoad: () => void;
  onTogglePin: (c: ConversationView) => void;
  onToggleMute: (c: ConversationView) => void;
  onToggleArchive: (c: ConversationView) => void;
  onToggleUnread: (c: ConversationView) => void;
  onDeleteLocal: (c: ConversationView) => void;
}

const FILTERS: Array<{ id: InboxFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'pinned', label: 'Pinned' },
  { id: 'archived', label: 'Archived' },
];

export function ConversationList({
  conversations,
  currentUserId,
  activeConversationId,
  filter,
  searchQuery,
  loading,
  error,
  isOffline,
  notificationsUnread,
  presenceByUserId,
  onFilterChange,
  onSearchQueryChange,
  onOpenGlobalSearch,
  onSelectConversation,
  onNewDirect,
  onNewGroup,
  onOpenNotifications,
  onOpenSettings,
  onRetryLoad,
  onTogglePin,
  onToggleMute,
  onToggleArchive,
  onToggleUnread,
  onDeleteLocal,
}: ConversationListProps) {
  const q = searchQuery.trim().toLowerCase();
  const visible = q
    ? conversations.filter((c) => {
        const hay = `${c.title} ${c.directPeer?.username || ''} ${c.lastMessagePreview}`.toLowerCase();
        return hay.includes(q);
      })
    : conversations;

  return (
    <div className="flex h-full flex-col bg-[#050505]">
      <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-4">
        <h1 className="text-lg font-semibold tracking-tight text-white">Messages</h1>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Message notifications"
            className="relative flex h-10 w-10 items-center justify-center rounded-xl text-[#A1A1AA] transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Bell className="h-[18px] w-[18px]" />
            {notificationsUnread > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0442E7] px-1 tabular-nums text-[10px] font-semibold text-white">
                {notificationsUnread > 9 ? '9+' : notificationsUnread}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Messaging privacy settings"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#A1A1AA] transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Settings className="h-[18px] w-[18px]" />
          </button>
          <button
            type="button"
            onClick={onNewGroup}
            aria-label="New group"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#A1A1AA] transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Users className="h-[18px] w-[18px]" />
          </button>
          <button
            type="button"
            onClick={onNewDirect}
            aria-label="New conversation"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0442E7] text-white transition hover:bg-[#0442E7]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <SquarePen className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>

      {/* Inbox filter input + full-message search trigger */}
      <div className="px-3.5 pb-2.5">
        <div className="flex items-center gap-2 rounded-xl border border-white/[0.12] bg-[#000000] px-3 py-2 focus-within:border-[#0442E7]">
          <Search className="h-4 w-4 shrink-0 text-[#8A8A94]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Filter conversations..."
            aria-label="Filter conversations"
            className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-[#71717A] focus:outline-none"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchQueryChange('')}
              aria-label="Clear filter"
              className="text-[#8A8A94] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenGlobalSearch}
              className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[#7BA4FF] hover:bg-white/[0.06]"
            >
              All msgs
            </button>
          )}
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 border-b border-white/[0.08] px-3.5 pb-2.5" role="tablist" aria-label="Conversation filters">
        {FILTERS.map((tab) => {
          const isActive = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onFilterChange(tab.id)}
              className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                isActive
                  ? 'bg-[#0442E7] text-white'
                  : 'text-[#A1A1AA] hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {isOffline && (
        <div className="flex items-center gap-2 border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>You&rsquo;re offline. Showing cached inbox state.</span>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-2 border-b border-red-500/20 bg-red-500/10 px-4 py-2 text-xs text-red-200">
          <span className="truncate">{error}</span>
          <button
            type="button"
            onClick={onRetryLoad}
            className="shrink-0 font-medium underline underline-offset-2 hover:text-white"
          >
            Retry
          </button>
        </div>
      )}

      {/* List body */}
      <div className="flex-1 overflow-y-auto overscroll-contain">
        {loading && conversations.length === 0 ? (
          <div className="space-y-1 p-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 rounded-xl px-2 py-2.5">
                <div className="h-11 w-11 shrink-0 rounded-full bg-white/[0.06]" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-3.5 w-2/5 rounded bg-white/[0.08]" />
                  <div className="h-3 w-4/5 rounded bg-white/[0.05]" />
                </div>
              </div>
            ))}
          </div>
        ) : visible.length === 0 ? (
          q ? (
            <EmptyState variant="search-empty" searchQuery={searchQuery} />
          ) : filter !== 'all' ? (
            <div className="px-6 py-14 text-center text-sm text-[#A1A1AA]">
              No {filter} conversations right now.
            </div>
          ) : (
            <EmptyState
              variant="inbox-empty"
              onStartDirect={onNewDirect}
              onNewGroup={onNewGroup}
              onFindPeople={onNewDirect}
            />
          )
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {visible.map((conv) => {
              const peerId = conv.directPeer?.userId;
              const online =
                peerId && peerId in presenceByUserId
                  ? presenceByUserId[peerId]
                  : conv.directPeer?.online;
              return (
                <ConversationRow
                  key={conv.id}
                  conversation={conv}
                  active={conv.id === activeConversationId}
                  currentUserId={currentUserId}
                  peerOnline={online}
                  onSelect={() => onSelectConversation(conv.id)}
                  onTogglePin={() => onTogglePin(conv)}
                  onToggleMute={() => onToggleMute(conv)}
                  onToggleArchive={() => onToggleArchive(conv)}
                  onToggleUnread={() => onToggleUnread(conv)}
                  onDeleteLocal={() => onDeleteLocal(conv)}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
