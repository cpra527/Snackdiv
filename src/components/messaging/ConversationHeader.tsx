import { ArrowLeft, Info, Search, Users } from 'lucide-react';
import type { ConversationView } from '../../types/messaging';
import { getInitials } from './formatters';

interface ConversationHeaderProps {
  conversation: ConversationView;
  peerOnline?: boolean;
  onBackMobile: () => void;
  onToggleSearch: () => void;
  onOpenDetails: () => void;
}

/**
 * Intentionally omits voice/video call buttons (no WebRTC media relay configured).
 */
export function ConversationHeader({
  conversation,
  peerOnline,
  onBackMobile,
  onToggleSearch,
  onOpenDetails,
}: ConversationHeaderProps) {
  const isGroup = conversation.type === 'group';
  const showOnline = !isGroup && peerOnline === true;
  const subtitle = isGroup
    ? `${conversation.members.length} ${conversation.members.length === 1 ? 'member' : 'members'}`
    : showOnline
    ? 'Online'
    : conversation.directPeer?.username
    ? `@${conversation.directPeer.displayUsername || conversation.directPeer.username}`
    : '';

  return (
    <div className="flex h-[64px] shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#050505] px-2.5 sm:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <button
          type="button"
          onClick={onBackMobile}
          aria-label="Back to inbox"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#E4E4E7] transition hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white md:hidden"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onOpenDetails}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1.5 py-1 text-left transition hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <div className="relative h-10 w-10 shrink-0">
            {conversation.avatarUrl ? (
              <img
                src={conversation.avatarUrl}
                alt={conversation.title}
                className="h-10 w-10 rounded-full border border-white/[0.12] object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.12] bg-[#000000] text-xs font-semibold text-white">
                {isGroup ? <Users className="h-4 w-4 text-[#A1A1AA]" /> : getInitials(conversation.title)}
              </div>
            )}
            {showOnline && (
              <span
                className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#050505] bg-emerald-500"
                aria-label="Online"
              />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-white">{conversation.title}</h2>
            {subtitle && (
              <p className={`truncate text-xs ${showOnline ? 'text-emerald-400' : 'text-[#A1A1AA]'}`}>
                {subtitle}
              </p>
            )}
          </div>
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onToggleSearch}
          aria-label="Search in conversation"
          className="flex h-10 w-10 items-center justify-center rounded-xl text-[#A1A1AA] transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <Search className="h-[18px] w-[18px]" />
        </button>
        <button
          type="button"
          onClick={onOpenDetails}
          aria-label={isGroup ? 'Group details' : 'Conversation details'}
          className="flex h-10 w-10 items-center justify-center rounded-xl text-[#A1A1AA] transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <Info className="h-[18px] w-[18px]" />
        </button>
      </div>
    </div>
  );
}
