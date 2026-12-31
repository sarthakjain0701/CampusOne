import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { transformWithOxc } from 'vite';

async function loadTsService(file, globals = {}) {
  const src = fs.readFileSync(file, 'utf8');
  const code = (await transformWithOxc(src, file, { lang: 'ts', target: 'esnext', sourcemap: false })).code;
  const ctx = vm.createContext({
    console: { info() {}, warn() {}, error() {}, log() {} },
    Set, Map, Array, Object, String, Number, Boolean, Date, Math, JSON, Error, Promise, RegExp,
    ...globals,
    window: {}
  });
  ctx.window = ctx;
  Object.assign(ctx.window, globals);
  vm.runInContext(code, ctx, { filename: file });
  return ctx;
}

function makeAssignmentsMock(rows, { failDocId = null } = {}) {
  const targetDocs = new Map();
  const sorted = [...rows].sort((a, b) => a.id.localeCompare(b.id));
  const writes = [];
  const db = {
    collection(col) {
      if (col === 'assignments') {
        const makeQ = (cursorId = null, lim = 200) => ({
          orderBy() { return makeQ(cursorId, lim); },
          startAfter(doc) { return makeQ(typeof doc === 'string' ? doc : doc.id, lim); },
          limit(n) { return makeQ(cursorId, n); },
          async get() {
            let list = sorted;
            if (cursorId !== null) list = list.filter(r => r.id.localeCompare(cursorId) > 0);
            const slice = list.slice(0, lim);
            return { docs: slice.map(r => ({ id: r.id, data: () => ({ ...r.data }) })) };
          }
        });
        return makeQ();
      }
      if (col === 'facultySubjectAssignments') {
        return {
          doc(id) {
            return {
              id,
              async get() { return { exists: targetDocs.has(id), id, data: () => targetDocs.get(id) }; },
              async set(data) {
                if (failDocId && id === failDocId) throw new Error('Simulated partial write failure');
                writes.push({ id, data });
                targetDocs.set(id, data);
              }
            };
          }
        };
      }
      throw new Error(`Unexpected col: ${col}`);
    }
  };
  return { db, targetDocs, writes };
}

