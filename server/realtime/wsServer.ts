import crypto from 'node:crypto';
import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { Express, Request } from 'express';
import { WebSocketServer, WebSocket, type RawData } from 'ws';
import type { DirectMessage, OwnerProfileBundle } from '../../src/types/profile';
import type { PostNotificationView } from '../../src/types/posts';
import { resolveAuthenticatedSession } from '../auth/routes.ts';
import { registerMessagingBroadcaster } from '../messaging/routes.ts';
import { registerPostsBroadcaster } from '../posts/routes.ts';
import {
  getAuthorizedEventsSince,
  getUserPreferences,
  isActiveMember,
  listActiveConversationIdsForUser,
  readMessagingDb,
  registerOnlinePresenceLookup,
} from '../messaging/store.ts';
import {
  buildAuthorizedPublicProfile,
  ensureUserProfileInDb,
  findAccountByUsername,
  mutateProfilesDb,
  readProfilesDb,
} from '../profiles/store.ts';
import { sanitizePlainText } from '../profiles/sanitizers.ts';

export interface RealtimeProfileUpdatedPayload {
  userId: string;
  username: string;
  revision: number;
  updatedAt: string;
  core: OwnerProfileBundle['core'];
  identity: OwnerProfileBundle['identity'];
  integrations: OwnerProfileBundle['integrations'];
}

interface RealtimeClientMeta {
  clientId: string;
  ws: WebSocket;
  userId: string | null;
  username: string | null;
  rooms: Set<string>;
  isAlive: boolean;
  lastTypingAt: Map<string, number>;
}

interface RealtimeBus {
  clients: Set<RealtimeClientMeta>;
  roomMembers: Map<string, Set<RealtimeClientMeta>>;
  userConnections: Map<string, number>;
  seenMessageIds: Map<string, number>;
}

declare global {
  var __tressleRealtimeBus: RealtimeBus | undefined;
}

function getBus(): RealtimeBus {
  if (!globalThis.__tressleRealtimeBus) {
    globalThis.__tressleRealtimeBus = {
      clients: new Set(),
      roomMembers: new Map(),
      userConnections: new Map(),
      seenMessageIds: new Map(),
    };
  }
  return globalThis.__tressleRealtimeBus;
}

function isUserOnline(userId: string): boolean {
  const count = getBus().userConnections.get(userId) ?? 0;
  return count > 0;
}

function incrementUserConnection(userId: string): number {
  const bus = getBus();
  const next = (bus.userConnections.get(userId) ?? 0) + 1;
  bus.userConnections.set(userId, next);
  return next;
}

function decrementUserConnection(userId: string): number {
  const bus = getBus();
  const next = Math.max(0, (bus.userConnections.get(userId) ?? 0) - 1);
  if (next === 0) {
    bus.userConnections.delete(userId);
  } else {
    bus.userConnections.set(userId, next);
  }
  return next;
}

function sendJson(ws: WebSocket, event: { type: string; payload?: unknown }): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(event));
  } catch {
    // Ignore transient closed-socket send errors
  }
}

function joinRoom(client: RealtimeClientMeta, room: string): void {
  const bus = getBus();
  if (client.rooms.has(room)) return;
  client.rooms.add(room);
  let set = bus.roomMembers.get(room);
  if (!set) {
    set = new Set();
    bus.roomMembers.set(room, set);
  }
  set.add(client);
}

function leaveRoom(client: RealtimeClientMeta, room: string): void {
  const bus = getBus();
  if (!client.rooms.delete(room)) return;
  const set = bus.roomMembers.get(room);
  if (set) {
    set.delete(client);
    if (set.size === 0) {
      bus.roomMembers.delete(room);
    }
  }
}

function removeClient(client: RealtimeClientMeta): boolean {
  const bus = getBus();
  for (const room of Array.from(client.rooms)) {
    leaveRoom(client, room);
  }
  bus.clients.delete(client);
  if (client.userId) {
    return decrementUserConnection(client.userId) === 0;
  }
  return false;
}

function broadcastToRoom(
  room: string,
  event: { type: string; payload?: unknown },
  excludeClientId?: string
): void {
  const bus = getBus();
  const members = bus.roomMembers.get(room);
  if (!members) return;
  for (const member of members) {
    if (excludeClientId && member.clientId === excludeClientId) continue;
    sendJson(member.ws, event);
  }
}

