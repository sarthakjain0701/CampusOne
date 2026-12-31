// Phase 6.4B + 6.4C Permanent Regression Suite (Node, offline, synthetic data only)
// Covers P64A-003, P64A-004, P64A-006, P64A-008, P64A-009, P64A-010, P64A-011, P64A-012.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {
  reconcileExpiredReservations
} from '../cloudflare-worker/campusone-scheduler/worker.js';

function loadDistService(relPath, extraGlobals = {}) {
  const code = fs.readFileSync(relPath, 'utf8');
  const ctx = {
    console: { log() {}, warn() {}, error() {} },
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    JSON,
    Promise,
    Error,
    RegExp,
    Intl,
    setTimeout,
    clearTimeout,
    PAMS_CONFIG: { ACADEMIC_YEAR: '2026–27' },
    AcademicYear: {
      getConfigured: () => '2026–27',
      resolve: (y, fb) => (y && String(y).trim()) || '2026–27' || fb || '',
      matches: (a, b) => String(a || '').replace(/[–—]/g, '-') === String(b || '').replace(/[–—]/g, '-')
    },
    Validation: { isRequired: v => v !== null && v !== undefined && String(v).trim() !== '' },
    ...extraGlobals
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx, { filename: relPath });
  return ctx;
}

function makeMemoryDb(seed = {}, opts = {}) {
  const tables = new Map();
  let readCount = 0;
  let queryCount = 0;
  for (const [col, docs] of Object.entries(seed)) {
    const map = new Map();
    for (const [id, data] of Object.entries(docs)) map.set(id, structuredClone(data));
    tables.set(col, map);
  }
  const getMap = (col) => {
    if (!tables.has(col)) tables.set(col, new Map());
    return tables.get(col);
  };
  const makeSnap = (entries) => ({
    docs: entries.map(([id, data]) => ({ id, data: () => structuredClone(data), ref: makeDocRef(entries.__col, id) })),
    size: entries.length,
    empty: entries.length === 0,
    forEach(cb) { this.docs.forEach(cb); }
  });
  const makeDocRef = (col, id) => ({
    id,
    path: `${col}/${id}`,
    async get() {
      readCount++;
      const d = getMap(col).get(id);
      return { id, exists: d !== undefined, data: () => (d !== undefined ? structuredClone(d) : undefined), ref: makeDocRef(col, id) };
    },
    async set(val) { getMap(col).set(id, structuredClone(val)); },
    async update(patch) {
      const cur = getMap(col).get(id) || {};
      getMap(col).set(id, { ...cur, ...structuredClone(patch) });
    },
    async delete() { getMap(col).delete(id); },
    collection(sub) { return makeCollection(`${col}/${id}/${sub}`); }
  });
  const makeCollection = (col) => {
    const filters = [];
    let orderField = null;
    let cursorId = null;
    let lim = null;
    const q = {
      doc(id = `auto_${Math.random().toString(36).slice(2, 8)}`) { return makeDocRef(col, id); },
      where(field, op, val) { filters.push([field, op, val]); return q; },
      orderBy(field) { orderField = field; return q; },
      startAfter(doc) { cursorId = typeof doc === 'string' ? doc : doc.id; return q; },
      limit(n) { lim = n; return q; },
      onSnapshot(onNext) {
        queryCount++;
        const entries = [...getMap(col).entries()].sort(([a], [b]) => a.localeCompare(b));
        const sliced = lim !== null ? entries.slice(0, lim) : entries;
        readCount += sliced.length;
        onNext({ docs: sliced.map(([id, data]) => ({ id, data: () => structuredClone(data) })) });
        return () => {};
      },
      async get() {
        queryCount++;
        let entries = [...getMap(col).entries()];
        for (const [f, op, v] of filters) {
          entries = entries.filter(([, d]) => {
            if (op === '==') return d[f] === v;
            if (op === 'in') return Array.isArray(v) && v.includes(d[f]);
            if (op === '<') return String(d[f] ?? '') < String(v ?? '');
            return false;
          });
        }
        if (orderField === '__name__' || (orderField && typeof orderField === 'object')) {
          entries.sort(([a], [b]) => a.localeCompare(b));
        } else if (orderField) {
          entries.sort(([, a], [, b]) => String(a[orderField] ?? '').localeCompare(String(b[orderField] ?? '')));
        }
        if (cursorId !== null) {
          const idx = entries.findIndex(([id]) => id === cursorId);
          entries = idx >= 0 ? entries.slice(idx + 1) : [];
        }
        if (opts.failOnQuery && opts.failOnQuery(col, queryCount)) {
          throw new Error('simulated query failure');
        }
        if (lim !== null) entries = entries.slice(0, lim);
        readCount += entries.length;
        entries.__col = col;
        return makeSnap(entries);
      }
    };
    return q;
  };
  return {
    tables,
    getReadCount: () => readCount,
    getQueryCount: () => queryCount,
    resetCounts: () => { readCount = 0; queryCount = 0; },
    collection: makeCollection,
    batch() {
      const ops = [];
      return {
        set(ref, data) { ops.push(() => ref.set(data)); },
        update(ref, data) { ops.push(() => ref.update(data)); },
        delete(ref) { ops.push(() => ref.delete()); },
        async commit() { for (const op of ops) await op(); }
      };
    },
    async runTransaction(fn) {
      const pending = [];
      const tx = {
        get: (ref) => ref.get(),
        update: (ref, data) => pending.push(() => ref.update(data)),
        set: (ref, data) => pending.push(() => ref.set(data))
      };
      const out = await fn(tx);
      for (const op of pending) await op();
      return out;
    }
  };
}

