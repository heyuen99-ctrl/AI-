# Security Specification — What'sub TW 台詞工坊

## 1. Data Invariants
1. No unauthenticated user may read or write any document or call AI transcription/refinement/translation API endpoints.
2. Users must have a verified Google email (`request.auth.token.email_verified == true`) to read or write Firestore documents.
3. A `UserPreferences` document at `/users/{userId}` can only be read or written by `request.auth.uid == userId`, with `ownerId == request.auth.uid` immutable after creation.
4. A `DictionaryRule` document at `/users/{userId}/dictionary/{entryId}` requires the parent `/users/{userId}` document to exist (Master Gate), can only be read or written by `request.auth.uid == userId`, and `ownerId` and `createdAt` are immutable.
5. No PII (`email`, `phone`, `address`) is stored in Firestore.
6. All string fields enforce explicit `.size()` bounds and IDs enforce `^[a-zA-Z0-9_\\-]+$`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/{uid}`.
2. Authenticated user with `email_verified: false` attempting to create `/users/{uid}`.
3. Cross-user read (`uidA` reading `/users/{uidB}`).
4. Cross-user write (`uidA` creating `/users/{uidB}/dictionary/rule1` with `ownerId: uidB`).
5. Identity spoofing (`uidA` creating `/users/{uidA}` with `ownerId: uidB`).
6. Shadow/ghost field injection (`uidA` adding `isAdmin: true` or `role: "admin"` to `/users/{uidA}`).
7. Oversized path variable (`entryId` > 128 chars or containing invalid symbols).
8. Oversized string field (`find` > 120 chars or `contextPrompt` > 1000 chars).
9. Type poisoning (`maxCharsPerLine` set to `"16"` string or `999` out-of-range number, or `enabled` set to `"true"`).
10. Timestamp forgery (`createdAt` or `updatedAt` set to a past client timestamp instead of `request.time`).
11. Immutable field mutation (`uidA` updating `createdAt` or `ownerId` on an existing `/users/{uidA}/dictionary/{entryId}`).
12. Orphaned subcollection write (`uidA` creating `/users/{uidA}/dictionary/rule1` before `/users/{uidA}` exists).