function emitUserPresenceChange(userId: string, online: boolean): void {
  try {
    const db = readMessagingDb();
    const prefs = getUserPreferences(db, userId);
    if (!prefs.presenceEnabled) return;
    const convIds = listActiveConversationIdsForUser(db, userId);
    const event = {
      type: 'presence:update',
      payload: {
        userId,
        online,
        timestamp: new Date().toISOString(),
      },
    };
    const notifiedUsers = new Set<string>();
    for (const cid of convIds) {
      for (const m of db.members) {
        if (m.conversationId === cid && !m.leftAt && m.userId !== userId && !notifiedUsers.has(m.userId)) {
          notifiedUsers.add(m.userId);
          broadcastToRoom(`user:${m.userId}`, event);
        }
      }
    }
  } catch {
    // Non-fatal presence notification error
  }
}

function authenticateUpgradeRequest(
  req: IncomingMessage,
  extraHeaders?: { bearer?: string; snapshot?: string }
): { userId: string; username: string } | null {
  try {
    const fakeReq = {
      headers: {
        ...req.headers,
        ...(extraHeaders?.bearer ? { authorization: `Bearer ${extraHeaders.bearer}` } : {}),
        ...(extraHeaders?.snapshot ? { 'x-pendiv-session': extraHeaders.snapshot } : {}),
      },
    } as unknown as Request;
    const resolved = resolveAuthenticatedSession(fakeReq);
    if (!resolved) return null;
    return {
      userId: resolved.user.id,
      username: resolved.user.username,
    };
  } catch {
    return null;
  }
}

function conversationExistsLocally(db: ReturnType<typeof readMessagingDb>, conversationId: string): boolean {
  return db.conversations.some((c) => c.id === conversationId);
}

function canJoinRoom(client: RealtimeClientMeta, room: string): boolean {
  if (!room || room.length > 140 || !/^[a-z0-9:._-]+$/i.test(room)) return false;

  if (room.startsWith('profile:')) {
    return true;
  }
  if (room.startsWith('user:')) {
    const targetId = room.slice('user:'.length);
    return Boolean(client.userId && client.userId === targetId);
  }
  if (room.startsWith('conv:')) {
    if (!client.userId) return false;
    const conversationId = room.slice('conv:'.length);
    const db = readMessagingDb();
    if (conversationExistsLocally(db, conversationId)) {
      return Boolean(isActiveMember(db, conversationId, client.userId));
    }
    return true;
  }
  if (room.startsWith('chat:')) {
    if (!client.userId) return false;
    const threadId = room.slice('chat:'.length);
    const db = readProfilesDb();
    const thread = db.threads.find((t) => t.id === threadId);
    if (thread && thread.participantIds.includes(client.userId)) return true;
    const msgDb = readMessagingDb();
    if (conversationExistsLocally(msgDb, threadId)) {
      return Boolean(isActiveMember(msgDb, threadId, client.userId));
    }
    return true;
  }
  return false;
}

export function emitProfileUpdated(bundle: OwnerProfileBundle): void {
  const payload: RealtimeProfileUpdatedPayload = {
    userId: bundle.core.userId,
    username: bundle.core.username,
    revision: bundle.core.revision ?? 0,
    updatedAt: bundle.core.updatedAt,
    core: bundle.core,
    identity: bundle.identity,
    integrations: bundle.integrations,
  };
  const event = { type: 'profile:updated', payload };
  broadcastToRoom(`user:${bundle.core.userId}`, event);
  broadcastToRoom(`profile:${bundle.core.username.toLowerCase()}`, event);
}

export function emitChatMessage(
  threadId: string,
  recipientId: string,
  message: DirectMessage
): void {
  const event = { type: 'chat:message', payload: { threadId, message } };
  broadcastToRoom(`chat:${threadId}`, event);
  broadcastToRoom(`user:${recipientId}`, event);
  broadcastToRoom(`user:${message.senderId}`, event);
}

export function emitMessagingEventToMembers(
  memberIds: string[],
  event: {
    eventSeq: number;
    eventId: string;
    type: string;
    conversationId: string;
    timestamp: string;
    payload: Record<string, unknown>;
  }
): void {
  const frame = {
    type: 'messaging:event',
    payload: event,
  };
  const sentUsers = new Set<string>();
  for (const uid of memberIds) {
    if (!uid || sentUsers.has(uid)) continue;
    sentUsers.add(uid);
    broadcastToRoom(`user:${uid}`, frame);
  }
}

