import crypto from 'node:crypto';
import express, { type Express, type Request, type Response } from 'express';
import { z } from 'zod';
import type { ConversationMemberRole, ConversationNotificationLevel, DirectMessagePolicy } from '../../src/types/messaging';
import { isValidCsrfRequest, resolveAuthenticatedSession } from '../auth/routes.ts';
import { consumeRateLimit } from '../auth/rateLimit.ts';
import { fetchWebsiteMetadata } from '../profiles/metadata.ts';
import { readProfilesDb } from '../profiles/store.ts';
import {
  computeContentDisposition,
  createUploadToken,
  parseAndVerifyAttachmentPayload,
  readAttachmentBinary,
  sanitizeOriginalFileName,
  writeAttachmentBinary,
} from './media.ts';
import {
  countUserPushSubscriptions,
  dispatchWebPushToUser,
  getWebPushStatus,
  removeUserPushSubscription,
  saveUserPushSubscription,
} from './push.ts';
import {
  addGroupMembers,
  appendRealtimeEvent,
  attachLinkPreviewIfAvailable,
  buildConversationView,
  createOrGetConversation,
  deleteMessageScope,
  editMessageBody,
  extractFirstHttpUrl,
  getAuthorizedEventsSince,
  getUserPreferences,
  isActiveMember,
  joinGroupByInviteCode,
  listConversationsForUser,
  listMessagesForConversation,
  markConversationRead,
  mutateMessagingDb,
  readMessagingDb,
  removeOrLeaveGroupMember,
  searchDirectoryUsers,
  searchMessagesForUser,
  sendMessageInConversation,
  toAttachmentRecord,
  toggleReactionOnMessage,
  updateConversationOrMember,
  updateGroupMemberRole,
} from './store.ts';

export interface MessagingEventBroadcaster {
  emitMessagingEvent: (
    memberIds: string[],
    event: {
      eventSeq: number;
      eventId: string;
      type: string;
      conversationId: string;
      timestamp: string;
      payload: Record<string, unknown>;
    }
  ) => void;
  emitNotification: (userId: string, notification: Record<string, unknown>) => void;
}

let broadcaster: MessagingEventBroadcaster | null = null;
export function registerMessagingBroadcaster(b: MessagingEventBroadcaster): void {
  broadcaster = b;
}

function requireAuth(req: Request, res: Response): { userId: string; username: string } | null {
  try {
    const resolved = resolveAuthenticatedSession(req);
    if (!resolved) {
      res.status(401).json({ error: 'Sign in to access Tressle Messaging.' });
      return null;
    }
    return { userId: resolved.user.id, username: resolved.user.username };
  } catch {
    res.status(401).json({ error: 'Authentication required.' });
    return null;
  }
}

