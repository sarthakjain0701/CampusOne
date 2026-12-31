// Phase 3C (F09): Trusted Cloudflare Worker quiz attempt lifecycle & background finalization tests.
// Uses controlled clocks and in-memory store (zero production access, zero answer-key leaks).
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  handleQuizAttemptStart,
  handleQuizDraftSave,
  handleQuizSubmission,
  finalizeExpiredQuizAttempts
} from '../cloudflare-worker/campusone-scheduler/worker.js'

function createWorkerTestStore() {
  const start = Date.UTC(2026, 11, 30, 10, 0, 0)
  const db = {
    students: new Map([
      ['stu1@poornima.org', { uid: 's1', email: 'stu1@poornima.org', name: 'Alice', role: 'STUDENT', status: 'ACTIVE', department: 'CSE', semester: 4, section: 'A', programme: 'B.Tech', enrolledSubjects: ['SUB_DSA'] }],
      ['stu2@poornima.org', { uid: 's2', email: 'stu2@poornima.org', name: 'Bob', role: 'STUDENT', status: 'ACTIVE', department: 'CSE', semester: 4, section: 'A', programme: 'B.Tech', enrolledSubjects: ['SUB_OS'] }]
    ]),
    quizzes: new Map([
      ['qz1', {
        quizId: 'qz1', title: 'DSA Quiz', subjectId: 'SUB_DSA', department: 'CSE', semester: 4,
        section: 'A', programme: 'B.Tech', status: 'PUBLISHED', version: 1, durationMinutes: 10,
        deadlineEpochMs: start + 30 * 60_000,
        questions: [
          { id: 'q1', prompt: 'Q1', options: ['A', 'B'], marks: 2 },
          { id: 'q2', prompt: 'Q2', options: ['C', 'D'], marks: 3 }
        ]
      }]
    ]),
    answerKeys: new Map([
      ['qz1', {
        quizId: 'qz1',
        answers: { q1: { correctOptionIndex: 1, marks: 2 }, q2: { correctOptionIndex: 0, marks: 3 } },
        markingScheme: { negativeMarking: 0, passingMarks: 2 }
      }]
    ]),
    attempts: new Map(),
    submissions: new Map(),
    cancelledReminders: []
  }

  const store = {
    db,
    getStudentByEmail: async e => db.students.get(e) || null,
    getQuiz: async id => db.quizzes.get(id) || null,
    getQuizAnswerKey: async id => db.answerKeys.get(id) || null,
    hasSubmission: async id => db.submissions.has(id),
    createSubmissionIfAbsent: async (id, doc) => {
      if (db.submissions.has(id)) return false
      db.submissions.set(id, { ...doc })
      return true
    },
    cancelRemindersForStudentQuiz: async (qId, uid) => { db.cancelledReminders.push(`${qId}_${uid}`) },
    markQuizHasSubmission: async () => {},
    getQuizAttempt: async id => db.attempts.get(id) || null,
    createQuizAttemptIfAbsent: async (id, doc) => {
      if (db.attempts.has(id)) return false
      db.attempts.set(id, { ...doc })
      return true
    },
    updateQuizAttemptDraft: async (id, patch) => {
      const cur = db.attempts.get(id)
      if (!cur) throw new Error('missing attempt')
      db.attempts.set(id, { ...cur, ...patch })
    },
    markQuizAttemptFinalized: async (id, patch) => {
      const cur = db.attempts.get(id)
      if (!cur) return
      db.attempts.set(id, { ...cur, ...patch })
    },
    listExpiredQuizAttempts: async nowMs => {
      return Array.from(db.attempts.values()).filter(
        a => a.status === 'IN_PROGRESS' && Number(a.effectiveDeadlineEpochMs) <= nowMs
      )
    }
  }
  return { store, db, start }
}

