// Development Phase 2 — Automated verification for L01, L02, L03, L04, and L05.
// Uses isolated Node VM & compiled dist/ artifacts (zero production access).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();

function makeSandbox(extra = {}) {
  const storage = new Map();
  const sandbox = {
    console: { info() {}, log() {}, warn() {}, error() {} },
    Date, Math, Number, String, Boolean, Array, Object, Set, Map, JSON, Intl, Promise, Error, RegExp,
    crypto: globalThis.crypto,
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    },
    location: { hostname: '127.0.0.1' },
    document: { addEventListener() {}, getElementById: () => null, title: '' },
    PAMS_CONFIG: { ACADEMIC_YEAR: '2025–26', ROLES: { ADMIN: 'ADMIN', FACULTY: 'FACULTY', STUDENT: 'STUDENT' } },
    ...extra
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  const loadDist = (rel) => vm.runInContext(fs.readFileSync(path.join(ROOT, 'dist', rel), 'utf8'), ctx, { filename: `dist/${rel}` });
  return { sandbox, storage, loadDist };
}

test('L01: DataStore preserves existing/empty records and authService.logout clears HolidayService cache', async () => {
  const { sandbox, storage, loadDist } = makeSandbox({
    MOCK_DATA: { students: [{ id: 'MOCK1' }], faculty: [{ id: 'MF1' }], notifications: [], timetables: [] }
  });
  loadDist('js/utils/campusone.js');
  loadDist('js/services/dataStore.js');
  loadDist('js/services/holidayService.js');

  // Existing intentionally empty lists & real records must NOT be overwritten on repeated init()
  storage.set(sandbox.DataStore.STORAGE_KEYS.STUDENTS, '[]');
  storage.set(sandbox.DataStore.STORAGE_KEYS.DEPARTMENTS, JSON.stringify([{ id: 'REAL_DEPT' }]));
  sandbox.DataStore.init();
  sandbox.DataStore.init();
  assert.equal(storage.get(sandbox.DataStore.STORAGE_KEYS.STUDENTS), '[]');
  assert.equal(JSON.parse(storage.get(sandbox.DataStore.STORAGE_KEYS.DEPARTMENTS))[0].id, 'REAL_DEPT');

  // HolidayService cache cleared cleanly on logout (prevents cross-account stale cache)
  sandbox.HolidayService._holidaysCache = [{ id: 'h1', name: 'Old Session Holiday', date: '2026-01-01', status: 'ACTIVE' }];
  sandbox.HolidayService._loadedFromFirestore = true;
  sandbox.FirebaseService = { signOut: async () => {} };
  sandbox.RealtimeSyncService = { unsubscribeAll: () => {} };
  sandbox.notificationService = { clearCache: () => {} };
  sandbox.LearningResourceService = { clearCache: () => {} };
  loadDist('js/services/authService.js');

  await sandbox.authService.logout();
  assert.equal(sandbox.HolidayService._loadedFromFirestore, false);
  assert.equal(sandbox.HolidayService._holidaysCache.length, 0);
});

test('L02: AcademicYear resolver preserves display format, historical records, handles missing config & normalizes dashes', () => {
  const { sandbox, loadDist } = makeSandbox();
  loadDist('js/utils/campusone.js');

  assert.equal(sandbox.AcademicYear.getConfigured(), '2025–26');
  assert.equal(sandbox.AcademicYear.resolve(null), '2025–26');
  assert.equal(sandbox.AcademicYear.resolve('2023-24'), '2023-24', 'Must preserve historical record year');
  assert.equal(sandbox.AcademicYear.matches('2025–26', '2025-26'), true, 'Dash-insensitive comparison');
  assert.equal(sandbox.AcademicYear.matches('2025–26', '2026-27'), false);

  // Unavailable config returns null / caller fallback without guessing rollover month
  sandbox.PAMS_CONFIG.ACADEMIC_YEAR = '';
  assert.equal(sandbox.AcademicYear.getConfigured(), null);
  assert.equal(sandbox.AcademicYear.resolve(undefined, '2026-27'), '2026-27');
  assert.equal(sandbox.AcademicYear.resolve(undefined), '');
});

