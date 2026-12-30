// Phase 3 automated test suite — F01-F05 (Library), F09 (Quiz Auto-Submit), F10 (Global Search).
// Runs entirely in isolated Node VM / local module imports (zero production access).
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
import { transformWithOxc } from 'vite'

function createInMemoryDb(seed = {}) {
  const store = new Map()
  for (const [col, docs] of Object.entries(seed)) {
    const map = new Map()
    for (const [id, data] of Object.entries(docs)) map.set(id, { ...data })
    store.set(col, map)
  }
  const getCol = name => {
    if (!store.has(name)) store.set(name, new Map())
    return store.get(name)
  }
  const makeRef = (col, id) => ({
    id,
    path: `${col}/${id}`,
    col,
    async get() {
      const data = getCol(col).get(id)
      return { exists: data !== undefined, id, ref: makeRef(col, id), data: () => (data ? { ...data } : undefined) }
    },
    async set(data, opts) {
      const cur = getCol(col).get(id)
      getCol(col).set(id, opts && opts.merge && cur ? { ...cur, ...data } : { ...data })
    },
    async update(patch) {
      const cur = getCol(col).get(id)
      if (!cur) throw new Error(`Document not found: ${col}/${id}`)
      getCol(col).set(id, { ...cur, ...patch })
    },
    async delete() {
      getCol(col).delete(id)
    }
  })
  let autoId = 0
  const makeQuery = (col, filters = [], limitCount = Infinity) => ({
    where(field, op, val) {
      return makeQuery(col, [...filters, { field, op, val }], limitCount)
    },
    orderBy() {
      return makeQuery(col, filters, limitCount)
    },
    limit(n) {
      return makeQuery(col, filters, n)
    },
    startAfter() {
      return makeQuery(col, filters, limitCount)
    },
    doc(id) {
      return makeRef(col, id || `auto_${++autoId}`)
    },
    async get() {
      let entries = Array.from(getCol(col).entries())
      for (const f of filters) {
        entries = entries.filter(([, data]) => {
          const v = data[f.field]
          if (f.op === '==') return v === f.val
          if (f.op === 'in') return Array.isArray(f.val) && f.val.includes(v)
          if (f.op === '>=') return String(v ?? '') >= String(f.val)
          if (f.op === '<=') return String(v ?? '') <= String(f.val)
          if (f.op === '<') return String(v ?? '') < String(f.val)
          return true
        })
      }
      entries = entries.slice(0, limitCount)
      const docs = entries.map(([id, data]) => ({
        id,
        exists: true,
        ref: makeRef(col, id),
        data: () => ({ ...data })
      }))
      return {
        empty: docs.length === 0,
        size: docs.length,
        docs,
        forEach(fn) { docs.forEach(fn) }
      }
    }
  })
  return {
    store,
    collection: name => makeQuery(name),
    batch() {
      const ops = []
      return {
        set: (ref, data, opts) => ops.push(() => ref.set(data, opts)),
        update: (ref, patch) => ops.push(() => ref.update(patch)),
        delete: ref => ops.push(() => ref.delete()),
        async commit() { for (const op of ops) await op() }
      }
    },
    async runTransaction(fn) {
      const writes = []
      const tx = {
        get: ref => ref.get(),
        set: (ref, data, opts) => writes.push(() => ref.set(data, opts)),
        update: (ref, patch) => writes.push(() => ref.update(patch)),
        delete: ref => writes.push(() => ref.delete())
      }
      const res = await fn(tx)
      for (const w of writes) await w()
      return res
    }
  }
}

