// Phase 3 live Firebase Emulator REST rules & persistence test (demo-campusone only).
// Tests F01-F05, F06-F08 (assignments + versions + protected evaluations), and F09 (quizAttempts).
import assert from 'node:assert/strict'

const HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080'
const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-campusone'
const BASE_URL = `http://${HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents`

function makeJwt(uid, email) {
  const h = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')
  const p = Buffer.from(JSON.stringify({
    sub: uid, user_id: uid, email, email_verified: true,
    iss: `https://securetoken.google.com/${PROJECT_ID}`, aud: PROJECT_ID
  })).toString('base64url')
  return `${h}.${p}.`
}

const TOKENS = {
  owner: 'owner',
  admin: makeJwt('adm1', 'admin@poornima.org'),
  lib: makeJwt('lib1', 'lib@poornima.org'),
  fac: makeJwt('fac1', 'fac@poornima.org'),
  facOther: makeJwt('fac2', 'fac2@poornima.org'),
  labAst: makeJwt('lab1', 'labast@poornima.org'),
  stu1: makeJwt('stu1', 'stu1@poornima.org'),
  stu2: makeJwt('stu2', 'stu2@poornima.org')
}

function toFsValue(v) {
  if (v === null || v === undefined) return { nullValue: null }
  if (typeof v === 'boolean') return { booleanValue: v }
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }
  if (typeof v === 'string') return { stringValue: v }
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsValue) } }
  const fields = {}
  for (const [k, val] of Object.entries(v)) fields[k] = toFsValue(val)
  return { mapValue: { fields } }
}

function toFields(obj) {
  const fields = {}
  for (const [k, v] of Object.entries(obj)) fields[k] = toFsValue(v)
  return { fields }
}

async function req(method, path, token, body = undefined) {
  const headers = { authorization: `Bearer ${token}` }
  if (body !== undefined) headers['content-type'] = 'application/json'
  const res = await fetch(`${BASE_URL}/${path}`, {
    method, headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  })
  return { status: res.status, ok: res.ok, json: await res.json().catch(() => ({})) }
}

async function commitWithRequestTime(docPath, data, tsFields, token) {
  const res = await fetch(`http://${HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents:commit`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      writes: [{
        update: { name: `projects/${PROJECT_ID}/databases/(default)/documents/${docPath}`, fields: toFields(data).fields },
        updateTransforms: tsFields.map(f => ({ fieldPath: f, setToServerValue: 'REQUEST_TIME' }))
      }]
    })
  })
  return { status: res.status, ok: res.ok }
}

async function seed(col, id, data) {
  const r = await req('PATCH', `${col}/${encodeURIComponent(id)}`, TOKENS.owner, toFields(data))
  assert.equal(r.ok, true, `Seed failed for ${col}/${id}: ${r.status}`)
}