test('P63A-001: syncExistingAssignmentsToAuth paginates deterministically across 11 pages, handles exact multiples, duplicates, truncation & partial failure', async () => {
  // 0 docs
  {
    const { db, writes } = makeAssignmentsMock([]);
    const ctx = await loadTsService('src/services/assignmentService.ts', { FirebaseService: { db }, firebase: { firestore: { FieldPath: { documentId: () => '__name__' } } } });
    const rep = await ctx.assignmentService.syncExistingAssignmentsToAuth({ dryRun: false, pageSize: 3 });
    assert.deepEqual([rep.scanned, rep.created, rep.pagesScanned, rep.complete, rep.truncated, writes.length], [0, 0, 1, true, false, 0]);
  }

  // Exact multiple (9 docs, pageSize=3 -> 4th empty page proves complete=true)
  {
    const rows = Array.from({ length: 9 }, (_, i) => ({
      id: `A${String(i + 1).padStart(2, '0')}`,
      data: { facultyId: `f${i + 1}`, subjectId: `S${i + 1}`, academicYear: '2025-26', status: 'ACTIVE' }
    }));
    const { db } = makeAssignmentsMock(rows);
    const ctx = await loadTsService('src/services/assignmentService.ts', { FirebaseService: { db }, firebase: { firestore: { FieldPath: { documentId: () => '__name__' } } } });
    const rep = await ctx.assignmentService.syncExistingAssignmentsToAuth({ dryRun: false, pageSize: 3 });
    assert.equal(rep.scanned, 9);
    assert.equal(rep.created, 9);
    assert.equal(rep.pagesScanned, 4);
    assert.equal(rep.complete, true);
    assert.equal(rep.truncated, false);
    assert.equal(rep.nextCursor, null);
  }

  // 31 docs (11 pages at pageSize=3): repeated faculty across page boundaries, duplicate, inactive, invalid, email-style ID, partial failure
  const rows = [];
  for (let i = 1; i <= 31; i++) {
    const id = `ASG_${String(i).padStart(3, '0')}`;
    if (i === 5) rows.push({ id, data: { facultyId: 'fac_cross', subjectId: 'SUB_SHARED', academicYear: '2024-25', status: 'ACTIVE' } });
    else if (i === 18) rows.push({ id, data: { facultyId: 'fac_cross', subjectId: 'SUB_SHARED', academicYear: '2025-26', status: 'ACTIVE' } }); // dup across pages
    else if (i === 12) rows.push({ id, data: { facultyId: 'fac_inact', subjectId: 'SUB_12', status: 'INACTIVE' } });
    else if (i === 20) rows.push({ id, data: { facultyId: '', subjectId: 'SUB_20', status: 'ACTIVE' } });
    else if (i === 25) rows.push({ id, data: { facultyId: 'legacy.fac@poornima.org', subjectId: 'SUB_25', academicYear: '2024-25', status: 'ACTIVE' } });
    else rows.push({ id, data: { facultyId: `fac_${i}`, subjectId: `SUB_${i}`, academicYear: '2025-26', status: 'ACTIVE' } });
  }
  const { db, targetDocs, writes } = makeAssignmentsMock(rows, { failDocId: 'fac_10_SUB_10' });
  const ctx = await loadTsService('src/services/assignmentService.ts', { FirebaseService: { db }, firebase: { firestore: { FieldPath: { documentId: () => '__name__' } } } });

  // Truncation check (maxPages=4 -> 12 scanned, incomplete, nextCursor set)
  const trunc = await ctx.assignmentService.syncExistingAssignmentsToAuth({ dryRun: true, pageSize: 3, maxPages: 4 });
  assert.equal(trunc.scanned, 12);
  assert.equal(trunc.complete, false);
  assert.equal(trunc.truncated, true);
  assert.equal(trunc.nextCursor, 'ASG_012');
  assert.equal(writes.length, 0);

  // Full dry-run
  const dry = await ctx.assignmentService.syncExistingAssignmentsToAuth({ dryRun: true, pageSize: 3, maxPages: 20 });
  assert.equal(dry.scanned, 31);
  assert.equal(dry.skippedInvalid, 2); // ASG_012 inactive, ASG_020 missing facultyId
  assert.equal(dry.skippedExisting, 1); // ASG_018 dup of ASG_005 across pages
  assert.equal(dry.toCreate, 28);
  assert.equal(dry.created, 0);
  assert.equal(dry.complete, true);
  assert.equal(writes.length, 0);

  // Apply with partial write failure on fac_10_SUB_10
  const live = await ctx.assignmentService.syncExistingAssignmentsToAuth({ dryRun: false, pageSize: 3, maxPages: 20 });
  assert.equal(live.created, 27);
  assert.equal(live.errors.length, 1);
  assert.equal(targetDocs.get('fac_cross_SUB_SHARED').academicYear, '2024-25', 'Earlier page record must be preserved');
  assert.equal(targetDocs.get('legacy.fac@poornima.org_SUB_25').academicYear, '2024-25');

  // Rerun idempotent (only retry previously failed fac_10_SUB_10 -> wait, simulate recovered store by removing fail)
  const { db: dbClean } = makeAssignmentsMock(rows);
  const ctxClean = await loadTsService('src/services/assignmentService.ts', { FirebaseService: { db: dbClean }, firebase: { firestore: { FieldPath: { documentId: () => '__name__' } } } });
  const runA = await ctxClean.assignmentService.syncExistingAssignmentsToAuth({ dryRun: false, pageSize: 3 });
  assert.equal(runA.created, 28);
  assert.equal(runA.complete, true);
  const runB = await ctxClean.assignmentService.syncExistingAssignmentsToAuth({ dryRun: false, pageSize: 3 });
  assert.equal(runB.created, 0);
  assert.equal(runB.skippedExisting, 29);
});