// =========================================================================
// P64A-004: Partial Fine Accounting (integer paise, legacy, zero, waivers)
// =========================================================================
test('P64A-004: partial fine payment, remaining balance, full settlement, dashboard/report/members/deleteBook consistency', async () => {
  const db = makeMemoryDb({
    libraryBooks: {
      bk1: { title: 'CLRS', status: 'ACTIVE', totalCopies: 2, availableCopies: 1, issuedCopies: 1, reservedCopies: 0 },
      bkClean: { title: 'Clean Book', status: 'ACTIVE', totalCopies: 1, availableCopies: 1, issuedCopies: 0, reservedCopies: 0 }
    },
    authorizedUsers: {
      's1@poornima.org': { email: 's1@poornima.org', uid: 'u1', name: 'Asha', role: 'STUDENT', status: 'ACTIVE' }
    },
    faculties: {},
    libraryTransactions: {},
    libraryReservations: {},
    libraryFines: {
      f1: { bookId: 'bk1', bookTitle: 'CLRS', userId: 'u1', memberEmail: 's1@poornima.org', amount: 100, amountPaid: 0, remainingBalance: 100, status: 'PENDING', createdAt: '2026-12-01T00:00:00.000Z' },
      fLegacy: { bookId: 'bk1', bookTitle: 'CLRS', userId: 'u1', memberEmail: 's1@poornima.org', amount: 50, paidAmount: 20, status: 'PARTIAL', createdAt: '2026-12-02T00:00:00.000Z' },
      fZeroRem: { bookId: 'bk1', bookTitle: 'CLRS', userId: 'u1', memberEmail: 's1@poornima.org', amount: 30, amountPaid: 30, remainingPaise: 0, remainingBalance: 0, status: 'PARTIAL', createdAt: '2026-12-03T00:00:00.000Z' },
      fWaived: { bookId: 'bk1', bookTitle: 'CLRS', userId: 'u1', memberEmail: 's1@poornima.org', amount: 25, amountPaid: 5, waivedAmount: 20, status: 'WAIVED', createdAt: '2026-12-04T00:00:00.000Z' }
    }
  });
  const ctx = loadDistService('dist/js/services/libraryService.js', {
    FirebaseService: { db },
    authService: { getCurrentUser: () => ({ role: 'ADMIN', email: 'admin@poornima.org', uid: 'adm1' }) },
    notificationService: { createDeterministicNotification: async () => {} }
  });
  const svc = ctx.LibraryService;

  // Pay ₹40 on ₹100 fine -> ₹60 remaining, status PARTIAL
  const p1 = await svc.recordFinePayment('f1', { amount: 40, paymentMethod: 'UPI' });
  assert.equal(p1.status, 'PARTIAL');
  assert.equal(p1.amountPaid, 40);
  assert.equal(p1.paidPaise, 4000);
  assert.equal(p1.remainingBalance, 60);
  assert.equal(p1.remainingPaise, 6000);

  // Overpayment rejected
  await assert.rejects(() => svc.recordFinePayment('f1', { amount: 61, paymentMethod: 'CASH' }), /exceeds remaining balance/i);
  // Zero payment rejected
  await assert.rejects(() => svc.recordFinePayment('f1', { amount: 0, paymentMethod: 'CASH' }), /greater than zero/i);
  // Zero remaining balance fine cannot accept payment (0 never replaced by original amount!)
  await assert.rejects(() => svc.recordFinePayment('fZeroRem', { amount: 1, paymentMethod: 'CASH' }), /already been paid/i);

  // Expected pending = f1 (60) + fLegacy (30) + fZeroRem (0) + fWaived (0) = ₹90
  const stats = await svc.getDashboardStats();
  assert.equal(stats.pendingFinesTotal, 90);
  const report = await svc.getReportData();
  assert.equal(report.summary.pendingFinesTotal, 90);
  assert.equal(report.summary.collectedFinesTotal, 95); // 40 + 20 + 30 + 5
  assert.equal(report.summary.waivedFinesTotal, 20);
  assert.equal(report.summary.waivedFinesCount, 1);
  const members = await svc.getMembers();
  const s1 = members.find(m => m.email === 's1@poornima.org');
  assert.equal(s1.pendingFinesTotal, 90);

  // deleteBook blocked by PARTIAL fine dependency
  const deps = await svc.getBookDependencies('bk1');
  assert.equal(deps.pendingFines, 2); // f1 & fLegacy (fZeroRem has 0 due)
  assert.equal(deps.canHardDelete, false);
  await assert.rejects(() => svc.deleteBook('bk1'), /pending fine/i);

  // Pay remaining ₹60 -> ₹0 remaining, status PAID, duplicate payment rejected
  const p2 = await svc.recordFinePayment('f1', { amount: 60, paymentMethod: 'CASH' });
  assert.equal(p2.status, 'PAID');
  assert.equal(p2.amountPaid, 100);
  assert.equal(p2.remainingBalance, 0);
  assert.equal(p2.remainingPaise, 0);
  assert.equal(p2.paymentHistory.length, 2);
  await assert.rejects(() => svc.recordFinePayment('f1', { amount: 1, paymentMethod: 'CASH' }), /already been paid/i);

  // Dashboard, report, members match at ₹30 remaining (fLegacy only)
  assert.equal((await svc.getDashboardStats()).pendingFinesTotal, 30);
  assert.equal((await svc.getReportData()).summary.pendingFinesTotal, 30);
  assert.equal((await svc.getReportData()).summary.collectedFinesTotal, 155);
  assert.equal((await svc.getMembers()).find(m => m.email === 's1@poornima.org').pendingFinesTotal, 30);
});