async function main() {
  let checks = 0
  const ok = (cond, msg) => { checks++; assert.equal(cond, true, msg) }
  const eq = (actual, expected, msg) => { checks++; assert.equal(actual, expected, msg) }

  await seed('admins', 'admin@poornima.org', { uid: 'adm1', email: 'admin@poornima.org', role: 'ADMIN', status: 'ACTIVE', name: 'Admin' })
  await seed('faculties', 'lib@poornima.org', { uid: 'lib1', email: 'lib@poornima.org', role: 'LIBRARIAN', status: 'ACTIVE', name: 'Librarian' })
  await seed('faculties', 'fac@poornima.org', { uid: 'fac1', email: 'fac@poornima.org', role: 'FACULTY', status: 'ACTIVE', name: 'Prof. Sharma', department: 'CSE', assignedSubjects: ['SUB_DSA'] })
  await seed('faculties', 'fac2@poornima.org', { uid: 'fac2', email: 'fac2@poornima.org', role: 'FACULTY', status: 'ACTIVE', name: 'Prof. Other', department: 'ECE', assignedSubjects: ['SUB_ECE'] })
  await seed('faculties', 'labast@poornima.org', { uid: 'lab1', email: 'labast@poornima.org', role: 'LAB_ASSISTANT', status: 'ACTIVE', name: 'Lab Assistant' })
  await seed('authorizedUsers', 'stu1@poornima.org', { uid: 'stu1', email: 'stu1@poornima.org', role: 'STUDENT', status: 'ACTIVE', name: 'Alice', department: 'CSE', semester: 4, rollNumber: 'CS01' })
  await seed('authorizedUsers', 'stu2@poornima.org', { uid: 'stu2', email: 'stu2@poornima.org', role: 'STUDENT', status: 'ACTIVE', name: 'Bob', department: 'ECE', semester: 2, rollNumber: 'EC01' })
  await seed('libraryBooks', 'bk1', { title: 'Clean Code', author: 'Robert Martin', isbn: '9780132350884', category: 'CS', totalCopies: 2, availableCopies: 1, issuedCopies: 1, reservedCopies: 0, status: 'ACTIVE' })
  await seed('libraryBooks', 'bkUnused', { title: 'Unused Book', author: 'Author X', isbn: '0000000000001', category: 'Math', totalCopies: 1, availableCopies: 1, issuedCopies: 0, reservedCopies: 0, status: 'ACTIVE' })
  await seed('libraryTransactions', 'tx1', { bookId: 'bk1', copyId: 'cp1', bookTitle: 'Clean Code', userId: 'stu1', memberEmail: 'stu1@poornima.org', status: 'ISSUED', issueDate: '2026-12-01T00:00:00.000Z', dueDate: '2026-12-16T00:00:00.000Z', fineAmount: 0 })
  await seed('libraryFines', 'fine1', { bookId: 'bk1', bookTitle: 'Clean Code', userId: 'stu1', memberEmail: 'stu1@poornima.org', amount: 14, amountPaid: 0, remainingBalance: 14, status: 'PENDING', createdAt: '2026-12-20T00:00:00.000Z' })
  await seed('learningResources', 'asgn1', { title: 'DSA Assignment 1', subjectId: 'SUB_DSA', resourceType: 'ASSIGNMENT', status: 'ACTIVE', dueDate: '2099-12-31' })
  await seed('quizAttempts', 'qz1_stu1', { quizId: 'qz1', studentUid: 'stu1', studentEmail: 'stu1@poornima.org', status: 'IN_PROGRESS', effectiveDeadlineEpochMs: Date.now() + 60000 })

  // F01: Member reads & isolation
  ok((await req('GET', 'authorizedUsers/stu1@poornima.org', TOKENS.lib)).ok, 'F01 lib read stu1')
  ok((await req('GET', 'faculties/fac@poornima.org', TOKENS.lib)).ok, 'F01 lib read fac')
  eq((await req('GET', 'authorizedUsers/stu2@poornima.org', TOKENS.stu1)).status, 403, 'F01 stu1 denied peer')

  // F02: Fine partial/full payments + Admin-only waiver + immutable ledger
  eq((await req('PATCH', 'libraryFines/fine1?updateMask.fieldPaths=status', TOKENS.stu1, toFields({ status: 'PAID' }))).status, 403, 'F02 stu denied fine write')
  eq((await req('PATCH', 'libraryFines/fine1?updateMask.fieldPaths=status', TOKENS.lib, toFields({ status: 'WAIVED' }))).status, 403, 'F02 lib denied waive')
  ok((await req('PATCH', 'libraryFines/fine1?updateMask.fieldPaths=status&updateMask.fieldPaths=amountPaid', TOKENS.lib, toFields({ status: 'PARTIAL', amountPaid: 6 }))).ok, 'F02 lib partial pay')
  ok((await req('PATCH', 'libraryFineLedger/led1', TOKENS.lib, toFields({ fineId: 'fine1', type: 'PAYMENT', amount: 6 }))).ok, 'F02 lib payment ledger create')
  eq((await req('PATCH', 'libraryFineLedger/led2', TOKENS.lib, toFields({ fineId: 'fine1', type: 'WAIVER', amount: 8 }))).status, 403, 'F02 lib denied waiver ledger')
  eq((await req('DELETE', 'libraryFineLedger/led1', TOKENS.admin)).status, 403, 'F02 ledger immutable')
  ok((await req('PATCH', 'libraryFines/fine1?updateMask.fieldPaths=status', TOKENS.admin, toFields({ status: 'WAIVED' }))).ok, 'F02 admin can waive')

  // F03: Reports read & peer loan isolation
  eq((await req('GET', 'libraryTransactions/tx1', TOKENS.stu2)).status, 403, 'F03 peer tx denied')

  // F04: Student, Faculty, and Lab Assistant self-reservations + strict ownership
  ok((await req('PATCH', 'libraryReservations/rStu', TOKENS.stu1, toFields({ bookId: 'bk1', memberEmail: 'stu1@poornima.org', userId: 'stu1', status: 'PENDING' }))).ok, 'F04 stu self reserve')
  ok((await req('PATCH', 'libraryReservations/rFac', TOKENS.fac, toFields({ bookId: 'bk1', memberEmail: 'fac@poornima.org', userId: 'fac1', status: 'PENDING' }))).ok, 'F04 fac self reserve')
  ok((await req('PATCH', 'libraryReservations/rLab', TOKENS.labAst, toFields({ bookId: 'bk1', memberEmail: 'labast@poornima.org', userId: 'lab1', status: 'PENDING' }))).ok, 'F04 labAst self reserve')
  eq((await req('PATCH', 'libraryReservations/rSpoof', TOKENS.stu1, toFields({ bookId: 'bk1', memberEmail: 'stu2@poornima.org', userId: 'stu2', status: 'PENDING' }))).status, 403, 'F04 spoof denied')
  eq((await req('PATCH', 'libraryReservations/rStu?updateMask.fieldPaths=status', TOKENS.stu1, toFields({ status: 'READY' }))).status, 403, 'F04 stu denied READY')
  ok((await req('PATCH', 'libraryReservations/rStu?updateMask.fieldPaths=status', TOKENS.stu1, toFields({ status: 'CANCELLED' }))).ok, 'F04 stu self cancel')
  eq((await req('PATCH', 'libraryBooks/bk1?updateMask.fieldPaths=reservedCopies', TOKENS.stu1, toFields({ reservedCopies: 1 }))).status, 403, 'F04 stu denied book write')

  // F05: Book edit, archive, delete
  ok((await req('PATCH', 'libraryBooks/bk1?updateMask.fieldPaths=title', TOKENS.lib, toFields({ title: 'Clean Code 2nd Ed' }))).ok, 'F05 lib edit book')
  eq((await req('PATCH', 'libraryBooks/bk1?updateMask.fieldPaths=title', TOKENS.stu1, toFields({ title: 'Hacked' }))).status, 403, 'F05 stu denied edit')
  ok((await req('DELETE', 'libraryBooks/bkUnused', TOKENS.lib)).ok, 'F05 lib delete clean book')

  // F06: Assignment submission create + strict fields
  const subDoc = {
    submissionId: 'asgn1_stu1', assignmentId: 'asgn1', assignmentTitle: 'DSA Assignment 1',
    subjectId: 'SUB_DSA', courseId: 'SUB_DSA', facultyId: 'fac1', academicYear: '2026-27',
    studentUid: 'stu1', studentEmail: 'stu1@poornima.org', studentName: 'Alice',
    textContent: 'Solution v1', attachmentMeta: null, currentVersion: 1, status: 'SUBMITTED', isLate: false
  }
  ok((await commitWithRequestTime('assignmentSubmissions/asgn1_stu1', subDoc, ['submittedAt', 'createdAt', 'updatedAt'], TOKENS.stu1)).ok, 'F06 stu1 submit v1')
  eq((await req('GET', 'assignmentSubmissions/asgn1_stu1', TOKENS.stu2)).status, 403, 'F06 peer denied read')
  eq((await req('GET', 'assignmentSubmissions/asgn1_stu1', TOKENS.facOther)).status, 403, 'F06 unassigned faculty denied')
  ok((await req('GET', 'assignmentSubmissions/asgn1_stu1', TOKENS.fac)).ok, 'F06 assigned faculty read')
  // Student cannot inject marks/feedback
  eq((await commitWithRequestTime('assignmentSubmissions/asgn1_stu1', { ...subDoc, marks: 100 }, ['submittedAt', 'createdAt', 'updatedAt'], TOKENS.stu1)).status, 403, 'F06 marks tamper denied')

  // F07: Version history immutable + resubmission allowed before deadline
  ok((await commitWithRequestTime('assignmentSubmissions/asgn1_stu1/versions/v1', {
    versionNumber: 1, studentUid: 'stu1', studentEmail: 'stu1@poornima.org', textContent: 'Solution v1'
  }, ['submittedAt'], TOKENS.stu1)).ok, 'F07 create version v1')
  eq((await req('DELETE', 'assignmentSubmissions/asgn1_stu1/versions/v1', TOKENS.admin)).status, 403, 'F07 version immutable')

  // F08: Protected evaluations — draft hidden from student, published visible, marks bounded
  const draftEval = {
    assignmentId: 'asgn1', subjectId: 'SUB_DSA', studentUid: 'stu1', studentEmail: 'stu1@poornima.org',
    submissionVersion: 1, marks: 18, maxMarks: 20, feedback: 'Draft note', feedbackPublished: false,
    evaluatedByUid: 'fac1', evaluatedByEmail: 'fac@poornima.org'
  }
  ok((await commitWithRequestTime('assignmentEvaluations/asgn1_stu1', draftEval, ['evaluatedAt'], TOKENS.fac)).ok, 'F08 faculty save draft eval')
  eq((await req('GET', 'assignmentEvaluations/asgn1_stu1', TOKENS.stu1)).status, 403, 'F08 unpublished eval hidden from student')
  eq((await commitWithRequestTime('assignmentEvaluations/asgn1_stu1', { ...draftEval, marks: 25 }, ['evaluatedAt'], TOKENS.fac)).status, 403, 'F08 marks > maxMarks denied')
  ok((await commitWithRequestTime('assignmentEvaluations/asgn1_stu1', { ...draftEval, feedbackPublished: true, feedback: 'Great work!' }, ['evaluatedAt'], TOKENS.fac)).ok, 'F08 faculty publish eval')
  ok((await req('GET', 'assignmentEvaluations/asgn1_stu1', TOKENS.stu1)).ok, 'F08 published eval visible to student')
  eq((await commitWithRequestTime('assignmentEvaluations/asgn1_stu1', { ...draftEval, marks: 20, feedbackPublished: true }, ['evaluatedAt'], TOKENS.stu1)).status, 403, 'F08 student denied eval tamper')

  // F09: quizAttempts owner read allowed, peer denied, direct client write denied
  ok((await req('GET', 'quizAttempts/qz1_stu1', TOKENS.stu1)).ok, 'F09 owner read attempt')
  eq((await req('GET', 'quizAttempts/qz1_stu1', TOKENS.stu2)).status, 403, 'F09 peer denied attempt')
  eq((await req('PATCH', 'quizAttempts/qz1_stu1?updateMask.fieldPaths=status', TOKENS.stu1, toFields({ status: 'FINALIZED' }))).status, 403, 'F09 client write attempt denied')

  console.log(JSON.stringify({ emulator: PROJECT_ID, checks, passed: checks, failed: 0 }))
}

main().catch(err => {
  console.error(err)
  process.exitCode = 1
})
