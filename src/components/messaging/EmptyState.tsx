import { MessageSquare, Search, Users, UserPlus, LogIn } from 'lucide-react';

interface EmptyStateProps {
  variant: 'inbox-empty' | 'search-empty' | 'select-chat' | 'guest';
  searchQuery?: string;
  onStartDirect?: () => void;
  onNewGroup?: () => void;
  onFindPeople?: () => void;
  onSignIn?: () => void;
}

export function EmptyState({
  variant,
  searchQuery,
  onStartDirect,
  onNewGroup,
  onFindPeople,
  onSignIn,
}: EmptyStateProps) {
  if (variant === 'guest') {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.12] bg-[#000000] text-white">
          <MessageSquare className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-semibold text-white">Sign in to message on Tressle</h2>
        <p className="mt-2 max-w-sm text-sm text-[#BDBDBD]">
          Connect with creators directly, start group threads, and share media securely across devices.
        </p>
        {onSignIn && (
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FFFFFF] px-5 py-2.5 text-sm font-semibold text-[#000000] transition hover:bg-[#BDBDBD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BDBDBD]"
          >
            <LogIn className="h-4 w-4" />
            Sign in
          </button>
        )}
      </div>
    );
  }

  if (variant === 'search-empty') {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.12] bg-[#000000] text-[#BDBDBD]">
          <Search className="h-5 w-5" />
        </div>
        <p className="text-sm font-medium text-white">No matching results</p>
        {searchQuery && (
          <p className="mt-1 max-w-xs text-xs text-[#BDBDBD]">
            Nothing matched &ldquo;{searchQuery}&rdquo;. Try a different name or keyword.
          </p>
        )}
      </div>
    );
  }

  if (variant === 'select-chat') {
    return (
      <div className="flex flex-1 flex-col items-center justify-center bg-[#000000] px-8 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.12] bg-[#000000] text-[#BDBDBD]">
          <MessageSquare className="h-5 w-5" />
        </div>
        <h2 className="text-base font-semibold text-white">Select a conversation</h2>
        <p className="mt-1.5 max-w-xs text-sm text-[#BDBDBD]">
          Choose an existing thread from your inbox or start a new direct or group conversation.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {onStartDirect && (
            <button
              type="button"
              onClick={onStartDirect}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#000000] transition hover:bg-[#BDBDBD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <MessageSquare className="h-4 w-4" />
              Start a conversation
            </button>
          )}
          {onNewGroup && (
            <button
              type="button"
              onClick={onNewGroup}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/[0.14] bg-[#000000] px-4 py-2 text-sm font-medium text-white transition hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Users className="h-4 w-4" />
              New group
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.12] bg-[#000000] text-white">
        <MessageSquare className="h-5 w-5" />
      </div>
      <h2 className="text-base font-semibold text-white">You have no conversations yet.</h2>
      <p className="mt-1.5 max-w-xs text-sm text-[#BDBDBD]">
        Start a direct message with someone on Tressle or spin up a group thread to collaborate.
      </p>
      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:justify-center">
        {onStartDirect && (
          <button
            type="button"
            onClick={onStartDirect}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#000000] transition hover:bg-[#BDBDBD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <MessageSquare className="h-4 w-4" />
            Start a conversation
          </button>
        )}
        {onNewGroup && (
          <button
            type="button"
            onClick={onNewGroup}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/[0.14] bg-[#000000] px-4 py-2 text-sm font-medium text-white transition hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Users className="h-4 w-4" />
            New group
          </button>
        )}
        {onFindPeople && (
          <button
            type="button"
            onClick={onFindPeople}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/[0.14] bg-[#000000] px-4 py-2 text-sm font-medium text-white transition hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <UserPlus className="h-4 w-4" />
            Find people
          </button>
        )}
      </div>
    </div>
  );
}
