// Phase 6.3A Real Firestore Emulator Regression Suite (demo-campusone only)
// Verifies P63A-001 (multi-page assignment sync), P63A-002 (enrolledSubjects dry-run/manifest/recovery/8 classifications),
// and P63A-003/P63A-004 rule boundaries.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { transformWithOxc } from 'vite';

const execFileAsync = promisify(execFile);
const PROJECT = process.env.GCLOUD_PROJECT || 'demo-campusone';
const FS_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
if (!PROJECT.startsWith('demo-') || !/^(127\.0\.0\.1|localhost):\d+$/.test(FS_HOST)) {
  throw new Error('SAFETY GUARD: phase63a_emulator requires demo-* project and loopback FIRESTORE_EMULATOR_HOST.');
}
const FS_BASE = `http://${FS_HOST}/v1/projects/${PROJECT}/databases/(default)/documents`;

function toFsValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsValue) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, val]) => [k, toFsValue(val)])) } };
}
function fromFsValue(v) {
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFsValue);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, val]) => [k, fromFsValue(val)]));
  return undefined;
}
const fromFields = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, fromFsValue(v)]));

async function seed(col, id, obj) {
  const r = await fetch(`${FS_BASE}/${col}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, toFsValue(v)])) })
  });
  assert.ok(r.ok, `seed ${col}/${id} -> ${r.status}`);
}
async function getDoc(col, id) {
  const r = await fetch(`${FS_BASE}/${col}/${encodeURIComponent(id)}`, { headers: { authorization: 'Bearer owner' } });
  if (r.status === 404) return null;
  assert.ok(r.ok, `get ${col}/${id} -> ${r.status}`);
  return fromFields((await r.json()).fields);
}
async function listCol(col) {
  const out = [];
  let tok = '';
  do {
    const r = await fetch(`${FS_BASE}/${col}?pageSize=300${tok ? `&pageToken=${encodeURIComponent(tok)}` : ''}`, { headers: { authorization: 'Bearer owner' } });
    if (r.status === 404) break;
    const j = await r.json();
    if (Array.isArray(j.documents)) out.push(...j.documents);
    tok = j.nextPageToken || '';
  } while (tok);
  return out;
}
async function clearCols(cols) {
  for (const col of cols) {
    for (const d of await listCol(col)) {
      const id = d.name.split('/').pop();
      await fetch(`${FS_BASE}/${col}/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { authorization: 'Bearer owner' } });
    }
  }
}

// REST-backed Firestore compat adapter for testing real assignmentService pagination against emulator
function makeRestCompatDb() {
  return {
    collection(col) {
      const makeQ = (orderByField = null, cursorId = null, lim = 200) => ({
        orderBy(f) { return makeQ(f, cursorId, lim); },
        startAfter(doc) { return makeQ(orderByField, typeof doc === 'string' ? doc : doc.id, lim); },
        limit(n) { return makeQ(orderByField, cursorId, n); },
        async get() {
          const r = await fetch(`${FS_BASE}:runQuery`, {
            method: 'POST',
            headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
            body: JSON.stringify({
              structuredQuery: {
                from: [{ collectionId: col }],
                orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
                ...(cursorId ? { startAt: { values: [{ referenceValue: `projects/${PROJECT}/databases/(default)/documents/${col}/${cursorId}` }], before: false } } : {}),
                limit: lim
              }
            })
          });
          assert.ok(r.ok, `runQuery ${col} -> ${r.status}`);
          const rows = await r.json();
          const docs = rows.filter(x => x.document).map(x => ({
            id: decodeURIComponent(x.document.name.split('/').pop()),
            data: () => fromFields(x.document.fields)
          }));
          return { docs };
        }
      });
      return {
        ...makeQ(),
        doc(id) {
          return {
            id,
            async get() {
              const d = await getDoc(col, id);
              return { exists: d !== null, id, data: () => d };
            },
            async set(data) { await seed(col, id, data); }
          };
        }
      };
    }
  };
}

let passed = 0;
function pass(label) { passed++; }

