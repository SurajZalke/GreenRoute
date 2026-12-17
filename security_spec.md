# Security Specification & Threat Model — GreenRoute

## 1. Data Invariants
1. **Verified Identity**: All database writes and list queries require an authenticated user with `request.auth.token.email_verified == true`.
2. **Role Integrity (Anti-Privilege-Escalation)**: Users creating their own `/users/{uid}` document can only set `role: 'user'` unless they are a bootstrapped admin (`surajzalke724@gmail.com`) or listed in `/admins/{uid}`. Users cannot mutate their own `role` field on update.
3. **PII Isolation**: Email addresses and phone numbers are isolated into `/users/{userId}/private/contact` (owner & admin only) and `/eventAlerts/{alertId}/private/contact` (creator & verified staff only).
4. **Temporal & Author Immutability**: `createdAt` must equal `request.time` on creation and remain immutable on update. `updatedAt` must equal `request.time` on every write. Creator/owner UID fields cannot change after creation.
5. **Terminal State Locking**: Once an `EventWasteAlert` reaches `Completed` or a `MissedPickupReport` reaches `Resolved` (or `RoleRequest` leaves `Pending`), non-admin writes cannot re-open or alter the outcome.
6. **Strict Schema & Bounds**: Every collection validates required and allowed keys (`hasAll` + `hasOnly`), type safety, string lengths, enum allowlists, and `isValidId` on single-document operations.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Role Self-Escalation**: Non-admin creates `/users/{uid}` with `role: "municipality"`. -> Expect `PERMISSION_DENIED`.
2. **Role Mutation on Update**: Existing `user` updates `/users/{uid}` changing `role` from `"user"` to `"worker"`. -> Expect `PERMISSION_DENIED`.
3. **Unverified Email Write**: User with `email_verified: false` tries to create a `CollectionRecord`. -> Expect `PERMISSION_DENIED`.
4. **Shadow Ghost Field**: User submits `CollectionRecord` with extra `"isApproved": true` field. -> Expect `PERMISSION_DENIED`.
5. **PII Snooping (User Contact)**: User A reads `/users/{userB}/private/contact`. -> Expect `PERMISSION_DENIED`.
6. **PII Snooping (Event Phone)**: Regular user B reads `/eventAlerts/{alertId}/private/contact` created by user A. -> Expect `PERMISSION_DENIED`.
7. **Timestamp Forgery**: User submits `createdAt` backdated to `2020-01-01` instead of `serverTimestamp()`. -> Expect `PERMISSION_DENIED`.
8. **ID Poisoning**: User writes to `/collectionRecords/invalid$id!@#` or a 200-char ID. -> Expect `PERMISSION_DENIED`.
9. **Terminal State Re-opening**: Non-admin updates `MissedPickupReport` with `status: "Resolved"` back to `"Reported"`. -> Expect `PERMISSION_DENIED`.
10. **Unauthorized Dispatch Override**: Regular `user` updates `EventWasteAlert` status from `"Sent"` to `"Dispatched"`. -> Expect `PERMISSION_DENIED`.
11. **Array Type/Size Poisoning**: User creates `EventWasteAlert` with `wasteTypes` containing 20 elements or numeric elements. -> Expect `PERMISSION_DENIED`.
12. **Blanket Unscoped Read on Private Contacts**: Unauthenticated or non-admin user runs a `list` query on `/roleRequests` for another user's UID. -> Expect `PERMISSION_DENIED`.
