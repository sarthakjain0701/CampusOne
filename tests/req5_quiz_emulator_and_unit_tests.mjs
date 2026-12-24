import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {
  REMINDER_WINDOWS,
  selectDueReminderWindow,
  calculateQuizScore,
  verifyFirebaseIdToken,
  createFcmHttpV1Sender,
  processPendingSubmissions,
  processQuizDeadlineReminders,
  processQueuedQuizPushes,
  processLibraryReturnReminders,
  handleQuizSubmission
} from '../cloudflare-worker/campusone-scheduler/worker.js';

const ROOT = process.cwd();
const HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-campusone';
const BASE_URL = `http://${HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

function makeJwt(uid, email) {
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({
    sub: uid,
    user_id: uid,
    email,
    email_verified: true,
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID
  })).toString('base64url');
  return `${header}.${payload}.`;
}

const TOKENS = {
  admin: makeJwt('uid-admin-1', 'admin1@poornima.org'),
  facultyAssigned: makeJwt('uid-fac-q1', 'fac_quiz1@poornima.org'),
  facultyUnassigned: makeJwt('uid-fac-q2', 'fac_quiz2@poornima.org'),
  studentEligible: makeJwt('uid-stu-q1', 'stu_quiz1@poornima.org'),
  studentOtherDept: makeJwt('uid-stu-q2', 'stu_quiz2@poornima.org'),
  studentOtherSec: makeJwt('uid-stu-q3', 'stu_quiz3@poornima.org')
};

function toFsValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') {
    return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  }
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsValue) } };
  if (typeof v === 'object') {
    const fields = {};
    for (const [k, val] of Object.entries(v)) {
      if (val !== undefined) fields[k] = toFsValue(val);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

function toFsDoc(obj) {
  const fields = {};
  for (const [k, val] of Object.entries(obj)) {
    if (val !== undefined) fields[k] = toFsValue(val);
  }
  return { fields };
}

async function fsReq(method, docPath, token, body = null) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}/${docPath}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (_) { data = text; }
  return { status: res.status, data };
}

async function seedDoc(docPath, obj) {
  const res = await fsReq('PATCH', docPath, 'owner', toFsDoc(obj));
  if (res.status >= 300) {
    throw new Error(`Seed failed for ${docPath}: HTTP ${res.status} ${JSON.stringify(res.data)}`);
  }
}

async function commitWithServerTime(docPath, token, obj, tsField = 'submittedAt') {
  const commitUrl = `http://${HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents:commit`;
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const fullName = `projects/${PROJECT_ID}/databases/(default)/documents/${docPath}`;
  const res = await fetch(commitUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      writes: [
        {
          update: { name: fullName, ...toFsDoc(obj) },
          currentDocument: { exists: false },
          updateTransforms: [{ fieldPath: tsField, setToServerValue: 'REQUEST_TIME' }]
        }
      ]
    })
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (_) { data = text; }
  return { status: res.status, data };
}

function loadScript(relPath, extraGlobals = {}) {
  const sandbox = {
    console,
    Date,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Set,
    Map,
    JSON,
    Intl,
    Promise,
    Error,
    crypto: globalThis.crypto,
    window: undefined,
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    document: { addEventListener: () => {}, getElementById: () => null, title: '' },
    PAMS_CONFIG: { ROLES: { ADMIN: 'ADMIN', FACULTY: 'FACULTY', STUDENT: 'STUDENT' }, ACADEMIC_YEAR: '2026-27' },
    ...extraGlobals
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(ROOT, process.env.CAMPUS_VITE && relPath.startsWith('js/services/') ? 'dist' : '', relPath), 'utf8');
  vm.runInContext(code, ctx, { filename: relPath });
  return { sandbox, load: (p) => vm.runInContext(fs.readFileSync(path.join(ROOT, process.env.CAMPUS_VITE && p.startsWith('js/services/') ? 'dist' : '', p), 'utf8'), ctx, { filename: p }) };
}

const results = [];
async function runScenario(name, fn) {
  await fn();
  results.push({ name, status: 'PASS' });
  console.log(`PASS: ${name}`);
}

// ============================================================
// Seed synthetic Requirement 5 test fixtures (Firestore Emulator)
// ============================================================
await seedDoc('admins/admin1@poornima.org', { uid: 'uid-admin-1', email: 'admin1@poornima.org', role: 'ADMIN', status: 'ACTIVE' });
await seedDoc('faculties/fac_quiz1@poornima.org', { uid: 'uid-fac-q1', email: 'fac_quiz1@poornima.org', role: 'FACULTY', status: 'ACTIVE', assignedSubjects: ['SUB_DSA'] });
await seedDoc('faculties/fac_quiz2@poornima.org', { uid: 'uid-fac-q2', email: 'fac_quiz2@poornima.org', role: 'FACULTY', status: 'ACTIVE', assignedSubjects: ['SUB_DBMS'] });
await seedDoc('facultySubjectAssignments/uid-fac-q1_SUB_DSA', { facultyUid: 'uid-fac-q1', subjectId: 'SUB_DSA' });

await seedDoc('authorizedUsers/stu_quiz1@poornima.org', {
  uid: 'uid-stu-q1', email: 'stu_quiz1@poornima.org', name: 'Student Eligible',
  role: 'STUDENT', status: 'ACTIVE', programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
  enrolledSubjects: ['SUB_DSA']
});
await seedDoc('authorizedUsers/stu_quiz2@poornima.org', {
  uid: 'uid-stu-q2', email: 'stu_quiz2@poornima.org', name: 'Student Other Dept',
  role: 'STUDENT', status: 'ACTIVE', programme: 'B.Tech', department: 'ECE', semester: 2, section: 'A',
  enrolledSubjects: ['SUB_DSA']
});
await seedDoc('authorizedUsers/stu_quiz3@poornima.org', {
  uid: 'uid-stu-q3', email: 'stu_quiz3@poornima.org', name: 'Student Other Section',
  role: 'STUDENT', status: 'ACTIVE', programme: 'B.Tech', department: 'CSE', semester: 2, section: 'B',
  enrolledSubjects: ['SUB_DSA']
});

const FUTURE_DEADLINE_MS = Date.now() + 24 * 60 * 60 * 1000;
const PAST_DEADLINE_MS = Date.now() - 60 * 1000;
const BASE_QUESTIONS = [
  { id: 'q1', prompt: 'What is O(log n)?', type: 'MCQ', options: ['Linear', 'Logarithmic', 'Constant', 'Quadratic'], marks: 2 },
  { id: 'q2', prompt: 'FIFO structure is?', type: 'MCQ', options: ['Stack', 'Queue', 'Tree', 'Graph'], marks: 3 }
];

// ============================================================
// LIVE FIRESTORE EMULATOR TESTS (Scenarios 22–24)
// ============================================================

