/* ==========================================================================
   CAMPUSONE — ISOLATED EMULATOR-ONLY UAT SEED UTILITY (demo-campusone)
   WARNING: Targets LOCAL Firebase Auth (9099) & Firestore (8080) Emulators ONLY.
   All values are SYNTHETIC TESTING VALUES — NOT approved institutional policies.
   ========================================================================== */

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-campusone';
const FS_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const FS_BASE = `http://${FS_HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const AUTH_BASE = `http://${AUTH_HOST}/identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}`;

if (!PROJECT_ID.startsWith('demo-')) {
  throw new Error(`Refusing to seed non-demo project "${PROJECT_ID}". Use demo-campusone only.`);
}

const UAT_PASSWORD = process.env.UAT_PASSWORD || 'UatPass!2026';

const ACCOUNTS = [
  { uid: 'uid-admin-1',    email: 'admin1@poornima.org',     name: '[UAT] Admin Officer',        role: 'ADMIN',   dept: 'ADMIN', employeeId: 'EMP-ADM-01' },
  { uid: 'uid-fac-cse',    email: 'fac_cse@poornima.org',    name: '[UAT] Faculty CSE',          role: 'FACULTY', dept: 'CSE',   employeeId: 'EMP-CSE-11' },
  { uid: 'uid-hod-cse',    email: 'hod_cse@poornima.org',    name: '[UAT] HOD CSE',              role: 'FACULTY', dept: 'CSE',   employeeId: 'EMP-CSE-01' },
  { uid: 'uid-althod-cse', email: 'althod_cse@poornima.org', name: '[UAT] Alternate HOD CSE',    role: 'FACULTY', dept: 'CSE',   employeeId: 'EMP-CSE-02' },
  { uid: 'uid-principal',  email: 'principal@poornima.org',  name: '[UAT] Principal',            role: 'FACULTY', dept: 'ALL',   employeeId: 'EMP-PRN-01' },
  { uid: 'uid-dean',       email: 'dean@poornima.org',       name: '[UAT] Dean Academics',       role: 'FACULTY', dept: 'ALL',   employeeId: 'EMP-DEN-01' },
  { uid: 'uid-fac-ece',    email: 'fac_ece@poornima.org',    name: '[UAT] Faculty ECE (Cross)',  role: 'FACULTY', dept: 'ECE',   employeeId: 'EMP-ECE-11' },
  { uid: 'uid-hod-ece',    email: 'hod_ece@poornima.org',    name: '[UAT] HOD ECE (Cross)',      role: 'FACULTY', dept: 'ECE',   employeeId: 'EMP-ECE-01' }
];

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

