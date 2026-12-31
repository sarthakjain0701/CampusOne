import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { transformWithOxc } from 'vite';

async function loadTs(file, globals = {}) {
  const src = fs.readFileSync(file, 'utf8');
  const code = (await transformWithOxc(src, file, { lang: 'ts', target: 'esnext', sourcemap: false })).code;
  const ctx = vm.createContext({
    console: { info() {}, warn() {}, error() {}, log() {} },
    Set, Map, Array, Object, String, Number, Boolean, Date, Math, JSON, Error, Promise, RegExp, Blob, URL,
    ...globals,
    window: {}
  });
  ctx.window = ctx;
  Object.assign(ctx.window, globals);
  vm.runInContext(code, ctx, { filename: file });
  return ctx;
}

test('CP03/CP04: FirebaseService & CloudFunctionsService fail closed on invalid staging configs (prod ID, demo ID, missing fields, bad Worker URL)', async () => {
  const badConfigs = [
    { ENVIRONMENT: 'staging', FIREBASE_CONFIG: { projectId: 'campusone-staging-test' } }, // missing apiKey/authDomain/appId
    { ENVIRONMENT: 'staging', FIREBASE_CONFIG: { apiKey: 'k', authDomain: 'a', appId: 'i', projectId: 'poornima-attendance-syst-aa3f1' } },
    { ENVIRONMENT: 'staging', FIREBASE_CONFIG: { apiKey: 'k', authDomain: 'a', appId: 'i', projectId: 'demo-campusone' } },
    { ENVIRONMENT: 'staging', LOCAL_UAT_MODE: true, FIREBASE_CONFIG: { apiKey: 'k', authDomain: 'a', appId: 'i', projectId: 'campusone-staging-test' } },
    { ENVIRONMENT: 'staging', QUIZ_WORKER_URL: 'http://127.0.0.1:8787', FIREBASE_CONFIG: { apiKey: 'k', authDomain: 'a', appId: 'i', projectId: 'campusone-staging-test' } },
    { ENVIRONMENT: 'staging', LEAVE_WORKER_URL: 'https://poornima-attendance-syst-aa3f1.workers.dev', FIREBASE_CONFIG: { apiKey: 'k', authDomain: 'a', appId: 'i', projectId: 'campusone-staging-test' } }
  ];

  for (const cfg of badConfigs) {
    let initCalls = 0;
    const ctx = await loadTs('src/services/firebaseService.ts', {
      PAMS_CONFIG: cfg,
      location: { hostname: 'campusone-staging.vercel.app' },
      localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
      firebase: { apps: [], initializeApp() { initCalls++; return {}; }, auth: Object.assign(() => ({}), { Auth: { Persistence: { LOCAL: 'local' } } }), firestore: () => ({}) }
    });
    await ctx.FirebaseService.init();
    assert.equal(initCalls, 0, `initializeApp must NOT execute for bad staging config: ${JSON.stringify(cfg)}`);
  }

  // Secondary Auth provisioning refuses production projectId in staging mode
  let secInitCalls = 0;
  const cfCtx = await loadTs('src/services/cloudFunctionsService.ts', {
    PAMS_CONFIG: { ENVIRONMENT: 'staging', FIREBASE_CONFIG: { apiKey: 'k', authDomain: 'a', appId: 'i', projectId: 'poornima-attendance-syst-aa3f1' } },
    crypto: { getRandomValues: bytes => bytes.fill(7) },
    FirebaseService: {
      init: async () => {},
      db: {
        collection: col => ({
          doc: id => ({
            get: async () => col === 'admins' && id === 'adm@poornima.org'
              ? { exists: true, id, data: () => ({ role: 'ADMIN', status: 'ACTIVE', uid: 'adm' }) }
              : { exists: false }
          })
        })
      }
    },
    AuthorizationService: { isAdmin: () => true },
    authService: { getCurrentUser: () => ({ uid: 'adm', role: 'ADMIN', status: 'ACTIVE', email: 'adm@poornima.org' }) },
    firebase: {
      apps: [{}],
      auth: () => ({ currentUser: { uid: 'adm', email: 'adm@poornima.org' } }),
      initializeApp() { secInitCalls++; return { auth: () => ({}), delete: async () => {} }; }
    }
  });
  await assert.rejects(
    cfCtx.CloudFunctionsService.provisionUser({ name: 'Stg User', email: 'stg@poornima.org' }, 'STUDENT', { sendActivationEmail: false }),
    /Staging isolation error/
  );
  assert.equal(secInitCalls, 0, 'Secondary Auth must NOT initialize with production projectId in staging mode');
});