await runScenario('22. [EMULATOR] Quiz access isolation, faculty subject restriction & answer key protection', async () => {
  // Unassigned faculty CANNOT create quiz for SUB_DSA
  const unauthFac = await fsReq('PATCH', 'quizzes/QZ_UNAUTH', TOKENS.facultyUnassigned, toFsDoc({
    quizId: 'QZ_UNAUTH', title: 'Bad Quiz', subjectId: 'SUB_DSA',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
    createdByUid: 'uid-fac-q2', createdByEmail: 'fac_quiz2@poornima.org',
    status: 'DRAFT', version: 1, deadlineEpochMs: FUTURE_DEADLINE_MS,
    questions: BASE_QUESTIONS, totalMarks: 5, hasSubmissions: false, submissionCount: 0
  }));
  assert.equal(unauthFac.status, 403, `Unassigned faculty create must be 403, got ${unauthFac.status}`);

  // Assigned faculty CANNOT embed answer keys inside student-readable quiz document
  const leakyCreate = await fsReq('PATCH', 'quizzes/QZ_LEAK', TOKENS.facultyAssigned, toFsDoc({
    quizId: 'QZ_LEAK', title: 'Leaky Quiz', subjectId: 'SUB_DSA',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
    createdByUid: 'uid-fac-q1', createdByEmail: 'fac_quiz1@poornima.org',
    status: 'PUBLISHED', version: 1, deadlineEpochMs: FUTURE_DEADLINE_MS,
    questions: BASE_QUESTIONS, totalMarks: 5, answerKey: { q1: 1 }, hasSubmissions: false, submissionCount: 0
  }));
  assert.equal(leakyCreate.status, 403, `Quiz doc with embedded answerKey must be 403, got ${leakyCreate.status}`);

  // Assigned faculty CAN create clean published quiz + separate quizAnswerKeys
  const goodCreate = await fsReq('PATCH', 'quizzes/QZ_LIVE', TOKENS.facultyAssigned, toFsDoc({
    quizId: 'QZ_LIVE', title: 'DSA Quiz 1', subjectId: 'SUB_DSA',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
    createdByUid: 'uid-fac-q1', createdByEmail: 'fac_quiz1@poornima.org',
    status: 'PUBLISHED', version: 1, deadlineEpochMs: FUTURE_DEADLINE_MS,
    questions: BASE_QUESTIONS, totalMarks: 5, hasSubmissions: false, submissionCount: 0
  }));
  assert.equal(goodCreate.status, 200, `Assigned faculty create must be 200, got ${JSON.stringify(goodCreate.data)}`);

  const keyCreate = await fsReq('PATCH', 'quizAnswerKeys/QZ_LIVE', TOKENS.facultyAssigned, toFsDoc({
    quizId: 'QZ_LIVE', subjectId: 'SUB_DSA', department: 'CSE',
    facultyUid: 'uid-fac-q1', facultyEmail: 'fac_quiz1@poornima.org',
    answers: { q1: { correctOptionIndex: 1, marks: 2 }, q2: { correctOptionIndex: 1, marks: 3 } },
    markingScheme: { totalMarks: 5, negativeMarking: 0, passingMarks: 2 }
  }));
  assert.equal(keyCreate.status, 200, `Owner faculty answer key write must be 200, got ${keyCreate.status}`);

  // Eligible student CAN read QZ_LIVE, CANNOT read quizAnswerKeys
  assert.equal((await fsReq('GET', 'quizzes/QZ_LIVE', TOKENS.studentEligible)).status, 200);
  assert.equal((await fsReq('GET', 'quizAnswerKeys/QZ_LIVE', TOKENS.studentEligible)).status, 403, 'Student reading answer key MUST be 403');
  assert.equal((await fsReq('GET', 'quizAnswerKeys/QZ_LIVE', TOKENS.facultyUnassigned)).status, 403, 'Unassigned faculty reading answer key MUST be 403');

  // Other department / other section students DENIED
  assert.equal((await fsReq('GET', 'quizzes/QZ_LIVE', TOKENS.studentOtherDept)).status, 403, 'Other department student MUST be 403');
  assert.equal((await fsReq('GET', 'quizzes/QZ_LIVE', TOKENS.studentOtherSec)).status, 403, 'Other section student MUST be 403');

  // Student CANNOT modify quiz deadline
  const tamperDeadline = await fsReq('PATCH', 'quizzes/QZ_LIVE?updateMask.fieldPaths=deadlineEpochMs', TOKENS.studentEligible, toFsDoc({
    deadlineEpochMs: FUTURE_DEADLINE_MS + 999999999
  }));
  assert.equal(tamperDeadline.status, 403, 'Student modifying deadline MUST be 403');
});

await runScenario('23. [EMULATOR] Deterministic submission ID, anti-tampering, duplicate block, immutability & server-time expiry', async () => {
  const baseSub = {
    quizId: 'QZ_LIVE',
    studentUid: 'uid-stu-q1',
    studentEmail: 'stu_quiz1@poornima.org',
    quizVersion: 1,
    answers: { q1: 1, q2: 1 },
    status: 'SUBMITTED_PENDING_GRADE'
  };

  // Non-deterministic ID denied
  const badId = await commitWithServerTime('quizSubmissions/QZ_LIVE_wrong_id', TOKENS.studentEligible, baseSub);
  assert.equal(badId.status, 403, `Non-deterministic submission ID must be 403, got ${badId.status}`);

  // Score tampering denied
  const scoreTamper = await commitWithServerTime('quizSubmissions/QZ_LIVE_uid-stu-q1', TOKENS.studentEligible, {
    ...baseSub, score: 5, totalMarks: 5, passed: true
  });
  assert.equal(scoreTamper.status, 403, `Client-supplied score must be 403, got ${scoreTamper.status}`);

  // Device-clock spoofed timestamp denied (PATCH without REQUEST_TIME transform)
  const spoofedTs = await fsReq('PATCH', 'quizSubmissions/QZ_LIVE_uid-stu-q1', TOKENS.studentEligible, toFsDoc({
    ...baseSub, submittedAt: '2020-01-01T00:00:00.000Z'
  }));
  assert.equal(spoofedTs.status, 403, `Spoofed submittedAt timestamp must be 403, got ${spoofedTs.status}`);

  // Valid submission before deadline with REQUEST_TIME succeeds
  const validSub = await commitWithServerTime('quizSubmissions/QZ_LIVE_uid-stu-q1', TOKENS.studentEligible, baseSub);
  assert.equal(validSub.status, 200, `Valid submission must be 200, got ${JSON.stringify(validSub.data)}`);

  // Duplicate submission denied
  const dupSub = await commitWithServerTime('quizSubmissions/QZ_LIVE_uid-stu-q1', TOKENS.studentEligible, baseSub);
  assert.ok([400, 403, 409].includes(dupSub.status), `Duplicate submission must be blocked, got ${dupSub.status}`);

  // Student CANNOT update or delete completed submission; other student CANNOT read it
  assert.equal((await fsReq('PATCH', 'quizSubmissions/QZ_LIVE_uid-stu-q1?updateMask.fieldPaths=status', TOKENS.studentEligible, toFsDoc({ status: 'GRADED' }))).status, 403);
  assert.equal((await fsReq('DELETE', 'quizSubmissions/QZ_LIVE_uid-stu-q1', TOKENS.studentEligible)).status, 403);
  assert.equal((await fsReq('GET', 'quizSubmissions/QZ_LIVE_uid-stu-q1', TOKENS.studentOtherDept)).status, 403);

  // Expired quiz submission denied by Firestore server time
  await seedDoc('quizzes/QZ_EXPIRED', {
    quizId: 'QZ_EXPIRED', title: 'Expired Quiz', subjectId: 'SUB_DSA',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
    createdByUid: 'uid-fac-q1', createdByEmail: 'fac_quiz1@poornima.org',
    status: 'PUBLISHED', version: 1, deadlineEpochMs: PAST_DEADLINE_MS,
    questions: BASE_QUESTIONS, totalMarks: 5, hasSubmissions: false, submissionCount: 0
  });
  const lateSub = await commitWithServerTime('quizSubmissions/QZ_EXPIRED_uid-stu-q1', TOKENS.studentEligible, {
    ...baseSub, quizId: 'QZ_EXPIRED'
  });
  assert.equal(lateSub.status, 403, `Expired quiz submission must be 403, got ${lateSub.status}`);

  // Faculty CANNOT delete published quiz or modify questions after submissions exist
  await seedDoc('quizzes/QZ_LOCKED', {
    quizId: 'QZ_LOCKED', title: 'Locked Quiz', subjectId: 'SUB_DSA',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
    createdByUid: 'uid-fac-q1', createdByEmail: 'fac_quiz1@poornima.org',
    status: 'PUBLISHED', version: 1, deadlineEpochMs: FUTURE_DEADLINE_MS,
    questions: BASE_QUESTIONS, totalMarks: 5, hasSubmissions: true, submissionCount: 1
  });
  assert.equal((await fsReq('DELETE', 'quizzes/QZ_LOCKED', TOKENS.facultyAssigned)).status, 403, 'Cannot delete quiz with submissions');
  const editQs = await fsReq('PATCH', 'quizzes/QZ_LOCKED?updateMask.fieldPaths=questions', TOKENS.facultyAssigned, toFsDoc({
    questions: [BASE_QUESTIONS[0]]
  }));
  assert.equal(editQs.status, 403, 'Cannot edit questions after submissions exist');
});