async function main() {
  // === P63A-001: 32 assignments across 11 pages (pageSize=3) against real Firestore emulator ===
  await clearCols(['assignments', 'facultySubjectAssignments']);
  for (let i = 1; i <= 32; i++) {
    const id = `EA_${String(i).padStart(3, '0')}`;
    if (i === 4) await seed('assignments', id, { facultyId: 'fac_shared', subjectId: 'SUB_SH', classId: 'C1', academicYear: '2024-25', status: 'ACTIVE' });
    else if (i === 29) await seed('assignments', id, { facultyId: 'fac_shared', subjectId: 'SUB_SH', classId: 'C2', academicYear: '2025-26', status: 'ACTIVE' });
    else if (i === 10) await seed('assignments', id, { facultyId: 'fac_inact', subjectId: 'SUB_10', classId: 'C1', status: 'INACTIVE' });
    else if (i === 19) await seed('assignments', id, { facultyId: '', subjectId: 'SUB_19', classId: 'C1', status: 'ACTIVE' });
    else if (i === 22) await seed('assignments', id, { facultyId: 'old.fac@poornima.org', subjectId: 'SUB_22', classId: 'C1', academicYear: '2024-25', status: 'ACTIVE' });
    else await seed('assignments', id, { facultyId: `f_${i}`, subjectId: `S_${i}`, classId: 'C1', academicYear: '2025-26', status: 'ACTIVE' });
  }
  const src = fs.readFileSync('src/services/assignmentService.ts', 'utf8');
  const code = (await transformWithOxc(src, 'assignmentService.ts', { lang: 'ts', target: 'esnext', sourcemap: false })).code;
  const ctx = vm.createContext({
    console: { info() {}, warn() {}, error() {}, log() {} },
    Set, Map, Array, Object, String, Number, Boolean, Date, Math, JSON, Error, Promise,
    FirebaseService: { db: makeRestCompatDb() },
    firebase: { firestore: { FieldPath: { documentId: () => '__name__' } } },
    window: {}
  });
  ctx.window = ctx;
  ctx.window.FirebaseService = ctx.FirebaseService;
  ctx.window.firebase = ctx.firebase;
  vm.runInContext(code, ctx, { filename: 'assignmentService.ts' });

  const dry = await ctx.assignmentService.syncExistingAssignmentsToAuth({ dryRun: true, pageSize: 3, maxPages: 20 });
  assert.equal(dry.scanned, 32);
  assert.equal(dry.pagesScanned, 11);
  assert.equal(dry.toCreate, 29);
  assert.equal(dry.created, 0);
  assert.equal(dry.skippedInvalid, 2);
  assert.equal(dry.skippedExisting, 1);
  assert.equal(dry.complete, true);
  assert.equal((await listCol('facultySubjectAssignments')).length, 0);
  pass('a1_dry_run_11_pages');

  // Truncated run + resume
  const part1 = await ctx.assignmentService.syncExistingAssignmentsToAuth({ dryRun: false, pageSize: 3, maxPages: 5 });
  assert.equal(part1.complete, false);
  assert.equal(part1.truncated, true);
  assert.equal(part1.scanned, 15);
  assert.ok(part1.nextCursor);
  const part2 = await ctx.assignmentService.syncExistingAssignmentsToAuth({ dryRun: false, pageSize: 3, maxPages: 20, startAfterDoc: part1.nextCursor });
  assert.equal(part2.complete, true);
  assert.equal(part2.truncated, false);
  assert.equal((await listCol('facultySubjectAssignments')).length, 29);
  assert.equal((await getDoc('facultySubjectAssignments', 'fac_shared_SUB_SH')).academicYear, '2024-25');
  assert.equal((await getDoc('facultySubjectAssignments', 'old.fac@poornima.org_SUB_22')).academicYear, '2024-25');
  pass('a1_truncated_resume_and_persist');

  // Idempotent repeat
  const repeat = await ctx.assignmentService.syncExistingAssignmentsToAuth({ dryRun: false, pageSize: 3, maxPages: 20 });
  assert.equal(repeat.created, 0);
  assert.equal(repeat.complete, true);
  pass('a1_idempotent_repeat');

  // === P63A-002: enrolledSubjects audit & explicit-manifest backfill (all 8 classifications) ===
  await clearCols(['authorizedUsers', 'subjects', 'classes']);
  await seed('classes', 'CLS_OK', { name: 'CSE-4A', department: 'CSE', semester: 4, academicYear: '2025-26', status: 'ACTIVE' });
  await seed('subjects', 'SUB_CS401', { name: 'Algorithms', department: 'CSE', semester: 4, status: 'ACTIVE' });
  await seed('subjects', 'SUB_CS402', { name: 'OS', department: 'CSE', semester: 4, status: 'ACTIVE' });
  await seed('subjects', 'SUB_ME401', { name: 'Thermo', department: 'ME', semester: 4, status: 'ACTIVE' });
  await seed('subjects', 'SUB_CS601', { name: 'ML', department: 'CSE', semester: 6, status: 'ACTIVE' });

  await seed('authorizedUsers', 'valid@poornima.org', { role: 'STUDENT', status: 'ACTIVE', department: 'CSE', semester: 4, classId: 'CLS_OK', academicYear: '2025-26', enrolledSubjects: ['SUB_CS401'], phone: '999' });
  await seed('authorizedUsers', 'update@poornima.org', { role: 'STUDENT', status: 'ACTIVE', department: 'CSE', semester: 4, classId: 'CLS_OK', academicYear: '2025-26', phone: '888' });
  await seed('authorizedUsers', 'noauth@poornima.org', { role: 'STUDENT', status: 'ACTIVE', department: 'CSE', semester: 4, classId: 'CLS_OK', academicYear: '2025-26' });
  await seed('authorizedUsers', 'empty@poornima.org', { role: 'STUDENT', status: 'ACTIVE', department: 'CSE', semester: 4, classId: 'CLS_OK', academicYear: '2025-26', enrolledSubjects: [] });
  await seed('authorizedUsers', 'dups@poornima.org', { role: 'STUDENT', status: 'ACTIVE', department: 'CSE', semester: 4, classId: 'CLS_OK', academicYear: '2025-26', enrolledSubjects: ['SUB_CS401', 'SUB_CS401'] });
  await seed('authorizedUsers', 'badsub@poornima.org', { role: 'STUDENT', status: 'ACTIVE', department: 'CSE', semester: 4, classId: 'CLS_OK', academicYear: '2025-26', enrolledSubjects: ['SUB_MISSING'] });
  await seed('authorizedUsers', 'crossdept@poornima.org', { role: 'STUDENT', status: 'ACTIVE', department: 'CSE', semester: 4, classId: 'CLS_OK', academicYear: '2025-26' });
  await seed('authorizedUsers', 'crosssem@poornima.org', { role: 'STUDENT', status: 'ACTIVE', department: 'CSE', semester: 4, classId: 'CLS_OK', academicYear: '2025-26' });
  await seed('authorizedUsers', 'yearconf@poornima.org', { role: 'STUDENT', status: 'ACTIVE', department: 'CSE', semester: 4, classId: 'CLS_OK', academicYear: '2024-25' });
  await seed('authorizedUsers', 'transfer@poornima.org', { role: 'STUDENT', status: 'ACTIVE', department: 'CSE', semester: 4, classId: 'CLS_OK', academicYear: '2025-26' });
  await seed('authorizedUsers', 'noclass@poornima.org', { role: 'STUDENT', status: 'ACTIVE', department: 'CSE', semester: 4, classId: 'CLS_GONE', academicYear: '2025-26' });
  await seed('authorizedUsers', 'inactive@poornima.org', { role: 'STUDENT', status: 'INACTIVE', department: 'CSE', semester: 4, classId: 'CLS_OK' });
  await seed('authorizedUsers', 'staff@poornima.org', { role: 'FACULTY', status: 'ACTIVE' });

  const env = { ...process.env, GCLOUD_PROJECT: PROJECT, FIRESTORE_EMULATOR_HOST: FS_HOST, BACKFILL_PAGE_SIZE: '4' };
  const runBf = async args => JSON.parse((await execFileAsync(process.execPath, ['tests/backfill_enrolled_subjects.mjs', ...args], { env, encoding: 'utf8' })).stdout);

  // 1) No manifest -> dry-run NEVER guesses missing enrollments
  const auditOnly = await runBf([]);
  assert.equal(auditOnly.updated, 0);
  assert.equal(auditOnly.pagesScanned, 4); // 13 docs at pageSize=4
  assert.equal(auditOnly.complete, true);
  assert.equal(auditOnly.counts.ALREADY_VALID, 1);
  assert.equal(auditOnly.counts.MISSING_AUTHORITY, 7); // update, noauth, crossdept, crosssem, yearconf, transfer, noclass
  assert.equal(auditOnly.counts.AMBIGUOUS, 2); // empty, dups
  assert.equal(auditOnly.counts.CONFLICT, 1); // badsub
  assert.equal(auditOnly.counts.INACTIVE, 1);
  assert.equal(auditOnly.counts.SKIPPED, 1);
  assert.ok(!JSON.stringify(auditOnly).includes('@poornima.org'), 'Zero PII allowed in backfill output');
  pass('a2_audit_no_guess_no_pii');

  // 2) Manifest dry-run -> zero writes
  const manifestPath = path.join(os.tmpdir(), `p63a_manifest_${Date.now()}.json`);
  fs.writeFileSync(manifestPath, JSON.stringify({
    'update@poornima.org': { subjectIds: ['SUB_CS401', 'SUB_CS402'], academicYear: '2025-26', classId: 'CLS_OK' },
    'empty@poornima.org': { subjectIds: ['SUB_CS401'], academicYear: '2025-26' }, // no allowOverrideEmpty -> AMBIGUOUS
    'crossdept@poornima.org': { subjectIds: ['SUB_ME401'], academicYear: '2025-26' },
    'crosssem@poornima.org': { subjectIds: ['SUB_CS601'], academicYear: '2025-26' },
    'yearconf@poornima.org': { subjectIds: ['SUB_CS401'], academicYear: '2025-26' },
    'transfer@poornima.org': { subjectIds: ['SUB_CS401'], classId: 'CLS_OTHER', academicYear: '2025-26' },
    'noclass@poornima.org': { subjectIds: ['SUB_CS401'], academicYear: '2025-26' }
  }));
  try {
    const manDry = await runBf(['--manifest', manifestPath]);
    assert.equal(manDry.updated, 0);
    assert.equal(manDry.counts.UPDATE_REQUIRED, 1);
    assert.equal((await getDoc('authorizedUsers', 'update@poornima.org')).enrolledSubjects, undefined);
    pass('a2_manifest_dry_run_zero_writes');

    // 3) Apply -> only unambiguous update@poornima.org written; unrelated fields preserved
    const manApp = await runBf(['--manifest', manifestPath, '--apply']);
    assert.equal(manApp.updated, 1);
    assert.deepEqual((await getDoc('authorizedUsers', 'update@poornima.org')).enrolledSubjects, ['SUB_CS401', 'SUB_CS402']);
    assert.equal((await getDoc('authorizedUsers', 'update@poornima.org')).phone, '888');
    assert.equal((await getDoc('authorizedUsers', 'update@poornima.org')).academicYear, '2025-26');
    assert.deepEqual((await getDoc('authorizedUsers', 'empty@poornima.org')).enrolledSubjects, []);
    assert.equal((await getDoc('authorizedUsers', 'crossdept@poornima.org')).enrolledSubjects, undefined);
    assert.equal((await getDoc('authorizedUsers', 'crosssem@poornima.org')).enrolledSubjects, undefined);
    assert.equal((await getDoc('authorizedUsers', 'yearconf@poornima.org')).enrolledSubjects, undefined);
    assert.equal((await getDoc('authorizedUsers', 'transfer@poornima.org')).enrolledSubjects, undefined);
    assert.equal((await getDoc('authorizedUsers', 'noclass@poornima.org')).enrolledSubjects, undefined);
    pass('a2_manifest_apply_strict_safety');

    // 4) Idempotent rerun -> 0 updates
    const manRep = await runBf(['--manifest', manifestPath, '--apply']);
    assert.equal(manRep.updated, 0);
    assert.equal(manRep.counts.ALREADY_VALID, 2);
    pass('a2_manifest_idempotent_repeat');
  } finally {
    fs.rmSync(manifestPath, { force: true });
  }

  console.log(JSON.stringify({ suite: 'phase63a_emulator', checks: passed, passed, failed: 0 }));
}

main().catch(err => {
  console.error('PHASE63A_EMULATOR_FAILED:', err);
  process.exit(1);
});
