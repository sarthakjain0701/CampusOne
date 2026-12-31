/* ==========================================================================
   CAMPUSONE — IDEMPOTENT NORMALIZED SEARCH FIELD BACKFILL UTILITY (F10)
   - DRY-RUN BY DEFAULT: pass --apply only after explicit approval.
   - REFUSES non-demo projects unless ALLOW_PROD_BACKFILL=YES is explicitly set.
   - Populates lowercase prefix fields so Global Search matches case-insensitively:
       authorizedUsers: nameLower, enrollmentNumberLower, rollNumberLower
       faculties: nameLower
       subjects: nameLower, codeLower
       libraryBooks: titleLower
       learningResources: titleLower
       laboratories: nameLower
   ========================================================================== */

const DRY_RUN = !process.argv.includes('--apply')
const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-campusone'
const FS_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080'
const BASE_URL = process.env.FIRESTORE_EMULATOR_HOST
  ? `http://${FS_HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents`
  : `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`

if (!PROJECT_ID.startsWith('demo-') && process.env.ALLOW_PROD_BACKFILL !== 'YES') {
  throw new Error(`SAFETY GUARD: Refusing backfill on non-demo project "${PROJECT_ID}" without ALLOW_PROD_BACKFILL=YES.`)
}

const TOKEN = process.env.FIRESTORE_ACCESS_TOKEN || 'owner'

const FIELD_MAPPINGS = {
  authorizedUsers: { name: 'nameLower', enrollmentNumber: 'enrollmentNumberLower', rollNumber: 'rollNumberLower' },
  faculties: { name: 'nameLower' },
  subjects: { name: 'nameLower', code: 'codeLower' },
  libraryBooks: { title: 'titleLower' },
  learningResources: { title: 'titleLower' },
  laboratories: { name: 'nameLower' }
}

function norm(val) {
  return String(val || '').trim().replace(/\s+/g, ' ').toLowerCase()
}

async function listDocs(col) {
  const docs = []
  let pageToken = ''
  for (let page = 0; page < 100; page++) {
    const qs = pageToken ? `?pageSize=300&pageToken=${encodeURIComponent(pageToken)}` : '?pageSize=300'
    const res = await fetch(`${BASE_URL}/${col}${qs}`, {
      headers: { authorization: `Bearer ${TOKEN}` }
    })
    if (!res.ok) throw new Error(`Failed to list ${col}: HTTP ${res.status}`)
    const data = await res.json()
    if (Array.isArray(data.documents)) docs.push(...data.documents)
    if (!data.nextPageToken) return docs
    pageToken = data.nextPageToken
  }
  throw new Error(`Pagination safety cap exceeded (30,000 docs) while listing ${col}.`)
}

async function main() {
  const summary = { projectId: PROJECT_ID, dryRun: DRY_RUN, collections: {} }
  for (const [col, map] of Object.entries(FIELD_MAPPINGS)) {
    const docs = await listDocs(col)
    let scanned = 0
    let wouldUpdate = 0
    let updated = 0
    for (const doc of docs) {
      scanned++
      const fields = doc.fields || {}
      const patch = {}
      for (const [src, dst] of Object.entries(map)) {
        const raw = fields[src]?.stringValue
        if (!raw) continue
        const target = norm(raw)
        if (fields[dst]?.stringValue !== target) {
          patch[dst] = { stringValue: target }
        }
      }
      if (Object.keys(patch).length === 0) continue
      wouldUpdate++
      if (!DRY_RUN) {
        const docId = doc.name.split('/').pop()
        const mask = Object.keys(patch).map(k => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&')
        const r = await fetch(`${BASE_URL}/${col}/${encodeURIComponent(docId)}?${mask}`, {
          method: 'PATCH',
          headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
          body: JSON.stringify({ fields: patch })
        })
        if (!r.ok) throw new Error(`Patch failed for ${col}/${docId}: HTTP ${r.status}`)
        updated++
      }
    }
    summary.collections[col] = { scanned, wouldUpdate, updated }
  }
  console.log(JSON.stringify(summary, null, 2))
}

main().catch(err => {
  console.error(err.message)
  process.exitCode = 1
})
