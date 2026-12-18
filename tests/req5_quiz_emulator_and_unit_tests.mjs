import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {
  REMINDER_WINDOWS,
  selectDueReminderWindow,
  calculateQuizScore,
  processQuizDeadlineReminders,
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
  const code = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
  vm.runInContext(code, ctx, { filename: relPath });
  return { sandbox, load: (p) => vm.runInContext(fs.readFileSync(path.join(ROOT, p), 'utf8'), ctx, { filename: p }) };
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
  role: 'STUDENT', status: 'ACTIVE', programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A'
});
await seedDoc('authorizedUsers/stu_quiz2@poornima.org', {
  uid: 'uid-stu-q2', email: 'stu_quiz2@poornima.org', name: 'Student Other Dept',
  role: 'STUDENT', status: 'ACTIVE', programme: 'B.Tech', department: 'ECE', semester: 2, section: 'A'
});
await seedDoc('authorizedUsers/stu_quiz3@poornima.org', {
  uid: 'uid-stu-q3', email: 'stu_quiz3@poornima.org', name: 'Student Other Section',
  role: 'STUDENT', status: 'ACTIVE', programme: 'B.Tech', department: 'CSE', semester: 2, section: 'B'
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
    getStudentByEmail: async () => ({ uid: 'u1', email: 'u1@poornima.org', role: 'STUDENT', status: 'ACTIVE', programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A' }),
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
      { uid: 'u_todo', email: 'todo@poornima.org', role: 'STUDENT', status: 'ACTIVE', programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A' },
      { uid: 'u_done', email: 'done@poornima.org', role: 'STUDENT', status: 'ACTIVE', programme: 'B.Tech', department: 'CSE', semester: 2, section: 'A' }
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

console.log(`\nALL ${results.length} REQUIREMENT 5 QUIZ EMULATOR, UNIT & MOCKED WORKER TESTS PASSED.`);