// =========================================================================
// P64A-006: Composite Index Integrity & Worker queryEligibleStudents Alignment
// =========================================================================
test('P64A-006: firestore.indexes.json includes authorizedUsers(department,semester,status,email) and libraryReservations(status,readyExpiresAt)', () => {
  const idx = JSON.parse(fs.readFileSync('firestore.indexes.json', 'utf8'));
  assert.ok(Array.isArray(idx.indexes) && idx.indexes.length >= 26);
  const sig = (i) => `${i.collectionGroup}|${i.queryScope}|${i.fields.map(f => `${f.fieldPath}:${f.order}`).join(',')}`;
  const sigs = idx.indexes.map(sig);
  assert.equal(sigs.length, new Set(sigs).size, 'No duplicate composite indexes');
  assert.ok(sigs.includes('authorizedUsers|COLLECTION|department:ASCENDING,semester:ASCENDING,status:ASCENDING'));
  assert.ok(sigs.includes('authorizedUsers|COLLECTION|department:ASCENDING,semester:ASCENDING,status:ASCENDING,email:ASCENDING'));
  assert.ok(sigs.includes('libraryReservations|COLLECTION|status:ASCENDING,readyExpiresAt:ASCENDING'));
  assert.deepEqual(idx.fieldOverrides, []);
});

