import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApiApp } from '../app.ts';
import { generateOpaqueToken, sha256Hex } from '../auth/crypto.ts';
import { AUTH_SESSION_COOKIE } from '../auth/routes.ts';
import { mutateAuthDb, setAuthDbFileForTests } from '../auth/store.ts';
import type { UserRecord } from '../auth/types.ts';
import { ensureUserProfileInDb, mutateProfilesDb, setProfileDbFileForTests } from '../profiles/store.ts';
import { mutateMessagingDb, setMessagingDbFileForTests } from './store.ts';

const ONE_PIXEL_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

interface TestServerCtx {
  baseUrl: string;
  close: () => Promise<void>;
  cleanup: () => void;
}

async function startIsolatedServer(): Promise<TestServerCtx> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tressle-msg-test-'));
  setAuthDbFileForTests(path.join(dir, 'auth.json'));
  setProfileDbFileForTests(path.join(dir, 'profiles.json'));
  setMessagingDbFileForTests(path.join(dir, 'messaging.json'));

  const app = createApiApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
    cleanup: () => {
      setAuthDbFileForTests(null);
      setProfileDbFileForTests(null);
      setMessagingDbFileForTests(null);
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

async function createTestUser(params: {
  id: string;
  username: string;
  fullName: string;
  email: string;
}): Promise<{ userId: string; cookie: string }> {
  const rawToken = generateOpaqueToken(32);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 3600_000).toISOString();
  const user: UserRecord = {
    id: params.id,
    fullName: params.fullName,
    username: params.username,
    displayUsername: params.username,
    email: params.email,
    avatarUrl: null,
    role: 'member',
    emailVerified: true,
    emailVerifiedAt: now,
    acceptedTermsAt: now,
    acceptedPrivacyAt: now,
    lastLoginAt: now,
    failedLoginAttempts: 0,
    lockedUntil: null,
    createdAt: now,
    updatedAt: now,
  };
  await mutateAuthDb((db) => {
    db.users.push(user);
    db.sessions.push({
      id: `sess-${params.id}-${Date.now()}`,
      userId: params.id,
      tokenHash: sha256Hex(rawToken),
      stage: 'authenticated',
      authMethod: 'google',
      deviceLabel: 'Test Runner',
      browser: 'Chrome',
      os: 'Linux',
      ipAddress: '127.0.0.1',
      userAgent: 'node-test',
      createdAt: now,
      lastActiveAt: now,
      expiresAt,
      revokedAt: null,
    });
  });
  await mutateProfilesDb((db) => {
    ensureUserProfileInDb(db, user);
  });
  return { userId: params.id, cookie: `${AUTH_SESSION_COOKIE}=${rawToken}` };
}

