// node --test tests/phase1.mjs (Node 22.13+). No network or Firebase SDK.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import vm from 'node:vm'

function load(services, globals = {}) {
  const context = vm.createContext({ console: { error() {}, warn() { assert.fail('unexpected warning') } }, ...globals })
  context.window = context
  for (const name of services) {
    const code = readFileSync('src/services/' + name + '.ts', 'utf8')
    vm.runInContext(stripTypeScriptTypes(code), context)
  }
  return context
}

const admin = { role: 'ADMIN', email: 'admin@poornima.org' }
const student = { role: 'STUDENT', uid: 'u', email: 'student@poornima.org' }
const faculty = { role: 'FACULTY' }

test('BUG-02 staff provisioning preserves the admin session and rolls back a failed batch', async () => {
  const currentUser = { ...admin }
  const primary = { currentUser }
  const writes = []
  let fail = false, removed = 0, closed = 0
  const secondary = {
    async createUserWithEmailAndPassword() {
      return { user: { uid: 'new', async updateProfile() {}, async delete() { removed++ } } }
    },
    async signOut() {}
  }
  const db = {
    collection: name => ({ doc: id => ({
      path: name + '/' + id,
      get: async () => ({ exists: name === 'admins' && id === admin.email, data: () => ({ ...admin, status: 'ACTIVE' }) })
    }) }),
    batch: () => ({
      set: (ref, data) => writes.push([ref.path, data.role]),
      async commit() { if (fail) throw Error('offline') }
    })
  }
  const { facultyService } = load(['cloudFunctionsService', 'facultyService'], {
    crypto: globalThis.crypto,
    Validation: { validateForm: () => ({ isValid: true }) },
    FirebaseService: { db, async init() {} },
    firebase: { auth: () => primary, firestore: {},
      initializeApp: () => ({ auth: () => secondary, async delete() { closed++ } }) }
  })
  const data = { name: 'Demo', email: 'Staff@poornima.org', employeeId: 'test', department: 'Math' }
  for (const staffRole of ['FACULTY', 'LIBRARIAN', 'LAB_ASSISTANT']) {
    writes.length = 0
    await facultyService.addFaculty({ ...data, staffRole })
    assert.deepEqual(writes, [['faculties/staff@poornima.org', staffRole], ['users/new', staffRole.toLowerCase()]])
  }
  fail = true
  await assert.rejects(facultyService.addFaculty(data), /rolled back/)
  assert.equal(removed, 1)
  assert.equal(closed, 4)
  assert.equal(primary.currentUser, currentUser)
})
const input = { studentId: 'u', subjectId: 'math', sectionId: 'A', semester: 2, marks: 76 }

function exams() {
  const records = new Map()
  const snapshot = id => ({ id, exists: records.has(id), data: () => records.get(id) })
  const collection = {
    where() { return this }, limit() { return this },
    async get() { return { docs: Array.from(records.keys(), snapshot) } },
    async add(data) { records.set('firestore-id', data); return { id: 'firestore-id' } },
    doc: id => ({
      get: async () => snapshot(id),
      update: async data => { assert.ok(records.has(id)); Object.assign(records.get(id), data) },
      delete: async () => { assert.ok(records.delete(id)) }
    })
  }
  const ctx = load(['authorizationService', 'examResultRepository', 'examResultService'], {
    FirebaseService: { db: { collection: name => { assert.equal(name, 'examResults'); return collection } } },
    Validation: { isRequired: Boolean }
  })
  return { service: ctx.ExamResultService, auth: ctx.AuthorizationService, records, collection }
}

test('BUG-01/03 create, reject duplicate, correct, search, publish, withdraw and delete by Firestore ID', async () => {
  const { service, records } = exams()
  await assert.rejects(service.createResult({ ...input, marks: '' }, admin), /required/)
  await assert.rejects(service.createResult({ ...input, maxMarks: 0 }, admin), /positive/)
  await assert.rejects(service.createResult({ ...input, marks: 101 }, admin), /exceed/)
  const { id } = await service.createResult(input, admin)
  assert.equal(id, 'firestore-id')
  assert.equal(records.size, 1)
  assert.equal((await service.getResultById(id)).sectionId, 'A')
  await assert.rejects(service.createResult({ ...input, semester: '2' }, admin), /Duplicate/)
  assert.equal((await service.searchResults({ semester: '2', status: 'UNPUBLISHED' }, admin))[0].id, id)
  const visible = async () => (await service.getPublishedResults('u', 2, student)).length
  assert.equal(await visible(), 0)
  await service.updateResult(id, { marks: 91 }, admin)
  assert.equal(records.get(id).grade, 'O')
  await service.publishResult(id, admin)
  assert.equal(await visible(), 1)
  await service.unpublishResult(id, admin)
  assert.equal(await visible(), 0)
  await service.deleteResult(id, admin)
  assert.equal(records.size, 0)
  await assert.rejects(service.deleteResult(id, admin), /not found/)
})

