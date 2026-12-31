/* ==========================================================================
   CAMPUSONE — AUTHORITATIVE enrolledSubjects AUDIT & MANIFEST BACKFILL (P63A-002)
   - EMULATOR-ONLY in Phase 6.3A: refuses non-demo projects and non-loopback hosts.
   - DRY-RUN BY DEFAULT: pass --apply only for explicit emulator manifest updates.
   - NEVER guesses enrollment from department/subject catalog or attendance records.
   - Requires explicit --manifest <json> for any UPDATE_REQUIRED write:
       { "<lowercaseStudentEmail>": { "subjectIds": ["SUB1"], "academicYear": "2025-26", "allowOverrideEmpty": false } }
   - Logs zero PII (opaque SHA-256 prefixes + classification counters only).
   ========================================================================== */

import fs from 'node:fs'
import { createHash } from 'node:crypto'

const args = process.argv.slice(2)
const DRY_RUN = !args.includes('--apply')
const manifestIdx = args.indexOf('--manifest')
const MANIFEST_PATH = manifestIdx >= 0 ? args[manifestIdx + 1] : null
const PROJECT_ID = process.env.GCLOUD_PROJECT || ''
const FS_HOST = process.env.FIRESTORE_EMULATOR_HOST || ''

function assertEmulatorOnly() {
  if (!PROJECT_ID.startsWith('demo-')) {
    throw new Error(`SAFETY GUARD: Refusing execution for non-demo project "${PROJECT_ID || '(unset)'}". Phase 6.3A allows demo-* emulators only.`)
  }
  if (!/^(127\.0\.0\.1|localhost):\d+$/.test(FS_HOST)) {
    throw new Error(`SAFETY GUARD: Refusing execution without loopback FIRESTORE_EMULATOR_HOST (got "${FS_HOST || '(unset)'}").`)
  }
}

assertEmulatorOnly()

const BASE_URL = `http://${FS_HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents`
const TOKEN = process.env.FIRESTORE_ACCESS_TOKEN || 'owner'
const PAGE_SIZE = Math.max(1, Math.min(300, Number(process.env.BACKFILL_PAGE_SIZE || 300)))
const MAX_PAGES = Math.max(1, Math.min(100, Number(process.env.BACKFILL_MAX_PAGES || 100)))
const opaqueRef = id => createHash('sha256').update(String(id)).digest('hex').slice(0, 10)

async function listAllPaged(col) {
  const docs = []
  let pageToken = ''
  let pages = 0
  for (let p = 0; p < MAX_PAGES; p++) {
    const qs = pageToken ? `?pageSize=${PAGE_SIZE}&pageToken=${encodeURIComponent(pageToken)}` : `?pageSize=${PAGE_SIZE}`
    const res = await fetch(`${BASE_URL}/${col}${qs}`, { headers: { authorization: `Bearer ${TOKEN}` } })
    if (!res.ok) throw new Error(`Failed to list ${col}: HTTP ${res.status}`)
    const data = await res.json()
    pages++
    if (Array.isArray(data.documents)) docs.push(...data.documents)
    if (!data.nextPageToken) return { docs, pages, complete: true, truncated: false }
    pageToken = data.nextPageToken
  }
  return { docs, pages, complete: false, truncated: true }
}

function getStr(fields, key) {
  const v = fields?.[key]
  return v && typeof v.stringValue === 'string' ? v.stringValue.trim() : ''
}
function getNum(fields, key) {
  const v = fields?.[key]
  if (!v) return null
  if (v.integerValue !== undefined) return Number(v.integerValue)
  if (v.doubleValue !== undefined) return Number(v.doubleValue)
  if (typeof v.stringValue === 'string' && v.stringValue.trim() !== '' && Number.isFinite(Number(v.stringValue))) return Number(v.stringValue)
  return null
}
function getStringArray(fields, key) {
  const v = fields?.[key]
  if (!v || !('arrayValue' in v)) return null
  const vals = Array.isArray(v.arrayValue?.values) ? v.arrayValue.values : []
  return vals.map(item => (item && typeof item.stringValue === 'string' ? item.stringValue.trim() : '')).filter(Boolean)
}
const hasField = (fields, key) => Boolean(fields && Object.prototype.hasOwnProperty.call(fields, key))
const normYear = y => String(y || '').trim().replace(/[\u2013\u2014]/g, '-')

