// Permanent Phase 6.1 Regression Suite (P6-003 through P6-009 unit & contract tests).
// Runs offline via: node --test tests/phase61.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { transformWithOxc } from 'vite'
import { finalizeExpiredQuizAttempts } from '../cloudflare-worker/campusone-scheduler/worker.js'

async function loadService(tsPath, globals = {}) {
  const src = fs.readFileSync(tsPath, 'utf8')
  const out = await transformWithOxc(src, tsPath, { lang: 'ts', target: 'esnext', sourcemap: false })
  const ctx = {
    console, Date, Set, Map, Math, Number, String, Array, Object, Boolean, Error, Promise, RegExp, JSON, URL,
    setTimeout, clearTimeout,
    window: {},
    ...globals
  }
  ctx.window.window = ctx.window
  ctx.globalThis = ctx
  vm.runInNewContext(out.code, ctx, { filename: tsPath })
  return ctx
}

// Helper: Firestore-like in-memory query mock supporting where/limit/startAfter/doc/get
function makeMockDb(collections, { failOn = null } = {}) {
  function makeSnap(docs) {
    return {
      empty: docs.length === 0,
      size: docs.length,
      docs: docs.map(d => ({ id: d.id, exists: true, data: () => ({ ...d.data }) })),
      forEach(fn) { this.docs.forEach(fn) }
    }
  }
  function makeQuery(col, filters = [], lim = null, afterId = null) {
    return {
      where(field, op, val) { return makeQuery(col, [...filters, { field, op, val }], lim, afterId) },
      limit(n) { return makeQuery(col, filters, n, afterId) },
      startAfter(doc) { return makeQuery(col, filters, lim, doc.id) },
      async get() {
        if (failOn === col) {
          const e = new Error('Simulated Firestore failure')
          e.code = 'unavailable'
          throw e
        }
        const entries = Object.entries(collections[col] || {})
          .map(([id, data]) => ({ id, data }))
          .sort((a, b) => a.id.localeCompare(b.id))
          .filter(d => filters.every(f => f.op === '==' ? d.data[f.field] === f.val : true))
        const startIdx = afterId ? entries.findIndex(d => d.id === afterId) + 1 : 0
        const sliced = entries.slice(startIdx, lim ? startIdx + lim : undefined)
        return makeSnap(sliced)
      },
      doc(id) {
        return {
          id,
          async get() {
            if (failOn === col) {
              const e = new Error('Simulated Firestore failure')
              e.code = 'unavailable'
              throw e
            }
            const data = (collections[col] || {})[id]
            return { id, exists: data !== undefined, data: () => data ? { ...data } : undefined }
          }
        }
      }
    }
  }
  return { collection: col => makeQuery(col) }
}

