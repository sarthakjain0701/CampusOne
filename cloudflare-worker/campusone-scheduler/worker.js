/* ==========================================================================
   CAMPUSONE TRUSTED SCHEDULED WORKER (CLOUDFLARE WORKERS)
   LOCAL PRE-DEPLOYMENT IMPLEMENTATION — NOT DEPLOYED WITHOUT USER APPROVAL.

   Preserved Phase B Cron ("30 18 * * *" UTC = 00:00 IST):
   1) Automatic Semester Promotion at 00:00 Asia/Kolkata
   2) Daily Library Return Reminders (Day 13 / 14 / 15)

   Requirement 5 Capabilities:
   3) Quiz Deadline Reminder Engine (cron every 10 minutes)
      - Lease lock prevents overlapping Worker executions
      - Reminder-window filter runs BEFORE querying enrolled students
      - Skips already-completed window+deadlineVersion to minimize reads
      - Exact 7 windows: 48h, 36h, 24h, 12h, 6h, 2h, 30m
      - Deterministic IDs: quiz-rem-${quizId}-${uid}-${windowKey}
      - Atomic create-if-absent (never duplicates or overwrites read receipts)
      - Rechecks submission status before dispatching queued reminders
      - Never floods missed windows; never sends pre-publish windows
   4) Trusted Quiz Submission & Grading API (POST /api/quiz/submit)
      - Full Firebase ID Token RS256 verification via Google public JWKS
      - Validates issuer, audience, exp, iat, UID, and active student role
      - Ignores client-supplied UID/email/role/score/eligibility/clock
      - Atomic Firestore REST commit with currentDocument.exists=false
      - Calculates score strictly from protected quizAnswerKeys/{quizId}
      - Cancels remaining reminders & locks quiz question edits
   5) Pending Grade Recovery (processPendingSubmissions)
      - Grades pre-deadline SUBMITTED_PENDING_GRADE attempts even post-deadline
      - Preserves original authoritative submittedAt timestamp untouched
      - Records explicit gradingError instead of failing silently
   6) FCM HTTP v1 Push Adapter
      - OAuth2 Service Account RS256 token exchange
      - Generic non-PII lock-screen notification payloads
      - Separate pushStatus/pushAttempts/nextPushRetryAt tracking
      - Automatic deactivation of UNREGISTERED / invalid tokens
   7) Authoritative Server Time API (GET /api/time)

   Required Worker Secrets (set via `wrangler secret put` after user approval):
   - FIREBASE_PROJECT_ID
   - FIREBASE_CLIENT_EMAIL
   - FIREBASE_PRIVATE_KEY
   - ALLOWED_ORIGIN (optional CORS origin)
   ========================================================================== */

export const QUIZ_TIMEZONE = 'Asia/Kolkata';
export const MAX_PUSH_ATTEMPTS = 3;
// Cloudflare Workers Free-plan hard limit is 50 subrequests per invocation.
// Reserve ~10 subrequests for OAuth, lease, queries, cursor save & release.
export const CF_FREE_MAX_SUBREQUESTS = 50;
export const DEFAULT_SUBREQUEST_BUDGET = 40;
export const DEFAULT_BATCH_SIZE = 6;
export const FIREBASE_JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
export const GOOGLE_OAUTH_SCOPES = 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging';

export const REMINDER_WINDOWS = [
  { key: '48h', ms: 48 * 60 * 60 * 1000, message: 'Only 48 hours left! Complete your quiz.' },
  { key: '36h', ms: 36 * 60 * 60 * 1000, message: 'Only 36 hours left!' },
  { key: '24h', ms: 24 * 60 * 60 * 1000, message: 'Only 24 hours left!' },
  { key: '12h', ms: 12 * 60 * 60 * 1000, message: 'Only 12 hours left!' },
  { key: '6h', ms: 6 * 60 * 60 * 1000, message: 'Only 6 hours left!' },
  { key: '2h', ms: 2 * 60 * 60 * 1000, message: 'Only 2 hours left!' },
  { key: '30m', ms: 30 * 60 * 1000, message: 'Only 30 minutes left!' }
];

// ============================================================
// Time, Eligibility & Pure Reminder/Scoring Helpers
// ============================================================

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
  if (String(student.role || 'STUDENT').toUpperCase() !== 'STUDENT') return false;
  if (String(student.department || '').trim() !== String(quiz.department || '').trim()) return false;
  if (Number(student.semester) !== Number(quiz.semester)) return false;
  if (quiz.programme && quiz.programme !== 'ALL' && String(student.programme || '').trim() !== String(quiz.programme).trim()) {
    return false;
  }
  if (quiz.section && quiz.section !== 'ALL' && String(student.section || '').trim() !== String(quiz.section).trim()) {
    return false;
  }
  const hasExplicitEnrollment = Array.isArray(student.enrolledSubjects) && student.enrolledSubjects.length > 0;
  if (hasExplicitEnrollment) {
    if (quiz.subjectId && !student.enrolledSubjects.includes(quiz.subjectId)) return false;
  } else if (quiz.allowCohortFallback !== true) {
    // Default-deny when authoritative subject enrollment cannot be established
    return false;
  }
  return true;
}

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

export function validateAnswerStructure(answers) {
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
    return { ok: false, error: 'Valid answers object is required.' };
  }
  const keys = Object.keys(answers);
  if (keys.length > 100) {
    return { ok: false, error: 'Too many answer entries (max 100).' };
  }
  const clean = {};
  for (const k of keys) {
    const val = answers[k];
    if (val === null || val === undefined || val === '') continue;
    const n = Number(val);
    if (!Number.isInteger(n) || n < 0 || n > 20) {
      return { ok: false, error: `Invalid option index for question "${k}".` };
    }
    clean[String(k)] = n;
  }
  return { ok: true, clean };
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

// ============================================================
// Base64URL & PEM Helpers + Firebase ID Token RS256 Verification
// ============================================================

