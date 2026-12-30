/* ==========================================================================
   CAMPUSONE — ISOLATED LOCAL WORKER RUNTIME FOR EMULATOR UAT ONLY
   Listens on http://127.0.0.1:8787
   - Refuses to start unless PROJECT_ID starts with "demo-".
   - Production RS256 verifyFirebaseIdToken() in worker.js is NOT modified.
   - Connects REAL createFirestoreRestStore + handleLeaveSubmission +
     handleLeaveDecision directly to the local Firestore Emulator (8080).
   ========================================================================== */

import http from 'node:http';
import {
  QUIZ_TIMEZONE,
  formatDeadlineIst,
  createFirestoreRestStore,
  handleQuizAttemptStart,
  handleQuizDraftSave,
  handleQuizSubmission,
  finalizeExpiredQuizAttempts,
  handleLeaveSubmission,
  handleLeaveDecision
} from '../cloudflare-worker/campusone-scheduler/worker.js';

const PORT = Number(process.env.UAT_WORKER_PORT || 8787);
const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-campusone';
const FS_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';

if (!PROJECT_ID.startsWith('demo-')) {
  throw new Error(`SECURITY GUARD: uat_local_worker.mjs refuses non-demo project "${PROJECT_ID}".`);
}

const realStore = createFirestoreRestStore({
  projectId: PROJECT_ID,
  accessToken: 'owner',
  apiBaseUrl: `http://${FS_HOST}/v1`
});

// Emulator-only Auth token decoder (strictly isolated from production RS256 verification)
function parseEmulatorJwt(authHeader) {
  const m = String(authHeader || '').match(/^Bearer\s+(.+)$/i);
  if (!m) throw new Error('Missing Bearer token.');
  const parts = m[1].trim().split('.');
  if (parts.length !== 3) throw new Error('Malformed JWT.');
  const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  if (payload.aud !== PROJECT_ID) throw new Error(`Invalid audience "${payload.aud}".`);
  if (!payload.sub || !payload.email) throw new Error('Token missing sub/email.');
  return { uid: String(payload.sub), email: String(payload.email).toLowerCase().trim() };
}

function sendJson(res, status, obj, origin = '*') {
  res.writeHead(status, {
    'content-type': 'application/json',
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type, authorization'
  });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || '*';
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);

  if (req.method === 'OPTIONS') return sendJson(res, 204, {}, origin);
  if (url.pathname === '/health') return sendJson(res, 200, { ok: true, mode: 'emulator-uat-only', projectId: PROJECT_ID }, origin);
  if (url.pathname === '/api/time' && req.method === 'GET') {
    const nowMs = Date.now();
    return sendJson(res, 200, { serverEpochMs: nowMs, timezone: QUIZ_TIMEZONE, istDisplay: formatDeadlineIst(nowMs) }, origin);
  }

  if ((url.pathname === '/api/quiz/start' || url.pathname === '/api/quiz/draft' || url.pathname === '/api/quiz/submit') && req.method === 'POST') {
    let authUser;
    try { authUser = parseEmulatorJwt(req.headers.authorization); } catch (err) { return sendJson(res, 401, { error: err.message }, origin); }
    let raw = '';
    for await (const chunk of req) raw += chunk;
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch (_) { return sendJson(res, 400, { error: 'Invalid JSON body.' }, origin); }
    try {
      const result = url.pathname === '/api/quiz/start'
        ? await handleQuizAttemptStart({ store: realStore, authUser, quizId: body.quizId, nowMs: Date.now() })
        : url.pathname === '/api/quiz/draft'
          ? await handleQuizDraftSave({ store: realStore, authUser, quizId: body.quizId, answers: body.answers, nowMs: Date.now() })
          : await handleQuizSubmission({ store: realStore, authUser, quizId: body.quizId, answers: body.answers, nowMs: Date.now() });
      return sendJson(res, result.status, result.body, origin);
    } catch (err) {
      return sendJson(res, 503, { error: err.message }, origin);
    }
  }

  if (url.pathname === '/api/quiz/finalize-expired' && req.method === 'POST') {
    try {
      const stats = await finalizeExpiredQuizAttempts({ store: realStore, nowMs: Date.now() });
      return sendJson(res, 200, stats, origin);
    } catch (err) {
      return sendJson(res, 503, { error: err.message }, origin);
    }
  }

  if ((url.pathname === '/api/leave/submit' || url.pathname === '/api/leave/decision') && req.method === 'POST') {
    let authUser;
    try {
      authUser = parseEmulatorJwt(req.headers.authorization);
    } catch (err) {
      return sendJson(res, 401, { error: err.message }, origin);
    }

    let raw = '';
    for await (const chunk of req) raw += chunk;
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch (_) { return sendJson(res, 400, { error: 'Invalid JSON body.' }, origin); }

    try {
      const result = url.pathname === '/api/leave/submit'
        ? await handleLeaveSubmission({ store: realStore, authUser, payload: body, nowMs: Date.now() })
        : await handleLeaveDecision({ store: realStore, authUser, appId: body.applicationId, decision: body.decision, remarks: body.remarks, nowMs: Date.now() });
      return sendJson(res, result.status, result.body, origin);
    } catch (err) {
      return sendJson(res, 503, { error: err.message }, origin);
    }
  }

  return sendJson(res, 404, { error: 'Route not found on local UAT worker.' }, origin);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[CampusOne UAT Worker] Running at http://127.0.0.1:${PORT} -> Firestore Emulator http://${FS_HOST} (${PROJECT_ID})`);
});
