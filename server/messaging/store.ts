import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ALLOWED_REACTION_EMOJIS,
  type AttachmentMediaType,
  type AttachmentProcessingStatus,
  type ChatMessageView,
  type ConversationMemberRecord,
  type ConversationMemberRole,
  type ConversationNotificationLevel,
  type ConversationType,
  type ConversationView,
  type DirectMessagePolicy,
  type MessageAttachmentRecord,
  type MessageDeliveryStatus,
  type MessageLinkPreview,
  type MessageReactionSummary,
  type MessageReplySnippet,
  type MessageSearchHit,
  type MessageType,
  type MessagingDirectoryUser,
  type MessagingNotificationRecord,
  type MessagingParticipantSummary,
  type RealtimeMessagingEventRecord,
  type UserMessagePreferences,
} from '../../src/types/messaging';
import { readAuthDb } from '../auth/store.ts';
import { readProfilesDb } from '../profiles/store.ts';
import { sanitizeHttpUrl, sanitizeMediaOrHttpUrl, sanitizePlainText } from '../profiles/sanitizers.ts';
import { deleteAttachmentBinary } from './media.ts';

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_SERVERLESS
  ? path.resolve(os.tmpdir(), 'pendiv-data')
  : path.resolve(process.cwd(), 'data');
const MESSAGING_DB_FILE = path.resolve(DATA_DIR, 'messaging.json');
if (!MESSAGING_DB_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid messaging storage path');
}

export const MESSAGE_MAX_LENGTH = 4000;
export const EDIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const DELETE_EVERYONE_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
export const MAX_ATTACHMENTS_PER_MESSAGE = 10;
export const MAX_GROUP_MEMBERS = 50;
const MAX_REALTIME_EVENTS = 500;
const MAX_NOTIFICATIONS_PER_USER = 100;

export const ALLOWED_REACTION_SET = new Set<string>(ALLOWED_REACTION_EMOJIS);

export interface StoredConversation {
  id: string;
  type: ConversationType;
  directPairKey: string | null;
  title: string;
  description: string;
  avatarUrl: string | null;
  inviteEnabled: boolean;
  inviteCode: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string;
  lastMessageId: string | null;
  lastMessagePreview: string;
  lastMessageType: MessageType | null;
  lastMessageSenderId: string | null;
  lastSeq: number;
}

export interface StoredMessage {
  id: string;
  seq: number;
  conversationId: string;
  senderId: string;
  body: string;
  messageType: MessageType;
  replyToMessageId: string | null;
  forwardedFromMessageId: string | null;
  clientIdempotencyKey: string;
  attachmentIds: string[];
  linkPreview: MessageLinkPreview | null;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  deletedForEveryone: boolean;
  deletedByUserIds: string[];
}

export interface StoredAttachment {
  id: string;
  conversationId: string;
  messageId: string | null;
  uploaderId: string;
  uploadToken: string;
  mediaType: AttachmentMediaType;
  mimeType: string;
  originalName: string;
  byteSize: number;
  width?: number;
  height?: number;
  durationSec?: number;
  storageKey: string | null;
  inlineBase64?: string;
  processingStatus: AttachmentProcessingStatus;
  createdAt: string;
}

export interface StoredReaction {
  messageId: string;
  conversationId: string;
  userId: string;
  emoji: string;
  createdAt: string;
}

export interface StoredReadReceipt {
  messageId: string;
  conversationId: string;
  userId: string;
  deliveredAt: string | null;
  readAt: string | null;
}

export interface StoredAbuseReport {
  id: string;
  reporterId: string;
  conversationId: string;
  messageId: string | null;
  reportedUserId: string | null;
  reason: string;
  details: string;
  status: 'submitted' | 'reviewed';
  createdAt: string;
}