test('P63A-002: backfill_enrolled_subjects.mjs strictly refuses non-demo projects and missing/non-loopback emulator hosts', () => {
  for (const env of [
    { GCLOUD_PROJECT: 'poornima-attendance-syst-aa3f1', FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080' },
    { GCLOUD_PROJECT: '', FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080' },
    { GCLOUD_PROJECT: 'demo-campusone', FIRESTORE_EMULATOR_HOST: '' },
    { GCLOUD_PROJECT: 'demo-campusone', FIRESTORE_EMULATOR_HOST: 'firestore.googleapis.com:443' }
  ]) {
    assert.throws(
      () => execFileSync(process.execPath, ['tests/backfill_enrolled_subjects.mjs'], { env: { ...process.env, ...env }, stdio: 'pipe' }),
      /SAFETY GUARD/
    );
  }
});

test('P63A-003: AuthorizationService never falls back to MOCK_DATA, blocks undefined===undefined, skips inactive, isolates students', async () => {
  // assignmentService absent + tempting MOCK_DATA.assignments match -> MUST deny (return [])
  const arr = v => JSON.parse(JSON.stringify(v));
  const mockTrap = {
    assignments: [{ facultyId: 'fac-1', subjectId: 'SUB-MOCK', classId: 'CLS-MOCK', status: 'ACTIVE' }],
    subjects: [{ id: 'SUB-MOCK' }],
    classes: [{ id: 'CLS-MOCK' }],
    students: [{ id: 'STU-MOCK', email: 'peer@poornima.org', classId: 'CLS-MOCK' }]
  };
  const ctxNoSvc = await loadTsService('src/services/authorizationService.ts', { MOCK_DATA: mockTrap });
  const facUser = { uid: 'fac-1', id: 'fac-1', role: 'FACULTY', email: 'fac@poornima.org' };
  assert.deepEqual(arr(await ctxNoSvc.AuthorizationService.getFacultyAssignments(facUser)), []);
  assert.equal(await ctxNoSvc.AuthorizationService.canAccessSubject(facUser, 'SUB-MOCK'), false);
  assert.equal(await ctxNoSvc.AuthorizationService.canAccessClass(facUser, 'CLS-MOCK'), false);
  assert.equal(await ctxNoSvc.AuthorizationService.canAccessStudent(facUser, 'STU-MOCK'), false);

  // Admin without Firestore getters -> [] (never MOCK_DATA)
  const adminUser = { uid: 'adm-1', role: 'ADMIN', email: 'adm@poornima.org' };
  assert.deepEqual(arr(await ctxNoSvc.AuthorizationService.getAuthorizedSubjectIds(adminUser)), []);
  assert.deepEqual(arr(await ctxNoSvc.AuthorizationService.getAuthorizedClassIds(adminUser)), []);
  assert.deepEqual(arr(await ctxNoSvc.AuthorizationService.getAuthorizedStudentIds(adminUser)), []);

  // Real-shaped assignmentService: skips INACTIVE, blocks undefined===undefined, allows assigned, denies unassigned
  const ctxWithSvc = await loadTsService('src/services/authorizationService.ts', {
    MOCK_DATA: mockTrap,
    assignmentService: {
      getAssignments: async () => [
        { facultyId: undefined, subjectId: 'SUB-UNDEF', classId: 'CLS-UNDEF', status: 'ACTIVE' },
        { facultyId: 'fac-1', subjectId: 'SUB-INACT', classId: 'CLS-1', status: 'INACTIVE' },
        { facultyId: 'fac-1', subjectId: 'SUB-OK', classId: 'CLS-1', status: 'ACTIVE' }
      ]
    },
    subjectService: { getSubjectsFromFirestore: async () => [{ id: 'SUB-FS' }] },
    classService: { getClassesFromFirestore: async () => [{ id: 'CLS-FS' }] },
    studentService: { getStudentsFromFirestore: async () => [{ id: 'stu-a', classId: 'CLS-1' }, { id: 'stu-b', classId: 'CLS-OTHER' }] }
  });

  // Faculty missing id/uid/employeeId must NOT match undefined facultyId
  assert.deepEqual(arr(await ctxWithSvc.AuthorizationService.getFacultyAssignments({ role: 'FACULTY' })), []);
  assert.deepEqual(arr(await ctxWithSvc.AuthorizationService.getAuthorizedSubjectIds(facUser)), ['SUB-OK']);
  assert.equal(await ctxWithSvc.AuthorizationService.canAccessSubject(facUser, 'SUB-OK'), true);
  assert.equal(await ctxWithSvc.AuthorizationService.canAccessSubject(facUser, 'SUB-INACT'), false);
  assert.equal(await ctxWithSvc.AuthorizationService.canAccessSubject(facUser, 'SUB-MOCK'), false);
  assert.deepEqual(arr(await ctxWithSvc.AuthorizationService.getAuthorizedStudentIds(facUser)), ['stu-a']);
  assert.equal(await ctxWithSvc.AuthorizationService.canAccessStudent(facUser, 'stu-b'), false);

  // Student own-record isolation (no peer MOCK_DATA lookup)
  const stu = { uid: 'stu-own', email: 'own@poornima.org', role: 'STUDENT' };
  assert.equal(await ctxWithSvc.AuthorizationService.canAccessStudent(stu, 'stu-own'), true);
  assert.equal(await ctxWithSvc.AuthorizationService.canAccessStudent(stu, 'STU-MOCK'), false);

  // Admin Firestore IDs
  assert.deepEqual(arr(await ctxWithSvc.AuthorizationService.getAuthorizedSubjectIds(adminUser)), ['SUB-FS']);
  assert.deepEqual(arr(await ctxWithSvc.AuthorizationService.getAuthorizedClassIds(adminUser)), ['CLS-FS']);
  assert.deepEqual(arr(await ctxWithSvc.AuthorizationService.getAuthorizedStudentIds(adminUser)), ['stu-a', 'stu-b']);

  // Librarian / Lab Assistant permissions preserved
  assert.equal(ctxWithSvc.AuthorizationService.canAccessLibrary({ role: 'LIBRARIAN' }), true);
  assert.equal(ctxWithSvc.AuthorizationService.canAccessLibrary({ role: 'LAB_ASSISTANT' }), false);
  assert.equal(ctxWithSvc.AuthorizationService.canAccessLibrary({ role: 'FACULTY' }), false);
  assert.equal(ctxWithSvc.AuthorizationService.canAccessLibrary({ role: 'STUDENT' }), true);
});

test('P63A-004: AttendanceHistoryView removes operational MOCK_DATA/DataStore fallbacks, surfaces staff errors & distinguishes No Sessions from 0%', () => {
  const src = fs.readFileSync('src/erp/AttendanceHistoryView.tsx', 'utf8');
  assert.doesNotMatch(src, /\bMOCK_DATA\b/, 'AttendanceHistoryView must not reference MOCK_DATA');
  assert.doesNotMatch(src, /DataStore\.get\('(?:CLASSES|SUBJECTS)'\)/, 'AttendanceHistoryView must not use DataStore fallback for classes/subjects');
  assert.match(src, /classService\.getClassesFromFirestore\(\)/);
  assert.match(src, /subjectService\.getSubjectsFromFirestore\(\)/);
  assert.match(src, /totalConducted > 0 \? `\$\{overallPct\}%` : '—'/);
  assert.match(src, /sub\.total > 0 \? `\$\{sub\.percentage\}%` : '—'/);
  assert.match(src, /No sessions recorded/);
  assert.equal((src.match(/if \(state\.error\)/g) || []).length >= 2, true, 'Both Student and Admin/Faculty views must render explicit error state');
});