await runScenario('24. [EMULATOR] Quiz notification recipient permissions', async () => {
  // Faculty CAN create deterministic quiz-pub notification for own published quiz
  const goodNotif = await fsReq('PATCH', 'notifications/quiz-pub-QZ_LIVE-uid-stu-q1', TOKENS.facultyAssigned, toFsDoc({
    category: 'QUIZ_PUBLISHED',
    quizId: 'QZ_LIVE',
    recipientUid: 'uid-stu-q1',
    recipientEmail: 'stu_quiz1@poornima.org',
    recipientId: 'uid-stu-q1',
    title: 'New Quiz Published'
  }));
  assert.equal(goodNotif.status, 200, `Authorized faculty quiz notification must be 200, got ${JSON.stringify(goodNotif.data)}`);

  // Faculty CANNOT broadcast QUIZ_PUBLISHED to ALL
  const badBroadcast = await fsReq('PATCH', 'notifications/quiz-pub-QZ_LIVE-ALL', TOKENS.facultyAssigned, toFsDoc({
    category: 'QUIZ_PUBLISHED',
    quizId: 'QZ_LIVE',
    recipientUid: 'ALL',
    recipientEmail: 'all@poornima.org',
    recipientId: 'ALL',
    title: 'Spam Broadcast'
  }));
  assert.equal(badBroadcast.status, 403, `Faculty broadcast quiz notification must be 403, got ${badBroadcast.status}`);

  // Student CANNOT forge quiz notifications
  const stuForge = await fsReq('PATCH', 'notifications/quiz-rem-QZ_LIVE-uid-stu-q1-30m', TOKENS.studentEligible, toFsDoc({
    category: 'QUIZ_DEADLINE_REMINDER',
    quizId: 'QZ_LIVE',
    recipientUid: 'uid-stu-q1',
    recipientEmail: 'stu_quiz1@poornima.org',
    recipientId: 'uid-stu-q1'
  }));
  assert.equal(stuForge.status, 403, `Student forging quiz notification must be 403, got ${stuForge.status}`);
});

// ============================================================
// UNIT & MOCKED WORKER INFRASTRUCTURE TESTS (Scenarios 25–28)
// ============================================================

await runScenario('25. [UNIT] QuizService IST deadlines, answer stripping, UI expiry & QUIZ IS OVER rendering', async () => {
  const { sandbox, load } = loadScript('js/services/quizService.js', {
    authService: { getCurrentUser: () => ({ uid: 'uid-stu-q1', email: 'stu_quiz1@poornima.org', role: 'STUDENT' }) }
  });
  load('js/views/quizView.js');

  const epoch = sandbox.QuizService.parseIstDeadlineToEpochMs('2026-12-20T23:59');
  assert.equal(epoch, Date.parse('2026-12-20T23:59:00+05:30'), 'Must parse input strictly as IST (+05:30)');
  assert.ok(sandbox.QuizService.formatDeadlineIst(epoch).includes('IST'));

  const dirty = {
    quizId: 'Q1', title: 'Test', status: 'PUBLISHED', deadlineEpochMs: Date.now() + 3600000,
    answerKey: { q1: 1 },
    questions: [{ id: 'q1', prompt: 'Q?', options: ['A', 'B'], marks: 2, correctOptionIndex: 1, explanation: 'Secret' }]
  };
  const clean = sandbox.QuizService.sanitizeQuizForStudent(dirty);
  assert.equal('answerKey' in clean, false);
  assert.equal('correctOptionIndex' in clean.questions[0], false);
  assert.equal('explanation' in clean.questions[0], false);

  // Before deadline shows Attempt Quiz; after deadline removes it and shows QUIZ IS OVER
  sandbox.QuizView.state.mode = 'list';
  sandbox.QuizView.state.submissionsMap = {};
  sandbox.QuizView.state.quizzes = [{ ...clean, totalMarks: 2, deadlineEpochMs: Date.now() + 3600000, deadlineIstDisplay: 'Tomorrow IST' }];
  const liveHtml = sandbox.QuizView.renderStudentView({ role: 'STUDENT' });
  assert.ok(liveHtml.includes('Attempt Quiz'));
  assert.equal(liveHtml.includes('QUIZ IS OVER'), false);

  sandbox.QuizView.state.quizzes = [{ ...clean, totalMarks: 2, deadlineEpochMs: Date.now() - 5000, deadlineIstDisplay: 'Past IST' }];
  const overHtml = sandbox.QuizView.renderStudentView({ role: 'STUDENT' });
  assert.equal(overHtml.includes('Attempt Quiz'), false);
  assert.ok(overHtml.includes('QUIZ IS OVER'));
});