test('F09 Worker: server-authoritative start, draft restore after refresh, and background finalization after browser close', async () => {
  const { store, db, start } = createWorkerTestStore()
  const stu1 = { uid: 's1', email: 'stu1@poornima.org' }
  const stu2 = { uid: 's2', email: 'stu2@poornima.org' }

  // Unenrolled student rejected
  const denied = await handleQuizAttemptStart({ store, authUser: stu2, quizId: 'qz1', nowMs: start })
  assert.equal(denied.status, 403)

  // Start attempt -> server sets trusted effectiveDeadline = start + 10 min
  const started = await handleQuizAttemptStart({ store, authUser: stu1, quizId: 'qz1', nowMs: start })
  assert.equal(started.status, 201)
  assert.equal(started.body.startedAtEpochMs, start)
  assert.equal(started.body.effectiveDeadlineEpochMs, start + 10 * 60_000)

  // Save draft at +3 min
  const draft = await handleQuizDraftSave({ store, authUser: stu1, quizId: 'qz1', answers: { q1: 1 }, nowMs: start + 3 * 60_000 })
  assert.equal(draft.status, 200)
  assert.equal(draft.body.savedCount, 1)

  // Browser refresh at +5 min -> returns original start time + saved draft (timer never resets!)
  const resumed = await handleQuizAttemptStart({ store, authUser: stu1, quizId: 'qz1', nowMs: start + 5 * 60_000 })
  assert.equal(resumed.status, 200)
  assert.equal(resumed.body.startedAtEpochMs, start)
  assert.deepEqual(resumed.body.draftAnswers, { q1: 1 })
  assert.equal(resumed.body.answerKey, undefined)

  // Draft after expiry rejected
  const lateDraft = await handleQuizDraftSave({ store, authUser: stu1, quizId: 'qz1', answers: { q1: 1, q2: 0 }, nowMs: start + 11 * 60_000 })
  assert.equal(lateDraft.status, 403)

  // Simulated browser close: cron finalizes expired attempt at +12 min using last saved draft { q1: 1 } -> score 2/5
  const fin1 = await finalizeExpiredQuizAttempts({ store, nowMs: start + 12 * 60_000 })
  assert.equal(fin1.finalized, 1)
  const sub = db.submissions.get('qz1_s1')
  assert.ok(sub)
  assert.equal(sub.score, 2)
  assert.equal(sub.totalMarks, 5)
  assert.equal(sub.finalizationMode, 'AUTO_EXPIRED_DRAFT')
  assert.equal(db.attempts.get('qz1_s1').status, 'FINALIZED')

  // Repeated cron finalization is strictly idempotent
  const fin2 = await finalizeExpiredQuizAttempts({ store, nowMs: start + 22 * 60_000 })
  assert.equal(fin2.scanned, 0)
  assert.equal(fin2.finalized, 0)

  // Late manual submit blocked as duplicate/already submitted
  const dup = await handleQuizSubmission({ store, authUser: stu1, quizId: 'qz1', answers: { q1: 1, q2: 0 }, nowMs: start + 15 * 60_000 })
  assert.equal(dup.status, 409)
})

test('F09 Worker: manual submit before expiry marks attempt finalized and prevents double grading', async () => {
  const { store, db, start } = createWorkerTestStore()
  const stu1 = { uid: 's1', email: 'stu1@poornima.org' }

  await handleQuizAttemptStart({ store, authUser: stu1, quizId: 'qz1', nowMs: start })
  const sub = await handleQuizSubmission({ store, authUser: stu1, quizId: 'qz1', answers: { q1: 1, q2: 0 }, nowMs: start + 4 * 60_000 })
  assert.equal(sub.status, 201)
  assert.equal(sub.body.score, 5)
  assert.equal(db.attempts.get('qz1_s1').status, 'FINALIZED')

  // Duplicate manual submit blocked
  const dup = await handleQuizSubmission({ store, authUser: stu1, quizId: 'qz1', answers: { q1: 0 }, nowMs: start + 5 * 60_000 })
  assert.equal(dup.status, 409)
  assert.equal(db.submissions.get('qz1_s1').score, 5)
})