export function mountMessagingRoutes(app: Express): void {
  const router = express.Router();

  router.use((req, res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      if (!isValidCsrfRequest(req)) {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }
    }
    next();
  });

  // ── People directory lookup (excludes self, blocked users, emails, PII) ──
  router.get('/users', (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 80) : '';
    const users = searchDirectoryUsers(auth.userId, q, 25);
    res.json({ users });
  });

  // ── Conversations list & creation ─────────────────────────────────────────
  router.get('/conversations', (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const filterRaw = typeof req.query.filter === 'string' ? req.query.filter : 'all';
    const filter = (['all', 'unread', 'pinned', 'archived'].includes(filterRaw)
      ? filterRaw
      : 'all') as 'all' | 'unread' | 'pinned' | 'archived';
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 80) : '';
    const limit = Number(req.query.limit) || 50;
    const offset = Number(req.query.offset) || 0;
    const result = listConversationsForUser(auth.userId, { filter, q, limit, offset });
    res.json(result);
  });

  router.post('/conversations', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const rl = await consumeRateLimit(`msg-conv:${auth.userId}`, 30, 60);
    if (!rl.allowed) {
      res.status(429).json({ error: `Slow down. Retry in ${rl.retryAfterSeconds}s.` });
      return;
    }

    const schema = z.object({
      type: z.enum(['direct', 'group']).default('direct'),
      participantIds: z.array(z.string().min(1).max(128)).max(50).optional(),
      participantUsername: z.string().min(1).max(60).optional(),
      title: z.string().max(80).optional(),
      description: z.string().max(300).optional(),
      avatarUrl: z.string().max(2048).nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid conversation request.' });
      return;
    }

    const outcome = await createOrGetConversation({
      actorId: auth.userId,
      ...parsed.data,
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (outcome.created && outcome.event && broadcaster) {
      broadcaster.emitMessagingEvent(outcome.memberIds, outcome.event);
    }
    res.status(outcome.created ? 201 : 200).json({
      conversation: outcome.conversation,
      created: outcome.created,
    });
  });

  router.post('/conversations/join', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const inviteCode = typeof req.body?.inviteCode === 'string' ? req.body.inviteCode.trim() : '';
    if (!inviteCode || inviteCode.length < 4) {
      res.status(400).json({ error: 'Invalid invite code.' });
      return;
    }
    const outcome = await joinGroupByInviteCode({ actorId: auth.userId, inviteCode });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    res.json({ conversation: outcome.conversation });
  });

  router.get('/conversations/:id', (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const db = readMessagingDb();
    const conv = db.conversations.find((c) => c.id === req.params.id);
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    const view = buildConversationView(db, conv, auth.userId, undefined, readProfilesDb());
    if (!view) {
      res.status(403).json({ error: 'Not authorized to view this conversation.' });
      return;
    }
    res.json({ conversation: view });
  });

  router.patch('/conversations/:id', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const body = req.body ?? {};
    const outcome = await updateConversationOrMember({
      actorId: auth.userId,
      conversationId: req.params.id,
      title: typeof body.title === 'string' ? body.title : undefined,
      description: typeof body.description === 'string' ? body.description : undefined,
      avatarUrl: body.avatarUrl === null || typeof body.avatarUrl === 'string' ? body.avatarUrl : undefined,
      inviteEnabled: typeof body.inviteEnabled === 'boolean' ? body.inviteEnabled : undefined,
      rotateInviteCode: Boolean(body.rotateInviteCode),
      pinned: typeof body.pinned === 'boolean' ? body.pinned : undefined,
      muted: typeof body.muted === 'boolean' ? body.muted : undefined,
      mutedUntil: body.mutedUntil === null || typeof body.mutedUntil === 'string' ? body.mutedUntil : undefined,
      archived: typeof body.archived === 'boolean' ? body.archived : undefined,
      markedUnread: typeof body.markedUnread === 'boolean' ? body.markedUnread : undefined,
      notificationLevel:
        typeof body.notificationLevel === 'string' && ['all', 'mentions', 'mute'].includes(body.notificationLevel)
          ? (body.notificationLevel as ConversationNotificationLevel)
          : undefined,
      deleteLocally: Boolean(body.deleteLocally),
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (outcome.event) {
      broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    }
    res.json({ conversation: outcome.conversation, deletedLocally: Boolean(body.deleteLocally) });
  });

  // ── Group membership management ───────────────────────────────────────────
  router.post('/conversations/:id/members', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const userIds = Array.isArray(req.body?.userIds)
      ? req.body.userIds.filter((x: unknown): x is string => typeof x === 'string')
      : [];
    if (userIds.length === 0) {
      res.status(400).json({ error: 'Select at least one member to add.' });
      return;
    }
    const outcome = await addGroupMembers({
      actorId: auth.userId,
      conversationId: req.params.id,
      userIds,
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    res.json({ conversation: outcome.conversation });
  });

  router.patch('/conversations/:id/members/:targetUserId', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const role = req.body?.role;
    if (role !== 'admin' && role !== 'member') {
      res.status(400).json({ error: 'Role must be admin or member.' });
      return;
    }
    const outcome = await updateGroupMemberRole({
      actorId: auth.userId,
      conversationId: req.params.id,
      targetUserId: req.params.targetUserId,
      role: role as ConversationMemberRole,
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    res.json({ conversation: outcome.conversation });
  });

  router.delete('/conversations/:id/members/:targetUserId', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const targetId = req.params.targetUserId === 'me' ? auth.userId : req.params.targetUserId;
    const outcome = await removeOrLeaveGroupMember({
      actorId: auth.userId,
      conversationId: req.params.id,
      targetUserId: targetId,
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    res.json({ ok: true, leftSelf: outcome.leftSelf });
  });

  // ── Messages (cursor paginated, idempotent create, edit, delete) ──────────
  router.get('/conversations/:id/messages', (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const beforeSeq = req.query.before ? Number(req.query.before) : null;
    const afterSeq = req.query.after ? Number(req.query.after) : null;
    const aroundSeq = req.query.around ? Number(req.query.around) : null;
    const limit = req.query.limit ? Number(req.query.limit) : 35;
    const result = listMessagesForConversation({
      actorId: auth.userId,
      conversationId: req.params.id,
      beforeSeq,
      afterSeq,
      aroundSeq,
      limit,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  router.post('/conversations/:id/messages', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const rl = await consumeRateLimit(`msg-send:${auth.userId}`, 60, 60);
    if (!rl.allowed) {
      res.status(429).json({ error: `Rate limit reached. Try again in ${rl.retryAfterSeconds}s.` });
      return;
    }

    const body = req.body ?? {};
    const outcome = await sendMessageInConversation({
      actorId: auth.userId,
      conversationId: req.params.id,
      body: typeof body.body === 'string' ? body.body : '',
      messageType: body.messageType === 'collab_invite' ? 'collab_invite' : 'text',
      replyToMessageId: typeof body.replyToMessageId === 'string' ? body.replyToMessageId : null,
      forwardedFromMessageId: typeof body.forwardedFromMessageId === 'string' ? body.forwardedFromMessageId : null,
      attachmentIds: Array.isArray(body.attachmentIds)
        ? body.attachmentIds.filter((x: unknown): x is string => typeof x === 'string')
        : [],
      clientIdempotencyKey:
        typeof body.clientIdempotencyKey === 'string' && body.clientIdempotencyKey.trim().length >= 4
          ? body.clientIdempotencyKey.trim()
          : crypto.randomUUID(),
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    if (!outcome.duplicate) {
      broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
      for (const notif of outcome.notifications) {
        broadcaster?.emitNotification(notif.userId, notif as unknown as Record<string, unknown>);
        void dispatchWebPushToUser(notif.userId, {
          title: notif.title,
          body: notif.preview,
          url: `/messages/${encodeURIComponent(req.params.id)}`,
          tag: `tressle-conv-${req.params.id}`,
        }).catch(() => undefined);
      }
      // Best-effort SSRF-guarded async link preview (never blocks send, never logs body)
      const firstUrl = extractFirstHttpUrl(outcome.rawMessage.body);
      if (firstUrl) {
        void fetchWebsiteMetadata(firstUrl)
          .then(async (metaRes) => {
            if (!metaRes.ok) return;
            if (!metaRes.meta.title && !metaRes.meta.description) return;
            const updated = await attachLinkPreviewIfAvailable(
              req.params.id,
              outcome.rawMessage.id,
              {
                url: firstUrl,
                title: metaRes.meta.title,
                description: metaRes.meta.description,
                siteName: metaRes.meta.siteName,
                imageUrl: metaRes.meta.imageUrl,
              }
            );
            if (updated.ok && updated.event) {
              broadcaster?.emitMessagingEvent(updated.memberIds, updated.event);
            }
          })
          .catch(() => undefined);
      }
    }

    res.status(outcome.duplicate ? 200 : 201).json({
      message: outcome.message,
      duplicate: outcome.duplicate,
    });
  });

  router.patch('/messages/:messageId', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const bodyText = typeof req.body?.body === 'string' ? req.body.body : '';
    const outcome = await editMessageBody({
      actorId: auth.userId,
      messageId: req.params.messageId,
      body: bodyText,
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    res.json({ message: outcome.message });
  });

  router.delete('/messages/:messageId', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const scope = req.query.scope === 'everyone' || req.body?.scope === 'everyone' ? 'everyone' : 'me';
    const outcome = await deleteMessageScope({
      actorId: auth.userId,
      messageId: req.params.messageId,
      scope,
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (outcome.event) {
      broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    }
    res.json({ ok: true, scope: outcome.scope, message: outcome.message ?? null });
  });

  // ── Reactions ─────────────────────────────────────────────────────────────
  router.post('/messages/:messageId/reactions', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const emoji = typeof req.body?.emoji === 'string' ? req.body.emoji.trim() : '';
    const outcome = await toggleReactionOnMessage({
      actorId: auth.userId,
      messageId: req.params.messageId,
      emoji,
      mode: 'toggle',
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    res.json({ action: outcome.action, reactions: outcome.reactions });
  });

  router.delete('/messages/:messageId/reactions/:emoji', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const emoji = decodeURIComponent(req.params.emoji);
    const outcome = await toggleReactionOnMessage({
      actorId: auth.userId,
      messageId: req.params.messageId,
      emoji,
      mode: 'remove',
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    res.json({ action: outcome.action, reactions: outcome.reactions });
  });

  // ── Read Receipts ─────────────────────────────────────────────────────────
  router.post('/conversations/:id/read', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const lastReadMessageId =
      typeof req.body?.lastReadMessageId === 'string' ? req.body.lastReadMessageId : undefined;
    const outcome = await markConversationRead({
      actorId: auth.userId,
      conversationId: req.params.id,
      lastReadMessageId,
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (outcome.broadcastReceipt && outcome.event) {
      broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    }
    res.json({
      ok: true,
      lastReadSeq: outcome.lastReadSeq,
      lastReadMessageId: outcome.lastReadMessageId,
    });
  });

  // ── Attachments: 2-step intent -> verified binary upload -> authorized download ─
  router.post('/attachments/upload-intent', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const rl = await consumeRateLimit(`msg-att:${auth.userId}`, 30, 60);
    if (!rl.allowed) {
      res.status(429).json({ error: `Too many uploads. Wait ${rl.retryAfterSeconds}s.` });
      return;
    }

    const conversationId = typeof req.body?.conversationId === 'string' ? req.body.conversationId : '';
    const originalName = sanitizeOriginalFileName(req.body?.fileName);
    const dbSnap = readMessagingDb();
    if (!isActiveMember(dbSnap, conversationId, auth.userId)) {
      res.status(403).json({ error: 'Not authorized to upload to this conversation.' });
      return;
    }

    const attId = `att-${crypto.randomUUID()}`;
    const uploadToken = createUploadToken();
    await mutateMessagingDb((db) => {
      db.attachments.push({
        id: attId,
        conversationId,
        messageId: null,
        uploaderId: auth.userId,
        uploadToken,
        mediaType: 'file',
        mimeType: 'application/octet-stream',
        originalName,
        byteSize: 0,
        storageKey: null,
        processingStatus: 'pending',
        createdAt: new Date().toISOString(),
      });
    });

    res.status(201).json({
      attachmentId: attId,
      uploadToken,
      uploadUrl: `/api/messaging/attachments/${encodeURIComponent(attId)}/complete`,
    });
  });

  router.post('/attachments/:id/complete', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const attId = req.params.id;
    const uploadToken = typeof req.body?.uploadToken === 'string' ? req.body.uploadToken : '';
    const dataUrl = req.body?.dataUrl ?? req.body?.contentBase64;

    const snap = readMessagingDb();
    const existing = snap.attachments.find((a) => a.id === attId);
    if (!existing) {
      res.status(404).json({ error: 'Attachment intent not found.' });
      return;
    }
    if (existing.uploaderId !== auth.userId || !isActiveMember(snap, existing.conversationId, auth.userId)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (!uploadToken || uploadToken !== existing.uploadToken) {
      res.status(403).json({ error: 'Invalid upload token.' });
      return;
    }

    const verifiedRes = parseAndVerifyAttachmentPayload(dataUrl, existing.originalName);
    if (!verifiedRes.ok) {
      await mutateMessagingDb((db) => {
        const rec = db.attachments.find((a) => a.id === attId);
        if (rec) rec.processingStatus = 'failed';
      });
      res.status(400).json({ error: verifiedRes.error });
      return;
    }

    const { verified } = verifiedRes;
    const written = writeAttachmentBinary(attId, verified.ext, verified.buffer);

    const outcome = await mutateMessagingDb((db) => {
      const rec = db.attachments.find((a) => a.id === attId);
      if (!rec) return null;
      rec.mediaType = verified.mediaType;
      rec.mimeType = verified.mimeType;
      rec.byteSize = verified.byteSize;
      rec.width = verified.width;
      rec.height = verified.height;
      rec.storageKey = written.storageKey;
      rec.inlineBase64 = written.inlineBase64;
      rec.processingStatus = 'ready';
      const memberIds = db.members
        .filter((m) => m.conversationId === rec.conversationId && !m.leftAt)
        .map((m) => m.userId);
      const event = appendRealtimeEvent(db, 'attachment.ready', rec.conversationId, {
        attachmentId: rec.id,
        mediaType: rec.mediaType,
      });
      return { attachment: toAttachmentRecord(rec), memberIds, event };
    });

    if (!outcome) {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }
    broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    res.json({ attachment: outcome.attachment });
  });

  router.get('/attachments/:id/content', (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const db = readMessagingDb();
    const att = db.attachments.find((a) => a.id === req.params.id);
    if (!att || att.processingStatus !== 'ready') {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }
    if (!isActiveMember(db, att.conversationId, auth.userId)) {
      res.status(403).json({ error: 'Not authorized to access this attachment.' });
      return;
    }
    if (att.messageId) {
      const msg = db.messages.find((m) => m.id === att.messageId);
      if (!msg || msg.deletedForEveryone) {
        res.status(404).json({ error: 'Attachment has been removed.' });
        return;
      }
    }

    const buf = readAttachmentBinary(att.storageKey, att.inlineBase64);
    if (!buf) {
      res.status(404).json({ error: 'Attachment binary unavailable.' });
      return;
    }
    res.setHeader('Content-Type', att.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', computeContentDisposition(att.mimeType, att.originalName));
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(buf);
  });

  // ── Scoped search ─────────────────────────────────────────────────────────
  router.get('/search', (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : '';
    const conversationId =
      typeof req.query.conversationId === 'string' ? req.query.conversationId.trim() : undefined;
    const limit = Number(req.query.limit) || 25;
    const offset = Number(req.query.offset) || 0;
    const out = searchMessagesForUser({
      actorId: auth.userId,
      query: q,
      conversationId: conversationId || undefined,
      limit,
      offset,
    });
    res.json(out);
  });

  // ── Preferences, Notifications, Reports, Sync ─────────────────────────────
  router.get('/preferences', (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const db = readMessagingDb();
    res.json({ preferences: getUserPreferences(db, auth.userId) });
  });

  router.patch('/preferences', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const body = req.body ?? {};
    const hhmmRe = /^\d{2}:\d{2}$/;
    const preferences = await mutateMessagingDb((db) => {
      const current = getUserPreferences(db, auth.userId);
      const next = {
        ...current,
        userId: auth.userId,
        readReceiptsEnabled:
          typeof body.readReceiptsEnabled === 'boolean'
            ? body.readReceiptsEnabled
            : current.readReceiptsEnabled,
        presenceEnabled:
          typeof body.presenceEnabled === 'boolean'
            ? body.presenceEnabled
            : current.presenceEnabled,
        previewEnabled:
          typeof body.previewEnabled === 'boolean'
            ? body.previewEnabled
            : current.previewEnabled,
        quietHoursEnabled:
          typeof body.quietHoursEnabled === 'boolean'
            ? body.quietHoursEnabled
            : current.quietHoursEnabled,
        quietHoursStart:
          typeof body.quietHoursStart === 'string' && hhmmRe.test(body.quietHoursStart)
            ? body.quietHoursStart
            : current.quietHoursStart,
        quietHoursEnd:
          typeof body.quietHoursEnd === 'string' && hhmmRe.test(body.quietHoursEnd)
            ? body.quietHoursEnd
            : current.quietHoursEnd,
        allowDirectMessagesFrom:
          typeof body.allowDirectMessagesFrom === 'string' &&
          ['everyone', 'followers', 'none'].includes(body.allowDirectMessagesFrom)
            ? (body.allowDirectMessagesFrom as DirectMessagePolicy)
            : current.allowDirectMessagesFrom,
        updatedAt: new Date().toISOString(),
      };
      db.preferences[auth.userId] = next;
      return next;
    });
    res.json({ preferences });
  });

  router.get('/notifications', (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const db = readMessagingDb();
    const notifications = db.notifications
      .filter((n) => n.userId === auth.userId)
      .slice(0, 60);
    const unreadCount = notifications.filter((n) => !n.readAt).length;
    res.json({ notifications, unreadCount });
  });

  router.post('/notifications/read', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const notificationId =
      typeof req.body?.notificationId === 'string' ? req.body.notificationId : null;
    await mutateMessagingDb((db) => {
      const nowIso = new Date().toISOString();
      for (const n of db.notifications) {
        if (n.userId !== auth.userId || n.readAt) continue;
        if (!notificationId || n.id === notificationId) {
          n.readAt = nowIso;
        }
      }
    });
    res.json({ ok: true });
  });

  router.post('/reports', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const schema = z.object({
      conversationId: z.string().min(1).max(128),
      messageId: z.string().max(128).nullable().optional(),
      reportedUserId: z.string().max(128).nullable().optional(),
      reason: z.string().trim().min(2).max(100),
      details: z.string().trim().max(500).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a valid report reason.' });
      return;
    }

    const dbSnap = readMessagingDb();
    if (!isActiveMember(dbSnap, parsed.data.conversationId, auth.userId)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }

    const reportId = `mrep-${crypto.randomUUID()}`;
    await mutateMessagingDb((db) => {
      db.reports.unshift({
        id: reportId,
        reporterId: auth.userId,
        conversationId: parsed.data.conversationId,
        messageId: parsed.data.messageId ?? null,
        reportedUserId: parsed.data.reportedUserId ?? null,
        reason: parsed.data.reason,
        details: parsed.data.details ?? '',
        status: 'submitted',
        createdAt: new Date().toISOString(),
      });
    });

    res.status(201).json({ ok: true, reportId });
  });

  // ── OS WebPush notifications ─────────────────────────────────────────────
  router.get('/push/status', (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const status = getWebPushStatus();
    res.json({
      ...status,
      subscriptionCount: countUserPushSubscriptions(auth.userId),
    });
  });

  router.post('/push/subscribe', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : '';
    const p256dh = typeof req.body?.keys?.p256dh === 'string' ? req.body.keys.p256dh.trim() : '';
    const authKey = typeof req.body?.keys?.auth === 'string' ? req.body.keys.auth.trim() : '';
    const result = await saveUserPushSubscription({
      userId: auth.userId,
      endpoint,
      p256dh,
      auth: authKey,
      userAgent: String(req.headers['user-agent'] || ''),
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ ok: true });
  });

  router.delete('/push/unsubscribe', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : undefined;
    await removeUserPushSubscription(auth.userId, endpoint);
    res.json({ ok: true });
  });

  // ── WebRTC ICE / TURN configuration (credentials stay server-side) ───────
  router.get('/calls/ice-servers', async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;

    const iceServers: Array<{
      urls: string | string[];
      username?: string;
      credential?: string;
    }> = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ];
    let turnConfigured = false;

    const meteredDomain = process.env.METERED_TURN_DOMAIN?.trim();
    const meteredApiKey = process.env.METERED_TURN_API_KEY?.trim();
    if (meteredDomain && meteredApiKey) {
      try {
        const cleanDomain = meteredDomain.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
        const resp = await fetch(
          `https://${cleanDomain}/api/v1/turn/credentials?apiKey=${encodeURIComponent(meteredApiKey)}`,
          { signal: AbortSignal.timeout(4000) }
        );
        if (resp.ok) {
          const list = (await resp.json()) as Array<{
            urls?: string | string[];
            username?: string;
            credential?: string;
          }>;
          if (Array.isArray(list) && list.length > 0) {
            for (const entry of list) {
              if (entry.urls) {
                iceServers.push({
                  urls: entry.urls,
                  ...(entry.username ? { username: entry.username } : {}),
                  ...(entry.credential ? { credential: entry.credential } : {}),
                });
              }
            }
            turnConfigured = true;
          }
        }
      } catch {
        // Fall through to static TURN env check
      }
    }

    if (!turnConfigured) {
      const turnUrlsRaw = process.env.TURN_URLS?.trim();
      const turnUsername = process.env.TURN_USERNAME?.trim();
      const turnCredential = process.env.TURN_CREDENTIAL?.trim();
      if (turnUrlsRaw) {
        const urls = turnUrlsRaw
          .split(',')
          .map((s) => s.trim())
          .filter((s) => /^turns?:/i.test(s));
        if (urls.length > 0) {
          iceServers.push({
            urls,
            ...(turnUsername ? { username: turnUsername } : {}),
            ...(turnCredential ? { credential: turnCredential } : {}),
          });
          turnConfigured = true;
        }
      }
    }

    res.json({ iceServers, turnConfigured });
  });

  router.get('/events', (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const sinceSeq = Math.max(0, Number(req.query.sinceSeq) || 0);
    const out = getAuthorizedEventsSince(auth.userId, sinceSeq);
    res.json(out);
  });

  app.use('/api/messaging', router);
}