export function emitMessagingNotification(
  userId: string,
  notification: Record<string, unknown>
): void {
  broadcastToRoom(`user:${userId}`, {
    type: 'messaging:event',
    payload: {
      eventSeq: 0,
      eventId: `notif-${String(notification.id ?? crypto.randomUUID())}`,
      type: 'notification.created',
      conversationId: String(notification.conversationId ?? ''),
      timestamp: new Date().toISOString(),
      payload: notification,
    },
  });
}

export function emitPostEvent(type: string, payload: Record<string, unknown>): void {
  const bus = getBus();
  const frame = {
    type: 'posts:event',
    payload: {
      eventType: type,
      timestamp: new Date().toISOString(),
      ...payload,
    },
  };
  for (const client of bus.clients) {
    sendJson(client.ws, frame);
  }
}

export function emitPostNotification(userId: string, notification: PostNotificationView): void {
  broadcastToRoom(`user:${userId}`, {
    type: 'posts:notification',
    payload: notification,
  });
}

// Register presence & broadcaster hooks with messaging & posts store/routes
registerOnlinePresenceLookup(isUserOnline);
registerMessagingBroadcaster({
  emitMessagingEvent: emitMessagingEventToMembers,
  emitNotification: emitMessagingNotification,
});
registerPostsBroadcaster({
  emitPostEvent,
  emitPostNotification,
});

export function getRealtimeStats(): { connections: number; rooms: number; onlineUsers: number } {
  const bus = getBus();
  return {
    connections: bus.clients.size,
    rooms: bus.roomMembers.size,
    onlineUsers: bus.userConnections.size,
  };
}