async function seedFs(docPath, obj) {
  const res = await fetch(`${FS_BASE}/${docPath}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', authorization: 'Bearer owner' },
    body: JSON.stringify(toFsDoc(obj))
  });
  if (!res.ok) throw new Error(`Firestore seed failed for ${docPath}: HTTP ${res.status} ${await res.text()}`);
}

async function ensureAuthUser({ uid, email, name }) {
  const createRes = await fetch(`${AUTH_BASE}/accounts`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer owner' },
    body: JSON.stringify({ localId: uid, email, password: UAT_PASSWORD, displayName: name, emailVerified: true })
  });
  if (createRes.ok) return;
  const errText = await createRes.text();
  if (errText.includes('EMAIL_EXISTS') || errText.includes('DUPLICATE_LOCAL_ID')) return;
  throw new Error(`Auth seed failed for ${email}: HTTP ${createRes.status} ${errText}`);
}

async function main() {
  console.log(`[UAT Seed] Project: ${PROJECT_ID} | Firestore: ${FS_HOST} | Auth: ${AUTH_HOST}`);

  // 1) Seed Auth Emulator accounts + matching role documents
  for (const a of ACCOUNTS) {
    await ensureAuthUser(a);
    const col = a.role === 'ADMIN' ? 'admins' : 'faculties';
    await seedFs(`${col}/${a.email}`, {
      uid: a.uid, email: a.email, name: a.name, role: a.role,
      department: a.dept, employeeId: a.employeeId, status: 'ACTIVE', mustChangePassword: false
    });
    await seedFs(`users/${a.uid}`, {
      uid: a.uid, email: a.email, name: a.name, role: a.role, status: 'ACTIVE'
    });
  }

  // 2) Workflow config (synthetic weekly holiday: Sunday only)
  await seedFs('leaveWorkflowConfig/default', {
    finalApproverRole: 'ADMIN',
    weeklyHolidayDays: [0],
    timezone: 'Asia/Kolkata',
    allowNegativeBalanceByDefault: false,
    configured: true,
    uatSynthetic: true
  });

  // 3) All 11 approved leave categories with CLEARLY LABELLED synthetic quotas
  const policies = [
    { code: 'CL',  name: 'Casual Leave (UAT Synthetic)',       isPaid: true,  annualEntitlement: 12, allowHalfDay: true,  requireDocumentAfterDays: 0 },
    { code: 'SL',  name: 'Sick Leave (UAT Synthetic)',         isPaid: true,  annualEntitlement: 10, allowHalfDay: true,  requireDocumentAfterDays: 3 },
    { code: 'EL',  name: 'Earned Leave (UAT Synthetic)',       isPaid: true,  annualEntitlement: 15, allowHalfDay: false, requireDocumentAfterDays: 0 },
    { code: 'ML',  name: 'Medical Leave (UAT Synthetic)',      isPaid: true,  annualEntitlement: 10, allowHalfDay: false, requireDocumentAfterDays: 3 },
    { code: 'MAT', name: 'Maternity Leave (UAT Synthetic)',    isPaid: true,  annualEntitlement: 90, allowHalfDay: false, requireDocumentAfterDays: 1 },
    { code: 'PL',  name: 'Paternity Leave (UAT Synthetic)',    isPaid: true,  annualEntitlement: 7,  allowHalfDay: false, requireDocumentAfterDays: 1 },
    { code: 'OD',  name: 'On Duty Leave (UAT Synthetic)',      isPaid: true,  annualEntitlement: 10, allowHalfDay: true,  requireDocumentAfterDays: 0 },
    { code: 'CO',  name: 'Compensatory Leave (UAT Synthetic)', isPaid: true,  annualEntitlement: 5,  allowHalfDay: true,  requireDocumentAfterDays: 0 },
    { code: 'LWP', name: 'Leave Without Pay (UAT Synthetic)',  isPaid: false, annualEntitlement: 0,  allowHalfDay: true,  requireDocumentAfterDays: 0 },
    { code: 'HD',  name: 'Half-Day Leave (UAT Synthetic)',     isPaid: true,  annualEntitlement: 6,  allowHalfDay: true,  requireDocumentAfterDays: 0 },
    { code: 'OL',  name: 'Other Leave (UAT Synthetic)',        isPaid: false, annualEntitlement: 5,  allowHalfDay: false, requireDocumentAfterDays: 0 }
  ];
  for (const p of policies) {
    await seedFs(`leavePolicies/${p.code}`, {
      ...p,
      allowNegativeBalance: false, carryForwardEnabled: false, maxCarryForwardDays: 0,
      resetPeriod: 'ACADEMIC_YEAR', requireDocument: false, maxConsecutiveDays: 0,
      effectiveFrom: '2026-07-01', version: 1, status: 'ACTIVE', uatSynthetic: true
    });
    await seedFs(`leavePolicies/${p.code}/versions/v1`, { ...p, version: 1, status: 'ACTIVE', uatSynthetic: true });
  }

  // 4) Sample official holidays
  await seedFs('holidays/hol_2026-12-25', { name: 'Christmas Day (UAT)', date: '2026-12-25', type: 'NATIONAL', status: 'ACTIVE' });
  await seedFs('holidays/hol_2027-01-26', { name: 'Republic Day (UAT)',  date: '2027-01-26', type: 'NATIONAL', status: 'ACTIVE' });

  // 5) Scoped approver assignments matching Auth Emulator UIDs
  const assignments = [
    { id: 'uid-hod-cse_HOD',          facultyUid: 'uid-hod-cse',    facultyEmail: 'hod_cse@poornima.org',    facultyName: '[UAT] HOD CSE',           type: 'HOD',       department: 'CSE' },
    { id: 'uid-althod-cse_ALT_HOD',   facultyUid: 'uid-althod-cse', facultyEmail: 'althod_cse@poornima.org', facultyName: '[UAT] Alternate HOD CSE', type: 'ALT_HOD',   department: 'CSE' },
    { id: 'uid-hod-ece_HOD',          facultyUid: 'uid-hod-ece',    facultyEmail: 'hod_ece@poornima.org',    facultyName: '[UAT] HOD ECE (Cross)',   type: 'HOD',       department: 'ECE' },
    { id: 'uid-principal_PRINCIPAL',  facultyUid: 'uid-principal',  facultyEmail: 'principal@poornima.org',  facultyName: '[UAT] Principal',         type: 'PRINCIPAL', department: 'ALL' },
    { id: 'uid-dean_DEAN',            facultyUid: 'uid-dean',       facultyEmail: 'dean@poornima.org',       facultyName: '[UAT] Dean Academics',    type: 'DEAN',      department: 'ALL' }
  ];
  for (const asgn of assignments) {
    await seedFs(`leaveApproverAssignments/${asgn.id}`, { ...asgn, status: 'ACTIVE', uatSynthetic: true });
  }

  // 6) Synthetic faculty leave balances
  const defaultCats = Object.fromEntries(policies.map(p => [p.code, { entitlement: p.annualEntitlement, used: 0, pending: 0, remaining: p.annualEntitlement }]));
  for (const uid of ['uid-fac-cse', 'uid-hod-cse', 'uid-althod-cse', 'uid-fac-ece']) {
    await seedFs(`leaveBalances/${uid}_2026-27`, { facultyUid: uid, periodKey: '2026-27', version: 1, categories: defaultCats, uatSynthetic: true });
  }

  // 7) Sample applications at different workflow stages (+ cross-dept ECE)
  const nowIso = new Date().toISOString();
  await seedFs('leaveApplications/LV_UAT_HOD_WAIT', {
    applicationId: 'LV_UAT_HOD_WAIT', applicantUid: 'uid-fac-cse', applicantEmail: 'fac_cse@poornima.org',
    applicantName: '[UAT] Faculty CSE', employeeId: 'EMP-CSE-11', department: 'CSE',
    assignedHodUid: 'uid-hod-cse', assignedHodEmail: 'hod_cse@poornima.org', assignedHodType: 'HOD',
    leaveType: 'CL', policyVersion: 1, isPaidLeave: true, fromDate: '2026-12-28', toDate: '2026-12-29',
    dayMode: 'FULL_DAY', periodKey: '2026-27', calendarDays: 2, excludedHolidayDates: [],
    chargeableDays: 2, workingDates: ['2026-12-28', '2026-12-29'], paidDays: 2, unpaidDays: 0,
    reason: '[UAT] Pending HOD review sample', status: 'PENDING_HOD_APPROVAL',
    finalApproverRole: 'ADMIN', balanceDeducted: false, submittedAt: nowIso, updatedAt: nowIso
  });
  await seedFs('leaveApplications/LV_UAT_HOD_SELF', {
    applicationId: 'LV_UAT_HOD_SELF', applicantUid: 'uid-hod-cse', applicantEmail: 'hod_cse@poornima.org',
    applicantName: '[UAT] HOD CSE', employeeId: 'EMP-CSE-01', department: 'CSE',
    assignedHodUid: 'uid-althod-cse', assignedHodEmail: 'althod_cse@poornima.org', assignedHodType: 'ALT_HOD',
    leaveType: 'CL', policyVersion: 1, isPaidLeave: true, fromDate: '2026-12-30', toDate: '2026-12-30',
    dayMode: 'FULL_DAY', periodKey: '2026-27', calendarDays: 1, excludedHolidayDates: [],
    chargeableDays: 1, workingDates: ['2026-12-30'], paidDays: 1, unpaidDays: 0,
    reason: '[UAT] HOD own leave routed to Alternate HOD', status: 'PENDING_HOD_APPROVAL',
    finalApproverRole: 'ADMIN', balanceDeducted: false, submittedAt: nowIso, updatedAt: nowIso
  });
  await seedFs('leaveApplications/LV_UAT_L2_WAIT', {
    applicationId: 'LV_UAT_L2_WAIT', applicantUid: 'uid-fac-cse', applicantEmail: 'fac_cse@poornima.org',
    applicantName: '[UAT] Faculty CSE', employeeId: 'EMP-CSE-11', department: 'CSE',
    assignedHodUid: 'uid-hod-cse', assignedHodEmail: 'hod_cse@poornima.org', assignedHodType: 'HOD',
    leaveType: 'SL', policyVersion: 1, isPaidLeave: true, fromDate: '2027-01-04', toDate: '2027-01-04',
    dayMode: 'FULL_DAY', periodKey: '2026-27', calendarDays: 1, excludedHolidayDates: [],
    chargeableDays: 1, workingDates: ['2027-01-04'], paidDays: 1, unpaidDays: 0,
    reason: '[UAT] Pending Principal OR Dean sample', status: 'PENDING_PRINCIPAL_DEAN_APPROVAL',
    hodDecisionByUid: 'uid-hod-cse', hodRemarks: 'Forwarded for Level 2 review.',
    finalApproverRole: 'ADMIN', balanceDeducted: false, submittedAt: nowIso, updatedAt: nowIso
  });
  await seedFs('leaveApplications/LV_UAT_FINAL_WAIT', {
    applicationId: 'LV_UAT_FINAL_WAIT', applicantUid: 'uid-fac-cse', applicantEmail: 'fac_cse@poornima.org',
    applicantName: '[UAT] Faculty CSE', employeeId: 'EMP-CSE-11', department: 'CSE',
    assignedHodUid: 'uid-hod-cse', assignedHodEmail: 'hod_cse@poornima.org', assignedHodType: 'HOD',
    leaveType: 'CL', policyVersion: 1, isPaidLeave: true, fromDate: '2027-01-06', toDate: '2027-01-06',
    dayMode: 'FULL_DAY', periodKey: '2026-27', calendarDays: 1, excludedHolidayDates: [],
    chargeableDays: 1, workingDates: ['2027-01-06'], paidDays: 1, unpaidDays: 0,
    reason: '[UAT] Pending Admin final processing sample', status: 'PENDING_FINAL_PROCESSING',
    hodDecisionByUid: 'uid-hod-cse', level2ApproverUid: 'uid-principal', level2Designation: 'PRINCIPAL',
    finalApproverRole: 'ADMIN', balanceDeducted: false, submittedAt: nowIso, updatedAt: nowIso
  });
  await seedFs('leaveApplications/LV_UAT_ECE_CROSS', {
    applicationId: 'LV_UAT_ECE_CROSS', applicantUid: 'uid-fac-ece', applicantEmail: 'fac_ece@poornima.org',
    applicantName: '[UAT] Faculty ECE (Cross)', employeeId: 'EMP-ECE-11', department: 'ECE',
    assignedHodUid: 'uid-hod-ece', assignedHodEmail: 'hod_ece@poornima.org', assignedHodType: 'HOD',
    leaveType: 'CL', policyVersion: 1, isPaidLeave: true, fromDate: '2027-01-07', toDate: '2027-01-07',
    dayMode: 'FULL_DAY', periodKey: '2026-27', calendarDays: 1, excludedHolidayDates: [],
    chargeableDays: 1, workingDates: ['2027-01-07'], paidDays: 1, unpaidDays: 0,
    reason: '[UAT] Cross-department ECE sample', status: 'PENDING_HOD_APPROVAL',
    finalApproverRole: 'ADMIN', balanceDeducted: false, submittedAt: nowIso, updatedAt: nowIso
  });

  console.log('[UAT Seed] Complete. Synthetic password for all emulator accounts:', UAT_PASSWORD);
}

main().catch(err => {
  console.error('[UAT Seed] Failed:', err);
  process.exit(1);
});