await runScenario('26. [MOCKED WORKER] Trusted server-side grading, duplicate block, expiry & reminder cancellation', async () => {
  const submissions = new Map();
  const cancelled = [];
  let markedHasSub = false;
  const nowMs = Date.parse('2026-12-20T10:00:00+05:30');
  const quiz = {
    quizId: 'QZ_W1', title: 'Worker Quiz', subjectId: 'SUB_DSA',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
    status: 'PUBLISHED', version: 1, deadlineEpochMs: nowMs + 60000,
    questions: BASE_QUESTIONS
  };
  const keyDoc = {
    answers: { q1: { correctOptionIndex: 1, marks: 2 }, q2: { correctOptionIndex: 0, marks: 3 } },
    markingScheme: { totalMarks: 5, negativeMarking: 0, passingMarks: 2 }
  };
  const store = {
    getStudentByEmail: async () => ({ uid: 'u1', email: 'u1@poornima.org', role: 'STUDENT', status: 'ACTIVE', programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A', enrolledSubjects: ['SUB_DSA'] }),
    getQuiz: async () => quiz,
    getQuizAnswerKey: async () => keyDoc,
    hasSubmission: async (id) => submissions.has(id),
    createSubmissionIfAbsent: async (id, doc) => { if (submissions.has(id)) return false; submissions.set(id, doc); return true; },
    cancelRemindersForStudentQuiz: async (qId, uid) => { cancelled.push(`${qId}_${uid}`); },
    markQuizHasSubmission: async () => { markedHasSub = true; }
  };

  // Correct 1 of 2 questions -> 2/5 (40%, passed)
  const ok = await handleQuizSubmission({
    store, authUser: { uid: 'u1', email: 'u1@poornima.org' },
    quizId: 'QZ_W1', answers: { q1: 1, q2: 2 }, nowMs
  });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.score, 2);
  assert.equal(ok.body.totalMarks, 5);
  assert.equal(ok.body.passed, true);
  assert.equal(ok.body.remindersCancelled, true);
  assert.deepEqual(cancelled, ['QZ_W1_u1']);
  assert.equal(markedHasSub, true);

  // Duplicate rejected with 409
  const dup = await handleQuizSubmission({
    store, authUser: { uid: 'u1', email: 'u1@poornima.org' },
    quizId: 'QZ_W1', answers: { q1: 1, q2: 0 }, nowMs
  });
  assert.equal(dup.status, 409);

  // Expired rejected with 403 QUIZ IS OVER
  const late = await handleQuizSubmission({
    store, authUser: { uid: 'u2', email: 'u2@poornima.org' },
    quizId: 'QZ_W1', answers: { q1: 1, q2: 0 }, nowMs: quiz.deadlineEpochMs
  });
  assert.equal(late.status, 403);
  assert.equal(late.body.error, 'QUIZ IS OVER');
});

await runScenario('27. [MOCKED WORKER] All 7 reminder windows, dedupe, missed-window suppression, pre-publish skip & push tracking', async () => {
  const deadlineMs = Date.parse('2026-12-25T18:00:00+05:30');
  const publishedLongAgo = deadlineMs - 72 * 60 * 60 * 1000;
  const quiz = {
    quizId: 'QZ_R7', title: 'Sem Quiz', subjectId: 'SUB_DSA', subjectName: 'DSA',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
    status: 'PUBLISHED', deadlineEpochMs: deadlineMs, publishedAtEpochMs: publishedLongAgo,
    deadlineIstDisplay: '25 Dec 2026, 06:00 PM IST', deadlineVersion: 1
  };

  // Verify every single one of the 7 windows selects the exact expected message
  for (const w of REMINDER_WINDOWS) {
    const picked = selectDueReminderWindow(quiz, deadlineMs - w.ms + 60000);
    assert.equal(picked?.key, w.key, `Expected window ${w.key}`);
    assert.equal(picked?.message, w.message);
  }

  // Pre-publish suppression: quiz published 10h before deadline must NOT send 48h/36h/24h/12h windows
  const latePublishedQuiz = { ...quiz, publishedAtEpochMs: deadlineMs - 10 * 60 * 60 * 1000 };
  assert.equal(selectDueReminderWindow(latePublishedQuiz, deadlineMs - 9 * 60 * 60 * 1000), null);
  assert.equal(selectDueReminderWindow(latePublishedQuiz, deadlineMs - 5 * 60 * 60 * 1000)?.key, '6h');

  // Missed-window flooding protection: jumping straight to 1h50m remaining picks ONLY '2h'
  assert.equal(selectDueReminderWindow(quiz, deadlineMs - 110 * 60 * 1000)?.key, '2h');

  // Expired, cancelled, draft quizzes emit null
  assert.equal(selectDueReminderWindow(quiz, deadlineMs), null);
  assert.equal(selectDueReminderWindow({ ...quiz, status: 'CANCELLED' }, deadlineMs - 1000), null);
  assert.equal(selectDueReminderWindow({ ...quiz, status: 'DRAFT' }, deadlineMs - 1000), null);

  // Full worker cron run: duplicate execution does NOT overwrite read status; submitted student skipped; push failure separated
  const notifs = new Map();
  const submitted = new Set(['QZ_R7_u_done']);
  const store = {
    queryUpcomingPublishedQuizzes: async () => [quiz],
    queryEligibleStudents: async () => [
      { uid: 'u_todo', email: 'todo@poornima.org', role: 'STUDENT', status: 'ACTIVE', programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A', enrolledSubjects: ['SUB_DSA'] },
      { uid: 'u_done', email: 'done@poornima.org', role: 'STUDENT', status: 'ACTIVE', programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A', enrolledSubjects: ['SUB_DSA'] }
    ],
    hasSubmission: async (id) => submitted.has(id),
    createNotificationIfAbsent: async (id, doc) => { if (notifs.has(id)) return false; notifs.set(id, doc); return true; },
    getActivePushTokens: async () => ['tok_1'],
    updateNotificationPushStatus: async (id, patch) => { Object.assign(notifs.get(id), patch); }
  };

  let failPush = true;
  const fcmSender = {
    sendGenericQuizReminder: async (payload) => {
      assert.equal(payload.notification.title, 'CampusOne Quiz Reminder');
      assert.ok(!payload.notification.body.includes('DSA') && !payload.notification.body.includes('Sem Quiz'), 'Push payload must remain generic non-PII');
      return failPush ? { ok: false, attempts: 1, error: 'Temporary 503' } : { ok: true, attempts: 1 };
    }
  };

  const run1 = await processQuizDeadlineReminders({ store, fcmSender, nowMs: deadlineMs - 29 * 60 * 1000 });
  assert.equal(run1.notificationsCreated, 1);
  assert.equal(run1.skippedSubmitted, 1);
  assert.equal(run1.pushFailed, 1);

  const notifDoc = notifs.get('quiz-rem-QZ_R7-u_todo-30m');
  assert.ok(notifDoc, 'Deterministic notification ID must exist');
  assert.equal(notifDoc.pushStatus, 'FAILED');
  notifDoc.isRead = true; // Simulate student reading it

  // Re-run cron -> skippedDuplicate === 1 and isRead MUST stay true
  failPush = false;
  const run2 = await processQuizDeadlineReminders({ store, fcmSender, nowMs: deadlineMs - 28 * 60 * 1000 });
  assert.equal(run2.notificationsCreated, 0);
  assert.equal(run2.skippedDuplicate, 1);
  assert.equal(notifs.get('quiz-rem-QZ_R7-u_todo-30m').isRead, true, 'Duplicate cron must NEVER overwrite read status');
});

await runScenario('28. [UNIT] Deadline change updates authoritative epoch, IST display & increments deadlineVersion', async () => {
  const { sandbox } = loadScript('js/services/quizService.js', {
    authService: { getCurrentUser: () => ({ uid: 'uid-fac-q1', email: 'fac_quiz1@poornima.org', role: 'FACULTY' }) }
  });
  let savedPatch = null;
  const existing = {
    quizId: 'QZ_DL', createdByUid: 'uid-fac-q1', createdByEmail: 'fac_quiz1@poornima.org',
    status: 'PUBLISHED', deadlineEpochMs: Date.parse('2026-12-20T18:00:00+05:30'),
    deadlineVersion: 1, hasSubmissions: true, submissionCount: 2
  };
  sandbox.FirebaseService = {
    db: {
      collection: () => ({
        doc: () => ({
          get: async () => ({ exists: true, data: () => existing }),
        })
      }),
      batch: () => ({
        update: (_ref, patch) => { savedPatch = patch; },
        commit: async () => {}
      })
    }
  };
  const updated = await sandbox.QuizService.updateDeadline('QZ_DL', '2026-12-22T20:00');
  assert.equal(updated.deadlineVersion, 2);
  assert.equal(savedPatch.deadlineEpochMs, Date.parse('2026-12-22T20:00:00+05:30'));
  assert.ok(savedPatch.deadlineIstDisplay.includes('IST'));
});

await runScenario('29. [EMULATOR] Hardened negative security tests (nested key, counter reset, audience spoof, enrollment, cancel race)', async () => {
  // Nested answer inside questions[0] DENIED
  const nestedKey = await fsReq('PATCH', 'quizzes/QZ_NESTED', TOKENS.facultyAssigned, toFsDoc({
    quizId: 'QZ_NESTED', title: 'Nested Leak', subjectId: 'SUB_DSA',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
    createdByUid: 'uid-fac-q1', createdByEmail: 'fac_quiz1@poornima.org',
    status: 'PUBLISHED', version: 1, deadlineEpochMs: FUTURE_DEADLINE_MS,
    questions: [{ ...BASE_QUESTIONS[0], correctOptionIndex: 1 }],
    totalMarks: 2, hasSubmissions: false, submissionCount: 0
  }));
  assert.equal(nestedKey.status, 403, `Nested answer leak must be 403, got ${nestedKey.status}`);

  // Faculty resetting hasSubmissions/submissionCount on QZ_LOCKED DENIED
  const resetFlag = await fsReq('PATCH', 'quizzes/QZ_LOCKED?updateMask.fieldPaths=hasSubmissions', TOKENS.facultyAssigned, toFsDoc({ hasSubmissions: false }));
  assert.equal(resetFlag.status, 403, 'Faculty resetting hasSubmissions must be 403');
  const resetCnt = await fsReq('PATCH', 'quizzes/QZ_LOCKED?updateMask.fieldPaths=submissionCount', TOKENS.facultyAssigned, toFsDoc({ submissionCount: 0 }));
  assert.equal(resetCnt.status, 403, 'Faculty resetting submissionCount must be 403');

  // Faculty notifying student outside quiz audience (ECE student for CSE quiz) DENIED
  const outOfAudience = await fsReq('PATCH', 'notifications/quiz-pub-QZ_LIVE-uid-stu-q2', TOKENS.facultyAssigned, toFsDoc({
    category: 'QUIZ_PUBLISHED', quizId: 'QZ_LIVE',
    recipientUid: 'uid-stu-q2', recipientId: 'uid-stu-q2', recipientEmail: 'stu_quiz2@poornima.org',
    title: 'Unauthorized Audience'
  }));
  assert.equal(outOfAudience.status, 403, 'Out-of-audience quiz notification must be 403');

  // Faculty creating duplicate QUIZ_PUBLISHED with alternative doc ID DENIED
  const altId = await fsReq('PATCH', 'notifications/quiz-pub-alt-1', TOKENS.facultyAssigned, toFsDoc({
    category: 'QUIZ_PUBLISHED', quizId: 'QZ_LIVE',
    recipientUid: 'uid-stu-q1', recipientId: 'uid-stu-q1', recipientEmail: 'stu_quiz1@poornima.org',
    title: 'Duplicate Alt ID'
  }));
  assert.equal(altId.status, 403, 'Alternative notification doc ID must be 403');

  // Faculty spoofing recipientId != recipientUid DENIED
  const spoofRec = await fsReq('PATCH', 'notifications/quiz-pub-QZ_LIVE-uid-stu-q1', TOKENS.facultyAssigned, toFsDoc({
    category: 'QUIZ_PUBLISHED', quizId: 'QZ_LIVE',
    recipientUid: 'uid-stu-q1', recipientId: 'uid-stu-q2', recipientEmail: 'stu_quiz1@poornima.org'
  }));
  assert.equal(spoofRec.status, 403, 'Spoofed recipientId must be 403');

  // Subject enrollment check: student enrolled ONLY in SUB_DBMS denied SUB_DSA quiz
  await seedDoc('authorizedUsers/stu_unsub@poornima.org', {
    uid: 'uid-stu-unsub', email: 'stu_unsub@poornima.org', role: 'STUDENT', status: 'ACTIVE',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
    enrolledSubjects: ['SUB_DBMS']
  });
  const unsubToken = makeJwt('uid-stu-unsub', 'stu_unsub@poornima.org');
  assert.equal((await fsReq('GET', 'quizzes/QZ_LIVE', unsubToken)).status, 403, 'Unenrolled subject student must be 403');

  // Malformed extra field on submission DENIED
  const extraFieldSub = await commitWithServerTime('quizSubmissions/QZ_LIVE_uid-stu-unsub', unsubToken, {
    quizId: 'QZ_LIVE', studentUid: 'uid-stu-unsub', studentEmail: 'stu_unsub@poornima.org',
    quizVersion: 1, answers: { q1: 1 }, status: 'SUBMITTED_PENDING_GRADE', maliciousExtra: 'payload'
  });
  assert.equal(extraFieldSub.status, 403, 'Submission with disallowed extra field must be 403');

  // Cancelled quiz submission DENIED
  await seedDoc('quizzes/QZ_CANCELLED', {
    quizId: 'QZ_CANCELLED', title: 'Cancelled Quiz', subjectId: 'SUB_DSA',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
    createdByUid: 'uid-fac-q1', createdByEmail: 'fac_quiz1@poornima.org',
    status: 'CANCELLED', version: 1, deadlineEpochMs: FUTURE_DEADLINE_MS,
    questions: BASE_QUESTIONS, totalMarks: 5, hasSubmissions: false, submissionCount: 0
  });
  const cancelSub = await commitWithServerTime('quizSubmissions/QZ_CANCELLED_uid-stu-q1', TOKENS.studentEligible, {
    quizId: 'QZ_CANCELLED', studentUid: 'uid-stu-q1', studentEmail: 'stu_quiz1@poornima.org',
    quizVersion: 1, answers: { q1: 1 }, status: 'SUBMITTED_PENDING_GRADE'
  });
  assert.equal(cancelSub.status, 403, 'Submission on cancelled quiz must be 403');

  // Answer key version mismatch DENIED
  await seedDoc('quizzes/QZ_VER', {
    quizId: 'QZ_VER', title: 'Ver Quiz', subjectId: 'SUB_DSA',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
    createdByUid: 'uid-fac-q1', createdByEmail: 'fac_quiz1@poornima.org',
    status: 'DRAFT', version: 1, deadlineEpochMs: FUTURE_DEADLINE_MS,
    questions: BASE_QUESTIONS, totalMarks: 5, hasSubmissions: false, submissionCount: 0
  });
  const badVerKey = await fsReq('PATCH', 'quizAnswerKeys/QZ_VER', TOKENS.facultyAssigned, toFsDoc({
    quizId: 'QZ_VER', subjectId: 'SUB_DSA', version: 99, answers: {}
  }));
  assert.equal(badVerKey.status, 403, 'Answer key version mismatch must be 403');
});

await runScenario('30. [CRYPTO] Firebase ID Token RS256 signature verification rejects unsigned, forged, expired & wrong-aud tokens', async () => {
  const kp = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true, ['sign', 'verify']
  );
  const pubJwk = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'test-kid-1', alg: 'RS256', use: 'sig' };
  const projectId = 'poornima-attendance-syst-aa3f1';
  const nowMs = Date.now();
  const nowSec = Math.floor(nowMs / 1000);

  async function signJwt(hdr, pay) {
    const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const input = `${enc(hdr)}.${enc(pay)}`;
    const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(input));
    return `${input}.${Buffer.from(sig).toString('base64url')}`;
  }

  const valid = await signJwt(
    { alg: 'RS256', kid: 'test-kid-1' },
    { iss: `https://securetoken.google.com/${projectId}`, aud: projectId, sub: 'uid-abc', email: 'STU@poornima.org', email_verified: true, iat: nowSec - 10, exp: nowSec + 300 }
  );
  const verified = await verifyFirebaseIdToken(valid, { projectId, jwks: [pubJwk], nowMs });
  assert.equal(verified.uid, 'uid-abc');
  assert.equal(verified.email, 'stu@poornima.org');

  // Unsigned alg:none rejected
  await assert.rejects(() => verifyFirebaseIdToken(makeJwt('uid-abc', 'stu@poornima.org'), { projectId, jwks: [pubJwk], nowMs }), /Unsupported JWT algorithm/);

  // Wrong audience rejected
  const badAud = await signJwt(
    { alg: 'RS256', kid: 'test-kid-1' },
    { iss: `https://securetoken.google.com/${projectId}`, aud: 'other-proj', sub: 'uid-abc', email: 'stu@poornima.org', iat: nowSec - 10, exp: nowSec + 300 }
  );
  await assert.rejects(() => verifyFirebaseIdToken(badAud, { projectId, jwks: [pubJwk], nowMs }), /audience/);

  // Expired token rejected
  const expired = await signJwt(
    { alg: 'RS256', kid: 'test-kid-1' },
    { iss: `https://securetoken.google.com/${projectId}`, aud: projectId, sub: 'uid-abc', email: 'stu@poornima.org', iat: nowSec - 600, exp: nowSec - 10 }
  );
  await assert.rejects(() => verifyFirebaseIdToken(expired, { projectId, jwks: [pubJwk], nowMs }), /expired/);

  // Tampered payload rejected
  const [h, , s] = valid.split('.');
  const fakePayload = Buffer.from(JSON.stringify({ iss: `https://securetoken.google.com/${projectId}`, aud: projectId, sub: 'uid-evil', email: 'admin@poornima.org', iat: nowSec - 10, exp: nowSec + 300 })).toString('base64url');
  await assert.rejects(() => verifyFirebaseIdToken(`${h}.${fakePayload}.${s}`, { projectId, jwks: [pubJwk], nowMs }), /signature/);
});

