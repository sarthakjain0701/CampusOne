// Phase 3B (F06-F08): Assignment Submission, Resubmission & Protected Evaluation Service.
// Uses Firestore deterministic ownership IDs ({assignmentId}_{uid}), immutable version snapshots,
// and separate protected assignmentEvaluations docs so unpublished feedback is never exposed to students.
// Note: Binary file storage is NOT available on Spark default Storage buckets created post-Oct 2024;
// no Base64/binary payloads are ever written to Firestore. Validated HTTPS attachment links are supported.

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024 // 10 MB

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png',
  'image/webp'
] as const

export interface AssignmentAttachmentMeta {
  fileName: string
  fileUrl: string
  fileSizeBytes: number
  mimeType: string
}

export interface AssignmentSubmissionRecord extends DocumentFields {
  id: string
  submissionId: string
  assignmentId: string
  assignmentTitle: string
  subjectId: string
  courseId: string
  facultyId: string
  academicYear: string
  studentUid: string
  studentEmail: string
  studentName: string
  textContent: string
  attachmentMeta: AssignmentAttachmentMeta | null
  currentVersion: number
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'GRADED' | 'REOPENED'
  isLate: boolean
}

export interface AssignmentEvaluationRecord extends DocumentFields {
  id: string
  assignmentId: string
  subjectId: string
  studentUid: string
  studentEmail: string
  submissionVersion: number
  marks: number | null
  maxMarks: number
  feedback: string
  feedbackPublished: boolean
  evaluatedByUid: string
  evaluatedByEmail: string
}

export function getAssignmentSubmissionId(assignmentId: string, uid: string): string {
  return `${String(assignmentId).trim()}_${String(uid).trim()}`
}

export function validateAttachmentMeta(meta: Partial<AssignmentAttachmentMeta> | null | undefined): AssignmentAttachmentMeta | null {
  if (!meta) return null
  const url = String(meta.fileUrl || '').trim()
  const name = String(meta.fileName || '').trim()
  if (!url && !name) return null
  if (!url || !/^https:\/\//i.test(url)) {
    throw new Error('Attachment URL must be a valid HTTPS link (data:/Base64 payloads are not permitted in Firestore).')
  }
  const size = Number(meta.fileSizeBytes || 0)
  if (!Number.isFinite(size) || size < 0 || size > MAX_ATTACHMENT_BYTES) {
    throw new Error('Attachment size must not exceed 10 MB.')
  }
  const mime = String(meta.mimeType || 'application/pdf').trim().toLowerCase()
  if (!(ALLOWED_ATTACHMENT_MIME_TYPES as readonly string[]).includes(mime)) {
    throw new Error('Supported attachment types are PDF, DOCX, JPEG, PNG, and WebP only.')
  }
  return {
    fileName: name || 'attachment',
    fileUrl: url,
    fileSizeBytes: Math.floor(size),
    mimeType: mime
  }
}

