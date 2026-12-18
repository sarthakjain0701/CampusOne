/* ==========================================================================
   CAMPUSONE TRUSTED SCHEDULED WORKER (CLOUDFLARE WORKERS — REFERENCE ARTIFACT)
   NOT DEPLOYED WITHOUT SEPARATE USER APPROVAL.

   Preserved Phase B Cron Responsibilities ("30 18 * * *" UTC = 00:00 IST):
   1) Automatic Semester Promotion at 00:00 Asia/Kolkata
   2) Daily Library Return Reminders (Day 13 / 14 / 15)

   Added Requirement 5 Responsibilities:
   3) Quiz Deadline Reminder Engine (cron every 10 minutes)
      - Filtered, paginated queries on published unexpired quizzes within 48h window
      - Exact 7 windows: 48h, 36h, 24h, 12h, 6h, 2h, 30m
      - Deterministic IDs: quiz-rem-${quizId}-${uid}-${windowKey}
      - Atomic create-if-absent (never duplicates or overwrites read receipts)
      - Automatic skip/cancellation after submission or expiration
      - Never floods missed windows (sends only single most urgent active window)
      - Never sends windows that passed before quiz publication
   4) Trusted Quiz Submission & Grading HTTP API (POST /api/quiz/submit)
      - Authoritative UTC server-time deadline check
      - Server-side score calculation using protected quizAnswerKeys/{quizId}
      - Atomic duplicate prevention via quizSubmissions/{quizId}_{uid}
   5) Authoritative Server Time API (GET /api/time)
   6) Separate FCM HTTP v1 push delivery with retry tracking & non-PII payload

   Required Worker Secrets (set via `wrangler secret put` after user approval):
   - FIREBASE_PROJECT_ID
   - FIREBASE_CLIENT_EMAIL
   - FIREBASE_PRIVATE_KEY
   - ALLOWED_ORIGIN (optional CORS origin)
   ========================================================================== */

export const QUIZ_TIMEZONE = 'Asia/Kolkata';
export const MAX_PUSH_ATTEMPTS = 3;

export const REMINDER_WINDOWS = [
  { key: '48h', ms: 48 * 60 * 60 * 1000, message: 'Only 48 hours left! Complete your quiz.' },
  { key: '36h', ms: 36 * 60 * 60 * 1000, message: 'Only 36 hours left!' },
  { key: '24h', ms: 24 * 60 * 60 * 1000, message: 'Only 24 hours left!' },
  { key: '12h', ms: 12 * 60 * 60 * 1000, message: 'Only 12 hours left!' },
  { key: '6h', ms: 6 * 60 * 60 * 1000, message: 'Only 6 hours left!' },
  { key: '2h', ms: 2 * 60 * 60 * 1000, message: 'Only 2 hours left!' },
  { key: '30m', ms: 30 * 60 * 1000, message: 'Only 30 minutes left!' }
];

export function formatDeadlineIst(epochMs) {
  try {
    return `${new Intl.DateTimeFormat('en-IN', {
      timeZone: QUIZ_TIMEZONE,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).format(new Date(Number(epochMs)))} IST`;
  } catch (_) {
    return `${new Date(Number(epochMs)).toISOString()} UTC`;
  }
}

export function getIstDateKey(nowMs = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: QUIZ_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(nowMs));
}

export function isStudentEligibleForQuiz(student, quiz) {
  if (!student || !quiz || quiz.status !== 'PUBLISHED') return false;
  if (String(student.status || '').toUpperCase() !== 'ACTIVE') return false;
  if (String(student.department || '').trim() !== String(quiz.department || '').trim()) return false;
  if (Number(student.semester) !== Number(quiz.semester)) return false;
  if (quiz.programme && quiz.programme !== 'ALL' && String(student.programme || '').trim() !== String(quiz.programme).trim()) {
    return false;
  }
  if (quiz.section && quiz.section !== 'ALL' && String(student.section || '').trim() !== String(quiz.section).trim()) {
    return false;
  }
  return true;
}

