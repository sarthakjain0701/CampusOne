import {Fragment, useLayoutEffect} from 'react'
import { usePage, message } from './usePage'
import {
  loadAttemptState,
  saveAttemptState,
  clearAttemptState,
  computeRemainingTime,
  formatCountdown,
  type PersistedQuizAttempt
} from '../utils/quizAttemptStorage'

import type {PageActions} from './usePage'
type Draft={id:string;prompt:string;type:string;options:string[];correctOptionIndex:number;marks:string|number}
function createQuizState() {
  return {
    loading: false,
    submitting:false,
    inFlightSubmit: null as Promise<void> | null,
    autoSubmitTriggered: false,
    pendingRetry: false,
    submitModeLabel: null as 'MANUAL' | 'AUTO' | null,
    attemptStartedAtMs: null as number | null,
    attemptDurationMinutes: 30,
    attemptRemainingMs: null as number | null,
    attemptExpiredReason: null as 'DURATION' | 'DEADLINE' | null,
    error: null as string|null,
    mode: 'list' as 'list' | 'create' | 'edit' | 'attempt' | 'submissions' | 'result',
    quizzes: [] as DocumentFields[],
    unavailableHistory: new Set<string>(),
    submissionsMap: {} as Record<string,DocumentFields>, // quizId -> submission (student)
    activeQuiz: null as DocumentFields|null,
    activeSubmission: null as DocumentFields|null,
    facultySubmissions: [] as DocumentFields[],
    assignedSubjects: [] as string[],
    subjectsCatalog: [] as DocumentFields[],
    draftQuestions: [] as Draft[],
    attemptAnswers: {} as Record<string,number>,
    editingQuizId: null as string|null,
    form: {
      title: '',
      description: '',
      instructions: '',
      subjectId: '',
      programme: 'B.Tech',
      department: 'CSE',
      semester: 2,
      section: 'ALL',
      durationMinutes: 30,
      negativeMarking: 0,
      deadlineIstInput: '',
      publishNow: false
    }
  };
}