test('P5-002 Worker: rejects missing, null, empty, boolean, string, NaN, Infinity, and out-of-range deadlines without writing attempts', async () => {
  const { store, db, start } = createWorkerTestStore()
  const stu1 = { uid: 's1', email: 'stu1@poornima.org' }
  const badDeadlines = [undefined, null, '', '   ', true, false, 'not-a-date', NaN, Infinity, -Infinity, 0, -1000, 9e15, {}, []]

  for (let i = 0; i < badDeadlines.length; i++) {
    const qid = `qz_bad_${i}`
    db.quizzes.set(qid, {
      quizId: qid, title: 'Bad Deadline', subjectId: 'SUB_DSA', department: 'CSE', semester: 4,
      section: 'A', programme: 'B.Tech', status: 'PUBLISHED', version: 1, durationMinutes: 10,
      deadlineEpochMs: badDeadlines[i],
      questions: [{ id: 'q1', prompt: 'Q1', options: ['A', 'B'], marks: 2 }]
    })
    db.answerKeys.set(qid, {
      quizId: qid,
      answers: { q1: { correctOptionIndex: 1, marks: 2 } }
    })
    const st = await handleQuizAttemptStart({ store, authUser: stu1, quizId: qid, nowMs: start })
    assert.equal(st.status, 400, `start should reject deadline ${String(badDeadlines[i])}`)
    assert.equal(db.attempts.has(`${qid}_s1`), false, `no attempt written for ${qid}`)

    const sub = await handleQuizSubmission({ store, authUser: stu1, quizId: qid, answers: { q1: 1 }, nowMs: start })
    assert.equal(sub.status, 400, `submit should reject deadline ${String(badDeadlines[i])}`)
    assert.equal(db.submissions.has(`${qid}_s1`), false, `no submission written for ${qid}`)
  }

  // Equal to nowMs is expired
  db.quizzes.set('qz_eq', {
    quizId: 'qz_eq', title: 'Exact Deadline', subjectId: 'SUB_DSA', department: 'CSE', semester: 4,
    section: 'A', programme: 'B.Tech', status: 'PUBLISHED', version: 1, durationMinutes: 10,
    deadlineEpochMs: start,
    questions: [{ id: 'q1', prompt: 'Q1', options: ['A', 'B'], marks: 2 }]
  })
  const eqRes = await handleQuizAttemptStart({ store, authUser: stu1, quizId: 'qz_eq', nowMs: start })
  assert.equal(eqRes.status, 403)
  assert.equal(db.attempts.has('qz_eq_s1'), false)

  // Invalid attempt effectiveDeadlineEpochMs rejected on draft save
  db.attempts.set('qz1_s1', {
    attemptId: 'qz1_s1', quizId: 'qz1', studentUid: 's1', studentEmail: 'stu1@poornima.org',
    status: 'IN_PROGRESS', effectiveDeadlineEpochMs: 'bad', draftAnswers: {}
  })
  const badDraft = await handleQuizDraftSave({ store, authUser: stu1, quizId: 'qz1', answers: { q1: 1 }, nowMs: start })
  assert.equal(badDraft.status, 400)
})

test('P5-001/P5-007 Worker: isolates malformed expired attempts, logs safe PII-free diagnostics, and finalizes valid siblings', async () => {
  const { store, db, start } = createWorkerTestStore()
  const stu1 = { uid: 's1', email: 'stu1@poornima.org' }
  const diags = []

  // Empty expired list
  const emptyFin = await finalizeExpiredQuizAttempts({ store, nowMs: start, onError: d => diags.push(d) })
  assert.deepEqual(emptyFin, { scanned: 0, finalized: 0, alreadySubmitted: 0, errors: 0, skippedBackoff: 0, pagesScanned: 1, cursorReset: false, retried: 0 })

  // Valid expired attempt + malformed attempt (missing quizId/studentUid/studentEmail) + non-expired attempt
  await handleQuizAttemptStart({ store, authUser: stu1, quizId: 'qz1', nowMs: start })
  await handleQuizDraftSave({ store, authUser: stu1, quizId: 'qz1', answers: { q1: 1, q2: 0 }, nowMs: start + 2 * 60_000 })
  db.attempts.set('malformed_1', { id: 'malformed_1', status: 'IN_PROGRESS', effectiveDeadlineEpochMs: start + 1000 })

  const fin = await finalizeExpiredQuizAttempts({ store, nowMs: start + 12 * 60_000, onError: d => diags.push(d) })
  assert.equal(fin.scanned, 2)
  assert.equal(fin.finalized, 1)
  assert.equal(fin.errors, 1)
  assert.equal(db.submissions.get('qz1_s1').score, 5)
  assert.equal(diags.length, 1)
  assert.equal(diags[0].category, 'MALFORMED_ATTEMPT')
  const serialized = JSON.stringify(diags)
  assert.equal(serialized.includes('stu1@poornima.org'), false)
  assert.equal(serialized.includes('Alice'), false)
  assert.equal(serialized.includes('correctOptionIndex'), false)
})
