// Permanent Phase 6.1 Firestore Emulator Integration Test for P6-004 (Worker Quiz Starvation & Continuation).
// Runs against isolated demo-campusone Firestore Emulator via REAL createFirestoreRestStore().
import assert from 'node:assert/strict'
import {
  createFirestoreRestStore,
  handleQuizAttemptStart,
  handleQuizDraftSave,
  finalizeExpiredQuizAttempts
} from '../cloudflare-worker/campusone-scheduler/worker.js'

const HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080'
const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-campusone'
if (!PROJECT_ID.startsWith('demo-')) throw new Error('Safety guard: demo- project only')
const BASE = `http://${HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents`

function toFsValue(v) {
  if (v === null || v === undefined) return { nullValue: null }
  if (typeof v === 'boolean') return { booleanValue: v }
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }
  if (typeof v === 'string') return { stringValue: v }
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsValue) } }
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, val]) => [k, toFsValue(val)])) } }
}
const toFields = obj => ({ fields: Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, toFsValue(v)])) })

async function seed(col, id, obj) {
  const r = await fetch(`${BASE}/${col}/${encodeURIComponent(id)}`, {
    method: 'PATCH', headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
    body: JSON.stringify(toFields(obj))
  })
  assert.equal(r.ok, true, `seed ${col}/${id}: ${r.status}`)
}

