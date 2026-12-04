# Kelajak Markazi Olimpiadasi — Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: All unmatched paths in Firestore are denied for both reads and writes (`match /{document=**} { allow read, write: if false; }`).
2. **Admin-Only Management**: Only verified administrators (`isAdmin()`: `request.auth != null && request.auth.token.email_verified == true && (request.auth.token.email == 'computeruz559@gmail.com' || exists(/databases/$(database)/documents/admins/$(request.auth.uid)))`) can create, edit, or delete olympiads, questions, students, lookup records, teacher credentials, or delete test attempts.
3. **No Roster Enumeration**: `students` is readable and listable only by `isAdmin()`. `studentLookup` allows single-document `get` by deterministic SHA-256 hash ID only (`allow list: if isAdmin();`), preventing roster scraping.
4. **Strict Referential Integrity**: Every `Question` requires its parent `Olympiad` to exist; every `Registration` and `Attempt` requires both its referenced `Olympiad` and `Student` to exist.
5. **Immutable Attempts**: Once a student submits an `Attempt` (`isSubmitted == true`), it cannot be overwritten or modified by non-admins. Only `isAdmin()` can delete an `Attempt`.
6. **Strict Schema & Size Guards**: Every document enforces exact key allowlists (`hasAll` + `hasOnly`), string length bounds, numeric ranges, ID regexes (`^[a-zA-Z0-9_-]+$`), and server timestamps (`request.time`) on creation/update.

## 2. The "Dirty Dozen" Payloads
1. Unauthenticated write to `/olympiads/oly-1` -> `PERMISSION_DENIED` (only `isAdmin()` can create olympiads).
2. Unauthenticated `list` query on `/students` -> `PERMISSION_DENIED`.
3. Unauthenticated `list` query on `/studentLookup` -> `PERMISSION_DENIED`.
4. Unauthenticated read/write on `/settings/teacher_auth` -> `PERMISSION_DENIED`.
5. Spoofed admin write with `email_verified: false` -> `PERMISSION_DENIED`.
6. Oversized document ID (`> 128` chars or invalid characters like `../evil`) -> `PERMISSION_DENIED` via `isValidId()`.
7. Shadow update adding `isAdmin: true` or `extraField: 1` on `/registrations/{id}` -> `PERMISSION_DENIED` via `hasOnly()`.
8. Updating a submitted `/attempts/{id}` to inflate `score` by non-admin -> `PERMISSION_DENIED`.
9. Creating a `/registrations/{id}` referencing a non-existent `studentId` -> `PERMISSION_DENIED` via `exists()`.
10. Creating an `/attempts/{id}` with forged server timestamp (`finishedAt` != `request.time`) -> `PERMISSION_DENIED`.
11. Updating `/olympiads/{id}` by non-admin to change `priceUzs` or `title` -> `PERMISSION_DENIED` (non-admin update only allows `participantsCount` +1 increment + `updatedAt`).
12. Deleting an `/attempts/{id}` by non-admin -> `PERMISSION_DENIED`.