await runScenario('31. [MOCKED WORKER] Pending grade recovery grades valid pre-deadline attempts post-deadline & preserves submittedAt', async () => {
  const deadlineMs = Date.parse('2026-12-20T18:00:00+05:30');
  const origSubmittedIso = new Date(deadlineMs - 5 * 60 * 1000).toISOString();
  const patches = new Map();
  const store = {
    queryPendingSubmissions: async () => [
      { id: 'Q1_u1', quizId: 'Q1', studentUid: 'u1', answers: { q1: 1, q2: 1 }, submittedAt: origSubmittedIso },
      { id: 'Q1_u2', quizId: 'Q1', studentUid: 'u2', answers: { q1: 1 }, submittedAt: new Date(deadlineMs + 5000).toISOString() },
      { id: 'Q_NOKEY_u3', quizId: 'Q_NOKEY', studentUid: 'u3', answers: {}, submittedAt: origSubmittedIso }
    ],
    getQuiz: async (id) => ({ quizId: id, deadlineEpochMs: deadlineMs, questions: BASE_QUESTIONS }),
    getQuizAnswerKey: async (id) => id === 'Q1' ? { answers: { q1: { correctOptionIndex: 1, marks: 2 }, q2: { correctOptionIndex: 1, marks: 3 } }, markingScheme: { passingMarks: 2 } } : null,
    updateSubmissionGrade: async (id, patch) => { patches.set(id, patch); },
    cancelRemindersForStudentQuiz: async () => {},
    markQuizHasSubmission: async () => {}
  };

  const stats = await processPendingSubmissions({ store, nowMs: deadlineMs + 60 * 60 * 1000 });
  assert.equal(stats.graded, 1);
  assert.equal(stats.rejectedLate, 1);
  assert.equal(stats.errored, 1);
  assert.equal(patches.get('Q1_u1').status, 'GRADED');
  assert.equal(patches.get('Q1_u1').score, 5);
  assert.equal('submittedAt' in patches.get('Q1_u1'), false, 'Recovery MUST NOT overwrite original submittedAt');
  assert.equal(patches.get('Q1_u2').status, 'INVALID_LATE');
  assert.equal(patches.get('Q_NOKEY_u3').gradingStatus, 'ERROR');
});

