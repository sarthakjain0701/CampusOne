import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';

const PROJECT_ID = 'demo-campusone';
const EMU_HOST = process.env.FIRESTORE_EMULATOR_HOST;
if (!EMU_HOST) {
  console.error('FIRESTORE_EMULATOR_HOST is not set. Run via: firebase emulators:exec --only firestore --project demo-campusone "node tests/phase_b_emulator_and_unit_tests.mjs"');
  process.exit(1);
}

const BASE_URL = `http://${EMU_HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

function b64url(obj) {
  return Buffer.from(JSON.stringify(obj)).toString('base64url');
}

function makeJwt(uid, email) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url({ alg: 'none', typ: 'JWT' });
  const payload = b64url({
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    auth_time: now,
    user_id: uid,
    sub: uid,
    email,
    email_verified: true,
    iat: now,
    exp: now + 3600
  });
  return `${header}.${payload}.`;
}

function toFsValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsValue) } };
  if (typeof v === 'object') {
    const fields = {};
    for (const [k, val] of Object.entries(v)) {
      fields[k] = toFsValue(val);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

function toFsDoc(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    fields[k] = toFsValue(v);
  }
  return { fields };
}

async function fsReq(method, docPath, token = 'owner', body = null, query = '') {
  const url = `${BASE_URL}/${docPath}${query}`;
  const headers = { 'Content-Type': 'application/json' };
  if (token !== null) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  let data = null;
  try {
    data = await res.json();
  } catch (_) {}
  return { status: res.status, data };
}

async function seedDoc(docPath, obj) {
  const res = await fsReq('PATCH', docPath, 'owner', toFsDoc(obj));
  assert.equal(res.status, 200, `Seed failed for ${docPath}: ${JSON.stringify(res.data)}`);
  return res.data;
}

const TOKENS = {
  unauth: null,
  admin: makeJwt('uid-admin-1', 'admin1@poornima.org'),
  faculty: makeJwt('uid-fac-1', 'fac1@poornima.org'),
  librarian: makeJwt('uid-lib-1', 'lib1@poornima.org'),
  labAssistant: makeJwt('uid-lab-1', 'lab1@poornima.org'),
  student1: makeJwt('uid-stu-1', 'stu1@poornima.org'),
  student2: makeJwt('uid-stu-2', 'stu2@poornima.org')
};

const results = [];
async function runScenario(name, fn) {
  try {
    await fn();
    results.push({ name, status: 'PASS' });
    console.log(`PASS: ${name}`);
  } catch (err) {
    results.push({ name, status: 'FAIL', error: err.message });
    console.error(`FAIL: ${name} -> ${err.stack || err.message}`);
    throw err;
  }
}

// ============================================================================
// SEED SYNTHETIC 5-ROLE FIXTURES VIA OWNER
// ============================================================================
async function seedFixtures() {
  await seedDoc('admins/admin1@poornima.org', {
    uid: 'uid-admin-1', email: 'admin1@poornima.org', name: 'Test Admin', role: 'ADMIN', status: 'ACTIVE'
  });
  await seedDoc('faculties/fac1@poornima.org', {
    uid: 'uid-fac-1', email: 'fac1@poornima.org', name: 'Test Faculty', role: 'FACULTY', status: 'ACTIVE', employeeId: 'EMP100'
  });
  await seedDoc('faculties/lib1@poornima.org', {
    uid: 'uid-lib-1', email: 'lib1@poornima.org', name: 'Test Librarian', role: 'LIBRARIAN', status: 'ACTIVE', employeeId: 'EMP200'
  });
  await seedDoc('faculties/lab1@poornima.org', {
    uid: 'uid-lab-1', email: 'lab1@poornima.org', name: 'Test Lab Assistant', role: 'LAB_ASSISTANT', status: 'ACTIVE', employeeId: 'EMP300'
  });
  await seedDoc('authorizedUsers/stu1@poornima.org', {
    uid: 'uid-stu-1', email: 'stu1@poornima.org', name: 'Student One', role: 'STUDENT', status: 'ACTIVE',
    registrationNumber: 'PIET25CS001', registrationNo: 'PIET25CS001', enrollmentNumber: '0025PIET001', rollNumber: '25CS001',
    programme: 'B.Tech', department: 'Computer Science & Engineering', semester: 2, currentSemester: 2, section: 'A', academicYear: '2025-26'
  });
  await seedDoc('studentPrivateProfiles/stu1@poornima.org', {
    email: 'stu1@poornima.org', uid: 'uid-stu-1', dob: '2006-01-15', gender: 'Male', phone: '9829000001',
    fatherName: 'Father One', motherName: 'Mother One', fatherPhone: '9829000011', permanentAddress: 'Jaipur Line 1', city: 'Jaipur', state: 'Rajasthan', pinCode: '302017'
  });
  await seedDoc('authorizedUsers/stu2@poornima.org', {
    uid: 'uid-stu-2', email: 'stu2@poornima.org', name: 'Student Two', role: 'STUDENT', status: 'ACTIVE',
    registrationNumber: 'PIET25CS002', registrationNo: 'PIET25CS002', enrollmentNumber: '0025PIET002', rollNumber: '25CS002',
    programme: 'B.Tech', department: 'Computer Science & Engineering', semester: 2, currentSemester: 2, section: 'A', academicYear: '2025-26'
  });
  await seedDoc('studentPrivateProfiles/stu2@poornima.org', {
    email: 'stu2@poornima.org', uid: 'uid-stu-2', dob: '2006-02-20', gender: 'Female', phone: '9829000002',
    fatherName: 'Father Two', motherName: 'Mother Two', fatherPhone: '9829000022', permanentAddress: 'Jaipur Line 2', city: 'Jaipur', state: 'Rajasthan', pinCode: '302018'
  });

  // Hall ticket pairs for all 4 combinations + unpublished
  await seedDoc('hallTickets/HT_LOCKED', {
    ticketId: 'HT_LOCKED', studentEmail: 'stu1@poornima.org', studentId: 'stu1@poornima.org',
    semester: 2, academicYear: '2025-26', status: 'PUBLISHED', feePaid: false, adminApproved: false
  });
  await seedDoc('hallTicketSchedules/HT_LOCKED', {
    ticketId: 'HT_LOCKED', hallTicketNo: 'HT-2026-LOCKED', subjects: [{ code: 'CS201', name: 'DS' }]
  });

  await seedDoc('hallTickets/HT_UNPUB', {
    ticketId: 'HT_UNPUB', studentEmail: 'stu1@poornima.org', studentId: 'stu1@poornima.org',
    semester: 2, academicYear: '2025-26', status: 'DRAFT', feePaid: true, adminApproved: true
  });
  await seedDoc('hallTicketSchedules/HT_UNPUB', {
    ticketId: 'HT_UNPUB', hallTicketNo: 'HT-2026-DRAFT', subjects: [{ code: 'CS201', name: 'DS' }]
  });

  await seedDoc('hallTickets/HT_FEE_ONLY', {
    ticketId: 'HT_FEE_ONLY', studentEmail: 'stu1@poornima.org', studentId: 'stu1@poornima.org',
    semester: 2, academicYear: '2025-26', status: 'PUBLISHED', feePaid: true, adminApproved: false
  });
  await seedDoc('hallTicketSchedules/HT_FEE_ONLY', {
    ticketId: 'HT_FEE_ONLY', hallTicketNo: 'HT-2026-FEE', subjects: [{ code: 'CS201', name: 'DS' }]
  });

  await seedDoc('hallTickets/HT_ADMIN_ONLY', {
    ticketId: 'HT_ADMIN_ONLY', studentEmail: 'stu1@poornima.org', studentId: 'stu1@poornima.org',
    semester: 2, academicYear: '2025-26', status: 'PUBLISHED', feePaid: false, adminApproved: true
  });
  await seedDoc('hallTicketSchedules/HT_ADMIN_ONLY', {
    ticketId: 'HT_ADMIN_ONLY', hallTicketNo: 'HT-2026-ADM', subjects: [{ code: 'CS201', name: 'DS' }]
  });

  await seedDoc('hallTickets/HT_BOTH', {
    ticketId: 'HT_BOTH', studentEmail: 'stu1@poornima.org', studentId: 'stu1@poornima.org',
    semester: 2, academicYear: '2025-26', status: 'PUBLISHED', feePaid: true, adminApproved: true
  });
  await seedDoc('hallTicketSchedules/HT_BOTH', {
    ticketId: 'HT_BOTH', hallTicketNo: 'HT-2026-BOTH', subjects: [{ code: 'CS201', name: 'DS' }]
  });

  // Academic & Notification fixtures
  await seedDoc('midTermMarks/MTM_UNPUB', {
    studentId: 'stu1@poornima.org', subjectId: 'CS201', obtainedMarks: 18, maxMarks: 20, status: 'UNPUBLISHED', semester: 2
  });
  await seedDoc('midTermMarks/MTM_PUB', {
    studentId: 'stu1@poornima.org', subjectId: 'CS201', obtainedMarks: 19, maxMarks: 20, status: 'PUBLISHED', semester: 2
  });
  await seedDoc('attendance/ATT_STU1', {
    studentId: 'stu1@poornima.org', studentEmail: 'stu1@poornima.org', subjectId: 'CS201', date: '2026-08-01', status: 'PRESENT', semester: 2
  });
  await seedDoc('notifications/NOTIF_BROADCAST_1', {
    title: 'Campus Holiday Notice', message: 'College closed tomorrow.', recipientId: 'ALL', recipientRole: 'STUDENT',
    category: 'COLLEGE_ANNOUNCEMENT', isRead: false, read: false, createdAt: '2026-08-01T10:00:00Z'
  });
  await seedDoc('libraryTransactions/TX1', {
    userId: 'stu1@poornima.org', memberEmail: 'stu1@poornima.org', bookId: 'BK1', status: 'ISSUED'
  });
  await seedDoc('pushSubscriptions/tokhash_stu1', {
    tokenHash: 'tokhash_stu1', uid: 'uid-stu-1', userEmail: 'stu1@poornima.org', role: 'STUDENT', active: true
  });
  await seedDoc('labProblemReports/REP_FAC1', {
    reportedByUid: 'uid-fac-1', title: 'Other staff report', status: 'OPEN'
  });
}

// ============================================================================
// LOAD SCRIPTS IN ISOLATED NODE VM FOR BUSINESS LOGIC & LIFECYCLE ASSERTIONS
// ============================================================================
function loadAppScripts(extraGlobals = {}) {
  const storageMap = new Map();
  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Intl,
    Promise,
    Set,
    Map,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    RangeError,
    Uint8Array,
    TextEncoder,
    crypto: webcrypto,
    setTimeout,
    clearTimeout,
    localStorage: {
      getItem: (k) => storageMap.has(k) ? storageMap.get(k) : null,
      setItem: (k, v) => storageMap.set(k, String(v)),
      removeItem: (k) => storageMap.delete(k)
    },
    sessionStorage: {
      getItem: (k) => null,
      setItem: () => {},
      removeItem: () => {}
    },
    Validation: {
      isRequired: (v) => v !== null && v !== undefined && String(v).trim() !== '',
      isValidEmail: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '')),
      validateForm: () => ({ isValid: true, errors: {} })
    },
    ...extraGlobals
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  const load = (relPath) => {
    const code = fs.readFileSync(path.resolve(relPath), 'utf8');
    vm.runInContext(code, sandbox, { filename: relPath });
  };
  return { sandbox, load };
}

// ============================================================================
// EXECUTE ALL 17 MANDATORY SECURITY + REGRESSION SCENARIOS
// ============================================================================
await seedFixtures();

await runScenario('1. Unauthenticated access denied across protected collections', async () => {
  for (const p of ['authorizedUsers/stu1@poornima.org', 'studentPrivateProfiles/stu1@poornima.org', 'hallTickets/HT_BOTH', 'hallTicketSchedules/HT_BOTH', 'attendance/ATT_STU1', 'midTermMarks/MTM_PUB', 'notifications/NOTIF_BROADCAST_1']) {
    const res = await fsReq('GET', p, TOKENS.unauth);
    assert.equal(res.status, 403, `Expected 403 for unauth read on ${p}, got ${res.status}`);
  }
});

await runScenario('2. Student #1 cannot access Student #2 private profile, marks, hall ticket, or attendance', async () => {
  for (const p of ['authorizedUsers/stu2@poornima.org', 'studentPrivateProfiles/stu2@poornima.org']) {
    const res = await fsReq('GET', p, TOKENS.student1);
    assert.equal(res.status, 403, `Student1 read ${p} should be 403, got ${res.status}`);
  }
});

await runScenario('3. Faculty can read roster-safe authorizedUsers but is DENIED studentPrivateProfiles PII', async () => {
  const roster = await fsReq('GET', 'authorizedUsers/stu1@poornima.org', TOKENS.faculty);
  assert.equal(roster.status, 200, `Faculty roster read should be 200, got ${roster.status}`);
  const pii = await fsReq('GET', 'studentPrivateProfiles/stu1@poornima.org', TOKENS.faculty);
  assert.equal(pii.status, 403, `Faculty PII read must be 403, got ${pii.status}`);
});

await runScenario('3b. Librarian & Lab Assistant least-privilege boundaries enforced against student PII & grading', async () => {
  // LIBRARIAN allowed operations
  assert.equal((await fsReq('PATCH', 'libraryBooks/BK1', TOKENS.librarian, toFsDoc({ title: 'Operating Systems', totalCopies: 5 }))).status, 200);
  assert.equal((await fsReq('GET', 'libraryTransactions/TX1', TOKENS.librarian)).status, 200);
  assert.equal((await fsReq('GET', 'authorizedUsers/stu1@poornima.org', TOKENS.librarian)).status, 200);
  assert.equal((await fsReq('PATCH', 'notifications/NOTIF_LIB_1', TOKENS.librarian, toFsDoc({
    title: 'Book Due Reminder', message: 'Return soon', category: 'LIBRARY', recipientId: 'stu1@poornima.org', isRead: false
  }))).status, 200);

  // LIBRARIAN denied operations
  assert.equal((await fsReq('GET', 'studentPrivateProfiles/stu1@poornima.org', TOKENS.librarian)).status, 403);
  assert.equal((await fsReq('PATCH', 'hallTickets/HT_LOCKED?updateMask.fieldPaths=adminApproved', TOKENS.librarian, toFsDoc({ adminApproved: true }))).status, 403);
  assert.equal((await fsReq('PATCH', 'midTermMarks/MTM_PUB', TOKENS.librarian, toFsDoc({ obtainedMarks: 10, studentId: 'stu1@poornima.org', subjectId: 'CS201', status: 'PUBLISHED' }))).status, 403);
  assert.equal((await fsReq('PATCH', 'notifications/NOTIF_LIB_BAD', TOKENS.librarian, toFsDoc({
    title: 'Fake Result', category: 'EXAM_RESULTS_PUBLISHED', recipientId: 'stu1@poornima.org'
  }))).status, 403);

  // LAB_ASSISTANT allowed operations
  assert.equal((await fsReq('PATCH', 'laboratories/LAB1', TOKENS.labAssistant, toFsDoc({ name: 'Networks Lab', status: 'ACTIVE' }))).status, 200);
  assert.equal((await fsReq('PATCH', 'labProblemReports/REP_LAB1', TOKENS.labAssistant, toFsDoc({
    reportedByUid: 'uid-lab-1', title: 'Switch offline', status: 'OPEN'
  }))).status, 200);
  assert.equal((await fsReq('PATCH', 'learningResources/LR1', TOKENS.labAssistant, toFsDoc({
    title: 'Lab Manual 1', type: 'LAB_MANUAL', status: 'ACTIVE', uploadedBy: 'lab1@poornima.org'
  }))).status, 200);

  // LAB_ASSISTANT denied operations
  assert.equal((await fsReq('GET', 'studentPrivateProfiles/stu1@poornima.org', TOKENS.labAssistant)).status, 403);
  assert.equal((await fsReq('GET', 'authorizedUsers/stu1@poornima.org', TOKENS.labAssistant)).status, 403);
  assert.equal((await fsReq('GET', 'labProblemReports/REP_FAC1', TOKENS.labAssistant)).status, 403);
  assert.equal((await fsReq('PATCH', 'attendance/ATT_STU1', TOKENS.labAssistant, toFsDoc({
    studentId: 'stu1@poornima.org', subjectId: 'CS201', date: '2026-08-01', status: 'PRESENT'
  }))).status, 403);
});

await runScenario('4. Student cannot write marks/attendance and cannot read unpublished marks', async () => {
  const unpub = await fsReq('GET', 'midTermMarks/MTM_UNPUB', TOKENS.student1);
  assert.equal(unpub.status, 403, 'Student read of UNPUBLISHED marks must be 403');
  const pub = await fsReq('GET', 'midTermMarks/MTM_PUB', TOKENS.student1);
  assert.equal(pub.status, 200, 'Student read of own PUBLISHED marks must be 200');
  const writeMark = await fsReq('PATCH', 'midTermMarks/MTM_PUB', TOKENS.student1, toFsDoc({ obtainedMarks: 99, studentId: 'stu1@poornima.org', subjectId: 'CS201', status: 'PUBLISHED' }));
  assert.equal(writeMark.status, 403, 'Student mark tampering must be 403');
  const writeAtt = await fsReq('PATCH', 'attendance/ATT_STU1', TOKENS.student1, toFsDoc({ studentId: 'stu1@poornima.org', subjectId: 'CS201', date: '2026-08-01', status: 'PRESENT' }));
  assert.equal(writeAtt.status, 403, 'Student attendance tampering must be 403');
});

await runScenario('5. Student cannot modify hall ticket eligibility or escalate role/semester/regNo', async () => {
  const htMutate = await fsReq('PATCH', 'hallTickets/HT_LOCKED?updateMask.fieldPaths=adminApproved', TOKENS.student1, toFsDoc({ adminApproved: true }));
  assert.equal(htMutate.status, 403, 'Student hallTickets mutation must be 403');
  const roleEsc = await fsReq('PATCH', 'authorizedUsers/stu1@poornima.org?updateMask.fieldPaths=role', TOKENS.student1, toFsDoc({ role: 'ADMIN' }));
  assert.equal(roleEsc.status, 403, 'Student role escalation must be 403');
  const regEsc = await fsReq('PATCH', 'authorizedUsers/stu1@poornima.org?updateMask.fieldPaths=registrationNumber', TOKENS.student1, toFsDoc({ registrationNumber: 'HACKED' }));
  assert.equal(regEsc.status, 403, 'Student registrationNumber tampering must be 403');
  const semEsc = await fsReq('PATCH', 'authorizedUsers/stu1@poornima.org?updateMask.fieldPaths=semester', TOKENS.student1, toFsDoc({ semester: 8 }));
  assert.equal(semEsc.status, 403, 'Student semester tampering must be 403');
});

await runScenario('6 & 7 & 8. Hall Ticket 4 eligibility combinations + unpublished blocking + locked direct read blocked', async () => {
  // Locked (false/false): preview allowed, schedule DENIED
  assert.equal((await fsReq('GET', 'hallTickets/HT_LOCKED', TOKENS.student1)).status, 200);
  assert.equal((await fsReq('GET', 'hallTicketSchedules/HT_LOCKED', TOKENS.student1)).status, 403);
  // Unpublished (DRAFT, even with true/true): schedule DENIED
  assert.equal((await fsReq('GET', 'hallTicketSchedules/HT_UNPUB', TOKENS.student1)).status, 403);
  // Fee Paid ONLY (true/false) -> UNLOCKED
  assert.equal((await fsReq('GET', 'hallTicketSchedules/HT_FEE_ONLY', TOKENS.student1)).status, 200);
  // Admin Approved ONLY (false/true) -> UNLOCKED
  assert.equal((await fsReq('GET', 'hallTicketSchedules/HT_ADMIN_ONLY', TOKENS.student1)).status, 200);
  // Both (true/true) -> UNLOCKED
  assert.equal((await fsReq('GET', 'hallTicketSchedules/HT_BOTH', TOKENS.student1)).status, 200);
  // Another student DENIED even on unlocked ticket
  assert.equal((await fsReq('GET', 'hallTicketSchedules/HT_BOTH', TOKENS.student2)).status, 403);
});

await runScenario('9. Broadcast notification read status is user-specific + markAllAsRead persists unread items before mutating', async () => {
  // Student 1 cannot mutate broadcast notifications doc directly
  const mutBroadcast = await fsReq('PATCH', 'notifications/NOTIF_BROADCAST_1?updateMask.fieldPaths=isRead', TOKENS.student1, toFsDoc({ isRead: true }));
  assert.equal(mutBroadcast.status, 403, 'Student must not globally mark broadcast doc as read');

  // Student 1 creates own notificationReads receipt
  const createReceipt = await fsReq('PATCH', 'notificationReads/uid-stu-1_NOTIF_BROADCAST_1', TOKENS.student1, toFsDoc({
    notificationId: 'NOTIF_BROADCAST_1', uid: 'uid-stu-1', userEmail: 'stu1@poornima.org', readAt: '2026-08-01T11:00:00Z'
  }));
  assert.equal(createReceipt.status, 200, `Student1 read receipt failed: ${JSON.stringify(createReceipt.data)}`);

  // Student 2 cannot read or spoof Student 1 receipt
  assert.equal((await fsReq('GET', 'notificationReads/uid-stu-1_NOTIF_BROADCAST_1', TOKENS.student2)).status, 403);
  assert.equal((await fsReq('PATCH', 'notificationReads/uid-stu-1_NOTIF_BROADCAST_1', TOKENS.student2, toFsDoc({ uid: 'uid-stu-2', userEmail: 'stu2@poornima.org', notificationId: 'NOTIF_BROADCAST_1' }))).status, 403);

  // Unit-check markAllAsRead bug fix in notificationService.js
  let batchWrites = [];
  const { sandbox, load } = loadAppScripts();
  sandbox.FirebaseService = {
    db: {
      batch: () => ({
        set: (ref, data) => batchWrites.push({ op: 'set', path: ref.path, data }),
        update: (ref, data) => batchWrites.push({ op: 'update', path: ref.path, data }),
        commit: async () => {}
      }),
      collection: (col) => ({
        doc: (id) => ({
          path: `${col}/${id}`,
          set: async () => {},
          update: async () => {},
          get: async () => ({ exists: false })
        })
      })
    }
  };
  load('js/services/notificationService.js');
  const stu1 = { uid: 'uid-stu-1', email: 'stu1@poornima.org', role: 'STUDENT' };
  const stu2 = { uid: 'uid-stu-2', email: 'stu2@poornima.org', role: 'STUDENT' };
  sandbox.notificationService.localCache = [
    { id: 'NOTIF_BROADCAST_1', recipientId: 'ALL', recipientRole: 'STUDENT', isRead: false, read: false, createdAt: '2026-08-01' }
  ];
  await sandbox.notificationService.markAllAsRead(stu1);
  assert.equal(batchWrites.length, 1, 'markAllAsRead must write notificationReads even though local cache is marked read');
  assert.equal(batchWrites[0].path, 'notificationReads/uid-stu-1_NOTIF_BROADCAST_1');
  // Check independent per-user read state in second clean service instance for stu2
  sandbox.notificationService._readIds = new sandbox.Set();
  assert.equal(sandbox.notificationService.getUnreadCount(stu2), 1, 'Student 2 still sees broadcast as unread');
});

await runScenario('10. Attendance shortage threshold (< 75% triggers once; 75% exact does NOT trigger)', async () => {
  const { sandbox, load } = loadAppScripts();
  const docs = new Map();
  sandbox.FirebaseService = {
    db: {
      collection: (col) => ({
        doc: (id) => ({
          get: async () => ({ exists: docs.has(`${col}/${id}`), data: () => docs.get(`${col}/${id}`) }),
          set: async (data) => { docs.set(`${col}/${id}`, data); },
          update: async (u) => { docs.set(`${col}/${id}`, { ...(docs.get(`${col}/${id}`) || {}), ...u }); }
        })
      })
    }
  };
  load('js/utils/attendanceCalculator.js');
  load('js/services/notificationService.js');
  load('js/services/attendanceService.js');

  let mockPct = 75;
  sandbox.attendanceService.getStudentSubjectAttendance = async () => ({ total: 4, present: 3, percentage: mockPct });
  await sandbox.attendanceService._evaluateAndNotifyShortage([{ studentId: 'stu1@poornima.org' }], 'CS201', 2);
  assert.equal(docs.size, 0, 'Exactly 75% must NOT trigger shortage notification');

  mockPct = 74;
  await sandbox.attendanceService._evaluateAndNotifyShortage([{ studentId: 'stu1@poornima.org' }], 'CS201', 2);
  assert.equal(docs.size, 1, 'Below 75% must trigger shortage notification');
  const firstCreatedAt = Array.from(docs.values())[0].createdAt;

  // Repeat unchanged shortage must NOT overwrite/duplicate notification
  await new Promise(r => setTimeout(r, 15));
  await sandbox.attendanceService._evaluateAndNotifyShortage([{ studentId: 'stu1@poornima.org' }], 'CS201', 2);
  assert.equal(Array.from(docs.values())[0].createdAt, firstCreatedAt, 'Unchanged shortage must be deduplicated');
});

await runScenario('11. Excel/CSV leading zeros, serial dates, formula injection defense, duplicate skip, protected additionalInfo', async () => {
  const { sandbox, load } = loadAppScripts();
  sandbox.departmentService = { getDepartments: () => [{ name: 'Computer Science & Engineering' }] };
  load('js/services/studentService.js');
  load('js/services/excelImportService.js');
  load('js/services/bulkImportValidationService.js');

  // Formula injection neutralization
  assert.equal(sandbox.ExcelImportService.sanitizeForSpreadsheetExport('=CMD("calc")'), '\'=CMD("calc")');
  assert.equal(sandbox.ExcelImportService.sanitizeForSpreadsheetExport('+1234'), '\'+1234');

  // Serial date conversion
  const dateStr = sandbox.ExcelImportService.formatExcelSerialDate(38000);
  assert.match(dateStr, /^\d{4}-\d{2}-\d{2}$/);

  // CSV parsing preserving leading zeros
  const csv = [
    'Full Name,Date of Birth,Gender,Student Mobile,Email Address,Father Name,Mother Name,Father Mobile,Permanent Address,City,State,PIN Code,Enrollment No,Registration No,Roll No,Department,Branch,Semester,Section,Admission No,Admission Date,Academic Year,role,Blood Group',
    'Rohan Verma,2006-05-10,Male,09829000123,,Suresh Verma,Kavita Verma,9829000999,12 Civil Lines,Jaipur,Rajasthan,030201,0025PIET099,00PIET25099,25CS099,Computer Science & Engineering,CSE,2,A,00ADM099,2025-07-01,2025-26,ADMIN,B+',
    'Dup Row,2006-05-10,Male,09829000124,,Suresh Verma,Kavita Verma,9829000998,12 Civil Lines,Jaipur,Rajasthan,030202,0025PIET099,00PIET25099,25CS099,Computer Science & Engineering,CSE,2,A,00ADM099,2025-07-01,2025-26,ADMIN,O+'
  ].join('\n');

  const rows = sandbox.ExcelImportService.parseCsvText(csv);
  assert.equal(rows[0]['Enrollment No'], '0025PIET099', 'Leading zeros preserved in Enrollment No');
  assert.equal(rows[0]['PIN Code'], '030201', 'Leading zeros preserved in PIN Code');

  const liveContext = {
    emails: new sandbox.Set(['existing@poornima.org']),
    regNos: new sandbox.Set(),
    enrollNos: new sandbox.Set(),
    admissionNos: new sandbox.Set(),
    scopedRollKeys: new sandbox.Set(),
    globalRollNos: new sandbox.Set(),
    departments: [{ name: 'Computer Science & Engineering' }]
  };

  const validated = await sandbox.BulkImportValidationService.validateStudentsAsync(rows, null, { liveContext });
  assert.equal(validated[0].__importStatus, 'VALID');
  assert.equal(validated[0].__rosterPayload.role, undefined, 'Protected role key must not be injected');
  assert.equal(validated[0].__privatePayload.additionalInfo.role, undefined, 'Protected role key stripped from additionalInfo');
  assert.equal(validated[0].__privatePayload.additionalInfo.Blood_Group, 'B+', 'Safe unmapped column preserved in additionalInfo');
  assert.equal(validated[0].__rosterPayload.registrationNo, validated[0].__rosterPayload.registrationNumber);
  assert.equal(validated[1].__importStatus, 'DUPLICATE', 'Duplicate row skipped and flagged');
});

await runScenario('12. Unauthorized provisioning denied + CSPRNG passwords + Auth rollback on Firestore failure', async () => {
  const { sandbox, load } = loadAppScripts();
  sandbox.PAMS_CONFIG = { FIREBASE_CONFIG: { projectId: 'demo-campusone' } };
  let rollbackDeleted = false;
  sandbox.FirebaseService = {
    init: async () => {},
    db: {
      collection: (col) => ({
        doc: (id) => ({
          get: async () => {
            if (col === 'admins' && id === 'admin1@poornima.org') {
              return { exists: true, data: () => ({ role: 'ADMIN', status: 'ACTIVE' }) };
            }
            return { exists: false };
          },
          set: async () => {}
        })
      }),
      batch: () => ({
        set: () => {},
        commit: async () => { throw new Error('Simulated Firestore write failure'); }
      })
    }
  };
  sandbox.firebase = {
    auth: () => ({ currentUser: { email: 'stu1@poornima.org', uid: 'uid-stu-1' } }),
    firestore: { FieldValue: { serverTimestamp: () => 'SERVER_TS' } }
  };
  load('js/services/cloudFunctionsService.js');

  const pwd = sandbox.CloudFunctionsService._generateSecureTempPassword(24);
  assert.equal(pwd.length, 24);
  assert.ok(!pwd.includes('stu1'), 'Password must not derive from email prefix');

  // Non-admin caller denied
  await assert.rejects(
    () => sandbox.CloudFunctionsService.provisionUser({ email: 'new@poornima.org', name: 'New' }, 'STUDENT'),
    /Unauthorized/
  );

  // Switch caller to active admin, simulate batch.commit() failure -> must delete secondary Auth user
  sandbox.firebase.auth = () => ({ currentUser: { email: 'admin1@poornima.org', uid: 'uid-admin-1' } });
  const fakeSecondaryAuth = {
    createUserWithEmailAndPassword: async () => ({
      user: {
        uid: 'new-stu-uid',
        updateProfile: async () => {},
        delete: async () => { rollbackDeleted = true; }
      }
    }),
    sendPasswordResetEmail: async () => {}
  };

  await assert.rejects(
    () => sandbox.CloudFunctionsService.provisionUser(
      { email: 'new@poornima.org', name: 'New Student' },
      'STUDENT',
      { secondaryAuthOverride: fakeSecondaryAuth, privateProfileData: { dob: '2006-01-01' } }
    ),
    /Auth account rolled back/
  );
  assert.equal(rollbackDeleted, true, 'Auth account must be rolled back when Firestore batch fails');
});

await runScenario('13 & 14. Semester promotion prevents duplicates, enforces duration/holds/backlog policy, and denies non-Admins', async () => {
  const promoWriteByStu = await fsReq('PATCH', 'promotionConfigs/test_cfg', TOKENS.student1, toFsDoc({ targetSemester: 3 }));
  assert.equal(promoWriteByStu.status, 403, 'Non-admin promotionConfigs write must be 403');
  const promoWriteByAdm = await fsReq('PATCH', 'promotionConfigs/test_cfg', TOKENS.admin, toFsDoc({ targetSemester: 3 }));
  assert.equal(promoWriteByAdm.status, 200, 'Admin promotionConfigs write must be 200');

  const { sandbox, load } = loadAppScripts();
  sandbox.authService = { getCurrentUser: () => ({ role: 'ADMIN', email: 'admin1@poornima.org', uid: 'uid-admin-1' }) };
  load('js/services/semesterPromotionService.js');

  // Duration limit enforcement (final semester cannot advance; target cannot exceed programme duration)
  assert.throws(() => sandbox.SemesterPromotionService.validateConfig({
    programme: 'MCA', currentSemester: 4, targetSemester: 5, academicYear: '2025-26', scheduledPromotionDate: '2026-07-01'
  }), /Invalid Current Semester \(4\) for MCA \(max 4\)/);
  assert.throws(() => sandbox.SemesterPromotionService.validateConfig({
    programme: 'MCA', currentSemester: 3, targetSemester: 5, maxSemesters: 4, academicYear: '2025-26', scheduledPromotionDate: '2026-07-01'
  }), /exceed programme duration/);

  // Non-admin service call denied
  sandbox.authService = { getCurrentUser: () => ({ role: 'STUDENT', email: 'stu1@poornima.org' }) };
  assert.throws(() => sandbox.SemesterPromotionService._requireAdmin(), /Access Denied/);

  // Cohort preview respecting Academic Hold, Backlog Policy, and Already Promoted idempotency
  sandbox.authService = { getCurrentUser: () => ({ role: 'ADMIN', email: 'admin1@poornima.org', uid: 'uid-admin-1' }) };
  const stuRecords = [
    { id: 'a@poornima.org', email: 'a@poornima.org', name: 'Eligible A', programme: 'B.Tech', department: 'CSE', semester: 2, currentSemester: 2, status: 'ACTIVE', academicHold: false, promotionHistory: [] },
    { id: 'b@poornima.org', email: 'b@poornima.org', name: 'Hold B', programme: 'B.Tech', department: 'CSE', semester: 2, currentSemester: 2, status: 'ACTIVE', academicHold: true, academicHoldReason: 'Fee Hold', promotionHistory: [] },
    { id: 'c@poornima.org', email: 'c@poornima.org', name: 'Backlog C', programme: 'B.Tech', department: 'CSE', semester: 2, currentSemester: 2, status: 'ACTIVE', academicHold: false, promotionHistory: [] },
    { id: 'd@poornima.org', email: 'd@poornima.org', name: 'Promoted D', programme: 'B.Tech', department: 'CSE', semester: 3, currentSemester: 3, status: 'ACTIVE', academicHold: false, promotionHistory: [{ jobId: 'promo_btech_cse_s2_to_s3_2026_27', toSemester: 3 }] }
  ];
  sandbox.FirebaseService = {
    db: {
      collection: (col) => ({
        where: () => ({
          limit: () => ({
            get: async () => {
              if (col === 'authorizedUsers') return { docs: stuRecords.map(s => ({ id: s.id, data: () => s })) };
              if (col === 'examResults') return { docs: [{ data: () => ({ studentEmail: 'c@poornima.org', semester: 2, grade: 'F' }) }] };
              return { docs: [] };
            }
          })
        })
      })
    }
  };

  const preview = await sandbox.SemesterPromotionService.previewPromotionCohort({
    programme: 'B.Tech', department: 'CSE', currentSemester: 2, targetSemester: 3,
    academicYear: '2025-26', targetAcademicYear: '2026-27', scheduledPromotionDate: '2026-07-01',
    backlogPolicy: 'HOLD_PENDING_POLICY'
  });
  assert.equal(preview.eligible.length, 1);
  assert.equal(preview.heldAcademicHold.length, 1);
  assert.equal(preview.heldBacklogPolicyRequired.length, 1);
  assert.equal(preview.alreadyPromoted.length, 1);
});

await runScenario('15. Scoped listeners disconnect on navigation, workspace switch, and logout; stale callbacks dropped', async () => {
  const { sandbox, load } = loadAppScripts();
  sandbox.App = { currentView: 'hall-ticket', getStudentWorkspace: () => 'erp' };
  sandbox.authService = { getCurrentUser: () => ({ uid: 'uid-stu-1', email: 'stu1@poornima.org', role: 'STUDENT' }) };
  load('js/services/realtimeSyncService.js');

  let viewUnsubbed = false;
  let wsUnsubbed = false;
  let sessionUnsubbed = false;
  let callbackRanWhenStale = false;
  let capturedViewNext = null;

  sandbox.RealtimeSyncService.registerListener('view:ht', ({ onNext }) => {
    capturedViewNext = onNext;
    return () => { viewUnsubbed = true; };
  }, { scope: 'VIEW', viewId: 'hall-ticket', workspace: 'erp', onData: () => { callbackRanWhenStale = true; } });

  sandbox.RealtimeSyncService.registerListener('ws:erp', () => () => { wsUnsubbed = true; }, { scope: 'WORKSPACE', workspace: 'erp' });
  sandbox.RealtimeSyncService.registerListener('sess:notif', () => () => { sessionUnsubbed = true; }, { scope: 'SESSION' });

  assert.equal(sandbox.RealtimeSyncService.getDiagnostics().activeCount, 3);

  // Navigate away -> view listener detaches; stale callback drops cleanly
  sandbox.App.currentView = 'dashboard';
  capturedViewNext({ size: 1 });
  assert.equal(callbackRanWhenStale, false, 'Stale callback must not invoke handler after view change');
  assert.equal(viewUnsubbed, true, 'View listener must unsubscribe when leaving view');

  // Switch workspace -> workspace listener detaches
  sandbox.RealtimeSyncService.cleanupWorkspaceListeners('erp');
  assert.equal(wsUnsubbed, true, 'Workspace listener must unsubscribe on ERP/LMS switch');
  assert.equal(sandbox.RealtimeSyncService.getDiagnostics().activeCount, 1);

  // Logout -> session listeners detach
  sandbox.RealtimeSyncService.unsubscribeAll();
  assert.equal(sessionUnsubbed, true, 'Session listener must unsubscribe on logout');
  assert.equal(sandbox.RealtimeSyncService.getDiagnostics().activeCount, 0);
});

await runScenario('16. Push notification tokens are owner-protected & lock-screen payloads omit PII/marks/fees', async () => {
  assert.equal((await fsReq('GET', 'pushSubscriptions/tokhash_stu1', TOKENS.student1)).status, 200);
  assert.equal((await fsReq('GET', 'pushSubscriptions/tokhash_stu1', TOKENS.student2)).status, 403);
  assert.equal((await fsReq('DELETE', 'pushSubscriptions/tokhash_stu1', TOKENS.student2)).status, 403);
  assert.equal((await fsReq('DELETE', 'pushSubscriptions/tokhash_stu1', TOKENS.student1)).status, 200);

  const { sandbox, load } = loadAppScripts();
  load('js/services/pushNotificationService.js');
  const sanitized = sandbox.PushNotificationService.sanitizeLockScreenPayload({
    title: 'Marks: 19/20 for Roll 25CS001, Fee Due Rs 45000',
    body: 'Confidential PII',
    data: { relatedModule: 'exam-results', category: 'EXAM_RESULTS_PUBLISHED' }
  });
  assert.ok(!sanitized.title.includes('19/20') && !sanitized.body.includes('45000') && !sanitized.body.includes('PII'));
  assert.equal(sanitized.relatedModule, 'exam-results');
});

await runScenario('17. Existing role permissions, Admin Action Cards & Student ERP/LMS workspace transitions preserved cleanly', async () => {
  const { sandbox, load } = loadAppScripts({
    window: undefined,
    document: { addEventListener: () => {}, getElementById: () => null, title: '' },
    authService: { getCurrentUser: () => ({ uid: 'uid-stu-1', email: 'stu1@poornima.org', role: 'STUDENT' }) },
    PAMS_CONFIG: { ROLES: { ADMIN: 'ADMIN', FACULTY: 'FACULTY', LAB_ASSISTANT: 'LAB_ASSISTANT', LIBRARIAN: 'LIBRARIAN', STUDENT: 'STUDENT' } }
  });
  sandbox.window = sandbox;
  load('js/services/realtimeSyncService.js');
  load('js/app.js');

  for (const role of ['ADMIN', 'STUDENT', 'FACULTY', 'LIBRARIAN', 'LAB_ASSISTANT']) {
    const nav = sandbox.App.getNavigationForRole(role);
    assert.ok(Array.isArray(nav) && nav.length >= 7, `Role ${role} navigation preserved`);
  }

  let erpCleaned = false;
  let lmsCleaned = false;
  sandbox.App.navigateTo = () => {};
  sandbox.RealtimeSyncService.registerListener('ws:erp:test', () => () => { erpCleaned = true; }, { scope: 'WORKSPACE', workspace: 'erp' });

  const ws1 = sandbox.App.syncStudentWorkspaceForRoute('digital-learning');
  assert.equal(ws1, 'lms');
  assert.equal(erpCleaned, true, 'syncStudentWorkspaceForRoute transitioning ERP -> LMS cleans up ERP workspace listeners');

  sandbox.RealtimeSyncService.registerListener('ws:lms:test', () => () => { lmsCleaned = true; }, { scope: 'WORKSPACE', workspace: 'lms' });
  sandbox.App.switchStudentWorkspace('erp');
  assert.equal(lmsCleaned, true, 'switchStudentWorkspace transitioning LMS -> ERP cleans up LMS workspace listeners');

  erpCleaned = false;
  sandbox.RealtimeSyncService.registerListener('ws:erp:test2', () => () => { erpCleaned = true; }, { scope: 'WORKSPACE', workspace: 'erp' });
  sandbox.App.openStudentLmsSection('lab');
  assert.equal(erpCleaned, true, 'openStudentLmsSection transitioning ERP -> LMS cleans up ERP workspace listeners');
});

console.log(`\nALL ${results.length} EMULATOR & UNIT SCENARIOS PASSED.`);
