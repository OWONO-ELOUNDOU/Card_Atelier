# Security Specification & Payload Audit

## Data Invariants
1. Every document in `/users/{userId}` can only be read, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. Users cannot list `/users` to prevent PII enumeration of other users' emails or business names.
3. Every document in `/cards/{cardId}` must have `ownerId == request.auth.uid`, valid field types/sizes, and immutable `ownerId` and `createdAt` fields.
4. List queries on `/cards` are strictly enforced server-side (`resource.data.ownerId == request.auth.uid`), rejecting un-scoped collection dumps.
5. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/write on `/users/{uid}` or `/cards/{cardId}`.
2. Unverified email account attempting write (`email_verified == false`).
3. Cross-user `get` on `/users/victim_uid`.
4. Collection `list` on `/users` to scrape emails.
5. Creating `/cards/{cardId}` with `ownerId: "victim_uid"` (identity spoofing).
6. Shadow field injection on `/users/{uid}` (`isAdmin: true`).
7. Shadow field injection on `/cards/{cardId}` (`verified: true`).
8. Oversized ID poisoning (`cardId` length > 128 or invalid chars like `../admin`).
9. Oversized string field injection (`title` > 100 chars or `data.fullName` > 60 chars).
10. Mutating immutable `ownerId` or `createdAt` during `update`.
11. Un-scoped `list` query on `/cards` without `where('ownerId', '==', auth.uid)`.
12. Client-forged timestamps (`updatedAt` != `request.time`).