function loadLibraryContext(seed = {}, actor = { uid: 'lib1', email: 'lib@poornima.org', role: 'LIBRARIAN', name: 'Librarian' }) {
  const db = createInMemoryDb(seed)
  const notifications = []
  const ctx = vm.createContext({
    console: { log() {}, info() {}, warn() {}, error() {} },
    Date,
    Math,
    Object,
    Array,
    Map,
    Set,
    String,
    Number,
    Boolean,
    Promise,
    Error,
    FirebaseService: { db },
    LibrarySettingsService: {
      cache: { issuePeriodDays: 15, overdueFinePerDay: 2, reminderDays: [13, 14, 15], maxBooksPerStudent: 3, reissueEnabled: true, newBookNotificationsEnabled: false, returnRemindersEnabled: true }
    },
    authService: { getCurrentUser: () => actor },
    notificationService: {
      async createDeterministicNotification(id, data) {
        notifications.push({ id, ...data })
      }
    }
  })
  ctx.window = ctx
  vm.runInContext(readFileSync('dist/js/services/libraryService.js', 'utf8'), ctx, { filename: 'libraryService.js' })
  return { ctx, db, notifications, LibraryService: ctx.LibraryService, LibraryPolicy: ctx.LibraryPolicy }
}

async function importTsModule(path) {
  const src = readFileSync(path, 'utf8')
  const out = await transformWithOxc(src, path, { lang: 'ts', target: 'esnext', sourcemap: false })
  const dataUrl = `data:text/javascript;base64,${Buffer.from(out.code, 'utf8').toString('base64')}`
  return import(dataUrl)
}

test('F01: getMembers reuses authorizedUsers and faculties without duplicate records and computes eligibility', async () => {
  const { LibraryService } = loadLibraryContext({
    authorizedUsers: {
      'stu1@poornima.org': { uid: 'u1', email: 'stu1@poornima.org', name: 'Alice', role: 'STUDENT', department: 'CSE', semester: 4, rollNumber: 'CS01', status: 'ACTIVE' },
      'stu2@poornima.org': { uid: 'u2', email: 'stu2@poornima.org', name: 'Bob', role: 'STUDENT', department: 'CSE', semester: 4, rollNumber: 'CS02', status: 'INACTIVE' }
    },
    faculties: {
      'fac1@poornima.org': { uid: 'f1', email: 'fac1@poornima.org', name: 'Dr. Rao', role: 'FACULTY', department: 'CSE', employeeId: 'EMP01', status: 'ACTIVE' },
      'lib1@poornima.org': { uid: 'l1', email: 'lib1@poornima.org', name: 'Lib', role: 'LIBRARIAN', department: 'LIB', status: 'ACTIVE' }
    },
    libraryTransactions: {
      t1: { userId: 'u1', memberEmail: 'stu1@poornima.org', bookId: 'b1', status: 'ISSUED' },
      t2: { userId: 'u1', memberEmail: 'stu1@poornima.org', bookId: 'b2', status: 'ISSUED' },
      t3: { userId: 'u1', memberEmail: 'stu1@poornima.org', bookId: 'b3', status: 'OVERDUE' }
    },
    libraryFines: {
      fn1: { userId: 'u1', memberEmail: 'stu1@poornima.org', amount: 12, status: 'PENDING' }
    }
  })

  const members = await LibraryService.getMembers(50)
  assert.equal(members.length, 3) // Librarian excluded from borrower list
  const alice = members.find(m => m.email === 'stu1@poornima.org')
  assert.equal(alice.activeLoans, 3)
  assert.equal(alice.pendingFinesTotal, 12)
  assert.equal(alice.eligibleToBorrow, false) // Hit 3-book limit
  const bob = members.find(m => m.email === 'stu2@poornima.org')
  assert.equal(bob.eligibleToBorrow, false) // Inactive account
  const rao = members.find(m => m.email === 'fac1@poornima.org')
  assert.equal(rao.eligibleToBorrow, true)

  const hist = await LibraryService.getMemberHistory('stu1@poornima.org', 'u1')
  assert.equal(hist.transactions.length, 3)
  assert.equal(hist.fines.length, 1)
})