// =========================================================================
// P64A-008: Deterministic Pagination Across Boundaries & Bounded Listener
// =========================================================================
test('P64A-008: examResultRepository, adminService, laboratoryService, bulkImportValidationService paginate completely; facultyService listener bounded', async () => {
  const examSeed = {};
  for (let i = 0; i < 520; i++) examSeed[`RES_${String(i).padStart(4, '0')}`] = { studentId: `s${i}`, subjectId: 'CS1', semester: 1, marks: 70 };
  const adminSeed = {};
  for (let i = 0; i < 210; i++) adminSeed[`a${String(i).padStart(3, '0')}@poornima.org`] = { role: 'ADMIN', status: 'ACTIVE' };
  const facSeed = {};
  for (let i = 0; i < 310; i++) facSeed[`f${String(i).padStart(3, '0')}@poornima.org`] = { role: 'FACULTY', status: 'ACTIVE' };
  const stuSeed = {};
  for (let i = 0; i < 260; i++) stuSeed[`s${String(i).padStart(3, '0')}@poornima.org`] = { email: `s${String(i).padStart(3, '0')}@poornima.org`, registrationNumber: `REG${String(i).padStart(4, '0')}` };

  const db = makeMemoryDb({
    examResults: examSeed,
    admins: adminSeed,
    faculties: facSeed,
    authorizedUsers: stuSeed,
    studentPrivateProfiles: {},
    departments: { d1: { name: 'CSE', code: 'CSE' } },
    'laboratories/LAB1/equipment': Object.fromEntries(Array.from({ length: 205 }, (_, i) => [`eq_${String(i).padStart(3, '0')}`, { name: `PC ${i}` }])),
    'laboratories/LAB1/instructions': Object.fromEntries(Array.from({ length: 205 }, (_, i) => [`in_${String(i).padStart(3, '0')}`, { text: `Rule ${i}` }]))
  });

  const examCtx = loadDistService('dist/js/services/examResultRepository.js', { FirebaseService: { db } });
  const allResults = await examCtx.examResultRepository.getAll();
  assert.equal(allResults.length, 520, 'All 520 exam results loaded across 3 pages (250+250+20)');

  db.resetCounts();
  const admCtx = loadDistService('dist/js/services/adminService.js', { FirebaseService: { db, init: async () => {} } });
  const allAdmins = await admCtx.adminService.getAdmins();
  assert.equal(allAdmins.length, 210, 'All 210 admins loaded across 2 pages (200+10)');
  assert.equal(db.getQueryCount(), 2);

  const labCtx = loadDistService('dist/js/services/laboratoryService.js', { FirebaseService: { db } });
  assert.equal((await labCtx.LaboratoryService.getLabEquipment('LAB1')).length, 205);
  assert.equal((await labCtx.LaboratoryService.getLabInstructions('LAB1')).length, 205);

  const bulkCtx = loadDistService('dist/js/services/bulkImportValidationService.js', { FirebaseService: { db } });
  const liveCtx = await bulkCtx.BulkImportValidationService._fetchLiveFirestoreContext(db);
  assert.ok(liveCtx.regNos.has('REG0259'), 'Duplicate across page boundary (index 259 > 250) detected');
  assert.ok(liveCtx.emails.has('f309@poornima.org'), 'Faculty email on page 2 detected');
  assert.ok(liveCtx.emails.has('a209@poornima.org'), 'Admin email on page 2 detected');

  let receivedLen = -1;
  const facCtx = loadDistService('dist/js/services/facultyService.js', { FirebaseService: { db, init: async () => {} } });
  const unsub = await facCtx.facultyService.listenToFaculty((list) => { receivedLen = list.length; });
  assert.equal(receivedLen, 300, 'Realtime faculty listener strictly bounded at 300');
  assert.equal(typeof unsub, 'function');
  facCtx.facultyService.stopListening();
});

