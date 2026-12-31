import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import vm from 'node:vm';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { transformWithOxc } from 'vite';

const execFileAsync = promisify(execFile);

test('CP07: FirebaseService.init works natively and when Promise.withResolvers is unavailable (Node 20 / older browsers)', async () => {
  const src = fs.readFileSync('src/services/firebaseService.ts', 'utf8');
  assert.doesNotMatch(src, /Promise\.withResolvers/, 'firebaseService.ts must not require ES2024 Promise.withResolvers');
  const js = (await transformWithOxc(src, 'firebaseService.ts', { lang: 'ts', target: 'esnext', sourcemap: false })).code;

  for (const disableWithResolvers of [false, true]) {
    let authCb = null;
    let initCalls = 0;
    const fakeAuth = {
      useEmulator() {},
      setPersistence: async () => {},
      onAuthStateChanged(cb) { authCb = cb; return () => {}; }
    };
    const fakeDb = { useEmulator() {} };
    const firebase = {
      apps: [],
      initializeApp() { initCalls++; firebase.apps.push({}); return {}; },
      auth: Object.assign(() => fakeAuth, { Auth: { Persistence: { LOCAL: 'local' } } }),
      firestore: () => fakeDb
    };
    const PromiseProxy = disableWithResolvers
      ? new Proxy(Promise, { get(target, prop) { return prop === 'withResolvers' ? undefined : Reflect.get(target, prop); } })
      : Promise;
    const ctx = vm.createContext({
      console: { info() {}, warn() {}, error() {}, log() {} },
      Promise: PromiseProxy,
      Set, Map, JSON, Date, Error, Object, String, Boolean, Number,
      localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
      location: { hostname: '127.0.0.1' },
      PAMS_CONFIG: { LOCAL_UAT_MODE: true, AUTH_EMULATOR_URL: 'http://127.0.0.1:9099', FIRESTORE_EMULATOR_HOST: '127.0.0.1', FIRESTORE_EMULATOR_PORT: 8080, FIREBASE_CONFIG: { projectId: 'demo-campusone' } },
      firebase,
      window: {}
    });
    ctx.window = ctx;
    vm.runInContext(js, ctx, { filename: 'firebaseService.ts' });
    assert.equal(typeof ctx.FirebaseService.init, 'function');
    const p1 = ctx.FirebaseService.init();
    const p2 = ctx.FirebaseService.init();
    assert.equal(p1, p2, 'Concurrent init() must return the same ready promise');
    assert.equal(initCalls, 1, 'initializeApp must run exactly once');
    assert.equal(typeof authCb, 'function');
    await authCb(null);
    assert.equal(await p1, null);
  }
});

test('CP08: SharedModal enforces Escape dismissal, defaultPrevented guard, connected opener focus restore and cleanup', () => {
  const src = fs.readFileSync('src/ui/Overlays.tsx', 'utf8');
  assert.match(src, /role=\{modal\.active \? 'dialog' : undefined\}/);
  assert.match(src, /aria-modal=\{modal\.active \? 'true' : undefined\}/);
  assert.match(src, /event\.key === 'Escape' && !event\.defaultPrevented/);
  assert.match(src, /event\.preventDefault\(\)/);
  assert.match(src, /closeModal\(\)/);
  assert.match(src, /opener && opener\.isConnected\) opener\.focus\(\)/);
  assert.match(src, /removeEventListener\('keydown', onKeyDown\)/);
});

