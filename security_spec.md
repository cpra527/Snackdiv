# PenDiv Firestore Security Specification

## Collections & Access Rules
- `userProfiles/{userId}`:
  - Read (`get`): owner only (`request.auth.uid == userId`).
  - List: denied (prevent enumeration).
  - Create/Update: owner only, strict field allow-list, size caps, immutable `uid` and `createdAt`, valid `defaultPreviewTheme` enum (`dark` | `light`).
  - Delete: owner only.
- `userPrefs/{userId}`:
  - Read (`get`): owner only (`request.auth.uid == userId`).
  - List: denied.
  - Create/Update: owner only, strict field allow-list, max 200 favorite IDs, immutable `uid`.
  - Delete: owner only.
- Everything else (`/{document=**}`): default deny (`allow read, write: if false;`).

## Sensitive Auth Data Isolation
Password hashes (Argon2id), encrypted TOTP secrets (AES-256-GCM), recovery code hashes, verification OTP hashes, password reset tokens, magic link tokens, OAuth state nonces, passkey public keys, and session tokens are stored exclusively on the backend server inside `data/auth.json` and are NEVER exposed to client-side Firestore.