test('BUG-01 failed lookup never permits creation', async () => {
  const { service, records, collection } = exams()
  collection.get = async () => { throw Error('offline') }
  await assert.rejects(service.createResult(input, admin), /offline/)
  assert.equal(records.size, 0)
})

test('BUG-03 delayed subject and class permissions, denied writes, failed deletion', async () => {
  const { service, auth, records } = exams()
  const { id } = await service.createResult(input, admin)
  auth.canAccessSubject = async (_, subject) => subject === 'math'
  auth.canAccessClass = async (_, section) => section === 'B'
  for (const actor of [faculty, student, null]) {
    await assert.rejects(service.createResult(input, actor), /Access Denied/)
    await assert.rejects(service.updateResult(id, { marks: 0 }, actor), /Access Denied/)
    for (const method of ['publishResult', 'unpublishResult', 'deleteResult']) {
      await assert.rejects(service[method](id, actor), /Access Denied/)
    }
  }
  assert.equal(records.get(id).marks, 76)
  auth.canAccessClass = async (_, section) => section === 'A'
  await service.updateResult(id, { marks: 84 }, faculty)
  await assert.rejects(service.updateResult(id, { subjectId: 'other' }, faculty), /Access Denied/)
  await service.publishResult(id, faculty)
  await service.unpublishResult(id, faculty)
  await assert.rejects(service.deleteResult(id, faculty), /Access Denied/)
  service.repository.delete = async () => false
  await assert.rejects(service.deleteResult(id, admin), /Unable to delete/)
})

test('BUG-04 missing, denied, own, peer, and network failures stay distinct', async () => {
  const collection = { doc: id => ({ async get() {
    assert.ok(id.endsWith('_u'))
    const quizId = id.slice(0, -2)
    if (quizId === 'missing') return { exists: false }
    if (quizId === 'denied') throw Object.assign(Error('denied'), { code: 'permission-denied' })
    if (quizId === 'offline') throw Error('offline')
    return { exists: true, id, data: () => ({ quizId, studentEmail: student.email, studentUid: quizId === 'peer' ? 'other' : 'u' }) }
  } }) }
  const { QuizService: quiz } = load(['quizService'], { FirebaseService: { db: { collection(name) {
    assert.equal(name, 'quizSubmissions')
    return collection
  } } } })
  assert.equal(await quiz.getMySubmission('missing', student), null)
  await assert.rejects(quiz.getMySubmission('denied', student), /denied/)
  const unavailable = []
  const list = await quiz.getMySubmissions(student, [...Array(10).fill({ quizId: 'missing' }), { quizId: 'denied' }, { quizId: 'own' }], id => unavailable.push(id))
  assert.deepEqual(unavailable, ['denied'])
  assert.equal(list.length, 1)
  assert.equal(list[0].id, 'own_u')
  await assert.rejects(quiz.getMySubmissions(student, [{ quizId: 'peer' }]), /ownership/)
  await assert.rejects(quiz.getMySubmissions(student, [{ quizId: 'offline' }]), /offline/)
})

test('BUG-05 cold start, partial storage, empty lists, repeat initialization and reads', () => {
  for (const stored of [null, '[]', '[{"id":"stored"}]']) {
    const values = new Map([['pams_faculty', '[]'], ['pams_timetables', '[{"id":"local"}]']])
    if (stored !== null) values.set('pams_students', stored)
    const { DataStore } = load(['dataStore'], {
      localStorage: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) },
      MOCK_DATA: { students: [{ id: 'example' }], faculty: [{ id: 'sample' }], timetables: [] }
    })
    DataStore.init()
    DataStore.get('students')
    assert.equal(values.get('pams_students'), stored ?? '[{"id":"example"}]')
    assert.equal(values.get('pams_faculty'), '[]')
    assert.equal(values.get('pams_timetables'), '[{"id":"local"}]')
    values.set('pams_students', '[]')
    DataStore.syncMockData()
    assert.equal(values.get('pams_students'), '[]')
  }
})