test('CP10/CP12/CP13: Local Vercel, Worker template and env template stay safe and free of secrets or SPA catch-all', () => {
  const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  assert.equal(vercel.buildCommand, 'npm run build');
  assert.equal(vercel.outputDirectory, 'dist');
  assert.equal(vercel.rewrites, undefined, 'Hash routing must not rewrite missing assets to index.html');
  assert.ok(vercel.headers.some(h => h.source === '/firebase-messaging-sw.js'));
  assert.ok(vercel.headers.some(h => h.source === '/index.html'));

  const wrangler = fs.readFileSync('cloudflare-worker/campusone-scheduler/wrangler.toml.example', 'utf8');
  assert.match(wrangler, /main = "worker\.js"/);
  assert.match(wrangler, /"30 18 \* \* \*"/);
  assert.match(wrangler, /"\*\/10 \* \* \* \*"/);
  for (const key of ['ALLOWED_ORIGIN', 'FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY']) {
    assert.ok(wrangler.includes(key), `wrangler.toml.example must document ${key}`);
  }
  assert.doesNotMatch(wrangler, /BEGIN PRIVATE KEY|gserviceaccount\.com/);
  assert.equal(fs.existsSync('cloudflare-worker/campusone-scheduler/wrangler.toml'), false, 'No live wrangler.toml may be created locally');

  const envEx = fs.readFileSync('env.js.example', 'utf8');
  assert.doesNotMatch(envEx, /AIzaSy|BEGIN PRIVATE KEY|gserviceaccount\.com/);
  assert.equal(fs.existsSync('dist/env.js.example'), false, 'Template must not be emitted into dist/');
});

test('CP15: backfill_search_fields.mjs paginates across multiple nextPageToken pages and preserves prod guard', async () => {
  assert.throws(
    () => execFileSync(process.execPath, ['tests/backfill_search_fields.mjs'], {
      env: { ...process.env, GCLOUD_PROJECT: 'poornima-attendance-syst-aa3f1', FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080', ALLOW_PROD_BACKFILL: '' },
      stdio: 'pipe'
    }),
    /SAFETY GUARD/
  );

  const docs = new Map([
    ['s1@poornima.org', { name: { stringValue: '  Alice  One ' }, academicYear: { stringValue: '2025-26' } }],
    ['s2@poornima.org', { name: { stringValue: '  Bob   Two ' }, academicYear: { stringValue: '2024-25' } }]
  ]);
  const patches = [];
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    const colMatch = u.pathname.match(/\/documents\/([^/]+)$/);
    if (req.method === 'GET' && colMatch) {
      if (colMatch[1] !== 'authorizedUsers') { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}'); return; }
      const tok = u.searchParams.get('pageToken');
      const ids = tok === 'p2' ? ['s2@poornima.org'] : ['s1@poornima.org'];
      const payload = {
        documents: ids.map(id => ({ name: `projects/demo-campusone/databases/(default)/documents/authorizedUsers/${id}`, fields: docs.get(id) })),
        ...(tok === 'p2' ? {} : { nextPageToken: 'p2' })
      };
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(payload));
      return;
    }
    if (req.method === 'PATCH') {
      let body = '';
      req.on('data', d => body += d);
      req.on('end', () => {
        const id = decodeURIComponent(u.pathname.split('/').pop());
        patches.push(id);
        const parsed = JSON.parse(body);
        docs.set(id, { ...docs.get(id), ...parsed.fields });
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end('{}');
      });
      return;
    }
    res.writeHead(404); res.end();
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  try {
    const run = async args => {
      const { stdout } = await execFileAsync(process.execPath, ['tests/backfill_search_fields.mjs', ...args], {
        env: { ...process.env, GCLOUD_PROJECT: 'demo-campusone', FIRESTORE_EMULATOR_HOST: `127.0.0.1:${port}` },
        encoding: 'utf8'
      });
      return JSON.parse(stdout);
    };
    const dry = await run([]);
    assert.equal(dry.collections.authorizedUsers.scanned, 2);
    assert.equal(dry.collections.authorizedUsers.wouldUpdate, 2);
    assert.equal(dry.collections.authorizedUsers.updated, 0);
    assert.equal(patches.length, 0);

    const app = await run(['--apply']);
    assert.equal(app.collections.authorizedUsers.updated, 2);
    assert.deepEqual(patches, ['s1@poornima.org', 's2@poornima.org']);
    assert.equal(docs.get('s1@poornima.org').nameLower.stringValue, 'alice one');
    assert.equal(docs.get('s2@poornima.org').nameLower.stringValue, 'bob two');
    assert.equal(docs.get('s1@poornima.org').academicYear.stringValue, '2025-26');
    assert.equal(docs.get('s1@poornima.org').enrolledSubjects, undefined);

    const rep = await run(['--apply']);
    assert.equal(rep.collections.authorizedUsers.updated, 0);
  } finally {
    await new Promise(r => server.close(r));
  }
});