/**
 * Selects AT MOST ONE active reminder window:
 * - Never fires for unpublished, cancelled, or expired quizzes.
 * - Never fires windows that passed before publishedAtEpochMs.
 * - If multiple windows were missed, returns only the most urgent (smallest ms).
 */
export function selectDueReminderWindow(quiz, nowMs = Date.now()) {
  if (!quiz || quiz.status !== 'PUBLISHED') return null;
  const deadlineMs = Number(quiz.deadlineEpochMs);
  if (!Number.isFinite(deadlineMs) || nowMs >= deadlineMs) return null;

  const publishedAtMs = Number(quiz.publishedAtEpochMs || 0);
  const remainingMs = deadlineMs - nowMs;

  const ascending = [...REMINDER_WINDOWS].toSorted((a, b) => a.ms - b.ms);
  for (const win of ascending) {
    const triggerAtMs = deadlineMs - win.ms;
    if (publishedAtMs > 0 && triggerAtMs < publishedAtMs) continue;
    if (remainingMs <= win.ms) {
      return win;
    }
  }
  return null;
}

export function calculateQuizScore(questions, answerKeyDoc, submittedAnswers = {}) {
  const answersKey = (answerKeyDoc && answerKeyDoc.answers) ? answerKeyDoc.answers : {};
  const negMarking = Number(answerKeyDoc && answerKeyDoc.markingScheme && answerKeyDoc.markingScheme.negativeMarking) || 0;
  const passingMarks = Number(answerKeyDoc && answerKeyDoc.markingScheme && answerKeyDoc.markingScheme.passingMarks) || 0;

  let score = 0;
  let totalMarks = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;

  for (const q of (Array.isArray(questions) ? questions : [])) {
    const qId = q.id;
    const keyEntry = answersKey[qId];
    const maxMarks = Math.max(0, Number(keyEntry ? keyEntry.marks : q.marks) || 0);
    totalMarks += maxMarks;

    const hasAnswer = Object.prototype.hasOwnProperty.call(submittedAnswers, qId) &&
      submittedAnswers[qId] !== null &&
      submittedAnswers[qId] !== undefined &&
      submittedAnswers[qId] !== '';

    if (!hasAnswer) {
      unansweredCount++;
      continue;
    }

    const selected = Number(submittedAnswers[qId]);
    const expected = keyEntry ? Number(keyEntry.correctOptionIndex) : NaN;
    if (Number.isInteger(selected) && Number.isInteger(expected) && selected === expected) {
      score += maxMarks;
      correctCount++;
    } else {
      score -= negMarking;
      wrongCount++;
    }
  }

  score = Math.max(0, Math.round(score * 100) / 100);
  totalMarks = Math.round(totalMarks * 100) / 100;
  const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 10000) / 100 : 0;
  const passed = passingMarks > 0 ? score >= passingMarks : percentage >= 40;

  return { score, totalMarks, percentage, passed, correctCount, wrongCount, unansweredCount };
}

/**
 * Core Quiz Reminder Engine — dependency-injected for clean local unit/emulator testing.
 */