async function api(
  baseUrl: string,
  cookie: string,
  method: string,
  urlPath: string,
  body?: unknown
): Promise<{ status: number; json: Record<string, any> }> {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: {
      Cookie: cookie,
      'X-Requested-With': 'Pendiv',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, any>;
  return { status: res.status, json };
}

test('Tressle messaging: empty inbox, 1:1 dedup, idempotency, pagination, edit, and delete scopes', async () => {
  const ctx = await startIsolatedServer();
  try {
    const alice = await createTestUser({
      id: 'u-alice',
      username: 'alice',
      fullName: 'Alice Rivera',
      email: 'alice@example.test',
    });
    const bob = await createTestUser({
      id: 'u-bob',
      username: 'bob',
      fullName: 'Bob Chen',
      email: 'bob@example.test',
    });

    // Fresh inbox has zero fake threads or unread counts
    const initialInbox = await api(ctx.baseUrl, alice.cookie, 'GET', '/api/messaging/conversations');
    assert.equal(initialInbox.status, 200);
    assert.equal(initialInbox.json.conversations.length, 0);
    assert.equal(initialInbox.json.totalUnread, 0);

    // Creating the same 1:1 conversation twice returns the exact same thread ID
    const dm1 = await api(ctx.baseUrl, alice.cookie, 'POST', '/api/messaging/conversations', {
      type: 'direct',
      participantIds: [bob.userId],
    });
    assert.equal(dm1.status, 201);
    const convId = dm1.json.conversation.id;

    const dm2 = await api(ctx.baseUrl, bob.cookie, 'POST', '/api/messaging/conversations', {
      type: 'direct',
      participantUsername: 'alice',
    });
    assert.equal(dm2.status, 200);
    assert.equal(dm2.json.conversation.id, convId);
    assert.equal(dm2.json.created, false);

    // Idempotent send prevents duplicates
    const idemKey = 'idem-msg-001';
    const send1 = await api(ctx.baseUrl, alice.cookie, 'POST', `/api/messaging/conversations/${convId}/messages`, {
      body: 'Hello Bob!',
      clientIdempotencyKey: idemKey,
    });
    assert.equal(send1.status, 201);
    const sendDup = await api(ctx.baseUrl, alice.cookie, 'POST', `/api/messaging/conversations/${convId}/messages`, {
      body: 'Hello Bob!',
      clientIdempotencyKey: idemKey,
    });
    assert.equal(sendDup.status, 200);
    assert.equal(sendDup.json.duplicate, true);
    assert.equal(sendDup.json.message.id, send1.json.message.id);

    // Send 3 more messages for cursor pagination
    for (let i = 1; i <= 3; i += 1) {
      await api(ctx.baseUrl, bob.cookie, 'POST', `/api/messaging/conversations/${convId}/messages`, {
        body: `Reply #${i}`,
        clientIdempotencyKey: `idem-bob-${i}`,
      });
    }

    const page1 = await api(ctx.baseUrl, alice.cookie, 'GET', `/api/messaging/conversations/${convId}/messages?limit=2`);
    assert.equal(page1.status, 200);
    assert.equal(page1.json.messages.length, 2);
    assert.equal(page1.json.hasMoreOlder, true);

    const page2 = await api(
      ctx.baseUrl,
      alice.cookie,
      'GET',
      `/api/messaging/conversations/${convId}/messages?limit=2&before=${page1.json.oldestSeq}`
    );
    assert.equal(page2.status, 200);
    assert.equal(page2.json.messages.length, 2);
    assert.equal(page2.json.messages[0].body, 'Hello Bob!');

    // Edit own message sets editedAt
    const editRes = await api(ctx.baseUrl, alice.cookie, 'PATCH', `/api/messaging/messages/${send1.json.message.id}`, {
      body: 'Hello Bob (updated)!',
    });
    assert.equal(editRes.status, 200);
    assert.equal(editRes.json.message.body, 'Hello Bob (updated)!');
    assert.ok(editRes.json.message.editedAt);

    // Bob cannot edit Alice's message
    const badEdit = await api(ctx.baseUrl, bob.cookie, 'PATCH', `/api/messaging/messages/${send1.json.message.id}`, {
      body: 'Hijacked',
    });
    assert.equal(badEdit.status, 403);

    // Delete for me hides only for Bob
    const lastMsgId = page1.json.messages[1].id;
    const delMe = await api(ctx.baseUrl, bob.cookie, 'DELETE', `/api/messaging/messages/${lastMsgId}?scope=me`);
    assert.equal(delMe.status, 200);
    const bobView = await api(ctx.baseUrl, bob.cookie, 'GET', `/api/messaging/conversations/${convId}/messages?limit=10`);
    assert.ok(!bobView.json.messages.some((m: any) => m.id === lastMsgId));
    const aliceView = await api(ctx.baseUrl, alice.cookie, 'GET', `/api/messaging/conversations/${convId}/messages?limit=10`);
    assert.ok(aliceView.json.messages.some((m: any) => m.id === lastMsgId));

    // Delete for everyone tombstones for all
    const delAll = await api(ctx.baseUrl, alice.cookie, 'DELETE', `/api/messaging/messages/${send1.json.message.id}?scope=everyone`);
    assert.equal(delAll.status, 200);
    const afterAll = await api(ctx.baseUrl, bob.cookie, 'GET', `/api/messaging/conversations/${convId}/messages?limit=10`);
    const tomb = afterAll.json.messages.find((m: any) => m.id === send1.json.message.id);
    assert.equal(tomb.deletedForEveryone, true);
    assert.equal(tomb.body, '');
  } finally {
    await ctx.close();
    ctx.cleanup();
  }
});

test('Tressle messaging: non-member denial, spoofed attachment rejection, and authorized media download', async () => {
  const ctx = await startIsolatedServer();
  try {
    const alice = await createTestUser({ id: 'u-a2', username: 'alice2', fullName: 'Alice', email: 'a2@example.test' });
    const bob = await createTestUser({ id: 'u-b2', username: 'bob2', fullName: 'Bob', email: 'b2@example.test' });
    const eve = await createTestUser({ id: 'u-e2', username: 'eve2', fullName: 'Eve', email: 'e2@example.test' });

    const dm = await api(ctx.baseUrl, alice.cookie, 'POST', '/api/messaging/conversations', {
      type: 'direct',
      participantIds: [bob.userId],
    });
    const convId = dm.json.conversation.id;
    const msgRes = await api(ctx.baseUrl, alice.cookie, 'POST', `/api/messaging/conversations/${convId}/messages`, {
      body: 'Top secret project codename Aurora',
      clientIdempotencyKey: 'secret-msg-1',
    });
    const msgId = msgRes.json.message.id;

    // Eve denied on conversation, messages, send, edit, react, search
    assert.equal((await api(ctx.baseUrl, eve.cookie, 'GET', `/api/messaging/conversations/${convId}`)).status, 403);
    assert.equal((await api(ctx.baseUrl, eve.cookie, 'GET', `/api/messaging/conversations/${convId}/messages`)).status, 403);
    assert.equal(
      (
        await api(ctx.baseUrl, eve.cookie, 'POST', `/api/messaging/conversations/${convId}/messages`, {
          body: 'Intrusion',
          clientIdempotencyKey: 'eve-1',
        })
      ).status,
      403
    );
    assert.equal((await api(ctx.baseUrl, eve.cookie, 'POST', `/api/messaging/messages/${msgId}/reactions`, { emoji: '👍' })).status, 403);

    const eveSearch = await api(ctx.baseUrl, eve.cookie, 'GET', '/api/messaging/search?q=Aurora');
    assert.equal(eveSearch.status, 200);
    assert.equal(eveSearch.json.results.length, 0);

    const bobSearch = await api(ctx.baseUrl, bob.cookie, 'GET', '/api/messaging/search?q=Aurora');
    assert.equal(bobSearch.status, 200);
    assert.equal(bobSearch.json.results.length, 1);

    // Attachment upload: spoofed HTML masquerading as PNG must be rejected by magic-byte check
    const badIntent = await api(ctx.baseUrl, alice.cookie, 'POST', '/api/messaging/attachments/upload-intent', {
      conversationId: convId,
      fileName: 'avatar.png',
    });
    assert.equal(badIntent.status, 201);
    const spoofed = await api(ctx.baseUrl, alice.cookie, 'POST', badIntent.json.uploadUrl, {
      uploadToken: badIntent.json.uploadToken,
      dataUrl: `data:image/png;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`,
    });
    assert.equal(spoofed.status, 400);

    // Valid 1x1 PNG upload succeeds and is accessible only to members
    const goodIntent = await api(ctx.baseUrl, alice.cookie, 'POST', '/api/messaging/attachments/upload-intent', {
      conversationId: convId,
      fileName: 'pixel.png',
    });
    assert.equal(goodIntent.status, 201);
    const uploaded = await api(ctx.baseUrl, alice.cookie, 'POST', goodIntent.json.uploadUrl, {
      uploadToken: goodIntent.json.uploadToken,
      dataUrl: `data:image/png;base64,${ONE_PIXEL_PNG_BASE64}`,
    });
    assert.equal(uploaded.status, 200);
    assert.equal(uploaded.json.attachment.mediaType, 'image');
    assert.equal(uploaded.json.attachment.width, 1);
    assert.equal(uploaded.json.attachment.height, 1);

    const contentUrl = uploaded.json.attachment.url;
    const bobDownload = await fetch(`${ctx.baseUrl}${contentUrl}`, { headers: { Cookie: bob.cookie } });
    assert.equal(bobDownload.status, 200);
    assert.equal(bobDownload.headers.get('x-content-type-options'), 'nosniff');

    const eveDownload = await fetch(`${ctx.baseUrl}${contentUrl}`, { headers: { Cookie: eve.cookie } });
    assert.equal(eveDownload.status, 403);
  } finally {
    await ctx.close();
    ctx.cleanup();
  }
});

test('Tressle messaging: group roles, invite join, DM privacy, read receipts, and preview redaction', async () => {
  const ctx = await startIsolatedServer();
  try {
    const owner = await createTestUser({ id: 'u-own', username: 'owner1', fullName: 'Owner', email: 'own@example.test' });
    const member = await createTestUser({ id: 'u-mem', username: 'member1', fullName: 'Member', email: 'mem@example.test' });
    const outsider = await createTestUser({ id: 'u-out', username: 'out1', fullName: 'Outsider', email: 'out@example.test' });

    // Create group
    const grp = await api(ctx.baseUrl, owner.cookie, 'POST', '/api/messaging/conversations', {
      type: 'group',
      title: 'Core Builders',
      participantIds: [member.userId],
    });
    assert.equal(grp.status, 201);
    const gid = grp.json.conversation.id;

    // Member cannot escalate role or edit group details
    assert.equal(
      (await api(ctx.baseUrl, member.cookie, 'PATCH', `/api/messaging/conversations/${gid}`, { title: 'Hacked' })).status,
      403
    );
    assert.equal(
      (
        await api(ctx.baseUrl, member.cookie, 'PATCH', `/api/messaging/conversations/${gid}/members/${member.userId}`, {
          role: 'admin',
        })
      ).status,
      403
    );

    // Owner enables invite code; outsider joins
    const inv = await api(ctx.baseUrl, owner.cookie, 'PATCH', `/api/messaging/conversations/${gid}`, {
      inviteEnabled: true,
    });
    assert.equal(inv.status, 200);
    const code = inv.json.conversation.inviteCode;
    assert.ok(code);

    const joined = await api(ctx.baseUrl, outsider.cookie, 'POST', '/api/messaging/conversations/join', {
      inviteCode: code,
    });
    assert.equal(joined.status, 200);
    assert.equal(joined.json.conversation.members.length, 3);

    // Privacy: outsider disables DM, read receipts, presence, and previews
    const prefRes = await api(ctx.baseUrl, outsider.cookie, 'PATCH', '/api/messaging/preferences', {
      allowDirectMessagesFrom: 'none',
      readReceiptsEnabled: false,
      presenceEnabled: false,
      previewEnabled: false,
    });
    assert.equal(prefRes.status, 200);

    // Owner cannot start direct DM to outsider who set DM policy to 'none'
    const blockedDm = await api(ctx.baseUrl, owner.cookie, 'POST', '/api/messaging/conversations', {
      type: 'direct',
      participantIds: [outsider.userId],
    });
    assert.equal(blockedDm.status, 403);

    // Notification preview redaction works when previewEnabled is false
    const dmPriv = await api(ctx.baseUrl, owner.cookie, 'POST', '/api/messaging/conversations', {
      type: 'direct',
      participantIds: [member.userId],
    });
    const privConvId = dmPriv.json.conversation.id;
    await api(ctx.baseUrl, member.cookie, 'PATCH', '/api/messaging/preferences', {
      previewEnabled: false,
      readReceiptsEnabled: false,
    });
    const privateSend = await api(
      ctx.baseUrl,
      owner.cookie,
      'POST',
      `/api/messaging/conversations/${privConvId}/messages`,
      { body: 'Confidential payroll figure 99999', clientIdempotencyKey: 'priv-1' }
    );
    assert.equal(privateSend.status, 201);
    const notifs = await api(ctx.baseUrl, member.cookie, 'GET', '/api/messaging/notifications');
    assert.equal(notifs.status, 200);
    assert.ok(notifs.json.notifications.length >= 1);
    const latestNotif = notifs.json.notifications[0];
    assert.ok(!latestNotif.preview.includes('99999'), 'Hidden preview preference must redact message body');

    // Read receipt hidden when member disables readReceiptsEnabled
    await api(ctx.baseUrl, member.cookie, 'POST', `/api/messaging/conversations/${privConvId}/read`, {
      lastReadMessageId: privateSend.json.message.id,
    });
    const ownerMsgs = await api(
      ctx.baseUrl,
      owner.cookie,
      'GET',
      `/api/messaging/conversations/${privConvId}/messages`
    );
    const sent = ownerMsgs.json.messages.find((m: any) => m.id === privateSend.json.message.id);
    assert.notEqual(sent.deliveryStatus, 'read');

    // Blocking a user prevents sending messages in existing thread
    await mutateMessagingDb(() => undefined);
    await mutateProfilesDb((db) => {
      db.accounts[member.userId].blockedUsers.push({
        userId: owner.userId,
        username: 'owner1',
        displayName: 'Owner',
        blockedAt: new Date().toISOString(),
        restrictedOnly: false,
      });
    });
    const afterBlock = await api(
      ctx.baseUrl,
      owner.cookie,
      'POST',
      `/api/messaging/conversations/${privConvId}/messages`,
      { body: 'After block', clientIdempotencyKey: 'blk-1' }
    );
    assert.equal(afterBlock.status, 403);
  } finally {
    await ctx.close();
    ctx.cleanup();
  }
});

test('Tressle messaging: OS WebPush subscription lifecycle and WebRTC ICE server endpoint', async () => {
  const ctx = await startIsolatedServer();
  try {
    const user = await createTestUser({
      id: 'u-push',
      username: 'pushuser',
      fullName: 'Push User',
      email: 'push@example.test',
    });

    // Status works and returns honest configured state without exposing private key
    const st0 = await api(ctx.baseUrl, user.cookie, 'GET', '/api/messaging/push/status');
    assert.equal(st0.status, 200);
    assert.equal(typeof st0.json.configured, 'boolean');
    assert.equal(st0.json.privateKey, undefined);
    assert.equal(st0.json.subscriptionCount, 0);

    // Rejects non-HTTPS push endpoints
    const badSub = await api(ctx.baseUrl, user.cookie, 'POST', '/api/messaging/push/subscribe', {
      endpoint: 'http://insecure.example/push',
      keys: { p256dh: 'abc', auth: 'def' },
    });
    assert.equal(badSub.status, 400);

    // Persists valid HTTPS subscription
    const endpoint = 'https://fcm.googleapis.com/fcm/send/test-sub-123';
    const goodSub = await api(ctx.baseUrl, user.cookie, 'POST', '/api/messaging/push/subscribe', {
      endpoint,
      keys: { p256dh: 'test-p256dh-key', auth: 'test-auth-key' },
    });
    assert.equal(goodSub.status, 201);

    const st1 = await api(ctx.baseUrl, user.cookie, 'GET', '/api/messaging/push/status');
    assert.equal(st1.json.subscriptionCount, 1);

    // Unsubscribe removes endpoint
    const unsub = await api(ctx.baseUrl, user.cookie, 'DELETE', '/api/messaging/push/unsubscribe', {
      endpoint,
    });
    assert.equal(unsub.status, 200);

    const st2 = await api(ctx.baseUrl, user.cookie, 'GET', '/api/messaging/push/status');
    assert.equal(st2.json.subscriptionCount, 0);

    // ICE server endpoint returns STUN list + turnConfigured flag
    const ice = await api(ctx.baseUrl, user.cookie, 'GET', '/api/messaging/calls/ice-servers');
    assert.equal(ice.status, 200);
    assert.ok(Array.isArray(ice.json.iceServers) && ice.json.iceServers.length >= 1);
    assert.equal(typeof ice.json.turnConfigured, 'boolean');
  } finally {
    await ctx.close();
    ctx.cleanup();
  }
});

test('Tressle messaging: users can delete others messages for me only and cannot delete others for everyone', async () => {
  const ctx = await startIsolatedServer();
  try {
    const sender = await createTestUser({ id: 'u-del-a', username: 'dela', fullName: 'Del A', email: 'dela@example.test' });
    const peer = await createTestUser({ id: 'u-del-b', username: 'delb', fullName: 'Del B', email: 'delb@example.test' });

    const conv = await api(ctx.baseUrl, sender.cookie, 'POST', '/api/messaging/conversations', {
      type: 'direct',
      participantIds: [peer.userId],
    });
    assert.equal(conv.status, 201);
    const convId = conv.json.conversation.id;

    const sent = await api(ctx.baseUrl, sender.cookie, 'POST', `/api/messaging/conversations/${convId}/messages`, {
      body: 'Keep this message',
    });
    assert.equal(sent.status, 201);
    const msgId = sent.json.message.id;

    // Peer cannot delete sender's message for everyone
    const peerEveryone = await api(ctx.baseUrl, peer.cookie, 'DELETE', `/api/messaging/messages/${msgId}?scope=everyone`);
    assert.equal(peerEveryone.status, 403);

    // Peer CAN delete sender's message for me
    const peerMe = await api(ctx.baseUrl, peer.cookie, 'DELETE', `/api/messaging/messages/${msgId}?scope=me`);
    assert.equal(peerMe.status, 200);

    // Sender still sees their own message
    const senderMsgs = await api(ctx.baseUrl, sender.cookie, 'GET', `/api/messaging/conversations/${convId}/messages`);
    assert.equal(senderMsgs.status, 200);
    assert.equal(senderMsgs.json.messages.length, 1);
    assert.equal(senderMsgs.json.messages[0].canDeleteForEveryone, true);

    // Peer no longer sees the message
    const peerMsgs = await api(ctx.baseUrl, peer.cookie, 'GET', `/api/messaging/conversations/${convId}/messages`);
    assert.equal(peerMsgs.status, 200);
    assert.equal(peerMsgs.json.messages.length, 0);
  } finally {
    await ctx.close();
    ctx.cleanup();
  }
});

