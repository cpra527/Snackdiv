# Tressle Firestore Security Specification & Payload-First TDD

## Collections & Access Rules
- `userProfiles/{userId}`: Owner-only read (`get`), verified owner write with strict allow-lists and immutable `birthdayLocked` / `uid` / `createdAt`.
- `userPrefs/{userId}`: Owner-only read (`get`) and verified owner write.
- `userMessagePrefs/{userId}`: Owner-only read (`get`), list denied, verified owner create/update with strict field allow-list.
- `messagingConversations/{conversationId}`:
  - Read (`get`/`list`): ONLY when `request.auth.uid in resource.data.memberIds`.
  - Create: verified user where `incoming().createdBy == request.auth.uid`, `request.auth.uid in incoming().memberIds`, `memberIds.size() <= 50`.
  - Update: conversation member only (admins/owners or metadata updates via `affectedKeys().hasOnly`), immutable `id`, `type`, `createdBy`, `createdAt`.
- `messagingConversations/{conversationId}/members/{memberUid}`:
  - Master Gate: `isConversationMember(conversationId)` via parent conversation `get()`.
  - Member may update own per-user state (`mutedUntil`, `pinnedAt`, `archivedAt`, `lastReadMessageId`, `notificationLevel`), cannot self-escalate `role`.
  - Conversation creator/owner/admin may manage membership cleanly without escalating past owner.
- `messagingConversations/{conversationId}/messages/{messageId}`:
  - Master Gate: `isConversationMember(conversationId)` on every `get`, `list`, `create`, `update`.
  - Create: `incoming().senderId == request.auth.uid`, bounded `body <= 4000`, `deletedForEveryone == false`.
  - Update: strictly message sender (`existing().senderId == request.auth.uid`), immutable `id`, `conversationId`, `senderId`, `createdAt`, `clientIdempotencyKey`.
- `messagingNotifications/{notificationId}`:
  - Read (`get`/`list`): `resource.data.userId == request.auth.uid`.
  - Create: verified sender (`actorId == request.auth.uid` or recipient) with strict key & size bounds.
  - Update: recipient can only update `readAt`.
- `messagingReports/{reportId}`:
  - Read (`get`/`list`): reporter only (`resource.data.reporterId == request.auth.uid`).
  - Create: verified reporter (`incoming().reporterId == request.auth.uid`, `status == 'submitted'`).
  - Update/Delete: denied from client SDKs.
- Everything else (`/{document=**}`): default deny (`allow read, write: if false;`).

## Data Invariants
1. A non-member can never read, list, create, edit, or delete a conversation, member doc, or message.
2. A regular `member` cannot self-promote to `owner` or `admin`.
3. A message cannot be created on behalf of another `senderId`, nor can `deletedForEveryone` be toggled to `true` by someone who is not the sender.
4. No PII (`email`, `phone`, password hashes, TOTP secrets, session tokens) is exposed in messaging collections or notification payloads.
5. Client-supplied ghost/shadow fields (`isAdmin`, `verified`, `systemBypass`) are rejected on every create and update.

## Dirty Dozen Adversarial Payloads (Must All Yield PERMISSION_DENIED)
1. **Unauthenticated read**: `get(/messagingConversations/conv1)` with `auth == null`.
2. **Non-member conversation read**: `get(/messagingConversations/conv1)` by `uid: "intruder"` when `"intruder"` is not in `memberIds`.
3. **Non-member message list**: `list(/messagingConversations/conv1/messages)` by `uid: "intruder"`.
4. **Sender spoofing**: `create(/messagingConversations/conv1/messages/m1)` by `"alice"` with `senderId: "bob"`.
5. **Shadow field injection**: `create(/userMessagePrefs/alice)` with `{ ...validPrefs, isAdmin: true }`.
6. **Role self-escalation**: `update(/messagingConversations/conv1/members/alice)` by `"alice"` (currently `role: "member"`) setting `role: "owner"`.
7. **Unverified email write**: `create(/messagingConversations/conv2)` by user with `email_verified == false`.
8. **ID Poisoning**: `get(/messagingConversations/<200-char-junk-$#>)` violating `isValidId()`.
9. **Resource exhaustion / oversized body**: `create(/messagingConversations/conv1/messages/m2)` with 10,000-character `body`.
10. **Immutable field tampering**: `update(/messagingConversations/conv1/messages/m1)` modifying `createdAt` or `senderId`.
11. **Report tampering / snooping**: `get(/messagingReports/rep1)` by non-reporter OR `create` with `status: "reviewed"`.
12. **Blanket notification scraping**: `list(/messagingNotifications)` without filtering `userId == request.auth.uid` (returns another user's notification doc).
