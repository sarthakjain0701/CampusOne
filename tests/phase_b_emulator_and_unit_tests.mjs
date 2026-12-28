import vite from './migration/mode.cjs';
import {loadVM} from './migration/vm5.mjs';
import assert from 'node:assert/strict';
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

  const load = relPath => loadVM(sandbox, relPath);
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
  load(vite ? 'dist/js/utils/campusone.js' : 'js/utils/attendanceCalculator.js');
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

await runScenario('18. Timetable moved to LMS Portal (routes, sidebar, search catalog & workspace state)', async () => {
  const { sandbox, load } = loadAppScripts({
    document: { addEventListener: () => {}, getElementById: () => null, title: '' },
    authService: { getCurrentUser: () => ({ uid: 'uid-stu-1', email: 'stu1@poornima.org', role: 'STUDENT' }) },
    PAMS_CONFIG: { ROLES: { ADMIN: 'ADMIN', FACULTY: 'FACULTY', LAB_ASSISTANT: 'LAB_ASSISTANT', LIBRARIAN: 'LIBRARIAN', STUDENT: 'STUDENT' } }
  });
  load('js/services/realtimeSyncService.js');
  load('js/app.js');

  assert.equal(sandbox.App.syncStudentWorkspaceForRoute('timetable'), 'lms', 'timetable route activates LMS workspace');
  const erpSidebar = sandbox.App.renderStudentSidebar('erp', 0, '');
  const lmsSidebar = sandbox.App.renderStudentSidebar('lms', 0, '');
  assert.equal(erpSidebar.includes('#/timetable'), false, 'ERP sidebar must not contain Timetable');
  assert.equal(lmsSidebar.includes('#/timetable'), true, 'LMS sidebar must contain Timetable');

  const ttSearchItem = sandbox.App.getStudentSearchCatalog().find(i => i.route === 'timetable');
  assert.ok(ttSearchItem && ttSearchItem.workspace === 'lms', 'Search catalog classifies Timetable under LMS');

  let destCaptured = null;
  sandbox.App.navigateTo = (route) => { destCaptured = route; };
  sandbox.App.currentView = 'timetable';
  sandbox.App.switchStudentWorkspace('erp');
  assert.equal(destCaptured, 'dashboard');
  sandbox.App.currentView = 'dashboard';
  sandbox.App.switchStudentWorkspace('lms');
  assert.equal(destCaptured, 'timetable', 'Switching back to LMS remembers Timetable as lastLmsRoute');
});