async function main() {
  let manifest = null
  if (MANIFEST_PATH) {
    manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
    if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
      throw new Error('Manifest must be a JSON object keyed by lowercase student email.')
    }
  }

  const [subjectsRes, classesRes, usersRes] = await Promise.all([
    listAllPaged('subjects'),
    listAllPaged('classes'),
    listAllPaged('authorizedUsers')
  ])

  const subjectsMap = new Map()
  for (const d of subjectsRes.docs) {
    const id = decodeURIComponent(d.name.split('/').pop())
    subjectsMap.set(id, d.fields || {})
  }
  const classesMap = new Map()
  for (const d of classesRes.docs) {
    const id = decodeURIComponent(d.name.split('/').pop())
    classesMap.set(id, d.fields || {})
  }

  const counts = {
    ALREADY_VALID: 0,
    UPDATE_REQUIRED: 0,
    MISSING_AUTHORITY: 0,
    AMBIGUOUS: 0,
    CONFLICT: 0,
    INACTIVE: 0,
    SKIPPED: 0,
    FAILED: 0
  }
  const summary = {
    projectId: PROJECT_ID,
    dryRun: DRY_RUN,
    manifestProvided: Boolean(manifest),
    pagesScanned: usersRes.pages,
    complete: usersRes.complete && subjectsRes.complete && classesRes.complete,
    truncated: usersRes.truncated || subjectsRes.truncated || classesRes.truncated,
    scanned: 0,
    updated: 0,
    counts,
    issues: []
  }

  for (const doc of usersRes.docs) {
    summary.scanned++
    const docId = decodeURIComponent(doc.name.split('/').pop()).toLowerCase()
    const fields = doc.fields || {}
    const role = getStr(fields, 'role').toUpperCase()
    if (role !== 'STUDENT') {
      counts.SKIPPED++
      continue
    }
    const status = getStr(fields, 'status').toUpperCase()
    if (status !== 'ACTIVE') {
      counts.INACTIVE++
      continue
    }

    const stuDept = getStr(fields, 'department')
    const stuSem = getNum(fields, 'currentSemester') ?? getNum(fields, 'semester')
    const stuClassId = getStr(fields, 'classId')
    const stuYear = normYear(getStr(fields, 'academicYear'))

    const hasEnrolledKey = hasField(fields, 'enrolledSubjects')
    const existingRaw = hasEnrolledKey ? getStringArray(fields, 'enrolledSubjects') : null
    const existingArr = existingRaw || []
    const existingUnique = [...new Set(existingArr)]

    const entry = manifest ? manifest[docId] : undefined

    // Validate existing enrolledSubjects integrity first
    if (hasEnrolledKey && existingRaw === null) {
      counts.CONFLICT++
      summary.issues.push({ ref: opaqueRef(docId), code: 'CONFLICT', reason: 'malformed_enrolledSubjects_type' })
      continue
    }
    if (existingArr.length !== existingUnique.length) {
      counts.AMBIGUOUS++
      summary.issues.push({ ref: opaqueRef(docId), code: 'AMBIGUOUS', reason: 'duplicate_existing_subjects' })
      continue
    }
    const invalidExisting = existingUnique.find(sid => !subjectsMap.has(sid))
    if (invalidExisting) {
      counts.CONFLICT++
      summary.issues.push({ ref: opaqueRef(docId), code: 'CONFLICT', reason: 'existing_subject_missing' })
      continue
    }

    // No explicit manifest entry -> NEVER guess enrollments!
    if (!entry) {
      if (existingUnique.length > 0) {
        counts.ALREADY_VALID++
      } else if (hasEnrolledKey && existingUnique.length === 0) {
        counts.AMBIGUOUS++
        summary.issues.push({ ref: opaqueRef(docId), code: 'AMBIGUOUS', reason: 'intentional_empty_array_preserved' })
      } else {
        counts.MISSING_AUTHORITY++
      }
      continue
    }

    // Validate explicit manifest entry strictly against class, department, semester & academicYear
    if (!Array.isArray(entry.subjectIds)) {
      counts.CONFLICT++
      summary.issues.push({ ref: opaqueRef(docId), code: 'CONFLICT', reason: 'manifest_subjectIds_not_array' })
      continue
    }
    if (hasEnrolledKey && existingUnique.length === 0 && entry.allowOverrideEmpty !== true) {
      counts.AMBIGUOUS++
      summary.issues.push({ ref: opaqueRef(docId), code: 'AMBIGUOUS', reason: 'empty_array_requires_explicit_override' })
      continue
    }
    if (stuClassId && !classesMap.has(stuClassId)) {
      counts.AMBIGUOUS++
      summary.issues.push({ ref: opaqueRef(docId), code: 'AMBIGUOUS', reason: 'student_class_missing' })
      continue
    }
    if (entry.academicYear && stuYear && normYear(entry.academicYear) !== stuYear) {
      counts.CONFLICT++
      summary.issues.push({ ref: opaqueRef(docId), code: 'CONFLICT', reason: 'academic_year_mismatch' })
      continue
    }
    if (entry.classId && stuClassId && String(entry.classId).trim() !== stuClassId) {
      counts.CONFLICT++
      summary.issues.push({ ref: opaqueRef(docId), code: 'CONFLICT', reason: 'class_transfer_conflict' })
      continue
    }

    const desiredUnique = [...new Set(entry.subjectIds.map(s => String(s || '').trim()).filter(Boolean))]
    if (desiredUnique.length === 0) {
      counts.AMBIGUOUS++
      summary.issues.push({ ref: opaqueRef(docId), code: 'AMBIGUOUS', reason: 'empty_manifest_subjectIds' })
      continue
    }

    let manifestConflict = null
    for (const sid of desiredUnique) {
      const sub = subjectsMap.get(sid)
      if (!sub) { manifestConflict = 'manifest_subject_missing'; break }
      const subStatus = getStr(sub, 'status').toUpperCase()
      if (subStatus && subStatus !== 'ACTIVE') { manifestConflict = 'manifest_subject_inactive'; break }
      const subDept = getStr(sub, 'department')
      const subSem = getNum(sub, 'semester')
      if (stuDept && subDept && stuDept !== subDept) { manifestConflict = 'cross_department_subject'; break }
      if (stuSem !== null && subSem !== null && stuSem !== subSem) { manifestConflict = 'cross_semester_subject'; break }
    }
    if (manifestConflict) {
      counts.CONFLICT++
      summary.issues.push({ ref: opaqueRef(docId), code: 'CONFLICT', reason: manifestConflict })
      continue
    }

    // Additive union: never remove existing valid enrolledSubjects
    const merged = [...new Set([...existingUnique, ...desiredUnique])].toSorted()
    const currentSorted = [...existingUnique].toSorted()
    const unchanged = merged.length === currentSorted.length && merged.every((v, idx) => v === currentSorted[idx])
    if (unchanged) {
      counts.ALREADY_VALID++
      continue
    }

    counts.UPDATE_REQUIRED++
    if (!DRY_RUN) {
      try {
        const res = await fetch(
          `${BASE_URL}/authorizedUsers/${encodeURIComponent(docId)}?updateMask.fieldPaths=enrolledSubjects`,
          {
            method: 'PATCH',
            headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
            body: JSON.stringify({
              fields: {
                enrolledSubjects: {
                  arrayValue: { values: merged.map(s => ({ stringValue: s })) }
                }
              }
            })
          }
        )
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        summary.updated++
      } catch (err) {
        counts.UPDATE_REQUIRED--
        counts.FAILED++
        summary.issues.push({ ref: opaqueRef(docId), code: 'FAILED', reason: err instanceof Error ? err.message : 'write_failed' })
      }
    }
  }

  console.log(JSON.stringify(summary, null, 2))
}

main().catch(err => {
  console.error(err instanceof Error ? err.message : String(err))
  process.exitCode = 1
})
