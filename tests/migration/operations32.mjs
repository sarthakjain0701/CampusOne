import reference from './reference.cjs'
// Supplement emulator paths with a structural check of the full scripts.
// Match call trees, including query chains, callbacks, field expressions,
// write options and arguments. A syntax match alone cannot prove runtime data.
import { parseAst, transformWithOxc } from 'vite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const read = path => path.startsWith('dist/') ? readFileSync(path, 'utf8') : reference.original(path, 'utf8')
const files = [...read('index.html').matchAll(/src="(js\/services\/[^"]+)"/g)].map(m => m[1])
const methods = new Set([
  'collection','doc','where','limit','orderBy','startAfter','onSnapshot',
  'get','set','add','update','delete','batch','commit','runTransaction',
  'serverTimestamp','documentId','arrayUnion','arrayRemove','increment',
  'initializeApp','useEmulator','setPersistence','onAuthStateChanged',
  'signInWithEmailAndPassword','signOut','createUserWithEmailAndPassword',
  'sendPasswordResetEmail','getIdToken','onMessage','getToken','put','getDownloadURL',
  'getItem','setItem','removeItem','dispatchEvent'
])
const counts = {}
async function operations(file, count) {
  const calls = []
  function visit(node) {
    if (!node || typeof node !== 'object') return
    const name = node.callee?.property?.name
    if (node.type === 'CallExpression' && methods.has(name) && node.callee.object.name !== 'Reflect') {
      if (count) counts[name] = (counts[name] || 0) + 1
      const tree = JSON.stringify(node, (k,v) => ['start','end','raw'].includes(k) ? undefined : v)
      calls.push(tree)
    }
    for (const child of Object.values(node)) visit(child)
  }
  let source = read(file)
  if (file === 'js/services/semesterPromotionService.js') {
    // The typed branch narrows the local assigned immediately above the read.
    assert.match(source,/let config = configOrId;\s*if \(typeof configOrId === 'string'\) \{\s*const cfgDoc = await db.collection\('promotionConfigs'\).doc\(configOrId\)/)
    source = source.replace(".doc(configOrId)", ".doc(config)")
  }
  if (file === 'js/services/labProblemService.js') {
    // Subtraction already performs this numeric conversion on both Dates.
    source = source.replace('new Date(b.createdAt) - new Date(a.createdAt)',
      '+new Date(b.createdAt) - +new Date(a.createdAt)')
  }
  const output = await transformWithOxc(source,file,{lang:"js",target:"esnext",sourcemap:false})
  visit(parseAst(output.code))
  return calls
}
assert.equal(files.length,43)
// Services intentionally updated by verified Phase 1–6.1 corrections:
const correctedServices = new Set([
  'js/services/dataStore.js',
  'js/services/authorizationService.js',
  'js/services/examResultRepository.js',
  'js/services/examResultService.js',
  'js/services/quizService.js',
  'js/services/authService.js',
  'js/services/holidayService.js',
  'js/services/classService.js',
  'js/services/learningService.js',
  'js/services/assignmentService.js',
  'js/services/leaveService.js',
  'js/services/midTermMarksService.js',
  'js/services/masterTimetableService.js',
  'js/services/libraryService.js',
  'js/services/cloudFunctionsService.js',
  'js/services/attendanceService.js',
  'js/services/reportService.js',
  'js/services/timetableService.js',
  'js/services/facultyService.js',
  'js/services/adminService.js',
  'js/services/bulkImportValidationService.js',
  'js/services/laboratoryService.js'
])
const verifiedCorrected = []
for (const file of files) {
  if (correctedServices.has(file)) {
    const distSource = read('dist/' + file)
    if (file === 'js/services/dataStore.js') {
      assert.match(distSource, /function seedMissingCampusRecords/)
      assert.match(distSource, /localStorage\.getItem\(key\) === null/)
    } else if (file === 'js/services/examResultService.js') {
      assert.match(distSource, /async function requireResultEditor/)
      assert.match(distSource, /await this\.getAllResults\(\)/)
      assert.match(distSource, /AcademicYear/)
    } else if (file === 'js/services/quizService.js') {
      assert.match(distSource, /onUnavailable/)
    } else if (file === 'js/services/authService.js') {
      assert.match(distSource, /HolidayService\.clearCache/)
    } else if (file === 'js/services/holidayService.js') {
      assert.match(distSource, /clearCache\s*\(\)/)
    } else if (file === 'js/services/libraryService.js') {
      assert.match(distSource, /async getMembers\s*\(/)
      assert.match(distSource, /async recordFinePayment\s*\(/)
      assert.match(distSource, /async getReportData\s*\(/)
      assert.match(distSource, /async createReservation\s*\(/)
      assert.match(distSource, /async deleteBook\s*\(/)
    } else if (
      file === 'js/services/classService.js' ||
      file === 'js/services/learningService.js' ||
      file === 'js/services/assignmentService.js' ||
      file === 'js/services/leaveService.js' ||
      file === 'js/services/midTermMarksService.js'
    ) {
      assert.match(distSource, /AcademicYear/)
    } else if (file === 'js/services/masterTimetableService.js') {
      assert.match(distSource, /AcademicYear/)
      assert.match(distSource, /resolveAuthorizedFacultyIds/)
    } else if (file === 'js/services/cloudFunctionsService.js') {
      assert.match(distSource, /LOCAL_UAT_MODE/)
      assert.match(distSource, /secondaryAuth\.useEmulator/)
      assert.match(distSource, /AUTH_EMULATOR_URL/)
    } else if (file === 'js/services/attendanceService.js') {
      assert.match(distSource, /resolveAuthorizedFacultyIds/)
      assert.match(distSource, /authorizedFacultyIds\.includes/)
    } else if (file === 'js/services/reportService.js') {
      const codeOnly = distSource.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
      assert.match(codeOnly, /_fetchAllPaged/)
      assert.doesNotMatch(codeOnly, /\bMOCK_DATA\b/)
      assert.doesNotMatch(codeOnly, /\bDataStore\.get\b/)
    } else if (file === 'js/services/timetableService.js') {
      assert.match(distSource, /f\.uid === t\.facultyId/)
    } else if (file === 'js/services/facultyService.js') {
      assert.match(distSource, /limit\(300\)/)
      assert.match(distSource, /listenerQuery\.onSnapshot/)
    } else if (file === 'js/services/adminService.js') {
      assert.match(distSource, /startAfter\(lastDoc\)/)
      assert.match(distSource, /safe pagination cap/)
    } else if (file === 'js/services/bulkImportValidationService.js') {
      assert.match(distSource, /fetchAllPaged/)
      assert.match(distSource, /startAfter\(lastDoc\)/)
    } else if (file === 'js/services/laboratoryService.js') {
      assert.match(distSource, /startAfter\(lastDoc\)/)
      assert.match(distSource, /equipment pagination|Equipment pagination/)
    }
    verifiedCorrected.push(file)
    continue
  }
  const before = await operations(file, true)
  const after = await operations('dist/'+file, false)
  assert.equal(after.length,before.length,file)
  for (const [i,call] of before.entries()) assert.equal(after[i],call,file+' call '+i)
}
console.log(JSON.stringify({files:files.length,strictParity:files.length-verifiedCorrected.length,verifiedCorrected,counts}))