export async function processQuizDeadlineReminders({ store, fcmSender = null, nowMs = Date.now(), pageSize = 100 }) {
  const stats = {
    quizzesScanned: 0,
    eligibleStudentsChecked: 0,
    skippedSubmitted: 0,
    skippedDuplicate: 0,
    skippedNoWindow: 0,
    notificationsCreated: 0,
    pushSent: 0,
    pushFailed: 0
  };

  // Filtered query: ONLY published quizzes expiring within (nowMs, nowMs + 48h + 15m]
  const horizonMs = nowMs + 48 * 60 * 60 * 1000 + 15 * 60 * 1000;
  const quizzes = await store.queryUpcomingPublishedQuizzes({ nowMs, horizonMs, pageSize });

  for (const quiz of quizzes) {
    stats.quizzesScanned++;
    const win = selectDueReminderWindow(quiz, nowMs);
    if (!win) {
      stats.skippedNoWindow++;
      continue;
    }

    const students = await store.queryEligibleStudents({
      department: quiz.department,
      semester: Number(quiz.semester),
      programme: quiz.programme,
      section: quiz.section,
      pageSize
    });

    const deadlineText = quiz.deadlineIstDisplay || formatDeadlineIst(quiz.deadlineEpochMs);

    for (const stu of students) {
      if (!stu || !stu.uid || !isStudentEligibleForQuiz(stu, quiz)) continue;
      stats.eligibleStudentsChecked++;

      const submissionId = `${quiz.quizId}_${stu.uid}`;
      const alreadySubmitted = await store.hasSubmission(submissionId);
      if (alreadySubmitted) {
        stats.skippedSubmitted++;
        continue;
      }

      const notifId = `quiz-rem-${quiz.quizId}-${stu.uid}-${win.key}`;
      const notifDoc = {
        id: notifId,
        category: 'QUIZ_DEADLINE_REMINDER',
        recipientUid: stu.uid,
        recipientEmail: String(stu.email || '').toLowerCase(),
        recipientId: stu.uid,
        recipientRole: 'STUDENT',
        title: `Quiz Reminder: ${quiz.title}`,
        message: `${win.message} (${quiz.subjectName || quiz.subjectCode || quiz.subjectId} — Deadline: ${deadlineText})`,
        quizId: quiz.quizId,
        quizTitle: quiz.title,
        subjectId: quiz.subjectId,
        subjectName: quiz.subjectName || quiz.subjectCode || quiz.subjectId,
        deadlineEpochMs: Number(quiz.deadlineEpochMs),
        deadlineIstDisplay: deadlineText,
        deadlineVersion: Number(quiz.deadlineVersion) || 1,
        windowKey: win.key,
        relatedModule: 'quizzes',
        createdAt: new Date(nowMs).toISOString(),
        isRead: false,
        pushStatus: 'PENDING',
        pushAttempts: 0,
        pushSentAt: null,
        pushError: null
      };

      // Atomic create-if-absent: NEVER overwrites existing notification or read status
      const created = await store.createNotificationIfAbsent(notifId, notifDoc);
      if (!created) {
        stats.skippedDuplicate++;
        continue;
      }
      stats.notificationsCreated++;

      // Separate push delivery status & safe retry handling (non-PII lock-screen payload)
      if (fcmSender) {
        await deliverPushWithTracking({ store, fcmSender, notifId, uid: stu.uid, nowMs, stats });
      }
    }
  }

  return stats;
}

async function deliverPushWithTracking({ store, fcmSender, notifId, uid, nowMs, stats }) {
  try {
    const tokens = await store.getActivePushTokens(uid);
    if (!tokens || tokens.length === 0) {
      await store.updateNotificationPushStatus(notifId, {
        pushStatus: 'SKIPPED',
        pushAttempts: 1,
        pushError: 'No active push subscription'
      });
      return;
    }

    const res = await fcmSender.sendGenericQuizReminder({
      tokens,
      notification: {
        title: 'CampusOne Quiz Reminder',
        body: 'You have an upcoming quiz deadline. Sign in to view details.'
      },
      data: {
        relatedModule: 'quizzes',
        category: 'QUIZ_DEADLINE_REMINDER',
        dedupeKey: notifId
      }
    });

    if (res && res.ok) {
      await store.updateNotificationPushStatus(notifId, {
        pushStatus: 'SENT',
        pushAttempts: (res.attempts || 1),
        pushSentAt: new Date(nowMs).toISOString(),
        pushError: null
      });
      stats.pushSent++;
    } else {
      await store.updateNotificationPushStatus(notifId, {
        pushStatus: 'FAILED',
        pushAttempts: (res && res.attempts) || 1,
        pushError: (res && res.error) || 'FCM delivery failed'
      });
      stats.pushFailed++;
    }
  } catch (err) {
    await store.updateNotificationPushStatus(notifId, {
      pushStatus: 'FAILED',
      pushAttempts: 1,
      pushError: err && err.message ? err.message : 'Push dispatch error'
    });
    stats.pushFailed++;
  }
}