test('P6-003: ReportService uses Firestore (multi-page pagination), separates NO_DATA from 0%, escapes CSV, never falls back to MOCK_DATA', async () => {
  // Build 230 synthetic students in CLS1 (spans >1 page of 200) and 230 attendance records
  const authorizedUsers = {}
  const attendance = {}
  for (let i = 0; i < 230; i++) {
    const id = `s${String(i).padStart(3, '0')}@poornima.org`
    authorizedUsers[id] = {
      uid: `u${i}`, email: id, name: i === 0 ? 'Alice "A"' : `Stu ${i}`,
      role: 'STUDENT', status: 'ACTIVE', classId: 'CLS1',
      department: 'CSE', semester: 4, section: 'A', registrationNumber: `REG${i}`
    }
    if (i < 229) {
      attendance[`att_${String(i).padStart(3, '0')}`] = {
        studentId: id, studentEmail: id, classId: 'CLS1', subjectId: 'SUB1',
        date: '2026-12-31', status: i === 1 ? 'ABSENT' : 'PRESENT'
      }
    }
  }
  const db = makeMockDb({
    departments: { D1: { name: 'CSE', code: 'CSE' } },
    classes: { CLS1: { name: 'CSE-4A', department: 'CSE', semester: 4, section: 'A', academicYear: '2026-27' } },
    subjects: { SUB1: { name: 'Algorithms', code: 'CS401', department: 'CSE', semester: 4 } },
    assignments: { A1: { facultyId: 'facUid', subjectId: 'SUB1', classId: 'CLS1', status: 'ACTIVE' } },
    authorizedUsers,
    attendance
  })

  const ctx = await loadService('src/services/reportService.ts', {
    AttendanceCalculator: {
      calculateAttendance: (p, t) => ({
        total: t, present: p, absent: t - p,
        percentage: t ? Math.round((p / t) * 100) : 100,
        status: t && (p / t) * 100 < 75 ? 'SHORTAGE' : 'GOOD'
      })
    },
    AuthorizationService: { isAcademicStaff: u => u.role === 'FACULTY' },
    UIService: { showToast() {} },
    Blob: class { constructor(parts) { this.text = parts.join('') } },
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL() {} },
    document: { createElement: () => ({ click() {}, set href(v) {}, set download(v) {} }), body: { appendChild() {}, removeChild() {} } }
  })
  ctx.window.FirebaseService = { db }
  const RS = ctx.window.ReportService
  const admin = { uid: 'adm1', role: 'ADMIN', email: 'adm@poornima.org' }

  const res = await RS.generateAttendanceReport({ classId: 'CLS1', subjectId: 'SUB1' }, admin)
  assert.equal(res.summary.totalStudents, 230, 'Multi-page students must NOT be truncated at 200')
  assert.equal(res.summary.totalPresent, 228)
  assert.equal(res.summary.totalAbsent, 1)
  assert.equal(res.rows.find(r => r.studentId === 's229@poornima.org').status, 'NO_DATA')
  assert.equal(res.rows.find(r => r.studentId === 's001@poornima.org').percentage, 0)
  assert.equal(res.summary.lowCount, 1, 'NO_DATA student must not inflate lowCount')

  // Low attendance report includes valid 0% (s001) and excludes NO_DATA (s229)
  const low = await RS.generateLowAttendanceReport({ classId: 'CLS1', subjectId: 'SUB1' }, 75, admin)
  assert.equal(low.rows.length, 1)
  assert.equal(low.rows[0].studentId, 's001@poornima.org')

  // CSV quote escaping
  assert.equal(RS._csvCell('Alice "A"'), '"Alice ""A"""')

  // Student denied
  const denied = await RS.generateAttendanceReport({ classId: 'CLS1' }, { uid: 's1', role: 'STUDENT' })
  assert.equal(denied.errorType, 'PERMISSION_DENIED')

  // Query failure NEVER falls back to mock data
  ctx.window.FirebaseService = { db: makeMockDb({}, { failOn: 'classes' }) }
  const failed = await RS.generateAttendanceReport({ classId: 'CLS1' }, admin)
  assert.equal(failed.errorType, 'QUERY_FAILED')
  assert.equal(failed.rows, undefined)

  // Verify no MOCK_DATA / DataStore code references exist in reportService source
  const codeOnly = fs.readFileSync('src/services/reportService.ts', 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
  assert.doesNotMatch(codeOnly, /\bMOCK_DATA\b/)
  assert.doesNotMatch(codeOnly, /\bDataStore\.get\b/)
})

