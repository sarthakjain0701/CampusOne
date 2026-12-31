// Phase 6.4B + 6.4C Real Firebase Emulator Rules & Worker REST Integration Suite
// STRICTLY isolated to demo-campusone loopback emulators. Never touches production.
import assert from 'node:assert/strict';
import {
  createFirestoreRestStore,
  reconcileExpiredReservations
} from '../cloudflare-worker/campusone-scheduler/worker.js';

const HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-campusone';
if (!PROJECT_ID.startsWith('demo-') || !/^(127\.0\.0\.1|localhost):\d+$/.test(HOST)) {
  throw new Error('SAFETY GUARD: phase64bc_emulator requires demo-* project and loopback FIRESTORE_EMULATOR_HOST.');
}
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
  owner: 'owner',
  admin: makeJwt('adm64', 'admin64@poornima.org'),
  facAssigned: makeJwt('facA', 'faca@poornima.org'),
  facLegacy: makeJwt('facL', 'facl@poornima.org'),
  facUnassigned: makeJwt('facU', 'facu@poornima.org'),
  facInactive: makeJwt('facI', 'faci@poornima.org'),
  lib: makeJwt('lib64', 'lib64@poornima.org'),
  stu1: makeJwt('stu64_1', 'stu64_1@poornima.org'),
  stu2: makeJwt('stu64_2', 'stu64_2@poornima.org'),
  stuInactive: makeJwt('stu64_i', 'stu64_i@poornima.org')
};

function toFsValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsValue) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, val]) => [k, toFsValue(val)])) } };
}
const toFields = (obj) => ({ fields: Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, toFsValue(v)])) });
function fromFsValue(v) {
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFsValue);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, val]) => [k, fromFsValue(val)]));
  return undefined;
}
const fromFields = (f) => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, fromFsValue(v)]));