async function del(col, id) {
  await fetch(`${BASE}/${col}/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { authorization: 'Bearer owner' } })
}

async function listCol(col) {
  const r = await fetch(`${BASE}/${col}?pageSize=300`, { headers: { authorization: 'Bearer owner' } })
  const d = await r.json().catch(() => ({}))
  return Array.isArray(d.documents) ? d.documents : []
}

async function getDoc(col, id) {
  const r = await fetch(`${BASE}/${col}/${encodeURIComponent(id)}`, { headers: { authorization: 'Bearer owner' } })
  return { status: r.status, ok: r.ok, body: await r.json().catch(() => ({})) }
}

async function clearQuizCols() {
  for (const col of ['quizAttempts', 'quizSubmissions', 'quizzes', 'quizAnswerKeys', 'quizReminderCursors', 'quizReminderStates']) {
    for (const d of await listCol(col)) await del(col, d.name.split('/').pop())
  }
}

async function main() {
  const store = createFirestoreRestStore({ projectId: PROJECT_ID, accessToken: 'owner', apiBaseUrl: `http://${HOST}/v1` })
  let checks = 0
  const ok = (cond, msg) => { checks++; assert.equal(cond, true, msg) }
  const eq = (a, b, msg) => { checks++; assert.equal(a, b, msg) }

  await clearQuizCols()
  const now = Date.now()

  // Scenario 1: Zero expired records
  const r0 = await finalizeExpiredQuizAttempts({ store, nowMs: now })
  eq(r0.scanned, 0, 'zero expired scanned')
  eq(r0.finalized, 0, 'zero expired finalized')
  eq(r0.errors, 0, 'zero expired errors')

  // Scenario 2: Valid-only end-to-end acceptance (start -> draft -> expire -> finalize -> repeat)
  await seed('authorizedUsers', 'p61s1@poornima.org', {
    uid: 'p61-u1', email: 'p61s1@poornima.org', name: 'P61 Stu 1', role: 'STUDENT', status: 'ACTIVE',
    department: 'CSE', semester: 4, section: 'A', programme: 'B.Tech', enrolledSubjects: ['SUB_P61']
  })
  await seed('quizzes', 'qz_p61', {
    quizId: 'qz_p61', title: 'P61 Quiz', status: 'PUBLISHED', subjectId: 'SUB_P61',
    department: 'CSE', semester: 4, section: 'A', programme: 'B.Tech',
    durationMinutes: 2, deadlineEpochMs: now + 600000, version: 1, totalMarks: 5,
    questions: [{ id: 'q1', text: '1+1?', options: ['1', '2'], marks: 2 }, { id: 'q2', text: '2+2?', options: ['3', '4'], marks: 3 }]
  })
  await seed('quizAnswerKeys', 'qz_p61', {
    quizId: 'qz_p61', subjectId: 'SUB_P61', version: 1,
    answers: { q1: { correctOptionIndex: 1, marks: 2 }, q2: { correctOptionIndex: 1, marks: 3 } },
    markingScheme: { negativeMarking: 0, passingMarks: 2 }
  })
  const st = await handleQuizAttemptStart({ store, authUser: { uid: 'p61-u1', email: 'p61s1@poornima.org' }, quizId: 'qz_p61', nowMs: now })
  eq(st.status, 201, 'valid start 201')
  const dr = await handleQuizDraftSave({ store, authUser: { uid: 'p61-u1', email: 'p61s1@poornima.org' }, quizId: 'qz_p61', answers: { q1: 1 }, nowMs: now + 1000 })
  eq(dr.status, 200, 'valid draft 200')
  const rValid = await finalizeExpiredQuizAttempts({ store, nowMs: st.body.effectiveDeadlineEpochMs + 1000 })
  eq(rValid.scanned, 1, 'valid-only scanned 1')
  eq(rValid.finalized, 1, 'valid-only finalized 1')
  eq(rValid.errors, 0, 'valid-only errors 0')
  const sub1 = await getDoc('quizSubmissions', 'qz_p61_p61-u1')
  eq(Number(sub1.body.fields.score.integerValue), 2, 'valid-only score 2/5')
  const rRep = await finalizeExpiredQuizAttempts({ store, nowMs: st.body.effectiveDeadlineEpochMs + 5000 })
  eq(rRep.finalized, 0, 'repeat idempotent finalized 0')

  // Scenario 3: 55 malformed expired attempts (identical deadline!) followed by 1 valid expired attempt
  await clearQuizCols()
  await seed('quizzes', 'qz_p61', {
    quizId: 'qz_p61', title: 'P61 Quiz', status: 'PUBLISHED', subjectId: 'SUB_P61',
    department: 'CSE', semester: 4, section: 'A', programme: 'B.Tech',
    durationMinutes: 2, deadlineEpochMs: now + 600000, version: 1, totalMarks: 5,
    questions: [{ id: 'q1', text: '1+1?', options: ['1', '2'], marks: 2 }, { id: 'q2', text: '2+2?', options: ['3', '4'], marks: 3 }]
  })
  await seed('quizAnswerKeys', 'qz_p61', {
    quizId: 'qz_p61', subjectId: 'SUB_P61', version: 1,
    answers: { q1: { correctOptionIndex: 1, marks: 2 }, q2: { correctOptionIndex: 1, marks: 3 } },
    markingScheme: { negativeMarking: 0, passingMarks: 2 }
  })
  const sharedDeadline = now - 50000
  for (let i = 0; i < 55; i++) {
    await seed('quizAttempts', `aaa_mal_${String(i).padStart(2, '0')}`, {
      status: 'IN_PROGRESS', effectiveDeadlineEpochMs: sharedDeadline
    })
  }
  await seed('quizAttempts', 'zzz_qz_p61_p61-u2', {
    attemptId: 'zzz_qz_p61_p61-u2', quizId: 'qz_p61', quizVersion: 1,
    studentUid: 'p61-u2', studentEmail: 'p61s2@poornima.org', studentName: 'P61 Stu 2',
    department: 'CSE', semester: 4, section: 'A', programme: 'B.Tech',
    startedAtEpochMs: sharedDeadline - 60000, effectiveDeadlineEpochMs: sharedDeadline,
    draftAnswers: { q1: 1, q2: 1 }, status: 'IN_PROGRESS'
  })

  const diags = []
  const rStarv = await finalizeExpiredQuizAttempts({ store, nowMs: now, pageSize: 50, maxPages: 4, onError: e => diags.push(e) })
  eq(rStarv.finalized, 1, 'valid 56th attempt finalized despite 55 malformed with identical deadline')
  eq(rStarv.errors, 55, '55 expected malformed errors recorded separately')
  eq(rStarv.pagesScanned, 2, 'scanned 2 deterministic pages')
  ok(!JSON.stringify(diags).includes('poornima.org'), 'diagnostics contain zero PII')
  const sub2 = await getDoc('quizSubmissions', 'qz_p61_p61-u2')
  eq(Number(sub2.body.fields.score.integerValue), 5, '56th attempt graded 5/5')

  // Verify malformed docs were NOT deleted (non-destructive backoff metadata only)
  const mal0 = await getDoc('quizAttempts', 'aaa_mal_00')
  eq(mal0.status, 200, 'malformed doc preserved (not deleted)')
  eq(Number(mal0.body.fields.finalizationErrorCount.integerValue), 1, 'error count tracked')

  // Repeat immediately -> backoff skips all 55 malformed (0 error spam, 0 duplicate submissions)
  const rBack = await finalizeExpiredQuizAttempts({ store, nowMs: now + 1000, pageSize: 50, maxPages: 4, onError: () => {} })
  eq(rBack.skippedBackoff, 55, 'all 55 malformed skipped under backoff')
  eq(rBack.errors, 0, 'zero repeated errors during backoff')
  eq(rBack.finalized, 0, 'zero duplicate finalizations')

  console.log(JSON.stringify({ suite: 'phase61_emulator_p6004', checks, passed: checks, failed: 0 }))
}

main().catch(err => {
  console.error('PHASE61_EMULATOR FAILED:', err)
  process.exit(1)
})
