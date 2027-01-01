export type ConversationType = 'direct' | 'group';
export type ConversationMemberRole = 'owner' | 'admin' | 'member';
export type ConversationNotificationLevel = 'all' | 'mentions' | 'mute';
export type MessageType = 'text' | 'media' | 'system' | 'forward' | 'collab_invite';
export type AttachmentMediaType = 'image' | 'video' | 'file';
export type AttachmentProcessingStatus = 'pending' | 'processing' | 'ready' | 'failed';
export type MessageDeliveryStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
export type DirectMessagePolicy = 'everyone' | 'followers' | 'none';

export const ALLOWED_REACTION_EMOJIS = [
  '👍',
  '❤️',
  '🔥',
  '👏',
  '😂',
  '😮',
  '🎉',
  '🚀',
  '💡',
  '👀',
] as const;

export interface MessagingParticipantSummary {
  userId: string;
  username: string;
  displayUsername: string;
  displayName: string;
  avatarUrl: string | null;
  goldBadge?: boolean;
  role: ConversationMemberRole;
  joinedAt: string;
  leftAt: string | null;
  /** Real online state shared only when target participant permits presence */
  online?: boolean;
  lastActiveAt?: string | null;
}

export interface ConversationMemberRecord {
  conversationId: string;
  userId: string;
  role: ConversationMemberRole;
  joinedAt: string;
  leftAt: string | null;
  mutedUntil: string | null;
  pinnedAt: string | null;
  archivedAt: string | null;
  markedUnread: boolean;
  hiddenBeforeSeq: number;
  deletedLocally: boolean;
  lastReadMessageId: string | null;
  lastReadSeq: number;
  lastReadAt: string | null;
  notificationLevel: ConversationNotificationLevel;
}

export interface MessageAttachmentRecord {
  id: string;
  conversationId: string;
  messageId: string | null;
  uploaderId: string;
  mediaType: AttachmentMediaType;
  mimeType: string;
  originalName: string;
  byteSize: number;
  width?: number;
  height?: number;
  durationSec?: number;
  /** Authorized download URL (never raw disk path) */
  url: string;
  thumbnailUrl?: string;
  processingStatus: AttachmentProcessingStatus;
  createdAt: string;
}

export interface MessageReactionSummary {
  emoji: string;
  count: number;
  reactedByMe: boolean;
  userIds: string[];
}

export interface MessageReplySnippet {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
  messageType: MessageType;
  deletedForEveryone: boolean;
  hasAttachments: boolean;
}

export interface MessageLinkPreview {
  url: string;
  title?: string;
  description?: string;
  siteName?: string;
  imageUrl?: string;
}

export interface MessageReadReceiptEntry {
  userId: string;
  deliveredAt: string | null;
  readAt: string | null;
}

export interface ChatMessageView {
  id: string;
  seq: number;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderUsername: string;
  senderAvatarUrl: string | null;
  body: string;
  messageType: MessageType;
  replyToMessageId: string | null;
  replyTo: MessageReplySnippet | null;
  forwardedFromMessageId: string | null;
  clientIdempotencyKey: string;
  attachments: MessageAttachmentRecord[];
  reactions: MessageReactionSummary[];
  linkPreview: MessageLinkPreview | null;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  deletedForEveryone: boolean;
  /** Derived status for outgoing messages respecting recipient privacy settings */
  deliveryStatus: MessageDeliveryStatus;
  /** Server-side authorization flags for UI clarity */
  canEdit: boolean;
  canDeleteForEveryone: boolean;
}

export interface ConversationView {
  id: string;
  type: ConversationType;
  title: string;
  description: string;
  avatarUrl: string | null;
  /** Public-safe invite code shown only to owner/admin when enabled */
  inviteCode?: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string;
  lastMessageId: string | null;
  lastMessagePreview: string;
  lastMessageType: MessageType | null;
  lastMessageSenderId: string | null;
  lastMessageDeliveryStatus?: MessageDeliveryStatus | null;
  unreadCount: number;
  isPinned: boolean;
  pinnedAt: string | null;
  isMuted: boolean;
  mutedUntil: string | null;
  isArchived: boolean;
  archivedAt: string | null;
  notificationLevel: ConversationNotificationLevel;
  myRole: ConversationMemberRole;
  members: MessagingParticipantSummary[];
  directPeer: MessagingParticipantSummary | null;
  blockedByMe: boolean;
  blockedMe: boolean;
  canSend: boolean;
}

export interface UserMessagePreferences {
  userId: string;
  readReceiptsEnabled: boolean;
  presenceEnabled: boolean;
  previewEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string; // "22:00"
  quietHoursEnd: string;   // "07:00"
  allowDirectMessagesFrom: DirectMessagePolicy;
  updatedAt: string;
}

export interface MessagingNotificationRecord {
  id: string;
  userId: string;
  conversationId: string;
  messageId: string | null;
  type: 'message' | 'mention' | 'reply' | 'group_invite' | 'member_added';
  actorId: string;
  actorName: string;
  title: string;
  preview: string;
  readAt: string | null;
  createdAt: string;
}

export interface MessagingDirectoryUser {
  userId: string;
  username: string;
  displayUsername: string;
  displayName: string;
  avatarUrl: string | null;
  professionalTitle: string;
  canMessage: boolean;
  isOnline?: boolean;
  goldBadge?: boolean;
}

export interface MessageSearchHit {
  messageId: string;
  conversationId: string;
  conversationTitle: string;
  conversationType: ConversationType;
  senderId: string;
  senderName: string;
  senderUsername: string;
  body: string;
  createdAt: string;
  seq: number;
}

export interface RealtimeMessagingEventRecord {
  eventSeq: number;
  eventId: string;
  type:
    | 'message.created'
    | 'message.updated'
    | 'message.deleted'
    | 'message.delivered'
    | 'message.read'
    | 'message.reaction_added'
    | 'message.reaction_removed'
    | 'conversation.created'
    | 'conversation.updated'
    | 'conversation.member_added'
    | 'conversation.member_removed'
    | 'attachment.processing'
    | 'attachment.ready'
    | 'attachment.failed'
    | 'notification.created';
  conversationId: string;
  timestamp: string;
  payload: Record<string, unknown>;
}