await runScenario('32. [MOCKED WORKER] Concurrent submission race allows exactly one 201 and returns 409 for second', async () => {
  const subs = new Map();
  const nowMs = Date.parse('2026-12-20T10:00:00+05:30');
  const quiz = {
    quizId: 'QZ_RACE', title: 'Race', subjectId: 'SUB_DSA',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
    status: 'PUBLISHED', version: 1, deadlineEpochMs: nowMs + 60000, questions: BASE_QUESTIONS
  };
  const store = {
    getStudentByEmail: async () => ({ uid: 'u1', email: 'u1@poornima.org', role: 'STUDENT', status: 'ACTIVE', programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A', enrolledSubjects: ['SUB_DSA'] }),
    getQuiz: async () => quiz,
    getQuizAnswerKey: async () => ({ answers: { q1: { correctOptionIndex: 1, marks: 2 } }, markingScheme: {} }),
    hasSubmission: async (id) => subs.has(id),
    createSubmissionIfAbsent: async (id, doc) => {
      if (subs.has(id)) return false;
      subs.set(id, doc);
      return true;
    },
    cancelRemindersForStudentQuiz: async () => {},
    markQuizHasSubmission: async () => {}
  };

  const [r1, r2] = await Promise.all([
    handleQuizSubmission({ store, authUser: { uid: 'u1', email: 'u1@poornima.org' }, quizId: 'QZ_RACE', answers: { q1: 1 }, nowMs }),
    handleQuizSubmission({ store, authUser: { uid: 'u1', email: 'u1@poornima.org' }, quizId: 'QZ_RACE', answers: { q1: 0 }, nowMs })
  ]);
  const codes = [r1.status, r2.status].toSorted((a, b) => a - b);
  assert.deepEqual(codes, [201, 409], `Expected [201, 409], got ${JSON.stringify(codes)}`);
});

await runScenario('33. [MOCKED WORKER] Cron lease lock blocks overlap & window-done flag avoids rescanning students', async () => {
  const deadlineMs = Date.parse('2026-12-25T18:00:00+05:30');
  let studentQueries = 0;
  let leaseHeld = true;
  const quiz = {
    quizId: 'QZ_OPT', title: 'Opt Quiz', subjectId: 'SUB_DSA',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
    status: 'PUBLISHED', deadlineEpochMs: deadlineMs, publishedAtEpochMs: deadlineMs - 72 * 3600000,
    deadlineVersion: 1, lastReminderWindowProcessed: '2h', lastReminderDeadlineVersion: 1
  };
  const store = {
    acquireCronLease: async () => !leaseHeld,
    releaseCronLease: async () => {},
    queryUpcomingPublishedQuizzes: async () => [quiz],
    queryEligibleStudents: async () => { studentQueries++; return []; }
  };

  const blocked = await processQuizDeadlineReminders({ store, nowMs: deadlineMs - 110 * 60000 });
  assert.equal(blocked.skippedLeaseHeld, true);
  assert.equal(studentQueries, 0);

  leaseHeld = false;
  const skippedWindow = await processQuizDeadlineReminders({ store, nowMs: deadlineMs - 105 * 60000 });
  assert.equal(skippedWindow.quizzesSkippedWindowDone, 1);
  assert.equal(studentQueries, 0, 'Already-processed window must not rescan enrolled students');
});

await runScenario('34. [MOCKED WORKER] FCM HTTP v1 adapter sends generic payload & deactivates UNREGISTERED tokens', async () => {
  const deactivated = [];
  const sentBodies = [];
  const sender = createFcmHttpV1Sender({
    projectId: 'demo-proj',
    accessToken: 'fake-oauth-token',
    fetchImpl: async (_url, opts) => {
      sentBodies.push(JSON.parse(opts.body));
      if (sentBodies.length === 1) return new Response(JSON.stringify({ name: 'msg/1' }), { status: 200 });
      return new Response(JSON.stringify({ error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } }), { status: 404 });
    }
  });

  const res = await sender.sendGenericQuizReminder({
    subscriptions: [
      { token: 'tok_good', tokenHash: 'hash_good' },
      { token: 'tok_stale', tokenHash: 'hash_stale' }
    ],
    notification: { title: 'CampusOne Quiz Reminder', body: 'You have an upcoming quiz deadline. Sign in to view details.' },
    data: { relatedModule: 'quizzes', category: 'QUIZ_DEADLINE_REMINDER', dedupeKey: 'quiz-rem-1' },
    onInvalidToken: async (h, r) => { deactivated.push({ h, r }); }
  });
  assert.equal(res.ok, true);
  assert.equal(res.sentCount, 1);
  assert.deepEqual(res.invalidTokens, ['hash_stale']);
  assert.deepEqual(deactivated, [{ h: 'hash_stale', r: 'UNREGISTERED' }]);
  assert.equal(sentBodies[0].message.notification.title, 'CampusOne Quiz Reminder');
});

await runScenario('35. [UNIT] Admin assignmentService syncs facultySubjectAssignments & firestore.indexes.json valid', async () => {
  const indexJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'firestore.indexes.json'), 'utf8'));
  assert.ok(Array.isArray(indexJson.indexes) && indexJson.indexes.length >= 9);

  const written = [];
  const { sandbox } = loadScript('js/services/assignmentService.js', {
    FirebaseService: {
      db: {
        collection: (col) => ({
          where: () => ({ where: () => ({ where: () => ({ where: () => ({ get: async () => ({ empty: true }) }) }) }) }),
          doc: (id) => ({ id: id || 'AUTO_A1', col })
        }),
        batch: () => ({
          set: (ref, data) => { written.push({ ref, data }); },
          commit: async () => {}
        })
      }
    }
  });
  await sandbox.assignmentService.addAssignment('uid-fac-q1', 'SUB_DSA', 'CLS_1', '2026-27');
  assert.equal(written.length, 2);
  assert.equal(written[0].ref.col, 'assignments');
  assert.equal(written[1].ref.col, 'facultySubjectAssignments');
  assert.equal(written[1].ref.id, 'uid-fac-q1_SUB_DSA');
});