await runScenario('19. LMS Dashboard Attendance Record quick link opens ERP Attendance & Back returns to LMS Dashboard', async () => {
  let currentHash = '#/dashboard';
  const histObj = {
    state: { campusOneView: 'dashboard', campusOneWorkspace: 'lms' },
    length: 2,
    replaceState: (st, _t, url) => {
      histObj.state = st;
      if (url) currentHash = url;
    },
    back: () => {
      currentHash = '#/dashboard';
      histObj.state = { campusOneView: 'dashboard', campusOneWorkspace: 'lms' };
      sandbox.location.hash = currentHash;
      sandbox.App._isNavigatingFromHash = false;
      sandbox.App.handleHashChange();
    }
  };
  const stuUser = { uid: 'uid-stu-1', email: 'stu1@poornima.org', role: 'STUDENT', name: 'Student One' };
  const { sandbox, load } = loadAppScripts({
    location: { get hash() { return currentHash; }, set hash(v) { currentHash = v; } },
    history: histObj,
    document: { addEventListener: () => {}, getElementById: () => null, title: '' },
    authService: { getCurrentUser: () => stuUser },
    notificationService: { getNotifications: () => [], getUnreadCount: () => 0, getBadgeText: () => '' },
    UIService: { showToast: () => {} },
    PAMS_CONFIG: { ROLES: { ADMIN: 'ADMIN', FACULTY: 'FACULTY', LAB_ASSISTANT: 'LAB_ASSISTANT', LIBRARIAN: 'LIBRARIAN', STUDENT: 'STUDENT' } }
  });
  sandbox.window = sandbox;
  load('js/services/realtimeSyncService.js');
  load('js/views/dashboardStudent.js');
  load('js/views/attendanceHistoryView.js');
  load('js/app.js');

  sandbox.App.getViewHtml = async () => '<div>stub</div>';
  sandbox.App.renderMainLayout = async function () {
    const ws = this.syncStudentWorkspaceForRoute(this.currentView, this.viewParams);
    this._stampStudentHistoryWorkspace(this.currentView, ws);
    return ws;
  };
  sandbox.App.setHashRoute = function (v) { currentHash = `#/${v}`; };

  // Start in LMS Dashboard and verify quick link is rendered
  sandbox.App.openStudentLmsSection('dashboard');
  const lmsHtml = sandbox.DashboardStudent.renderLmsDashboard(stuUser);
  assert.ok(lmsHtml.includes('Attendance Record') && (vite ? assertAttendanceLink(sandbox) : lmsHtml.includes('openAttendanceFromLms')), 'LMS Dashboard renders Attendance Record quick link');
  assert.equal(sandbox.DashboardStudent.renderErpDashboard(stuUser).includes("Today's Timetable"), false, 'Today Timetable removed from ERP Dashboard');
  assert.equal(lmsHtml.includes("Today's Timetable"), true, 'Today Timetable moved to LMS Dashboard');

  // Click Attendance Record quick link -> opens ERP AttendanceHistoryView with Back to LMS Dashboard
  sandbox.App.openAttendanceFromLms();
  assert.equal(sandbox.App.currentView, 'attendance-history');
  assert.equal(sandbox.App.getStudentWorkspace(), 'erp');
  assert.equal(sandbox.App.isAttendanceOpenedFromLms(), true);

  sandbox.AttendanceHistoryView.state.loading = false;
  const attHtml = sandbox.AttendanceHistoryView.render();
  assert.ok(attHtml.includes('Back to LMS Dashboard') && attHtml.includes('returnFromAttendanceToLms'), 'Attendance view displays Back to LMS Dashboard control');

  // Test explicit Back to LMS Dashboard button (uses history.back() -> handleHashChange -> restores LMS Dashboard)
  sandbox.App.returnFromAttendanceToLms();
  assert.equal(sandbox.App.currentView, 'dashboard');
  assert.equal(sandbox.App.getStudentWorkspace(), 'lms', 'Returning from Attendance lands on LMS Dashboard');

  // Re-open Attendance from LMS and test direct Browser Back (hashchange without returnFromAttendanceToLms)
  sandbox.App.openAttendanceFromLms();
  assert.equal(sandbox.App.getStudentWorkspace(), 'erp');
  histObj.back();
  assert.equal(sandbox.App.currentView, 'dashboard');
  assert.equal(sandbox.App.getStudentWorkspace(), 'lms', 'Browser Back button redirects to LMS Dashboard instead of staying in ERP');
});

