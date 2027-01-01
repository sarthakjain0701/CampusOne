// Phase 6.4E Permanent Firebase Emulator Regression Suite (demo-campusone loopback ONLY)
// Covers E04 (isAuthenticated email-claim hardening & examPeriods isolation) and E01 (exact faculty dataset pagination completeness).
import assert from 'node:assert/strict';

const HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-campusone';
if (!PROJECT_ID.startsWith('demo-') || !/^(127\.0\.0\.1|localhost):\d+$/.test(HOST)) {
  throw new Error('SAFETY GUARD: phase64e_emulator requires demo-* project and loopback FIRESTORE_EMULATOR_HOST.');
}
const BASE_URL = `http://${HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

function makeJwt(claims) {
  const h = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const p = Buffer.from(JSON.stringify({
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    ...claims
  })).toString('base64url');
  return `${h}.${p}.`;
}

function toFsValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsValue) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, val]) => [k, toFsValue(val)])) } };
}
const toFields = (obj) => ({ fields: Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, toFsValue(v)])) });

async function req(method, path, token, body = undefined) {
  const headers = token ? { authorization: `Bearer ${token}` } : {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(`${BASE_URL}/${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  return { status: res.status, ok: res.ok, text: await res.text().catch(() => '') };
}

async function seed(col, id, data) {
  const r = await req('PATCH', `${col}/${encodeURIComponent(id)}`, 'owner', toFields(data));
  assert.ok(r.ok, `seed ${col}/${id} failed: ${r.status} ${r.text}`);
}

async function listAllFacultiesByPrefix(prefix) {
  const ids = new Set();
  let pageToken = '';
  for (let i = 0; i < 30; i++) {
    const qs = pageToken ? `?pageSize=300&pageToken=${encodeURIComponent(pageToken)}` : '?pageSize=300';
    const res = await fetch(`${BASE_URL}/faculties${qs}`, { headers: { authorization: 'Bearer owner' } });
    assert.ok(res.ok, `list faculties failed: ${res.status}`);
    const j = await res.json();
    for (const d of j.documents || []) {
      const id = d.name.split('/').pop();
      if (id.startsWith(prefix)) ids.add(id);
    }
    if (!j.nextPageToken) break;
    pageToken = j.nextPageToken;
  }
  return [...ids];
}

async function commitDeletes(col, ids) {
  for (let i = 0; i < ids.length; i += 200) {
    const writes = ids.slice(i, i + 200).map(id => ({ delete: `projects/${PROJECT_ID}/databases/(default)/documents/${col}/${id}` }));
    const res = await fetch(`${BASE_URL}:commit`, {
      method: 'POST',
      headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
      body: JSON.stringify({ writes })
    });
    assert.ok(res.ok, `commitDeletes failed: ${res.status}`);
  }
}