test('F02: Fine calculation enforces Rs 2/day, zero before due date, atomic full settlement, and blocks duplicate payment', async () => {
  const { LibraryService, LibraryPolicy, db, notifications } = loadLibraryContext({
    libraryFines: {
      fine1: { userId: 'u1', memberEmail: 'stu1@poornima.org', bookTitle: 'Clean Code', amount: 10, status: 'PENDING', createdAt: '2026-12-01T00:00:00.000Z' }
    }
  })

  // No fine on or before due date
  assert.deepEqual({ ...LibraryPolicy.calculateOverdueFine('2026-12-01', '2026-12-16', new Date('2026-12-15T10:00:00Z')) }, { overdueDays: 0, fineAmount: 0 })
  assert.deepEqual({ ...LibraryPolicy.calculateOverdueFine('2026-12-01', '2026-12-16', new Date('2026-12-16T10:00:00Z')) }, { overdueDays: 0, fineAmount: 0 })
  // Rs 2/day after due date
  assert.deepEqual({ ...LibraryPolicy.calculateOverdueFine('2026-12-01', '2026-12-16', new Date('2026-12-21T10:00:00Z')) }, { overdueDays: 5, fineAmount: 10 })

  const paid = await LibraryService.recordFinePayment('fine1', { paymentMethod: 'UPI', paymentReference: 'UPI123' })
  assert.equal(paid.status, 'PAID')
  assert.equal(paid.amountPaid, 10)
  assert.match(paid.receiptNo, /^LIB-\d{8}-/)
  assert.equal(db.store.get('libraryFines').get('fine1').status, 'PAID')
  assert.equal(notifications.length, 1)

  await assert.rejects(() => LibraryService.recordFinePayment('fine1', { paymentMethod: 'CASH' }), /already been paid/i)
  await assert.rejects(() => LibraryService.recordFinePayment('fine1', { paymentMethod: 'CRYPTO' }), /Invalid payment method/i)
})

test('F03: getReportData computes accurate totals matching underlying records and respects date filters', async () => {
  const { LibraryService } = loadLibraryContext({
    libraryBooks: {
      b1: { title: 'DSA', category: 'CS', totalCopies: 5, availableCopies: 3, issuedCopies: 2, status: 'ACTIVE' },
      b2: { title: 'Old Math', category: 'Math', totalCopies: 2, availableCopies: 2, issuedCopies: 0, status: 'ARCHIVED' }
    },
    libraryTransactions: {
      t1: { bookId: 'b1', status: 'ISSUED', issueDate: '2026-12-10T00:00:00.000Z', dueDate: '2026-12-01T00:00:00.000Z' },
      t2: { bookId: 'b1', status: 'RETURNED', issueDate: '2026-11-05T00:00:00.000Z', dueDate: '2026-11-20T00:00:00.000Z' }
    },
    libraryFines: {
      f1: { amount: 20, status: 'PENDING', createdAt: '2026-12-12T00:00:00.000Z' },
      f2: { amount: 14, amountPaid: 14, status: 'PAID', createdAt: '2026-12-15T00:00:00.000Z' }
    },
    libraryReservations: {
      r1: { bookId: 'b1', status: 'PENDING', createdAt: '2026-12-11T00:00:00.000Z' },
      r2: { bookId: 'b1', status: 'READY', createdAt: '2026-12-12T00:00:00.000Z' }
    }
  })

  const full = await LibraryService.getReportData()
  assert.equal(full.summary.totalTitles, 2)
  assert.equal(full.summary.activeTitles, 1)
  assert.equal(full.summary.archivedTitles, 1)
  assert.equal(full.summary.totalCopies, 7)
  assert.equal(full.summary.availableCopies, 5)
  assert.equal(full.summary.issuedCopies, 2)
  assert.equal(full.summary.activeLoans, 1)
  assert.equal(full.summary.overdueLoans, 1)
  assert.equal(full.summary.returnedLoans, 1)
  assert.equal(full.summary.pendingFinesTotal, 20)
  assert.equal(full.summary.collectedFinesTotal, 14)
  assert.equal(full.summary.reservationsByStatus.PENDING, 1)
  assert.equal(full.summary.reservationsByStatus.READY, 1)

  const decOnly = await LibraryService.getReportData({ dateFrom: '2026-12-01', dateTo: '2026-12-31' })
  assert.equal(decOnly.transactions.length, 1)
  assert.equal(decOnly.summary.returnedLoans, 0)
})