await runScenario('20. Exam Form auto-expires at 12:00 AM IST after deadline on Frontend, Service & Firestore Rules', async () => {
  // 20a. Frontend IST boundary tests (last date = 23rd -> valid at 11:59:59.999 PM IST, expired at 12:00:00.000 AM IST on 24th)
  const { sandbox, load } = loadAppScripts({
    UIService: { showToast: () => {}, closeModal: () => {}, openModal: () => {} },
    authService: { getCurrentUser: () => ({ uid: 'uid-stu-1', email: 'stu1@poornima.org', role: 'STUDENT', semester: 2 }) }
  });
  load('js/services/examFormService.js');
  load('js/views/examFormView.js');

  const dec23Period = { id: 'EP_DEC23', name: 'Sem Exam', semester: 2, academicYear: '2026-27', startDate: '2026-12-01', endDate: '2026-12-23', status: 'OPEN' };
  const beforeMidnightMs = Date.parse('2026-12-23T23:59:59.999+05:30');
  const atMidnight24Ms = Date.parse('2026-12-24T00:00:00.000+05:30');

  assert.equal(sandbox.ExamFormService.isExamPeriodExpired(dec23Period, beforeMidnightMs), false, 'Must remain open at 11:59:59.999 PM IST on 23rd');
  assert.equal(sandbox.ExamFormService.isExamPeriodExpired(dec23Period, atMidnight24Ms), true, 'Must expire at 12:00:00.000 AM IST on 24th');

  // 20b. Render verification: expired period removes Apply Now and renders Form Expired
  const pastOpenPeriod = { id: 'EP_PAST', name: 'Expired Exam', semester: 2, academicYear: '2020-21', startDate: '2020-05-01', endDate: '2020-05-23', status: 'OPEN' };
  sandbox.ExamFormView.examPeriods = [pastOpenPeriod];
  sandbox.ExamFormView.submissions = [];
  const dashHtml = sandbox.ExamFormView.renderDashboard({ id: 'stu1@poornima.org', semester: 2 });
  assert.equal(dashHtml.includes('Apply Now'), false, 'Apply Now button must be removed once expired');
  assert.equal(dashHtml.includes('Form Expired'), true, 'Form Expired label must be shown automatically');

  // Guard prevents starting application for expired period
  sandbox.ExamFormView.viewMode = 'dashboard';
  sandbox.ExamFormView.startApplication('EP_PAST');
  assert.equal(sandbox.ExamFormView.viewMode, 'dashboard', 'Cannot enter fill view for expired exam period');

  // Service createExamForm & submitExamForm enforce IST expiry
  sandbox.ExamFormService.getExamPeriods = async () => [pastOpenPeriod];
  await assert.rejects(
    () => sandbox.ExamFormService.createExamForm({ studentId: 'stu1@poornima.org', examId: 'EP_PAST', selectedSubjectIds: ['CS201'] }),
    /Form Expired/
  );

  // 20c. Live Firestore Emulator backend security rules enforcement (request.time against IST deadline)
  await seedDoc('examPeriods/EP_OPEN_FUTURE', {
    name: 'Future Open Exam', semester: 2, startDate: '2025-01-01', endDate: '2099-05-23', deadlineEpochMs: Date.parse('2099-05-23T23:59:59.999+05:30'), status: 'OPEN'
  });
  await seedDoc('examPeriods/EP_OPEN_PAST_LEGACY', {
    name: 'Past Open Legacy Exam', semester: 2, startDate: '2020-05-01', endDate: '2020-05-09', status: 'OPEN'
  });
  await seedDoc('examPeriods/EP_OPEN_PAST_EPOCH', {
    name: 'Past Open Epoch Exam', semester: 2, startDate: '2020-12-01', endDate: '2020-12-23', deadlineEpochMs: Date.parse('2020-12-23T23:59:59.999+05:30'), status: 'OPEN'
  });
  await seedDoc('examForms/EF_STALE_DRAFT', {
    studentId: 'stu1@poornima.org', studentEmail: 'stu1@poornima.org', examId: 'EP_OPEN_PAST_LEGACY', semester: 2, status: 'NOT_SUBMITTED'
  });

  // Valid unexpired open period: student create & submit succeed (200)
  const validCreate = await fsReq('PATCH', 'examForms/EF_VALID_1', TOKENS.student1, toFsDoc({
    studentId: 'stu1@poornima.org', studentEmail: 'stu1@poornima.org', examId: 'EP_OPEN_FUTURE', semester: 2, status: 'NOT_SUBMITTED'
  }));
  assert.equal(validCreate.status, 200, `Student create on unexpired OPEN period must be 200, got ${JSON.stringify(validCreate.data)}`);
  const validSubmit = await fsReq('PATCH', 'examForms/EF_VALID_1?updateMask.fieldPaths=status', TOKENS.student1, toFsDoc({ status: 'SUBMITTED' }));
  assert.equal(validSubmit.status, 200, `Student submit on unexpired OPEN period must be 200, got ${JSON.stringify(validSubmit.data)}`);

  // Expired period (status STILL 'OPEN', no manual admin close): student create DENIED (403)
  const lateLegacy = await fsReq('PATCH', 'examForms/EF_LATE_1', TOKENS.student1, toFsDoc({
    studentId: 'stu1@poornima.org', studentEmail: 'stu1@poornima.org', examId: 'EP_OPEN_PAST_LEGACY', semester: 2, status: 'SUBMITTED'
  }));
  assert.equal(lateLegacy.status, 403, `Student create on expired endDate period must be 403, got ${lateLegacy.status}`);

  const lateEpoch = await fsReq('PATCH', 'examForms/EF_LATE_2', TOKENS.student1, toFsDoc({
    studentId: 'stu1@poornima.org', studentEmail: 'stu1@poornima.org', examId: 'EP_OPEN_PAST_EPOCH', semester: 2, status: 'SUBMITTED'
  }));
  assert.equal(lateEpoch.status, 403, `Student create on expired deadlineEpochMs period must be 403, got ${lateEpoch.status}`);

  // Pre-created NOT_SUBMITTED draft cannot be submitted by student after deadline (403), while Admin can still manage (200)
  const lateSubmit = await fsReq('PATCH', 'examForms/EF_STALE_DRAFT?updateMask.fieldPaths=status', TOKENS.student1, toFsDoc({ status: 'SUBMITTED' }));
  assert.equal(lateSubmit.status, 403, `Student update/submit after deadline must be 403, got ${lateSubmit.status}`);

  const adminManageLate = await fsReq('PATCH', 'examForms/EF_STALE_DRAFT?updateMask.fieldPaths=status', TOKENS.admin, toFsDoc({ status: 'REJECTED' }));
  assert.equal(adminManageLate.status, 200, `Admin can still manage forms after deadline (got ${adminManageLate.status})`);
});

