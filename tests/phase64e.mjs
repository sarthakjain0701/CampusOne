// Phase 6.4E Permanent Regression Suite (Node, offline, synthetic data only)
// Covers E01 (Faculty complete search), E02 (Change Password discoverability & forced gate),
// E03 (44px touch-target CSS contracts), and E04 (StudentData missing-profile isolation).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { transformWithOxc } from 'vite';

async function loadFacultySearchHelpers() {
  const src = fs.readFileSync('src/erp/FacultyView.tsx', 'utf8');
  // Strip React JSX module imports/exports so we evaluate pure helper functions directly.
  const helperBlock = src.slice(
    src.indexOf('export function normalizeFacultyQuery'),
    src.indexOf('function StaffDepartmentField')
  ).replace(/\bexport\s+/g, '');
  const code = (await transformWithOxc(helperBlock, 'facultyHelpers.ts', { lang: 'ts', target: 'esnext', sourcemap: false })).code;
  const ctx = vm.createContext({ String, Array });
  vm.runInContext(code, ctx, { filename: 'facultyHelpers.ts' });
  return {
    normalizeFacultyQuery: ctx.normalizeFacultyQuery,
    matchesFacultyQuery: ctx.matchesFacultyQuery,
    sortFacultyMatches: ctx.sortFacultyMatches
  };
}

async function loadStudentDataModule(globals = {}) {
  const src = fs.readFileSync('src/dashboards/StudentData.ts', 'utf8');
  const stripped = src
    .replace(/^import .*$/gm, '')
    .replace(/\bexport\s+let\s+/g, 'let ')
    .replace(/\bexport\s+class\s+/g, 'class ');
  const code = (await transformWithOxc(stripped, 'StudentData.ts', { lang: 'ts', target: 'esnext', sourcemap: false })).code;
  const windowObj = {
    setTimeout,
    clearTimeout,
    PAMS_CONFIG: { ACADEMIC_YEAR: '2026-27' },
    FirebaseService: null,
    CampusIntelligenceService: null,
    ...globals
  };
  const ctx = vm.createContext({
    console: { log() {}, warn() {}, error() {} },
    Date, Math, Number, String, Array, Object, Set, Map, JSON, Promise, Error, RegExp, Boolean,
    setTimeout, clearTimeout,
    window: windowObj,
    resetProfile: () => {},
    router: { getStudentWorkspace: () => 'erp' },
    DashboardData: class { retired = false; refresh() {} },
    ...globals
  });
  ctx.window.window = ctx.window;
  vm.runInContext(`${code}\n;globalThis.__StudentData = StudentData; globalThis.__getDashboard = () => studentDashboard;`, ctx, { filename: 'StudentData.ts' });
  return { StudentData: ctx.__StudentData, getDashboard: ctx.__getDashboard, ctx };
}

