import type { ChatMessageView } from '../../types/messaging';
import { MessageBubble } from './MessageBubble';

interface MessageGroupProps {
  messages: ChatMessageView[];
  currentUserId: string;
  isGroup: boolean;
  highlightedMessageId: string | null;
  selectMode: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onReply: (message: ChatMessageView) => void;
  onEdit: (message: ChatMessageView) => void;
  onReact: (messageId: string, emoji: string) => void;
  onForward: (message: ChatMessageView) => void;
  onReport: (message: ChatMessageView) => void;
  onDelete: (message: ChatMessageView, scope: 'me' | 'everyone') => void;
  onRetry: (message: ChatMessageView) => void;
  onJumpToMessage: (messageId: string) => void;
  onOpenViewer: (attachmentId: string) => void;
}

export function MessageGroup({
  messages,
  currentUserId,
  isGroup,
  highlightedMessageId,
  selectMode,
  selectedIds,
  onToggleSelect,
  onReply,
  onEdit,
  onReact,
  onForward,
  onReport,
  onDelete,
  onRetry,
  onJumpToMessage,
  onOpenViewer,
}: MessageGroupProps) {
  return (
    <div className="my-2 flex flex-col gap-1">
      {messages.map((msg, idx) => {
        const isOutgoing = msg.senderId === currentUserId;
        return (
          <MessageBubble
            key={msg.id}
            message={msg}
            isOutgoing={isOutgoing}
            isGroup={isGroup}
            showSenderName={idx === 0}
            isFirstInGroup={idx === 0}
            isLastInGroup={idx === messages.length - 1}
            highlighted={highlightedMessageId === msg.id}
            selectMode={selectMode}
            selected={selectedIds.has(msg.id)}
            onToggleSelect={onToggleSelect}
            onReply={onReply}
            onEdit={onEdit}
            onReact={onReact}
            onForward={onForward}
            onReport={onReport}
            onDelete={onDelete}
            onRetry={onRetry}
            onJumpToMessage={onJumpToMessage}
            onOpenViewer={onOpenViewer}
          />
        );
      })}
    </div>
  );
}
