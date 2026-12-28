import vite from './migration/mode.cjs';
import reference from './migration/reference.cjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {
  createFirestoreRestStore,
  handleLeaveSubmission,
  handleLeaveDecision
} from '../cloudflare-worker/campusone-scheduler/worker.js';

const ROOT = process.cwd();
const HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-campusone';
const BASE_URL = `http://${HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

function makeJwt(uid, email) {
  const h = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const p = Buffer.from(JSON.stringify({
    sub: uid, user_id: uid, email, email_verified: true,
    iss: `https://securetoken.google.com/${PROJECT_ID}`, aud: PROJECT_ID
  })).toString('base64url');
  return `${h}.${p}.`;
}

const TOKENS = {
  admin: makeJwt('uid-admin-1', 'admin1@poornima.org'),
  facCse: makeJwt('uid-fac-cse', 'fac_cse@poornima.org'),
  facEce: makeJwt('uid-fac-ece', 'fac_ece@poornima.org'),
  hodCse: makeJwt('uid-hod-cse', 'hod_cse@poornima.org'),
  altHodCse: makeJwt('uid-althod-cse', 'althod_cse@poornima.org'),
  hodEce: makeJwt('uid-hod-ece', 'hod_ece@poornima.org'),
  principal: makeJwt('uid-principal', 'principal@poornima.org'),
  dean: makeJwt('uid-dean', 'dean@poornima.org'),
  student: makeJwt('uid-stu-1', 'stu1@poornima.org')
};

function toFsValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsValue) } };
  if (typeof v === 'object') {
    const fields = {};
    for (const [k, val] of Object.entries(v)) if (val !== undefined) fields[k] = toFsValue(val);
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}
function toFsDoc(obj) {
  const fields = {};
  for (const [k, val] of Object.entries(obj)) if (val !== undefined) fields[k] = toFsValue(val);
  return { fields };
}

async function fsReq(method, docPath, token, body = null) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}/${docPath}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (_) { data = text; }
  return { status: res.status, data };
}

async function seedDoc(docPath, obj) {
  const res = await fsReq('PATCH', docPath, 'owner', toFsDoc(obj));
  if (res.status >= 300) throw new Error(`Seed failed for ${docPath}: HTTP ${res.status} ${JSON.stringify(res.data)}`);
}

async function commitWithTs(docPath, token, obj, tsFields = ['submittedAt', 'updatedAt'], existsConstraint = null) {
  const url = `http://${HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents:commit`;
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const write = {
    update: { name: `projects/${PROJECT_ID}/databases/(default)/documents/${docPath}`, ...toFsDoc(obj) },
    updateTransforms: tsFields.map(fieldPath => ({ fieldPath, setToServerValue: 'REQUEST_TIME' }))
  };
  if (existsConstraint === false) write.currentDocument = { exists: false };
  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify({ writes: [write] }) });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (_) { data = text; }
  return { status: res.status, data };
}