test('F04: Reservations prevent duplicates, enforce transitions, allow student cancel without mutating libraryBooks', async () => {
  const staff = loadLibraryContext({
    libraryBooks: {
      b1: { title: 'OS Concepts', isbn: '123', status: 'ACTIVE', reservedCopies: 0 },
      b2: { title: 'Archived Book', isbn: '456', status: 'ARCHIVED', reservedCopies: 0 }
    }
  })

  await assert.rejects(() => staff.LibraryService.createReservation('b2', { memberEmail: 'stu@poornima.org' }), /Archived/)
  const r1 = await staff.LibraryService.createReservation('b1', { memberEmail: 'stu@poornima.org', memberName: 'Stu' })
  assert.equal(r1.status, 'PENDING')
  assert.equal(staff.db.store.get('libraryBooks').get('b1').reservedCopies, 1)

  await assert.rejects(() => staff.LibraryService.createReservation('b1', { memberEmail: 'stu@poornima.org' }), /already exists/i)

  const ready = await staff.LibraryService.updateReservationStatus(r1.id, 'READY')
  assert.equal(ready.status, 'READY')
  assert.equal(staff.notifications.length, 1)

  const cancelled = await staff.LibraryService.cancelReservation(r1.id, 'No longer needed')
  assert.equal(cancelled.status, 'CANCELLED')
  assert.equal(staff.db.store.get('libraryBooks').get('b1').reservedCopies, 0)

  await assert.rejects(() => staff.LibraryService.updateReservationStatus(r1.id, 'FULFILLED'), /Invalid reservation transition/i)

  // Student self-service: does not touch libraryBooks doc, cannot mark READY
  const studentCtx = loadLibraryContext({
    libraryBooks: { b1: { title: 'OS Concepts', isbn: '123', status: 'ACTIVE', reservedCopies: 0 } }
  }, { uid: 'stu_u1', email: 's1@poornima.org', role: 'STUDENT', name: 'S1' })
  const sr = await studentCtx.LibraryService.createReservation('b1', { memberEmail: 's1@poornima.org', userId: 'stu_u1' })
  assert.equal(studentCtx.db.store.get('libraryBooks').get('b1').reservedCopies, 0)
  await assert.rejects(() => studentCtx.LibraryService.updateReservationStatus(sr.id, 'READY'), /Only Librarian or Admin/)
  const sc = await studentCtx.LibraryService.cancelReservation(sr.id)
  assert.equal(sc.status, 'CANCELLED')
})

test('F05: Book editing validates required fields; deletion blocks active/historical links and succeeds when clean', async () => {
  const { LibraryService, db } = loadLibraryContext({
    libraryBooks: {
      bClean: { title: 'Unused Book', author: 'A', status: 'ACTIVE', totalCopies: 2, availableCopies: 2, issuedCopies: 0 },
      bLinked: { title: 'Borrowed Book', author: 'B', status: 'ACTIVE', totalCopies: 1, availableCopies: 0, issuedCopies: 1 }
    },
    libraryBookCopies: {
      c1: { bookId: 'bClean', status: 'AVAILABLE' },
      c2: { bookId: 'bClean', status: 'AVAILABLE' },
      c3: { bookId: 'bLinked', status: 'ISSUED' }
    },
    libraryTransactions: {
      t1: { bookId: 'bLinked', status: 'ISSUED' }
    }
  })

  await assert.rejects(() => LibraryService.updateBook('bClean', { title: '   ' }), /cannot be empty/i)
  await LibraryService.updateBook('bClean', { title: 'Updated Unused Book', author: 'New Author' })
  assert.equal(db.store.get('libraryBooks').get('bClean').title, 'Updated Unused Book')

  await assert.rejects(() => LibraryService.deleteBook('bLinked'), /Archive it instead/i)
  await LibraryService.archiveBook('bLinked')
  assert.equal(db.store.get('libraryBooks').get('bLinked').status, 'ARCHIVED')
  await LibraryService.restoreBook('bLinked')
  assert.equal(db.store.get('libraryBooks').get('bLinked').status, 'ACTIVE')

  const del = await LibraryService.deleteBook('bClean')
  assert.equal(del.deletedCopies, 2)
  assert.equal(db.store.get('libraryBooks').has('bClean'), false)
  assert.equal(db.store.get('libraryBookCopies').has('c1'), false)
})

