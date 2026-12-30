import { useEffect, useState } from 'react'
import { Icon } from '../ui/Icon'
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  getMyAssignmentSubmission,
  getMyPublishedEvaluation,
  getSubmissionVersions,
  isAssignmentOpenClient,
  listSubmissionsForAssignment,
  getEvaluationForStaff,
  reopenAssignmentSubmission,
  resubmitAssignment,
  saveAssignmentEvaluation,
  submitAssignment,
  type AssignmentEvaluationRecord,
  type AssignmentSubmissionRecord
} from '../utils/assignmentSubmissionService'

function formatTs(val: unknown): string {
  if (!val) return '—'
  if (typeof val === 'string') return new Date(val).toLocaleString('en-IN')
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toLocaleString('en-IN')
  }
  return String(val)
}

export function StudentAssignmentPanel({ assignment, onClose }: { assignment: DocumentFields; onClose: () => void }) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submission, setSubmission] = useState<AssignmentSubmissionRecord | null>(null)
  const [versions, setVersions] = useState<DocumentFields[]>([])
  const [evaluation, setEvaluation] = useState<AssignmentEvaluationRecord | null>(null)
  const [textContent, setTextContent] = useState('')
  const [attachName, setAttachName] = useState('')
  const [attachUrl, setAttachUrl] = useState('')
  const [attachMime, setAttachMime] = useState<string>('application/pdf')

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const sub = await getMyAssignmentSubmission(String(assignment.id))
      setSubmission(sub)
      if (sub) {
        setTextContent(String(sub.textContent || ''))
        setAttachName(String(sub.attachmentMeta?.fileName || ''))
        setAttachUrl(String(sub.attachmentMeta?.fileUrl || ''))
        setAttachMime(String(sub.attachmentMeta?.mimeType || 'application/pdf'))
        const [vers, ev] = await Promise.all([
          getSubmissionVersions(sub.id),
          getMyPublishedEvaluation(String(assignment.id))
        ])
        setVersions(vers)
        setEvaluation(ev)
      } else {
        setVersions([])
        setEvaluation(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load submission status.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [assignment.id])

  const open = isAssignmentOpenClient(assignment)
  const canSubmit = !submission && open
  const canResubmit = Boolean(submission && (submission.status === 'REOPENED' || (submission.status === 'SUBMITTED' && open)))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      const attachmentMeta = attachUrl.trim()
        ? { fileName: attachName.trim() || 'attachment', fileUrl: attachUrl.trim(), fileSizeBytes: 0, mimeType: attachMime }
        : null
      if (submission) {
        await resubmitAssignment({ assignment, existingSubmission: submission, textContent, attachmentMeta })
        UIService.showToast('Assignment resubmitted! Previous version preserved.', 'success')
      } else {
        await submitAssignment({ assignment, textContent, attachmentMeta })
        UIService.showToast('Assignment submitted successfully!', 'success')
      }
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '72vh', overflowY: 'auto' }}>
      <div style={{ background: '#F8FAFC', border: '1px solid var(--color-border)', borderRadius: '8px', padding: '0.75rem 1rem', fontSize: '0.86rem' }}>
        <div><strong>{String(assignment.title || 'Assignment')}</strong></div>
        <div style={{ color: 'var(--color-text-muted)', marginTop: '2px' }}>
          Due: <strong>{String(assignment.dueDate || 'No deadline set')}</strong>
          {submission ? <> · Status: <span className="status-badge active">{submission.status}</span> · Version: <strong>v{submission.currentVersion}</strong></> : null}
        </div>
      </div>

      {loading ? (
        <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>Loading your submission...</div>
      ) : (
        <>
          {error ? <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', borderRadius: '8px', padding: '0.65rem 0.9rem', fontSize: '0.84rem' }}>{error}</div> : null}

          {evaluation ? (
            <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '8px', padding: '0.85rem 1rem', fontSize: '0.86rem' }}>
              <div style={{ fontWeight: 800, color: '#065F46', marginBottom: '4px' }}>Published Evaluation (Version v{evaluation.submissionVersion})</div>
              <div><strong>Marks:</strong> {evaluation.marks ?? '—'} / {evaluation.maxMarks}</div>
              {evaluation.feedback ? <div style={{ marginTop: '4px' }}><strong>Feedback:</strong> {evaluation.feedback}</div> : null}
              <div style={{ fontSize: '0.74rem', color: '#047857', marginTop: '4px' }}>Evaluated: {formatTs(evaluation.evaluatedAt)}</div>
            </div>
          ) : submission?.status === 'GRADED' ? (
            <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', color: '#1E40AF', borderRadius: '8px', padding: '0.65rem 0.9rem', fontSize: '0.84rem' }}>
              Your submission is locked for grading. Published feedback will appear here once released by faculty.
            </div>
          ) : null}

          {(canSubmit || canResubmit) ? (
            <form onSubmit={e => void handleSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div className="form-group">
                <label className="form-label" htmlFor="asgn-sub-text">Submission Response</label>
                <textarea
                  id="asgn-sub-text"
                  className="form-control"
                  rows={4}
                  value={textContent}
                  onInput={e => setTextContent(e.currentTarget.value)}
                  placeholder="Enter your assignment solution or summary..."
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="asgn-att-url">Attachment HTTPS Link (Optional)</label>
                  <input id="asgn-att-url" type="url" className="form-control" value={attachUrl} onInput={e => setAttachUrl(e.currentTarget.value)} placeholder="https://..." />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="asgn-att-name">File Name / Label</label>
                  <input id="asgn-att-name" type="text" className="form-control" value={attachName} onInput={e => setAttachName(e.currentTarget.value)} placeholder="solution.pdf" />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="asgn-att-mime">Attachment Type (PDF / DOCX / JPEG / PNG / WebP, max 10 MB)</label>
                <select id="asgn-att-mime" className="form-control" value={attachMime} onChange={e => setAttachMime(e.currentTarget.value)}>
                  {ALLOWED_ATTACHMENT_MIME_TYPES.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
                <small style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>
                  Direct binary file upload requires Blaze Cloud Storage or Cloudflare R2 (not active on Spark). No Base64 files are stored in Firestore.
                </small>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button type="button" className="btn-secondary" onClick={onClose}>Close</button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  <Icon name="send" /> {saving ? 'Saving...' : (submission ? `Submit v${submission.currentVersion + 1}` : 'Submit Assignment')}
                </button>
              </div>
            </form>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', color: 'var(--color-text-muted)' }}>
              <span>{submission?.status === 'GRADED' ? 'Graded submission is locked.' : 'Deadline has passed; submissions are closed.'}</span>
              <button type="button" className="btn-secondary" onClick={onClose}>Close</button>
            </div>
          )}

          {versions.length > 0 ? (
            <div>
              <h4 style={{ margin: '0.5rem 0 0.4rem', fontSize: '0.88rem' }}>Submission Version History ({versions.length})</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {versions.map(v => (
                  <div key={String(v.id)} style={{ border: '1px solid var(--color-border)', borderRadius: '6px', padding: '0.55rem 0.75rem', fontSize: '0.8rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>Version v{Number(v.versionNumber)}</strong>
                      <span style={{ color: 'var(--color-text-muted)' }}>{formatTs(v.submittedAt)}</span>
                    </div>
                    {v.textContent ? <div style={{ marginTop: '3px' }}>{String(v.textContent).slice(0, 180)}</div> : null}
                    {(v.attachmentMeta as DocumentFields | null)?.fileUrl ? (
                      <div style={{ marginTop: '3px' }}>
                        <a href={String((v.attachmentMeta as DocumentFields).fileUrl)} target="_blank" rel="noopener noreferrer">
                          {String((v.attachmentMeta as DocumentFields).fileName || 'Attachment')}
                        </a>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}

export function FacultyAssignmentReviewPanel({ assignment, onClose }: { assignment: DocumentFields; onClose: () => void }) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submissions, setSubmissions] = useState<AssignmentSubmissionRecord[]>([])
  const [selected, setSelected] = useState<AssignmentSubmissionRecord | null>(null)
  const [marks, setMarks] = useState('')
  const [maxMarks, setMaxMarks] = useState(String(assignment.maxMarks || 100))
  const [feedback, setFeedback] = useState('')
  const [reopenReason, setReopenReason] = useState('')

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await listSubmissionsForAssignment(String(assignment.id))
      setSubmissions(list)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load submissions.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [assignment.id])

  async function selectSubmission(sub: AssignmentSubmissionRecord) {
    setSelected(sub)
    setError(null)
    try {
      const ev = await getEvaluationForStaff(sub.assignmentId, sub.studentUid)
      setMarks(ev && ev.marks !== null ? String(ev.marks) : '')
      setMaxMarks(ev && ev.maxMarks ? String(ev.maxMarks) : String(assignment.maxMarks || 100))
      setFeedback(ev ? String(ev.feedback || '') : '')
    } catch {
      setMarks('')
      setFeedback('')
    }
  }

  async function handleSaveEval(publish: boolean) {
    if (!selected || saving) return
    setSaving(true)
    setError(null)
    try {
      await saveAssignmentEvaluation({
        submission: selected,
        marks: marks.trim() === '' ? null : Number(marks),
        maxMarks: Number(maxMarks),
        feedback,
        publish
      })
      UIService.showToast(publish ? 'Evaluation published to student!' : 'Draft evaluation saved (hidden from student).', 'success')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save evaluation.')
    } finally {
      setSaving(false)
    }
  }

  async function handleReopen() {
    if (!selected || saving) return
    setSaving(true)
    setError(null)
    try {
      await reopenAssignmentSubmission({ submission: selected, reason: reopenReason })
      UIService.showToast('Submission reopened for resubmission. Prior history preserved.', 'info')
      setReopenReason('')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reopen submission.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', maxHeight: '72vh', overflowY: 'auto' }}>
      <div style={{ fontSize: '0.86rem', color: 'var(--color-text-muted)' }}>
        Submissions for <strong>{String(assignment.title || 'Assignment')}</strong> ({submissions.length})
      </div>
      {error ? <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', borderRadius: '8px', padding: '0.6rem 0.85rem', fontSize: '0.82rem' }}>{error}</div> : null}

      {loading ? (
        <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>Loading submissions...</div>
      ) : submissions.length === 0 ? (
        <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>No student submissions yet.</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 1.2fr' : '1fr', gap: '0.85rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {submissions.map(s => (
              <button
                key={s.id}
                type="button"
                onClick={() => void selectSubmission(s)}
                style={{
                  textAlign: 'left',
                  padding: '0.6rem 0.75rem',
                  borderRadius: '8px',
                  border: selected?.id === s.id ? '2px solid #2563EB' : '1px solid var(--color-border)',
                  background: selected?.id === s.id ? '#EFF6FF' : 'white',
                  cursor: 'pointer'
                }}
              >
                <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{s.studentName || s.studentEmail}</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>v{s.currentVersion} · {s.status}</div>
              </button>
            ))}
          </div>

          {selected ? (
            <div style={{ border: '1px solid var(--color-border)', borderRadius: '8px', padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <div style={{ fontSize: '0.84rem' }}>
                <strong>{selected.studentName}</strong> ({selected.studentEmail}) · <strong>v{selected.currentVersion}</strong>
              </div>
              <div style={{ background: '#F8FAFC', borderRadius: '6px', padding: '0.6rem', fontSize: '0.82rem', whiteSpace: 'pre-wrap' }}>
                {selected.textContent || 'No text content provided.'}
              </div>
              {selected.attachmentMeta?.fileUrl ? (
                <a href={selected.attachmentMeta.fileUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.82rem' }}>
                  Attachment: {selected.attachmentMeta.fileName}
                </a>
              ) : null}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <input type="number" className="form-control" min="0" step="0.5" placeholder="Marks" value={marks} onInput={e => setMarks(e.currentTarget.value)} />
                <input type="number" className="form-control" min="1" step="1" placeholder="Max Marks" value={maxMarks} onInput={e => setMaxMarks(e.currentTarget.value)} />
              </div>
              <textarea className="form-control" rows={3} placeholder="Written feedback..." value={feedback} onInput={e => setFeedback(e.currentTarget.value)} />
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn-secondary btn-sm" disabled={saving} onClick={() => void handleSaveEval(false)}>Save Draft</button>
                <button type="button" className="btn-primary btn-sm" disabled={saving} onClick={() => void handleSaveEval(true)}>Publish Feedback</button>
              </div>
              <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '0.5rem', display: 'flex', gap: '0.4rem' }}>
                <input type="text" className="form-control" placeholder="Reason to reopen..." value={reopenReason} onInput={e => setReopenReason(e.currentTarget.value)} />
                <button type="button" className="btn-secondary btn-sm" disabled={saving} onClick={() => void handleReopen()}>Reopen</button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" className="btn-secondary" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