async function req(method, path, token, body = undefined) {
  const headers = token ? { authorization: `Bearer ${token}` } : {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(`${BASE_URL}/${path}`, {
    method, headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  return { status: res.status, ok: res.ok, json: await res.json().catch(() => ({})) };
}
async function patchMasked(docPath, obj, token) {
  const mask = Object.keys(obj).map(k => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  return req('PATCH', `${docPath}?${mask}`, token, toFields(obj));
}
async function commitWithRequestTime(writes, token) {
  const res = await fetch(`http://${HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents:commit`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ writes })
  });
  return { status: res.status, ok: res.ok, text: await res.text().catch(() => '') };
}
const docName = (p) => `projects/${PROJECT_ID}/databases/(default)/documents/${p}`;
const seed = async (col, id, data) => {
  const r = await req('PATCH', `${col}/${encodeURIComponent(id)}`, TOKENS.owner, toFields(data));
  assert.ok(r.ok, `seed ${col}/${id} failed: ${r.status}`);
};
const readOwner = async (p) => {
  const r = await req('GET', p, TOKENS.owner);
  return r.ok ? fromFields(r.json.fields) : null;
};

async function main() {
  let checks = 0;
  const eq = (a, b, msg) => { checks++; assert.equal(a, b, msg); };
  const ok = (cond, msg) => { checks++; assert.equal(Boolean(cond), true, msg); };

  // Seed isolated synthetic fixtures
  await seed('admins', 'admin64@poornima.org', { uid: 'adm64', email: 'admin64@poornima.org', role: 'ADMIN', status: 'ACTIVE' });
  await seed('faculties', 'faca@poornima.org', { uid: 'facA', email: 'faca@poornima.org', employeeId: 'EMP_A', role: 'FACULTY', status: 'ACTIVE', name: 'Fac A' });
  await seed('faculties', 'facl@poornima.org', { uid: 'facL', email: 'facl@poornima.org', employeeId: 'EMP_L', role: 'FACULTY', status: 'ACTIVE', name: 'Fac Legacy', assignedSubjects: ['SUB_LEG'] });
  await seed('faculties', 'facu@poornima.org', { uid: 'facU', email: 'facu@poornima.org', employeeId: 'EMP_U', role: 'FACULTY', status: 'ACTIVE', name: 'Fac Unassigned' });
  await seed('faculties', 'faci@poornima.org', { uid: 'facI', email: 'faci@poornima.org', employeeId: 'EMP_I', role: 'FACULTY', status: 'INACTIVE', name: 'Fac Inactive' });
  await seed('faculties', 'lib64@poornima.org', { uid: 'lib64', email: 'lib64@poornima.org', role: 'LIBRARIAN', status: 'ACTIVE', name: 'Lib 64' });
  await seed('facultySubjectAssignments', 'facA_SUB_64', { facultyUid: 'facA', subjectId: 'SUB_64', status: 'ACTIVE' });
  await seed('authorizedUsers', 'stu64_1@poornima.org', { uid: 'stu64_1', email: 'stu64_1@poornima.org', role: 'STUDENT', status: 'ACTIVE', name: 'Stu 1', department: 'CSE', semester: 4, enrolledSubjects: ['SUB_64'] });
  await seed('authorizedUsers', 'stu64_2@poornima.org', { uid: 'stu64_2', email: 'stu64_2@poornima.org', role: 'STUDENT', status: 'ACTIVE', name: 'Stu 2', department: 'CSE', semester: 4, enrolledSubjects: ['SUB_OTHER'] });
  await seed('authorizedUsers', 'stu64_i@poornima.org', { uid: 'stu64_i', email: 'stu64_i@poornima.org', role: 'STUDENT', status: 'INACTIVE', name: 'Stu Inactive', department: 'CSE', semester: 4 });
  await seed('leaveWorkflowConfig', 'default', { finalApproverRole: 'ADMIN', weeklyHolidayDays: [0] });

  // =========================================================================
  // P64A-001: Student enrolledSubjects protection
  // =========================================================================
  eq((await patchMasked('authorizedUsers/stu64_1@poornima.org', { bio: 'Hello' }, TOKENS.stu1)).status, 200, 'P64A-001 own profile edit allowed');
  eq((await patchMasked('authorizedUsers/stu64_1@poornima.org', { enrolledSubjects: ['SUB_64', 'SUB_SECRET'] }, TOKENS.stu1)).status, 403, 'P64A-001 add enrolledSubjects denied');
  eq((await patchMasked('authorizedUsers/stu64_1@poornima.org', { enrolledSubjects: ['SUB_OTHER'] }, TOKENS.stu1)).status, 403, 'P64A-001 modify enrolledSubjects denied');
  eq((await req('PATCH', 'authorizedUsers/stu64_1@poornima.org?updateMask.fieldPaths=enrolledSubjects', TOKENS.stu1, { fields: {} })).status, 403, 'P64A-001 delete enrolledSubjects denied');
  eq((await patchMasked('authorizedUsers/stu64_2@poornima.org', { bio: 'hack' }, TOKENS.stu1)).status, 403, 'P64A-001 peer edit denied');
  eq((await patchMasked('authorizedUsers/stu64_i@poornima.org', { bio: 'inactive' }, TOKENS.stuInactive)).status, 403, 'P64A-001 inactive student edit denied');
  eq((await patchMasked('authorizedUsers/stu64_1@poornima.org', { bio: 'anon' }, null)).status, 403, 'P64A-001 unauth edit denied');
  eq((await patchMasked('authorizedUsers/stu64_1@poornima.org', { enrolledSubjects: ['SUB_64', 'SUB_ADM'] }, TOKENS.admin)).status, 200, 'P64A-001 admin edit allowed');
  assert.deepEqual((await readOwner('authorizedUsers/stu64_1@poornima.org')).enrolledSubjects, ['SUB_64', 'SUB_ADM'], 'P64A-001 readback confirms no unauthorized write');
  checks++;

  // =========================================================================
  // P64A-002: Faculty assignedSubjects protection
  // =========================================================================
  eq((await patchMasked('faculties/faca@poornima.org', { qualification: 'Ph.D.' }, TOKENS.facAssigned)).status, 200, 'P64A-002 valid faculty profile edit');
  eq((await patchMasked('faculties/faca@poornima.org', { assignedSubjects: ['SUB_ADMIN_ONLY'] }, TOKENS.facAssigned)).status, 403, 'P64A-002 self-assign denied');
  eq((await patchMasked('faculties/facl@poornima.org', { assignedSubjects: [] }, TOKENS.facLegacy)).status, 403, 'P64A-002 remove assignedSubjects denied');
  eq((await patchMasked('faculties/faca@poornima.org', { qualification: 'Tampered' }, TOKENS.facUnassigned)).status, 403, 'P64A-002 peer faculty edit denied');
  eq((await patchMasked('faculties/faci@poornima.org', { qualification: 'Inactive' }, TOKENS.facInactive)).status, 403, 'P64A-002 inactive faculty edit denied');
  eq((await patchMasked('faculties/facu@poornima.org', { assignedSubjects: ['SUB_ADM_ASSIGN'] }, TOKENS.admin)).status, 200, 'P64A-002 admin assign allowed');
  eq((await readOwner('faculties/facl@poornima.org')).assignedSubjects[0], 'SUB_LEG', 'P64A-002 legacy assignedSubjects intact');

  // =========================================================================
  // P64A-005: Faculty scoped attendance, midTermMarks, examResults, notifications
  // =========================================================================
  // Attendance
  eq((await req('PATCH', 'attendance/att_ok', TOKENS.facAssigned, toFields({ studentId: 'stu64_1@poornima.org', subjectId: 'SUB_64', classId: 'CLS_1', facultyId: 'facA', date: '2026-12-31', status: 'PRESENT' }))).status, 200, 'P64A-005 assigned fac attendance create');
  eq((await req('PATCH', 'attendance/att_leg_ok', TOKENS.facLegacy, toFields({ studentId: 'stu64_1@poornima.org', subjectId: 'SUB_LEG', classId: 'CLS_1', facultyId: 'EMP_L', date: '2026-12-31', status: 'PRESENT' }))).status, 200, 'P64A-005 legacy employeeId attendance create');
  eq((await req('PATCH', 'attendance/att_unassigned', TOKENS.facUnassigned, toFields({ studentId: 'stu64_1@poornima.org', subjectId: 'SUB_64', classId: 'CLS_1', facultyId: 'facU', date: '2026-12-31', status: 'PRESENT' }))).status, 403, 'P64A-005 unassigned fac attendance denied');
  eq((await patchMasked('attendance/att_ok', { status: 'ABSENT' }, TOKENS.facAssigned)).status, 200, 'P64A-005 assigned fac attendance edit');
  eq((await patchMasked('attendance/att_ok', { studentId: 'stu64_2@poornima.org' }, TOKENS.facAssigned)).status, 403, 'P64A-005 attendance studentId reassign denied');
  eq((await patchMasked('attendance/att_ok', { subjectId: 'SUB_OTHER' }, TOKENS.facAssigned)).status, 403, 'P64A-005 attendance subjectId reassign denied');
  eq((await patchMasked('attendance/att_ok', { facultyId: 'facU' }, TOKENS.facAssigned)).status, 403, 'P64A-005 attendance facultyId reassign denied');
  eq((await readOwner('attendance/att_ok')).status, 'ABSENT', 'P64A-005 attendance readback confirms only authorized change persisted');

  // MidTermMarks & ExamResults
  eq((await req('PATCH', 'midTermMarks/mtm_ok', TOKENS.facAssigned, toFields({ studentId: 'stu64_1@poornima.org', subjectId: 'SUB_64', obtainedMarks: 18, maxMarks: 20, status: 'PUBLISHED' }))).status, 200, 'P64A-005 assigned fac midTermMarks create');
  eq((await req('PATCH', 'midTermMarks/mtm_bad_fac', TOKENS.facUnassigned, toFields({ studentId: 'stu64_1@poornima.org', subjectId: 'SUB_64', obtainedMarks: 18, maxMarks: 20, status: 'PUBLISHED' }))).status, 403, 'P64A-005 unassigned fac midTermMarks denied');
  eq((await req('PATCH', 'midTermMarks/mtm_over', TOKENS.facAssigned, toFields({ studentId: 'stu64_1@poornima.org', subjectId: 'SUB_64', obtainedMarks: 25, maxMarks: 20, status: 'PUBLISHED' }))).status, 403, 'P64A-005 midTermMarks > maxMarks denied');
  eq((await req('PATCH', 'examResults/res_ok', TOKENS.facAssigned, toFields({ studentId: 'stu64_1@poornima.org', subjectId: 'SUB_64', marks: 75, maxMarks: 100, status: 'PUBLISHED' }))).status, 200, 'P64A-005 assigned fac examResults create');
  eq((await req('PATCH', 'examResults/res_bad', TOKENS.facUnassigned, toFields({ studentId: 'stu64_1@poornima.org', subjectId: 'SUB_64', marks: 75, maxMarks: 100, status: 'PUBLISHED' }))).status, 403, 'P64A-005 unassigned fac examResults denied');
  eq((await patchMasked('examResults/res_ok', { subjectId: 'SUB_OTHER' }, TOKENS.facAssigned)).status, 403, 'P64A-005 examResults subjectId reassign denied');

  // Notifications
  eq((await req('PATCH', 'notifications/n_att_ok', TOKENS.facAssigned, toFields({ category: 'ATTENDANCE_SHORTAGE', recipientId: 'stu64_1@poornima.org', recipientRole: 'STUDENT', subjectId: 'SUB_64', title: 'Shortage', message: 'Low att' }))).status, 200, 'P64A-005 assigned fac shortage notification allowed');
  eq((await req('PATCH', 'notifications/n_att_bad_unass', TOKENS.facUnassigned, toFields({ category: 'ATTENDANCE_SHORTAGE', recipientId: 'stu64_1@poornima.org', recipientRole: 'STUDENT', subjectId: 'SUB_64', title: 'Spoof', message: 'x' }))).status, 403, 'P64A-005 unassigned fac shortage notification denied');
  eq((await req('PATCH', 'notifications/n_att_broadcast', TOKENS.facAssigned, toFields({ category: 'ATTENDANCE_SHORTAGE', recipientId: 'ALL', recipientRole: 'STUDENT', subjectId: 'SUB_64', title: 'Spam', message: 'x' }))).status, 403, 'P64A-005 faculty broadcast shortage denied');
  eq((await patchMasked('notifications/n_att_ok', { conditionActive: false }, TOKENS.facAssigned)).status, 200, 'P64A-005 assigned fac shortage update allowed');
  eq((await patchMasked('notifications/n_att_ok', { recipientId: 'stu64_2@poornima.org' }, TOKENS.facAssigned)).status, 403, 'P64A-005 shortage notification retarget denied');
  eq((await req('PATCH', 'notifications/n_tt_ok', TOKENS.facAssigned, toFields({ category: 'TIMETABLE_CHANGE', recipientId: 'ALL', recipientRole: 'STUDENT', subjectId: 'SUB_64', title: 'TT', message: 'Moved' }))).status, 200, 'P64A-005 assigned fac timetable change allowed');
  eq((await req('PATCH', 'notifications/n_tt_bad', TOKENS.facUnassigned, toFields({ category: 'TIMETABLE_CHANGE', recipientId: 'ALL', recipientRole: 'STUDENT', subjectId: 'SUB_64', title: 'TT', message: 'Fake' }))).status, 403, 'P64A-005 unassigned fac timetable change denied');

  // =========================================================================
  // P64A-007 A: Library Fines Rules
  // =========================================================================
  await seed('libraryFines', 'fine64', { amount: 100, amountPaise: 10000, amountPaid: 0, paidPaise: 0, remainingBalance: 100, remainingPaise: 10000, status: 'PENDING', userId: 'stu64_1', memberEmail: 'stu64_1@poornima.org', bookId: 'bk64' });
  eq((await patchMasked('libraryFines/fine64', { amount: 10 }, TOKENS.lib)).status, 403, 'P64A-007A librarian principal amount tamper denied');
  eq((await patchMasked('libraryFines/fine64', { amountPaise: 100 }, TOKENS.lib)).status, 403, 'P64A-007A librarian amountPaise tamper denied');
  eq((await patchMasked('libraryFines/fine64', { memberEmail: 'other@poornima.org' }, TOKENS.lib)).status, 403, 'P64A-007A librarian identity tamper denied');
  eq((await patchMasked('libraryFines/fine64', { status: 'PAID', amountPaid: 40, paidPaise: 4000, remainingBalance: 60, remainingPaise: 6000 }, TOKENS.lib)).status, 403, 'P64A-007A PAID with non-zero remaining denied');
  eq((await patchMasked('libraryFines/fine64', { status: 'PARTIAL', amountPaid: 40, paidPaise: 4000, remainingBalance: 60, remainingPaise: 6000 }, TOKENS.lib)).status, 200, 'P64A-007A valid partial payment allowed');
  eq((await patchMasked('libraryFines/fine64', { status: 'PARTIAL', amountPaid: 20, paidPaise: 2000, remainingBalance: 80, remainingPaise: 8000 }, TOKENS.lib)).status, 403, 'P64A-007A lowering amountPaid denied');
  eq((await patchMasked('libraryFines/fine64', { status: 'WAIVED' }, TOKENS.lib)).status, 403, 'P64A-007A librarian waiver denied');
  eq((await patchMasked('libraryFines/fine64', { status: 'PAID', amountPaid: 100, paidPaise: 10000, remainingBalance: 0, remainingPaise: 0 }, TOKENS.lib)).status, 200, 'P64A-007A valid final payment allowed');
  eq((await patchMasked('libraryFines/fine64', { status: 'PARTIAL', amountPaid: 100, remainingBalance: 0 }, TOKENS.lib)).status, 403, 'P64A-007A mutating already PAID fine denied');

  // =========================================================================
  // P64A-007 B: Assignment Versions (atomic batch + graded lock + versionNumber match)
  // =========================================================================
  await seed('learningResources', 'asgn64', { resourceType: 'ASSIGNMENT', status: 'ACTIVE', subjectId: 'SUB_64', dueDate: '2099-12-31' });
  const atomicSub = await commitWithRequestTime([
    {
      update: {
        name: docName('assignmentSubmissions/asgn64_stu64_1'),
        ...toFields({
          submissionId: 'asgn64_stu64_1', assignmentId: 'asgn64', assignmentTitle: 'A64', subjectId: 'SUB_64',
          courseId: 'SUB_64', facultyId: 'facA', academicYear: '2026-27', studentUid: 'stu64_1',
          studentEmail: 'stu64_1@poornima.org', studentName: 'Stu 1', textContent: 'v1', attachmentMeta: null,
          currentVersion: 1, status: 'SUBMITTED', isLate: false
        })
      },
      updateTransforms: [
        { fieldPath: 'submittedAt', setToServerValue: 'REQUEST_TIME' },
        { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
        { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }
      ]
    },
    {
      update: {
        name: docName('assignmentSubmissions/asgn64_stu64_1/versions/v1'),
        ...toFields({ versionNumber: 1, studentUid: 'stu64_1', studentEmail: 'stu64_1@poornima.org', textContent: 'v1' })
      },
      updateTransforms: [{ fieldPath: 'submittedAt', setToServerValue: 'REQUEST_TIME' }]
    }
  ], TOKENS.stu1);
  ok(atomicSub.ok, `P64A-007B atomic batch submit+v1 allowed: ${atomicSub.status} ${atomicSub.text}`);

  // Forged mismatched versionNumber denied
  eq((await commitWithRequestTime([{
    update: { name: docName('assignmentSubmissions/asgn64_stu64_1/versions/v99'), ...toFields({ versionNumber: 99, studentUid: 'stu64_1', studentEmail: 'stu64_1@poornima.org', textContent: 'spoof' }) },
    updateTransforms: [{ fieldPath: 'submittedAt', setToServerValue: 'REQUEST_TIME' }]
  }], TOKENS.stu1)).status, 403, 'P64A-007B forged versionNumber denied');

  // Lock submission as GRADED -> version creation denied
  eq((await commitWithRequestTime([{
    update: { name: docName('assignmentSubmissions/asgn64_stu64_1'), ...toFields({ assignmentId: 'asgn64', subjectId: 'SUB_64', studentUid: 'stu64_1', studentEmail: 'stu64_1@poornima.org', currentVersion: 1, status: 'GRADED' }) },
    updateMask: { fieldPaths: ['status', 'updatedAt'] },
    updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }]
  }], TOKENS.facAssigned)).status, 200, 'P64A-007B faculty grades submission');

  eq((await commitWithRequestTime([{
    update: { name: docName('assignmentSubmissions/asgn64_stu64_1/versions/v1b'), ...toFields({ versionNumber: 1, studentUid: 'stu64_1', studentEmail: 'stu64_1@poornima.org', textContent: 'bypass' }) },
    updateTransforms: [{ fieldPath: 'submittedAt', setToServerValue: 'REQUEST_TIME' }]
  }], TOKENS.stu1)).status, 403, 'P64A-007B version creation on GRADED submission denied');

  // =========================================================================
  // P64A-007 C: Leave workflow finalApproverRole aligned with leaveWorkflowConfig/default
  // =========================================================================
  const makeLeaveCreate = (id, finalApproverRole) => commitWithRequestTime([{
    update: {
      name: docName(`leaveApplications/${id}`),
      ...toFields({
        applicantUid: 'facA', applicantEmail: 'faca@poornima.org', department: 'CSE',
        leaveType: 'CL', fromDate: '2027-01-05', toDate: '2027-01-05', dayMode: 'FULL_DAY',
        status: 'PENDING_HOD_APPROVAL', balanceDeducted: false, finalApproverRole
      })
    },
    updateTransforms: [
      { fieldPath: 'submittedAt', setToServerValue: 'REQUEST_TIME' },
      { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }
    ]
  }], TOKENS.facAssigned);
  eq((await makeLeaveCreate('lv_ok_adm', 'ADMIN')).status, 200, 'P64A-007C ADMIN matches config');
  eq((await makeLeaveCreate('lv_bad_fin', 'FINANCE_OFFICER')).status, 403, 'P64A-007C client cannot forge FINANCE_OFFICER when config is ADMIN');
  await seed('leaveWorkflowConfig', 'default', { finalApproverRole: 'FINANCE_OFFICER', weeklyHolidayDays: [0] });
  eq((await makeLeaveCreate('lv_ok_fin', 'FINANCE_OFFICER')).status, 200, 'P64A-007C FINANCE_OFFICER allowed when trusted config specifies it');
  eq((await makeLeaveCreate('lv_bad_adm', 'ADMIN')).status, 403, 'P64A-007C ADMIN rejected when trusted config specifies FINANCE_OFFICER');
  await seed('leaveWorkflowConfig', 'default', { finalApproverRole: 'ADMIN', weeklyHolidayDays: [0] });

  // =========================================================================
  // P64A-006: Live Emulator queryEligibleStudents with composite ordering
  // =========================================================================
  await seed('authorizedUsers', 'z_stu@poornima.org', { email: 'z_stu@poornima.org', department: 'AI', semester: 3, status: 'ACTIVE', role: 'STUDENT' });
  await seed('authorizedUsers', 'a_stu@poornima.org', { email: 'a_stu@poornima.org', department: 'AI', semester: 3, status: 'ACTIVE', role: 'STUDENT' });
  const restStore = createFirestoreRestStore({ projectId: PROJECT_ID, accessToken: TOKENS.owner, apiBaseUrl: `http://${HOST}/v1` });
  const p1 = await restStore.queryEligibleStudents({ department: 'AI', semester: 3, pageSize: 1 });
  eq(p1.length, 1, 'P64A-006 page 1 returns 1');
  eq(p1[0].email, 'a_stu@poornima.org', 'P64A-006 ordered ASC by email');
  const p2 = await restStore.queryEligibleStudents({ department: 'AI', semester: 3, pageSize: 1, startAfterEmail: p1[0].email });
  eq(p2.length, 1, 'P64A-006 page 2 returns 1');
  eq(p2[0].email, 'z_stu@poornima.org', 'P64A-006 cursor resumes cleanly');

  // =========================================================================
  // P64A-011: Real Firestore REST Adapter Reservation Expiry Reconciliation
  // =========================================================================
  const nowMs = Date.UTC(2026, 11, 31, 14, 0, 0);
  await seed('libraryBooks', 'bk_exp_64', { title: 'Hold Test', status: 'ACTIVE', totalCopies: 2, availableCopies: 1, issuedCopies: 0, reservedCopies: 1 });
  await seed('libraryReservations', 'res_01_bad', { bookId: 'bk_exp_64', status: 'READY', readyExpiresAt: 'INVALID' });
  await seed('libraryReservations', 'res_02_exp', { bookId: 'bk_exp_64', status: 'READY', readyExpiresAt: new Date(nowMs - 5000).toISOString() });
  await seed('libraryReservations', 'res_03_fut', { bookId: 'bk_exp_64', status: 'READY', readyExpiresAt: new Date(nowMs + 3600_000).toISOString() });
  const rRun1 = await reconcileExpiredReservations({ store: restStore, nowMs, pageSize: 2, maxPages: 5 });
  eq(rRun1.expired, 1, 'P64A-011 real REST expired 1 hold');
  eq(rRun1.skippedMalformed, 1, 'P64A-011 real REST isolated malformed hold');
  eq(rRun1.skippedUnexpired, 1, 'P64A-011 real REST preserved unexpired hold');
  eq((await readOwner('libraryReservations/res_02_exp')).status, 'EXPIRED', 'P64A-011 res_02_exp marked EXPIRED');
  eq((await readOwner('libraryBooks/bk_exp_64')).reservedCopies, 0, 'P64A-011 reservedCopies atomically decremented to 0');
  const rRun2 = await reconcileExpiredReservations({ store: restStore, nowMs, pageSize: 2, maxPages: 5 });
  eq(rRun2.expired, 0, 'P64A-011 second run strictly idempotent');
  eq((await readOwner('libraryBooks/bk_exp_64')).reservedCopies, 0, 'P64A-011 reservedCopies stays 0');

  console.log(JSON.stringify({ status: 'PASS', checks }));
}

main().catch(err => { console.error(err); process.exit(1); });