// =========================================================================
// P64A-011: Worker Expired Library Reservation Reconciliation
// =========================================================================
test('P64A-011: Worker reconcileExpiredReservations handles expiry, idempotency, malformed isolation, conflicts, and pagination', async () => {
  const nowMs = Date.UTC(2026, 11, 31, 12, 0, 0);
  const expiredIso = new Date(nowMs - 1000).toISOString();
  const futureIso = new Date(nowMs + 3600_000).toISOString();

  const docs = new Map([
    ['r01_malformed', { id: 'r01_malformed', data: { status: 'READY', bookId: 'b1', readyExpiresAt: 'not-a-date' }, ver: 1 }],
    ['r02_expired', { id: 'r02_expired', data: { status: 'READY', bookId: 'b1', readyExpiresAt: expiredIso }, ver: 1 }],
    ['r03_unexpired', { id: 'r03_unexpired', data: { status: 'READY', bookId: 'b1', readyExpiresAt: futureIso }, ver: 1 }],
    ['r04_expired_exact', { id: 'r04_expired_exact', data: { status: 'READY', bookId: 'b1', readyExpiresAt: new Date(nowMs).toISOString() }, ver: 1 }],
    ['r05_pending', { id: 'r05_pending', data: { status: 'PENDING', bookId: 'b1' }, ver: 1 }],
    ['r06_fulfilled', { id: 'r06_fulfilled', data: { status: 'FULFILLED', bookId: 'b1', readyExpiresAt: expiredIso }, ver: 1 }],
    ['r07_cancelled', { id: 'r07_cancelled', data: { status: 'CANCELLED', bookId: 'b1', readyExpiresAt: expiredIso }, ver: 1 }],
    ['r08_conflict', { id: 'r08_conflict', data: { status: 'READY', bookId: 'b1', readyExpiresAt: expiredIso }, ver: 1 }]
  ]);
  const books = new Map([['b1', { reservedCopies: 2 }]]);
  let conflictOnce = true;

  const store = {
    async queryReadyReservations({ pageSize, startAfterDocId }) {
      const sorted = [...docs.values()]
        .filter(d => d.data.status === 'READY' && (!startAfterDocId || d.id.localeCompare(startAfterDocId) > 0))
        .sort((a, b) => a.id.localeCompare(b.id));
      return sorted.slice(0, pageSize);
    },
    async expireReadyReservationAtomic({ reservationId, nowMs: ts }) {
      const entry = docs.get(reservationId);
      if (!entry || entry.data.status !== 'READY') return { outcome: 'skipped_status' };
      const expMs = Date.parse(String(entry.data.readyExpiresAt));
      if (!Number.isFinite(expMs)) return { outcome: 'skipped_malformed' };
      if (ts < expMs) return { outcome: 'skipped_unexpired' };
      if (reservationId === 'r08_conflict' && conflictOnce) {
        conflictOnce = false;
        return { outcome: 'conflict' }; // simulates concurrent update retry
      }
      entry.data = { ...entry.data, status: 'EXPIRED', expiredAt: new Date(ts).toISOString() };
      entry.ver++;
      const bk = books.get(entry.data.bookId);
      bk.reservedCopies = Math.max(0, bk.reservedCopies - 1);
      return { outcome: 'expired' };
    }
  };

  // Use pageSize=2 to force multi-page cursor pagination past malformed doc
  const run1 = await reconcileExpiredReservations({ store, nowMs, pageSize: 2, maxPages: 10 });
  assert.equal(run1.expired, 3, 'r02, r04, and retried r08 expired');
  assert.equal(run1.skippedMalformed, 1, 'r01 isolated without starving queue');
  assert.equal(run1.skippedUnexpired, 1, 'r03 untouched');
  assert.equal(books.get('b1').reservedCopies, 0, 'reservedCopies decremented safely and floored at 0 (never negative!)');
  assert.equal(docs.get('r05_pending').data.status, 'PENDING');
  assert.equal(docs.get('r06_fulfilled').data.status, 'FULFILLED');
  assert.equal(docs.get('r07_cancelled').data.status, 'CANCELLED');
  assert.ok(run1.pagesScanned >= 3);

  // Repeated execution is strictly idempotent
  const run2 = await reconcileExpiredReservations({ store, nowMs, pageSize: 2, maxPages: 10 });
  assert.equal(run2.expired, 0);
  assert.equal(run2.skippedMalformed, 1);
  assert.equal(run2.skippedUnexpired, 1);
  assert.equal(books.get('b1').reservedCopies, 0);
});