await runScenario('36. [EMULATOR] Subcollection per-question answer blocking & strict allowCohortFallback=false', async () => {
  // Subcollection question doc with correctOptionIndex DENIED even at arbitrary question ID
  const badSubQ = await fsReq('PATCH', 'quizzes/QZ_VER/questions/q_15', TOKENS.facultyAssigned, toFsDoc({
    prompt: 'Question 15', options: ['A', 'B'], marks: 1, correctOptionIndex: 0
  }));
  assert.equal(badSubQ.status, 403, `Subcollection question containing correctOptionIndex must be 403, got ${badSubQ.status}`);

  const goodSubQ = await fsReq('PATCH', 'quizzes/QZ_VER/questions/q_15', TOKENS.facultyAssigned, toFsDoc({
    prompt: 'Question 15', options: ['A', 'B'], marks: 1
  }));
  assert.equal(goodSubQ.status, 200, `Clean subcollection question must be 200, got ${goodSubQ.status}`);

  // Strict enrollment: quiz with allowCohortFallback=false denies student without enrolledSubjects
  await seedDoc('quizzes/QZ_STRICT_ENROLL', {
    quizId: 'QZ_STRICT_ENROLL', title: 'Strict Quiz', subjectId: 'SUB_DSA',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
    createdByUid: 'uid-fac-q1', createdByEmail: 'fac_quiz1@poornima.org',
    status: 'PUBLISHED', version: 1, deadlineEpochMs: FUTURE_DEADLINE_MS,
    allowCohortFallback: false,
    questions: BASE_QUESTIONS, totalMarks: 5, hasSubmissions: false, submissionCount: 0
  });
  // Strict enrollment: quiz with allowCohortFallback=false denies student without enrolledSubjects, allows enrolled student
  await seedDoc('authorizedUsers/stu_strict_missing@poornima.org', {
    uid: 'uid-stu-strict-missing', email: 'stu_strict_missing@poornima.org', role: 'STUDENT', status: 'ACTIVE',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A'
  });
  const missingEnrollTok = makeJwt('uid-stu-strict-missing', 'stu_strict_missing@poornima.org');
  assert.equal((await fsReq('GET', 'quizzes/QZ_STRICT_ENROLL', missingEnrollTok)).status, 403, 'Student missing enrolledSubjects must be 403 when allowCohortFallback=false');
  assert.equal((await fsReq('GET', 'quizzes/QZ_STRICT_ENROLL', TOKENS.studentEligible)).status, 200, 'Explicitly enrolled student must be 200');
});

await runScenario('37. [MOCKED WORKER] Resumable batching tested across cohorts of 50, 100, 150, 500 and 1,500 students', async () => {
  const deadlineMs = Date.parse('2026-12-25T18:00:00+05:30');
  const cohortSizes = [50, 100, 150, 500, 1500];

  for (const size of cohortSizes) {
    const students = Array.from({ length: size }, (_, i) => ({
      uid: `u_${String(i).padStart(4, '0')}`,
      email: `s_${String(i).padStart(4, '0')}@poornima.org`,
      role: 'STUDENT',
      status: 'ACTIVE',
      programme: 'B.Tech',
      department: 'CSE',
      semester: 2,
      section: 'A',
      enrolledSubjects: ['SUB_DSA']
    }));

    const notifs = new Map();
    const cursors = new Map();
    const quiz = {
      quizId: `QZ_C${size}`, title: `Cohort ${size}`, subjectId: 'SUB_DSA',
      programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
      status: 'PUBLISHED', deadlineEpochMs: deadlineMs,
      publishedAtEpochMs: deadlineMs - 72 * 3600000,
      deadlineVersion: 1, lastReminderWindowProcessed: null, lastReminderDeadlineVersion: 0
    };
    let windowDone = false;

    const store = {
      acquireCronLease: async () => true,
      releaseCronLease: async () => {},
      queryUpcomingPublishedQuizzes: async () => windowDone ? [] : [quiz],
      getReminderCursor: async (qId, wKey) => cursors.get(`${qId}_${wKey}`) || null,
      saveReminderCursor: async (qId, wKey, doc) => { cursors.set(`${qId}_${wKey}`, doc); },
      queryEligibleStudents: async ({ pageSize, startAfterEmail }) => {
        const startIdx = startAfterEmail
          ? students.findIndex(s => s.email > startAfterEmail)
          : 0;
        if (startIdx < 0) return [];
        return students.slice(startIdx, startIdx + pageSize);
      },
      hasSubmission: async () => false,
      createNotificationIfAbsent: async (id, doc) => {
        if (notifs.has(id)) return false;
        notifs.set(id, doc);
        return true;
      },
      markQuizReminderWindowProcessed: async () => { windowDone = true; }
    };

    let ticks = 0;
    let maxSubreqsInTick = 0;
    while (!windowDone && ticks < 400) {
      ticks++;
      const res = await processQuizDeadlineReminders({
        store,
        nowMs: deadlineMs - 23 * 3600000,
        batchSize: 6,
        subrequestBudget: 40
      });
      maxSubreqsInTick = Math.max(maxSubreqsInTick, res.subrequestsUsed);
    }

    assert.equal(windowDone, true, `Cohort ${size} must complete all batches cleanly`);
    assert.equal(notifs.size, size, `Cohort ${size} must create exactly ${size} unique notifications (got ${notifs.size})`);
    assert.ok(maxSubreqsInTick <= 45, `Cohort ${size} tick subrequests (${maxSubreqsInTick}) must stay under Cloudflare Free-plan 50 limit`);
  }
});

await runScenario('38. [UNIT] Backfill utility syncExistingAssignmentsToAuth supports dryRun & idempotency', async () => {
  const createdDocs = new Map();
  const existingAssignments = [
    { id: 'A1', data: () => ({ facultyId: 'fac1', subjectId: 'SUB1', status: 'ACTIVE', academicYear: '2026-27' }) },
    { id: 'A2', data: () => ({ facultyId: 'fac1', subjectId: 'SUB1', status: 'ACTIVE', academicYear: '2026-27' }) },
    { id: 'A3', data: () => ({ facultyId: 'fac2', subjectId: 'SUB2', status: 'ACTIVE', academicYear: '2026-27' }) },
    { id: 'A4', data: () => ({ facultyId: '', subjectId: 'SUB3', status: 'ACTIVE' }) }
  ];
  const { sandbox } = loadScript('js/services/assignmentService.js', {
    FirebaseService: {
      db: {
        collection: (col) => ({
          limit: () => ({ get: async () => ({ docs: existingAssignments }) }),
          doc: (id) => ({
            get: async () => ({ exists: createdDocs.has(id) }),
            set: async (data) => { createdDocs.set(id, data); }
          })
        })
      }
    }
  });

  const dry = await sandbox.assignmentService.syncExistingAssignmentsToAuth({ dryRun: true });
  assert.equal(dry.scanned, 4);
  assert.equal(dry.toCreate, 2);
  assert.equal(dry.created, 0);
  assert.equal(dry.skippedExisting, 1);
  assert.equal(dry.skippedInvalid, 1);
  assert.equal(createdDocs.size, 0, 'dryRun must not write any docs');

  const live = await sandbox.assignmentService.syncExistingAssignmentsToAuth({ dryRun: false });
  assert.equal(live.created, 2);
  assert.equal(createdDocs.size, 2);

  const rerun = await sandbox.assignmentService.syncExistingAssignmentsToAuth({ dryRun: false });
  assert.equal(rerun.created, 0, 'Second run must be strictly idempotent');
  assert.equal(rerun.skippedExisting, 3);
});