export function isAssignmentOpenClient(assignment: DocumentFields, nowMs = Date.now()): boolean {
  if (!assignment || String(assignment.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') return false
  if (assignment.allowLateSubmissions === true) return true
  const dueDate = String(assignment.dueDate || '').trim()
  if (!dueDate) return true
  const m = dueDate.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return true
  // End of dueDate in Asia/Kolkata (23:59:59.999 IST == 18:30:00 UTC)
  const cutoff = Date.parse(`${m[1]}-${m[2]}-${m[3]}T23:59:59.999+05:30`)
  return Number.isFinite(cutoff) ? nowMs <= cutoff : true
}

function getDb(): CompatDb {
  if (typeof window !== 'undefined' && window.FirebaseService && window.FirebaseService.db) {
    return window.FirebaseService.db
  }
  throw new Error('Firestore database is not initialized.')
}

function serverTs(): unknown {
  if (typeof window !== 'undefined' && window.firebase && window.firebase.firestore && window.firebase.firestore.FieldValue) {
    return window.firebase.firestore.FieldValue.serverTimestamp()
  }
  return new Date().toISOString()
}

function requireActor(actorUser?: Actor | null): Actor {
  const user = actorUser || (typeof authService !== 'undefined' ? authService.getCurrentUser() : null)
  if (!user || !user.email) throw new Error('Authentication required.')
  return user
}

function getUid(user: Actor): string {
  const uid = String(user.uid || user.id || '').trim()
  if (!uid) throw new Error('Authenticated user UID missing.')
  return uid
}

export async function getMyAssignmentSubmission(assignmentId: string, actorUser?: Actor | null): Promise<AssignmentSubmissionRecord | null> {
  const user = requireActor(actorUser)
  const uid = getUid(user)
  const db = getDb()
  const subId = getAssignmentSubmissionId(assignmentId, uid)
  try {
    const doc = await db.collection('assignmentSubmissions').doc(subId).get()
    if (!doc.exists) return null
    return { id: doc.id, ...doc.data() } as AssignmentSubmissionRecord
  } catch (err) {
    if ((err as ServiceFailure)?.code === 'permission-denied') return null
    throw err
  }
}

export async function getSubmissionVersions(submissionId: string): Promise<DocumentFields[]> {
  if (!submissionId) return []
  const db = getDb()
  try {
    const snap = await db.collection('assignmentSubmissions').doc(submissionId).collection('versions').get()
    return snap.docs
      .map((d): DocumentFields => ({ id: d.id, ...d.data() }))
      .toSorted((a, b) => Number(b.versionNumber || 0) - Number(a.versionNumber || 0))
  } catch {
    return []
  }
}

export async function getMyPublishedEvaluation(assignmentId: string, actorUser?: Actor | null): Promise<AssignmentEvaluationRecord | null> {
  const user = requireActor(actorUser)
  const uid = getUid(user)
  const db = getDb()
  const evalId = getAssignmentSubmissionId(assignmentId, uid)
  try {
    const doc = await db.collection('assignmentEvaluations').doc(evalId).get()
    if (!doc.exists) return null
    const data = doc.data()
    if (data.feedbackPublished !== true) return null
    return { id: doc.id, ...data } as AssignmentEvaluationRecord
  } catch (err) {
    // Missing or unpublished evaluation returns permission-denied by design.
    if ((err as ServiceFailure)?.code === 'permission-denied') return null
    throw err
  }
}

export async function submitAssignment(params: {
  assignment: DocumentFields
  textContent: string
  attachmentMeta?: Partial<AssignmentAttachmentMeta> | null
  actorUser?: Actor | null
}): Promise<AssignmentSubmissionRecord> {
  const user = requireActor(params.actorUser)
  if (String(user.role || '').toUpperCase() !== 'STUDENT') {
    throw new Error('Only authenticated students can submit assignments.')
  }
  const assignment = params.assignment
  if (!assignment || !assignment.id) throw new Error('Valid assignment is required.')
  if (String(assignment.resourceType || '').toUpperCase() !== 'ASSIGNMENT') {
    throw new Error('Selected resource is not an assignment.')
  }
  const text = String(params.textContent || '').trim()
  const cleanAttachment = validateAttachmentMeta(params.attachmentMeta)
  if (!text && !cleanAttachment) {
    throw new Error('Provide a text response or a valid HTTPS attachment link.')
  }
  if (!isAssignmentOpenClient(assignment)) {
    throw new Error('Assignment deadline has passed. Late submissions are disabled by faculty.')
  }

  const uid = getUid(user)
  const email = String(user.email).toLowerCase().trim()
  const subId = getAssignmentSubmissionId(String(assignment.id), uid)
  const db = getDb()
  const ts = serverTs()

  const subRef = db.collection('assignmentSubmissions').doc(subId)
  const versionRef = subRef.collection('versions').doc('v1')
  const isLate = Boolean(assignment.dueDate && !isAssignmentOpenClient({ ...assignment, allowLateSubmissions: false }))

  const payload = {
    submissionId: subId,
    assignmentId: String(assignment.id),
    assignmentTitle: String(assignment.title || 'Assignment'),
    subjectId: String(assignment.subjectId || ''),
    courseId: String(assignment.courseId || assignment.subjectId || ''),
    facultyId: String(assignment.facultyId || ''),
    academicYear: String(assignment.academicYear || (window.AcademicYear ? window.AcademicYear.resolve(null, '2026-27') : '2026-27')),
    studentUid: uid,
    studentEmail: email,
    studentName: String(user.name || email),
    textContent: text,
    attachmentMeta: cleanAttachment,
    currentVersion: 1,
    status: 'SUBMITTED' as const,
    isLate,
    submittedAt: ts,
    createdAt: ts,
    updatedAt: ts
  }

  const versionDoc = {
    versionNumber: 1,
    studentUid: uid,
    studentEmail: email,
    textContent: text,
    attachmentMeta: cleanAttachment,
    isLate,
    submittedAt: ts
  }

  const batch = db.batch()
  batch.set(subRef, payload)
  batch.set(versionRef, versionDoc)
  await batch.commit()

  return { id: subId, ...payload } as unknown as AssignmentSubmissionRecord
}

export async function resubmitAssignment(params: {
  assignment: DocumentFields
  existingSubmission: AssignmentSubmissionRecord
  textContent: string
  attachmentMeta?: Partial<AssignmentAttachmentMeta> | null
  actorUser?: Actor | null
}): Promise<AssignmentSubmissionRecord> {
  const user = requireActor(params.actorUser)
  if (String(user.role || '').toUpperCase() !== 'STUDENT') {
    throw new Error('Only authenticated students can resubmit assignments.')
  }
  const existing = params.existingSubmission
  const assignment = params.assignment
  if (!existing || !existing.id) throw new Error('Existing submission not found.')
  if (existing.status === 'GRADED') {
    throw new Error('This submission is graded and locked. Ask faculty to reopen it for resubmission.')
  }
  if (existing.status !== 'REOPENED' && !isAssignmentOpenClient(assignment)) {
    throw new Error('Assignment deadline has passed. Resubmission is closed.')
  }

  const text = String(params.textContent || '').trim()
  const cleanAttachment = validateAttachmentMeta(params.attachmentMeta)
  if (!text && !cleanAttachment) {
    throw new Error('Provide a text response or a valid HTTPS attachment link.')
  }

  const uid = getUid(user)
  const email = String(user.email).toLowerCase().trim()
  const db = getDb()
  const subRef = db.collection('assignmentSubmissions').doc(existing.id)

  const updated = await db.runTransaction(async (tx): Promise<DocumentFields> => {
    const snap = await tx.get(subRef)
    if (!snap.exists) throw new Error('Submission not found.')
    const cur = snap.data()
    if (cur.studentUid !== uid || cur.studentEmail !== email) {
      throw new Error('Submission ownership mismatch.')
    }
    if (cur.status === 'GRADED') {
      throw new Error('Submission was graded and locked. Cannot overwrite.')
    }
    const nextVersion = Number(cur.currentVersion || 1) + 1
    const ts = serverTs()
    const versionRef = subRef.collection('versions').doc(`v${nextVersion}`)
    const isLate = Boolean(assignment.dueDate && !isAssignmentOpenClient({ ...assignment, allowLateSubmissions: false }))

    const patch: DocumentFields = {
      textContent: text,
      attachmentMeta: cleanAttachment,
      currentVersion: nextVersion,
      status: 'SUBMITTED',
      isLate,
      submittedAt: ts,
      updatedAt: ts
    }
    tx.update(subRef, patch)
    tx.set(versionRef, {
      versionNumber: nextVersion,
      studentUid: uid,
      studentEmail: email,
      textContent: text,
      attachmentMeta: cleanAttachment,
      isLate,
      reopenedResubmission: cur.status === 'REOPENED',
      submittedAt: ts
    })
    return { id: existing.id, ...cur, ...patch }
  })

  return updated as AssignmentSubmissionRecord
}

export async function listSubmissionsForAssignment(assignmentId: string): Promise<AssignmentSubmissionRecord[]> {
  if (!assignmentId) return []
  const db = getDb()
  const snap = await db.collection('assignmentSubmissions')
    .where('assignmentId', '==', assignmentId)
    .limit(200)
    .get()
  return snap.docs
    .map((d): AssignmentSubmissionRecord => ({ id: d.id, ...d.data() } as AssignmentSubmissionRecord))
    .toSorted((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')))
}

export async function getEvaluationForStaff(assignmentId: string, studentUid: string): Promise<AssignmentEvaluationRecord | null> {
  const db = getDb()
  const evalId = getAssignmentSubmissionId(assignmentId, studentUid)
  const doc = await db.collection('assignmentEvaluations').doc(evalId).get()
  if (!doc.exists) return null
  return { id: doc.id, ...doc.data() } as AssignmentEvaluationRecord
}

export async function saveAssignmentEvaluation(params: {
  submission: AssignmentSubmissionRecord
  marks: number | null
  maxMarks: number
  feedback: string
  publish: boolean
  actorUser?: Actor | null
}): Promise<AssignmentEvaluationRecord> {
  const user = requireActor(params.actorUser)
  const role = String(user.role || '').toUpperCase()
  if (role !== 'FACULTY' && role !== 'ADMIN') {
    throw new Error('Only authorized faculty or admins can evaluate assignments.')
  }
  const maxMarks = Number(params.maxMarks)
  if (!Number.isFinite(maxMarks) || maxMarks <= 0) {
    throw new Error('Maximum marks must be a positive number.')
  }
  const marks = params.marks === null || params.marks === undefined ? null : Number(params.marks)
  if (marks !== null && (!Number.isFinite(marks) || marks < 0 || marks > maxMarks)) {
    throw new Error(`Marks must be between 0 and ${maxMarks}.`)
  }
  if (params.publish && marks === null) {
    throw new Error('Enter valid marks before publishing feedback.')
  }

  const sub = params.submission
  const evalId = getAssignmentSubmissionId(sub.assignmentId, sub.studentUid)
  const db = getDb()
  const ts = serverTs()
  const evalRef = db.collection('assignmentEvaluations').doc(evalId)
  const historyRef = evalRef.collection('history').doc(`eval_${Date.now()}_v${sub.currentVersion}`)
  const subRef = db.collection('assignmentSubmissions').doc(sub.id)

  const evalPayload: DocumentFields = {
    assignmentId: sub.assignmentId,
    subjectId: sub.subjectId,
    studentUid: sub.studentUid,
    studentEmail: sub.studentEmail,
    submissionVersion: Number(sub.currentVersion || 1),
    marks,
    maxMarks,
    feedback: String(params.feedback || '').trim(),
    feedbackPublished: Boolean(params.publish),
    evaluatedByUid: getUid(user),
    evaluatedByEmail: String(user.email).toLowerCase().trim(),
    evaluatedAt: ts
  }

  const batch = db.batch()
  batch.set(evalRef, evalPayload, { merge: true })
  batch.set(historyRef, {
    action: params.publish ? 'PUBLISHED_GRADE' : 'SAVED_DRAFT',
    submissionVersion: Number(sub.currentVersion || 1),
    marks,
    maxMarks,
    feedback: String(params.feedback || '').trim(),
    feedbackPublished: Boolean(params.publish),
    actorUid: getUid(user),
    actorEmail: String(user.email).toLowerCase().trim(),
    recordedAt: ts
  })
  batch.update(subRef, {
    status: params.publish ? 'GRADED' : 'UNDER_REVIEW',
    updatedAt: ts
  })
  await batch.commit()

  return { id: evalId, ...evalPayload } as AssignmentEvaluationRecord
}

export async function reopenAssignmentSubmission(params: {
  submission: AssignmentSubmissionRecord
  reason: string
  actorUser?: Actor | null
}): Promise<void> {
  const user = requireActor(params.actorUser)
  const role = String(user.role || '').toUpperCase()
  if (role !== 'FACULTY' && role !== 'ADMIN') {
    throw new Error('Only authorized faculty or admins can reopen submissions.')
  }
  const cleanReason = String(params.reason || '').trim()
  if (cleanReason.length < 3) {
    throw new Error('A short reason (at least 3 characters) is required to reopen a submission.')
  }
  const sub = params.submission
  const db = getDb()
  const ts = serverTs()
  const subRef = db.collection('assignmentSubmissions').doc(sub.id)
  const evalId = getAssignmentSubmissionId(sub.assignmentId, sub.studentUid)
  const evalRef = db.collection('assignmentEvaluations').doc(evalId)
  const historyRef = evalRef.collection('history').doc(`reopen_${Date.now()}_v${sub.currentVersion}`)

  const batch = db.batch()
  batch.update(subRef, { status: 'REOPENED', updatedAt: ts })
  // Append-only audit entry preserves prior marks & evaluation history untouched.
  batch.set(historyRef, {
    action: 'REOPENED',
    submissionVersion: Number(sub.currentVersion || 1),
    reason: cleanReason,
    actorUid: getUid(user),
    actorEmail: String(user.email).toLowerCase().trim(),
    recordedAt: ts
  })
  await batch.commit()
}
