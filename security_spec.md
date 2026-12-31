# Tressle Firestore Security Specification

## Collections & Access Rules
- `userProfiles/{userId}`:
  - Read (`get`): owner only (`request.auth.uid == userId`), `isValidId(userId)`.
  - List: denied (prevent enumeration).
  - Create: owner only (`email_verified == true`), strict field allow-list, size caps on every string & array, immutable `uid` and `createdAt`, `birthdayLocked` cannot revert once true.
  - Update: owner only (`email_verified == true`), validation helper enforced, `affectedKeys().hasOnly(...)` allow-list, immutable `uid` and `createdAt`, cannot unset `birthdayLocked` or overwrite an already-locked `birthday`.
  - Delete: owner only (`isValidId(userId)`).
- `userPrefs/{userId}`:
  - Read (`get`): owner only (`request.auth.uid == userId`), `isValidId(userId)`.
  - List: denied.
  - Create/Update: owner only (`email_verified == true`), strict field allow-list, max 200 favorite IDs, immutable `uid`.
  - Delete: owner only.
- Everything else (`/{document=**}`): default deny (`allow read, write: if false;`).

## Sensitive Auth Data Isolation
Password hashes (Argon2id/scrypt), encrypted TOTP secrets (AES-256-GCM), recovery code hashes, verification OTP hashes, password reset tokens, magic link tokens, OAuth state nonces, passkey public keys, and session tokens are NEVER exposed to client-side Firestore.