function base64UrlEncode(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  let str = '';
  bytes.forEach(b => { str += String.fromCharCode(b); });
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecodeToBytes(str) {
  const norm = str.replace(/-/g, '+').replace(/_/g, '/');
  const padded = norm + '='.repeat((4 - (norm.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function base64UrlDecodeJson(str) {
  return JSON.parse(new TextDecoder().decode(base64UrlDecodeToBytes(str)));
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

const _jwksCache = { keys: null, expiresAtMs: 0 };

export async function fetchGoogleJwks(fetchImpl = fetch, nowMs = Date.now()) {
  if (_jwksCache.keys && nowMs < _jwksCache.expiresAtMs) return _jwksCache.keys;
  const res = await fetchImpl(FIREBASE_JWKS_URL, { method: 'GET' });
  if (!res.ok) throw new Error(`Failed to fetch Google JWKS: HTTP ${res.status}`);
  const data = await res.json();
  const maxAgeMatch = String(res.headers.get('cache-control') || '').match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  _jwksCache.keys = Array.isArray(data.keys) ? data.keys : [];
  _jwksCache.expiresAtMs = nowMs + Math.max(60000, ttlMs);
  return _jwksCache.keys;
}

/**
 * Cryptographically verifies a Firebase Auth ID Token using Google's public JWKS.
 * Validates alg=RS256, kid, signature, iss, aud, exp, iat, sub (uid), and email.
 */
export async function verifyFirebaseIdToken(token, { projectId, jwks = null, fetchImpl = fetch, nowMs = Date.now() } = {}) {
  if (!token || typeof token !== 'string') {
    throw new Error('Missing Firebase ID token.');
  }
  if (!projectId) {
    throw new Error('Server projectId missing for token verification.');
  }

  const parts = token.trim().split('.');
  if (parts.length !== 3) throw new Error('Malformed JWT.');

  let header;
  let payload;
  try {
    header = base64UrlDecodeJson(parts[0]);
    payload = base64UrlDecodeJson(parts[1]);
  } catch (_) {
    throw new Error('Invalid JWT encoding.');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported JWT algorithm or missing key ID.');
  }

  const keys = Array.isArray(jwks) ? jwks : await fetchGoogleJwks(fetchImpl, nowMs);
  const jwk = keys.find(k => k.kid === header.kid);
  if (!jwk) throw new Error('Signing key not found in trusted Google JWKS.');

  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );

  const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const signature = base64UrlDecodeToBytes(parts[2]);
  const validSig = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', cryptoKey, signature, signingInput);
  if (!validSig) throw new Error('Invalid Firebase ID token signature.');

  const nowSec = Math.floor(nowMs / 1000);
  const expectedIss = `https://securetoken.google.com/${projectId}`;
  if (payload.iss !== expectedIss) throw new Error('Invalid token issuer.');
  if (payload.aud !== projectId) throw new Error('Invalid token audience.');
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) throw new Error('Token expired.');
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 60) throw new Error('Token issued in the future.');
  if (!payload.sub || typeof payload.sub !== 'string') throw new Error('Token missing authenticated UID.');
  if (!payload.email || typeof payload.email !== 'string') throw new Error('Token missing authenticated email.');

  return {
    uid: payload.sub,
    email: payload.email.toLowerCase().trim(),
    emailVerified: Boolean(payload.email_verified)
  };
}

// ============================================================
// Google Service Account OAuth2 Token Exchange
// ============================================================

export async function getGoogleAccessToken(env, fetchImpl = fetch) {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(JSON.stringify({
    iss: env.FIREBASE_CLIENT_EMAIL,
    scope: GOOGLE_OAUTH_SCOPES,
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

  const res = await fetchImpl('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${encodeURIComponent(assertion)}`
  });
  if (!res.ok) throw new Error(`OAuth2 token exchange failed: HTTP ${res.status}`);
  const data = await res.json();
  return data.access_token;
}

// ============================================================
// Firestore REST Value Codecs & Store Adapter
// ============================================================

export function toFsValue(v) {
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

export function fromFsValue(v) {
  if (!v || typeof v !== 'object') return null;
  if ('nullValue' in v) return null;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return v.timestampValue;
  if ('stringValue' in v) return v.stringValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFsValue);
  if ('mapValue' in v) return fromFsFields(v.mapValue.fields || {});
  return null;
}

export function fromFsFields(fields = {}) {
  const out = {};
  for (const [k, val] of Object.entries(fields)) {
    out[k] = fromFsValue(val);
  }
  return out;
}

export function toFsDoc(obj = {}) {
  const fields = {};
  for (const [k, val] of Object.entries(obj)) {
    if (val !== undefined) fields[k] = toFsValue(val);
  }
  return { fields };
}

export function createFirestoreRestStore({ projectId, accessToken, fetchImpl = fetch, apiBaseUrl = 'https://firestore.googleapis.com/v1' }) {
  const root = `projects/${projectId}/databases/(default)/documents`;
  const baseUrl = `${String(apiBaseUrl).replace(/\/$/, '')}/${root}`;
  const authHeaders = {
    'content-type': 'application/json',
    authorization: `Bearer ${accessToken}`
  };

  async function getDoc(docPath) {
    const res = await fetchImpl(`${baseUrl}/${docPath}`, { method: 'GET', headers: authHeaders });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Firestore GET ${docPath} failed: HTTP ${res.status}`);
    const data = await res.json();
    return { id: docPath.split('/').pop(), ...fromFsFields(data.fields || {}) };
  }

  async function runStructuredQuery(structuredQuery) {
    const res = await fetchImpl(`${baseUrl}:runQuery`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ structuredQuery })
    });
    if (!res.ok) throw new Error(`Firestore runQuery failed: HTTP ${res.status}`);
    const rows = await res.json();
    return (Array.isArray(rows) ? rows : [])
      .filter(r => r && r.document)
      .map(r => ({
        id: r.document.name.split('/').pop(),
        ...fromFsFields(r.document.fields || {})
      }));
  }

  async function commitWrites(writes) {
    const res = await fetchImpl(`${baseUrl}:commit`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ writes })
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (_) { data = text; }
    return { status: res.status, ok: res.ok, data };
  }

  async function createIfAbsent(docPath, obj, serverTsField = null) {
    const write = {
      update: { name: `${root}/${docPath}`, ...toFsDoc(obj) },
      currentDocument: { exists: false }
    };
    if (serverTsField) {
      write.updateTransforms = [{ fieldPath: serverTsField, setToServerValue: 'REQUEST_TIME' }];
    }
    const res = await commitWrites([write]);
    if (res.ok) return true;
    if (res.status === 409 || (res.status === 400 && JSON.stringify(res.data || '').includes('ALREADY_EXISTS'))) {
      return false;
    }
    throw new Error(`Firestore createIfAbsent ${docPath} failed: HTTP ${res.status}`);
  }

  async function patchFields(docPath, obj) {
    const keys = Object.keys(obj);
    const mask = keys.map(k => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
    const res = await fetchImpl(`${baseUrl}/${docPath}?${mask}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify(toFsDoc(obj))
    });
    if (!res.ok) throw new Error(`Firestore PATCH ${docPath} failed: HTTP ${res.status}`);
  }

  async function getDocWithMeta(docPath) {
    const res = await fetchImpl(`${baseUrl}/${docPath}`, { method: 'GET', headers: authHeaders });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Firestore GET ${docPath} failed: HTTP ${res.status}`);
    const payload = await res.json();
    return {
      id: docPath.split('/').pop(),
      data: fromFsFields(payload.fields || {}),
      updateTime: payload.updateTime || null
    };
  }

  async function runStructuredQueryWithMeta(structuredQuery) {
    const res = await fetchImpl(`${baseUrl}:runQuery`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ structuredQuery })
    });
    if (!res.ok) throw new Error(`Firestore runQuery failed: HTTP ${res.status}`);
    const rows = await res.json();
    return (Array.isArray(rows) ? rows : [])
      .filter(r => r && r.document)
      .map(r => ({
        id: r.document.name.split('/').pop(),
        data: fromFsFields(r.document.fields || {}),
        updateTime: r.document.updateTime || null
      }));
  }

  return {
    getQuiz: (quizId) => getDoc(`quizzes/${quizId}`),
    getQuizAnswerKey: (quizId) => getDoc(`quizAnswerKeys/${quizId}`),
    getStudentByEmail: (email) => getDoc(`authorizedUsers/${String(email).toLowerCase().trim()}`),
    hasSubmission: async (submissionId) => (await getDoc(`quizSubmissions/${submissionId}`)) !== null,
    createSubmissionIfAbsent: (submissionId, doc) => createIfAbsent(`quizSubmissions/${submissionId}`, doc, 'submittedAt'),
    updateSubmissionGrade: (submissionId, patch) => patchFields(`quizSubmissions/${submissionId}`, patch),
    createNotificationIfAbsent: (notifId, doc) => createIfAbsent(`notifications/${notifId}`, doc),
    // Batched :batchGet for submission existence checks (1 subrequest per up to 100-250 docs)
    batchCheckSubmissions: async (submissionIds = []) => {
      const existing = new Set();
      if (!submissionIds.length) return existing;
      const res = await fetchImpl(`${baseUrl}:batchGet`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          documents: submissionIds.map(id => `${root}/quizSubmissions/${id}`)
        })
      });
      if (!res.ok) throw new Error(`Firestore batchGet failed: HTTP ${res.status}`);
      const rows = await res.json();
      for (const row of (Array.isArray(rows) ? rows : [])) {
        if (row && row.found && row.found.name) {
          existing.add(row.found.name.split('/').pop());
        }
      }
      return existing;
    },
    // Batched :commit create-if-absent for notifications (1 subrequest per up to 500 docs)
    batchCreateNotificationsIfAbsent: async (items = []) => {
      if (!items.length) return { created: 0, skippedDuplicate: 0 };
      const writes = items.map(({ id, doc }) => ({
        update: { name: `${root}/notifications/${id}`, ...toFsDoc(doc) },
        currentDocument: { exists: false }
      }));
      const res = await commitWrites(writes);
      if (res.ok) return { created: items.length, skippedDuplicate: 0 };
      // If batch hit ALREADY_EXISTS on one item, fall back safely to per-doc createIfAbsent
      let created = 0;
      let skippedDuplicate = 0;
      for (const { id, doc } of items) {
        const ok = await createIfAbsent(`notifications/${id}`, doc);
        if (ok) created++;
        else skippedDuplicate++;
      }
      return { created, skippedDuplicate };
    },
    queryPendingPushNotifications: ({ limit = 10, nowMs = Date.now() } = {}) =>
      runStructuredQuery({
        from: [{ collectionId: 'notifications' }],
        where: {
          compositeFilter: {
            op: 'AND',
            filters: [
              { fieldFilter: { field: { fieldPath: 'category' }, op: 'EQUAL', value: toFsValue('QUIZ_DEADLINE_REMINDER') } },
              { fieldFilter: { field: { fieldPath: 'pushStatus' }, op: 'EQUAL', value: toFsValue('PENDING') } }
            ]
          }
        },
        limit
      }),
    queryActiveLibraryTransactions: ({ limit = 200 } = {}) =>
      runStructuredQuery({
        from: [{ collectionId: 'libraryTransactions' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'status' },
            op: 'IN',
            value: { arrayValue: { values: [toFsValue('ISSUED'), toFsValue('OVERDUE')] } }
          }
        },
        limit
      }),
    queryReadyReservations: ({ pageSize = 50, startAfterDocId = null } = {}) => {
      const q = {
        from: [{ collectionId: 'libraryReservations' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'status' },
            op: 'EQUAL',
            value: toFsValue('READY')
          }
        },
        orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
        limit: pageSize
      };
      if (startAfterDocId) {
        q.startAt = { values: [{ referenceValue: `${root}/libraryReservations/${startAfterDocId}` }], before: false };
      }
      return runStructuredQueryWithMeta(q);
    },
    expireReadyReservationAtomic: async ({ reservationId, nowMs = Date.now(), reason = '48-hour collection window elapsed' }) => {
      const resMeta = await getDocWithMeta(`libraryReservations/${reservationId}`);
      if (!resMeta) return { outcome: 'skipped_missing' };
      const rData = resMeta.data || {};
      if (String(rData.status || '').toUpperCase() !== 'READY') {
        return { outcome: 'skipped_status' };
      }
      const rawExp = rData.readyExpiresAt;
      const expMs = (typeof rawExp === 'number' && Number.isFinite(rawExp))
        ? rawExp
        : (typeof rawExp === 'string' && rawExp.trim() ? Date.parse(rawExp) : NaN);
      if (!Number.isFinite(expMs)) return { outcome: 'skipped_malformed' };
      if (nowMs < expMs) return { outcome: 'skipped_unexpired' };

      const nowIso = new Date(nowMs).toISOString();
      const writes = [{
        update: {
          name: `${root}/libraryReservations/${reservationId}`,
          ...toFsDoc({
            status: 'EXPIRED',
            expiredAt: nowIso,
            expiryReason: reason,
            updatedAt: nowIso
          })
        },
        updateMask: { fieldPaths: ['status', 'expiredAt', 'expiryReason', 'updatedAt'] },
        currentDocument: resMeta.updateTime ? { updateTime: resMeta.updateTime } : { exists: true }
      }];

      const bookId = typeof rData.bookId === 'string' ? rData.bookId.trim() : '';
      if (bookId) {
        const bookMeta = await getDocWithMeta(`libraryBooks/${bookId}`);
        if (bookMeta) {
          const curReserved = Number(bookMeta.data.reservedCopies || 0);
          const nextReserved = Number.isFinite(curReserved) ? Math.max(0, curReserved - 1) : 0;
          writes.push({
            update: {
              name: `${root}/libraryBooks/${bookId}`,
              ...toFsDoc({ reservedCopies: nextReserved, updatedAt: nowIso })
            },
            updateMask: { fieldPaths: ['reservedCopies', 'updatedAt'] },
            currentDocument: bookMeta.updateTime ? { updateTime: bookMeta.updateTime } : { exists: true }
          });
        }
      }

      const res = await commitWrites(writes);
      if (res.ok) return { outcome: 'expired' };
      const errText = typeof res.data === 'string' ? res.data : JSON.stringify(res.data || '');
      if (res.status === 409 || /FAILED_PRECONDITION|ABORTED|ALREADY_EXISTS/i.test(errText)) {
        return { outcome: 'conflict' };
      }
      throw new Error(`expireReadyReservationAtomic failed: HTTP ${res.status}`);
    },
    updateNotificationPushStatus: (notifId, patch) => patchFields(`notifications/${notifId}`, patch),
    cancelRemindersForStudentQuiz: (quizId, uid, nowIso) =>
      patchFields(`quizReminderStates/${quizId}_${uid}`, {
        quizId, studentUid: uid, status: 'CANCELLED', reason: 'SUBMITTED', cancelledAt: nowIso
      }).catch(() => createIfAbsent(`quizReminderStates/${quizId}_${uid}`, {
        quizId, studentUid: uid, status: 'CANCELLED', reason: 'SUBMITTED', cancelledAt: nowIso
      })),
    markQuizHasSubmission: async (quizId) => {
      await commitWrites([{
        transform: {
          document: `${root}/quizzes/${quizId}`,
          fieldTransforms: [
            { fieldPath: 'submissionCount', increment: { integerValue: '1' } }
          ]
        }
      }]);
      await patchFields(`quizzes/${quizId}`, { hasSubmissions: true });
    },
    markQuizReminderWindowProcessed: (quizId, windowKey, deadlineVersion, nowMs) =>
      patchFields(`quizzes/${quizId}`, {
        lastReminderWindowProcessed: windowKey,
        lastReminderDeadlineVersion: Number(deadlineVersion) || 1,
        lastReminderProcessedAtMs: nowMs
      }),
    queryUpcomingPublishedQuizzes: ({ nowMs, horizonMs, pageSize = 50 }) =>
      runStructuredQuery({
        from: [{ collectionId: 'quizzes' }],
        where: {
          compositeFilter: {
            op: 'AND',
            filters: [
              { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: toFsValue('PUBLISHED') } },
              { fieldFilter: { field: { fieldPath: 'deadlineEpochMs' }, op: 'GREATER_THAN', value: toFsValue(nowMs) } },
              { fieldFilter: { field: { fieldPath: 'deadlineEpochMs' }, op: 'LESS_THAN_OR_EQUAL', value: toFsValue(horizonMs) } }
            ]
          }
        },
        orderBy: [{ field: { fieldPath: 'deadlineEpochMs' }, direction: 'ASCENDING' }],
        limit: pageSize
      }),
    queryEligibleStudents: ({ department, semester, pageSize = DEFAULT_BATCH_SIZE, startAfterEmail = null }) => {
      const q = {
        from: [{ collectionId: 'authorizedUsers' }],
        where: {
          compositeFilter: {
            op: 'AND',
            filters: [
              { fieldFilter: { field: { fieldPath: 'department' }, op: 'EQUAL', value: toFsValue(department) } },
              { fieldFilter: { field: { fieldPath: 'semester' }, op: 'EQUAL', value: toFsValue(Number(semester)) } },
              { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: toFsValue('ACTIVE') } }
            ]
          }
        },
        orderBy: [{ field: { fieldPath: 'email' }, direction: 'ASCENDING' }],
        limit: pageSize
      };
      if (startAfterEmail) {
        q.startAt = { values: [toFsValue(String(startAfterEmail).toLowerCase())], before: false };
      }
      return runStructuredQuery(q);
    },
    getReminderCursor: (quizId, windowKey) => getDoc(`quizReminderCursors/${quizId}_${windowKey}`),
    saveReminderCursor: (quizId, windowKey, cursorDoc) =>
      patchFields(`quizReminderCursors/${quizId}_${windowKey}`, cursorDoc).catch(() =>
        createIfAbsent(`quizReminderCursors/${quizId}_${windowKey}`, cursorDoc)
      ),
    queryPendingSubmissions: ({ pageSize = 50 } = {}) =>
      runStructuredQuery({
        from: [{ collectionId: 'quizSubmissions' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'status' },
            op: 'EQUAL',
            value: toFsValue('SUBMITTED_PENDING_GRADE')
          }
        },
        orderBy: [{ field: { fieldPath: 'submittedAt' }, direction: 'ASCENDING' }],
        limit: pageSize
      }),
    getActivePushSubscriptions: (uid) =>
      runStructuredQuery({
        from: [{ collectionId: 'pushSubscriptions' }],
        where: {
          compositeFilter: {
            op: 'AND',
            filters: [
              { fieldFilter: { field: { fieldPath: 'uid' }, op: 'EQUAL', value: toFsValue(uid) } },
              { fieldFilter: { field: { fieldPath: 'active' }, op: 'EQUAL', value: toFsValue(true) } }
            ]
          }
        },
        limit: 10
      }),
    deactivatePushToken: (tokenHash, reason = 'UNREGISTERED') =>
      patchFields(`pushSubscriptions/${tokenHash}`, {
        active: false,
        deactivatedReason: reason,
        deactivatedAt: new Date().toISOString()
      }),
    acquireCronLease: async (lockName, leaseMs = 540000, nowMs = Date.now()) => {
      const path = `quizCronLocks/${lockName}`;
      const existing = await getDoc(path);
      if (existing && Number(existing.expiresAtMs || 0) > nowMs) {
        return false;
      }
      const doc = { lockName, acquiredAtMs: nowMs, expiresAtMs: nowMs + leaseMs };
      if (!existing) return createIfAbsent(path, doc);
      await patchFields(path, doc);
      return true;
    },
    releaseCronLease: (lockName) =>
      patchFields(`quizCronLocks/${lockName}`, { expiresAtMs: 0, releasedAtMs: Date.now() }).catch(() => {}),

    // ============================================================
    // Real Faculty Leave Firestore REST Store Methods (Atomic :commit)
    // ============================================================
    getFacultyByEmail: (email) => getDoc(`faculties/${String(email).toLowerCase().trim()}`),
    getLeaveWorkflowConfig: () => getDoc('leaveWorkflowConfig/default'),
    getLeavePolicy: (code) => getDoc(`leavePolicies/${String(code).toUpperCase().trim()}`),
    getOfficialHolidays: () => runStructuredQuery({ from: [{ collectionId: 'holidays' }], limit: 250 }),
    getLeaveBalance: (balanceId) => getDoc(`leaveBalances/${balanceId}`),
    getLeaveApplication: (appId) => getDoc(`leaveApplications/${appId}`),
    resolveFirstLeaveApprover: async (applicantUid, department) => {
      const all = await runStructuredQuery({
        from: [{ collectionId: 'leaveApproverAssignments' }],
        where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: toFsValue('ACTIVE') } },
        limit: 200
      });
      const deptHods = all.filter(a => a.type === 'HOD' && a.department === department);
      const altHods = all.filter(a => a.type === 'ALT_HOD' && a.department === department);
      const isHod = deptHods.some(h => h.facultyUid === applicantUid);
      return isHod
        ? (altHods.find(h => h.facultyUid !== applicantUid) || null)
        : (deptHods.find(h => h.facultyUid !== applicantUid) || null);
    },
    reserveLeaveDatesIfAbsent: async ({ uid, department, appId, workingDates, slot }) => {
      // Check FULL vs HALF overlaps atomically before committing reservation docs
      const writes = [];
      for (const d of workingDates) {
        const resId = `${uid}_${d}_${slot}`;
        if (slot === 'FULL') {
          const [h1, h2] = await Promise.all([
            getDoc(`leaveDateReservations/${uid}_${d}_FIRST_HALF`),
            getDoc(`leaveDateReservations/${uid}_${d}_SECOND_HALF`)
          ]);
          if (h1 || h2) return false;
        } else {
          const full = await getDoc(`leaveDateReservations/${uid}_${d}_FULL`);
          if (full) return false;
        }
        writes.push({
          update: {
            name: `${root}/leaveDateReservations/${resId}`,
            ...toFsDoc({ facultyUid: uid, department, applicationId: appId, date: d, slot })
          },
          currentDocument: { exists: false }
        });
      }
      const res = await commitWrites(writes);
      if (res.ok) return true;
      if (res.status === 409 || (res.status === 400 && JSON.stringify(res.data || '').includes('ALREADY_EXISTS'))) {
        return false;
      }
      throw new Error(`reserveLeaveDatesIfAbsent failed: HTTP ${res.status}`);
    },
    createLeaveApplication: async (appId, doc) => {
      const histId = `h_${Date.now()}_submit`;
      const res = await commitWrites([
        {
          update: { name: `${root}/leaveApplications/${appId}`, ...toFsDoc(doc) },
          currentDocument: { exists: false },
          updateTransforms: [
            { fieldPath: 'submittedAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }
          ]
        },
        {
          update: {
            name: `${root}/leaveApplications/${appId}/approvalHistory/${histId}`,
            ...toFsDoc({
              actorUid: doc.applicantUid,
              actorEmail: doc.applicantEmail,
              designation: 'FACULTY',
              previousStatus: 'NEW',
              newStatus: doc.status,
              remarks: 'Leave application submitted via trusted backend.'
            })
          },
          currentDocument: { exists: false },
          updateTransforms: [{ fieldPath: 'actionAt', setToServerValue: 'REQUEST_TIME' }]
        }
      ]);
      if (!res.ok) throw new Error(`createLeaveApplication failed: HTTP ${res.status}`);
    },
    isAuthorizedLevel1LeaveApprover: async (uid, app) => {
      const hod = await getDoc(`leaveApproverAssignments/${uid}_HOD`);
      if (hod && hod.status === 'ACTIVE' && hod.department === app.department) return true;
      const alt = await getDoc(`leaveApproverAssignments/${uid}_ALT_HOD`);
      return Boolean(alt && alt.status === 'ACTIVE' && alt.department === app.department && app.assignedHodUid === uid);
    },
    getLevel2LeaveDesignation: async (uid) => {
      const p = await getDoc(`leaveApproverAssignments/${uid}_PRINCIPAL`);
      if (p && p.status === 'ACTIVE') return 'PRINCIPAL';
      const d = await getDoc(`leaveApproverAssignments/${uid}_DEAN`);
      if (d && d.status === 'ACTIVE') return 'DEAN';
      return null;
    },
    isAuthorizedFinalLeaveApprover: async (uid, finalRole) => {
      if (finalRole === 'ADMIN') {
        const admins = await runStructuredQuery({
          from: [{ collectionId: 'admins' }],
          where: { fieldFilter: { field: { fieldPath: 'uid' }, op: 'EQUAL', value: toFsValue(uid) } },
          limit: 1
        });
        return admins.length > 0 && admins[0].status === 'ACTIVE';
      }
      const fp = await getDoc(`leaveApproverAssignments/${uid}_FINAL_PROCESSOR`);
      return Boolean(fp && fp.status === 'ACTIVE');
    },
    applyLeaveTransition: async (appId, patch) => {
      const existing = await getDoc(`leaveApplications/${appId}`);
      if (!existing) throw new Error('Application not found.');
      const histId = `h_${Date.now()}_${patch.status}`;
      const writes = [
        {
          update: { name: `${root}/leaveApplications/${appId}`, ...toFsDoc({ ...existing, ...patch }) },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }]
        },
        {
          update: {
            name: `${root}/leaveApplications/${appId}/approvalHistory/${histId}`,
            ...toFsDoc({
              actorUid: patch.hodDecisionByUid || patch.level2ApproverUid || 'backend',
              designation: patch.level2Designation || (patch.hodDecisionByUid ? 'HOD' : 'FINAL'),
              previousStatus: existing.status,
              newStatus: patch.status,
              remarks: patch.rejectionReason || patch.hodRemarks || patch.level2Remarks || ''
            })
          },
          currentDocument: { exists: false },
          updateTransforms: [{ fieldPath: 'actionAt', setToServerValue: 'REQUEST_TIME' }]
        }
      ];
      if (patch.status === 'REJECTED' || patch.status === 'CANCELLED') {
        const slot = existing.dayMode === 'FIRST_HALF' ? 'FIRST_HALF' : (existing.dayMode === 'SECOND_HALF' ? 'SECOND_HALF' : 'FULL');
        for (const d of (existing.workingDates || [])) {
          writes.push({ delete: `${root}/leaveDateReservations/${existing.applicantUid}_${d}_${slot}` });
        }
      }
      const res = await commitWrites(writes);
      if (!res.ok) throw new Error(`applyLeaveTransition failed: HTTP ${res.status}`);
    },
    finalizeLeaveApprovalAtomic: async ({ appId, app, ledgerId, actorUid, remarks, nowIso }) => {
      const balId = `${app.applicantUid}_${app.periodKey || '2026-27'}`;
      const balDoc = app.isPaidLeave ? await getDoc(`leaveBalances/${balId}`) : null;
      let balanceBefore = 0;
      let balanceAfter = 0;
      const writes = [];

      if (app.isPaidLeave) {
        if (!balDoc) throw new Error('Leave balance record missing for applicant.');
        const cats = { ...(balDoc.categories || {}) };
        const entry = { ...(cats[app.leaveType] || { entitlement: 0, used: 0, pending: 0, remaining: 0 }) };
        balanceBefore = Number(entry.remaining) || 0;
        balanceAfter = Math.round((balanceBefore - Number(app.chargeableDays)) * 100) / 100;
        entry.used = Math.round((Number(entry.used || 0) + Number(app.chargeableDays)) * 100) / 100;
        entry.remaining = balanceAfter;
        cats[app.leaveType] = entry;
        writes.push({
          update: {
            name: `${root}/leaveBalances/${balId}`,
            ...toFsDoc({ ...balDoc, facultyUid: app.applicantUid, categories: cats, version: (Number(balDoc.version) || 1) + 1 })
          },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }]
        });
      }

      writes.push({
        update: {
          name: `${root}/leaveBalanceLedger/${ledgerId}`,
          ...toFsDoc({
            applicationId: appId, facultyUid: app.applicantUid, leaveType: app.leaveType,
            txType: 'FINAL_DEDUCTION', deltaDays: app.isPaidLeave ? -Number(app.chargeableDays) : 0,
            balanceBefore, balanceAfter, actorUid
          })
        },
        currentDocument: { exists: false },
        updateTransforms: [{ fieldPath: 'recordedAt', setToServerValue: 'REQUEST_TIME' }]
      });

      writes.push({
        update: {
          name: `${root}/leaveApplications/${appId}`,
          ...toFsDoc({ ...app, status: 'APPROVED', balanceDeducted: true, balanceLedgerId: ledgerId, finalRemarks: remarks || '' })
        },
        updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }]
      });

      writes.push({
        update: {
          name: `${root}/leaveApplications/${appId}/approvalHistory/h_${Date.now()}_APPROVED`,
          ...toFsDoc({
            actorUid, designation: app.finalApproverRole || 'ADMIN',
            previousStatus: app.status, newStatus: 'APPROVED',
            remarks: remarks || 'Final approval completed.'
          })
        },
        currentDocument: { exists: false },
        updateTransforms: [{ fieldPath: 'actionAt', setToServerValue: 'REQUEST_TIME' }]
      });

      const res = await commitWrites(writes);
      if (!res.ok) throw new Error(`finalizeLeaveApprovalAtomic failed: HTTP ${res.status}`);
    },
    getQuizAttempt: async attemptId => getDoc(`quizAttempts/${attemptId}`),
    createQuizAttemptIfAbsent: async (attemptId, obj) => createIfAbsent(`quizAttempts/${attemptId}`, obj),
    updateQuizAttemptDraft: async (attemptId, patch) => patchFields(`quizAttempts/${attemptId}`, patch),
    markQuizAttemptFinalized: async (attemptId, patch) => patchFields(`quizAttempts/${attemptId}`, patch),
    markQuizAttemptFinalizationError: async (attemptId, patch) => patchFields(`quizAttempts/${attemptId}`, patch),
    getExpiredAttemptCursor: () => getDoc('quizReminderCursors/expired_attempts_cursor'),
    saveExpiredAttemptCursor: (cursorDoc) =>
      patchFields('quizReminderCursors/expired_attempts_cursor', cursorDoc).catch(() =>
        createIfAbsent('quizReminderCursors/expired_attempts_cursor', cursorDoc)
      ),
    listExpiredQuizAttempts: async (nowMs, limit = 50, startAfter = null) => {
      const q = {
        from: [{ collectionId: 'quizAttempts' }],
        where: {
          compositeFilter: {
            op: 'AND',
            filters: [
              { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'IN_PROGRESS' } } },
              { fieldFilter: { field: { fieldPath: 'effectiveDeadlineEpochMs' }, op: 'LESS_THAN_OR_EQUAL', value: { integerValue: String(Math.floor(nowMs)) } } }
            ]
          }
        },
        orderBy: [
          { field: { fieldPath: 'effectiveDeadlineEpochMs' }, direction: 'ASCENDING' },
          { field: { fieldPath: '__name__' }, direction: 'ASCENDING' }
        ],
        limit
      };
      if (startAfter && Number.isFinite(Number(startAfter.deadlineEpochMs)) && startAfter.docId) {
        q.startAt = {
          values: [
            { integerValue: String(Math.floor(Number(startAfter.deadlineEpochMs))) },
            { referenceValue: `${root}/quizAttempts/${startAfter.docId}` }
          ],
          before: false
        };
      }
      const rows = await runStructuredQuery(q);
      return rows;
    }
  };
}

// ============================================================
// FCM HTTP v1 Adapter (Generic Non-PII Payload + Invalid Token Cleanup)
// ============================================================

export function createFcmHttpV1Sender({ projectId, accessToken, fetchImpl = fetch }) {
  const endpoint = `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`;

  return {
    async sendGenericQuizReminder({ subscriptions, notification, data, onInvalidToken }) {
      const list = Array.isArray(subscriptions) ? subscriptions : [];
      if (list.length === 0) {
        return { ok: false, skipped: true, attempts: 0, sentCount: 0, invalidTokens: [], error: 'No active push subscriptions' };
      }

      let sentCount = 0;
      const invalidTokens = [];
      let lastError = null;

      for (const sub of list) {
        const token = typeof sub === 'string' ? sub : sub.token;
        const tokenHash = typeof sub === 'string' ? null : (sub.tokenHash || sub.id);
        if (!token) continue;

        const res = await fetchImpl(endpoint, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            message: {
              token,
              notification: {
                title: notification.title,
                body: notification.body
              },
              data: {
                relatedModule: String(data.relatedModule || 'quizzes'),
                category: String(data.category || 'QUIZ_DEADLINE_REMINDER'),
                dedupeKey: String(data.dedupeKey || '')
              },
              webpush: {
                headers: { Urgency: 'high', TTL: '3600' },
                fcm_options: { link: '/#/quizzes' }
              }
            }
          })
        });

        if (res.ok) {
          sentCount++;
          continue;
        }

        const errText = await res.text().catch(() => '');
        lastError = `FCM HTTP ${res.status}`;
        const isInvalid = res.status === 404 ||
          errText.includes('UNREGISTERED') ||
          errText.includes('INVALID_ARGUMENT');
        if (isInvalid && tokenHash) {
          invalidTokens.push(tokenHash);
          if (typeof onInvalidToken === 'function') {
            await onInvalidToken(tokenHash, 'UNREGISTERED');
          }
        }
      }

      return {
        ok: sentCount > 0,
        attempts: 1,
        sentCount,
        invalidTokens,
        error: sentCount > 0 ? null : (lastError || 'All push deliveries failed')
      };
    }
  };
}

// ============================================================
// Core Workflows (Dependency-Injected for Real & Mock Testing)
// ============================================================

export async function processQuizDeadlineReminders({
  store,
  fcmSender = null,
  nowMs = Date.now(),
  pageSize = 50,
  batchSize = DEFAULT_BATCH_SIZE,
  subrequestBudget = DEFAULT_SUBREQUEST_BUDGET
}) {
  const stats = {
    quizzesScanned: 0,
    quizzesSkippedWindowDone: 0,
    quizzesDeferred: 0,
    batchesProcessed: 0,
    eligibleStudentsChecked: 0,
    skippedSubmitted: 0,
    skippedDuplicate: 0,
    skippedNoWindow: 0,
    skippedExpired: 0,
    notificationsCreated: 0,
    pushSent: 0,
    pushFailed: 0,
    invalidTokensDeactivated: 0,
    subrequestsUsed: 0,
    budgetExhausted: false,
    skippedLeaseHeld: false
  };

  if (typeof store.acquireCronLease === 'function') {
    stats.subrequestsUsed += 2;
    const acquired = await store.acquireCronLease('quiz_reminders', 9 * 60 * 1000, nowMs);
    if (!acquired) {
      stats.skippedLeaseHeld = true;
      return stats;
    }
  }

  try {
    const horizonMs = nowMs + 48 * 60 * 60 * 1000 + 15 * 60 * 1000;
    stats.subrequestsUsed += 1;
    const quizzes = await store.queryUpcomingPublishedQuizzes({ nowMs, horizonMs, pageSize });

    for (const quiz of quizzes) {
      stats.quizzesScanned++;

      if (nowMs >= Number(quiz.deadlineEpochMs) || quiz.status !== 'PUBLISHED') {
        stats.skippedExpired++;
        continue;
      }

      // 1) Filter reminder window FIRST before loading any enrolled students
      const win = selectDueReminderWindow(quiz, nowMs);
      if (!win) {
        stats.skippedNoWindow++;
        continue;
      }

      const deadlineVersion = Number(quiz.deadlineVersion) || 1;
      if (quiz.lastReminderWindowProcessed === win.key &&
          Number(quiz.lastReminderDeadlineVersion) === deadlineVersion) {
        stats.quizzesSkippedWindowDone++;
        continue;
      }

      // Check resumable cursor state for this quiz + window
      let startAfterEmail = null;
      let priorProcessed = 0;
      if (typeof store.getReminderCursor === 'function') {
        stats.subrequestsUsed += 1;
        const cursor = await store.getReminderCursor(quiz.quizId, win.key);
        if (cursor && Number(cursor.deadlineVersion) === deadlineVersion) {
          if (cursor.status === 'DONE') {
            stats.quizzesSkippedWindowDone++;
            continue;
          }
          startAfterEmail = cursor.lastEmail || null;
          priorProcessed = Number(cursor.processedCount) || 0;
        }
      }

      // Stop cleanly if subrequest budget is exhausted; cursor remains intact for next tick
      if (stats.subrequestsUsed + 2 >= subrequestBudget) {
        stats.budgetExhausted = true;
        stats.quizzesDeferred++;
        break;
      }

      // 2) Fetch ONLY one bounded page starting after the persisted cursor
      stats.subrequestsUsed += 1;
      const students = await store.queryEligibleStudents({
        department: quiz.department,
        semester: Number(quiz.semester),
        programme: quiz.programme,
        section: quiz.section,
        pageSize: batchSize,
        startAfterEmail
      });

      stats.batchesProcessed++;
      const deadlineText = quiz.deadlineIstDisplay || formatDeadlineIst(quiz.deadlineEpochMs);
      let lastEmail = startAfterEmail;
      let processedInBatch = 0;
      let stoppedEarlyForBudget = false;

      for (const stu of students) {
        // Reserve 5 subrequests per student (hasSubmission + commit + tokens + FCM + status)
        if (stats.subrequestsUsed + 5 > subrequestBudget) {
          stats.budgetExhausted = true;
          stats.quizzesDeferred++;
          stoppedEarlyForBudget = true;
          break;
        }

        const stuEmail = String(stu && stu.email ? stu.email : '').toLowerCase().trim();
        lastEmail = stuEmail || lastEmail;
        processedInBatch++;

        if (!stu || !stu.uid || !isStudentEligibleForQuiz(stu, quiz)) continue;
        stats.eligibleStudentsChecked++;

        // 3) Recheck submission status immediately before sending reminder
        stats.subrequestsUsed += 1;
        const submissionId = `${quiz.quizId}_${stu.uid}`;
        if (await store.hasSubmission(submissionId)) {
          stats.skippedSubmitted++;
          continue;
        }

        const notifId = `quiz-rem-${quiz.quizId}-${stu.uid}-${win.key}`;
        const notifDoc = {
          id: notifId,
          category: 'QUIZ_DEADLINE_REMINDER',
          recipientUid: stu.uid,
          recipientEmail: stuEmail,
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
          deadlineVersion,
          windowKey: win.key,
          relatedModule: 'quizzes',
          createdAt: new Date(nowMs).toISOString(),
          isRead: false,
          pushStatus: 'PENDING',
          pushAttempts: 0,
          pushSentAt: null,
          nextPushRetryAtMs: null,
          pushError: null
        };

        stats.subrequestsUsed += 1;
        const created = await store.createNotificationIfAbsent(notifId, notifDoc);
        if (!created) {
          stats.skippedDuplicate++;
          continue;
        }
        stats.notificationsCreated++;

        if (fcmSender) {
          const pushUsed = await deliverPushWithTracking({ store, fcmSender, notifId, uid: stu.uid, nowMs, stats });
          stats.subrequestsUsed += pushUsed;
        }
      }

      const isBatchComplete = !stoppedEarlyForBudget && students.length < batchSize;
      if (typeof store.saveReminderCursor === 'function') {
        stats.subrequestsUsed += 1;
        await store.saveReminderCursor(quiz.quizId, win.key, {
          quizId: quiz.quizId,
          windowKey: win.key,
          deadlineVersion,
          lastEmail: isBatchComplete ? null : lastEmail,
          processedCount: priorProcessed + processedInBatch,
          status: isBatchComplete ? 'DONE' : 'IN_PROGRESS',
          updatedAtMs: nowMs
        });
      }

      // ONLY mark reminder window complete once ALL batches finish
      if (isBatchComplete && typeof store.markQuizReminderWindowProcessed === 'function') {
        stats.subrequestsUsed += 1;
        await store.markQuizReminderWindowProcessed(quiz.quizId, win.key, deadlineVersion, nowMs);
      }

      if (stoppedEarlyForBudget) break;
    }

    return stats;
  } finally {
    if (typeof store.releaseCronLease === 'function') {
      await store.releaseCronLease('quiz_reminders');
    }
  }
}

async function deliverPushWithTracking({ store, fcmSender, notifId, uid, nowMs, stats, attempt = 1 }) {
  let used = 0;
  try {
    used += 1;
    const subs = typeof store.getActivePushSubscriptions === 'function'
      ? await store.getActivePushSubscriptions(uid)
      : (typeof store.getActivePushTokens === 'function' ? await store.getActivePushTokens(uid) : []);

    if (!subs || subs.length === 0) {
      used += 1;
      await store.updateNotificationPushStatus(notifId, {
        pushStatus: 'SKIPPED',
        pushAttempts: attempt,
        pushError: 'No active push subscription'
      });
      return used;
    }

    used += subs.length; // FCM HTTP v1 sends 1 request per token
    const res = await fcmSender.sendGenericQuizReminder({
      subscriptions: subs,
      tokens: subs,
      notification: {
        title: 'CampusOne Quiz Reminder',
        body: 'You have an upcoming quiz deadline. Sign in to view details.'
      },
      data: {
        relatedModule: 'quizzes',
        category: 'QUIZ_DEADLINE_REMINDER',
        dedupeKey: notifId
      },
      onInvalidToken: async (tokenHash, reason) => {
        if (typeof store.deactivatePushToken === 'function') {
          used += 1;
          await store.deactivatePushToken(tokenHash, reason);
          stats.invalidTokensDeactivated++;
        }
      }
    });

    used += 1;
    if (res && res.ok) {
      await store.updateNotificationPushStatus(notifId, {
        pushStatus: 'SENT',
        pushAttempts: attempt,
        pushSentAt: new Date(nowMs).toISOString(),
        nextPushRetryAtMs: null,
        pushError: null
      });
      stats.pushSent++;
    } else {
      const retryBackoffMs = Math.min(60 * 60 * 1000, Math.pow(2, attempt) * 5 * 60 * 1000);
      await store.updateNotificationPushStatus(notifId, {
        pushStatus: 'FAILED',
        pushAttempts: attempt,
        nextPushRetryAtMs: attempt < MAX_PUSH_ATTEMPTS ? nowMs + retryBackoffMs : null,
        pushError: (res && res.error) || 'FCM delivery failed'
      });
      stats.pushFailed++;
    }
  } catch (err) {
    used += 1;
    await store.updateNotificationPushStatus(notifId, {
      pushStatus: 'FAILED',
      pushAttempts: attempt,
      pushError: err && err.message ? err.message : 'Push dispatch error'
    });
    stats.pushFailed++;
  }
  return used;
}

/**
 * Separate Resumable Push Queue Processor:
 * Drains PENDING quiz reminder notifications within Cloudflare Free-plan's 50-subrequest budget.
 * Note: FCM HTTP v1 sends 1 HTTP POST per device token (no arbitrary-token multicast).
 */
export async function processQueuedQuizPushes({
  store,
  fcmSender,
  nowMs = Date.now(),
  maxNotifications = 10,
  subrequestBudget = DEFAULT_SUBREQUEST_BUDGET
}) {
  const stats = {
    scanned: 0,
    pushSent: 0,
    pushFailed: 0,
    pushSkipped: 0,
    invalidTokensDeactivated: 0,
    subrequestsUsed: 0,
    budgetExhausted: false
  };
  if (!fcmSender || typeof store.queryPendingPushNotifications !== 'function') return stats;

  stats.subrequestsUsed += 1;
  const pending = await store.queryPendingPushNotifications({ limit: maxNotifications, nowMs });

  for (const notif of pending) {
    if (stats.subrequestsUsed + 4 > subrequestBudget) {
      stats.budgetExhausted = true;
      break;
    }
    stats.scanned++;
    const notifId = notif.id;
    const uid = notif.recipientUid;
    if (!notifId || !uid) continue;

    // Suppress push if quiz already expired or student already submitted
    if (notif.deadlineEpochMs && nowMs >= Number(notif.deadlineEpochMs)) {
      stats.subrequestsUsed += 1;
      await store.updateNotificationPushStatus(notifId, { pushStatus: 'SKIPPED', pushError: 'Quiz expired' });
      stats.pushSkipped++;
      continue;
    }
    if (notif.quizId && typeof store.hasSubmission === 'function') {
      stats.subrequestsUsed += 1;
      if (await store.hasSubmission(`${notif.quizId}_${uid}`)) {
        stats.subrequestsUsed += 1;
        await store.updateNotificationPushStatus(notifId, { pushStatus: 'SKIPPED', pushError: 'Already submitted' });
        stats.pushSkipped++;
        continue;
      }
    }

    const used = await deliverPushWithTracking({
      store,
      fcmSender,
      notifId,
      uid,
      nowMs,
      stats,
      attempt: (Number(notif.pushAttempts) || 0) + 1
    });
    stats.subrequestsUsed += used;
  }

  return stats;
}

/**
 * Phase B Library Return Reminder Scheduler (runs on 30 18 * * * UTC = 00:00 Asia/Kolkata):
 * - Preserves 15-day borrowing period, Day 13 / Day 14 / Day 15 reminders, and ₹2/overdue-day fine.
 * - Skips returned books; handles reissued books via reissueCount in deterministic doc ID.
 * - Automatic semester promotion remains ON HOLD pending official ATKT/backlog policy.
 */
export async function processLibraryReturnReminders({ store, nowMs = Date.now(), pageSize = 200 }) {
  const FINE_PER_DAY_INR = 2;
  const stats = {
    scanned: 0,
    skippedReturned: 0,
    skippedNoReminderDay: 0,
    skippedDuplicate: 0,
    remindersCreated: 0,
    overdueWithFines: 0
  };

  const todayIst = getIstDateKey(nowMs);
  const todayUtcMid = Date.parse(`${todayIst}T00:00:00.000Z`);
  const txList = await store.queryActiveLibraryTransactions({ limit: pageSize });

  for (const tx of txList) {
    stats.scanned++;
    const status = String(tx.status || '').toUpperCase();
    if (status === 'RETURNED' || tx.returnDate) {
      stats.skippedReturned++;
      continue;
    }

    const dueRaw = tx.dueDate || tx.returnDueDate;
    if (!dueRaw) {
      stats.skippedNoReminderDay++;
      continue;
    }
    const dueIso = String(dueRaw).slice(0, 10);
    const dueUtcMid = Date.parse(`${dueIso}T00:00:00.000Z`);
    if (!Number.isFinite(dueUtcMid)) {
      stats.skippedNoReminderDay++;
      continue;
    }

    const daysUntilDue = Math.round((dueUtcMid - todayUtcMid) / 86400000);
    const reissueCount = Number(tx.reissueCount) || 0;
    const txId = tx.id || tx.transactionId;
    const memberEmail = String(tx.memberEmail || tx.studentEmail || '').toLowerCase().trim();
    const memberUid = String(tx.memberUid || tx.studentUid || memberEmail).trim();
    if (!txId || !memberUid) continue;

    let dayKey = null;
    let title = '';
    let message = '';
    let fineAmount = 0;

    if (daysUntilDue === 2) {
      dayKey = 'day13';
      title = 'Library Return Reminder (Day 13)';
      message = `Reminder: "${tx.bookTitle || 'Borrowed Book'}" is due in 2 days (${dueIso}).`;
    } else if (daysUntilDue === 1) {
      dayKey = 'day14';
      title = 'Library Return Reminder (Day 14)';
      message = `Reminder: "${tx.bookTitle || 'Borrowed Book'}" is due tomorrow (${dueIso}).`;
    } else if (daysUntilDue === 0) {
      dayKey = 'day15';
      title = 'Library Book Due Today (Day 15)';
      message = `Final reminder: "${tx.bookTitle || 'Borrowed Book'}" is due today (${dueIso}). Overdue fine is ₹${FINE_PER_DAY_INR}/day.`;
    } else if (daysUntilDue < 0) {
      const overdueDays = Math.abs(daysUntilDue);
      fineAmount = overdueDays * FINE_PER_DAY_INR;
      dayKey = `overdue-d${overdueDays}`;
      title = `Library Book Overdue (${overdueDays} day${overdueDays > 1 ? 's' : ''})`;
      message = `"${tx.bookTitle || 'Borrowed Book'}" is overdue by ${overdueDays} day(s). Accrued fine: ₹${fineAmount} (₹${FINE_PER_DAY_INR}/day).`;
      stats.overdueWithFines++;
    } else {
      stats.skippedNoReminderDay++;
      continue;
    }

    // Deterministic ID includes reissueCount so reissued books get fresh reminders for their new due date
    const notifId = `lib-rem-${txId}-r${reissueCount}-${dayKey}`;
    const doc = {
      id: notifId,
      category: 'LIBRARY_REMINDER_FINE',
      recipientUid: memberUid,
      recipientEmail: memberEmail,
      recipientId: memberUid,
      recipientRole: 'STUDENT',
      title,
      message,
      transactionId: txId,
      bookTitle: tx.bookTitle || '',
      dueDate: dueIso,
      reissueCount,
      fineAmount,
      fineRatePerDay: FINE_PER_DAY_INR,
      relatedModule: 'library',
      createdAt: new Date(nowMs).toISOString(),
      isRead: false,
      pushStatus: 'PENDING',
      pushAttempts: 0
    };

    const created = await store.createNotificationIfAbsent(notifId, doc);
    if (created) stats.remindersCreated++;
    else stats.skippedDuplicate++;
  }

  return stats;
}

/**
 * Pending Grade Recovery Engine:
 * Grades valid pre-deadline SUBMITTED_PENDING_GRADE submissions even after deadline,
 * while strictly preserving the original authoritative submittedAt timestamp.
 */
/**
 * Server-compatible, bounded, deterministically paginated, atomic & idempotent
 * reconciliation of expired 48-hour READY library reservations (P64A-011).
 * Never imports client services; isolates malformed docs so queues cannot starve.
 */
export async function reconcileExpiredReservations({
  store,
  nowMs = Date.now(),
  pageSize = 50,
  maxPages = 10,
  maxRetries = 3
}) {
  const safePageSize = Math.max(1, Math.min(100, Math.floor(Number(pageSize) || 50)));
  const safeMaxPages = Math.max(1, Math.min(20, Math.floor(Number(maxPages) || 10)));
  const safeRetries = Math.max(1, Math.min(5, Math.floor(Number(maxRetries) || 3)));
  const stats = {
    scanned: 0,
    expired: 0,
    skippedUnexpired: 0,
    skippedMalformed: 0,
    skippedConflict: 0,
    failed: 0,
    pagesScanned: 0,
    truncated: false
  };
  if (!store || typeof store.queryReadyReservations !== 'function' || typeof store.expireReadyReservationAtomic !== 'function') {
    return stats;
  }

  let cursorId = null;
  for (let page = 0; page < safeMaxPages; page++) {
    const rows = await store.queryReadyReservations({ pageSize: safePageSize, startAfterDocId: cursorId });
    stats.pagesScanned++;
    if (!Array.isArray(rows) || rows.length === 0) break;

    for (const row of rows) {
      stats.scanned++;
      const resId = row && (row.id || '');
      const data = row && row.data ? row.data : row;
      if (!resId || !data || typeof data !== 'object') {
        stats.skippedMalformed++;
        continue;
      }
      const status = String(data.status || '').toUpperCase();
      if (status !== 'READY') continue;

      const rawExp = data.readyExpiresAt;
      const expMs = (typeof rawExp === 'number' && Number.isFinite(rawExp))
        ? rawExp
        : (typeof rawExp === 'string' && rawExp.trim() ? Date.parse(rawExp) : NaN);
      if (!Number.isFinite(expMs)) {
        stats.skippedMalformed++;
        continue;
      }
      if (nowMs < expMs) {
        stats.skippedUnexpired++;
        continue;
      }

      let settled = false;
      for (let attempt = 0; attempt < safeRetries; attempt++) {
        try {
          const outcome = await store.expireReadyReservationAtomic({
            reservationId: resId,
            nowMs,
            reason: '48-hour collection window elapsed'
          });
          const code = outcome && outcome.outcome ? outcome.outcome : 'failed';
          if (code === 'expired') {
            stats.expired++;
            settled = true;
            break;
          }
          if (code === 'skipped_unexpired') {
            stats.skippedUnexpired++;
            settled = true;
            break;
          }
          if (code === 'skipped_malformed') {
            stats.skippedMalformed++;
            settled = true;
            break;
          }
          if (code === 'skipped_status' || code === 'skipped_missing') {
            settled = true;
            break;
          }
          if (code !== 'conflict') {
            stats.failed++;
            settled = true;
            break;
          }
        } catch (err) {
          console.warn('[CampusOne Scheduler] Reservation expiry error:', err && err.message ? err.message : 'unknown');
          stats.failed++;
          settled = true;
          break;
        }
      }
      if (!settled) stats.skippedConflict++;
    }

    if (rows.length < safePageSize) break;
    cursorId = rows[rows.length - 1].id || null;
    if (!cursorId) break;
    if (page === safeMaxPages - 1) stats.truncated = true;
  }

  return stats;
}

export async function processPendingSubmissions({ store, nowMs = Date.now(), pageSize = 50 }) {
  const stats = { scanned: 0, graded: 0, errored: 0, rejectedLate: 0 };
  const pending = await store.queryPendingSubmissions({ pageSize });

  for (const sub of pending) {
    stats.scanned++;
    const subId = sub.id || sub.submissionId || `${sub.quizId}_${sub.studentUid}`;
    try {
      const quiz = await store.getQuiz(sub.quizId);
      if (!quiz) {
        await store.updateSubmissionGrade(subId, {
          gradingStatus: 'ERROR',
          gradingError: `Quiz ${sub.quizId} not found.`
        });
        stats.errored++;
        continue;
      }

      const submittedMs = typeof sub.submittedAt === 'number'
        ? sub.submittedAt
        : (sub.submittedAtEpochMs ? Number(sub.submittedAtEpochMs) : Date.parse(String(sub.submittedAt || '')));

      if (!Number.isFinite(submittedMs) || submittedMs >= Number(quiz.deadlineEpochMs)) {
        await store.updateSubmissionGrade(subId, {
          status: 'INVALID_LATE',
          gradingStatus: 'REJECTED_LATE',
          gradingError: 'Submission timestamp is missing or at/after authoritative deadline.'
        });
        stats.rejectedLate++;
        continue;
      }

      const keyDoc = await store.getQuizAnswerKey(sub.quizId);
      if (!keyDoc) {
        await store.updateSubmissionGrade(subId, {
          gradingStatus: 'ERROR',
          gradingError: 'Protected answer key missing for quiz.'
        });
        stats.errored++;
        continue;
      }

      const grading = calculateQuizScore(quiz.questions, keyDoc, sub.answers || {});
      await store.updateSubmissionGrade(subId, {
        // NOTE: NEVER overwrite sub.submittedAt!
        status: 'GRADED',
        gradingStatus: 'GRADED',
        gradingError: null,
        score: grading.score,
        totalMarks: grading.totalMarks,
        percentage: grading.percentage,
        passed: grading.passed,
        correctCount: grading.correctCount,
        wrongCount: grading.wrongCount,
        unansweredCount: grading.unansweredCount,
        gradedAt: new Date(nowMs).toISOString(),
        gradedBy: 'campusone-trusted-worker-recovery',
        remindersCancelled: true
      });
      await store.cancelRemindersForStudentQuiz(sub.quizId, sub.studentUid, new Date(nowMs).toISOString());
      await store.markQuizHasSubmission(sub.quizId);
      stats.graded++;
    } catch (err) {
      await store.updateSubmissionGrade(subId, {
        gradingStatus: 'ERROR',
        gradingError: err && err.message ? err.message : 'Unexpected grading error'
      }).catch(() => {});
      stats.errored++;
    }
  }

  return stats;
}

/**
 * Trusted Quiz Submission & Server-Side Grading Handler.
 * Never trusts UID, email, role, score, or eligibility from request body.
 */
function parseAuthoritativeEpochMs(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 && value <= 8.64e15 ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || !/^\d+$/.test(trimmed)) return null;
    const n = Number(trimmed);
    return Number.isFinite(n) && n > 0 && n <= 8.64e15 ? n : null;
  }
  return null;
}

export async function handleQuizSubmission({ store, authUser, quizId, answers, nowMs = Date.now() }) {
  if (!authUser || !authUser.uid || !authUser.email) {
    return { status: 401, body: { error: 'Authentication required.' } };
  }
  const email = String(authUser.email).toLowerCase().trim();
  const uid = String(authUser.uid).trim();

  if (!quizId || typeof quizId !== 'string') {
    return { status: 400, body: { error: 'Valid quizId is required.' } };
  }
  const answerCheck = validateAnswerStructure(answers);
  if (!answerCheck.ok) {
    return { status: 400, body: { error: answerCheck.error } };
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

  const quizDeadlineMs = parseAuthoritativeEpochMs(quiz.deadlineEpochMs);
  if (quizDeadlineMs === null) {
    return { status: 400, body: { error: 'Quiz deadline configuration is missing or invalid.' } };
  }
  if (nowMs >= quizDeadlineMs) {
    return { status: 403, body: { error: 'QUIZ IS OVER' } };
  }

  const submissionId = `${quizId}_${uid}`;
  if (await store.hasSubmission(submissionId)) {
    return { status: 409, body: { error: 'Duplicate submission blocked. One attempt per student.' } };
  }

  const answerKeyDoc = await store.getQuizAnswerKey(quizId);
  if (!answerKeyDoc) {
    return { status: 500, body: { error: 'Protected answer key missing for quiz.' } };
  }

  const grading = calculateQuizScore(quiz.questions, answerKeyDoc, answerCheck.clean);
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
    quizDeadlineEpochMs: quizDeadlineMs,
    answers: answerCheck.clean,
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

  const created = await store.createSubmissionIfAbsent(submissionId, submissionDoc);
  if (!created) {
    return { status: 409, body: { error: 'Duplicate submission blocked.' } };
  }

  await store.cancelRemindersForStudentQuiz(quizId, uid, nowIso);
  await store.markQuizHasSubmission(quizId);

  if (typeof store.markQuizAttemptFinalized === 'function') {
    await store.markQuizAttemptFinalized(submissionId, {
      status: 'FINALIZED',
      finalizedAt: nowIso,
      finalizationMode: 'MANUAL_SUBMIT',
      submissionId
    }).catch(() => {});
  }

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

/**
 * Trusted Quiz Attempt Start Handler (F09).
 * Establishes server-authoritative startedAtEpochMs and effectiveDeadlineEpochMs.
 */
export async function handleQuizAttemptStart({ store, authUser, quizId, nowMs = Date.now() }) {
  if (!authUser || !authUser.uid || !authUser.email) {
    return { status: 401, body: { error: 'Authentication required.' } };
  }
  const email = String(authUser.email).toLowerCase().trim();
  const uid = String(authUser.uid).trim();
  if (!quizId || typeof quizId !== 'string') {
    return { status: 400, body: { error: 'Valid quizId is required.' } };
  }

  const student = await store.getStudentByEmail(email);
  if (!student || student.status !== 'ACTIVE' || student.role !== 'STUDENT') {
    return { status: 403, body: { error: 'Only active students may start quizzes.' } };
  }
  const quiz = await store.getQuiz(quizId);
  if (!quiz) return { status: 404, body: { error: 'Quiz not found.' } };
  if (quiz.status !== 'PUBLISHED') return { status: 403, body: { error: 'Quiz is not published or has been cancelled.' } };
  if (!isStudentEligibleForQuiz(student, quiz)) return { status: 403, body: { error: 'You are not eligible for this quiz.' } };

  const attemptId = `${quizId}_${uid}`;
  if (await store.hasSubmission(attemptId)) {
    return { status: 409, body: { error: 'You have already submitted this quiz.' } };
  }

  const existing = await store.getQuizAttempt(attemptId);
  if (existing) {
    return {
      status: 200,
      body: {
        attemptId,
        quizId,
        status: existing.status,
        startedAtEpochMs: Number(existing.startedAtEpochMs),
        effectiveDeadlineEpochMs: Number(existing.effectiveDeadlineEpochMs),
        draftAnswers: existing.draftAnswers || {},
        serverEpochMs: nowMs
      }
    };
  }

  const quizDeadlineMs = parseAuthoritativeEpochMs(quiz.deadlineEpochMs);
  if (quizDeadlineMs === null) {
    return { status: 400, body: { error: 'Quiz deadline configuration is missing or invalid.' } };
  }
  if (nowMs >= quizDeadlineMs) {
    return { status: 403, body: { error: 'QUIZ IS OVER' } };
  }
  const durationMs = Math.max(1, Number(quiz.durationMinutes) || 30) * 60 * 1000;
  const effectiveDeadlineEpochMs = Math.min(nowMs + durationMs, quizDeadlineMs);
  const nowIso = new Date(nowMs).toISOString();

  const doc = {
    attemptId,
    quizId,
    quizVersion: Number(quiz.version) || 1,
    studentUid: uid,
    studentEmail: email,
    studentName: String(student.name || email),
    department: String(student.department || ''),
    semester: Number(student.semester || 0),
    section: String(student.section || ''),
    programme: String(student.programme || ''),
    startedAtEpochMs: nowMs,
    durationMinutes: Math.max(1, Number(quiz.durationMinutes) || 30),
    quizDeadlineEpochMs: quizDeadlineMs,
    effectiveDeadlineEpochMs,
    draftAnswers: {},
    status: 'IN_PROGRESS',
    createdAt: nowIso,
    updatedAt: nowIso
  };
  await store.createQuizAttemptIfAbsent(attemptId, doc);

  return {
    status: 201,
    body: {
      attemptId,
      quizId,
      status: 'IN_PROGRESS',
      startedAtEpochMs: nowMs,
      effectiveDeadlineEpochMs,
      draftAnswers: {},
      serverEpochMs: nowMs
    }
  };
}

/**
 * Trusted Quiz Draft Persistence Handler (F09).
 * Saves validated answers before effectiveDeadlineEpochMs; never accepts scores/deadlines.
 */
export async function handleQuizDraftSave({ store, authUser, quizId, answers, nowMs = Date.now() }) {
  if (!authUser || !authUser.uid || !authUser.email) {
    return { status: 401, body: { error: 'Authentication required.' } };
  }
  const uid = String(authUser.uid).trim();
  const email = String(authUser.email).toLowerCase().trim();
  if (!quizId || typeof quizId !== 'string') {
    return { status: 400, body: { error: 'Valid quizId is required.' } };
  }
  const answerCheck = validateAnswerStructure(answers);
  if (!answerCheck.ok) return { status: 400, body: { error: answerCheck.error } };

  const attemptId = `${quizId}_${uid}`;
  const attempt = await store.getQuizAttempt(attemptId);
  if (!attempt) return { status: 404, body: { error: 'Quiz attempt not started.' } };
  if (attempt.studentUid !== uid || attempt.studentEmail !== email) {
    return { status: 403, body: { error: 'Attempt ownership mismatch.' } };
  }
  if (attempt.status !== 'IN_PROGRESS') {
    return { status: 409, body: { error: 'Attempt is already finalized.' } };
  }
  const attemptDeadlineMs = parseAuthoritativeEpochMs(attempt.effectiveDeadlineEpochMs);
  if (attemptDeadlineMs === null) {
    return { status: 400, body: { error: 'Attempt deadline configuration is missing or invalid.' } };
  }
  if (nowMs >= attemptDeadlineMs) {
    return { status: 403, body: { error: 'Attempt deadline expired; draft rejected.' } };
  }

  const nowIso = new Date(nowMs).toISOString();
  await store.updateQuizAttemptDraft(attemptId, {
    draftAnswers: answerCheck.clean,
    draftUpdatedAtEpochMs: nowMs,
    updatedAt: nowIso
  });

  return {
    status: 200,
    body: {
      attemptId,
      savedCount: Object.keys(answerCheck.clean).length,
      draftUpdatedAtEpochMs: nowMs,
      effectiveDeadlineEpochMs: Number(attempt.effectiveDeadlineEpochMs)
    }
  };
}

/**
 * Idempotent Background Finalizer for Expired Quiz Attempts (F09).
 * Grades last successfully saved draft answers using protected answer keys.
 */
export async function finalizeExpiredQuizAttempts({
  store,
  nowMs = Date.now(),
  pageSize = 50,
  maxPages = 4,
  retryBackoffMs = 30 * 60 * 1000,
  transientBackoffMs = 5 * 60 * 1000,
  onError = null
}) {
  const stats = {
    scanned: 0,
    finalized: 0,
    alreadySubmitted: 0,
    errors: 0,
    skippedBackoff: 0,
    pagesScanned: 0,
    cursorReset: false,
    retried: 0
  };
  if (typeof store.listExpiredQuizAttempts !== 'function') return stats;

  const logDiag = (category, quizId = null, reason = null) => {
    const entry = {
      event: 'quiz_finalization_error',
      category,
      quizId: quizId ? String(quizId) : null,
      reason: reason ? String(reason).slice(0, 120) : null
    };
    if (typeof onError === 'function') onError(entry);
    else console.error(JSON.stringify(entry));
  };

  const recordRetryMetadata = async (docId, att, category, backoffMs) => {
    if (!docId || typeof store.markQuizAttemptFinalizationError !== 'function') return;
    const prevCount = Number(att && att.finalizationErrorCount) || 0;
    await store.markQuizAttemptFinalizationError(docId, {
      finalizationErrorCount: prevCount + 1,
      lastFinalizationErrorCategory: category,
      lastFinalizationErrorAtEpochMs: nowMs,
      finalizationRetryAfterEpochMs: nowMs + backoffMs
    }).catch(() => {});
  };

  const nowIso = new Date(nowMs).toISOString();
  let startAfter = null;
  if (typeof store.getExpiredAttemptCursor === 'function') {
    const saved = await store.getExpiredAttemptCursor().catch(() => null);
    if (saved && saved.lastDocId && Number.isFinite(Number(saved.lastDeadlineEpochMs))) {
      startAfter = { deadlineEpochMs: Number(saved.lastDeadlineEpochMs), docId: String(saved.lastDocId) };
    }
  }

  let prevPageSig = null;
  let reachedEnd = false;
  const boundedMaxPages = Math.max(1, Number(maxPages) || 1);

  for (let page = 0; page < boundedMaxPages; page++) {
    const expired = await store.listExpiredQuizAttempts(nowMs, pageSize, startAfter);
    stats.pagesScanned++;
    if (!Array.isArray(expired) || expired.length === 0) {
      reachedEnd = true;
      break;
    }

    const pageSig = expired.map(a => String((a && (a.id || a.attemptId)) || '')).join('|');
    if (prevPageSig !== null && pageSig === prevPageSig) {
      // Safeguard if a test double ignores startAfter
      break;
    }
    prevPageSig = pageSig;
    stats.scanned += expired.length;

    for (const att of expired) {
      const docId = att && (att.id || att.attemptId) ? String(att.id || att.attemptId) : '';
      try {
        const retryAfter = Number(att && att.finalizationRetryAfterEpochMs);
        if (Number.isFinite(retryAfter) && retryAfter > nowMs) {
          stats.skippedBackoff++;
          continue;
        }
        if (Number(att && att.finalizationErrorCount) > 0) {
          stats.retried++;
        }
        if (!att || !att.quizId || !att.studentUid || !att.studentEmail) {
          stats.errors++;
          logDiag('MALFORMED_ATTEMPT', att && att.quizId, 'Missing required attempt metadata');
          await recordRetryMetadata(docId, att, 'MALFORMED_ATTEMPT', retryBackoffMs);
          continue;
        }
        const attemptId = att.attemptId || att.id || `${att.quizId}_${att.studentUid}`;
        const submissionId = `${att.quizId}_${att.studentUid}`;
        if (await store.hasSubmission(submissionId)) {
          await store.markQuizAttemptFinalized(attemptId, {
            status: 'FINALIZED',
            finalizedAt: nowIso,
            finalizationMode: 'RECONCILED_EXISTING_SUBMISSION',
            submissionId
          });
          stats.alreadySubmitted++;
          continue;
        }

        const quiz = await store.getQuiz(att.quizId);
        const answerKeyDoc = await store.getQuizAnswerKey(att.quizId);
        if (!quiz || !answerKeyDoc) {
          const cat = !quiz ? 'MISSING_QUIZ' : 'MISSING_ANSWER_KEY';
          stats.errors++;
          logDiag(cat, att.quizId, 'Required quiz record unavailable');
          await recordRetryMetadata(docId, att, cat, retryBackoffMs);
          continue;
        }
        const quizDeadlineMs = parseAuthoritativeEpochMs(quiz.deadlineEpochMs);
        if (quizDeadlineMs === null) {
          stats.errors++;
          logDiag('INVALID_QUIZ_DEADLINE', att.quizId, 'Quiz deadlineEpochMs missing or invalid');
          await recordRetryMetadata(docId, att, 'INVALID_QUIZ_DEADLINE', retryBackoffMs);
          continue;
        }

        const draftAnswers = (att.draftAnswers && typeof att.draftAnswers === 'object') ? att.draftAnswers : {};
        const grading = calculateQuizScore(quiz.questions, answerKeyDoc, draftAnswers);
        const effDeadline = parseAuthoritativeEpochMs(att.effectiveDeadlineEpochMs) ?? nowMs;
        const submissionDoc = {
          submissionId,
          quizId: att.quizId,
          quizTitle: quiz.title || '',
          subjectId: quiz.subjectId || '',
          subjectCode: quiz.subjectCode || '',
          subjectName: quiz.subjectName || '',
          studentUid: att.studentUid,
          studentEmail: att.studentEmail,
          studentName: String(att.studentName || att.studentEmail),
          programme: String(att.programme || ''),
          department: String(att.department || ''),
          semester: Number(att.semester || 0),
          section: String(att.section || ''),
          quizVersion: Number(att.quizVersion || quiz.version || 1),
          quizDeadlineEpochMs: quizDeadlineMs,
          answers: draftAnswers,
          status: 'GRADED',
          gradingStatus: 'GRADED',
          finalizationMode: 'AUTO_EXPIRED_DRAFT',
          score: grading.score,
          totalMarks: grading.totalMarks,
          percentage: grading.percentage,
          passed: grading.passed,
          correctCount: grading.correctCount,
          wrongCount: grading.wrongCount,
          unansweredCount: grading.unansweredCount,
          submittedAt: new Date(effDeadline).toISOString(),
          submittedAtEpochMs: effDeadline,
          gradedAt: nowIso,
          gradedBy: 'campusone-trusted-worker',
          remindersCancelled: true
        };

        const created = await store.createSubmissionIfAbsent(submissionId, submissionDoc);
        if (created) {
          await store.cancelRemindersForStudentQuiz(att.quizId, att.studentUid, nowIso);
          await store.markQuizHasSubmission(att.quizId);
          stats.finalized++;
        } else {
          stats.alreadySubmitted++;
        }

        await store.markQuizAttemptFinalized(attemptId, {
          status: 'FINALIZED',
          finalizedAt: nowIso,
          finalizationMode: created ? 'AUTO_EXPIRED_DRAFT' : 'RECONCILED_EXISTING_SUBMISSION',
          submissionId
        });
      } catch (err) {
        stats.errors++;
        logDiag('FINALIZATION_EXCEPTION', att && att.quizId, err && err.name ? err.name : 'Error');
        await recordRetryMetadata(docId, att, 'FINALIZATION_EXCEPTION', transientBackoffMs);
      }
    }

    const last = expired[expired.length - 1];
    const lastDeadline = Number(last && last.effectiveDeadlineEpochMs);
    const lastDocId = last && (last.id || last.attemptId) ? String(last.id || last.attemptId) : '';
    if (expired.length < pageSize) {
      reachedEnd = true;
      break;
    }
    if (Number.isFinite(lastDeadline) && lastDocId) {
      startAfter = { deadlineEpochMs: lastDeadline, docId: lastDocId };
    } else {
      break;
    }
  }

  if (typeof store.saveExpiredAttemptCursor === 'function') {
    if (reachedEnd) {
      stats.cursorReset = true;
      await store.saveExpiredAttemptCursor({ lastDeadlineEpochMs: null, lastDocId: null, updatedAtMs: nowMs }).catch(() => {});
    } else if (startAfter) {
      await store.saveExpiredAttemptCursor({ lastDeadlineEpochMs: startAfter.deadlineEpochMs, lastDocId: startAfter.docId, updatedAtMs: nowMs }).catch(() => {});
    }
  }

  return stats;
}

// ============================================================
// Trusted Faculty Leave Backend Handlers (Phase A + Phase B)
// Never trusts client duration, department, role, paidDays, or approver fields.
// ============================================================

export function calculateTrustedLeaveDuration({ fromDate, toDate, dayMode = 'FULL_DAY', weeklyHolidayDays = [], officialHolidays = [] }) {
  const validModes = ['FULL_DAY', 'FIRST_HALF', 'SECOND_HALF'];
  if (!validModes.includes(dayMode)) throw new Error(`Invalid dayMode "${dayMode}".`);
  if ((dayMode === 'FIRST_HALF' || dayMode === 'SECOND_HALF') && fromDate !== toDate) {
    throw new Error('Half-day leave must use identical From Date and To Date.');
  }
  const parseMid = (s) => {
    const m = String(s || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) throw new Error(`Invalid date "${s}".`);
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  };
  const start = parseMid(fromDate);
  const end = parseMid(toDate);
  if (end < start) throw new Error('To Date cannot be earlier than From Date.');

  const weeklySet = new Set((Array.isArray(weeklyHolidayDays) ? weeklyHolidayDays : []).map(Number));
  const officialSet = new Set((Array.isArray(officialHolidays) ? officialHolidays : [])
    .filter(h => !h.status || h.status === 'ACTIVE')
    .map(h => String(h.date || h).slice(0, 10)));

  const uniqueExcluded = new Set();
  const workingDates = [];
  let calendarDays = 0;

  for (let ms = start; ms <= end; ms += 86400000) {
    calendarDays++;
    const d = new Date(ms).toISOString().slice(0, 10);
    const dow = new Date(ms).getUTCDay();
    if (weeklySet.has(dow) || officialSet.has(d)) uniqueExcluded.add(d);
    else workingDates.push(d);
  }

  const chargeableDays = (dayMode === 'FIRST_HALF' || dayMode === 'SECOND_HALF')
    ? (workingDates.length === 1 ? 0.5 : 0)
    : workingDates.length;

  return { calendarDays, excludedTotalUnique: uniqueExcluded.size, excludedHolidayDates: Array.from(uniqueExcluded), workingDates, chargeableDays };
}

export async function handleLeaveSubmission({ store, authUser, payload, nowMs = Date.now() }) {
  if (!authUser || !authUser.uid || !authUser.email) {
    return { status: 401, body: { error: 'Authentication required.' } };
  }
  const email = String(authUser.email).toLowerCase().trim();
  const uid = String(authUser.uid).trim();

  const faculty = await store.getFacultyByEmail(email);
  if (!faculty || String(faculty.status || '').toUpperCase() !== 'ACTIVE' || String(faculty.role || '').toUpperCase() !== 'FACULTY') {
    return { status: 403, body: { error: 'Only active faculty members may apply for leave.' } };
  }
  const department = String(faculty.department || '').trim();
  if (!department) return { status: 400, body: { error: 'Faculty profile missing authoritative department.' } };

  const config = await store.getLeaveWorkflowConfig();
  if (!config || !Array.isArray(config.weeklyHolidayDays)) {
    return { status: 412, body: { error: 'Configuration required: institutional working days not configured.' } };
  }

  const leaveType = String((payload && payload.leaveType) || '').toUpperCase().trim();
  const policy = await store.getLeavePolicy(leaveType);
  if (!policy || policy.status !== 'ACTIVE') {
    return { status: 400, body: { error: `Leave policy "${leaveType}" is not configured or inactive.` } };
  }

  const dayMode = (payload && payload.dayMode) || 'FULL_DAY';
  if (dayMode !== 'FULL_DAY' && !policy.allowHalfDay) {
    return { status: 400, body: { error: `Half-day leave is not enabled for ${leaveType}.` } };
  }

  let duration;
  try {
    const holidays = await store.getOfficialHolidays();
    duration = calculateTrustedLeaveDuration({
      fromDate: payload.fromDate,
      toDate: payload.toDate,
      dayMode,
      weeklyHolidayDays: config.weeklyHolidayDays,
      officialHolidays: holidays
    });
  } catch (err) {
    return { status: 400, body: { error: err.message } };
  }
  if (duration.chargeableDays <= 0) {
    return { status: 400, body: { error: 'Date range contains zero chargeable working days.' } };
  }

  const reason = String((payload && payload.reason) || '').trim();
  if (reason.length < 3) return { status: 400, body: { error: 'Reason for leave is required.' } };

  const periodKey = String((payload && payload.periodKey) || '2026-27');
  if (policy.isPaid) {
    const bal = await store.getLeaveBalance(`${uid}_${periodKey}`);
    const rem = bal && bal.categories && bal.categories[leaveType] ? Number(bal.categories[leaveType].remaining) : 0;
    if (!policy.allowNegativeBalance && rem < duration.chargeableDays) {
      return { status: 409, body: { error: `Insufficient ${leaveType} balance (${rem} available, ${duration.chargeableDays} requested).` } };
    }
  }

  const approver = await store.resolveFirstLeaveApprover(uid, department);
  if (!approver) {
    return { status: 412, body: { error: `No eligible HOD/alternate HOD assigned for ${department}.` } };
  }

  const slot = dayMode === 'FIRST_HALF' ? 'FIRST_HALF' : (dayMode === 'SECOND_HALF' ? 'SECOND_HALF' : 'FULL');
  const appId = `LV_${nowMs}_${uid.slice(0, 6)}`;
  const reserved = await store.reserveLeaveDatesIfAbsent({ uid, department, appId, workingDates: duration.workingDates, slot });
  if (!reserved) {
    return { status: 409, body: { error: 'Overlapping leave application exists for one or more requested dates.' } };
  }

  const appDoc = {
    applicationId: appId,
    applicantUid: uid,
    applicantEmail: email,
    employeeId: String(faculty.employeeId || ''),
    department,
    assignedHodUid: approver.facultyUid,
    assignedHodEmail: approver.facultyEmail,
    assignedHodType: approver.type,
    leaveType,
    policyVersion: Number(policy.version) || 1,
    isPaidLeave: Boolean(policy.isPaid),
    fromDate: payload.fromDate,
    toDate: payload.toDate,
    dayMode,
    periodKey,
    calendarDays: duration.calendarDays,
    excludedHolidayDates: duration.excludedHolidayDates,
    chargeableDays: duration.chargeableDays,
    workingDates: duration.workingDates,
    paidDays: policy.isPaid ? duration.chargeableDays : 0,
    unpaidDays: policy.isPaid ? 0 : duration.chargeableDays,
    reason,
    status: 'PENDING_HOD_APPROVAL',
    finalApproverRole: config.finalApproverRole === 'FINANCE_OFFICER' ? 'FINANCE_OFFICER' : 'ADMIN',
    balanceDeducted: false,
    submittedAt: new Date(nowMs).toISOString(),
    updatedAt: new Date(nowMs).toISOString()
  };

  await store.createLeaveApplication(appId, appDoc);
  return { status: 201, body: appDoc };
}

export async function handleLeaveDecision({ store, authUser, appId, decision, remarks = '', nowMs = Date.now() }) {
  if (!authUser || !authUser.uid || !authUser.email) {
    return { status: 401, body: { error: 'Authentication required.' } };
  }
  const uid = String(authUser.uid).trim();
  const isApprove = decision === 'APPROVE';
  if (!isApprove && String(remarks || '').trim().length < 3) {
    return { status: 400, body: { error: 'Rejection reason (min 3 characters) is mandatory.' } };
  }

  const app = await store.getLeaveApplication(appId);
  if (!app) return { status: 404, body: { error: 'Leave application not found.' } };
  if (app.applicantUid === uid) return { status: 403, body: { error: 'Self-approval is strictly prohibited.' } };

  const nowIso = new Date(nowMs).toISOString();
  if (app.status === 'PENDING_HOD_APPROVAL') {
    const allowed = await store.isAuthorizedLevel1LeaveApprover(uid, app);
    if (!allowed) return { status: 403, body: { error: 'Not authorized as HOD or specifically assigned alternate HOD.' } };
    const newStatus = isApprove ? 'PENDING_PRINCIPAL_DEAN_APPROVAL' : 'REJECTED';
    await store.applyLeaveTransition(appId, { status: newStatus, hodDecisionByUid: uid, hodRemarks: remarks, updatedAt: nowIso, ...(isApprove ? {} : { rejectionReason: remarks }) });
    return { status: 200, body: { applicationId: appId, status: newStatus } };
  }

  if (app.status === 'PENDING_PRINCIPAL_DEAN_APPROVAL') {
    const l2Role = await store.getLevel2LeaveDesignation(uid);
    if (!l2Role) return { status: 403, body: { error: 'Not authorized as Principal or Dean.' } };
    const newStatus = isApprove ? 'PENDING_FINAL_PROCESSING' : 'REJECTED';
    await store.applyLeaveTransition(appId, { status: newStatus, level2ApproverUid: uid, level2Designation: l2Role, level2Remarks: remarks, updatedAt: nowIso, ...(isApprove ? {} : { rejectionReason: remarks }) });
    return { status: 200, body: { applicationId: appId, status: newStatus, level2Designation: l2Role } };
  }

  if (app.status === 'PENDING_FINAL_PROCESSING') {
    const isFinal = await store.isAuthorizedFinalLeaveApprover(uid, app.finalApproverRole || 'ADMIN');
    if (!isFinal) return { status: 403, body: { error: 'Not authorized for final leave processing.' } };
    if (!isApprove) {
      await store.applyLeaveTransition(appId, { status: 'REJECTED', rejectionReason: remarks, updatedAt: nowIso });
      return { status: 200, body: { applicationId: appId, status: 'REJECTED' } };
    }
    if (app.balanceDeducted === true) {
      return { status: 409, body: { error: 'Leave balance already deducted for this application.' } };
    }
    const ledgerId = `${appId}_FINAL_DEDUCTION`;
    await store.finalizeLeaveApprovalAtomic({ appId, app, ledgerId, actorUid: uid, remarks, nowIso });
    return { status: 200, body: { applicationId: appId, status: 'APPROVED', balanceLedgerId: ledgerId, balanceDeducted: true } };
  }

  return { status: 409, body: { error: `Invalid state transition from terminal/unmatched status ${app.status}.` } };
}

// ============================================================
// Cloudflare Worker Entry Points
// ============================================================

export default {
  async scheduled(event, env, ctx) {
    if (!env.FIREBASE_PROJECT_ID || !env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
      console.warn('[CampusOne Scheduler] Missing service-account secrets; skipping scheduled run.');
      return;
    }

    const nowMs = Date.now();
    const cron = event && event.cron ? event.cron : '';

    const accessToken = await getGoogleAccessToken(env);
    const store = createFirestoreRestStore({ projectId: env.FIREBASE_PROJECT_ID, accessToken });
    const fcmSender = createFcmHttpV1Sender({ projectId: env.FIREBASE_PROJECT_ID, accessToken });

    if (cron === '30 18 * * *') {
      const istDate = getIstDateKey(nowMs);
      const [libStats, reservationExpiryStats] = await Promise.all([
        processLibraryReturnReminders({ store, nowMs }),
        reconcileExpiredReservations({ store, nowMs })
      ]);
      console.log(`[CampusOne Scheduler] Daily 00:00 IST (${istDate}) library maintenance:`, JSON.stringify({ libStats, reservationExpiryStats }));
      // Automatic semester promotion remains ON HOLD pending official ATKT/backlog policy.
      return;
    }

    const [reminderStats, pushStats, recoveryStats, expiredAttemptStats, reservationExpiryStats] = await Promise.all([
      processQuizDeadlineReminders({ store, fcmSender: null, nowMs }), // Decoupled batched in-app creation
      processQueuedQuizPushes({ store, fcmSender, nowMs }),             // Resumable FCM HTTP v1 queue
      processPendingSubmissions({ store, nowMs }),
      finalizeExpiredQuizAttempts({ store, nowMs }),                    // Auto-finalize expired saved drafts
      reconcileExpiredReservations({ store, nowMs })                    // Reconcile expired 48h READY library holds
    ]);
    console.log('[CampusOne Scheduler] Cycle complete:', JSON.stringify({ reminderStats, pushStats, recoveryStats, expiredAttemptStats, reservationExpiryStats }));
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

    if ((url.pathname === '/api/quiz/submit' || url.pathname === '/api/quiz/start' || url.pathname === '/api/quiz/draft') && request.method === 'POST') {
      if (!env || !env.FIREBASE_PROJECT_ID || !env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
        return new Response(JSON.stringify({
          error: 'Trusted grading backend secrets are not configured on this Worker.'
        }), { status: 503, headers });
      }

      const authHeader = String(request.headers.get('authorization') || '');
      const match = authHeader.match(/^Bearer\s+(.+)$/i);
      if (!match) {
        return new Response(JSON.stringify({ error: 'Missing Bearer Firebase ID token.' }), { status: 401, headers });
      }

      let authUser;
      try {
        authUser = await verifyFirebaseIdToken(match[1], { projectId: env.FIREBASE_PROJECT_ID });
      } catch (err) {
        return new Response(JSON.stringify({ error: `Invalid authentication token: ${err.message}` }), { status: 401, headers });
      }

      let body = {};
      try {
        body = await request.json();
      } catch (_) {
        return new Response(JSON.stringify({ error: 'Invalid JSON request body.' }), { status: 400, headers });
      }

      try {
        const accessToken = await getGoogleAccessToken(env);
        const store = createFirestoreRestStore({ projectId: env.FIREBASE_PROJECT_ID, accessToken });
        const result = url.pathname === '/api/quiz/start'
          ? await handleQuizAttemptStart({ store, authUser, quizId: body.quizId, nowMs: Date.now() })
          : url.pathname === '/api/quiz/draft'
            ? await handleQuizDraftSave({ store, authUser, quizId: body.quizId, answers: body.answers, nowMs: Date.now() })
            : await handleQuizSubmission({ store, authUser, quizId: body.quizId, answers: body.answers, nowMs: Date.now() });
        return new Response(JSON.stringify(result.body), { status: result.status, headers });
      } catch (err) {
        return new Response(JSON.stringify({ error: `Submission infrastructure error: ${err.message}` }), { status: 503, headers });
      }
    }

    if ((url.pathname === '/api/leave/submit' || url.pathname === '/api/leave/decision') && request.method === 'POST') {
      if (!env || !env.FIREBASE_PROJECT_ID || !env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
        return new Response(JSON.stringify({
          error: 'Trusted leave backend secrets are not configured on this Worker.'
        }), { status: 503, headers });
      }
      const authHeader = String(request.headers.get('authorization') || '');
      const match = authHeader.match(/^Bearer\s+(.+)$/i);
      if (!match) {
        return new Response(JSON.stringify({ error: 'Missing Bearer Firebase ID token.' }), { status: 401, headers });
      }
      let authUser;
      try {
        authUser = await verifyFirebaseIdToken(match[1], { projectId: env.FIREBASE_PROJECT_ID });
      } catch (err) {
        return new Response(JSON.stringify({ error: `Invalid authentication token: ${err.message}` }), { status: 401, headers });
      }

      let body = {};
      try {
        body = await request.json();
      } catch (_) {
        return new Response(JSON.stringify({ error: 'Invalid JSON request body.' }), { status: 400, headers });
      }

      try {
        const accessToken = await getGoogleAccessToken(env);
        const store = createFirestoreRestStore({ projectId: env.FIREBASE_PROJECT_ID, accessToken });
        const result = url.pathname === '/api/leave/submit'
          ? await handleLeaveSubmission({ store, authUser, payload: body, nowMs: Date.now() })
          : await handleLeaveDecision({ store, authUser, appId: body.applicationId, decision: body.decision, remarks: body.remarks, nowMs: Date.now() });
        return new Response(JSON.stringify(result.body), { status: result.status, headers });
      } catch (err) {
        return new Response(JSON.stringify({ error: `Leave backend error: ${err.message}` }), { status: 503, headers });
      }
    }

    return new Response(JSON.stringify({
      service: 'campusone-scheduler',
      status: 'ready-for-approval-not-deployed',
      timezone: QUIZ_TIMEZONE,
      crons: ['30 18 * * *', '*/10 * * * *']
    }), { status: 200, headers });
  }
};