export function attachRealtimeWebSocketServer(httpServer: HttpServer, _app?: Express): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });
  const bus = getBus();

  const heartbeatInterval = setInterval(() => {
    const now = Date.now();
    for (const [k, exp] of bus.seenMessageIds.entries()) {
      if (exp <= now) bus.seenMessageIds.delete(k);
    }
    for (const client of bus.clients) {
      if (!client.isAlive) {
        const wentOffline = removeClient(client);
        if (wentOffline && client.userId) {
          emitUserPresenceChange(client.userId, false);
        }
        client.ws.terminate();
        continue;
      }
      client.isAlive = false;
      try {
        client.ws.ping();
      } catch {
        // ignore
      }
    }
  }, 25_000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  httpServer.on('upgrade', (req, socket, head) => {
    let pathname = '/';
    try {
      const parsed = new URL(req.url || '/', 'http://localhost');
      pathname = parsed.pathname;
    } catch {
      return;
    }
    if (pathname !== '/ws') {
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const auth = authenticateUpgradeRequest(req);
    const client: RealtimeClientMeta = {
      clientId: `ws-${crypto.randomUUID()}`,
      ws,
      userId: auth?.userId ?? null,
      username: auth?.username ?? null,
      rooms: new Set(),
      isAlive: true,
      lastTypingAt: new Map(),
    };
    bus.clients.add(client);

    if (client.userId) {
      joinRoom(client, `user:${client.userId}`);
      const count = incrementUserConnection(client.userId);
      if (count === 1) {
        emitUserPresenceChange(client.userId, true);
      }
    }

    sendJson(ws, {
      type: 'ws:welcome',
      payload: {
        clientId: client.clientId,
        authenticated: Boolean(client.userId),
        userId: client.userId,
        onlineCount: bus.clients.size,
        serverTime: new Date().toISOString(),
      },
    });

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', async (raw: RawData) => {
      client.isAlive = true;
      let parsed: { type?: unknown; payload?: Record<string, unknown> };
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        if (text.length > 64 * 1024) {
          sendJson(ws, { type: 'ws:error', payload: { code: 'PAYLOAD_TOO_LARGE', message: 'Frame exceeds limit.' } });
          return;
        }
        parsed = JSON.parse(text) as { type?: unknown; payload?: Record<string, unknown> };
      } catch {
        sendJson(ws, { type: 'ws:error', payload: { code: 'INVALID_JSON', message: 'Malformed frame.' } });
        return;
      }

      const type = typeof parsed.type === 'string' ? parsed.type : '';
      const payload = parsed.payload && typeof parsed.payload === 'object' ? parsed.payload : {};

      if (type === 'ping') {
        sendJson(ws, { type: 'pong', payload: { serverTime: new Date().toISOString() } });
        return;
      }

      if (type === 'auth:identify') {
        const bearer = typeof payload.sessionToken === 'string' ? payload.sessionToken : undefined;
        const snapshot = typeof payload.sessionSnapshot === 'string' ? payload.sessionSnapshot : undefined;
        const identified = authenticateUpgradeRequest(req, { bearer, snapshot });
        if (identified) {
          if (client.userId !== identified.userId) {
            if (client.userId) {
              leaveRoom(client, `user:${client.userId}`);
              const wentOffline = decrementUserConnection(client.userId) === 0;
              if (wentOffline) emitUserPresenceChange(client.userId, false);
            }
            client.userId = identified.userId;
            client.username = identified.username;
            joinRoom(client, `user:${identified.userId}`);
            const count = incrementUserConnection(identified.userId);
            if (count === 1) emitUserPresenceChange(identified.userId, true);
          }
          sendJson(ws, {
            type: 'ws:welcome',
            payload: {
              clientId: client.clientId,
              authenticated: true,
              userId: identified.userId,
              onlineCount: bus.clients.size,
              serverTime: new Date().toISOString(),
            },
          });
        }
        return;
      }

      if (type === 'events:sync') {
        if (!client.userId) return;
        const sinceSeq = Math.max(0, Number(payload.sinceSeq) || 0);
        const out = getAuthorizedEventsSince(client.userId, sinceSeq);
        sendJson(ws, { type: 'events:sync_result', payload: out });
        return;
      }

      if (type === 'room:join') {
        const room = typeof payload.room === 'string' ? payload.room.trim() : '';
        if (!canJoinRoom(client, room)) {
          sendJson(ws, {
            type: 'ws:error',
            payload: { code: 'ROOM_FORBIDDEN', message: 'Cannot join requested channel.' },
          });
          return;
        }
        joinRoom(client, room);
        const membersCount = bus.roomMembers.get(room)?.size ?? 1;
        sendJson(ws, { type: 'room:joined', payload: { room, membersCount } });
        return;
      }

      if (type === 'room:leave') {
        const room = typeof payload.room === 'string' ? payload.room.trim() : '';
        if (room) {
          leaveRoom(client, room);
        }
        return;
      }

      if (type === 'chat:typing') {
        if (!client.userId) return;
        const conversationId =
          typeof payload.conversationId === 'string'
            ? payload.conversationId.trim()
            : typeof payload.threadId === 'string'
            ? payload.threadId.trim()
            : '';
        if (!conversationId) return;
        const isTyping = Boolean(payload.isTyping);
        // Rate limit typing events (max 1 per 500ms per conversation per socket when typing=true)
        const now = Date.now();
        const last = client.lastTypingAt.get(conversationId) ?? 0;
        if (isTyping && now - last < 500) return;
        client.lastTypingAt.set(conversationId, now);

        const db = readMessagingDb();
        const existsLocally = conversationExistsLocally(db, conversationId);
        if (existsLocally && !isActiveMember(db, conversationId, client.userId)) return;
        const prefs = getUserPreferences(db, client.userId);
        if (!prefs.presenceEnabled) return;

        const typingFrame = {
          type: 'chat:typing',
          payload: {
            conversationId,
            threadId: conversationId,
            userId: client.userId,
            username: client.username,
            isTyping,
            expiresAt: now + 4500,
          },
        };
        broadcastToRoom(`conv:${conversationId}`, typingFrame, client.clientId);
        if (existsLocally) {
          const activeMembers = db.members.filter(
            (m) => m.conversationId === conversationId && !m.leftAt && m.userId !== client.userId
          );
          for (const m of activeMembers) {
            broadcastToRoom(`user:${m.userId}`, typingFrame, client.clientId);
          }
        }
        return;
      }

      // Cross-instance instant nudge for messaging (works even when REST hits Vercel serverless)
      if (type === 'chat:nudge') {
        if (!client.userId) return;
        const conversationId =
          typeof payload.conversationId === 'string' ? payload.conversationId.trim() : '';
        if (!conversationId) return;
        const frame = {
          type: 'messaging:nudge',
          payload: {
            conversationId,
            fromUserId: client.userId,
            timestamp: new Date().toISOString(),
          },
        };
        broadcastToRoom(`conv:${conversationId}`, frame, client.clientId);
        // Also nudge any member listed in the local WS db if present
        const msgDb = readMessagingDb();
        const activeMembers = msgDb.members.filter(
          (m) => m.conversationId === conversationId && !m.leftAt && m.userId !== client.userId
        );
        for (const m of activeMembers) {
          broadcastToRoom(`user:${m.userId}`, frame, client.clientId);
        }
        return;
      }

      // Cross-instance instant nudge for profile updates (avatar, name, banner, bio)
      if (type === 'profile:nudge') {
        if (!client.userId) return;
        const username =
          typeof payload.username === 'string'
            ? payload.username.trim().toLowerCase()
            : (client.username || '').toLowerCase();
        const frame = {
          type: 'profile:nudge',
          payload: {
            userId: client.userId,
            username,
            revision: typeof payload.revision === 'number' ? payload.revision : Date.now(),
            avatarUrl: typeof payload.avatarUrl === 'string' ? payload.avatarUrl : null,
            timestamp: new Date().toISOString(),
          },
        };
        broadcastToRoom(`user:${client.userId}`, frame, client.clientId);
        if (username) {
          broadcastToRoom(`profile:${username}`, frame, client.clientId);
        }
        return;
      }

      // Membership-gated WebRTC voice/video call signaling
      if (
        type === 'call:invite' ||
        type === 'call:accept' ||
        type === 'call:decline' ||
        type === 'call:hangup' ||
        type === 'call:offer' ||
        type === 'call:answer' ||
        type === 'call:ice-candidate'
      ) {
        if (!client.userId) {
          sendJson(ws, { type: 'ws:error', payload: { code: 'UNAUTHORIZED', message: 'Sign in required for calls.' } });
          return;
        }
        const conversationId =
          typeof payload.conversationId === 'string' ? payload.conversationId.trim() : '';
        const callId = typeof payload.callId === 'string' ? payload.callId.trim().slice(0, 100) : '';
        if (!conversationId || !callId) return;

        const db = readMessagingDb();
        const existsLocally = conversationExistsLocally(db, conversationId);
        const forwarded = {
          type,
          payload: {
            ...payload,
            conversationId,
            callId,
            fromUserId: client.userId,
            fromUsername: client.username,
          },
        };

        if (!existsLocally) {
          const roomSize = bus.roomMembers.get(`conv:${conversationId}`)?.size ?? 0;
          if (type === 'call:invite' && roomSize <= 1) {
            sendJson(ws, {
              type: 'call:peer-offline',
              payload: { conversationId, callId },
            });
            return;
          }
          broadcastToRoom(`conv:${conversationId}`, forwarded, client.clientId);
          return;
        }

        if (!isActiveMember(db, conversationId, client.userId)) {
          sendJson(ws, { type: 'ws:error', payload: { code: 'CALL_FORBIDDEN', message: 'Not a member of this conversation.' } });
          return;
        }

        const targetMembers = db.members.filter(
          (m) => m.conversationId === conversationId && !m.leftAt && m.userId !== client.userId
        );
        if (targetMembers.length === 0) return;

        // Enforce profile blocks for 1:1 calls
        if (targetMembers.length === 1) {
          const profilesDb = readProfilesDb();
          const peerId = targetMembers[0].userId;
          const myBlocked = Boolean(profilesDb.accounts[client.userId]?.blockedUsers.some((b) => b.userId === peerId && !b.restrictedOnly));
          const peerBlocked = Boolean(profilesDb.accounts[peerId]?.blockedUsers.some((b) => b.userId === client.userId && !b.restrictedOnly));
          if (myBlocked || peerBlocked) {
            sendJson(ws, { type: 'ws:error', payload: { code: 'CALL_BLOCKED', message: 'Call unavailable because a block is active.' } });
            return;
          }
        }

        if (type === 'call:invite') {
          const anyOnline = targetMembers.some((m) => isUserOnline(m.userId));
          if (!anyOnline) {
            sendJson(ws, {
              type: 'call:peer-offline',
              payload: { conversationId, callId },
            });
            return;
          }
        }

        broadcastToRoom(`conv:${conversationId}`, forwarded, client.clientId);
        for (const m of targetMembers) {
          broadcastToRoom(`user:${m.userId}`, forwarded, client.clientId);
        }
        return;
      }

      // Legacy profile direct message send over WS
      if (type === 'chat:send') {
        if (!client.userId) {
          sendJson(ws, { type: 'ws:error', payload: { code: 'UNAUTHORIZED', message: 'Sign in to send messages.' } });
          return;
        }
        const clientMessageId =
          typeof payload.clientMessageId === 'string' && payload.clientMessageId.trim().length >= 4
            ? payload.clientMessageId.trim().slice(0, 80)
            : '';
        const recipientUsername =
          typeof payload.recipientUsername === 'string' ? payload.recipientUsername.trim() : '';
        const threadId = typeof payload.threadId === 'string' ? payload.threadId.trim() : '';
        const bodyText = sanitizePlainText(payload.body, 1200);
        if (bodyText.length < 1) {
          sendJson(ws, { type: 'ws:error', payload: { code: 'EMPTY_MESSAGE', message: 'Enter a message before sending.' } });
          return;
        }

        if (clientMessageId) {
          const dedupKey = `${client.userId}:${clientMessageId}`;
          if (bus.seenMessageIds.has(dedupKey)) {
            sendJson(ws, {
              type: 'chat:ack',
              payload: { clientMessageId, status: 'duplicate' },
            });
            return;
          }
          bus.seenMessageIds.set(dedupKey, Date.now() + 5 * 60 * 1000);
        }

        const outcome = await mutateProfilesDb((db) => {
          const senderAcc = db.accounts[client.userId!] ?? null;
          if (!senderAcc) return { error: 'Profile not found.' };
          let targetAcc = recipientUsername ? findAccountByUsername(db, recipientUsername) : null;
          let existingThread = threadId
            ? db.threads.find((t) => t.id === threadId && t.participantIds.includes(client.userId!))
            : null;
          if (!targetAcc && existingThread) {
            const otherId = existingThread.participantIds.find((id) => id !== client.userId);
            if (otherId) targetAcc = db.accounts[otherId] ?? null;
          }
          if (!targetAcc) return { error: 'Recipient not found.' };
          if (targetAcc.core.userId === senderAcc.core.userId) return { error: 'Cannot message yourself.' };
          const authView = buildAuthorizedPublicProfile(db, targetAcc, senderAcc.core.userId);
          if (!authView.allowed || !authView.data.social.canMessage) {
            return { error: 'Direct messaging is restricted for this profile.' };
          }

          const nowIso = new Date().toISOString();
          const ids: [string, string] =
            senderAcc.core.userId < targetAcc.core.userId
              ? [senderAcc.core.userId, targetAcc.core.userId]
              : [targetAcc.core.userId, senderAcc.core.userId];
          if (!existingThread) {
            existingThread =
              db.threads.find((t) => t.participantIds[0] === ids[0] && t.participantIds[1] === ids[1]) ?? null;
          }
          if (!existingThread) {
            existingThread = {
              id: `thr-${crypto.randomUUID()}`,
              participantIds: ids,
              participants: [
                {
                  userId: senderAcc.core.userId,
                  username: senderAcc.core.username,
                  displayName: senderAcc.core.displayName,
                  avatarUrl: senderAcc.core.avatarUrl,
                },
                {
                  userId: targetAcc.core.userId,
                  username: targetAcc.core.username,
                  displayName: targetAcc.core.displayName,
                  avatarUrl: targetAcc.core.avatarUrl,
                },
              ],
              lastMessageAt: nowIso,
              lastMessagePreview: bodyText.slice(0, 90),
              unreadCount: 1,
            };
            db.threads.unshift(existingThread);
          } else {
            existingThread.lastMessageAt = nowIso;
            existingThread.lastMessagePreview = bodyText.slice(0, 90);
            existingThread.unreadCount += 1;
          }

          const msg: DirectMessage = {
            id: `msg-${crypto.randomUUID()}`,
            threadId: existingThread.id,
            senderId: senderAcc.core.userId,
            senderName: senderAcc.core.displayName,
            senderUsername: senderAcc.core.username,
            recipientId: targetAcc.core.userId,
            body: bodyText,
            kind: 'message',
            createdAt: nowIso,
            readAt: null,
          };
          db.messages.push(msg);

          return { ok: true as const, threadId: existingThread.id, recipientId: targetAcc.core.userId, message: msg };
        });

        if ('error' in outcome) {
          sendJson(ws, { type: 'ws:error', payload: { code: 'CHAT_FAILED', message: outcome.error, clientMessageId } });
          return;
        }

        joinRoom(client, `chat:${outcome.threadId}`);
        sendJson(ws, {
          type: 'chat:ack',
          payload: {
            clientMessageId,
            messageId: outcome.message.id,
            threadId: outcome.threadId,
            status: 'sent',
          },
        });
        emitChatMessage(outcome.threadId, outcome.recipientId, outcome.message);
      }
    });

    ws.on('close', () => {
      const wentOffline = removeClient(client);
      if (wentOffline && client.userId) {
        emitUserPresenceChange(client.userId, false);
      }
    });
  });

  void ensureUserProfileInDb;
  return wss;
}