let session=createQuizState()
function createPage({refresh,active}:PageActions) {
 return {
  state: session,

  saving:false,

  notify:refresh,

  display(value:unknown) {return String(value??'')},

  _defaultDraftQuestion(idx = 1) {
    return {
      id: `q_${Date.now()}_${idx}`,
      prompt: '',
      type: 'MCQ',
      options: ['', '', '', ''],
      correctOptionIndex: 0,
      marks: 1
    };
  },

  _getCurrentUser() {
    return typeof authService !== 'undefined' ? authService.getCurrentUser() : null;
  },

  _isStaff(user:Actor|null) {
    const r = user && user.role ? String(user.role).toUpperCase() : '';
    return r === 'FACULTY' || r === 'ADMIN';
  },

  content() {
    const user = this._getCurrentUser();
    if (!user) return (<><div className="card" style={{padding: "24px"}}>Please sign in to access quizzes.</div></>);

    if (this.state.loading) {
      return (<><div className="card" style={{padding: "32px", textAlign: "center"}}>
          <p style={{color: "var(--text-muted)", margin: "0"}}>Loading quizzes...</p>
        </div></>);
    }

    const errBanner = this.state.error
      ? (<><div className="card" style={{padding: "12px 16px", marginBottom: "16px", borderLeft: "4px solid #DC2626", background: "#FEF2F2", color: "#991B1B"}}>{this.display(this.state.error)}</div></>)
      : '';

    if (this._isStaff(user)) {
      return <>{errBanner}{this.renderStaffView(user)}</>;
    }
    return <>{errBanner}{this.renderStudentView()}</>;
  },

  async enter() {
    const user = this._getCurrentUser();
    if (!user || !window.QuizService) return;
    if (this.state.mode !== 'list' && this.state.quizzes.length > 0) return
    await this.loadData(user);
  },

  async loadData(actorUser:Actor|null = null) {
    const state = this.state;
    const user = actorUser || this._getCurrentUser();
    if (!user || !window.QuizService) return;

    if (state!==session || state.loading) return;
    state.loading = true;
    state.error = null;
    this._rerender();

    try {
      await QuizService.syncServerTime();
      if (state!==session)return
      if (this._isStaff(user)) {
        const [quizzes, assignedSubjects] = await Promise.all([
          QuizService.getQuizzesForFaculty(user),
          QuizService.getFacultyAssignedSubjects(user)
        ]);
        const subjectsCatalog = await window.subjectService.getSubjectsFromFirestore();
        state.quizzes = quizzes;
        state.assignedSubjects = assignedSubjects;
        state.subjectsCatalog = subjectsCatalog;
      } else {
        state.quizzes = [];
        state.submissionsMap = {};
        const quizzes = await QuizService.getQuizzesForStudent(user);
        const unavailable = new Set<string>();
        const mySubs = await QuizService.getMySubmissions(user, quizzes, id => unavailable.add(id));
        state.unavailableHistory = unavailable;
        const map:Record<string,DocumentFields> = {};
        mySubs.forEach((s:DocumentFields) => { if (s && s.quizId) map[s.quizId] = s; });
        state.quizzes = quizzes;
        state.submissionsMap = map;
      }
    } catch (err) {
      state.error = message(err) || 'Failed to load quizzes.';
    } finally {
      state.loading = false;
      if (state === this.state) this._rerender();
    }
  },

  // An in-flight request may finish after navigating away and back.
  // Notify only the current subscriber for the same signed-in session.
  _rerender() {
    if (session===this.state && current?.state===session) current.notify()
  },

  renderStaffView(user:Actor) {
    if (this.state.mode === 'create' || this.state.mode === 'edit') {
      return this._renderQuizBuilder(user);
    }
    if (this.state.mode === 'submissions' && this.state.activeQuiz) {
      return this._renderSubmissionsPanel(this.state.activeQuiz);
    }

    const total = this.state.quizzes.length;
    const publishedCount = this.state.quizzes.filter(q => q.status === 'PUBLISHED').length;
    const draftCount = this.state.quizzes.filter(q => q.status === 'DRAFT').length;
    const expiredCount = this.state.quizzes.filter(q => q.status === 'PUBLISHED' && QuizService.isQuizExpired(q)).length;

    const rowsHtml = this.state.quizzes.length === 0
      ? (<><tr><td colSpan={6} style={{textAlign: "center", padding: "28px", color: "var(--text-muted)"}}>No quizzes created yet. Click <strong>Create Quiz</strong> to get started.</td></tr></>)
      : this.state.quizzes.map(q => {
          const expired = q.status === 'PUBLISHED' && QuizService.isQuizExpired(q);
          const statusBadge = q.status === 'CANCELLED'
            ? (<Fragment key={q.quizId}><span className="badge" style={{background: "#FEE2E2", color: "#991B1B"}}>CANCELLED</span></Fragment>)
            : expired
              ? (<Fragment key={q.quizId}><span className="badge" style={{background: "#F1F5F9", color: "#475569"}}>QUIZ IS OVER</span></Fragment>)
              : q.status === 'PUBLISHED'
                ? (<Fragment key={q.quizId}><span className="badge" style={{background: "#DCFCE7", color: "#166534"}}>PUBLISHED</span></Fragment>)
                : (<Fragment key={q.quizId}><span className="badge" style={{background: "#FEF3C7", color: "#92400E"}}>DRAFT</span></Fragment>);
          const deadlineText = q.deadlineIstDisplay || QuizService.formatDeadlineIst(q.deadlineEpochMs);
          const subCount = Number(q.submissionCount) || 0;
          return (<Fragment key={q.quizId}><tr>
              <td>
                <div style={{fontWeight: "600"}}>{this.display(q.title)}</div>
                <div style={{fontSize: "12px", color: "var(--text-muted)"}}>{this.display(q.subjectCode || q.subjectId)} &middot; {this.display(q.subjectName || '')}</div>
              </td>
              <td>{this.display(q.department)} / Sem {this.display(q.semester)}{q.section && q.section !== 'ALL' ? ` / Sec ${this.display(q.section)}` : ''}</td>
              <td>{this.display(deadlineText)}</td>
              <td>{statusBadge}</td>
              <td>{subCount} &middot; {this.display(q.totalMarks || 0)} marks</td>
              <td>
                <div style={{display: "flex", gap: "6px", flexWrap: "wrap"}}>
                  {q.status === 'DRAFT' ? (<><button type="button" className="btn btn-primary" style={{padding: "4px 10px", fontSize: "12px"}} data-action="QuizView.publishQuiz" onClick={() => { this.publishQuiz(this.display(q.quizId)) }}>Publish</button></>) : ''}
                  {q.status !== 'CANCELLED' ? (<><button type="button" className="btn btn-secondary" style={{padding: "4px 10px", fontSize: "12px"}} data-action="QuizView.openEditQuiz" onClick={() => { this.openEditQuiz(this.display(q.quizId)) }}>Edit</button></>) : ''}
                  <button type="button" className="btn btn-secondary" style={{padding: "4px 10px", fontSize: "12px"}} data-action="QuizView.viewSubmissions" onClick={() => { this.viewSubmissions(this.display(q.quizId)) }}>Results</button>
                  {q.status !== 'CANCELLED' ? (<><button type="button" className="btn btn-secondary" style={{padding: "4px 10px", fontSize: "12px", color: "#991B1B"}} data-action="QuizView.cancelQuiz" onClick={() => { this.cancelQuiz(this.display(q.quizId)) }}>Cancel</button></>) : ''}
                </div>
              </td>
            </tr></Fragment>);
        });

    return (<><div className="quiz-page">
        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "20px"}}>
          <div>
            <h2 style={{margin: "0", fontSize: "20px"}}>Quiz Management</h2>
            <p style={{margin: "4px 0 0", fontSize: "13px", color: "var(--text-muted)"}}>Create, publish, and manage IST-deadlined quizzes with protected answer keys and automated reminders.</p>
          </div>
          <div style={{display: "flex", gap: "8px"}}>
            <button type="button" className="btn btn-secondary" data-action="QuizView.loadData" onClick={() => { this.loadData() }}>Refresh</button>
            <button type="button" className="btn btn-primary" data-action="QuizView.openCreateQuiz" onClick={() => { this.openCreateQuiz() }}>+ Create Quiz</button>
          </div>
        </div>

        <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: "12px", marginBottom: "20px"}}>
          <div className="card" style={{padding: "16px"}}><div style={{fontSize: "12px", color: "var(--text-muted)"}}>Total Quizzes</div><div style={{fontSize: "24px", fontWeight: "700"}}>{total}</div></div>
          <div className="card" style={{padding: "16px"}}><div style={{fontSize: "12px", color: "var(--text-muted)"}}>Published</div><div style={{fontSize: "24px", fontWeight: "700", color: "#166534"}}>{publishedCount}</div></div>
          <div className="card" style={{padding: "16px"}}><div style={{fontSize: "12px", color: "var(--text-muted)"}}>Drafts</div><div style={{fontSize: "24px", fontWeight: "700", color: "#92400E"}}>{draftCount}</div></div>
          <div className="card" style={{padding: "16px"}}><div style={{fontSize: "12px", color: "var(--text-muted)"}}>Expired</div><div style={{fontSize: "24px", fontWeight: "700", color: "#475569"}}>{expiredCount}</div></div>
        </div>

        <div className="card" style={{overflowX: "auto"}}>
          <table className="table" style={{width: "100%", borderCollapse: "collapse"}}>
            <thead>
              <tr>
                <th>Quiz</th>
                <th>Audience</th>
                <th>Deadline (IST)</th>
                <th>Status</th>
                <th>Submissions / Marks</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>{rowsHtml}</tbody>
          </table>
        </div>
      </div></>);
  },

  _renderQuizBuilder(user:Actor) {
    const isEdit = this.state.mode === 'edit';
    const existing = isEdit ? this.state.quizzes.find(q => q.quizId === this.state.editingQuizId) : null;
    const lockQuestions = Boolean(existing && (existing.hasSubmissions || Number(existing.submissionCount) > 0));
    const f = this.state.form;

    const assignedSet = new Set(this.state.assignedSubjects || []);
    const isAdmin = String(user.role || '').toUpperCase() === 'ADMIN';
    const subjectOptions = this.state.subjectsCatalog
      .filter(s => isAdmin || assignedSet.size === 0 || assignedSet.has(s.id) || assignedSet.has(s.code))
      .map(s => (<Fragment key={s.id}><option value={this.display(s.id)} >{this.display(s.code || s.id)} — {this.display(s.name || s.id)}</option></Fragment>));

    const qListHtml = this.state.draftQuestions.map((q, idx) => (<Fragment key={q.id}><div className="card" style={{padding: "16px", marginBottom: "12px", border: "1px solid var(--border-color, #E2E8F0)"}}>
        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px"}}>
          <strong>Question {idx + 1}</strong>
          {lockQuestions ? (<><span style={{fontSize: "12px", color: "#92400E"}}>Locked (submissions exist)</span></>) : (<><button type="button" className="btn btn-secondary" style={{padding: "2px 8px", fontSize: "12px", color: "#991B1B"}} data-action="QuizView.removeDraftQuestion" onClick={() => { this.removeDraftQuestion(idx) }}>Remove</button></>)}
        </div>
        <div style={{marginBottom: "8px"}}>
          <label style={{fontSize: "12px", fontWeight: "600"}}>Prompt</label>{' '}
          <input type="text" className="form-control" disabled={(lockQuestions)} defaultValue={this.display(q.prompt)} onInput={event => { this.updateDraftQuestion(idx, 'prompt', event.currentTarget.value) }} placeholder="Enter question text" />
        </div>
        <div style={{display: "grid", gridTemplateColumns: "1fr 120px", gap: "8px", marginBottom: "8px"}}>
          <div>
            <label style={{fontSize: "12px", fontWeight: "600"}}>Marks</label>{' '}
            <input type="number" min="0.5" step="0.5" className="form-control" disabled={(lockQuestions)} defaultValue={this.display(q.marks)} onInput={event => { this.updateDraftQuestion(idx, 'marks', event.currentTarget.value) }} />
          </div>
          <div>
            <label style={{fontSize: "12px", fontWeight: "600"}}>Correct Option</label>{' '}
            <select defaultValue={q.correctOptionIndex} className="form-control" disabled={(lockQuestions)} onChange={event => { this.updateDraftQuestion(idx, 'correctOptionIndex', Number(event.currentTarget.value)) }}>
              {q.options.map((_, oi) => (<Fragment key={oi}><option value={oi} >Option {oi + 1}</option></Fragment>))}
            </select>
          </div>
        </div>
        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px"}}>
          {q.options.map((opt, oi) => (<Fragment key={oi}><input type="text" className="form-control" disabled={(lockQuestions)} defaultValue={this.display(opt)} onInput={event => { this.updateDraftOption(idx, oi, event.currentTarget.value) }} placeholder={`Option ${oi + 1}`} /></Fragment>))}
        </div>
      </div></Fragment>));

    return (<><div className="quiz-builder">
        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px"}}>
          <h2 style={{margin: "0", fontSize: "20px"}}>{isEdit ? 'Edit Quiz' : 'Create New Quiz'}</h2>
          <button type="button" className="btn btn-secondary" data-action="QuizView.backToList" onClick={() => { this.backToList() }}>&larr; Back to Quizzes</button>
        </div>

        <form onSubmit={event => { this.saveQuizForm(event) }}>
          <div className="card" style={{padding: "20px", marginBottom: "16px"}}>
            <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: "12px"}}>
              <div>
                <label style={{fontSize: "12px", fontWeight: "600"}}>Quiz Title *</label>{' '}
                <input type="text" className="form-control" required defaultValue={this.display(f.title)} onInput={event => { this.state.form.title = event.currentTarget.value }} />
              </div>
              <div>
                <label style={{fontSize: "12px", fontWeight: "600"}}>Subject ID *</label>{' '}
                {subjectOptions.length
                  ? (<><select defaultValue={f.subjectId} className="form-control" required disabled={(isEdit)} onChange={event => { this.state.form.subjectId = event.currentTarget.value }}><option value="">Select subject...</option>{subjectOptions}</select></>)
                  : (<><input type="text" className="form-control" required disabled={(isEdit)} defaultValue={this.display(f.subjectId)} onInput={event => { this.state.form.subjectId = event.currentTarget.value }} placeholder="e.g. SUB_CS201" /></>)}
              </div>
              <div>
                <label style={{fontSize: "12px", fontWeight: "600"}}>Department *</label>{' '}
                <input type="text" className="form-control" required disabled={(isEdit)} defaultValue={this.display(f.department)} onInput={event => { this.state.form.department = event.currentTarget.value }} />
              </div>
              <div>
                <label style={{fontSize: "12px", fontWeight: "600"}}>Semester *</label>{' '}
                <input type="number" min="1" max="10" className="form-control" required disabled={(isEdit)} defaultValue={this.display(f.semester)} onInput={event => { this.state.form.semester = Number(event.currentTarget.value) }} />
              </div>
              <div>
                <label style={{fontSize: "12px", fontWeight: "600"}}>Programme</label>{' '}
                <input type="text" className="form-control" disabled={(isEdit)} defaultValue={this.display(f.programme)} onInput={event => { this.state.form.programme = event.currentTarget.value }} placeholder="B.Tech or ALL" />
              </div>
              <div>
                <label style={{fontSize: "12px", fontWeight: "600"}}>Section</label>{' '}
                <input type="text" className="form-control" disabled={(isEdit)} defaultValue={this.display(f.section)} onInput={event => { this.state.form.section = event.currentTarget.value }} placeholder="A, B or ALL" />
              </div>
              <div>
                <label style={{fontSize: "12px", fontWeight: "600"}}>Deadline (Asia/Kolkata IST) *</label>{' '}
                <input type="datetime-local" className="form-control" required defaultValue={this.display(f.deadlineIstInput)} onInput={event => { this.state.form.deadlineIstInput = event.currentTarget.value }} />
              </div>
              <div>
                <label style={{fontSize: "12px", fontWeight: "600"}}>Duration (minutes)</label>{' '}
                <input type="number" min="1" className="form-control" defaultValue={this.display(f.durationMinutes)} onInput={event => { this.state.form.durationMinutes = Number(event.currentTarget.value) }} />
              </div>
            </div>
            <div style={{marginTop: "12px"}}>
              <label style={{fontSize: "12px", fontWeight: "600"}}>Description / Instructions</label>{' '}
              <textarea className="form-control" rows={2} defaultValue={f.description} onInput={event => { this.state.form.description = event.currentTarget.value }} />
            </div>
            {!isEdit ? (<><label style={{display: "flex", alignItems: "center", gap: "8px", marginTop: "12px", fontSize: "13px"}}>
              <input type="checkbox" defaultChecked={(f.publishNow)} onChange={event => { this.state.form.publishNow = event.currentTarget.checked }} />
              Publish immediately and notify enrolled students
            </label></>) : ''}
            <p style={{margin: "10px 0 0", fontSize: "12px", color: "var(--text-muted)"}}>
              Correct answers are stored separately in the protected <code>quizAnswerKeys</code> collection and are never exposed to students.
            </p>
          </div>

          <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px"}}>
            <h3 style={{margin: "0", fontSize: "16px"}}>Questions &amp; Protected Answer Key</h3>
            {!lockQuestions ? (<><button type="button" className="btn btn-secondary" data-action="QuizView.addDraftQuestion" onClick={() => { this.addDraftQuestion() }}>+ Add Question</button></>) : ''}
          </div>
          {qListHtml}

          <div style={{display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "16px"}}>
            <button type="button" className="btn btn-secondary" data-action="QuizView.backToList" onClick={() => { this.backToList() }}>Cancel</button>
            <button type="submit" className="btn btn-primary">{isEdit ? 'Save Changes' : 'Save Quiz'}</button>
          </div>
        </form>
      </div></>);
  },

  _renderSubmissionsPanel(quiz:DocumentFields) {
    const subs = this.state.facultySubmissions || [];
    const rows = subs.length === 0
      ? (<><tr><td colSpan={5} style={{textAlign: "center", padding: "24px", color: "var(--text-muted)"}}>No submissions recorded yet.</td></tr></>)
      : subs.map(s => (<Fragment key={s.id}><tr>
            <td><strong>{this.display(s.studentName || s.studentEmail)}</strong><div style={{fontSize: "12px", color: "var(--text-muted)"}}>{this.display(s.studentEmail)}</div></td>
            <td>{this.display(s.section || '—')}</td>
            <td>{s.status === 'GRADED' ? (<><span className="badge" style={{background: "#DCFCE7", color: "#166534"}}>GRADED</span></>) : (<><span className="badge" style={{background: "#FEF3C7", color: "#92400E"}}>PENDING GRADE</span></>)}</td>
            <td>{s.score != null ? (<><strong>{this.display(s.score)} / {this.display(s.totalMarks)}</strong> ({this.display(s.percentage)}%)</>) : 'Awaiting trusted backend'}</td>
            <td>{this.display(s.submittedAt || '—')}</td>
          </tr></Fragment>));

    return (<><div>
        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px"}}>
          <div>
            <h2 style={{margin: "0", fontSize: "20px"}}>Submissions — {this.display(quiz.title)}</h2>
            <p style={{margin: "4px 0 0", fontSize: "13px", color: "var(--text-muted)"}}>Deadline: {this.display(quiz.deadlineIstDisplay || QuizService.formatDeadlineIst(quiz.deadlineEpochMs))} &middot; Total: {subs.length} submission(s)</p>
          </div>
          <button type="button" className="btn btn-secondary" data-action="QuizView.backToList" onClick={() => { this.backToList() }}>&larr; Back</button>
        </div>
        <div className="card" style={{overflowX: "auto"}}>
          <table className="table" style={{width: "100%", borderCollapse: "collapse"}}>
            <thead><tr><th>Student</th><th>Section</th><th>Status</th><th>Score</th><th>Submitted At</th></tr></thead>
            <tbody>{rows}</tbody>
          </table>
        </div>
      </div></>);
  },

  // ============================================================
  // STUDENT LMS PORTAL
  // ============================================================

  renderStudentView():React.ReactNode {
    if (this.state.mode === 'attempt' && this.state.activeQuiz) {
      return this._renderStudentAttempt(this.state.activeQuiz);
    }
    if (this.state.mode === 'result' && this.state.activeQuiz) {
      return this._renderStudentResult(this.state.activeQuiz, this.state.activeSubmission);
    }

    const nowMs = QuizService.getAuthoritativeNowMs();
    const cardsHtml = this.state.quizzes.length === 0
      ? (<><div className="card" style={{padding: "28px", textAlign: "center", color: "var(--text-muted)"}}>No published quizzes assigned to your department, semester, and section right now.</div></>)
      : this.state.quizzes.map(q => {
          const sub = this.state.submissionsMap[q.quizId];
          const expired = QuizService.isQuizExpired(q, nowMs);
          const deadlineText = q.deadlineIstDisplay || QuizService.formatDeadlineIst(q.deadlineEpochMs);
          const remaining = QuizService.getTimeRemainingLabel(q, nowMs);
          const curUser = this._getCurrentUser();
          const savedAttempt = (!sub && curUser) ? loadAttemptState(String(curUser.uid || curUser.id || ''), q.quizId) : null;

          let actionHtml:React.ReactNode = '';
          let statusPill:React.ReactNode = '';
          if (sub) {
            statusPill = sub.status === 'GRADED'
              ? (<Fragment key={q.quizId}><span className="badge" style={{background: "#DCFCE7", color: "#166534"}}>SUBMITTED &middot; {this.display(sub.score)}/{this.display(sub.totalMarks)}</span></Fragment>)
              : (<Fragment key={q.quizId}><span className="badge" style={{background: "#DBEAFE", color: "#1E40AF"}}>SUBMITTED</span></Fragment>);
            actionHtml = (<Fragment key={q.quizId}><button type="button" className="btn btn-secondary" data-action="QuizView.openStudentResult" onClick={() => { this.openStudentResult(this.display(q.quizId)) }}>View Submission</button></Fragment>);
          } else if (expired) {
            statusPill = (<Fragment key={q.quizId}><span className="badge" style={{background: "#FEE2E2", color: "#991B1B", fontWeight: "700"}}>QUIZ IS OVER</span></Fragment>);
            actionHtml = (<Fragment key={q.quizId}><span style={{fontWeight: "700", color: "#991B1B", fontSize: "13px"}}>QUIZ IS OVER</span></Fragment>);
          } else {
            statusPill = (<Fragment key={q.quizId}><span className="badge" style={{background: savedAttempt ? "#DBEAFE" : "#FEF3C7", color: savedAttempt ? "#1E40AF" : "#92400E"}}>{savedAttempt ? 'IN PROGRESS' : this.display(remaining)}</span></Fragment>);
            actionHtml = (<Fragment key={q.quizId}><button type="button" className="btn btn-primary" data-action="QuizView.startAttempt" onClick={() => { this.startAttempt(this.display(q.quizId)) }}>{savedAttempt ? 'Resume Attempt' : 'Attempt Quiz'}</button></Fragment>);
          }

          return (<Fragment key={q.quizId}><div className="card" style={{padding: "18px", display: "flex", flexDirection: "column", gap: "10px"}}>
              <div style={{display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px"}}>
                <div>
                  <div style={{fontSize: "12px", color: "var(--text-muted)"}}>{this.display(q.subjectCode || q.subjectId)} &middot; {this.display(q.subjectName || '')}</div>
                  <h3 style={{margin: "4px 0 0", fontSize: "16px"}}>{this.display(q.title)}</h3>
                </div>
                {statusPill}
              </div>
              <div style={{fontSize: "13px", color: "var(--text-muted)"}}>
                {this.display(q.questions ? q.questions.length : 0)} questions &middot; {this.display(q.totalMarks || 0)} marks &middot; Deadline: <strong>{this.display(deadlineText)}</strong>
              </div>
              <div style={{display: "flex", justifyContent: "flex-end", alignItems: "center", marginTop: "4px"}}>
                {!sub && this.state.unavailableHistory.has(q.quizId) && <small>Submission status unavailable.</small>}
                {actionHtml}
              </div>
            </div></Fragment>);
        });

    return (<><div className="quiz-student-page">
        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "20px"}}>
          <div>
            <h2 style={{margin: "0", fontSize: "20px"}}>Quizzes &amp; Assessments</h2>
            <p style={{margin: "4px 0 0", fontSize: "13px", color: "var(--text-muted)"}}>Deadlines are strictly enforced in Asia/Kolkata (IST) using server time. One submission allowed per quiz.</p>
          </div>
          <button type="button" className="btn btn-secondary" data-action="QuizView.loadData" onClick={() => { this.loadData() }}>Refresh</button>
        </div>
        <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(320px,1fr))", gap: "16px"}}>
          {cardsHtml}
        </div>
      </div></>);
  },

  _renderStudentAttempt(quiz:DocumentFields) {
    const nowMs = QuizService.getAuthoritativeNowMs();
    const startedAt = this.state.attemptStartedAtMs || nowMs;
    const durationMin = Math.max(1, Number(quiz.durationMinutes) || this.state.attemptDurationMinutes || 30);
    const timeInfo = computeRemainingTime({
      startedAtEpochMs: startedAt,
      durationMinutes: durationMin,
      deadlineEpochMs: Number(quiz.deadlineEpochMs),
      nowEpochMs: nowMs
    });
    const isLocked = this.state.submitting || timeInfo.expired;
    const deadlineExpired = nowMs >= Number(quiz.deadlineEpochMs);

    if (deadlineExpired && !this.state.submitting && !this.state.pendingRetry) {
      return (<><div className="card" style={{padding: "32px", textAlign: "center"}}>
          <h2 style={{color: "#991B1B", margin: "0 0 8px"}}>QUIZ IS OVER</h2>
          <p style={{color: "var(--text-muted)", margin: "0 0 16px"}}>The deadline ({this.display(quiz.deadlineIstDisplay || '')}) has passed. Submissions are closed.</p>
          <button type="button" className="btn btn-secondary" data-action="QuizView.backToList" onClick={() => { this.backToList() }}>&larr; Back to Quizzes</button>
        </div></>);
    }

    const countdownText = formatCountdown(timeInfo.remainingMs);
    const urgent = timeInfo.remainingMs <= 120_000;
    const critical = timeInfo.remainingMs <= 30_000;
    const timerBg = critical ? '#FEE2E2' : urgent ? '#FEF3C7' : '#EFF6FF';
    const timerColor = critical ? '#991B1B' : urgent ? '#92400E' : '#1E40AF';

    const qHtml = (quiz.questions || []).map((q:Draft, idx:number) => (<Fragment key={q.id}><div className="card" style={{padding: "16px", marginBottom: "12px"}}>
        <div style={{display: "flex", justifyContent: "space-between", marginBottom: "8px"}}>
          <strong>Q{idx + 1}. {this.display(q.prompt)}</strong>
          <span style={{fontSize: "12px", color: "var(--text-muted)"}}>{this.display(q.marks)} mark(s)</span>
        </div>
        <div style={{display: "flex", flexDirection: "column", gap: "6px"}}>
          {(q.options || []).map((opt, oi) => (<Fragment key={oi}><label style={{display: "flex", alignItems: "center", gap: "8px", padding: "8px 10px", border: "1px solid var(--border-color, #E2E8F0)", borderRadius: "6px", cursor: isLocked ? "not-allowed" : "pointer", opacity: isLocked ? 0.7 : 1}}>
              <input type="radio" name={`q_${this.display(q.id)}`} value={oi} checked={this.state.attemptAnswers[q.id] === oi} disabled={isLocked} onChange={() => { this.selectAnswer(this.display(q.id), oi) }} />
              <span>{this.display(opt)}</span>
            </label></Fragment>))}
        </div>
      </div></Fragment>));

    return (<><div>
        <div className="card" style={{padding: "16px 20px", marginBottom: "16px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px"}}>
          <div>
            <h2 style={{margin: "0", fontSize: "18px"}}>{this.display(quiz.title)}</h2>
            <div style={{fontSize: "12px", color: "var(--text-muted)"}}>Deadline: <strong>{this.display(quiz.deadlineIstDisplay || '')}</strong> &middot; Duration: {durationMin} min &middot; Answers auto-saved locally</div>
          </div>
          <div style={{display: "flex", alignItems: "center", gap: "10px"}}>
            <span role="timer" aria-live={urgent ? "assertive" : "off"} style={{padding: "6px 12px", borderRadius: "8px", fontWeight: "800", fontVariantNumeric: "tabular-nums", background: timerBg, color: timerColor}}>
              {timeInfo.expired ? 'TIME UP' : `Time Left: ${countdownText}`}
            </span>
            <button type="button" className="btn btn-secondary" disabled={this.state.submitting} data-action="QuizView.backToList" onClick={() => { this.backToList() }}>&larr; Back</button>
          </div>
        </div>
        {this.state.pendingRetry ? (
          <div className="card" style={{padding: "12px 16px", marginBottom: "12px", borderLeft: "4px solid #D97706", background: "#FFFBEB", color: "#92400E", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px"}}>
            <span>Connection issue: your answers are preserved locally. Retry before the authoritative deadline.</span>
            <button type="button" className="btn btn-primary" disabled={this.state.submitting || deadlineExpired} onClick={() => { void this.submitAttempt(this.state.submitModeLabel || 'AUTO') }}>Retry Submission</button>
          </div>
        ) : ''}
        <div style={{fontSize: "12px", color: "var(--text-muted)", marginBottom: "10px"}}>
          When time expires, this tab automatically submits your saved answers using server-validated timestamps. Keep this tab open until confirmation; closed-browser or offline finalization requires backend support.
        </div>
        {qHtml}
        <div style={{display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "16px"}}>
          <button type="button" className="btn btn-secondary" disabled={this.state.submitting} data-action="QuizView.backToList" onClick={() => { this.backToList() }}>Back</button>
          <button type="button" className="btn btn-primary" disabled={this.state.submitting || (deadlineExpired && !this.state.pendingRetry)} data-action="QuizView.submitAttempt" onClick={() => { void this.submitAttempt('MANUAL') }}>{this.state.submitting ? 'Submitting...' : 'Submit Quiz'}</button>
        </div>
      </div></>);
  },

  _renderStudentResult(quiz:DocumentFields, sub:DocumentFields|null) {
    if (!sub) return this.renderStudentView();
    return (<><div className="card" style={{padding: "28px", maxWidth: "600px"}}>
        <h2 style={{margin: "0 0 8px"}}>Submission Confirmed — {this.display(quiz.title)}</h2>
        <p style={{fontSize: "13px", color: "var(--text-muted)", margin: "0 0 16px"}}>Submission ID: <code>{this.display(sub.id || sub.submissionId || '')}</code></p>
        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px"}}>
          <div><div style={{fontSize: "12px", color: "var(--text-muted)"}}>Status</div><strong>{this.display(sub.status)}</strong></div>
          <div><div style={{fontSize: "12px", color: "var(--text-muted)"}}>Score</div><strong>{sub.score != null ? `${this.display(sub.score)} / ${this.display(sub.totalMarks)} (${this.display(sub.percentage)}%)` : 'Pending trusted grading'}</strong></div>
        </div>
        <button type="button" className="btn btn-secondary" data-action="QuizView.backToList" onClick={() => { this.backToList() }}>&larr; Back to Quizzes</button>
      </div></>);
  },

  // ============================================================
  // Interactive Actions
  // ============================================================

  openCreateQuiz() {
    const defaultDeadline = QuizService.epochToIstInput(QuizService.getAuthoritativeNowMs() + 48 * 60 * 60 * 1000);
    this.state.mode = 'create';
    this.state.editingQuizId = null;
    this.state.error = null;
    this.state.form = {
      title: '',
      description: '',
      instructions: '',
      subjectId: this.state.assignedSubjects[0] || '',
      programme: 'B.Tech',
      department: 'CSE',
      semester: 2,
      section: 'ALL',
      durationMinutes: 30,
      negativeMarking: 0,
      deadlineIstInput: defaultDeadline,
      publishNow: false
    };
    this.state.draftQuestions = [this._defaultDraftQuestion(1)];
    this._rerender();
  },

  async openEditQuiz(quizId:string) {
    const quiz = this.state.quizzes.find(q => q.quizId === quizId);
    if (!quiz) return;
    this.state.error = null;
    const editing=this.state
    let keyDoc:DocumentFields|null = null;
    try {
      keyDoc = await QuizService.getQuizAnswerKey(quizId);
    } catch (_) {}

    if (!active() || editing!==session || !this._isStaff(authService.getCurrentUser()))return
    this.state.editingQuizId = quizId;
    this.state.mode = 'edit';
    this.state.form = {
      title: quiz.title || '',
      description: quiz.description || '',
      instructions: quiz.instructions || '',
      subjectId: quiz.subjectId || '',
      programme: quiz.programme || 'B.Tech',
      department: quiz.department || 'CSE',
      semester: Number(quiz.semester) || 2,
      section: quiz.section || 'ALL',
      durationMinutes: Number(quiz.durationMinutes) || 30,
      negativeMarking: Number(keyDoc && keyDoc.markingScheme && keyDoc.markingScheme.negativeMarking) || 0,
      deadlineIstInput: quiz.deadlineIstInput || QuizService.epochToIstInput(quiz.deadlineEpochMs),
      publishNow: false
    };
    this.state.draftQuestions = (quiz.questions || []).map((q:Draft) => ({
      ...q,
      correctOptionIndex: keyDoc && keyDoc.answers && keyDoc.answers[q.id]
        ? Number(keyDoc.answers[q.id].correctOptionIndex)
        : 0
    }));
    this._rerender();
  },

  addDraftQuestion() {
    this.state.draftQuestions.push(this._defaultDraftQuestion(this.state.draftQuestions.length + 1));
    this._rerender();
  },

  removeDraftQuestion(idx:number) {
    if (this.state.draftQuestions.length <= 1) return;
    this.state.draftQuestions.splice(idx, 1);
    this._rerender();
  },

  updateDraftQuestion(idx:number, field:'prompt'|'correctOptionIndex'|'marks', value:string|number) {
    if (!this.state.draftQuestions[idx]) return;
    if(field==='correctOptionIndex')this.state.draftQuestions[idx][field]=Number(value)
    else this.state.draftQuestions[idx][field]=String(value)
  },

  updateDraftOption(qIdx:number, optIdx:number, value:string) {
    if (!this.state.draftQuestions[qIdx] || !this.state.draftQuestions[qIdx].options) return;
    this.state.draftQuestions[qIdx].options[optIdx] = value;
  },

  async saveQuizForm(event:React.FormEvent) {
    event.preventDefault();
    if(this.saving)return
    this.state.error = null;
    this.saving=true
    try {
      const f = this.state.form;
      const subObj = this.state.subjectsCatalog.find(s => s.id === f.subjectId);
      const payload = {
        ...f,
        subjectCode: subObj ? subObj.code : f.subjectId,
        subjectName: subObj ? subObj.name : f.subjectId,
        questions: this.state.draftQuestions
      };

      if (this.state.mode === 'edit' && this.state.editingQuizId) {
        await QuizService.updateQuiz(this.state.editingQuizId, payload);
        if (window.UIService) UIService.showToast('Quiz updated.', 'success');
      } else {
        await QuizService.createQuiz(payload);
        if (window.UIService) UIService.showToast(f.publishNow ? 'Quiz published and notifications dispatched.' : 'Quiz saved as draft.', 'success');
      }
      this.state.draftQuestions=[]
      this.state.mode = 'list';
      if(session===this.state && active())await this.loadData();
    } catch (err) {
      this.state.error = message(err) || 'Could not save quiz.';
      this._rerender();
    } finally {this.saving=false}
  },

  async publishQuiz(quizId:string) {
    try {
      const res = await QuizService.publishQuiz(quizId);
      if (window.UIService) UIService.showToast(`Quiz published (${res.notificationsCreated || 0} student notifications created).`, 'success');
      await this.loadData();
    } catch (err) {
      this.state.error = message(err) || 'Failed to publish quiz.';
      this._rerender();
    }
  },

  async cancelQuiz(quizId:string) {
    try {
      await QuizService.cancelQuiz(quizId);
      if (window.UIService) UIService.showToast('Quiz cancelled. Existing submissions preserved.', 'info');
      await this.loadData();
    } catch (err) {
      this.state.error = message(err) || 'Failed to cancel quiz.';
      this._rerender();
    }
  },

  async viewSubmissions(quizId:string) {
    const state = this.state;
    const quiz = state.quizzes.find(q => q.quizId === quizId);
    if (!quiz) return;
    state.activeQuiz = quiz;
    state.mode = 'submissions';
    try {
      state.facultySubmissions = await QuizService.getQuizSubmissions(quizId);
    } catch (err) {
      state.error = message(err) || 'Failed to load submissions.';
    }
    if (state === this.state) this._rerender();
  },

  _persistCurrentAttempt() {
    const user = this._getCurrentUser();
    const quiz = this.state.activeQuiz;
    if (!user || !quiz || !this.state.attemptStartedAtMs) return;
    const uid = String(user.uid || user.id || '');
    if (!uid) return;
    const record: PersistedQuizAttempt = {
      quizId: quiz.quizId,
      uid,
      quizVersion: Number(quiz.version) || 1,
      startedAtEpochMs: this.state.attemptStartedAtMs,
      durationMinutes: this.state.attemptDurationMinutes,
      deadlineEpochMs: Number(quiz.deadlineEpochMs),
      answers: { ...this.state.attemptAnswers },
      pendingRetry: this.state.pendingRetry,
      lastError: this.state.error,
      updatedAtEpochMs: Date.now()
    };
    saveAttemptState(record);
  },

  startAttempt(quizId:string) {
    const quiz = this.state.quizzes.find(q => q.quizId === quizId);
    if (!quiz) return;
    if (this.state.submissionsMap[quizId]) {
      this.openStudentResult(quizId);
      return;
    }
    if (QuizService.isQuizExpired(quiz)) {
      this.state.error = 'QUIZ IS OVER — deadline has passed.';
      this._rerender();
      return;
    }
    const user = this._getCurrentUser();
    const uid = user ? String(user.uid || user.id || '') : '';
    const saved = uid ? loadAttemptState(uid, quizId) : null;
    const nowMs = QuizService.getAuthoritativeNowMs();
    const durationMin = Math.max(1, Number(quiz.durationMinutes) || 30);

    this.state.activeQuiz = quiz;
    this.state.error = null;
    this.state.autoSubmitTriggered = false;
    this.state.pendingRetry = Boolean(saved && saved.pendingRetry);
    this.state.attemptDurationMinutes = durationMin;
    if (saved && Number(saved.quizVersion) === (Number(quiz.version) || 1)) {
      this.state.attemptStartedAtMs = saved.startedAtEpochMs;
      this.state.attemptAnswers = { ...saved.answers };
    } else {
      this.state.attemptStartedAtMs = nowMs;
      this.state.attemptAnswers = {};
    }
    this.state.attemptRemainingMs = computeRemainingTime({
      startedAtEpochMs: this.state.attemptStartedAtMs,
      durationMinutes: durationMin,
      deadlineEpochMs: Number(quiz.deadlineEpochMs),
      nowEpochMs: nowMs
    }).remainingMs;
    this.state.mode = 'attempt';
    this._persistCurrentAttempt();
    this._rerender();

    // Sync trusted server-authoritative start time & draft when Worker URL is configured.
    void this._syncWorkerAttempt('start', quizId);
  },

  async _syncWorkerAttempt(kind: 'start' | 'draft', quizId: string) {
    const workerUrl = window.PAMS_CONFIG && window.PAMS_CONFIG.QUIZ_WORKER_URL;
    if (!workerUrl || !window.firebase || !firebase.auth || !firebase.auth().currentUser) return;
    try {
      const token = await firebase.auth().currentUser!.getIdToken();
      const resp = await fetch(`${String(workerUrl).replace(/\/$/, '')}/api/quiz/${kind}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify(kind === 'start' ? { quizId } : { quizId, answers: this.state.attemptAnswers })
      });
      if (!resp.ok) return;
      const body = await resp.json().catch(() => null);
      if (kind === 'start' && body && typeof body.startedAtEpochMs === 'number' && this.state.activeQuiz?.quizId === quizId) {
        this.state.attemptStartedAtMs = body.startedAtEpochMs;
        if (body.draftAnswers && typeof body.draftAnswers === 'object') {
          this.state.attemptAnswers = { ...body.draftAnswers, ...this.state.attemptAnswers };
        }
        this._persistCurrentAttempt();
        this._rerender();
      }
    } catch {
      // Non-fatal: local draft remains active; server enforces deadline on submit/finalize.
    }
  },

  selectAnswer(qId:string, optIdx:number) {
    if (this.state.submitting) return;
    this.state.attemptAnswers[qId] = Number(optIdx);
    this._persistCurrentAttempt();
    this._rerender();
    if (this.state.activeQuiz) {
      void this._syncWorkerAttempt('draft', this.state.activeQuiz.quizId);
    }
  },

  reconcileAttemptTimer() {
    const state = this.state;
    if (state !== session || state.mode !== 'attempt' || !state.activeQuiz || !state.attemptStartedAtMs) return;
    const info = computeRemainingTime({
      startedAtEpochMs: state.attemptStartedAtMs,
      durationMinutes: state.attemptDurationMinutes,
      deadlineEpochMs: Number(state.activeQuiz.deadlineEpochMs),
      nowEpochMs: QuizService.getAuthoritativeNowMs()
    });
    state.attemptRemainingMs = info.remainingMs;
    state.attemptExpiredReason = info.expiredReason;
    if (info.expired && !state.autoSubmitTriggered && !state.submitting && !state.inFlightSubmit) {
      state.autoSubmitTriggered = true;
      void this.submitAttempt('AUTO');
      return;
    }
    this._rerender();
  },

  async submitAttempt(trigger: 'MANUAL' | 'AUTO' = 'MANUAL') {
    const state = this.state;
    if (!state.activeQuiz || state.mode !== 'attempt') return;
    // Atomic single-flight guard: prevents manual click + auto-submit racing into duplicate submissions.
    if (state.inFlightSubmit) return state.inFlightSubmit;
    if (state.submitting) return;

    const quizId = state.activeQuiz.quizId;
    const user = this._getCurrentUser();
    const uid = user ? String(user.uid || user.id || '') : '';
    state.submitting = true;
    state.submitModeLabel = trigger;
    state.error = null;
    this._rerender();

    const task = (async () => {
      try {
        const res = await QuizService.submitQuizAttempt(
          quizId,
          state.attemptAnswers
        );
        if (state !== session || state.activeQuiz?.quizId !== quizId) return;
        if (uid) clearAttemptState(uid, quizId);
        state.submissionsMap[quizId] = res;
        state.activeSubmission = res;
        state.pendingRetry = false;
        state.autoSubmitTriggered = false;
        state.attemptStartedAtMs = null;
        state.attemptRemainingMs = null;
        state.mode = 'result';
        if (active() && window.UIService) {
          UIService.showToast(trigger === 'AUTO' ? 'Time expired — quiz submitted automatically.' : 'Quiz submitted successfully.', 'success');
        }
        this._rerender();
      } catch (err) {
        const msg = message(err) || 'Submission failed.';
        const isAlreadyOrExpired = /already submitted|QUIZ IS OVER|deadline has passed/i.test(msg);
        if (isAlreadyOrExpired) {
          state.pendingRetry = false;
          if (uid) clearAttemptState(uid, quizId);
          state.error = msg;
        } else {
          // Network or transient error: preserve answers locally for safe retry before deadline.
          state.pendingRetry = true;
          state.error = `${msg} Your answers remain saved locally.`;
          this._persistCurrentAttempt();
        }
        if (state === this.state) this._rerender();
      } finally {
        state.submitting = false;
        state.inFlightSubmit = null;
      }
    })();

    state.inFlightSubmit = task;
    return task;
  },

  openStudentResult(quizId:string) {
    this.state.activeQuiz = this.state.quizzes.find(q => q.quizId === quizId) || null;
    this.state.activeSubmission = this.state.submissionsMap[quizId] || null;
    this.state.mode = 'result';
    this._rerender();
  },

  backToList() {
    this.state.draftQuestions=[]
    this.state.mode = 'list';
    this.state.activeQuiz = null;
    this.state.activeSubmission = null;
    this.state.editingQuizId = null;
    this.state.attemptStartedAtMs = null;
    this.state.attemptRemainingMs = null;
    this.state.autoSubmitTriggered = false;
    this.state.pendingRetry = false;
    this.state.error = null;
    this._rerender();
  }
}
}
export function resetQuizSession() {
  session = createQuizState()
}

let current:ReturnType<typeof createPage>|undefined
export function QuizView() {
  const {model}=usePage(createPage)
  useLayoutEffect(()=>{
    current=model
    const timer = window.setInterval(()=>{
      if (current === model && model.state.mode === 'attempt') {
        model.reconcileAttemptTimer()
      }
    }, 1000)
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && current === model && model.state.mode === 'attempt') {
        model.reconcileAttemptTimer()
      }
    }
    const onFocus = () => {
      if (current === model && model.state.mode === 'attempt') {
        model.reconcileAttemptTimer()
      }
    }
    const onOnline = () => {
      if (current === model && model.state.mode === 'attempt' && model.state.pendingRetry && !model.state.submitting) {
        void model.submitAttempt(model.state.submitModeLabel || 'AUTO')
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', onFocus)
    window.addEventListener('online', onOnline)
    return ()=>{
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('online', onOnline)
      if(current===model)current=undefined
    }
  },[model])
  return model.content()
}