test('F09: Quiz attempt persistence preserves timer across refresh and reconciles duration vs deadline', async () => {
  const store = new Map()
  const prevStorage = globalThis.localStorage
  globalThis.localStorage = {
    get length() { return store.size },
    key: i => Array.from(store.keys())[i] ?? null,
    getItem: k => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  }
  try {
    const mod = await importTsModule('src/utils/quizAttemptStorage.ts')
    const start = Date.UTC(2026, 11, 30, 10, 0, 0)
    const deadline = start + 10 * 60_000 // deadline shorter than 30-min duration

    mod.saveAttemptState({
      quizId: 'qz1',
      uid: 'stu_a',
      quizVersion: 1,
      startedAtEpochMs: start,
      durationMinutes: 30,
      deadlineEpochMs: deadline,
      answers: { q1: 2 },
      pendingRetry: false,
      lastError: null,
      updatedAtEpochMs: start
    })

    // Different user cannot load stu_a's saved attempt
    assert.equal(mod.loadAttemptState('stu_b', 'qz1'), null)

    const loaded = mod.loadAttemptState('stu_a', 'qz1')
    assert.equal(loaded.startedAtEpochMs, start)
    assert.deepEqual(loaded.answers, { q1: 2 })

    // Mid-attempt (after 4 min background tab)
    const mid = mod.computeRemainingTime({
      startedAtEpochMs: loaded.startedAtEpochMs,
      durationMinutes: loaded.durationMinutes,
      deadlineEpochMs: loaded.deadlineEpochMs,
      nowEpochMs: start + 4 * 60_000
    })
    assert.equal(mid.expired, false)
    assert.equal(mid.remainingMs, 6 * 60_000)
    assert.equal(mod.formatCountdown(mid.remainingMs), '06:00')

    // Past deadline
    const over = mod.computeRemainingTime({
      startedAtEpochMs: start,
      durationMinutes: 30,
      deadlineEpochMs: deadline,
      nowEpochMs: deadline + 1000
    })
    assert.equal(over.expired, true)
    assert.equal(over.expiredReason, 'DEADLINE')

    // Past duration before deadline
    const durOver = mod.computeRemainingTime({
      startedAtEpochMs: start,
      durationMinutes: 5,
      deadlineEpochMs: start + 60 * 60_000,
      nowEpochMs: start + 6 * 60_000
    })
    assert.equal(durOver.expired, true)
    assert.equal(durOver.expiredReason, 'DURATION')

    mod.clearAttemptState('stu_a', 'qz1')
    assert.equal(mod.loadAttemptState('stu_a', 'qz1'), null)
  } finally {
    globalThis.localStorage = prevStorage
  }
})