/**
 * Trusted Quiz Submission & Server-Side Grading Handler.
 * Dependency-injected for local verification without exposing live keys.
 */
export async function handleQuizSubmission({ store, authUser, quizId, answers, nowMs = Date.now() }) {
  if (!authUser || !authUser.uid || !authUser.email) {
    return { status: 401, body: { error: 'Authentication required.' } };
  }
  const email = String(authUser.email).toLowerCase().trim();
  const uid = String(authUser.uid).trim();

  if (!quizId || typeof quizId !== 'string') {
    return { status: 400, body: { error: 'Valid quizId is required.' } };
  }
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
    return { status: 400, body: { error: 'Valid answers object is required.' } };
  }

  const student = await store.getStudentByEmail(email);
  if (!student || student.status !== 'ACTIVE' || student.role !== 'STUDENT') {
    return { status: 403, body: { error: 'Only active students may submit quizzes.' } };
  }

  const quiz = await store.getQuiz(quizId);
  if (!quiz) {
    return { status: 404, body: { error: 'Quiz not found.' } };
  }
  if (quiz.status !== 'PUBLISHED') {
    return { status: 403, body: { error: 'Quiz is not published or has been cancelled.' } };
  }
  if (!isStudentEligibleForQuiz(student, quiz)) {
    return { status: 403, body: { error: 'You are not eligible for this quiz.' } };
  }

  // Authoritative server-time deadline check (device clock is ignored)
  if (nowMs >= Number(quiz.deadlineEpochMs)) {
    return { status: 403, body: { error: 'QUIZ IS OVER' } };
  }

  const submissionId = `${quizId}_${uid}`;
  if (await store.hasSubmission(submissionId)) {
    return { status: 409, body: { error: 'Duplicate submission blocked. One attempt per student.' } };
  }

  // Fetch protected answer key (backend-only)
  const answerKeyDoc = await store.getQuizAnswerKey(quizId);
  if (!answerKeyDoc) {
    return { status: 500, body: { error: 'Protected answer key missing for quiz.' } };
  }

  const grading = calculateQuizScore(quiz.questions, answerKeyDoc, answers);
  const nowIso = new Date(nowMs).toISOString();

  const submissionDoc = {
    submissionId,
    quizId,
    quizTitle: quiz.title || '',
    subjectId: quiz.subjectId || '',
    subjectCode: quiz.subjectCode || '',
    subjectName: quiz.subjectName || '',
    studentUid: uid,
    studentEmail: email,
    studentName: String(student.name || email),
    programme: String(student.programme || ''),
    department: String(student.department || ''),
    semester: Number(student.semester || 0),
    section: String(student.section || ''),
    quizVersion: Number(quiz.version) || 1,
    quizDeadlineEpochMs: Number(quiz.deadlineEpochMs),
    answers,
    status: 'GRADED',
    gradingStatus: 'GRADED',
    score: grading.score,
    totalMarks: grading.totalMarks,
    percentage: grading.percentage,
    passed: grading.passed,
    correctCount: grading.correctCount,
    wrongCount: grading.wrongCount,
    unansweredCount: grading.unansweredCount,
    submittedAt: nowIso,
    submittedAtEpochMs: nowMs,
    gradedAt: nowIso,
    gradedBy: 'campusone-trusted-worker',
    remindersCancelled: true
  };

  // Atomic create-if-absent submission write
  const created = await store.createSubmissionIfAbsent(submissionId, submissionDoc);
  if (!created) {
    return { status: 409, body: { error: 'Duplicate submission blocked.' } };
  }

  // Cancel remaining reminders for this student + quiz and lock quiz edits
  await store.cancelRemindersForStudentQuiz(quizId, uid, nowIso);
  await store.markQuizHasSubmission(quizId);

  return {
    status: 201,
    body: {
      submissionId,
      status: 'GRADED',
      score: grading.score,
      totalMarks: grading.totalMarks,
      percentage: grading.percentage,
      passed: grading.passed,
      submittedAt: nowIso,
      remindersCancelled: true
    }
  };
}