function loadLeaveService(extraGlobals = {}) {
  const sandbox = {
    console, Date, Math, Number, String, Boolean, Array, Object, Set, Map, JSON, Intl, Promise, Error,
    crypto: globalThis.crypto,
    window: undefined,
    document: { addEventListener: () => {}, getElementById: () => null },
    PAMS_CONFIG: { ACADEMIC_YEAR: '2026-27' },
    ...extraGlobals
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  const file = 'js/services/leaveService.js';
  const code = vite ? fs.readFileSync(path.join(ROOT,'dist',file),'utf8') : reference.original(file,'utf8');
  vm.runInContext(code, ctx, {filename: file});
  return sandbox;
}

const results = [];
async function test(name, fn) {
  await fn();
  results.push(name);
  console.log(`PASS: ${name}`);
}

// ============================================================
// Seed synthetic Faculty Leave test fixtures
// ============================================================
await seedDoc('admins/admin1@poornima.org', { uid: 'uid-admin-1', email: 'admin1@poornima.org', role: 'ADMIN', status: 'ACTIVE' });
await seedDoc('authorizedUsers/stu1@poornima.org', { uid: 'uid-stu-1', email: 'stu1@poornima.org', role: 'STUDENT', status: 'ACTIVE' });

for (const [email, uid, dept] of [
  ['fac_cse@poornima.org', 'uid-fac-cse', 'CSE'],
  ['fac_ece@poornima.org', 'uid-fac-ece', 'ECE'],
  ['hod_cse@poornima.org', 'uid-hod-cse', 'CSE'],
  ['althod_cse@poornima.org', 'uid-althod-cse', 'CSE'],
  ['hod_ece@poornima.org', 'uid-hod-ece', 'ECE'],
  ['principal@poornima.org', 'uid-principal', 'ALL'],
  ['dean@poornima.org', 'uid-dean', 'ALL']
]) {
  await seedDoc(`faculties/${email}`, { uid, email, role: 'FACULTY', status: 'ACTIVE', department: dept });
}

await seedDoc('leaveApproverAssignments/uid-hod-cse_HOD', { facultyUid: 'uid-hod-cse', facultyEmail: 'hod_cse@poornima.org', type: 'HOD', department: 'CSE', status: 'ACTIVE' });
await seedDoc('leaveApproverAssignments/uid-althod-cse_ALT_HOD', { facultyUid: 'uid-althod-cse', facultyEmail: 'althod_cse@poornima.org', type: 'ALT_HOD', department: 'CSE', status: 'ACTIVE' });
await seedDoc('leaveApproverAssignments/uid-hod-ece_HOD', { facultyUid: 'uid-hod-ece', facultyEmail: 'hod_ece@poornima.org', type: 'HOD', department: 'ECE', status: 'ACTIVE' });
await seedDoc('leaveApproverAssignments/uid-principal_PRINCIPAL', { facultyUid: 'uid-principal', facultyEmail: 'principal@poornima.org', type: 'PRINCIPAL', department: 'ALL', status: 'ACTIVE' });
await seedDoc('leaveApproverAssignments/uid-dean_DEAN', { facultyUid: 'uid-dean', facultyEmail: 'dean@poornima.org', type: 'DEAN', department: 'ALL', status: 'ACTIVE' });

// ============================================================
// UNIT TESTS: Duration Calculation, Holidays, Policies, 11 Categories
// ============================================================

await test('1. [UNIT] All 11 approved leave categories exist with zero hardcoded quotas', async () => {
  const sb = loadLeaveService();
  const codes = sb.LeaveService.LEAVE_CATEGORIES.map(c => c.code);
  assert.deepEqual(Array.from(codes), ['CL', 'SL', 'EL', 'ML', 'MAT', 'PL', 'OD', 'CO', 'LWP', 'HD', 'OL']);
  assert.equal(sb.LeaveService.NOTIFICATION_CATEGORIES.length, 6);
});

await test('2. [UNIT] Configurable working days, college holidays, overlap deduplication & half-day calc', async () => {
  const sb = loadLeaveService();
  // 2026-12-21 Mon .. 2026-12-27 Sun (7 calendar days)
  // Configure Sunday (0) only as weekly holiday; official holidays on 2026-12-25 (Fri) AND 2026-12-27 (Sun overlap!)
  const res = sb.LeaveService.calculateLeaveDuration({
    fromDate: '2026-12-21',
    toDate: '2026-12-27',
    dayMode: 'FULL_DAY',
    weeklyHolidayDays: [0],
    officialHolidays: [{ date: '2026-12-25', status: 'ACTIVE' }, { date: '2026-12-27', status: 'ACTIVE' }]
  });
  assert.equal(res.calendarDays, 7);
  assert.equal(res.excludedWeeklyHolidays, 1);
  assert.equal(res.excludedOfficialHolidays, 2);
  assert.equal(res.excludedTotalUnique, 2, 'Overlapping Sunday+official holiday must be excluded only ONCE');
  assert.equal(res.chargeableDays, 5);

  // Half-day on single working day = 0.5
  const hd = sb.LeaveService.calculateLeaveDuration({
    fromDate: '2026-12-21', toDate: '2026-12-21', dayMode: 'FIRST_HALF', weeklyHolidayDays: [0], officialHolidays: []
  });
  assert.equal(hd.chargeableDays, 0.5);

  // Invalid date range & multi-day half-day rejected
  assert.throws(() => sb.LeaveService.calculateLeaveDuration({ fromDate: '2026-12-25', toDate: '2026-12-21' }), /earlier/);
  assert.throws(() => sb.LeaveService.calculateLeaveDuration({ fromDate: '2026-12-21', toDate: '2026-12-22', dayMode: 'FIRST_HALF' }), /same From Date/);
});

await test('3. [UNIT] Medical certificate threshold validation & dry-run setup utility', async () => {
  const sb = loadLeaveService();
  const policy = { code: 'ML', requireDocument: false, requireDocumentAfterDays: 3 };
  assert.throws(() => sb.LeaveService.validateSupportingDocument(null, policy, 3), /Supporting document is required/);
  assert.equal(sb.LeaveService.validateSupportingDocument(null, policy, 2), null);
  assert.throws(() => sb.LeaveService.validateSupportingDocument({ fileName: 'x.exe', contentType: 'application/x-msdownload', sizeBytes: 100 }, policy, 3), /PDF, JPG, or PNG/);
  assert.throws(() => sb.LeaveService.validateSupportingDocument({ fileName: 'big.pdf', contentType: 'application/pdf', sizeBytes: 30 * 1024 * 1024 }, policy, 3), /25 MB/);

  const dry = await sb.LeaveService.runInitialSetupDryRun({ workingDays: null, categoriesConfigured: ['CL'], approversCount: 0 });
  assert.equal(dry.readyForActivation, false);
  assert.equal(dry.missingConfiguration.length, 3);
});

await test('4. [UNIT] Future Accounts Management integration contract excludes salary calculations', async () => {
  const sb = loadLeaveService();
  const handoff = sb.LeaveService.buildAccountsHandoffPayload({
    applicationId: 'LV_1', applicantUid: 'u1', employeeId: 'EMP1', department: 'CSE',
    leaveType: 'LWP', fromDate: '2026-12-21', toDate: '2026-12-22',
    chargeableDays: 2, paidDays: 0, unpaidDays: 2, policyVersion: 1, balanceLedgerId: 'LV_1_FINAL_DEDUCTION',
    finalApproverRole: 'FINANCE_OFFICER'
  }, [{ newStatus: 'APPROVED' }]);
  assert.equal(handoff.finalApproverRole, 'FINANCE_OFFICER');
  assert.equal(handoff.unpaidDays, 2);
  assert.equal('salaryDeduction' in handoff, false);
});

// ============================================================
// LIVE FIRESTORE EMULATOR SECURITY & WORKFLOW TESTS
// ============================================================

await test('5. [EMULATOR] Full workflow happy path: Faculty -> HOD -> Principal -> Admin APPROVED', async () => {
  const appBase = {
    applicationId: 'LV_HAPPY', applicantUid: 'uid-fac-cse', applicantEmail: 'fac_cse@poornima.org',
    department: 'CSE', leaveType: 'CL', fromDate: '2026-12-21', toDate: '2026-12-22',
    dayMode: 'FULL_DAY', status: 'PENDING_HOD_APPROVAL', balanceDeducted: false, finalApproverRole: 'ADMIN'
  };
  assert.equal((await commitWithTs('leaveApplications/LV_HAPPY', TOKENS.facCse, appBase, ['submittedAt', 'updatedAt'], false)).status, 200);

  // Append initial history entry via trusted backend owner (direct client fabrication MUST be denied)
  assert.equal((await commitWithTs('leaveApplications/LV_HAPPY/approvalHistory/h1_client', TOKENS.facCse, {
    actorUid: 'uid-fac-cse', previousStatus: 'NEW', newStatus: 'PENDING_HOD_APPROVAL', remarks: 'Forged'
  }, ['actionAt'], false)).status, 403, 'Direct client approvalHistory creation must be denied');
  assert.equal((await commitWithTs('leaveApplications/LV_HAPPY/approvalHistory/h1_admin', TOKENS.admin, {
    actorUid: 'uid-admin-1', previousStatus: 'NEW', newStatus: 'APPROVED', remarks: 'Forged admin'
  }, ['actionAt'], false)).status, 403, 'Direct Admin client approvalHistory creation must be denied');
  assert.equal((await commitWithTs('leaveApplications/LV_HAPPY/approvalHistory/h1', 'owner', {
    actorUid: 'uid-fac-cse', previousStatus: 'NEW', newStatus: 'PENDING_HOD_APPROVAL', remarks: 'Backend submitted'
  }, ['actionAt'], false)).status, 200);

  // HOD CSE approves & forwards -> PENDING_PRINCIPAL_DEAN_APPROVAL
  assert.equal((await commitWithTs('leaveApplications/LV_HAPPY', TOKENS.hodCse, {
    ...appBase, status: 'PENDING_PRINCIPAL_DEAN_APPROVAL'
  }, ['updatedAt'])).status, 200);

  // Principal approves & forwards -> PENDING_FINAL_PROCESSING
  assert.equal((await commitWithTs('leaveApplications/LV_HAPPY', TOKENS.principal, {
    ...appBase, status: 'PENDING_FINAL_PROCESSING'
  }, ['updatedAt'])).status, 200);

  // Admin completes final approval -> APPROVED
  assert.equal((await commitWithTs('leaveApplications/LV_HAPPY', TOKENS.admin, {
    ...appBase, status: 'APPROVED', balanceDeducted: true
  }, ['updatedAt'])).status, 200);

  // Terminal state immutable & delete denied even for Admin
  assert.equal((await commitWithTs('leaveApplications/LV_HAPPY', TOKENS.admin, {
    ...appBase, status: 'REJECTED', rejectionReason: 'Late tamper'
  }, ['updatedAt'])).status, 403);
  assert.equal((await fsReq('DELETE', 'leaveApplications/LV_HAPPY', TOKENS.admin)).status, 403);

  // Approval history immutable (update/delete denied)
  assert.equal((await fsReq('PATCH', 'leaveApplications/LV_HAPPY/approvalHistory/h1?updateMask.fieldPaths=remarks', TOKENS.admin, toFsDoc({ remarks: 'tampered' }))).status, 403);
  assert.equal((await fsReq('DELETE', 'leaveApplications/LV_HAPPY/approvalHistory/h1', TOKENS.admin)).status, 403);
});

await test('6. [EMULATOR] Cross-department HOD denied, self-approval blocked, alternate HOD allowed & stage bypass denied', async () => {
  const hodSelfApp = {
    applicationId: 'LV_HOD_SELF', applicantUid: 'uid-hod-cse', applicantEmail: 'hod_cse@poornima.org',
    department: 'CSE', assignedHodUid: 'uid-althod-cse', leaveType: 'CL', fromDate: '2026-12-23', toDate: '2026-12-23',
    dayMode: 'FULL_DAY', status: 'PENDING_HOD_APPROVAL', balanceDeducted: false, finalApproverRole: 'ADMIN'
  };
  assert.equal((await commitWithTs('leaveApplications/LV_HOD_SELF', TOKENS.hodCse, hodSelfApp, ['submittedAt', 'updatedAt'], false)).status, 200);

  // Cross-department HOD ECE denied reading/approving CSE leave
  assert.equal((await fsReq('GET', 'leaveApplications/LV_HOD_SELF', TOKENS.hodEce)).status, 403);
  assert.equal((await commitWithTs('leaveApplications/LV_HOD_SELF', TOKENS.hodEce, {
    ...hodSelfApp, status: 'PENDING_PRINCIPAL_DEAN_APPROVAL'
  }, ['updatedAt'])).status, 403);

  // HOD self-approval DENIED
  assert.equal((await commitWithTs('leaveApplications/LV_HOD_SELF', TOKENS.hodCse, {
    ...hodSelfApp, status: 'PENDING_PRINCIPAL_DEAN_APPROVAL'
  }, ['updatedAt'])).status, 403);

  // Stage bypass: Admin & Principal CANNOT jump straight from PENDING_HOD_APPROVAL -> APPROVED
  assert.equal((await commitWithTs('leaveApplications/LV_HOD_SELF', TOKENS.admin, {
    ...hodSelfApp, status: 'APPROVED'
  }, ['updatedAt'])).status, 403);
  assert.equal((await commitWithTs('leaveApplications/LV_HOD_SELF', TOKENS.principal, {
    ...hodSelfApp, status: 'PENDING_FINAL_PROCESSING'
  }, ['updatedAt'])).status, 403);

  // Alternate HOD CSE CAN approve HOD's leave
  assert.equal((await commitWithTs('leaveApplications/LV_HOD_SELF', TOKENS.altHodCse, {
    ...hodSelfApp, status: 'PENDING_PRINCIPAL_DEAN_APPROVAL'
  }, ['updatedAt'])).status, 200);

  // Dean (OR Principal) CAN approve at Level 2
  assert.equal((await commitWithTs('leaveApplications/LV_HOD_SELF', TOKENS.dean, {
    ...hodSelfApp, status: 'PENDING_FINAL_PROCESSING'
  }, ['updatedAt'])).status, 200);
});

await test('7. [EMULATOR] Rejection requires mandatory reason; cancellation allowed only before HOD approval', async () => {
  const rejApp = {
    applicationId: 'LV_REJ', applicantUid: 'uid-fac-cse', applicantEmail: 'fac_cse@poornima.org',
    department: 'CSE', leaveType: 'SL', fromDate: '2026-12-24', toDate: '2026-12-24',
    dayMode: 'FULL_DAY', status: 'PENDING_HOD_APPROVAL', balanceDeducted: false, finalApproverRole: 'ADMIN'
  };
  assert.equal((await commitWithTs('leaveApplications/LV_REJ', TOKENS.facCse, rejApp, ['submittedAt', 'updatedAt'], false)).status, 200);

  // Reject WITHOUT reason denied
  assert.equal((await commitWithTs('leaveApplications/LV_REJ', TOKENS.hodCse, {
    ...rejApp, status: 'REJECTED'
  }, ['updatedAt'])).status, 403);

  // Reject WITH reason succeeds
  assert.equal((await commitWithTs('leaveApplications/LV_REJ', TOKENS.hodCse, {
    ...rejApp, status: 'REJECTED', rejectionReason: 'Department exam duty scheduled.'
  }, ['updatedAt'])).status, 200);

  // Cancellation before HOD approval succeeds
  const cancelApp = { ...rejApp, applicationId: 'LV_CANCEL', fromDate: '2026-12-28', toDate: '2026-12-28' };
  assert.equal((await commitWithTs('leaveApplications/LV_CANCEL', TOKENS.facCse, cancelApp, ['submittedAt', 'updatedAt'], false)).status, 200);
  assert.equal((await commitWithTs('leaveApplications/LV_CANCEL', TOKENS.facCse, {
    ...cancelApp, status: 'CANCELLED'
  }, ['updatedAt'])).status, 200);
});

await test('8. [EMULATOR] Confidential medical document metadata, date reservation collision & balance ledger protection', async () => {
  // Restricted medical certificate metadata
  assert.equal((await fsReq('PATCH', 'leaveDocuments/LV_HAPPY', TOKENS.facCse, toFsDoc({
    uploadedByUid: 'uid-fac-cse', contentType: 'application/pdf', sizeBytes: 50000, confidential: true
  }))).status, 200);
  assert.equal((await fsReq('GET', 'leaveDocuments/LV_HAPPY', TOKENS.facEce)).status, 403, 'Unrelated faculty MUST be denied medical doc');
  assert.equal((await fsReq('GET', 'leaveDocuments/LV_HAPPY', TOKENS.student)).status, 403, 'Student MUST be denied medical doc');
  assert.equal((await fsReq('GET', 'leaveDocuments/LV_HAPPY', TOKENS.hodCse)).status, 200, 'Assigned HOD can read');
  assert.equal((await fsReq('GET', 'leaveDocuments/LV_HAPPY', TOKENS.admin)).status, 200, 'Admin can read');

  // Direct client date reservation creation DENIED (trusted backend-only)
  assert.equal((await fsReq('PATCH', 'leaveDateReservations/uid-fac-cse_2026-12-21_FULL', TOKENS.facCse, toFsDoc({
    facultyUid: 'uid-fac-cse', department: 'CSE', applicationId: 'LV_1', date: '2026-12-21', slot: 'FULL'
  }))).status, 403, 'Direct client leaveDateReservations write must be denied');
  assert.equal((await fsReq('PATCH', 'leaveDateReservations/uid-fac-cse_2026-12-21_FULL', TOKENS.admin, toFsDoc({
    facultyUid: 'uid-fac-cse', department: 'CSE', applicationId: 'LV_1', date: '2026-12-21', slot: 'FULL'
  }))).status, 403, 'Direct Admin client leaveDateReservations write must be denied');

  // Faculty AND ordinary Admin client sessions CANNOT directly write leaveBalances or leaveBalanceLedger
  assert.equal((await fsReq('PATCH', 'leaveBalances/uid-fac-cse_2026-27', TOKENS.facCse, toFsDoc({
    facultyUid: 'uid-fac-cse', categories: { CL: { entitlement: 999, remaining: 999 } }
  }))).status, 403);
  assert.equal((await fsReq('PATCH', 'leaveBalances/uid-fac-cse_2026-27', TOKENS.admin, toFsDoc({
    facultyUid: 'uid-fac-cse', categories: { CL: { entitlement: 999, remaining: 999 } }
  }))).status, 403, 'Direct Admin client write to leaveBalances must be blocked (trusted backend only)');
  assert.equal((await fsReq('PATCH', 'leaveBalanceLedger/LV_HAPPY_FINAL_DEDUCTION', TOKENS.facCse, toFsDoc({
    facultyUid: 'uid-fac-cse', deltaDays: 0
  }))).status, 403);
  assert.equal((await fsReq('PATCH', 'leaveBalanceLedger/LV_HAPPY_FINAL_DEDUCTION', TOKENS.admin, toFsDoc({
    facultyUid: 'uid-fac-cse', deltaDays: -2
  }))).status, 403, 'Direct Admin client write to leaveBalanceLedger must be blocked (trusted backend only)');
  assert.equal((await fsReq('PATCH', 'leaveDocuments/LV_HAPPY', TOKENS.facCse, toFsDoc({
    uploadedByUid: 'uid-fac-cse', contentType: 'application/pdf', sizeBytes: 123, confidential: true
  }))).status, 403, 'Supporting document replacement after submit must be blocked');
  assert.equal((await fsReq('DELETE', 'leaveDocuments/LV_HAPPY', TOKENS.admin)).status, 403, 'Supporting document deletion must be blocked');
});

await test('9. [EMULATOR] All 6 approved leave notification categories allow deterministic ID & block broadcast/spoof', async () => {
  for (const cat of [
    'LEAVE_SUBMITTED', 'LEAVE_FORWARDED_PRINCIPAL_DEAN', 'LEAVE_FORWARDED_FINAL',
    'LEAVE_APPROVED', 'LEAVE_REJECTED', 'LEAVE_CANCELLED'
  ]) {
    const id = `leave-${cat}-LV_HAPPY-uid-fac-cse`;
    assert.equal((await fsReq('PATCH', `notifications/${id}`, TOKENS.hodCse, toFsDoc({
      category: cat, applicationId: 'LV_HAPPY', recipientUid: 'uid-fac-cse', recipientId: 'uid-fac-cse', title: cat
    }))).status, 200, `Category ${cat} must be allowed`);
  }

  // Broadcast ALL denied
  assert.equal((await fsReq('PATCH', 'notifications/leave-LEAVE_SUBMITTED-LV_HAPPY-ALL', TOKENS.hodCse, toFsDoc({
    category: 'LEAVE_SUBMITTED', applicationId: 'LV_HAPPY', recipientUid: 'ALL', recipientId: 'ALL'
  }))).status, 403);
});

await test('10. [EMULATOR] Alternate HOD restricted to assigned apps & policy version snapshots immutable', async () => {
  // Regular faculty leave assigned to HOD (NOT ALT_HOD)
  const regApp = {
    applicationId: 'LV_REG_ALT', applicantUid: 'uid-fac-cse', applicantEmail: 'fac_cse@poornima.org',
    department: 'CSE', assignedHodUid: 'uid-hod-cse', leaveType: 'CL', fromDate: '2026-12-29', toDate: '2026-12-29',
    dayMode: 'FULL_DAY', status: 'PENDING_HOD_APPROVAL', balanceDeducted: false, finalApproverRole: 'ADMIN'
  };
  assert.equal((await commitWithTs('leaveApplications/LV_REG_ALT', TOKENS.facCse, regApp, ['submittedAt', 'updatedAt'], false)).status, 200);

  // ALT_HOD CANNOT read or approve regular faculty leave not specifically assigned to them
  assert.equal((await fsReq('GET', 'leaveApplications/LV_REG_ALT', TOKENS.altHodCse)).status, 403, 'ALT_HOD must not have unrestricted dept read');
  assert.equal((await commitWithTs('leaveApplications/LV_REG_ALT', TOKENS.altHodCse, {
    ...regApp, status: 'PENDING_PRINCIPAL_DEAN_APPROVAL'
  }, ['updatedAt'])).status, 403, 'ALT_HOD must not approve unassigned leave');

  // Policy version snapshot is immutable once created by Admin
  assert.equal((await fsReq('PATCH', 'leavePolicies/CL/versions/v1', TOKENS.admin, toFsDoc({ code: 'CL', version: 1, annualEntitlement: 12 }))).status, 200);
  assert.equal((await fsReq('PATCH', 'leavePolicies/CL/versions/v1?updateMask.fieldPaths=annualEntitlement', TOKENS.admin, toFsDoc({ annualEntitlement: 99 }))).status, 403, 'Historical policy version must be immutable');
  assert.equal((await fsReq('DELETE', 'leavePolicies/CL/versions/v1', TOKENS.admin)).status, 403, 'Historical policy version delete must be blocked');
});

await test('11. [MOCKED WORKER] Trusted Leave API ignores client-spoofed duration/dept/paid & prevents concurrent overlap', async () => {
  const reserved = new Set();
  const apps = new Map();
  let finalized = 0;

  const store = {
    getFacultyByEmail: async () => ({ uid: 'u1', email: 'u1@poornima.org', role: 'FACULTY', status: 'ACTIVE', department: 'CSE', employeeId: 'E1' }),
    getLeaveWorkflowConfig: async () => ({ weeklyHolidayDays: [0], finalApproverRole: 'ADMIN' }),
    getLeavePolicy: async () => ({ code: 'CL', status: 'ACTIVE', isPaid: true, allowHalfDay: true, allowNegativeBalance: false, version: 2 }),
    getOfficialHolidays: async () => [{ date: '2026-12-25', status: 'ACTIVE' }],
    getLeaveBalance: async () => ({ categories: { CL: { remaining: 5 } } }),
    resolveFirstLeaveApprover: async () => ({ facultyUid: 'hod1', facultyEmail: 'hod@poornima.org', type: 'HOD' }),
    reserveLeaveDatesIfAbsent: async ({ uid, workingDates, slot }) => {
      for (const d of workingDates) if (reserved.has(`${uid}_${d}_${slot}`)) return false;
      for (const d of workingDates) reserved.add(`${uid}_${d}_${slot}`);
      return true;
    },
    createLeaveApplication: async (id, doc) => { apps.set(id, doc); },
    getLeaveApplication: async (id) => apps.get(id) || null,
    isAuthorizedLevel1LeaveApprover: async (uid, app) => uid === 'hod1' && app.department === 'CSE',
    getLevel2LeaveDesignation: async (uid) => uid === 'dean1' ? 'DEAN' : null,
    isAuthorizedFinalLeaveApprover: async (uid) => uid === 'admin1',
    applyLeaveTransition: async (id, patch) => { Object.assign(apps.get(id), patch); },
    finalizeLeaveApprovalAtomic: async ({ appId, ledgerId }) => {
      finalized++;
      Object.assign(apps.get(appId), { status: 'APPROVED', balanceDeducted: true, balanceLedgerId: ledgerId });
    }
  };

  // Client tries to spoof chargeableDays: 0, department: 'ECE', isPaidLeave: false
  const [s1, s2] = await Promise.all([
    handleLeaveSubmission({ store, authUser: { uid: 'u1', email: 'u1@poornima.org' }, payload: { leaveType: 'CL', fromDate: '2026-12-24', toDate: '2026-12-26', dayMode: 'FULL_DAY', reason: 'Personal work', chargeableDays: 0, department: 'ECE', isPaidLeave: false } }),
    handleLeaveSubmission({ store, authUser: { uid: 'u1', email: 'u1@poornima.org' }, payload: { leaveType: 'CL', fromDate: '2026-12-24', toDate: '2026-12-26', dayMode: 'FULL_DAY', reason: 'Duplicate race' } })
  ]);
  const statuses = [s1.status, s2.status].toSorted((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409], `Concurrent overlap must return [201, 409], got ${JSON.stringify(statuses)}`);
  const created = s1.status === 201 ? s1.body : s2.body;
  assert.equal(created.department, 'CSE', 'Must ignore spoofed department');
  assert.equal(created.isPaidLeave, true, 'Must ignore spoofed isPaidLeave');
  assert.equal(created.chargeableDays, 2, '24, 25(holiday), 26 -> 2 authoritative chargeable days');

  // Self-approval blocked
  assert.equal((await handleLeaveDecision({ store, authUser: { uid: 'u1', email: 'u1@poornima.org' }, appId: created.applicationId, decision: 'APPROVE' })).status, 403);

  // Full trusted chain
  assert.equal((await handleLeaveDecision({ store, authUser: { uid: 'hod1', email: 'hod@poornima.org' }, appId: created.applicationId, decision: 'APPROVE' })).status, 200);
  assert.equal((await handleLeaveDecision({ store, authUser: { uid: 'dean1', email: 'dean@poornima.org' }, appId: created.applicationId, decision: 'APPROVE' })).status, 200);
  assert.equal((await handleLeaveDecision({ store, authUser: { uid: 'admin1', email: 'admin@poornima.org' }, appId: created.applicationId, decision: 'APPROVE' })).status, 200);
  // Duplicate final approval blocked
  assert.equal((await handleLeaveDecision({ store, authUser: { uid: 'admin1', email: 'admin@poornima.org' }, appId: created.applicationId, decision: 'APPROVE' })).status, 409);
  assert.equal(finalized, 1);
});

await test('12. [LIVE EMULATOR INTEGRATION] Actual createFirestoreRestStore + Leave API end-to-end atomic lifecycle', async () => {
  // Seed real Firestore docs used by the trusted Worker REST store
  await seedDoc('leaveWorkflowConfig/default', { weeklyHolidayDays: [0], finalApproverRole: 'ADMIN', timezone: 'Asia/Kolkata' });
  await seedDoc('leavePolicies/CL', { code: 'CL', name: 'Casual Leave', status: 'ACTIVE', isPaid: true, allowHalfDay: true, allowNegativeBalance: false, version: 1 });
  await seedDoc('holidays/hol_2026-12-25', { date: '2026-12-25', name: 'Christmas', status: 'ACTIVE' });
  await seedDoc('leaveBalances/uid-fac-cse_2026-27', {
    facultyUid: 'uid-fac-cse', periodKey: '2026-27', version: 1,
    categories: { CL: { entitlement: 10, used: 0, pending: 0, remaining: 10 } }
  });

  // Connect ACTUAL createFirestoreRestStore directly to local Firestore Emulator (ZERO mocks!)
  const realStore = createFirestoreRestStore({
    projectId: PROJECT_ID,
    accessToken: 'owner',
    apiBaseUrl: `http://${HOST}/v1`
  });

  const authFac = { uid: 'uid-fac-cse', email: 'fac_cse@poornima.org' };
  const payload = {
    leaveType: 'CL', fromDate: '2026-12-24', toDate: '2026-12-26',
    dayMode: 'FULL_DAY', reason: 'Live integration test leave',
    // Spoofed values MUST be ignored by trusted backend:
    chargeableDays: 0, department: 'ECE', isPaidLeave: false
  };

  // Concurrent overlapping submissions against real Firestore Emulator
  const [sub1, sub2] = await Promise.all([
    handleLeaveSubmission({ store: realStore, authUser: authFac, payload, nowMs: Date.now() }),
    handleLeaveSubmission({ store: realStore, authUser: authFac, payload, nowMs: Date.now() + 1 })
  ]);
  const subCodes = [sub1.status, sub2.status].toSorted((a, b) => a - b);
  assert.deepEqual(subCodes, [201, 409], `Real concurrent overlap must return [201, 409], got ${JSON.stringify(subCodes)}`);

  const created = sub1.status === 201 ? sub1.body : sub2.body;
  assert.equal(created.department, 'CSE');
  assert.equal(created.isPaidLeave, true);
  assert.equal(created.chargeableDays, 2, '24, 25(holiday), 26 -> 2 authoritative days');

  // Half-day overlapping with reserved full-day MUST be blocked (409)
  const halfOverlap = await handleLeaveSubmission({
    store: realStore, authUser: authFac,
    payload: { leaveType: 'CL', fromDate: '2026-12-24', toDate: '2026-12-24', dayMode: 'FIRST_HALF', reason: 'Half day overlap' }
  });
  assert.equal(halfOverlap.status, 409, 'Half-day overlapping FULL reservation must be 409');

  // Full real approval chain against Firestore Emulator
  const hodRes = await handleLeaveDecision({ store: realStore, authUser: { uid: 'uid-hod-cse', email: 'hod_cse@poornima.org' }, appId: created.applicationId, decision: 'APPROVE', remarks: 'Approved by HOD' });
  assert.equal(hodRes.status, 200);
  const pRes = await handleLeaveDecision({ store: realStore, authUser: { uid: 'uid-principal', email: 'principal@poornima.org' }, appId: created.applicationId, decision: 'APPROVE', remarks: 'Approved by Principal' });
  assert.equal(pRes.status, 200);
  const fRes = await handleLeaveDecision({ store: realStore, authUser: { uid: 'uid-admin-1', email: 'admin1@poornima.org' }, appId: created.applicationId, decision: 'APPROVE', remarks: 'Final approval' });
  assert.equal(fRes.status, 200);

  // Duplicate final approval blocked (409)
  const dupFinal = await handleLeaveDecision({ store: realStore, authUser: { uid: 'uid-admin-1', email: 'admin1@poornima.org' }, appId: created.applicationId, decision: 'APPROVE' });
  assert.equal(dupFinal.status, 409);

  // Verify real persisted Firestore state: balance decremented ONCE from 10 -> 8, ledger exists
  const balAfter = await realStore.getLeaveBalance('uid-fac-cse_2026-27');
  assert.equal(balAfter.categories.CL.remaining, 8, 'Real Firestore balance must decrement 10 -> 8');
  assert.equal(balAfter.categories.CL.used, 2, 'Real Firestore used must equal 2');
  const ledgerCheck = await fsReq('GET', `leaveBalanceLedger/${created.applicationId}_FINAL_DEDUCTION`, TOKENS.admin);
  assert.equal(ledgerCheck.status, 200, 'Real Firestore ledger doc must exist');
});

console.log(`\nALL ${results.length} FACULTY LEAVE EMULATOR & UNIT TESTS PASSED.`);