export interface StoredPushSubscription {
  id: string;
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessagingDatabase {
  version: number;
  eventSeq: number;
  conversations: StoredConversation[];
  members: ConversationMemberRecord[];
  messages: StoredMessage[];
  attachments: StoredAttachment[];
  reactions: StoredReaction[];
  readReceipts: StoredReadReceipt[];
  preferences: Record<string, UserMessagePreferences>;
  notifications: MessagingNotificationRecord[];
  reports: StoredAbuseReport[];
  realtimeEvents: RealtimeMessagingEventRecord[];
  pushSubscriptions: StoredPushSubscription[];
}

let customDbFileOverride: string | null = null;
let writeQueue: Promise<void> = Promise.resolve();
let onlinePresenceLookup: ((userId: string) => boolean) | null = null;

export function setMessagingDbFileForTests(filePath: string | null): void {
  customDbFileOverride = filePath ? path.resolve(filePath) : null;
}

export function registerOnlinePresenceLookup(fn: (userId: string) => boolean): void {
  onlinePresenceLookup = fn;
}

function resolveDbFile(): string {
  return customDbFileOverride ?? MESSAGING_DB_FILE;
}

function emptyMessagingDb(): MessagingDatabase {
  return {
    version: 1,
    eventSeq: 0,
    conversations: [],
    members: [],
    messages: [],
    attachments: [],
    reactions: [],
    readReceipts: [],
    preferences: {},
    notifications: [],
    reports: [],
    realtimeEvents: [],
    pushSubscriptions: [],
  };
}

export function readMessagingDb(): MessagingDatabase {
  const file = resolveDbFile();
  try {
    if (!fs.existsSync(file)) {
      const fresh = emptyMessagingDb();
      writeMessagingDbSync(fresh);
      return fresh;
    }
    const raw = fs.readFileSync(file, 'utf8');
    const parsed = JSON.parse(raw) as Partial<MessagingDatabase>;
    return {
      version: 1,
      eventSeq: typeof parsed.eventSeq === 'number' && Number.isFinite(parsed.eventSeq) ? parsed.eventSeq : 0,
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
      members: Array.isArray(parsed.members) ? parsed.members : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      attachments: Array.isArray(parsed.attachments) ? parsed.attachments : [],
      reactions: Array.isArray(parsed.reactions) ? parsed.reactions : [],
      readReceipts: Array.isArray(parsed.readReceipts) ? parsed.readReceipts : [],
      preferences: parsed.preferences && typeof parsed.preferences === 'object' ? parsed.preferences : {},
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      realtimeEvents: Array.isArray(parsed.realtimeEvents) ? parsed.realtimeEvents : [],
      pushSubscriptions: Array.isArray(parsed.pushSubscriptions) ? parsed.pushSubscriptions : [],
    };
  } catch {
    return emptyMessagingDb();
  }
}

function writeMessagingDbSync(db: MessagingDatabase): void {
  const file = resolveDbFile();
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (db.realtimeEvents.length > MAX_REALTIME_EVENTS) {
    db.realtimeEvents = db.realtimeEvents.slice(-MAX_REALTIME_EVENTS);
  }
  if (db.notifications.length > 2500) {
    db.notifications = db.notifications.slice(0, 2500);
  }
  const tmp = path.resolve(dir, `${path.basename(file)}.${crypto.randomBytes(4).toString('hex')}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, file);
}

export async function mutateMessagingDb<T>(
  mutator: (db: MessagingDatabase) => T | Promise<T>
): Promise<T> {
  let result!: T;
  let caught: unknown;
  let hasError = false;

  const task = writeQueue.then(async () => {
    try {
      const db = readMessagingDb();
      result = await mutator(db);
      writeMessagingDbSync(db);
    } catch (err) {
      hasError = true;
      caught = err;
    }
  });

  writeQueue = task.then(() => undefined, () => undefined);
  await task;
  if (hasError) throw caught;
  return result;
}

export function createDefaultUserPreferences(userId: string): UserMessagePreferences {
  return {
    userId,
    readReceiptsEnabled: true,
    presenceEnabled: true,
    previewEnabled: true,
    quietHoursEnabled: false,
    quietHoursStart: '22:00',
    quietHoursEnd: '07:00',
    allowDirectMessagesFrom: 'everyone',
    updatedAt: new Date().toISOString(),
  };
}

export function getUserPreferences(db: MessagingDatabase, userId: string): UserMessagePreferences {
  return db.preferences[userId] ?? createDefaultUserPreferences(userId);
}

export function appendRealtimeEvent(
  db: MessagingDatabase,
  type: RealtimeMessagingEventRecord['type'],
  conversationId: string,
  payload: Record<string, unknown>
): RealtimeMessagingEventRecord {
  db.eventSeq += 1;
  const ev: RealtimeMessagingEventRecord = {
    eventSeq: db.eventSeq,
    eventId: `evt-${db.eventSeq}-${crypto.randomBytes(4).toString('hex')}`,
    type,
    conversationId,
    timestamp: new Date().toISOString(),
    payload,
  };
  db.realtimeEvents.push(ev);
  if (db.realtimeEvents.length > MAX_REALTIME_EVENTS) {
    db.realtimeEvents = db.realtimeEvents.slice(-MAX_REALTIME_EVENTS);
  }
  return ev;
}

interface UserLookupInfo {
  userId: string;
  username: string;
  displayUsername: string;
  displayName: string;
  avatarUrl: string | null;
  professionalTitle: string;
  goldBadge: boolean;
}

function getUserLookupMap(): Map<string, UserLookupInfo> {
  const map = new Map<string, UserLookupInfo>();
  const authDb = readAuthDb();
  const profilesDb = readProfilesDb();

  for (const u of authDb.users) {
    const acc = profilesDb.accounts[u.id];
    map.set(u.id, {
      userId: u.id,
      username: acc?.core.username || u.username,
      displayUsername: acc?.core.displayUsername || u.displayUsername || u.username,
      displayName: acc?.core.displayName || u.fullName || u.displayUsername || u.username,
      avatarUrl: acc?.core.avatarUrl ?? u.avatarUrl ?? null,
      professionalTitle: acc?.core.professionalTitle || '',
      goldBadge: Boolean(acc?.core.goldBadge),
    });
  }

  for (const acc of Object.values(profilesDb.accounts)) {
    if (!map.has(acc.core.userId)) {
      map.set(acc.core.userId, {
        userId: acc.core.userId,
        username: acc.core.username,
        displayUsername: acc.core.displayUsername || acc.core.username,
        displayName: acc.core.displayName || acc.core.displayUsername || acc.core.username,
        avatarUrl: acc.core.avatarUrl ?? null,
        professionalTitle: acc.core.professionalTitle || '',
        goldBadge: Boolean(acc.core.goldBadge),
      });
    }
  }

  return map;
}

function isBlockedBetween(
  profilesDb: ReturnType<typeof readProfilesDb>,
  userA: string,
  userB: string
): { aBlockedB: boolean; bBlockedA: boolean } {
  const accA = profilesDb.accounts[userA];
  const accB = profilesDb.accounts[userB];
  const aBlockedB = Boolean(accA?.blockedUsers.some((b) => b.userId === userB && !b.restrictedOnly));
  const bBlockedA = Boolean(accB?.blockedUsers.some((b) => b.userId === userA && !b.restrictedOnly));
  return { aBlockedB, bBlockedA };
}

function canUserInitiateDirectMessage(
  msgDb: MessagingDatabase,
  profilesDb: ReturnType<typeof readProfilesDb>,
  senderId: string,
  targetId: string
): { ok: true } | { ok: false; reason: string; status: number } {
  if (senderId === targetId) {
    return { ok: false, reason: 'You cannot start a direct conversation with yourself.', status: 400 };
  }
  const { aBlockedB, bBlockedA } = isBlockedBetween(profilesDb, senderId, targetId);
  if (aBlockedB || bBlockedA) {
    return { ok: false, reason: 'Messaging is unavailable because this user is blocked.', status: 403 };
  }

  const targetPrefs = getUserPreferences(msgDb, targetId);
  const targetAcc = profilesDb.accounts[targetId];
  const effectivePolicy: DirectMessagePolicy =
    targetPrefs.allowDirectMessagesFrom !== 'everyone'
      ? targetPrefs.allowDirectMessagesFrom
      : targetAcc?.privacy.allowDirectMessages ?? 'everyone';

  if (effectivePolicy === 'none') {
    return { ok: false, reason: 'This user is not accepting direct messages.', status: 403 };
  }
  if (effectivePolicy === 'followers') {
    const follows = profilesDb.follows.some(
      (f) => f.followerId === senderId && f.followingId === targetId
    );
    const reverseFollows = profilesDb.follows.some(
      (f) => f.followerId === targetId && f.followingId === senderId
    );
    if (!follows && !reverseFollows) {
      return { ok: false, reason: 'Only followers can message this user.', status: 403 };
    }
  }
  return { ok: true };
}

export function isActiveMember(
  db: MessagingDatabase,
  conversationId: string,
  userId: string
): ConversationMemberRecord | null {
  const member = db.members.find(
    (m) => m.conversationId === conversationId && m.userId === userId && !m.leftAt
  );
  return member ?? null;
}

export function listActiveConversationIdsForUser(db: MessagingDatabase, userId: string): string[] {
  return db.members
    .filter((m) => m.userId === userId && !m.leftAt)
    .map((m) => m.conversationId);
}

function isQuietHoursNow(prefs: UserMessagePreferences): boolean {
  if (!prefs.quietHoursEnabled) return false;
  const parseMinutes = (hhmm: string): number | null => {
    const m = hhmm.match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  };
  const start = parseMinutes(prefs.quietHoursStart);
  const end = parseMinutes(prefs.quietHoursEnd);
  if (start === null || end === null || start === end) return false;
  const now = new Date();
  const current = now.getHours() * 60 + now.getMinutes();
  if (start < end) {
    return current >= start && current < end;
  }
  return current >= start || current < end;
}

export function toAttachmentRecord(att: StoredAttachment): MessageAttachmentRecord {
  return {
    id: att.id,
    conversationId: att.conversationId,
    messageId: att.messageId,
    uploaderId: att.uploaderId,
    mediaType: att.mediaType,
    mimeType: att.mimeType,
    originalName: att.originalName,
    byteSize: att.byteSize,
    width: att.width,
    height: att.height,
    durationSec: att.durationSec,
    url: `/api/messaging/attachments/${encodeURIComponent(att.id)}/content`,
    thumbnailUrl: att.mediaType === 'image' ? `/api/messaging/attachments/${encodeURIComponent(att.id)}/content` : undefined,
    processingStatus: att.processingStatus,
    createdAt: att.createdAt,
  };
}

function buildReactionsSummary(
  db: MessagingDatabase,
  messageId: string,
  viewerId: string
): MessageReactionSummary[] {
  const map = new Map<string, string[]>();
  for (const r of db.reactions) {
    if (r.messageId !== messageId) continue;
    const arr = map.get(r.emoji) ?? [];
    arr.push(r.userId);
    map.set(r.emoji, arr);
  }
  return Array.from(map.entries()).map(([emoji, userIds]) => ({
    emoji,
    count: userIds.length,
    reactedByMe: userIds.includes(viewerId),
    userIds,
  }));
}

function computeDeliveryStatus(
  db: MessagingDatabase,
  msg: StoredMessage,
  conversationMembers: ConversationMemberRecord[]
): MessageDeliveryStatus {
  const senderPrefs = getUserPreferences(db, msg.senderId);
  const peers = conversationMembers.filter((m) => m.userId !== msg.senderId && !m.leftAt);
  if (peers.length === 0) return 'sent';

  if (senderPrefs.readReceiptsEnabled) {
    const anyRead = peers.some((p) => {
      const peerPrefs = getUserPreferences(db, p.userId);
      if (!peerPrefs.readReceiptsEnabled) return false;
      return p.lastReadSeq >= msg.seq;
    });
    if (anyRead) return 'read';
  }

  const anyDelivered = db.readReceipts.some(
    (rr) => rr.messageId === msg.id && rr.userId !== msg.senderId && Boolean(rr.deliveredAt)
  );
  if (anyDelivered) return 'delivered';
  return 'sent';
}

export function buildMessageView(
  db: MessagingDatabase,
  msg: StoredMessage,
  viewerId: string,
  usersMap?: Map<string, UserLookupInfo>,
  memberRecord?: ConversationMemberRecord | null
): ChatMessageView {
  const lookup = usersMap ?? getUserLookupMap();
  const sender = lookup.get(msg.senderId);
  const conversationMembers = db.members.filter((m) => m.conversationId === msg.conversationId);
  const myMember = memberRecord ?? conversationMembers.find((m) => m.userId === viewerId && !m.leftAt);

  let replyTo: MessageReplySnippet | null = null;
  if (msg.replyToMessageId) {
    const target = db.messages.find(
      (m) => m.id === msg.replyToMessageId && m.conversationId === msg.conversationId
    );
    if (target && !target.deletedByUserIds.includes(viewerId)) {
      const targetSender = lookup.get(target.senderId);
      replyTo = {
        id: target.id,
        senderId: target.senderId,
        senderName: targetSender?.displayName || 'User',
        body: target.deletedForEveryone ? 'Message deleted' : target.body.slice(0, 140),
        messageType: target.messageType,
        deletedForEveryone: target.deletedForEveryone,
        hasAttachments: !target.deletedForEveryone && target.attachmentIds.length > 0,
      };
    }
  }

  const attachments = msg.deletedForEveryone
    ? []
    : msg.attachmentIds
        .map((id) => db.attachments.find((a) => a.id === id))
        .filter((a): a is StoredAttachment => Boolean(a && a.processingStatus === 'ready'))
        .map(toAttachmentRecord);

  const createdMs = new Date(msg.createdAt).getTime();
  const now = Date.now();
  const isSender = msg.senderId === viewerId;
  const isPrivileged = Boolean(myMember && (myMember.role === 'owner' || myMember.role === 'admin'));

  return {
    id: msg.id,
    seq: msg.seq,
    conversationId: msg.conversationId,
    senderId: msg.senderId,
    senderName: sender?.displayName || (msg.messageType === 'system' ? 'Tressle' : 'User'),
    senderUsername: sender?.username || '',
    senderAvatarUrl: sender?.avatarUrl ?? null,
    body: msg.deletedForEveryone ? '' : msg.body,
    messageType: msg.messageType,
    replyToMessageId: msg.replyToMessageId,
    replyTo,
    forwardedFromMessageId: msg.forwardedFromMessageId,
    clientIdempotencyKey: msg.clientIdempotencyKey,
    attachments,
    reactions: msg.deletedForEveryone ? [] : buildReactionsSummary(db, msg.id, viewerId),
    linkPreview: msg.deletedForEveryone ? null : msg.linkPreview,
    createdAt: msg.createdAt,
    editedAt: msg.editedAt,
    deletedAt: msg.deletedAt,
    deletedForEveryone: msg.deletedForEveryone,
    deliveryStatus: isSender ? computeDeliveryStatus(db, msg, conversationMembers) : 'sent',
    canEdit:
      isSender &&
      !msg.deletedForEveryone &&
      msg.messageType === 'text' &&
      now - createdMs <= EDIT_WINDOW_MS,
    canDeleteForEveryone:
      !msg.deletedForEveryone &&
      msg.messageType !== 'system' &&
      ((isSender && now - createdMs <= DELETE_EVERYONE_WINDOW_MS) || isPrivileged),
  };
}

export function buildConversationView(
  db: MessagingDatabase,
  conv: StoredConversation,
  viewerId: string,
  usersMap?: Map<string, UserLookupInfo>,
  profilesDbInput?: ReturnType<typeof readProfilesDb>
): ConversationView | null {
  const myMember = db.members.find((m) => m.conversationId === conv.id && m.userId === viewerId && !m.leftAt);
  if (!myMember) return null;

  const lookup = usersMap ?? getUserLookupMap();
  const profilesDb = profilesDbInput ?? readProfilesDb();
  const allMembers = db.members.filter((m) => m.conversationId === conv.id);
  const activeMembers = allMembers.filter((m) => !m.leftAt);

  const participantSummaries: MessagingParticipantSummary[] = activeMembers.map((m) => {
    const info = lookup.get(m.userId);
    const prefs = getUserPreferences(db, m.userId);
    const blockState = m.userId !== viewerId ? isBlockedBetween(profilesDb, viewerId, m.userId) : { aBlockedB: false, bBlockedA: false };
    const allowPresence =
      m.userId === viewerId
        ? true
        : prefs.presenceEnabled && !blockState.aBlockedB && !blockState.bBlockedA;
    const isOnline = allowPresence && onlinePresenceLookup ? onlinePresenceLookup(m.userId) : undefined;
    return {
      userId: m.userId,
      username: info?.username || 'user',
      displayUsername: info?.displayUsername || info?.username || 'user',
      displayName: info?.displayName || info?.displayUsername || 'User',
      avatarUrl: info?.avatarUrl ?? null,
      goldBadge: info?.goldBadge,
      role: m.role,
      joinedAt: m.joinedAt,
      leftAt: m.leftAt,
      ...(allowPresence && isOnline !== undefined ? { online: isOnline } : {}),
    };
  });

  const directPeer =
    conv.type === 'direct'
      ? participantSummaries.find((p) => p.userId !== viewerId) ?? participantSummaries[0] ?? null
      : null;

  const blocks =
    conv.type === 'direct' && directPeer
      ? isBlockedBetween(profilesDb, viewerId, directPeer.userId)
      : { aBlockedB: false, bBlockedA: false };

  const visibleMessages = db.messages.filter(
    (m) =>
      m.conversationId === conv.id &&
      m.seq > myMember.hiddenBeforeSeq &&
      !m.deletedByUserIds.includes(viewerId)
  );
  const latestMsg = visibleMessages.length > 0 ? visibleMessages[visibleMessages.length - 1] : null;
  const unreadFromMessages = visibleMessages.filter(
    (m) => m.senderId !== viewerId && m.seq > myMember.lastReadSeq && m.messageType !== 'system'
  ).length;
  const unreadCount = myMember.markedUnread ? Math.max(1, unreadFromMessages) : unreadFromMessages;

  const isMuted = Boolean(
    myMember.notificationLevel === 'mute' ||
      (myMember.mutedUntil && new Date(myMember.mutedUntil).getTime() > Date.now())
  );

  const lastMessageDeliveryStatus =
    latestMsg && latestMsg.senderId === viewerId
      ? computeDeliveryStatus(db, latestMsg, allMembers)
      : null;

  const canSend = !(conv.type === 'direct' && (blocks.aBlockedB || blocks.bBlockedA));
  const lastPreview = latestMsg
    ? latestMsg.deletedForEveryone
      ? 'Message deleted'
      : latestMsg.body
      ? latestMsg.body.slice(0, 120)
      : latestMsg.attachmentIds.length > 0
      ? 'Sent an attachment'
      : ''
    : '';

  return {
    id: conv.id,
    type: conv.type,
    title: conv.type === 'direct' ? directPeer?.displayName || 'Direct Message' : conv.title || 'Group Chat',
    description: conv.description || '',
    avatarUrl: conv.type === 'direct' ? directPeer?.avatarUrl ?? null : conv.avatarUrl ?? null,
    ...(conv.type === 'group' && (myMember.role === 'owner' || myMember.role === 'admin') && conv.inviteEnabled
      ? { inviteCode: conv.inviteCode }
      : {}),
    createdBy: conv.createdBy,
    createdAt: conv.createdAt,
    updatedAt: conv.updatedAt,
    lastMessageAt: latestMsg?.createdAt ?? conv.lastMessageAt,
    lastMessageId: latestMsg?.id ?? null,
    lastMessagePreview: lastPreview,
    lastMessageType: latestMsg?.messageType ?? null,
    lastMessageSenderId: latestMsg?.senderId ?? null,
    lastMessageDeliveryStatus,
    unreadCount,
    isPinned: Boolean(myMember.pinnedAt),
    pinnedAt: myMember.pinnedAt,
    isMuted,
    mutedUntil: myMember.mutedUntil,
    isArchived: Boolean(myMember.archivedAt),
    archivedAt: myMember.archivedAt,
    notificationLevel: myMember.notificationLevel,
    myRole: myMember.role,
    members: participantSummaries,
    directPeer,
    blockedByMe: blocks.aBlockedB,
    blockedMe: blocks.bBlockedA,
    canSend,
  };
}

export function searchDirectoryUsers(
  viewerId: string,
  rawQuery: string,
  limit = 20
): MessagingDirectoryUser[] {
  const msgDb = readMessagingDb();
  const profilesDb = readProfilesDb();
  const lookup = getUserLookupMap();
  const q = rawQuery.replace(/^@/, '').trim().toLowerCase();

  const out: MessagingDirectoryUser[] = [];
  for (const info of lookup.values()) {
    if (info.userId === viewerId) continue;
    const blocks = isBlockedBetween(profilesDb, viewerId, info.userId);
    if (blocks.aBlockedB || blocks.bBlockedA) continue;
    if (q) {
      const hay = `${info.username} ${info.displayUsername} ${info.displayName} ${info.professionalTitle}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    const targetPrefs = getUserPreferences(msgDb, info.userId);
    const canCheck = canUserInitiateDirectMessage(msgDb, profilesDb, viewerId, info.userId);
    const isOnline =
      targetPrefs.presenceEnabled && onlinePresenceLookup
        ? onlinePresenceLookup(info.userId)
        : undefined;
    out.push({
      userId: info.userId,
      username: info.username,
      displayUsername: info.displayUsername,
      displayName: info.displayName,
      avatarUrl: info.avatarUrl,
      professionalTitle: info.professionalTitle,
      canMessage: canCheck.ok,
      goldBadge: info.goldBadge,
      ...(isOnline !== undefined ? { isOnline } : {}),
    });
    if (out.length >= limit) break;
  }
  return out;
}

export function listConversationsForUser(
  viewerId: string,
  options?: { filter?: 'all' | 'unread' | 'pinned' | 'archived'; q?: string; limit?: number; offset?: number }
): { conversations: ConversationView[]; totalUnread: number; hasMore: boolean } {
  const db = readMessagingDb();
  const profilesDb = readProfilesDb();
  const lookup = getUserLookupMap();
  const q = (options?.q || '').trim().toLowerCase();
  const filter = options?.filter || 'all';
  const limit = Math.max(1, Math.min(100, options?.limit ?? 50));
  const offset = Math.max(0, options?.offset ?? 0);

  const views: ConversationView[] = [];
  let totalUnread = 0;

  for (const member of db.members) {
    if (member.userId !== viewerId || member.leftAt) continue;
    const conv = db.conversations.find((c) => c.id === member.conversationId);
    if (!conv) continue;
    const view = buildConversationView(db, conv, viewerId, lookup, profilesDb);
    if (!view) continue;
    if (member.deletedLocally && !view.lastMessageId) continue;

    if (!view.isArchived && !view.isMuted) {
      totalUnread += view.unreadCount;
    }

    if (filter === 'archived' && !view.isArchived) continue;
    if (filter !== 'archived' && view.isArchived) continue;
    if (filter === 'unread' && view.unreadCount === 0) continue;
    if (filter === 'pinned' && !view.isPinned) continue;

    if (q) {
      const hay = `${view.title} ${view.directPeer?.username || ''} ${view.lastMessagePreview}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    views.push(view);
  }

  views.sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();
  });

  const sliced = views.slice(offset, offset + limit);
  return {
    conversations: sliced,
    totalUnread,
    hasMore: offset + sliced.length < views.length,
  };
}

export function createSystemMessageInDb(
  db: MessagingDatabase,
  conv: StoredConversation,
  actorId: string,
  body: string
): StoredMessage {
  const nowIso = new Date().toISOString();
  conv.lastSeq += 1;
  const msg: StoredMessage = {
    id: `msg-${crypto.randomUUID()}`,
    seq: conv.lastSeq,
    conversationId: conv.id,
    senderId: actorId,
    body: sanitizePlainText(body, 280),
    messageType: 'system',
    replyToMessageId: null,
    forwardedFromMessageId: null,
    clientIdempotencyKey: `sys-${conv.id}-${conv.lastSeq}`,
    attachmentIds: [],
    linkPreview: null,
    createdAt: nowIso,
    editedAt: null,
    deletedAt: null,
    deletedForEveryone: false,
    deletedByUserIds: [],
  };
  db.messages.push(msg);
  conv.lastMessageAt = nowIso;
  conv.lastMessageId = msg.id;
  conv.lastMessagePreview = msg.body.slice(0, 120);
  conv.lastMessageType = 'system';
  conv.lastMessageSenderId = actorId;
  conv.updatedAt = nowIso;
  return msg;
}

export async function createOrGetConversation(params: {
  actorId: string;
  type: ConversationType;
  participantIds?: string[];
  participantUsername?: string;
  title?: string;
  description?: string;
  avatarUrl?: string | null;
}): Promise<
  | {
      ok: true;
      conversation: ConversationView;
      created: boolean;
      event?: RealtimeMessagingEventRecord;
      memberIds: string[];
    }
  | { ok: false; error: string; status: number }
> {
  const profilesDb = readProfilesDb();
  const lookup = getUserLookupMap();

  return mutateMessagingDb((db) => {
    const nowIso = new Date().toISOString();

    if (params.type === 'direct') {
      let targetId = params.participantIds?.find((id) => id && id !== params.actorId) || '';
      if (!targetId && params.participantUsername) {
        const cleanHandle = params.participantUsername.replace(/^@/, '').trim().toLowerCase();
        for (const info of lookup.values()) {
          if (info.username.toLowerCase() === cleanHandle) {
            targetId = info.userId;
            break;
          }
        }
      }
      if (!targetId || !lookup.has(targetId)) {
        return { ok: false as const, error: 'Recipient account not found.', status: 404 };
      }

      const policyCheck = canUserInitiateDirectMessage(db, profilesDb, params.actorId, targetId);
      if (!policyCheck.ok) {
        return { ok: false as const, error: policyCheck.reason, status: policyCheck.status };
      }

      const [idA, idB] = params.actorId < targetId ? [params.actorId, targetId] : [targetId, params.actorId];
      const pairKey = `${idA}:${idB}`;

      let existing = db.conversations.find((c) => c.type === 'direct' && c.directPairKey === pairKey);
      if (existing) {
        const myMem = db.members.find((m) => m.conversationId === existing!.id && m.userId === params.actorId);
        if (myMem) {
          myMem.leftAt = null;
          myMem.deletedLocally = false;
        }
        const view = buildConversationView(db, existing, params.actorId, lookup, profilesDb)!;
        return {
          ok: true as const,
          conversation: view,
          created: false,
          memberIds: [params.actorId, targetId],
        };
      }

      const convId = `conv-${crypto.randomUUID()}`;
      existing = {
        id: convId,
        type: 'direct',
        directPairKey: pairKey,
        title: '',
        description: '',
        avatarUrl: null,
        inviteEnabled: false,
        inviteCode: null,
        createdBy: params.actorId,
        createdAt: nowIso,
        updatedAt: nowIso,
        lastMessageAt: nowIso,
        lastMessageId: null,
        lastMessagePreview: '',
        lastMessageType: null,
        lastMessageSenderId: null,
        lastSeq: 0,
      };
      db.conversations.unshift(existing);
      for (const uid of [params.actorId, targetId]) {
        db.members.push({
          conversationId: convId,
          userId: uid,
          role: 'member',
          joinedAt: nowIso,
          leftAt: null,
          mutedUntil: null,
          pinnedAt: null,
          archivedAt: null,
          markedUnread: false,
          hiddenBeforeSeq: 0,
          deletedLocally: false,
          lastReadMessageId: null,
          lastReadSeq: 0,
          lastReadAt: null,
          notificationLevel: 'all',
        });
      }

      const event = appendRealtimeEvent(db, 'conversation.created', convId, {
        conversationId: convId,
        type: 'direct',
      });
      const view = buildConversationView(db, existing, params.actorId, lookup, profilesDb)!;
      return {
        ok: true as const,
        conversation: view,
        created: true,
        event,
        memberIds: [params.actorId, targetId],
      };
    }

    // Group creation
    const cleanTitle = sanitizePlainText(params.title, 80);
    if (cleanTitle.length < 2) {
      return { ok: false as const, error: 'Enter a group name (2+ characters).', status: 400 };
    }
    const uniqueTargets = Array.from(
      new Set((params.participantIds ?? []).filter((id) => id && id !== params.actorId && lookup.has(id)))
    ).slice(0, MAX_GROUP_MEMBERS - 1);

    const allowedTargets = uniqueTargets.filter((tid) => {
      const blocks = isBlockedBetween(profilesDb, params.actorId, tid);
      return !blocks.aBlockedB && !blocks.bBlockedA;
    });

    const convId = `grp-${crypto.randomUUID()}`;
    const conv: StoredConversation = {
      id: convId,
      type: 'group',
      directPairKey: null,
      title: cleanTitle,
      description: sanitizePlainText(params.description, 300),
      avatarUrl: params.avatarUrl ? sanitizeMediaOrHttpUrl(params.avatarUrl) || null : null,
      inviteEnabled: false,
      inviteCode: null,
      createdBy: params.actorId,
      createdAt: nowIso,
      updatedAt: nowIso,
      lastMessageAt: nowIso,
      lastMessageId: null,
      lastMessagePreview: '',
      lastMessageType: null,
      lastMessageSenderId: null,
      lastSeq: 0,
    };
    db.conversations.unshift(conv);

    const allMemberIds = [params.actorId, ...allowedTargets];
    allMemberIds.forEach((uid) => {
      db.members.push({
        conversationId: convId,
        userId: uid,
        role: uid === params.actorId ? 'owner' : 'member',
        joinedAt: nowIso,
        leftAt: null,
        mutedUntil: null,
        pinnedAt: null,
        archivedAt: null,
        markedUnread: false,
        hiddenBeforeSeq: 0,
        deletedLocally: false,
        lastReadMessageId: null,
        lastReadSeq: 0,
        lastReadAt: null,
        notificationLevel: 'all',
      });
    });

    const creatorName = lookup.get(params.actorId)?.displayName || 'A member';
    createSystemMessageInDb(db, conv, params.actorId, `${creatorName} created "${cleanTitle}"`);

    const event = appendRealtimeEvent(db, 'conversation.created', convId, {
      conversationId: convId,
      type: 'group',
    });

    for (const uid of allowedTargets) {
      const notif: MessagingNotificationRecord = {
        id: `notif-${crypto.randomUUID()}`,
        userId: uid,
        conversationId: convId,
        messageId: null,
        type: 'member_added',
        actorId: params.actorId,
        actorName: creatorName,
        title: cleanTitle,
        preview: `${creatorName} added you to "${cleanTitle}"`,
        readAt: null,
        createdAt: nowIso,
      };
      db.notifications.unshift(notif);
    }

    const view = buildConversationView(db, conv, params.actorId, lookup, profilesDb)!;
    return {
      ok: true as const,
      conversation: view,
      created: true,
      event,
      memberIds: allMemberIds,
    };
  });
}

export async function sendMessageInConversation(params: {
  actorId: string;
  conversationId: string;
  body: string;
  messageType?: MessageType;
  replyToMessageId?: string | null;
  forwardedFromMessageId?: string | null;
  attachmentIds?: string[];
  clientIdempotencyKey: string;
}): Promise<
  | {
      ok: true;
      message: ChatMessageView;
      rawMessage: StoredMessage;
      duplicate: boolean;
      event: RealtimeMessagingEventRecord;
      memberIds: string[];
      notifications: MessagingNotificationRecord[];
    }
  | { ok: false; error: string; status: number }
> {
  const profilesDb = readProfilesDb();
  const lookup = getUserLookupMap();

  return mutateMessagingDb((db) => {
    const conv = db.conversations.find((c) => c.id === params.conversationId);
    if (!conv) {
      return { ok: false as const, error: 'Conversation not found.', status: 404 };
    }
    const myMember = isActiveMember(db, conv.id, params.actorId);
    if (!myMember) {
      return { ok: false as const, error: 'You are not a member of this conversation.', status: 403 };
    }

    // Idempotency deduplication per sender & conversation
    const cleanKey = sanitizePlainText(params.clientIdempotencyKey, 128);
    if (cleanKey) {
      const existing = db.messages.find(
        (m) =>
          m.conversationId === conv.id &&
          m.senderId === params.actorId &&
          m.clientIdempotencyKey === cleanKey
      );
      if (existing) {
        const activeIds = db.members
          .filter((m) => m.conversationId === conv.id && !m.leftAt)
          .map((m) => m.userId);
        const event = appendRealtimeEvent(db, 'message.created', conv.id, {
          messageId: existing.id,
          seq: existing.seq,
        });
        return {
          ok: true as const,
          message: buildMessageView(db, existing, params.actorId, lookup, myMember),
          rawMessage: existing,
          duplicate: true,
          event,
          memberIds: activeIds,
          notifications: [],
        };
      }
    }

    // Direct chat block enforcement
    const activeMembers = db.members.filter((m) => m.conversationId === conv.id && !m.leftAt);
    if (conv.type === 'direct') {
      const peer = activeMembers.find((m) => m.userId !== params.actorId);
      if (peer) {
        const blocks = isBlockedBetween(profilesDb, params.actorId, peer.userId);
        if (blocks.aBlockedB || blocks.bBlockedA) {
          return { ok: false as const, error: 'Cannot send messages because a block is active.', status: 403 };
        }
      }
    }

    const attachmentIds = Array.from(new Set(params.attachmentIds ?? [])).slice(
      0,
      MAX_ATTACHMENTS_PER_MESSAGE
    );
    const verifiedAttachments: StoredAttachment[] = [];
    for (const attId of attachmentIds) {
      const att = db.attachments.find(
        (a) =>
          a.id === attId &&
          a.conversationId === conv.id &&
          a.uploaderId === params.actorId &&
          a.processingStatus === 'ready' &&
          !a.messageId
      );
      if (!att) {
        return { ok: false as const, error: 'One or more attachments are invalid or still processing.', status: 400 };
      }
      verifiedAttachments.push(att);
    }

    let bodyText = typeof params.body === 'string' ? params.body.replace(/\r\n/g, '\n').trim() : '';
    if (bodyText.length > MESSAGE_MAX_LENGTH) {
      return { ok: false as const, error: `Message cannot exceed ${MESSAGE_MAX_LENGTH} characters.`, status: 400 };
    }
    if (!bodyText && verifiedAttachments.length === 0) {
      return { ok: false as const, error: 'Enter a message or attach a file.', status: 400 };
    }

    // Validate reply target belongs to same conversation
    let replyToMessageId: string | null = null;
    let replyAuthorId: string | null = null;
    if (params.replyToMessageId) {
      const target = db.messages.find(
        (m) => m.id === params.replyToMessageId && m.conversationId === conv.id
      );
      if (!target) {
        return { ok: false as const, error: 'Reply target not found in this conversation.', status: 400 };
      }
      replyToMessageId = target.id;
      replyAuthorId = target.senderId;
    }

    // Validate forward authorization
    let forwardedFromMessageId: string | null = null;
    if (params.forwardedFromMessageId) {
      const src = db.messages.find((m) => m.id === params.forwardedFromMessageId);
      if (!src || src.deletedForEveryone || !isActiveMember(db, src.conversationId, params.actorId)) {
        return { ok: false as const, error: 'You are not authorized to forward that message.', status: 403 };
      }
      forwardedFromMessageId = src.id;
      if (!bodyText && src.body) bodyText = src.body.slice(0, MESSAGE_MAX_LENGTH);
    }

    const nowIso = new Date().toISOString();
    conv.lastSeq += 1;
    const msgId = `msg-${crypto.randomUUID()}`;
    const resolvedType: MessageType = params.forwardedFromMessageId
      ? 'forward'
      : params.messageType === 'collab_invite'
      ? 'collab_invite'
      : verifiedAttachments.length > 0 && !bodyText
      ? 'media'
      : 'text';

    const storedMsg: StoredMessage = {
      id: msgId,
      seq: conv.lastSeq,
      conversationId: conv.id,
      senderId: params.actorId,
      body: bodyText,
      messageType: resolvedType,
      replyToMessageId,
      forwardedFromMessageId,
      clientIdempotencyKey: cleanKey || crypto.randomUUID(),
      attachmentIds: verifiedAttachments.map((a) => a.id),
      linkPreview: null,
      createdAt: nowIso,
      editedAt: null,
      deletedAt: null,
      deletedForEveryone: false,
      deletedByUserIds: [],
    };
    db.messages.push(storedMsg);
    for (const att of verifiedAttachments) {
      att.messageId = msgId;
    }

    conv.lastMessageAt = nowIso;
    conv.lastMessageId = msgId;
    conv.lastMessagePreview = bodyText ? bodyText.slice(0, 120) : 'Sent an attachment';
    conv.lastMessageType = resolvedType;
    conv.lastMessageSenderId = params.actorId;
    conv.updatedAt = nowIso;

    // Sender automatically reads own message
    myMember.lastReadMessageId = msgId;
    myMember.lastReadSeq = storedMsg.seq;
    myMember.lastReadAt = nowIso;
    myMember.markedUnread = false;
    myMember.deletedLocally = false;

    const event = appendRealtimeEvent(db, 'message.created', conv.id, {
      messageId: msgId,
      seq: storedMsg.seq,
      senderId: params.actorId,
    });

    // Generate notifications respecting mute, quiet hours, blocks, and previewEnabled
    const senderInfo = lookup.get(params.actorId);
    const senderName = senderInfo?.displayName || 'Someone';
    const createdNotifications: MessagingNotificationRecord[] = [];

    for (const member of activeMembers) {
      if (member.userId === params.actorId) continue;
      member.deletedLocally = false;
      const recipientPrefs = getUserPreferences(db, member.userId);
      const blocks = isBlockedBetween(profilesDb, params.actorId, member.userId);
      if (blocks.aBlockedB || blocks.bBlockedA) continue;
      const isMuted =
        member.notificationLevel === 'mute' ||
        Boolean(member.mutedUntil && new Date(member.mutedUntil).getTime() > Date.now());
      if (isMuted || isQuietHoursNow(recipientPrefs)) continue;

      const recipientInfo = lookup.get(member.userId);
      const isMention = Boolean(
        recipientInfo?.username &&
          new RegExp(`@${recipientInfo.username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(bodyText)
      );
      if (member.notificationLevel === 'mentions' && !isMention && replyAuthorId !== member.userId) {
        continue;
      }

      const notifType: MessagingNotificationRecord['type'] = isMention
        ? 'mention'
        : replyAuthorId === member.userId
        ? 'reply'
        : 'message';

      const preview = recipientPrefs.previewEnabled
        ? bodyText
          ? bodyText.slice(0, 120)
          : 'Sent an attachment'
        : 'New message';

      const notif: MessagingNotificationRecord = {
        id: `notif-${crypto.randomUUID()}`,
        userId: member.userId,
        conversationId: conv.id,
        messageId: msgId,
        type: notifType,
        actorId: params.actorId,
        actorName: senderName,
        title: conv.type === 'group' ? conv.title : senderName,
        preview,
        readAt: null,
        createdAt: nowIso,
      };
      db.notifications.unshift(notif);
      createdNotifications.push(notif);

      // Trim per-user notifications
      let count = 0;
      db.notifications = db.notifications.filter((n) => {
        if (n.userId !== member.userId) return true;
        count += 1;
        return count <= MAX_NOTIFICATIONS_PER_USER;
      });
    }

    return {
      ok: true as const,
      message: buildMessageView(db, storedMsg, params.actorId, lookup, myMember),
      rawMessage: storedMsg,
      duplicate: false,
      event,
      memberIds: activeMembers.map((m) => m.userId),
      notifications: createdNotifications,
    };
  });
}