async function main() {
  let checks = 0;
  const eq = (a, b, msg) => { checks++; assert.equal(a, b, msg); };
  const ok = (cond, msg) => { checks++; assert.equal(Boolean(cond), true, msg); };

  // Seed isolated synthetic fixtures for E04
  await seed('admins', 'e04.admin@poornima.org', { uid: 'e04_adm', email: 'e04.admin@poornima.org', role: 'ADMIN', status: 'ACTIVE' });
  await seed('authorizedUsers', 'e04.student@poornima.org', { uid: 'e04_stu', email: 'e04.student@poornima.org', role: 'STUDENT', status: 'ACTIVE', name: 'E04 Active' });
  await seed('authorizedUsers', 'e04.inactive@poornima.org', { uid: 'e04_inact', email: 'e04.inactive@poornima.org', role: 'STUDENT', status: 'INACTIVE', name: 'E04 Inactive' });
  await seed('examPeriods', 'ep_e04', { name: 'E04 Exam', status: 'OPEN', startDate: '2027-02-01' });
  await seed('midTermMarks', 'mt_e04_peer', { studentId: 'e04_stu', studentEmail: 'e04.student@poornima.org', subjectId: 'SUB_E04', obtainedMarks: 18, maxMarks: 20, status: 'PUBLISHED' });

  const TOKENS = {
    validAdmin: makeJwt({ sub: 'e04_adm', user_id: 'e04_adm', email: 'e04.admin@poornima.org', email_verified: true }),
    validStudent: makeJwt({ sub: 'e04_stu', user_id: 'e04_stu', email: 'e04.student@poornima.org', email_verified: true }),
    inactiveStudent: makeJwt({ sub: 'e04_inact', user_id: 'e04_inact', email: 'e04.inactive@poornima.org', email_verified: true }),
    missingProfile: makeJwt({ sub: 'e04_noprof', user_id: 'e04_noprof', email: 'e04.noprof@poornima.org', email_verified: true }),
    missingEmailClaim: makeJwt({ sub: 'e04_noemail', user_id: 'e04_noemail' }),
    nullEmailClaim: makeJwt({ sub: 'e04_null', user_id: 'e04_null', email: null }),
    emptyEmailClaim: makeJwt({ sub: 'e04_empty', user_id: 'e04_empty', email: '' }),
    numericEmailClaim: makeJwt({ sub: 'e04_num', user_id: 'e04_num', email: 12345 }),
    boolEmailClaim: makeJwt({ sub: 'e04_bool', user_id: 'e04_bool', email: true })
  };

  // E04: isAuthenticated() email-claim hardening — clean 403 WITHOUT "Property email is undefined"
  for (const [label, tok] of [
    ['missing email claim', TOKENS.missingEmailClaim],
    ['null email claim', TOKENS.nullEmailClaim],
    ['empty email claim', TOKENS.emptyEmailClaim],
    ['numeric email claim', TOKENS.numericEmailClaim],
    ['boolean email claim', TOKENS.boolEmailClaim],
    ['unauthenticated', null],
    ['inactive student', TOKENS.inactiveStudent],
    ['missing authorizedUsers doc', TOKENS.missingProfile]
  ]) {
    const r = await req('GET', 'examPeriods', tok);
    eq(r.status, 403, `E04 ${label} must get 403 on examPeriods list`);
    ok(!/undefined/i.test(r.text), `E04 ${label} must fail cleanly without undefined property error: ${r.text}`);

    const peer = await req('GET', 'midTermMarks/mt_e04_peer', tok);
    eq(peer.status, 403, `E04 ${label} must get 403 on peer midTermMarks`);
  }

  // E04: Also verify missing-profile student cannot read arbitrary peer authorizedUsers doc
  eq((await req('GET', 'authorizedUsers/e04.student@poornima.org', TOKENS.missingProfile)).status, 403, 'E04 missing-profile denied peer authorizedUsers');
  eq((await req('GET', 'authorizedUsers/e04.student@poornima.org', TOKENS.missingEmailClaim)).status, 403, 'E04 email-less denied peer authorizedUsers');
  eq((await req('GET', 'faculties', TOKENS.missingEmailClaim)).status, 403, 'E04 email-less denied faculties read');

  // E04: Valid active student & admin still succeed
  eq((await req('GET', 'examPeriods', TOKENS.validStudent)).status, 200, 'E04 active student can read examPeriods');
  eq((await req('GET', 'examPeriods', TOKENS.validAdmin)).status, 200, 'E04 active admin can read examPeriods');
  eq((await req('GET', 'midTermMarks/mt_e04_peer', TOKENS.validStudent)).status, 200, 'E04 active student reads own published marks');
  eq((await req('GET', 'authorizedUsers/e04.student@poornima.org', TOKENS.validStudent)).status, 200, 'E04 active student reads own profile');

  // E01: Verify exact cursor-paginated read completeness across 650 synthetic faculty records (beyond 300)
  const prefix = 'e01p64e.';
  await commitDeletes('faculties', await listAllFacultiesByPrefix(prefix));
  const totalSeeded = 650;
  for (let i = 1; i <= totalSeeded; i += 200) {
    const writes = [];
    for (let j = i; j < i + 200 && j <= totalSeeded; j++) {
      const pad = String(j).padStart(3, '0');
      const id = `${prefix}${pad}@poornima.org`;
      writes.push({
        update: {
          name: `projects/${PROJECT_ID}/databases/(default)/documents/faculties/${id}`,
          ...toFields({
            uid: `e01_${pad}`,
            email: id,
            employeeId: `E01-EMP-${pad}`,
            name: j === 10 || j === 305 ? 'Dr. Duplicate E01' : `E01 Faculty ${pad}${j === 650 ? ' ZenithEnd' : ''}`,
            department: j % 2 === 0 ? 'CSE' : 'ECE',
            role: 'FACULTY',
            status: 'ACTIVE'
          })
        }
      });
    }
    const r = await fetch(`${BASE_URL}:commit`, {
      method: 'POST',
      headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
      body: JSON.stringify({ writes })
    });
    assert.ok(r.ok, `E01 seed batch failed: ${r.status}`);
  }

  // Simulate exact cursor pagination via Firestore structuredQuery orderBy name ASC (100/page)
  const seenIds = new Set();
  let lastValues = null;
  let pages = 0;
  while (pages < 20) {
    const structuredQuery = {
      from: [{ collectionId: 'faculties' }],
      orderBy: [
        { field: { fieldPath: 'name' }, direction: 'ASCENDING' },
        { field: { fieldPath: '__name__' }, direction: 'ASCENDING' }
      ],
      limit: 100,
      ...(lastValues ? { startAt: { values: lastValues, before: false } } : {})
    };
    const r = await fetch(`http://${HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents:runQuery`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKENS.validAdmin}`, 'content-type': 'application/json' },
      body: JSON.stringify({ structuredQuery })
    });
    eq(r.status, 200, `E01 page ${pages + 1} query authorized for Admin`);
    const rows = (await r.json()).filter(x => x.document);
    pages++;
    for (const row of rows) {
      const id = row.document.name.split('/').pop();
      ok(!seenIds.has(id), `E01 duplicate document returned across cursor pages: ${id}`);
      seenIds.add(id);
    }
    if (rows.length < 100) break;
    const last = rows[rows.length - 1].document;
    lastValues = [last.fields.name, { referenceValue: last.name }];
  }

  const matched650 = [...seenIds].filter(id => id === `${prefix}650@poornima.org`);
  const matched301 = [...seenIds].filter(id => id === `${prefix}301@poornima.org`);
  const matchedDups = [...seenIds].filter(id => id === `${prefix}010@poornima.org` || id === `${prefix}305@poornima.org`);
  const matchedAll = [...seenIds].filter(id => id.startsWith(prefix));
  eq(matchedAll.length, 650, 'E01 cursor scan must retrieve all 650 synthetic faculty records');
  eq(matched301.length, 1, 'E01 record 301 must be reachable');
  eq(matched650.length, 1, 'E01 record 650 must be reachable');
  eq(matchedDups.length, 2, 'E01 both duplicate-name records must be retrieved distinctly');

  // Cleanup E01 synthetic records
  await commitDeletes('faculties', matchedAll);

  console.log(JSON.stringify({ status: 'PASS', checks, e01Pages: pages, e01Total: matchedAll.length }));
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