test('P6-004: Quiz Worker advances past 50+ malformed attempts via cursor & backoff, handles identical deadlines & transient failures', async () => {
  const now = 1_800_000_000_000
  const attempts = new Map()
  const submissions = new Map()
  let cursor = null
  let transientFailOnce = true

  for (let i = 0; i < 65; i++) {
    const id = `m_${String(i).padStart(3, '0')}`
    attempts.set(id, { id, status: 'IN_PROGRESS', effectiveDeadlineEpochMs: now - 10_000 }) // identical deadline!
  }
  attempts.set('z_transient', {
    id: 'z_transient', attemptId: 'z_transient', quizId: 'qz1',
    studentUid: 'uT', studentEmail: 't@poornima.org', status: 'IN_PROGRESS',
    effectiveDeadlineEpochMs: now - 10_000, draftAnswers: { q1: 1 }
  })
  attempts.set('z_valid_1', {
    id: 'z_valid_1', attemptId: 'z_valid_1', quizId: 'qz1',
    studentUid: 'u1', studentEmail: 'u1@poornima.org', status: 'IN_PROGRESS',
    effectiveDeadlineEpochMs: now - 10_000, draftAnswers: { q1: 1 }
  })

  const store = {
    getQuiz: async id => id === 'qz1' ? { quizId: 'qz1', title: 'Q1', deadlineEpochMs: now + 60000, version: 1, questions: [{ id: 'q1', marks: 5 }] } : null,
    getQuizAnswerKey: async () => ({ answers: { q1: { correctOptionIndex: 1, marks: 5 } }, markingScheme: { negativeMarking: 0, passingMarks: 2 } }),
    hasSubmission: async id => submissions.has(id),
    createSubmissionIfAbsent: async (id, doc) => {
      if (id === 'qz1_uT' && transientFailOnce) { transientFailOnce = false; throw new Error('Simulated transient 503') }
      if (submissions.has(id)) return false
      submissions.set(id, doc)
      return true
    },
    cancelRemindersForStudentQuiz: async () => {},
    markQuizHasSubmission: async () => {},
    markQuizAttemptFinalized: async (id, patch) => {
      const a = attempts.get(id)
      if (a) attempts.set(id, { ...a, ...patch })
    },
    markQuizAttemptFinalizationError: async (id, patch) => {
      const a = attempts.get(id)
      if (a) attempts.set(id, { ...a, ...patch })
    },
    getExpiredAttemptCursor: async () => cursor,
    saveExpiredAttemptCursor: async c => { cursor = c },
    listExpiredQuizAttempts: async (nowMs, limit, startAfter) => {
      const sorted = [...attempts.values()]
        .filter(a => a.status === 'IN_PROGRESS' && a.effectiveDeadlineEpochMs <= nowMs)
        .sort((a, b) => (a.effectiveDeadlineEpochMs - b.effectiveDeadlineEpochMs) || a.id.localeCompare(b.id))
      const startIdx = startAfter
        ? sorted.findIndex(a => a.effectiveDeadlineEpochMs > startAfter.deadlineEpochMs || (a.effectiveDeadlineEpochMs === startAfter.deadlineEpochMs && a.id > startAfter.docId))
        : 0
      if (startIdx < 0) return []
      return sorted.slice(startIdx, startIdx + limit)
    }
  }

  const diags = []
  // Invocation 1: maxPages=1 processes first 50 malformed and persists cursor
  const run1 = await finalizeExpiredQuizAttempts({ store, nowMs: now, pageSize: 50, maxPages: 1, onError: e => diags.push(e) })
  assert.equal(run1.scanned, 50)
  assert.equal(run1.finalized, 0)
  assert.equal(run1.errors, 50)
  assert.equal(cursor.lastDocId, 'm_049')
  assert.ok(!JSON.stringify(diags).includes('poornima.org'), 'Diagnostics must stay PII-free')

  // Invocation 2: resumes cursor, processes remaining 15 malformed + 1 transient + 1 valid!
  const run2 = await finalizeExpiredQuizAttempts({ store, nowMs: now + 1000, pageSize: 50, maxPages: 2, onError: e => diags.push(e) })
  assert.equal(run2.finalized, 1, 'Valid attempt past 65 malformed docs MUST finalize')
  assert.equal(submissions.get('qz1_u1').score, 5)
  assert.equal(run2.cursorReset, true)

  // Invocation 3: within backoff window, malformed skipped (zero repeated error storm!)
  const run3 = await finalizeExpiredQuizAttempts({ store, nowMs: now + 2000, pageSize: 50, maxPages: 4, onError: e => diags.push(e) })
  assert.equal(run3.skippedBackoff, 66)
  assert.equal(run3.errors, 0)
  assert.equal(run3.finalized, 0)

  // Invocation 4: after transient 5-minute backoff expires, z_transient retries & succeeds!
  const run4 = await finalizeExpiredQuizAttempts({ store, nowMs: now + 6 * 60 * 1000, pageSize: 50, maxPages: 4, onError: e => diags.push(e) })
  assert.equal(run4.finalized, 1)
  assert.equal(run4.retried, 1)
  assert.equal(submissions.get('qz1_uT').score, 5)
})