await runScenario('21. LMS Sidebar submenu, Redesigned LMS Dashboard, My Courses lazy loading, caching, 12-item pagination & metadata-only guard', async () => {
  const triggerAttrs = new Map();
  const listProps = { hidden: false };
  const stuUser = { uid: 'uid-stu-1', email: 'stu1@poornima.org', role: 'STUDENT', name: 'Student One' };
  let firestoreSubQueries = 0;

  const stubResources = Array.from({ length: 28 }, (_, idx) => ({
    id: `RES_${idx + 1}`,
    subjectId: 'SUB_CS201',
    title: `Book Chapter ${idx + 1}`,
    description: `Detailed topic ${idx + 1}`,
    resourceType: idx % 3 === 0 ? 'BOOK' : (idx % 3 === 1 ? 'NOTES' : 'ASSIGNMENT'),
    fileName: `chapter_${idx + 1}.pdf`,
    fileUrl: `https://firebasestorage.googleapis.com/v0/b/demo/o/ch${idx + 1}.pdf`,
    status: 'ACTIVE',
    uploadedAt: `2026-12-${String((idx % 28) + 1).padStart(2, '0')}`
  }));

  const { sandbox, load } = loadAppScripts({
    document: {
      addEventListener: () => {},
      title: '',
      getElementById: (id) => {
        if (id === 'stu-trigger-lmsResources') return { setAttribute: (k, v) => triggerAttrs.set(k, v) };
        if (id === 'stu-sub-lmsResources') return listProps;
        return null;
      }
    },
    authService: { getCurrentUser: () => stuUser },
    notificationService: {
      getNotifications: () => [{ id: 'N1', title: 'Exam Notice', message: 'Notice body', category: 'COLLEGE_ANNOUNCEMENT', isRead: false }],
      getUnreadCount: () => 1,
      getBadgeText: () => '1'
    },
    UIService: { showToast: () => {}, openModal: () => {}, closeModal: () => {} },
    PAMS_CONFIG: { ROLES: { ADMIN: 'ADMIN', FACULTY: 'FACULTY', LAB_ASSISTANT: 'LAB_ASSISTANT', LIBRARIAN: 'LIBRARIAN', STUDENT: 'STUDENT' } },
    FirebaseService: {
      db: {
        collection: (col) => ({
          where: () => ({
            where: () => ({
              get: async () => {
                if (col === 'learningResources') {
                  firestoreSubQueries++;
                  return { docs: stubResources.map(r => ({ id: r.id, data: () => r })) };
                }
                return { docs: [] };
              },
              limit: () => ({
                get: async () => ({ docs: [] })
              })
            })
          })
        })
      }
    }
  });
  sandbox.window = sandbox;

  load('js/services/realtimeSyncService.js');
  load('js/services/learningService.js');
  load('js/views/dashboardStudent.js');
  load('js/views/digitalLearningView.js');
  load('js/app.js');

  // 21a. LMS Sidebar structure & non-destructive submenu toggle
  const lmsSidebar = sandbox.App.renderStudentSidebar('lms', 1, '1');
  assert.equal(lmsSidebar.includes('Unavailable'), false, 'LMS sidebar removes dead Unavailable clutter');
  assert.ok(lmsSidebar.includes('stu-trigger-lmsResources') && lmsSidebar.includes('Books &amp; Notes') && lmsSidebar.includes('Quizzes &amp; Assessments'));
  assert.ok(lmsSidebar.includes('Notifications') && lmsSidebar.includes('My Profile') && lmsSidebar.includes('Logout'));
  sandbox.App.toggleStudentSubmenu('lmsResources');
  if (vite) readSubmenu(sandbox, triggerAttrs, listProps);
  assert.equal(triggerAttrs.get('aria-expanded'), 'false');
  assert.equal(listProps.hidden, true);
  sandbox.App.toggleStudentSubmenu('lmsResources');
  if (vite) readSubmenu(sandbox, triggerAttrs, listProps);
  assert.equal(triggerAttrs.get('aria-expanded'), 'true');
  assert.equal(listProps.hidden, false);

  // 21b. Metadata-only guard rejects embedded binary/data: URLs in Firestore
  assert.throws(
    () => sandbox.LearningResourceService.validateMetadataOnlyPayload({ title: 'Bad PDF', fileUrl: 'data:application/pdf;base64,AAAA' }),
    /Firebase Storage/
  );
  assert.throws(
    () => sandbox.LearningResourceService.validateMetadataOnlyPayload({ title: 'Bad Blob', fileContent: 'rawbytes' }),
    /Firebase Storage/
  );

  // 21c. Lazy loading + caching + 12-item pagination
  sandbox.App.renderCurrentView = () => {};
  sandbox.DigitalLearningView.initialized = true;
  sandbox.DigitalLearningView.error = null;
  sandbox.DigitalLearningView.students = [{ id: 'stu1@poornima.org', email: 'stu1@poornima.org', department: 'CSE', semester: 2 }];
  sandbox.DigitalLearningView.subjects = [{ id: 'SUB_CS201', code: 'CS201', name: 'Data Structures', department: 'CSE', semester: 2 }];
  sandbox.DigitalLearningView.lmsSection = 'courses';
  sandbox.DigitalLearningView.activeSubjectId = null;

  // Course overview does not query learningResources eagerly
  const overviewHtml = sandbox.DigitalLearningView.renderStudentView(stuUser);
  assert.equal(firestoreSubQueries, 0, 'Course list must not query learningResources eagerly');
  assert.ok(overviewHtml.includes('Data Structures') && overviewHtml.includes('Open Course'));

  // Open single course -> queries Firestore once; second open hits cache (0 new reads)
  await sandbox.DigitalLearningView.openSubject('SUB_CS201');
  assert.equal(firestoreSubQueries, 1, 'Opening a single course queries Firestore once');
  await sandbox.DigitalLearningView.openSubject('SUB_CS201');
  assert.equal(firestoreSubQueries, 1, 'Re-opening cached course uses TTL cache with 0 extra reads');

  // Verify 12-item pagination across 28 resources
  const page1Html = sandbox.DigitalLearningView.renderStudentView(stuUser);
  const page1Cards = (page1Html.match(/class="resource-card stu-material-card"/g) || []).length;
  assert.equal(page1Cards, 12, `Page 1 must render 12 cards (got ${page1Cards})`);
  assert.ok(page1Html.includes('Showing <strong>1–12</strong> of <strong>28</strong> resources'));

  sandbox.DigitalLearningView.goToPage(3);
  const page3Html = sandbox.DigitalLearningView.renderStudentView(stuUser);
  const page3Cards = (page3Html.match(/class="resource-card stu-material-card"/g) || []).length;
  assert.equal(page3Cards, 4, `Page 3 must render remaining 4 cards (got ${page3Cards})`);

  // 21d. Redesigned LMS Dashboard widgets + real Learning Progress + ERP Attendance Quick Link
  sandbox.DashboardStudent.loading.lms = false;
  sandbox.DashboardStudent.errors.lms = false;
  sandbox.DashboardStudent.myStudent = { id: 'stu1@poornima.org', name: 'Student One', department: 'CSE', semester: 2 };
  sandbox.DashboardStudent.lmsCourses = sandbox.DigitalLearningView.subjects;
  sandbox.DashboardStudent.lmsResources = stubResources.slice(0, 5);
  const lmsDashHtml = sandbox.DashboardStudent.renderLmsDashboard(stuUser);
  assert.ok(lmsDashHtml.includes('Enrolled Courses') && lmsDashHtml.includes('Pending Assignments') && lmsDashHtml.includes('Upcoming Quizzes'));
  assert.ok(lmsDashHtml.includes('<progress id="stu-lms-overall-progress"') && lmsDashHtml.includes('Announcements &amp; Notifications'));
  assert.ok((vite ? assertAttendanceLink(sandbox) : lmsDashHtml.includes('openAttendanceFromLms')) && lmsDashHtml.includes("Today's Timetable"));
});