await runScenario('39. [UNIT] Reminder window list preserves all 7 approved windows unchanged', async () => {
  assert.deepEqual(
    REMINDER_WINDOWS.map(w => w.key),
    ['48h', '36h', '24h', '12h', '6h', '2h', '30m']
  );
});

await runScenario('40. [EMULATOR] Legacy >10 inline questions array bypass & faculty allowCohortFallback blocked + default-deny enrollment', async () => {
  // Malicious faculty trying to stash correctOptionIndex at index 10 (11 questions inline) DENIED
  const elevenQuestions = Array.from({ length: 11 }, (_, i) =>
    i === 10
      ? { id: `q${i + 1}`, prompt: `Q${i + 1}`, options: ['A', 'B'], marks: 1, correctOptionIndex: 1 }
      : { id: `q${i + 1}`, prompt: `Q${i + 1}`, options: ['A', 'B'], marks: 1 }
  );
  const bypass11 = await fsReq('PATCH', 'quizzes/QZ_BYPASS_11', TOKENS.facultyAssigned, toFsDoc({
    quizId: 'QZ_BYPASS_11', title: 'Bypass 11', subjectId: 'SUB_DSA',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
    createdByUid: 'uid-fac-q1', createdByEmail: 'fac_quiz1@poornima.org',
    status: 'PUBLISHED', version: 1, deadlineEpochMs: FUTURE_DEADLINE_MS,
    questions: elevenQuestions, totalMarks: 11, hasSubmissions: false, submissionCount: 0
  }));
  assert.equal(bypass11.status, 403, `Inline array >10 questions must be 403, got ${bypass11.status}`);

  // Faculty trying to enable allowCohortFallback=true DENIED
  const facFallback = await fsReq('PATCH', 'quizzes/QZ_FAC_FB', TOKENS.facultyAssigned, toFsDoc({
    quizId: 'QZ_FAC_FB', title: 'Fallback Quiz', subjectId: 'SUB_DSA',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A',
    createdByUid: 'uid-fac-q1', createdByEmail: 'fac_quiz1@poornima.org',
    status: 'PUBLISHED', version: 1, deadlineEpochMs: FUTURE_DEADLINE_MS,
    allowCohortFallback: true,
    questions: BASE_QUESTIONS, totalMarks: 5, hasSubmissions: false, submissionCount: 0
  }));
  assert.equal(facFallback.status, 403, `Faculty setting allowCohortFallback=true must be 403, got ${facFallback.status}`);

  // Default-deny: student WITHOUT enrolledSubjects denied normal published quiz (no allowCohortFallback)
  await seedDoc('authorizedUsers/stu_no_enroll@poornima.org', {
    uid: 'uid-stu-no-enroll', email: 'stu_no_enroll@poornima.org', role: 'STUDENT', status: 'ACTIVE',
    programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A'
  });
  const noEnrollToken = makeJwt('uid-stu-no-enroll', 'stu_no_enroll@poornima.org');
  assert.equal((await fsReq('GET', 'quizzes/QZ_LIVE', noEnrollToken)).status, 403, 'Student missing enrolledSubjects must be 403 by default');
});

await runScenario('41. [MOCKED WORKER] Phase B Library Reminder Scheduler (Day 13/14/15, Rs 2/day fine, skip returned, reissue safe)', async () => {
  const notifs = new Map();
  const nowMs = Date.parse('2026-12-20T00:00:00+05:30'); // 2026-12-20 IST
  const txs = [
    { id: 'TX_D13', status: 'ISSUED', dueDate: '2026-12-22', reissueCount: 0, memberUid: 'u1', memberEmail: 'u1@poornima.org', bookTitle: 'CLRS' },
    { id: 'TX_D14', status: 'ISSUED', dueDate: '2026-12-21', reissueCount: 0, memberUid: 'u1', memberEmail: 'u1@poornima.org', bookTitle: 'OS' },
    { id: 'TX_D15', status: 'ISSUED', dueDate: '2026-12-20', reissueCount: 0, memberUid: 'u1', memberEmail: 'u1@poornima.org', bookTitle: 'CN' },
    { id: 'TX_OVD', status: 'OVERDUE', dueDate: '2026-12-17', reissueCount: 0, memberUid: 'u1', memberEmail: 'u1@poornima.org', bookTitle: 'DBMS' },
    { id: 'TX_RET', status: 'RETURNED', dueDate: '2026-12-17', returnDate: '2026-12-18', reissueCount: 0, memberUid: 'u1', memberEmail: 'u1@poornima.org', bookTitle: 'AI' },
    { id: 'TX_REISS', status: 'ISSUED', dueDate: '2026-12-22', reissueCount: 1, memberUid: 'u2', memberEmail: 'u2@poornima.org', bookTitle: 'TOC' }
  ];
  const store = {
    queryActiveLibraryTransactions: async () => txs,
    createNotificationIfAbsent: async (id, doc) => {
      if (notifs.has(id)) return false;
      notifs.set(id, doc);
      return true;
    }
  };

  const run1 = await processLibraryReturnReminders({ store, nowMs });
  assert.equal(run1.remindersCreated, 5);
  assert.equal(run1.skippedReturned, 1);
  assert.equal(notifs.get('lib-rem-TX_D13-r0-day13').category, 'LIBRARY_REMINDER_FINE');
  assert.equal(notifs.get('lib-rem-TX_D14-r0-day14').category, 'LIBRARY_REMINDER_FINE');
  assert.equal(notifs.get('lib-rem-TX_D15-r0-day15').category, 'LIBRARY_REMINDER_FINE');
  assert.equal(notifs.get('lib-rem-TX_OVD-r0-overdue-d3').fineAmount, 6, '3 overdue days x Rs 2 = Rs 6');
  assert.ok(notifs.has('lib-rem-TX_REISS-r1-day13'), 'Reissued book gets fresh reissue-scoped reminder ID');

  // Duplicate cron run creates 0 new reminders
  const run2 = await processLibraryReturnReminders({ store, nowMs });
  assert.equal(run2.remindersCreated, 0);
  assert.equal(run2.skippedDuplicate, 5);
});

await runScenario('42. [MOCKED WORKER] Decoupled push queue skips expired/submitted & respects subrequest budget', async () => {
  const updates = new Map();
  const nowMs = Date.parse('2026-12-20T12:00:00+05:30');
  const store = {
    queryPendingPushNotifications: async () => [
      { id: 'n_exp', quizId: 'Q1', recipientUid: 'u1', deadlineEpochMs: nowMs - 1000, pushAttempts: 0 },
      { id: 'n_sub', quizId: 'Q1', recipientUid: 'u2', deadlineEpochMs: nowMs + 3600000, pushAttempts: 0 },
      { id: 'n_ok', quizId: 'Q1', recipientUid: 'u3', deadlineEpochMs: nowMs + 3600000, pushAttempts: 0 }
    ],
    hasSubmission: async (id) => id === 'Q1_u2',
    getActivePushSubscriptions: async () => [{ token: 't3', tokenHash: 'h3' }],
    updateNotificationPushStatus: async (id, patch) => { updates.set(id, patch); }
  };
  const fcmSender = {
    sendGenericQuizReminder: async () => ({ ok: true, attempts: 1, sentCount: 1 })
  };

  const stats = await processQueuedQuizPushes({ store, fcmSender, nowMs, maxNotifications: 10, subrequestBudget: 40 });
  assert.equal(stats.pushSkipped, 2);
  assert.equal(stats.pushSent, 1);
  assert.equal(updates.get('n_exp').pushStatus, 'SKIPPED');
  assert.equal(updates.get('n_sub').pushStatus, 'SKIPPED');
  assert.equal(updates.get('n_ok').pushStatus, 'SENT');
});

console.log(`\nALL ${results.length} REQUIREMENT 5 QUIZ EMULATOR, UNIT & MOCKED WORKER TESTS PASSED.`);
