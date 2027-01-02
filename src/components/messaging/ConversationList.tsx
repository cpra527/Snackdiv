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
import { PullToRefresh } from '../PullToRefresh';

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
  onRefresh?: () => Promise<void> | void;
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
  onRefresh,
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
    <div className="flex h-full flex-col bg-black">
      <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-4">
        <h1 className="text-xl font-bold tracking-tight text-white">Messages</h1>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Message notifications"
            className="relative flex h-10 w-10 items-center justify-center rounded-full text-white/65 transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF168B]"
          >
            <Bell className="h-[18px] w-[18px]" />
            {notificationsUnread > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E50045] px-1 tabular-nums text-[10px] font-bold text-white ring-2 ring-black">
                {notificationsUnread > 9 ? '9+' : notificationsUnread}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Messaging privacy settings"
            className="flex h-10 w-10 items-center justify-center rounded-full text-white/65 transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF168B]"
          >
            <Settings className="h-[18px] w-[18px]" />
          </button>
          <button
            type="button"
            onClick={onNewGroup}
            aria-label="New group"
            className="flex h-10 w-10 items-center justify-center rounded-full text-white/65 transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF168B]"
          >
            <Users className="h-[18px] w-[18px]" />
          </button>
          <button
            type="button"
            onClick={onNewDirect}
            aria-label="New conversation"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#FF168B] bg-[#FF168B] text-[#FFFFFF] transition hover:bg-[#E50045] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF168B]"
          >
            <SquarePen className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>

      {/* Inbox filter input + full-message search trigger */}
      <div className="px-3.5 pb-2.5">
        <div className="flex items-center gap-2 rounded-2xl border border-[#242424] bg-[#151515] px-3 py-2.5 focus-within:border-[#FF168B]">
          <Search className="h-4 w-4 shrink-0 text-[#FF8A00]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Filter conversations..."
            aria-label="Filter conversations"
            className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-[#BDBDBD] focus:outline-none"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchQueryChange('')}
              aria-label="Clear filter"
              className="text-[#BDBDBD] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenGlobalSearch}
              className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium text-[#FF8A00] hover:bg-[#242424]"
            >
              All msgs
            </button>
          )}
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 border-b border-[#242424] px-3.5 pb-2.5" role="tablist" aria-label="Conversation filters">
        {FILTERS.map((tab) => {
          const isActive = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onFilterChange(tab.id)}
              className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF168B] ${
                isActive
                  ? 'bg-[#FFFFFF] text-[#000000]'
                  : 'text-[#BDBDBD] hover:bg-[#242424] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {isOffline && (
        <div className="flex items-center gap-2 border-b border-[#FF8A00]/20 bg-[#FF8A00]/10 px-4 py-2 text-xs text-[#FF8A00]">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>You&rsquo;re offline. Showing cached inbox state.</span>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-2 border-b border-[#E50045]/20 bg-[#E50045]/10 px-4 py-2 text-xs text-[#E50045]">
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

      {/* List body with Threads-style pull-to-refresh */}
      <PullToRefresh
        enabled
        onRefresh={onRefresh ?? onRetryLoad}
        className="flex-1 overflow-y-auto overscroll-contain"
      >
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
            <div className="px-6 py-14 text-center text-sm text-[#BDBDBD]">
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
      </PullToRefresh>
    </div>
  );
}