test('CP04: Vite staging build fails closed when staging config targets production or is missing', () => {
  const tmpBad = path.join(os.tmpdir(), `p63bc_bad_stg_${Date.now()}.json`);
  const tmpOut = path.join(os.tmpdir(), `p63bc_bad_out_${Date.now()}`);
  fs.writeFileSync(tmpBad, JSON.stringify({
    FIREBASE_CONFIG: { apiKey: 'k', authDomain: 'a.firebaseapp.com', appId: '1:1:web:1', projectId: 'poornima-attendance-syst-aa3f1' }
  }));
  try {
    assert.throws(
      () => execFileSync('cmd.exe', ['/c', 'npx', 'vite', 'build', '--outDir', tmpOut], {
        env: { ...process.env, CAMPUSONE_ENV: 'staging', CAMPUSONE_STAGING_CONFIG_FILE: tmpBad },
        stdio: 'pipe'
      }),
      /disallowed projectId|failed/i
    );
  } finally {
    fs.rmSync(tmpBad, { force: true });
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});

test('CP16: ReportService.exportReportCSV & LibraryReportsView escape quotes, commas, newlines, Unicode and neutralize formula prefixes', async () => {
  let capturedBlob = null;
  let capturedDownload = '';
  let toastMsg = '';
  const ctx = await loadTs('src/services/reportService.ts', {
    UIService: { showToast(m) { toastMsg = m; } },
    Blob: class FakeBlob { constructor(parts, opts) { this.text = parts.join(''); this.type = opts?.type; } },
    URL: { createObjectURL(b) { capturedBlob = b; return 'blob:fake'; }, revokeObjectURL() {} },
    document: {
      createElement() { return { click() {}, set download(v) { capturedDownload = v; }, href: '' }; },
      body: { appendChild() {}, removeChild() {} }
    }
  });

  ctx.ReportService.exportReportCSV({
    rows: [
      { regNo: '=CMD|calc', name: 'Aarav "Ace", शर्मा\nLine2', department: '+CSE', section: 'A', semester: 4, present: 0, absent: 2, total: 2, percentage: 0, status: 'CRITICAL' },
      { regNo: '25CS002', name: 'Diya', department: 'CSE', section: 'A', semester: 4, present: 0, absent: 0, total: 0, percentage: 0, status: 'NO_DATA' },
      { regNo: '@bad', name: 'Kabir', department: 'CSE', section: 'A', semester: 4, present: 5, absent: 0, total: 5, percentage: 100, status: 'EXCELLENT' }
    ],
    summary: { totalStudents: 3, avgPercentage: 50, lowCount: 1 }
  }, { subjectName: '=EVIL,"Sub"\nHdr', dateFrom: '2026-12-01', dateTo: '2026-12-31' });

  assert.ok(capturedBlob, 'CSV blob must be generated');
  assert.match(capturedBlob.type, /charset=utf-8/i);
  assert.ok(capturedDownload.startsWith('PAMS_Report_') && capturedDownload.endsWith('.csv'));
  assert.equal(toastMsg, 'Report exported as CSV.');
  const csv = capturedBlob.text;
  assert.ok(csv.startsWith('\uFEFF'), 'UTF-8 BOM preserves Unicode in Excel');
  assert.ok(csv.includes(`"'=CMD|calc"`), 'Formula prefix = must be neutralized');
  assert.ok(csv.includes(`"'+CSE"`), 'Formula prefix + must be neutralized');
  assert.ok(csv.includes(`"'@bad"`), 'Formula prefix @ must be neutralized');
  assert.ok(csv.includes(`"'=EVIL,""Sub""\nHdr"`), 'Meta header must be escaped & neutralized');
  assert.ok(csv.includes(`"Aarav ""Ace"", शर्मा\nLine2"`), 'Quotes, commas, Unicode, and newline must be RFC-4180 escaped');
  assert.ok(csv.includes(`"—","NO_DATA"`), 'NO_DATA row must export — instead of 0%');

  const libSrc = fs.readFileSync('src/modules/LibraryReportsView.tsx', 'utf8');
  assert.match(libSrc, /\^\[\\s\\t\\r\]\*\[=\+\\-@\\t\\r\]/, 'LibraryReportsView must neutralize formula prefixes');
});

test('CP11: Staging Worker template uses distinct name, comments out crons, and contains zero real secrets', () => {
  const stgWrangler = fs.readFileSync('cloudflare-worker/campusone-scheduler/wrangler.staging.toml.example', 'utf8');
  assert.match(stgWrangler, /name = "campusone-scheduler-staging"/);
  assert.match(stgWrangler, /# crons =/);
  assert.doesNotMatch(stgWrangler, /poornima-attendance-syst-aa3f1|BEGIN PRIVATE KEY|gserviceaccount\.com/);
  assert.equal(fs.existsSync('cloudflare-worker/campusone-scheduler/wrangler.staging.toml'), false);
});