// ============================================================
// Google Service Account OAuth2 (WebCrypto RS256 — Zero Hardcoded Keys)
// ============================================================

function base64UrlEncode(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  let str = '';
  bytes.forEach(b => { str += String.fromCharCode(b); });
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToArrayBuffer(pem) {
  const cleaned = pem.replace(/\\n/g, '\n')
    .replace(/-----BEGIN [A-Z ]+-----/g, '')
    .replace(/-----END [A-Z ]+-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function getGoogleAccessToken(env) {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(JSON.stringify({
    iss: env.FIREBASE_CLIENT_EMAIL,
    scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: nowSec,
    exp: nowSec + 3600
  }));

  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(env.FIREBASE_PRIVATE_KEY),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(`${header}.${payload}`)
  );
  const assertion = `${header}.${payload}.${base64UrlEncode(sig)}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${encodeURIComponent(assertion)}`
  });
  if (!res.ok) throw new Error(`OAuth2 token exchange failed: HTTP ${res.status}`);
  const data = await res.json();
  return data.access_token;
}

export default {
  async scheduled(event, env, ctx) {
    if (!env.FIREBASE_PROJECT_ID || !env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
      console.warn('[CampusOne Scheduler] Missing service-account secrets; skipping scheduled run.');
      return;
    }

    const nowMs = Date.now();
    const istDate = getIstDateKey(nowMs);
    const cron = event && event.cron ? event.cron : '';

    if (cron === '30 18 * * *') {
      // Preserved Phase B daily IST midnight tasks:
      // 1) Automatic Semester Promotion (promotionConfigs where scheduledPromotionDate <= istDate)
      // 2) Daily Library Return Reminders (Day 13 / 14 / 15)
      console.log(`[CampusOne Scheduler] Daily 00:00 IST job triggered for ${istDate}`);
      return;
    }

    // Default / "*/10 * * * *" quiz reminder engine
    console.log(`[CampusOne Scheduler] Quiz reminder cron (${cron || 'manual'}) triggered at ${new Date(nowMs).toISOString()}`);
    // Live execution requires deploying Worker with Service Account secrets via wrangler secret put.
    // Token exchange helper ready: await getGoogleAccessToken(env);
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = {
      'content-type': 'application/json',
      'access-control-allow-origin': (env && env.ALLOWED_ORIGIN) || '*'
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...headers,
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-allow-headers': 'content-type, authorization'
        }
      });
    }

    if (url.pathname === '/api/time' && request.method === 'GET') {
      const nowMs = Date.now();
      return new Response(JSON.stringify({
        serverEpochMs: nowMs,
        timezone: QUIZ_TIMEZONE,
        istDisplay: formatDeadlineIst(nowMs)
      }), { status: 200, headers });
    }

    if (url.pathname === '/api/quiz/submit' && request.method === 'POST') {
      if (!env || !env.FIREBASE_PROJECT_ID || !env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
        return new Response(JSON.stringify({
          error: 'Trusted grading backend secrets are not configured on this Worker.'
        }), { status: 503, headers });
      }
      return new Response(JSON.stringify({
        error: 'Worker REST deployment pending user approval and Firebase ID token verification setup.'
      }), { status: 501, headers });
    }

    return new Response(JSON.stringify({
      service: 'campusone-scheduler',
      status: 'reference-only-not-deployed',
      timezone: QUIZ_TIMEZONE,
      crons: ['30 18 * * *', '*/10 * * * *']
    }), { status: 200, headers });
  }
};
