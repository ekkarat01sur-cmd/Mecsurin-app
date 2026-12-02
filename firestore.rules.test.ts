// Security Rules Behavioral Test Plan (vitest / @firebase/rules-unit-testing compatible)
// Covers all 12 Dirty Dozen payloads and valid happy paths defined in security_spec.md

export interface RuleTestCase {
  id: string;
  title: string;
  actor: 'anonymous' | 'student_a' | 'student_b' | 'faculty' | 'bootstrap_admin' | 'unverified_admin';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expect: 'allow' | 'deny';
  note: string;
}

export const FIRESTORE_SECURITY_TEST_MATRIX: RuleTestCase[] = [
  {
    id: 'DD-01',
    title: 'Deny self-escalation to admin on /users/{uid} create',
    actor: 'student_a',
    operation: 'create',
    path: '/users/student_a',
    expect: 'deny',
    note: 'Payload sets role: "admin" instead of "student"',
  },
  {
    id: 'DD-02',
    title: 'Deny self-promotion to faculty on /users/{uid} update',
    actor: 'student_a',
    operation: 'update',
    path: '/users/student_a',
    expect: 'deny',
    note: 'affectedKeys includes role',
  },
  {
    id: 'DD-03',
    title: 'Deny unverified bootstrap admin email token',
    actor: 'unverified_admin',
    operation: 'create',
    path: '/publicPortal/orgProfile',
    expect: 'deny',
    note: 'request.auth.token.email_verified == false must not pass isBootstrapAdmin()',
  },
  {
    id: 'DD-04',
    title: 'Deny unauthenticated list of /logbookEntries',
    actor: 'anonymous',
    operation: 'list',
    path: '/logbookEntries',
    expect: 'deny',
    note: 'Strict PDPA/PHI protection on clinical logbook records',
  },
  {
    id: 'DD-05',
    title: 'Deny cross-student get on /logbookEntries/{id}',
    actor: 'student_b',
    operation: 'get',
    path: '/logbookEntries/entry_by_student_a',
    expect: 'deny',
    note: 'Owner check rejects non-owner student',
  },
  {
    id: 'DD-06',
    title: 'Deny student creating logbook directly with approved status',
    actor: 'student_a',
    operation: 'create',
    path: '/logbookEntries/entry_new',
    expect: 'deny',
    note: 'Author creation must start with status == "pending"',
  },
  {
    id: 'DD-07',
    title: 'Deny student mutating logbook after status == approved',
    actor: 'student_a',
    operation: 'update',
    path: '/logbookEntries/entry_approved',
    expect: 'deny',
    note: 'Terminal approved state cannot be modified by student author',
  },
  {
    id: 'DD-08',
    title: 'Deny forged client timestamp on roomBooking create',
    actor: 'student_a',
    operation: 'create',
    path: '/roomBookings/book_1',
    expect: 'deny',
    note: 'createdAt and updatedAt must equal request.time',
  },
  {
    id: 'DD-09',
    title: 'Deny spoofing authorUid on roomBooking create',
    actor: 'student_a',
    operation: 'create',
    path: '/roomBookings/book_spoof',
    expect: 'deny',
    note: 'authorUid must match request.auth.uid',
  },
  {
    id: 'DD-10',
    title: 'Deny non-admin reopening cancelled room booking',
    actor: 'student_a',
    operation: 'update',
    path: '/roomBookings/book_cancelled',
    expect: 'deny',
    note: 'Terminal statuses ("ยกเลิกแล้ว", "ไม่อนุมัติ") locked for non-admin',
  },
  {
    id: 'DD-11',
    title: 'Deny oversized publicPortal payload exceeding 850KB bound',
    actor: 'bootstrap_admin',
    operation: 'create',
    path: '/publicPortal/activityGallery',
    expect: 'deny',
    note: 'payloadJson.size() <= 850000 prevents 1MB limit failure',
  },
  {
    id: 'DD-12',
    title: 'Deny student listing /users or another user private contact',
    actor: 'student_a',
    operation: 'get',
    path: '/users/student_b/private/contact',
    expect: 'deny',
    note: 'Private PII isolated to owner UID and verified admins',
  },
  {
    id: 'HP-01',
    title: 'Allow anonymous visitor reading /publicPortal/{sectionId}',
    actor: 'anonymous',
    operation: 'get',
    path: '/publicPortal/orgProfile',
    expect: 'allow',
    note: 'Public institutional overview & announcements are intentionally public',
  },
  {
    id: 'HP-02',
    title: 'Allow verified bootstrap admin creating /publicPortal/{sectionId}',
    actor: 'bootstrap_admin',
    operation: 'create',
    path: '/publicPortal/orgProfile',
    expect: 'allow',
    note: 'Verified ekkarat01.sur@gmail.com writes sanitized section doc with serverTimestamp()',
  },
  {
    id: 'HP-03',
    title: 'Allow signed-in owner creating PDPA consent record',
    actor: 'student_a',
    operation: 'create',
    path: '/pdpaConsents/consent_student_a',
    expect: 'allow',
    note: 'Owner creates consent doc with matching authorUid and serverTimestamp()',
  },
];