test('F10: Global Search scopes remote queries by role, clears cache on logout, and rejects stale tokens', async () => {
  const queries = []
  const db = createInMemoryDb({
    authorizedUsers: { 'a@poornima.org': { name: 'Aarav', role: 'STUDENT', department: 'CSE' } },
    faculties: { 'f@poornima.org': { name: 'Dr. Anita', role: 'FACULTY', department: 'CSE' } },
    laboratories: { lab1: { name: 'AI Lab', department: 'CSE' } },
    subjects: { sub1: { name: 'Algorithms', code: 'CS301' } }
  })
  const origCollection = db.collection
  db.collection = name => {
    queries.push(name)
    return origCollection(name)
  }

  const prevWindow = globalThis.window
  const prevLib = globalThis.LibraryService
  globalThis.window = { FirebaseService: { db } }
  globalThis.LibraryService = {
    async searchBooks(q) {
      queries.push('libraryBooks')
      return [{ id: 'bk1', title: `Algorithms (${q})`, author: 'CLRS' }]
    }
  }
  try {
    const gs = await importTsModule('src/utils/globalSearch.ts')

    // Monotonic token check
    const t1 = gs.nextSearchRequestToken()
    const t2 = gs.nextSearchRequestToken()
    assert.equal(gs.isLatestSearchToken(t1), false)
    assert.equal(gs.isLatestSearchToken(t2), true)

    // Student cannot query authorizedUsers/faculties/laboratories
    queries.length = 0
    const stuRes = await gs.runRoleScopedRemoteSearch('al', { uid: 's1', role: 'STUDENT', workspace: 'lms', localItems: [] })
    assert.equal(queries.includes('authorizedUsers'), false)
    assert.equal(queries.includes('faculties'), false)
    assert.equal(queries.includes('laboratories'), false)
    assert.equal(stuRes.some(r => r.category === 'Library Books'), true)

    // Admin queries students, faculty, subjects, labs, and books
    queries.length = 0
    const adminRes = await gs.runRoleScopedRemoteSearch('a', { uid: 'a1', role: 'ADMIN', localItems: [] })
    assert.equal(adminRes.length, 0) // min 2 chars for remote search
    const adminRes2 = await gs.runRoleScopedRemoteSearch('aa', { uid: 'a1', role: 'ADMIN', localItems: [] })
    assert.ok(queries.includes('authorizedUsers'))
    assert.ok(queries.includes('faculties'))
    assert.ok(queries.includes('subjects'))
    assert.ok(queries.includes('laboratories'))
    assert.ok(adminRes2.some(r => r.category === 'Students'))

    // Cache hit avoids repeat Firestore calls
    const countBefore = queries.length
    await gs.runRoleScopedRemoteSearch('aa', { uid: 'a1', role: 'ADMIN', localItems: [] })
    assert.equal(queries.length, countBefore)

    // Logout clears cache and invalidates in-flight token
    gs.clearGlobalSearchCache()
    assert.equal(gs.isLatestSearchToken(t2), false)
    await gs.runRoleScopedRemoteSearch('aa', { uid: 'a1', role: 'ADMIN', localItems: [] })
    assert.ok(queries.length > countBefore)

    // Local filtering + merge dedupe
    const local = gs.filterLocalSearchItems([
      { id: 'library', label: 'Library Portal', category: 'ERP', route: 'library' },
      { id: 'profile', label: 'My Profile', category: 'Account', route: 'profile' }
    ], 'lib')
    assert.equal(local.length, 1)
    assert.equal(local[0].id, 'library')
  } finally {
    globalThis.window = prevWindow
    globalThis.LibraryService = prevLib
  }
})

test('F02 extended: partial payment, paise accuracy, overpayment block, Admin-only waiver, and ledger audit', async () => {
  const lib = loadLibraryContext({
    libraryFines: {
      f1: { userId: 'u1', memberEmail: 'stu@poornima.org', bookTitle: 'DSA', amount: 10.5, amountPaid: 0, remainingBalance: 10.5, status: 'PENDING' }
    }
  }, { uid: 'lib1', email: 'lib@poornima.org', role: 'LIBRARIAN', name: 'Lib' })

  await assert.rejects(() => lib.LibraryService.recordFinePayment('f1', { amount: -5, paymentMethod: 'CASH' }), /greater than zero/i)
  await assert.rejects(() => lib.LibraryService.recordFinePayment('f1', { amount: 20, paymentMethod: 'CASH' }), /exceeds remaining/i)
  const p1 = await lib.LibraryService.recordFinePayment('f1', { amount: 4.2, paymentMethod: 'CASH' })
  assert.equal(p1.status, 'PARTIAL')
  assert.equal(p1.amountPaid, 4.2)
  assert.equal(p1.remainingBalance, 6.3)

  await assert.rejects(() => lib.LibraryService.waiveFine('f1', 'Test waiver'), /Only Administrators/i)

  const p2 = await lib.LibraryService.recordFinePayment('f1', { amount: 6.3, paymentMethod: 'UPI' })
  assert.equal(p2.status, 'PAID')
  assert.equal(p2.amountPaid, 10.5)
  assert.equal(p2.remainingBalance, 0)
  assert.equal(p2.paymentHistory.length, 2)
  assert.equal(lib.db.store.get('libraryFineLedger').size, 2)

  // Admin waiver on a separate pending fine
  const adm = loadLibraryContext({
    libraryFines: {
      f2: { userId: 'u2', memberEmail: 'stu2@poornima.org', bookTitle: 'OS', amount: 12, amountPaid: 0, remainingBalance: 12, status: 'PENDING' }
    }
  }, { uid: 'a1', email: 'adm@poornima.org', role: 'ADMIN', name: 'Admin' })
  await assert.rejects(() => adm.LibraryService.waiveFine('f2', 'no'), /mandatory waiver reason/i)
  const w = await adm.LibraryService.waiveFine('f2', 'Approved institutional exemption')
  assert.equal(w.status, 'WAIVED')
  assert.equal(w.remainingBalance, 0)
  assert.equal(w.waivedAmount, 12)
  assert.equal(adm.db.store.get('libraryFineLedger').size, 1)
})