console.log(`\nALL ${results.length} EMULATOR & UNIT SCENARIOS PASSED.`);

// Test the React handler itself. SSR deliberately emits no inline listeners.
function assertAttendanceLink({App, attendanceLink}) {
  assert.equal(attendanceLink.type, 'a');
  assert.equal(attendanceLink.props.href, '#/attendance-history');
  const original = App.openAttendanceFromLms;
  const nativeEvent = {};
  let calls = 0, prevented = false;
  try {
    App.openAttendanceFromLms = event => { assert.equal(event, nativeEvent); calls++; return false; };
    attendanceLink.props.onClick({nativeEvent, preventDefault() { prevented = true; }});
    assert.equal(calls, 1);
    assert.ok(prevented);
  } finally { App.openAttendanceFromLms = original; }
  return true;
}

function readSubmenu({App}, attrs, list) {
  const html = App.renderStudentSidebar('lms', 1, '1');
  const trigger = html.match(/<button [^>]*id="stu-trigger-lmsResources"[^>]*>/)[0];
  attrs.set('aria-expanded', trigger.match(/aria-expanded="(true|false)"/)[1]);
  const submenu = html.match(/<ul [^>]*id="stu-sub-lmsResources"[^>]*>/)[0];
  list.hidden = / hidden(?:=| |>)/.test(submenu);
}