test('E01: Faculty search helpers preserve substring matching, case & whitespace normalization, duplicate determinism, and no new PII fields', async () => {
  const { normalizeFacultyQuery, matchesFacultyQuery, sortFacultyMatches } = await loadFacultySearchHelpers();

  assert.equal(normalizeFacultyQuery('  Dr.   Zenith  '), 'dr. zenith');
  assert.equal(normalizeFacultyQuery(''), '');

  const rec650 = { id: 'fac650@poornima.org', name: 'Faculty Member 650 Zenith', employeeId: 'EMP-F650', email: 'fac650@poornima.org', phone: '9999988888', department: 'CSE' };
  assert.equal(matchesFacultyQuery(rec650, normalizeFacultyQuery('zenith')), true);
  assert.equal(matchesFacultyQuery(rec650, normalizeFacultyQuery('ZENITH')), true);
  assert.equal(matchesFacultyQuery(rec650, normalizeFacultyQuery('  emp-f650  ')), true);
  assert.equal(matchesFacultyQuery(rec650, normalizeFacultyQuery('650@poornima.org')), true);
  assert.equal(matchesFacultyQuery(rec650, normalizeFacultyQuery('f650')), true);
  assert.equal(matchesFacultyQuery(rec650, normalizeFacultyQuery('member   650')), true);
  assert.equal(matchesFacultyQuery(rec650, normalizeFacultyQuery('9999988888')), false, 'Phone PII must not be newly indexed/searchable');
  assert.equal(matchesFacultyQuery(rec650, normalizeFacultyQuery('nonexistent-xyz')), false);

  const dups = sortFacultyMatches([
    { id: 'b@poornima.org', name: 'Dr. Duplicate' },
    { id: 'a@poornima.org', name: 'Dr. Duplicate' },
    { id: 'c@poornima.org', name: 'Dr. Alpha' }
  ]);
  assert.deepEqual([...dups.map(d => d.id)], ['c@poornima.org', 'a@poornima.org', 'b@poornima.org']);

  // Verify FacultyView contract: debounced progressive scan, Map dedupe, sequence tokens, safe empty state, drawer pool lookup
  const fv = fs.readFileSync('src/erp/FacultyView.tsx', 'utf8');
  assert.match(fv, /FACULTY_SEARCH_DEBOUNCE_MS\s*=\s*280/);
  assert.match(fv, /FACULTY_SEARCH_PAGE_SIZE\s*=\s*100/);
  assert.match(fv, /searchSeqRef\.current/);
  assert.match(fv, /searchPoolRef\.current\.get\(id\)/);
  assert.match(fv, /Searching all staff records/);
  assert.match(fv, /!isSearching && hasMore/);
  assert.doesNotMatch(fv, /facultyService\.getFacultyFromFirestore/, 'Must not do full collection download on every keystroke');

  const ur = fs.readFileSync('src/erp/useRoster.ts', 'utf8');
  assert.match(ur, /return \{rows,setRows,cache,cursor,menu/);
});

test('E02: Change Password voluntary access for staff roles without duplicating Admin/Student, forced gate preserved, zero insecure storage', () => {
  const profile = fs.readFileSync('src/erp/ProfileView.tsx', 'utf8');
  assert.match(profile, /\['FACULTY', 'LIBRARIAN', 'LAB_ASSISTANT'\]\.includes\(user\.role\)/);
  assert.match(profile, /router\.navigateTo\('change-password'\)/);

  const headers = fs.readFileSync('src/ui/Headers.tsx', 'utf8');
  assert.equal((headers.match(/navigateTo\('change-password'\)/g) || []).length, 2, 'Admin and Student headers retain single existing dropdown entries');

  const cpw = fs.readFileSync('src/erp/ChangePasswordView.tsx', 'utf8');
  assert.match(cpw, /const isForced = activeSession\?\.mustChangePassword === true/);
  assert.match(cpw, /isForced \? 'Update Password Required' : 'Update Password'/);
  assert.match(cpw, /!isForced \?[\s\S]*?id="btn-pwd-cancel"/);
  assert.match(cpw, /auth\/requires-recent-login/);
  assert.match(cpw, /newPwd\.length < 6/);
  assert.doesNotMatch(cpw, /localStorage\.setItem\([^)]*pwd|localStorage\.setItem\([^)]*password|sessionStorage\.setItem\([^)]*pwd|console\.log\([^)]*pwd/i);
  assert.doesNotMatch(cpw, /localStorage\.setItem\(['"][^'"]*pass/i);

  const router = fs.readFileSync('src/routing/router.ts', 'utf8');
  assert.match(router, /this\.currentView = user\.mustChangePassword \? 'change-password'/);
  assert.match(router, /if \(user\.mustChangePassword\) viewId = 'change-password'/);
  assert.match(router, /const globalRoutes = \['change-password', 'profile', 'notifications'\]/);
});

test('E03: CSS touch-target refinements enforce 44px minimum hit targets across login, headers, staff, and student workspaces', () => {
  const styles = fs.readFileSync('css/styles.css', 'utf8');
  const erp = fs.readFileSync('css/erp-overrides.css', 'utf8');
  const admin = fs.readFileSync('css/admin-portal.css', 'utf8');
  const stu = fs.readFileSync('css/student-portal.css', 'utf8');

  assert.match(styles, /\.btn-sm\s*\{[^}]*min-height:\s*44px/);
  assert.match(styles, /#login-form a\s*\{[^}]*min-height:\s*44px/);
  assert.match(erp, /\.login-toggle-pw[\s\S]*?width:\s*44px\s*!important;[\s\S]*?height:\s*44px\s*!important;/);
  assert.match(erp, /\.navbar-right \.search-box \.search-input\s*\{[^}]*height:\s*44px/);
  assert.match(admin, /\.admin-home-btn\s*\{[^}]*min-block-size:\s*44px/);
  assert.match(admin, /\.admin-search-input\s*\{[^}]*min-block-size:\s*44px/);
  for (const sel of ['.stu-mobile-menu-btn', '.stu-search-input', '.stu-ws-btn', '.stu-nav-trigger', '.stu-subnav-link', '.stu-stat-btn', '.stu-link-btn', '.stu-lms-quick-pill']) {
    const escaped = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(stu, new RegExp(`${escaped}\\s*\\{[^}]*min-(?:height|block-size):\\s*44px`), `${sel} must meet 44px target height`);
  }
});

test('E04: StudentData.fetchUpcomingExams blocks examPeriods query when profileMissing=true and handles valid, missing, error, empty, switch, logout, and retry', async () => {
  let examCalls = 0;
  let examImpl = async () => [];
  let profileImpl = async () => null;
  let currentUser = { uid: 'u_miss', email: 'missing@poornima.org', role: 'STUDENT', name: 'Missing Stu' };

  const { StudentData } = await loadStudentDataModule({
    ExamFormService: {
      getExamPeriods: async () => { examCalls++; return examImpl(); },
      isExamPeriodExpired: (p) => Boolean(p.expired)
    },
    studentService: {
      resolveStudentProfile: async (u) => profileImpl(u)
    },
    authService: {
      getCurrentUser: () => currentUser
    },
    LibraryService: { getStudentLibrarySummary: async () => ({ issued: 0, overdue: 0, fine: 0 }) }
  });

  // 1. Direct profileMissing === true -> zero examPeriods query
  {
    examCalls = 0;
    const sd = new StudentData();
    sd.profileMissing = true;
    await sd.fetchUpcomingExams();
    assert.equal(examCalls, 0, 'Must NOT query examPeriods when profileMissing=true');
    assert.deepEqual([...sd.upcomingExams], []);
    assert.equal(sd.examPeriodCount, null);
    assert.equal(sd.nextExamInfo, null);
    assert.equal(sd.loading.exams, false);
    assert.equal(sd.errors.exams, false);
  }

  // 2. Missing profile resolved via fetchStudentData + loadErpData -> zero examPeriods query
  {
    examCalls = 0;
    profileImpl = async () => null;
    const sd = new StudentData();
    await sd.ensureProfileAndLoadWorkspace(currentUser);
    assert.equal(sd.profileMissing, true);
    assert.equal(examCalls, 0, 'ensureProfileAndLoadWorkspace must skip examPeriods when profile missing');
    assert.equal(sd.errors.exams, false);
  }

  // 3. Failed profile resolution -> errors.student=true, no crash, still skips examPeriods
  {
    examCalls = 0;
    profileImpl = async () => { throw new Error('Simulated profile fetch failure'); };
    const sd = new StudentData();
    await sd.ensureProfileAndLoadWorkspace(currentUser);
    assert.equal(sd.errors.student, true);
    assert.equal(sd.loading.student, false);
  }

  // 4. Valid profile + sorted open/upcoming exams (filters out CLOSED and expired)
  {
    examCalls = 0;
    profileImpl = async () => ({ id: 'ok@poornima.org', uid: 'u_ok', email: 'ok@poornima.org', department: 'CSE', semester: 4, section: 'A' });
    examImpl = async () => [
      { id: 'ex_late', name: 'Final', status: 'UPCOMING', startDate: '2027-05-10' },
      { id: 'ex_early', name: 'Mid Term', status: 'OPEN', startDate: '2027-02-01' },
      { id: 'ex_exp', name: 'Expired', status: 'OPEN', startDate: '2026-01-01', expired: true },
      { id: 'ex_closed', name: 'Closed', status: 'CLOSED', startDate: '2026-12-01' }
    ];
    const sd = new StudentData();
    await sd.ensureProfileAndLoadWorkspace({ uid: 'u_ok', email: 'ok@poornima.org', role: 'STUDENT', name: 'Ok Stu' });
    assert.equal(sd.profileMissing, false);
    assert.equal(examCalls, 1);
    assert.equal(sd.examPeriodCount, 2);
    assert.equal(sd.nextExamInfo?.id, 'ex_early');
    assert.deepEqual([...sd.upcomingExams.map(e => e.id)], ['ex_early', 'ex_late']);
  }

  // 5. Empty exam periods
  {
    examCalls = 0;
    examImpl = async () => [];
    const sd = new StudentData();
    sd.profileMissing = false;
    await sd.fetchUpcomingExams();
    assert.equal(examCalls, 1);
    assert.equal(sd.examPeriodCount, 0);
    assert.equal(sd.nextExamInfo, null);
    assert.deepEqual([...sd.upcomingExams], []);
  }

  // 6. Failed Firestore request
  {
    examCalls = 0;
    examImpl = async () => { throw new Error('Firestore permission-denied'); };
    const sd = new StudentData();
    sd.profileMissing = false;
    await sd.fetchUpcomingExams();
    assert.equal(examCalls, 1);
    assert.equal(sd.errors.exams, true);
    assert.equal(sd.loading.exams, false);
  }

  // 7. Retry after valid profile becomes available + session switch / logout retires old instance
  {
    examCalls = 0;
    profileImpl = async () => null;
    const sd = new StudentData();
    await sd.ensureProfileAndLoadWorkspace(currentUser);
    assert.equal(sd.profileMissing, true);
    assert.equal(examCalls, 0);

    // Profile later becomes valid; retryErp re-resolves when myStudent is cleared or via fresh session
    profileImpl = async () => ({ id: 'missing@poornima.org', uid: 'u_miss', email: 'missing@poornima.org', department: 'CSE', semester: 4, section: 'A' });
    examImpl = async () => [{ id: 'ex_retry', name: 'Retry Exam', status: 'OPEN', startDate: '2027-03-01' }];
    sd.myStudent = null;
    sd.retryErp();
    await new Promise(r => setTimeout(r, 20));
    assert.equal(sd.profileMissing, false);
    assert.equal(sd.examPeriodCount, 1);
    assert.equal(sd.nextExamInfo?.id, 'ex_retry');

    // Logout / session switch retires old instance
    sd.resetSessionState();
    assert.equal(sd.retired, true);
  }
});