test('P6-005: index.html and dist/index.html pin lucide & chart.js with verified SHA-384 SRI on all external JS SDKs', () => {
  for (const file of ['index.html', 'dist/index.html']) {
    if (!fs.existsSync(file)) continue
    const html = fs.readFileSync(file, 'utf8')
    assert.doesNotMatch(html, /lucide@latest/, `${file} must not use lucide@latest`)
    assert.doesNotMatch(html, /cdn\.jsdelivr\.net\/npm\/chart\.js"/, `${file} must pin chart.js version`)
    for (const m of html.matchAll(/<script\b[^>]*src="https:\/\/(?:unpkg\.com\/lucide|cdn\.jsdelivr\.net\/npm\/chart\.js|www\.gstatic\.com\/firebasejs)[^"]*"[^>]*>/g)) {
      assert.match(m[0], /integrity="sha384-[A-Za-z0-9+/=]+"/, `Missing SHA-384 SRI on ${m[0]}`)
      assert.match(m[0], /crossorigin="anonymous"/, `Missing crossorigin on ${m[0]}`)
    }
  }
})

test('P6-006: MasterTimetableService resolves canonical UID + own email doc safely, rejects conflict/inactive/ambiguous', async () => {
  const mkCtx = faculties => loadService('src/services/masterTimetableService.ts', {
    AcademicYear: { resolve: (_v, fb) => fb },
    MasterTimetableService: undefined
  }).then(c => {
    c.window.FirebaseService = { db: makeMockDb({ faculties }) }
    return c.window.MasterTimetableService
  })

  // Happy path: UID + own email-keyed active doc
  const s1 = await mkCtx({ 'f@poornima.org': { uid: 'uid-f1', status: 'ACTIVE' } })
  assert.deepEqual([...await s1.resolveAuthorizedFacultyIds({ uid: 'uid-f1', email: 'f@poornima.org' })].sort(), ['f@poornima.org', 'uid-f1'])

  // Conflict: email doc belongs to a different UID -> fail closed!
  const s2 = await mkCtx({ 'f@poornima.org': { uid: 'uid-OTHER', status: 'ACTIVE' } })
  assert.deepEqual([...await s2.resolveAuthorizedFacultyIds({ uid: 'uid-f1', email: 'f@poornima.org' })], [])

  // Inactive faculty -> fail closed!
  const s3 = await mkCtx({ 'f@poornima.org': { uid: 'uid-f1', status: 'INACTIVE' } })
  assert.deepEqual([...await s3.resolveAuthorizedFacultyIds({ uid: 'uid-f1', email: 'f@poornima.org' })], [])

  // Ambiguous: two faculty docs claim the same UID -> fail closed!
  const s4 = await mkCtx({ 'a@poornima.org': { uid: 'uid-f1', status: 'ACTIVE' }, 'b@poornima.org': { uid: 'uid-f1', status: 'ACTIVE' } })
  assert.deepEqual([...await s4.resolveAuthorizedFacultyIds({ uid: 'uid-f1', email: 'a@poornima.org' })], [])
})

test('P6-007: CloudFunctionsService connects secondary Auth emulator in LOCAL_UAT_MODE & fails closed on bad config', async () => {
  let calledUseEmulator = null
  let deleted = false
  let created = false
  const makeCtx = (pamsCfg, hostname) => loadService('src/services/cloudFunctionsService.ts', {
    crypto: globalThis.crypto,
    Uint8Array,
    window: {
      crypto: globalThis.crypto,
      location: { hostname },
      PAMS_CONFIG: pamsCfg,
      firebase: {
        auth: () => ({ currentUser: { email: 'adm@poornima.org', uid: 'adm1' } }),
        firestore: { FieldValue: { serverTimestamp: () => 'TS' } },
        initializeApp: () => ({
          auth: () => ({
            useEmulator: url => { calledUseEmulator = url },
            createUserWithEmailAndPassword: async () => { created = true; return { user: { uid: 'new1', delete: async () => {} } } },
            signOut: async () => {}
          }),
          delete: async () => { deleted = true }
        })
      }
    }
  })

  // Missing AUTH_EMULATOR_URL in LOCAL_UAT_MODE fails closed BEFORE calling createUser
  const badCtx = await makeCtx({ LOCAL_UAT_MODE: true, AUTH_EMULATOR_URL: null, FIREBASE_CONFIG: {} }, '127.0.0.1')
  badCtx.window.FirebaseService = {
    init: async () => {},
    db: {
      collection: col => ({
        doc: id => ({ get: async () => (col === 'admins' && id === 'adm@poornima.org') ? { exists: true, data: () => ({ role: 'ADMIN', status: 'ACTIVE' }) } : { exists: false } })
      }),
      batch: () => ({ set() {}, commit: async () => {} })
    }
  }
  await assert.rejects(() => badCtx.window.CloudFunctionsService.provisionUser({ email: 's@poornima.org', name: 'S' }, 'STUDENT', { sendActivationEmail: false }), /AUTH_EMULATOR_URL/)
  assert.equal(created, false)

  // Valid LOCAL_UAT_MODE connects secondary emulator before creating user & deletes secondary app
  const okCtx = await makeCtx({ LOCAL_UAT_MODE: true, AUTH_EMULATOR_URL: 'http://127.0.0.1:9099', FIREBASE_CONFIG: {} }, '127.0.0.1')
  okCtx.window.FirebaseService = {
    init: async () => {},
    db: {
      collection: col => ({
        doc: id => ({ get: async () => (col === 'admins' && id === 'adm@poornima.org') ? { exists: true, data: () => ({ role: 'ADMIN', status: 'ACTIVE' }) } : { exists: false } })
      }),
      batch: () => ({ set() {}, commit: async () => {} })
    }
  }
  const r = await okCtx.window.CloudFunctionsService.provisionUser({ email: 's@poornima.org', name: 'S' }, 'STUDENT', { sendActivationEmail: false })
  assert.equal(r.success, true)
  assert.equal(calledUseEmulator, 'http://127.0.0.1:9099')
  assert.equal(deleted, true)
})

test('P6-008 & P6-009: Static contract verification for pagehide cleanup and invalid subject guard', () => {
  const routerSrc = fs.readFileSync('src/routing/router.ts', 'utf8')
  assert.match(routerSrc, /addEventListener\('pagehide'/)
  assert.match(routerSrc, /RealtimeSyncService\.unsubscribeAll\(\)/)

  const attSrc = fs.readFileSync('src/erp/MarkAttendanceView.tsx', 'utf8')
  assert.match(attSrc, /explicitSubjectRequested/)
  assert.match(attSrc, /invalidSubjectError/)
  assert.match(attSrc, /The requested subject could not be found or is unavailable/)
  assert.match(attSrc, /model\.invalidSubjectError \|\| model\.subjectLoadError \|\| !model\.selectedSubjectId/)
})