test('L03: campusone-provision-user package entry point confirmed missing (inactive obsolete stub)', () => {
  const pkgDir = path.join(ROOT, 'cloudflare-worker', 'campusone-provision-user');
  const pkg = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
  assert.equal(pkg.main, 'index.js');
  assert.equal(fs.existsSync(path.join(pkgDir, pkg.main)), false, 'Declared index.js is genuinely missing');
  const srcFiles = fs.existsSync(path.join(pkgDir, 'src')) ? fs.readdirSync(path.join(pkgDir, 'src')) : [];
  assert.equal(srcFiles.length, 0, 'src/ directory is empty');
});

test('L04: Long-session listener lifecycle (50 repeated navigation & workspace switches) + ERP timeout cleanup', () => {
  const { sandbox, loadDist } = makeSandbox();
  let curView = 'dashboard';
  let activeCreated = 0;
  let activeDisposed = 0;
  sandbox.App = { get currentView() { return curView; }, getStudentWorkspace: () => 'erp' };
  sandbox.authService = { getCurrentUser: () => ({ uid: 'u1', email: 'u1@poornima.org', role: 'STUDENT' }) };
  loadDist('js/services/realtimeSyncService.js');

  const startMs = Date.now();
  for (let i = 0; i < 50; i++) {
    const view = i % 2 === 0 ? 'hall-ticket' : 'exam-results';
    curView = view;
    sandbox.RealtimeSyncService.cleanupInactiveViewListeners(view, 'erp');
    sandbox.RealtimeSyncService.registerListener(`view:${view}`, () => {
      activeCreated++;
      return () => { activeDisposed++; };
    }, { scope: 'VIEW', viewId: view, workspace: 'erp' });
  }
  sandbox.RealtimeSyncService.unsubscribeAll();
  const elapsedMs = Date.now() - startMs;

  assert.equal(sandbox.RealtimeSyncService.getDiagnostics().activeCount, 0, 'Zero leaked listeners after 50 cycles + logout');
  assert.equal(activeCreated, 50);
  assert.equal(activeDisposed, 50);
  assert.ok(elapsedMs < 2000, `50 cycles completed quickly (${elapsedMs}ms)`);

  // Verify all 4 previously leaking ERP timeoutPromise races now clear timers in .finally()
  for (const viewFile of ['ExamFormView.tsx', 'ExamResultsView.tsx', 'HallTicketView.tsx', 'TimetableView.tsx']) {
    const src = fs.readFileSync(path.join(ROOT, 'src', 'erp', viewFile), 'utf8');
    assert.match(src, /Promise\.race\(\[fetchPromise,\s*timeoutPromise\]\)\.finally\(\(\)\s*=>\s*\{\s*if\s*\(reqTimeoutId\s*!==\s*undefined\)\s*clearTimeout\(reqTimeoutId\)/,
      `${viewFile} must clear request timeout on settle`);
  }
});

test('L05: Action-level checks across ExamResults, Class, Learning, Quiz, Leave, Library', async () => {
  const { sandbox, loadDist } = makeSandbox();
  let storedClass = null;
  let storedResults = [{ id: 'R1', studentId: 's1', subjectId: 'SUB1', semester: 2, academicYear: '2025–26' }];
  sandbox.authService = { getCurrentUser: () => ({ uid: 'adm1', email: 'adm1@poornima.org', role: 'ADMIN' }) };
  sandbox.AuthorizationService = { canEditResult: async () => true };
  sandbox.FirebaseService = {
    init: async () => {},
    db: {
      collection: () => ({
        add: async (data) => { storedClass = data; return { id: 'CLS_NEW' }; },
        get: async () => ({ docs: [] })
      })
    }
  };
  loadDist('js/utils/campusone.js');
  loadDist('js/services/classService.js');
  loadDist('js/services/learningService.js');
  loadDist('js/services/examResultService.js');
  loadDist('js/services/quizService.js');
  loadDist('js/services/leaveService.js');
  loadDist('js/services/librarySettingsService.js');
  loadDist('js/services/libraryService.js');

  // Dynamic AcademicYear applied to new class when omitted
  const createdClass = await sandbox.classService.addClass({ name: 'cse-2z', semester: 2, section: 'Z' });
  assert.equal(createdClass.academicYear, '2025–26');
  assert.equal(storedClass.name, 'CSE-2Z');

  // Dash-insensitive duplicate result prevention (2025-26 collides with existing 2025–26!)
  sandbox.ExamResultService.repository = {
    getAll: async () => storedResults,
    create: async (r) => { storedResults.push(r); return r; }
  };
  await assert.rejects(
    () => sandbox.ExamResultService.createResult({ studentId: 's1', subjectId: 'SUB1', semester: 2, academicYear: '2025-26', marks: 80 }),
    /Duplicate Result Entry/
  );

  // Metadata-only guard rejects embedded data: URLs in LMS
  assert.throws(
    () => sandbox.LearningResourceService.validateMetadataOnlyPayload({ title: 'PDF', fileUrl: 'data:application/pdf;base64,AA' }),
    /Firebase Storage/
  );

  // Quiz answer stripping + IST parsing
  const dirtyQuiz = { quizId: 'Q1', status: 'PUBLISHED', deadlineEpochMs: Date.now() + 3600000, answerKey: { q1: 0 }, questions: [{ id: 'q1', prompt: 'Q?', options: ['A', 'B'], correctOptionIndex: 0 }] };
  const cleanQuiz = sandbox.QuizService.sanitizeQuizForStudent(dirtyQuiz);
  assert.equal('answerKey' in cleanQuiz, false);
  assert.equal('correctOptionIndex' in cleanQuiz.questions[0], false);

  // Leave duration holiday deduplication (Sunday + official holiday on same date counted once)
  const dur = sandbox.LeaveService.calculateLeaveDuration({
    fromDate: '2026-12-21', toDate: '2026-12-27', dayMode: 'FULL_DAY',
    weeklyHolidayDays: [0], officialHolidays: [{ date: '2026-12-25', status: 'ACTIVE' }, { date: '2026-12-27', status: 'ACTIVE' }]
  });
  assert.equal(dur.chargeableDays, 5);
  assert.equal(dur.excludedTotalUnique, 2);

  // Library fine policy preserved (₹2/day overdue)
  const fine = sandbox.LibraryPolicy.calculateOverdueFine('2026-01-01', '2026-01-03', new Date('2026-01-06'));
  assert.equal(fine.fineAmount, 6);
});

test('L01/L02 extended: HolidayService failed read fallback + MidTermMarks/Assignment dynamic AcademicYear', async () => {
  const { sandbox, loadDist } = makeSandbox();
  let capturedAssign = null;
  sandbox.FirebaseService = {
    init: async () => {},
    db: {
      collection: (col) => ({
        where: () => ({ where: () => ({ where: () => ({ where: () => ({ get: async () => ({ empty: true }) }) }) }) }),
        limit: () => ({ get: async () => { if (col === 'holidays') throw new Error('offline'); return { docs: [] }; } }),
        doc: (id) => ({ id: id || 'AUTO', col })
      }),
      batch: () => ({ set: (_ref, data) => { if (!capturedAssign) capturedAssign = data; }, commit: async () => {} })
    }
  };
  loadDist('js/utils/campusone.js');
  loadDist('js/services/holidayService.js');
  loadDist('js/services/assignmentService.js');

  // Failed Firestore read must not crash or corrupt cached state
  sandbox.HolidayService._holidaysCache = [{ id: 'h_cached', date: '2026-08-15', name: 'Cached', status: 'ACTIVE' }];
  sandbox.HolidayService._loadedFromFirestore = true;
  const fallbackHolidays = await sandbox.HolidayService.fetchHolidaysFromFirestore();
  assert.equal(fallbackHolidays.length, 1);
  assert.equal(fallbackHolidays[0].id, 'h_cached');

  // assignmentService uses centralized AcademicYear when omitted, preserving historical explicit year
  await sandbox.assignmentService.addAssignment('fac1', 'sub1', 'cls1');
  assert.equal(capturedAssign.academicYear, '2025–26');
  capturedAssign = null;
  await sandbox.assignmentService.addAssignment('fac1', 'sub1', 'cls1', '2023-24');
  assert.equal(capturedAssign.academicYear, '2023-24');
});
