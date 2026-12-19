# Surin MEC Portal — Firestore Security Specification & Dirty Dozen

## 1. Data Invariants

- **Default Deny**: Catch-all `match /{document=**} { allow read, write: if false; }` is declared first.
- **No Unbounded Reads on Sensitive Data**:
  - `logbookEntries`, `pdpaConsents`, `academicSync`, `users`, `users/{userId}/private`, and `admins` never expose `allow read, list: if true` or blanket `allow list: if isSignedIn()`.
  - Public readers may only read `publicPortal/{sectionId}`, `roomBookings/{bookingId}` (whose public view masks student PII), and `test/{docId}` (`get` only).
- **Single-Doc ID Validation**:
  - Every `get`, `create`, `update`, and `delete` checks `isValidId(docId)` (`docId.size() >= 1 && docId.size() <= 128 && docId.matches('^[a-zA-Z0-9_-]+$')`). Never placed inside `allow list`.
- **No `get()` / `exists()` in `allow list`**:
  - `allow list` rules rely exclusively on `true` (public docs) or `resource.data` + verified auth token claims (`isBootstrapAdmin()`), never `get()` or `exists()`.
- **Role & Admin Guardrails**:
  - Bootstrapped admin email (`ekkarat01.sur@gmail.com`) MUST also have `request.auth.token.email_verified == true`.
  - Users creating `/users/{userId}` can only self-assign `role == 'student'` (unless already `isAdmin()`). Self-escalation to `faculty`, `course_officer`, or `admin` is forbidden on both `create` and `update`.
- **Ownership & Field Immutability**:
  - Documents with `authorUid` require `authorUid == request.auth.uid` on `create` and keep `authorUid == existing().authorUid` immutable on `update`.
  - `createdAt == request.time` on `create` and `createdAt == existing().createdAt` immutable on `update`; `updatedAt == request.time` on both `create` and `update`.
- **Terminal State Lockouts**:
  - Once a `RoomBookingDoc` reaches `'ไม่อนุมัติ'` or `'ยกเลิกแล้ว'`, non-admins cannot reopen or mutate it.
  - Once a `LogbookEntryDoc` reaches `'approved'`, the student author cannot overwrite clinical details or downgrade status (only `isAdmin()` or staff reviewer may revise/manage).
- **Field Schema & Bounds**:
  - Every `create` checks `keys().hasAll(...)` and `keys().hasOnly(...)` and validates field types, enums, and `maxLength`.
  - Every `update` validates `isValid...(incoming())` AND constrains mutations via `affectedKeys().hasOnly(...)` or `isAdmin()`.

## 2. The Dirty Dozen — Adversarial Attack Payloads

1. **Privilege Escalation on Signup**: User creates `/users/{uid}` with `role: 'admin'` -> **DENIED** (`role == 'student'` enforced for non-admins).
2. **Self-Promotion via Update**: Student updates `/users/{uid}` changing `role: 'faculty'` -> **DENIED** (`affectedKeys()` forbids `role` mutation by non-admin).
3. **Spoofed Admin Email Without Verification**: Unverified auth token claims `email: 'ekkarat01.sur@gmail.com'` with `email_verified: false` -> **DENIED** (`email_verified == true` required).
4. **Unauthenticated E-Logbook List**: Visitor queries `collection('logbookEntries')` -> **DENIED**.
5. **Cross-Student E-Logbook Snooping**: Student A reads Student B's `/logbookEntries/{id}` -> **DENIED**.
6. **Student Self-Approving Own E-Logbook**: Student creates `/logbookEntries/{id}` with `status: 'approved'` or updates own pending entry to `status: 'approved'` -> **DENIED**.
7. **Mutating Locked Approved Logbook**: Student updates `procedure`/`reflection` after preceptor approved entry -> **DENIED**.
8. **Forging Timestamp**: Client sends backdated `createdAt` or `updatedAt` instead of `serverTimestamp()` -> **DENIED** (`== request.time`).
9. **Spoofing `authorUid` on Room Booking**: User A creates `/roomBookings/{id}` with `authorUid: 'userB'` -> **DENIED**.
10. **Reopening Cancelled Booking**: Non-admin updates `/roomBookings/{id}` where `existing().status == 'ยกเลิกแล้ว'` back to `'ยืนยันการจอง'` -> **DENIED**.
11. **Oversized Payload DoS**: Non-admin or admin attempts `publicPortal/{sectionId}` with `payloadJson.size() > 850000` -> **DENIED**.
12. **PII Leak in User Directory Listing**: Signed-in student lists `/users` or `/pdpaConsents` of other users -> **DENIED**.
13. **Student Reading Staff-Only Student Scores Slice**: Signed-in student gets `/academicSync/studentScores` or `/academicSync/advisingNotes` -> **DENIED** (`isStaffReviewer()` required).
14. **Student Writing Academic Sync Slice**: Signed-in student attempts `create`/`update` on `/academicSync/gradingConfigs` -> **DENIED** (`isStaffReviewer()` required).