test('F04 extended: max 3 active reservations per member and 48-hour READY expiry reconciliation', async () => {
  const staff = loadLibraryContext({
    libraryBooks: {
      b1: { title: 'B1', status: 'ACTIVE', reservedCopies: 0 },
      b2: { title: 'B2', status: 'ACTIVE', reservedCopies: 0 },
      b3: { title: 'B3', status: 'ACTIVE', reservedCopies: 0 },
      b4: { title: 'B4', status: 'ACTIVE', reservedCopies: 0 }
    }
  })
  const r1 = await staff.LibraryService.createReservation('b1', { memberEmail: 'm@poornima.org', memberRole: 'FACULTY' })
  await staff.LibraryService.createReservation('b2', { memberEmail: 'm@poornima.org', memberRole: 'FACULTY' })
  await staff.LibraryService.createReservation('b3', { memberEmail: 'm@poornima.org', memberRole: 'FACULTY' })
  await assert.rejects(() => staff.LibraryService.createReservation('b4', { memberEmail: 'm@poornima.org', memberRole: 'FACULTY' }), /limit reached/i)

  // Mark r1 READY -> sets readyExpiresAt 48h in future
  const ready = await staff.LibraryService.updateReservationStatus(r1.id, 'READY')
  assert.ok(ready.readyExpiresAt)
  // Reconcile before expiry -> 0 expired
  const before = await staff.LibraryService.reconcileExpiredReservations(Date.parse(ready.readyExpiresAt) - 60_000)
  assert.equal(before.expiredCount, 0)
  // Reconcile after 48h -> expires r1 and releases reservedCopies
  const after = await staff.LibraryService.reconcileExpiredReservations(Date.parse(ready.readyExpiresAt) + 60_000)
  assert.equal(after.expiredCount, 1)
  assert.equal(staff.db.store.get('libraryReservations').get(r1.id).status, 'EXPIRED')
  assert.equal(staff.db.store.get('libraryBooks').get('b1').reservedCopies, 0)
})

test('F06-F08 unit: assignment attachment validation blocks Base64, >10MB, and unsupported MIME types', async () => {
  const mod = await importTsModule('src/utils/assignmentSubmissionService.ts')
  assert.equal(mod.getAssignmentSubmissionId('a1', 'u1'), 'a1_u1')
  assert.throws(() => mod.validateAttachmentMeta({ fileName: 'x.pdf', fileUrl: 'data:application/pdf;base64,AAA', fileSizeBytes: 100, mimeType: 'application/pdf' }), /HTTPS/i)
  assert.throws(() => mod.validateAttachmentMeta({ fileName: 'big.pdf', fileUrl: 'https://example.com/big.pdf', fileSizeBytes: 11 * 1024 * 1024, mimeType: 'application/pdf' }), /10 MB/i)
  assert.throws(() => mod.validateAttachmentMeta({ fileName: 'bad.exe', fileUrl: 'https://example.com/bad.exe', fileSizeBytes: 100, mimeType: 'application/x-msdownload' }), /Supported attachment/i)
  const valid = mod.validateAttachmentMeta({ fileName: 'sol.pdf', fileUrl: 'https://example.com/sol.pdf', fileSizeBytes: 512000, mimeType: 'application/pdf' })
  assert.equal(valid.fileName, 'sol.pdf')
})