// =========================================================================
// P64A-003, P64A-009, P64A-010, P64A-012: Source Guards Against Regressions
// =========================================================================
test('P64A-003/009/010/012: fail-closed marks, zero native dialogs, dynamic chart & AY, clean LAB_ASSISTANT nav', () => {
  const mtm = fs.readFileSync('src/erp/MidTermMarksView.tsx', 'utf8');
  assert.ok(!mtm.includes('state.students[0]') && !mtm.includes('students[0]'), 'No students[0] fallback');
  assert.ok(!mtm.includes("DataStore.get("), 'No DataStore.get operational fallback in MidTermMarksView');

  for (const f of ['src/erp/AdminLabReportsView.tsx', 'src/erp/LabProblemReportView.tsx', 'src/erp/SettingsView.tsx', 'src/LoginView.tsx']) {
    const src = fs.readFileSync(f, 'utf8');
    assert.ok(!/\b(window\.)?(alert|confirm|prompt)\s*\(/.test(src), `No native dialogs in ${f}`);
  }

  const fd = fs.readFileSync('src/dashboards/FacultyDashboard.tsx', 'utf8');
  assert.ok(!fd.includes("'Subject A'") && !fd.includes('[88, 76, 92]'), 'No hardcoded mock Faculty chart data');

  const hd = fs.readFileSync('src/ui/Headers.tsx', 'utf8');
  assert.ok(!hd.includes('Academic Year 25-26'), 'No hardcoded Academic Year 25-26');
  assert.ok(hd.includes('AcademicYear.resolve'), 'Uses centralized AcademicYear resolver');

  const router = fs.readFileSync('src/routing/router.ts', 'utf8');
  const labBlock = router.match(/if \(role === 'LAB_ASSISTANT'\) \{([\s\S]*?)\n    \}/)?.[1] || '';
  assert.ok(labBlock.includes("icon: 'layout-dashboard'") && labBlock.includes("icon: 'flask-conical'"), 'LAB_ASSISTANT icons defined');
  const allItemsBlock = router.match(/const allItems = \[([\s\S]*?)\];/)?.[1] || '';
  assert.ok(!allItemsBlock.includes("'LAB_ASSISTANT'"), 'No dead duplicate LAB_ASSISTANT entries in allItems');
});