export function extractFirstHttpUrl(text: string): string | null {
  const m = text.match(/https?:\/\/[^\s<>"')]+/i);
  if (!m) return null;
  return sanitizeHttpUrl(m[0]);
}

export async function attachLinkPreviewIfAvailable(
  conversationId: string,
  messageId: string,
  preview: MessageLinkPreview
): Promise<{ ok: boolean; event?: RealtimeMessagingEventRecord; memberIds: string[] }> {
  return mutateMessagingDb((db) => {
    const msg = db.messages.find((m) => m.id === messageId && m.conversationId === conversationId);
    if (!msg || msg.deletedForEveryone) return { ok: false, memberIds: [] };
    msg.linkPreview = preview;
    const memberIds = db.members
      .filter((m) => m.conversationId === conversationId && !m.leftAt)
      .map((m) => m.userId);
    const event = appendRealtimeEvent(db, 'message.updated', conversationId, {
      messageId,
      hasLinkPreview: true,
    });
    return { ok: true, event, memberIds };
  });
}

export function listMessagesForConversation(params: {
  actorId: string;
  conversationId: string;
  beforeSeq?: number | null;
  afterSeq?: number | null;
  aroundSeq?: number | null;
  limit?: number;
}):
  | { ok: true; messages: ChatMessageView[]; hasMoreOlder: boolean; oldestSeq: number | null; newestSeq: number | null }
  | { ok: false; error: string; status: number } {
  const db = readMessagingDb();
  const conv = db.conversations.find((c) => c.id === params.conversationId);
  if (!conv) return { ok: false, error: 'Conversation not found.', status: 404 };
  const myMember = isActiveMember(db, conv.id, params.actorId);
  if (!myMember) return { ok: false, error: 'Not authorized to view this conversation.', status: 403 };

  const limit = Math.max(1, Math.min(100, params.limit ?? 35));
  const lookup = getUserLookupMap();

  const visible = db.messages
    .filter(
      (m) =>
        m.conversationId === conv.id &&
        m.seq > myMember.hiddenBeforeSeq &&
        !m.deletedByUserIds.includes(params.actorId)
    )
    .sort((a, b) => a.seq - b.seq);

  let slice: StoredMessage[] = [];
  let hasMoreOlder = false;

  if (params.aroundSeq && Number.isFinite(params.aroundSeq)) {
    const idx = visible.findIndex((m) => m.seq >= params.aroundSeq!);
    const center = idx >= 0 ? idx : Math.max(0, visible.length - 1);
    const half = Math.floor(limit / 2);
    const start = Math.max(0, center - half);
    const end = Math.min(visible.length, start + limit);
    slice = visible.slice(start, end);
    hasMoreOlder = start > 0;
  } else if (params.afterSeq && Number.isFinite(params.afterSeq)) {
    slice = visible.filter((m) => m.seq > params.afterSeq!).slice(0, limit);
    hasMoreOlder = slice.length > 0 && visible[0].seq < slice[0].seq;
  } else if (params.beforeSeq && Number.isFinite(params.beforeSeq)) {
    const older = visible.filter((m) => m.seq < params.beforeSeq!);
    const start = Math.max(0, older.length - limit);
    slice = older.slice(start);
    hasMoreOlder = start > 0;
  } else {
    const start = Math.max(0, visible.length - limit);
    slice = visible.slice(start);
    hasMoreOlder = start > 0;
  }

  return {
    ok: true,
    messages: slice.map((m) => buildMessageView(db, m, params.actorId, lookup, myMember)),
    hasMoreOlder,
    oldestSeq: slice[0]?.seq ?? null,
    newestSeq: slice[slice.length - 1]?.seq ?? null,
  };
}

export async function editMessageBody(params: {
  actorId: string;
  messageId: string;
  body: string;
}): Promise<
  | { ok: true; message: ChatMessageView; event: RealtimeMessagingEventRecord; memberIds: string[] }
  | { ok: false; error: string; status: number }
> {
  const lookup = getUserLookupMap();
  return mutateMessagingDb((db) => {
    const msg = db.messages.find((m) => m.id === params.messageId);
    if (!msg) return { ok: false as const, error: 'Message not found.', status: 404 };
    const myMember = isActiveMember(db, msg.conversationId, params.actorId);
    if (!myMember) return { ok: false as const, error: 'Forbidden.', status: 403 };
    if (msg.senderId !== params.actorId) {
      return { ok: false as const, error: 'You can only edit your own messages.', status: 403 };
    }
    if (msg.deletedForEveryone || msg.messageType === 'system') {
      return { ok: false as const, error: 'This message cannot be edited.', status: 400 };
    }
    if (Date.now() - new Date(msg.createdAt).getTime() > EDIT_WINDOW_MS) {
      return { ok: false as const, error: 'Edit window (15 minutes) has expired.', status: 403 };
    }
    const clean = params.body.replace(/\r\n/g, '\n').trim();
    if (!clean) return { ok: false as const, error: 'Message cannot be empty.', status: 400 };
    if (clean.length > MESSAGE_MAX_LENGTH) {
      return { ok: false as const, error: `Message cannot exceed ${MESSAGE_MAX_LENGTH} characters.`, status: 400 };
    }

    const nowIso = new Date().toISOString();
    msg.body = clean;
    msg.editedAt = nowIso;

    const conv = db.conversations.find((c) => c.id === msg.conversationId);
    if (conv && conv.lastMessageId === msg.id) {
      conv.lastMessagePreview = clean.slice(0, 120);
      conv.updatedAt = nowIso;
    }

    const memberIds = db.members
      .filter((m) => m.conversationId === msg.conversationId && !m.leftAt)
      .map((m) => m.userId);
    const event = appendRealtimeEvent(db, 'message.updated', msg.conversationId, {
      messageId: msg.id,
      editedAt: nowIso,
    });
    return {
      ok: true as const,
      message: buildMessageView(db, msg, params.actorId, lookup, myMember),
      event,
      memberIds,
    };
  });
}

export async function deleteMessageScope(params: {
  actorId: string;
  messageId: string;
  scope: 'me' | 'everyone';
}): Promise<
  | {
      ok: true;
      conversationId: string;
      scope: 'me' | 'everyone';
      message?: ChatMessageView;
      event?: RealtimeMessagingEventRecord;
      memberIds: string[];
    }
  | { ok: false; error: string; status: number }
> {
  const lookup = getUserLookupMap();
  return mutateMessagingDb((db) => {
    const msg = db.messages.find((m) => m.id === params.messageId);
    if (!msg) return { ok: false as const, error: 'Message not found.', status: 404 };
    const myMember = isActiveMember(db, msg.conversationId, params.actorId);
    if (!myMember) return { ok: false as const, error: 'Forbidden.', status: 403 };

    const memberIds = db.members
      .filter((m) => m.conversationId === msg.conversationId && !m.leftAt)
      .map((m) => m.userId);

    if (params.scope === 'me') {
      if (!msg.deletedByUserIds.includes(params.actorId)) {
        msg.deletedByUserIds.push(params.actorId);
      }
      return {
        ok: true as const,
        conversationId: msg.conversationId,
        scope: 'me' as const,
        memberIds: [params.actorId],
      };
    }

    // Delete for everyone
    const isSender = msg.senderId === params.actorId;
    const isPrivileged = myMember.role === 'owner' || myMember.role === 'admin';
    if (msg.messageType === 'system') {
      return { ok: false as const, error: 'System events cannot be deleted.', status: 400 };
    }
    if (!isPrivileged && (!isSender || Date.now() - new Date(msg.createdAt).getTime() > DELETE_EVERYONE_WINDOW_MS)) {
      return { ok: false as const, error: 'Not authorized to delete this message for everyone.', status: 403 };
    }

    const nowIso = new Date().toISOString();
    msg.deletedForEveryone = true;
    msg.deletedAt = nowIso;
    msg.body = '';
    msg.linkPreview = null;

    // Remove attachment binaries & invalidate records
    for (const attId of msg.attachmentIds) {
      const att = db.attachments.find((a) => a.id === attId);
      if (att) {
        deleteAttachmentBinary(att.storageKey);
        att.storageKey = null;
        att.inlineBase64 = undefined;
        att.processingStatus = 'failed';
      }
    }
    msg.attachmentIds = [];
    db.reactions = db.reactions.filter((r) => r.messageId !== msg.id);

    const conv = db.conversations.find((c) => c.id === msg.conversationId);
    if (conv && conv.lastMessageId === msg.id) {
      conv.lastMessagePreview = 'Message deleted';
      conv.updatedAt = nowIso;
    }

    const event = appendRealtimeEvent(db, 'message.deleted', msg.conversationId, {
      messageId: msg.id,
      scope: 'everyone',
      deletedAt: nowIso,
    });
    return {
      ok: true as const,
      conversationId: msg.conversationId,
      scope: 'everyone' as const,
      message: buildMessageView(db, msg, params.actorId, lookup, myMember),
      event,
      memberIds,
    };
  });
}

export async function toggleReactionOnMessage(params: {
  actorId: string;
  messageId: string;
  emoji: string;
  mode: 'add' | 'remove' | 'toggle';
}): Promise<
  | {
      ok: true;
      conversationId: string;
      action: 'added' | 'removed';
      reactions: MessageReactionSummary[];
      event: RealtimeMessagingEventRecord;
      memberIds: string[];
    }
  | { ok: false; error: string; status: number }
> {
  if (!ALLOWED_REACTION_SET.has(params.emoji)) {
    return { ok: false, error: 'Emoji reaction is not allowed.', status: 400 };
  }
  return mutateMessagingDb((db) => {
    const msg = db.messages.find((m) => m.id === params.messageId);
    if (!msg || msg.deletedForEveryone) {
      return { ok: false as const, error: 'Message not found.', status: 404 };
    }
    if (!isActiveMember(db, msg.conversationId, params.actorId)) {
      return { ok: false as const, error: 'Forbidden.', status: 403 };
    }

    const idx = db.reactions.findIndex(
      (r) => r.messageId === msg.id && r.userId === params.actorId && r.emoji === params.emoji
    );

    let action: 'added' | 'removed' = 'added';
    if (params.mode === 'remove' || (params.mode === 'toggle' && idx >= 0)) {
      if (idx >= 0) db.reactions.splice(idx, 1);
      action = 'removed';
    } else if (idx === -1) {
      db.reactions.push({
        messageId: msg.id,
        conversationId: msg.conversationId,
        userId: params.actorId,
        emoji: params.emoji,
        createdAt: new Date().toISOString(),
      });
      action = 'added';
    }

    const memberIds = db.members
      .filter((m) => m.conversationId === msg.conversationId && !m.leftAt)
      .map((m) => m.userId);
    const reactions = buildReactionsSummary(db, msg.id, params.actorId);
    const event = appendRealtimeEvent(
      db,
      action === 'added' ? 'message.reaction_added' : 'message.reaction_removed',
      msg.conversationId,
      {
        messageId: msg.id,
        userId: params.actorId,
        emoji: params.emoji,
      }
    );
    return {
      ok: true as const,
      conversationId: msg.conversationId,
      action,
      reactions,
      event,
      memberIds,
    };
  });
}

export async function markConversationRead(params: {
  actorId: string;
  conversationId: string;
  lastReadMessageId?: string;
}): Promise<
  | {
      ok: true;
      lastReadSeq: number;
      lastReadMessageId: string | null;
      broadcastReceipt: boolean;
      event?: RealtimeMessagingEventRecord;
      memberIds: string[];
    }
  | { ok: false; error: string; status: number }
> {
  return mutateMessagingDb((db) => {
    const myMember = isActiveMember(db, params.conversationId, params.actorId);
    if (!myMember) return { ok: false as const, error: 'Forbidden.', status: 403 };
    const conv = db.conversations.find((c) => c.id === params.conversationId);
    if (!conv) return { ok: false as const, error: 'Conversation not found.', status: 404 };

    let targetMsg: StoredMessage | undefined;
    if (params.lastReadMessageId) {
      targetMsg = db.messages.find(
        (m) => m.id === params.lastReadMessageId && m.conversationId === conv.id
      );
    }
    const targetSeq = targetMsg ? Math.max(myMember.lastReadSeq, targetMsg.seq) : Math.max(myMember.lastReadSeq, conv.lastSeq);
    const nowIso = new Date().toISOString();

    myMember.lastReadSeq = targetSeq;
    myMember.lastReadMessageId = targetMsg?.id ?? conv.lastMessageId;
    myMember.lastReadAt = nowIso;
    myMember.markedUnread = false;

    // Also mark related notifications as read
    for (const n of db.notifications) {
      if (n.userId === params.actorId && n.conversationId === conv.id && !n.readAt) {
        n.readAt = nowIso;
      }
    }

    const prefs = getUserPreferences(db, params.actorId);
    const memberIds = db.members
      .filter((m) => m.conversationId === conv.id && !m.leftAt)
      .map((m) => m.userId);

    if (prefs.readReceiptsEnabled && targetMsg) {
      const rr = db.readReceipts.find(
        (r) => r.messageId === targetMsg!.id && r.userId === params.actorId
      );
      if (rr) {
        rr.readAt = nowIso;
        rr.deliveredAt = rr.deliveredAt ?? nowIso;
      } else {
        db.readReceipts.push({
          messageId: targetMsg.id,
          conversationId: conv.id,
          userId: params.actorId,
          deliveredAt: nowIso,
          readAt: nowIso,
        });
      }
      const event = appendRealtimeEvent(db, 'message.read', conv.id, {
        conversationId: conv.id,
        userId: params.actorId,
        lastReadMessageId: targetMsg.id,
        lastReadSeq: targetSeq,
        readAt: nowIso,
      });
      return {
        ok: true as const,
        lastReadSeq: targetSeq,
        lastReadMessageId: targetMsg.id,
        broadcastReceipt: true,
        event,
        memberIds,
      };
    }

    return {
      ok: true as const,
      lastReadSeq: targetSeq,
      lastReadMessageId: myMember.lastReadMessageId,
      broadcastReceipt: false,
      memberIds: [params.actorId],
    };
  });
}

export async function updateConversationOrMember(params: {
  actorId: string;
  conversationId: string;
  title?: string;
  description?: string;
  avatarUrl?: string | null;
  inviteEnabled?: boolean;
  rotateInviteCode?: boolean;
  pinned?: boolean;
  muted?: boolean;
  mutedUntil?: string | null;
  archived?: boolean;
  markedUnread?: boolean;
  notificationLevel?: ConversationNotificationLevel;
  deleteLocally?: boolean;
}): Promise<
  | {
      ok: true;
      conversation: ConversationView | null;
      event?: RealtimeMessagingEventRecord;
      memberIds: string[];
    }
  | { ok: false; error: string; status: number }
> {
  const lookup = getUserLookupMap();
  const profilesDb = readProfilesDb();

  return mutateMessagingDb((db) => {
    const conv = db.conversations.find((c) => c.id === params.conversationId);
    if (!conv) return { ok: false as const, error: 'Conversation not found.', status: 404 };
    const myMember = isActiveMember(db, conv.id, params.actorId);
    if (!myMember) return { ok: false as const, error: 'Forbidden.', status: 403 };

    const nowIso = new Date().toISOString();
    let groupMetaChanged = false;

    if (
      params.title !== undefined ||
      params.description !== undefined ||
      params.avatarUrl !== undefined ||
      params.inviteEnabled !== undefined ||
      params.rotateInviteCode
    ) {
      if (conv.type !== 'group') {
        return { ok: false as const, error: 'Group settings only apply to group conversations.', status: 400 };
      }
      if (myMember.role !== 'owner' && myMember.role !== 'admin') {
        return { ok: false as const, error: 'Only group owners and admins can edit group details.', status: 403 };
      }
      if (typeof params.title === 'string') {
        const cleanTitle = sanitizePlainText(params.title, 80);
        if (cleanTitle.length >= 2) {
          conv.title = cleanTitle;
          groupMetaChanged = true;
        }
      }
      if (typeof params.description === 'string') {
        conv.description = sanitizePlainText(params.description, 300);
        groupMetaChanged = true;
      }
      if (params.avatarUrl === null) {
        conv.avatarUrl = null;
        groupMetaChanged = true;
      } else if (typeof params.avatarUrl === 'string') {
        conv.avatarUrl = sanitizeMediaOrHttpUrl(params.avatarUrl) || null;
        groupMetaChanged = true;
      }
      if (typeof params.inviteEnabled === 'boolean') {
        conv.inviteEnabled = params.inviteEnabled;
        if (params.inviteEnabled && !conv.inviteCode) {
          conv.inviteCode = crypto.randomBytes(6).toString('base64url');
        }
        groupMetaChanged = true;
      }
      if (params.rotateInviteCode && conv.inviteEnabled) {
        conv.inviteCode = crypto.randomBytes(6).toString('base64url');
        groupMetaChanged = true;
      }
      conv.updatedAt = nowIso;
    }

    if (typeof params.pinned === 'boolean') {
      myMember.pinnedAt = params.pinned ? nowIso : null;
    }
    if (typeof params.archived === 'boolean') {
      myMember.archivedAt = params.archived ? nowIso : null;
      if (params.archived) myMember.pinnedAt = null;
    }
    if (typeof params.markedUnread === 'boolean') {
      myMember.markedUnread = params.markedUnread;
    }
    if (params.notificationLevel && ['all', 'mentions', 'mute'].includes(params.notificationLevel)) {
      myMember.notificationLevel = params.notificationLevel;
    }
    if (typeof params.muted === 'boolean') {
      myMember.mutedUntil = params.muted ? new Date(Date.now() + 365 * 86400_000).toISOString() : null;
      myMember.notificationLevel = params.muted ? 'mute' : 'all';
    } else if (params.mutedUntil !== undefined) {
      myMember.mutedUntil = params.mutedUntil;
    }
    if (params.deleteLocally) {
      myMember.hiddenBeforeSeq = conv.lastSeq;
      myMember.deletedLocally = true;
      myMember.pinnedAt = null;
      myMember.archivedAt = null;
      myMember.markedUnread = false;
      return {
        ok: true as const,
        conversation: null,
        memberIds: [params.actorId],
      };
    }

    const memberIds = db.members
      .filter((m) => m.conversationId === conv.id && !m.leftAt)
      .map((m) => m.userId);
    const event = groupMetaChanged
      ? appendRealtimeEvent(db, 'conversation.updated', conv.id, {
          conversationId: conv.id,
          title: conv.title,
        })
      : undefined;

    return {
      ok: true as const,
      conversation: buildConversationView(db, conv, params.actorId, lookup, profilesDb),
      event,
      memberIds,
    };
  });
}

export async function addGroupMembers(params: {
  actorId: string;
  conversationId: string;
  userIds: string[];
}): Promise<
  | {
      ok: true;
      conversation: ConversationView;
      event: RealtimeMessagingEventRecord;
      memberIds: string[];
    }
  | { ok: false; error: string; status: number }
> {
  const lookup = getUserLookupMap();
  const profilesDb = readProfilesDb();

  return mutateMessagingDb((db) => {
    const conv = db.conversations.find((c) => c.id === params.conversationId);
    if (!conv || conv.type !== 'group') {
      return { ok: false as const, error: 'Group conversation not found.', status: 404 };
    }
    const myMember = isActiveMember(db, conv.id, params.actorId);
    if (!myMember || (myMember.role !== 'owner' && myMember.role !== 'admin')) {
      return { ok: false as const, error: 'Only group owners and admins can add members.', status: 403 };
    }

    const currentActive = db.members.filter((m) => m.conversationId === conv.id && !m.leftAt);
    const remainingSlots = Math.max(0, MAX_GROUP_MEMBERS - currentActive.length);
    const nowIso = new Date().toISOString();
    const addedNames: string[] = [];

    for (const uid of params.userIds.slice(0, remainingSlots)) {
      if (!lookup.has(uid)) continue;
      const blocks = isBlockedBetween(profilesDb, params.actorId, uid);
      if (blocks.aBlockedB || blocks.bBlockedA) continue;
      const existing = db.members.find((m) => m.conversationId === conv.id && m.userId === uid);
      if (existing && !existing.leftAt) continue;
      if (existing) {
        existing.leftAt = null;
        existing.joinedAt = nowIso;
        existing.role = 'member';
        existing.deletedLocally = false;
      } else {
        db.members.push({
          conversationId: conv.id,
          userId: uid,
          role: 'member',
          joinedAt: nowIso,
          leftAt: null,
          mutedUntil: null,
          pinnedAt: null,
          archivedAt: null,
          markedUnread: false,
          hiddenBeforeSeq: Math.max(0, conv.lastSeq - 1),
          deletedLocally: false,
          lastReadMessageId: null,
          lastReadSeq: conv.lastSeq,
          lastReadAt: null,
          notificationLevel: 'all',
        });
      }
      addedNames.push(lookup.get(uid)?.displayName || 'A member');
    }

    if (addedNames.length > 0) {
      createSystemMessageInDb(
        db,
        conv,
        params.actorId,
        `${addedNames.join(', ')} joined the group`
      );
    }

    const memberIds = db.members
      .filter((m) => m.conversationId === conv.id && !m.leftAt)
      .map((m) => m.userId);
    const event = appendRealtimeEvent(db, 'conversation.member_added', conv.id, {
      conversationId: conv.id,
      addedCount: addedNames.length,
    });
    return {
      ok: true as const,
      conversation: buildConversationView(db, conv, params.actorId, lookup, profilesDb)!,
      event,
      memberIds,
    };
  });
}

export async function updateGroupMemberRole(params: {
  actorId: string;
  conversationId: string;
  targetUserId: string;
  role: ConversationMemberRole;
}): Promise<
  | {
      ok: true;
      conversation: ConversationView;
      event: RealtimeMessagingEventRecord;
      memberIds: string[];
    }
  | { ok: false; error: string; status: number }
> {
  const lookup = getUserLookupMap();
  const profilesDb = readProfilesDb();

  return mutateMessagingDb((db) => {
    const conv = db.conversations.find((c) => c.id === params.conversationId);
    if (!conv || conv.type !== 'group') {
      return { ok: false as const, error: 'Group conversation not found.', status: 404 };
    }
    const myMember = isActiveMember(db, conv.id, params.actorId);
    if (!myMember || myMember.role !== 'owner') {
      return { ok: false as const, error: 'Only the group owner can update member roles.', status: 403 };
    }
    if (params.role === 'owner') {
      return { ok: false as const, error: 'Ownership transfer is not enabled via role update.', status: 400 };
    }
    const target = isActiveMember(db, conv.id, params.targetUserId);
    if (!target || target.userId === params.actorId) {
      return { ok: false as const, error: 'Target member not found.', status: 404 };
    }
    target.role = params.role;
    conv.updatedAt = new Date().toISOString();

    const memberIds = db.members
      .filter((m) => m.conversationId === conv.id && !m.leftAt)
      .map((m) => m.userId);
    const event = appendRealtimeEvent(db, 'conversation.updated', conv.id, {
      conversationId: conv.id,
      targetUserId: target.userId,
      role: target.role,
    });
    return {
      ok: true as const,
      conversation: buildConversationView(db, conv, params.actorId, lookup, profilesDb)!,
      event,
      memberIds,
    };
  });
}

export async function removeOrLeaveGroupMember(params: {
  actorId: string;
  conversationId: string;
  targetUserId: string;
}): Promise<
  | {
      ok: true;
      leftSelf: boolean;
      event: RealtimeMessagingEventRecord;
      memberIds: string[];
    }
  | { ok: false; error: string; status: number }
> {
  const lookup = getUserLookupMap();
  return mutateMessagingDb((db) => {
    const conv = db.conversations.find((c) => c.id === params.conversationId);
    if (!conv || conv.type !== 'group') {
      return { ok: false as const, error: 'Group conversation not found.', status: 404 };
    }
    const myMember = isActiveMember(db, conv.id, params.actorId);
    if (!myMember) return { ok: false as const, error: 'Forbidden.', status: 403 };

    const target = isActiveMember(db, conv.id, params.targetUserId);
    if (!target) return { ok: false as const, error: 'Member not found.', status: 404 };

    const isSelf = params.targetUserId === params.actorId;
    if (!isSelf) {
      if (myMember.role === 'member') {
        return { ok: false as const, error: 'Only owners and admins can remove members.', status: 403 };
      }
      if (target.role === 'owner' || (myMember.role === 'admin' && target.role === 'admin')) {
        return { ok: false as const, error: 'You cannot remove this member.', status: 403 };
      }
    }

    const nowIso = new Date().toISOString();
    target.leftAt = nowIso;

    // Promote next member if owner left and others remain
    const remaining = db.members.filter((m) => m.conversationId === conv.id && !m.leftAt);
    if (isSelf && target.role === 'owner' && remaining.length > 0) {
      const nextAdmin = remaining.find((m) => m.role === 'admin') ?? remaining[0];
      nextAdmin.role = 'owner';
    }

    const targetName = lookup.get(target.userId)?.displayName || 'A member';
    createSystemMessageInDb(
      db,
      conv,
      params.actorId,
      isSelf ? `${targetName} left the group` : `${targetName} was removed from the group`
    );

    const notifyIds = Array.from(new Set([...remaining.map((m) => m.userId), target.userId]));
    const event = appendRealtimeEvent(db, 'conversation.member_removed', conv.id, {
      conversationId: conv.id,
      removedUserId: target.userId,
    });
    return {
      ok: true as const,
      leftSelf: isSelf,
      event,
      memberIds: notifyIds,
    };
  });
}

export async function joinGroupByInviteCode(params: {
  actorId: string;
  inviteCode: string;
}): Promise<
  | { ok: true; conversation: ConversationView; event: RealtimeMessagingEventRecord; memberIds: string[] }
  | { ok: false; error: string; status: number }
> {
  const cleanCode = params.inviteCode.trim();
  const lookup = getUserLookupMap();
  const profilesDb = readProfilesDb();

  return mutateMessagingDb((db) => {
    const conv = db.conversations.find(
      (c) => c.type === 'group' && c.inviteEnabled && c.inviteCode && c.inviteCode === cleanCode
    );
    if (!conv) {
      return { ok: false as const, error: 'Invite link is invalid or disabled.', status: 404 };
    }
    const existing = db.members.find((m) => m.conversationId === conv.id && m.userId === params.actorId);
    const activeCount = db.members.filter((m) => m.conversationId === conv.id && !m.leftAt).length;
    if (!existing && activeCount >= MAX_GROUP_MEMBERS) {
      return { ok: false as const, error: 'This group has reached its maximum size.', status: 400 };
    }
    const nowIso = new Date().toISOString();
    if (existing) {
      existing.leftAt = null;
      existing.deletedLocally = false;
    } else {
      db.members.push({
        conversationId: conv.id,
        userId: params.actorId,
        role: 'member',
        joinedAt: nowIso,
        leftAt: null,
        mutedUntil: null,
        pinnedAt: null,
        archivedAt: null,
        markedUnread: false,
        hiddenBeforeSeq: Math.max(0, conv.lastSeq - 1),
        deletedLocally: false,
        lastReadMessageId: null,
        lastReadSeq: conv.lastSeq,
        lastReadAt: null,
        notificationLevel: 'all',
      });
      createSystemMessageInDb(
        db,
        conv,
        params.actorId,
        `${lookup.get(params.actorId)?.displayName || 'A member'} joined via invite link`
      );
    }

    const memberIds = db.members
      .filter((m) => m.conversationId === conv.id && !m.leftAt)
      .map((m) => m.userId);
    const event = appendRealtimeEvent(db, 'conversation.member_added', conv.id, {
      conversationId: conv.id,
      userId: params.actorId,
    });
    return {
      ok: true as const,
      conversation: buildConversationView(db, conv, params.actorId, lookup, profilesDb)!,
      event,
      memberIds,
    };
  });
}

export function searchMessagesForUser(params: {
  actorId: string;
  query: string;
  conversationId?: string;
  limit?: number;
  offset?: number;
}): { results: MessageSearchHit[]; hasMore: boolean } {
  const q = params.query.trim().toLowerCase();
  if (!q) return { results: [], hasMore: false };
  const db = readMessagingDb();
  const lookup = getUserLookupMap();
  const limit = Math.max(1, Math.min(50, params.limit ?? 25));
  const offset = Math.max(0, params.offset ?? 0);

  const authorizedMembers = db.members.filter(
    (m) =>
      m.userId === params.actorId &&
      !m.leftAt &&
      (!params.conversationId || m.conversationId === params.conversationId)
  );
  const memberByConv = new Map<string, ConversationMemberRecord>();
  for (const m of authorizedMembers) memberByConv.set(m.conversationId, m);

  const matches: MessageSearchHit[] = [];
  for (let i = db.messages.length - 1; i >= 0; i -= 1) {
    const msg = db.messages[i];
    const mem = memberByConv.get(msg.conversationId);
    if (!mem) continue;
    if (msg.deletedForEveryone || msg.seq <= mem.hiddenBeforeSeq) continue;
    if (msg.deletedByUserIds.includes(params.actorId)) continue;
    if (!msg.body || !msg.body.toLowerCase().includes(q)) continue;

    const conv = db.conversations.find((c) => c.id === msg.conversationId);
    if (!conv) continue;
    const sender = lookup.get(msg.senderId);
    let convTitle = conv.title || 'Group Chat';
    if (conv.type === 'direct') {
      const peer = db.members.find((m) => m.conversationId === conv.id && m.userId !== params.actorId);
      convTitle = (peer && lookup.get(peer.userId)?.displayName) || 'Direct Message';
    }
    matches.push({
      messageId: msg.id,
      conversationId: conv.id,
      conversationTitle: convTitle,
      conversationType: conv.type,
      senderId: msg.senderId,
      senderName: sender?.displayName || 'User',
      senderUsername: sender?.username || '',
      body: msg.body,
      createdAt: msg.createdAt,
      seq: msg.seq,
    });
  }

  const sliced = matches.slice(offset, offset + limit);
  return {
    results: sliced,
    hasMore: offset + sliced.length < matches.length,
  };
}

export function getAuthorizedEventsSince(
  userId: string,
  sinceSeq: number
): { events: RealtimeMessagingEventRecord[]; latestSeq: number } {
  const db = readMessagingDb();
  const allowedConvIds = new Set(listActiveConversationIdsForUser(db, userId));
  const events = db.realtimeEvents.filter(
    (e) => e.eventSeq > sinceSeq && allowedConvIds.has(e.conversationId)
  );
  return { events, latestSeq: db.eventSeq };
}
