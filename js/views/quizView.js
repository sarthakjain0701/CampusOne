/* ==========================================================================
   CAMPUSONE — QUIZZES & ASSESSMENTS VIEW (FACULTY/ADMIN + STUDENT LMS)
   - Faculty/Admin: create, edit (locked after submissions), publish,
     change IST deadline, cancel, and inspect submission results.
   - Student: view assigned published quizzes, attempt before authoritative
     IST deadline, confirm single submission, view QUIZ IS OVER when expired,
     and inspect graded results (never receives answer keys).
   ========================================================================== */

function createQuizState() {
  return {
    loading: false,
    error: null,
    mode: 'list', // 'list' | 'create' | 'edit' | 'attempt' | 'submissions' | 'result'
    quizzes: [],
    submissionsMap: {}, // quizId -> submission (student)
    activeQuiz: null,
    activeSubmission: null,
    facultySubmissions: [],
    assignedSubjects: [],
    subjectsCatalog: [],
    draftQuestions: [],
    attemptAnswers: {},
    editingQuizId: null,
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

const QuizView = {
  state: createQuizState(),

  resetSessionState() {
    this.state = createQuizState();
  },

  _esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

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

  _isStaff(user) {
    const r = user && user.role ? String(user.role).toUpperCase() : '';
    return r === 'FACULTY' || r === 'ADMIN';
  },

  async render() {
    const user = this._getCurrentUser();
    if (!user) return `<div class="card" style="padding:24px;">Please sign in to access quizzes.</div>`;

    if (this.state.loading) {
      return `
        <div class="card" style="padding:32px; text-align:center;">
          <p style="color:var(--text-muted); margin:0;">Loading quizzes...</p>
        </div>`;
    }

    const errBanner = this.state.error
      ? `<div class="card" style="padding:12px 16px; margin-bottom:16px; border-left:4px solid #DC2626; background:#FEF2F2; color:#991B1B;">${this._esc(this.state.error)}</div>`
      : '';

    if (this._isStaff(user)) {
      return errBanner + this.renderStaffView(user);
    }
    return errBanner + this.renderStudentView(user);
  },

  async afterRender() {
    const user = this._getCurrentUser();
    if (!user || !window.QuizService) return;
    if (this.state.mode !== 'list' && this.state.quizzes.length > 0) {
      if (window.lucide) lucide.createIcons();
      return;
    }
    await this.loadData(user);
  },

  async loadData(actorUser = null) {
    const state = this.state;
    const user = actorUser || this._getCurrentUser();
    if (!user || !window.QuizService) return;

    if (state.loading) return;
    state.loading = true;
    state.error = null;
    this._rerender();

    try {
      await window.QuizService.syncServerTime();
      if (this._isStaff(user)) {
        const [quizzes, assignedSubjects] = await Promise.all([
          window.QuizService.getQuizzesForFaculty(user),
          window.QuizService.getFacultyAssignedSubjects(user)
        ]);
        const subjectsCatalog = await window.subjectService.getSubjectsFromFirestore();
        state.quizzes = quizzes;
        state.assignedSubjects = assignedSubjects;
        state.subjectsCatalog = subjectsCatalog;
      } else {
        state.quizzes = [];
        state.submissionsMap = {};
        const quizzes = await window.QuizService.getQuizzesForStudent(user);
        const mySubs = await window.QuizService.getMySubmissions(user, quizzes);
        const map = {};
        mySubs.forEach(s => { if (s && s.quizId) map[s.quizId] = s; });
        state.quizzes = quizzes;
        state.submissionsMap = map;
      }
    } catch (err) {
      state.error = err.message || 'Failed to load quizzes.';
    } finally {
      state.loading = false;
      if (state === this.state) this._rerender();
    }
  },

  _rerender() {
    if (window.App && window.App.currentView === 'quizzes' && typeof window.App.renderCurrentView === 'function') {
      window.App.renderCurrentView();
    } else {
      const target = document.getElementById('main-content');
      if (target) {
        Promise.resolve(this.render()).then(html => {
          target.innerHTML = html;
          if (window.lucide) lucide.createIcons();
        });
      }
    }
  },

  // ============================================================
  // FACULTY / ADMIN PORTAL
  // ============================================================

  renderStaffView(user) {
    if (this.state.mode === 'create' || this.state.mode === 'edit') {
      return this._renderQuizBuilder(user);
    }
    if (this.state.mode === 'submissions' && this.state.activeQuiz) {
      return this._renderSubmissionsPanel(this.state.activeQuiz);
    }

    const total = this.state.quizzes.length;
    const publishedCount = this.state.quizzes.filter(q => q.status === 'PUBLISHED').length;
    const draftCount = this.state.quizzes.filter(q => q.status === 'DRAFT').length;
    const expiredCount = this.state.quizzes.filter(q => q.status === 'PUBLISHED' && window.QuizService.isQuizExpired(q)).length;

    const rowsHtml = this.state.quizzes.length === 0
      ? `<tr><td colspan="6" style="text-align:center; padding:28px; color:var(--text-muted);">No quizzes created yet. Click <strong>Create Quiz</strong> to get started.</td></tr>`
      : this.state.quizzes.map(q => {
          const expired = q.status === 'PUBLISHED' && window.QuizService.isQuizExpired(q);
          const statusBadge = q.status === 'CANCELLED'
            ? `<span class="badge" style="background:#FEE2E2; color:#991B1B;">CANCELLED</span>`
            : expired
              ? `<span class="badge" style="background:#F1F5F9; color:#475569;">QUIZ IS OVER</span>`
              : q.status === 'PUBLISHED'
                ? `<span class="badge" style="background:#DCFCE7; color:#166534;">PUBLISHED</span>`
                : `<span class="badge" style="background:#FEF3C7; color:#92400E;">DRAFT</span>`;
          const deadlineText = q.deadlineIstDisplay || window.QuizService.formatDeadlineIst(q.deadlineEpochMs);
          const subCount = Number(q.submissionCount) || 0;
          return `
            <tr>
              <td>
                <div style="font-weight:600;">${this._esc(q.title)}</div>
                <div style="font-size:12px; color:var(--text-muted);">${this._esc(q.subjectCode || q.subjectId)} &middot; ${this._esc(q.subjectName || '')}</div>
              </td>
              <td>${this._esc(q.department)} / Sem ${this._esc(q.semester)}${q.section && q.section !== 'ALL' ? ` / Sec ${this._esc(q.section)}` : ''}</td>
              <td>${this._esc(deadlineText)}</td>
              <td>${statusBadge}</td>
              <td>${subCount} &middot; ${this._esc(q.totalMarks || 0)} marks</td>
              <td>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  ${q.status === 'DRAFT' ? `<button type="button" class="btn btn-primary" style="padding:4px 10px; font-size:12px;" onclick="QuizView.publishQuiz('${this._esc(q.quizId)}')">Publish</button>` : ''}
                  ${q.status !== 'CANCELLED' ? `<button type="button" class="btn btn-secondary" style="padding:4px 10px; font-size:12px;" onclick="QuizView.openEditQuiz('${this._esc(q.quizId)}')">Edit</button>` : ''}
                  <button type="button" class="btn btn-secondary" style="padding:4px 10px; font-size:12px;" onclick="QuizView.viewSubmissions('${this._esc(q.quizId)}')">Results</button>
                  ${q.status !== 'CANCELLED' ? `<button type="button" class="btn btn-secondary" style="padding:4px 10px; font-size:12px; color:#991B1B;" onclick="QuizView.cancelQuiz('${this._esc(q.quizId)}')">Cancel</button>` : ''}
                </div>
              </td>
            </tr>`;
        }).join('');

    return `
      <div class="quiz-page">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:20px;">
          <div>
            <h2 style="margin:0; font-size:20px;">Quiz Management</h2>
            <p style="margin:4px 0 0; font-size:13px; color:var(--text-muted);">Create, publish, and manage IST-deadlined quizzes with protected answer keys and automated reminders.</p>
          </div>
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn btn-secondary" onclick="QuizView.loadData()">Refresh</button>
            <button type="button" class="btn btn-primary" onclick="QuizView.openCreateQuiz()">+ Create Quiz</button>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px; margin-bottom:20px;">
          <div class="card" style="padding:16px;"><div style="font-size:12px; color:var(--text-muted);">Total Quizzes</div><div style="font-size:24px; font-weight:700;">${total}</div></div>
          <div class="card" style="padding:16px;"><div style="font-size:12px; color:var(--text-muted);">Published</div><div style="font-size:24px; font-weight:700; color:#166534;">${publishedCount}</div></div>
          <div class="card" style="padding:16px;"><div style="font-size:12px; color:var(--text-muted);">Drafts</div><div style="font-size:24px; font-weight:700; color:#92400E;">${draftCount}</div></div>
          <div class="card" style="padding:16px;"><div style="font-size:12px; color:var(--text-muted);">Expired</div><div style="font-size:24px; font-weight:700; color:#475569;">${expiredCount}</div></div>
        </div>

        <div class="card" style="overflow-x:auto;">
          <table class="table" style="width:100%; border-collapse:collapse;">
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
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>`;
  },

  _renderQuizBuilder(user) {
    const isEdit = this.state.mode === 'edit';
    const existing = isEdit ? this.state.quizzes.find(q => q.quizId === this.state.editingQuizId) : null;
    const lockQuestions = Boolean(existing && (existing.hasSubmissions || Number(existing.submissionCount) > 0));
    const f = this.state.form;

    const assignedSet = new Set(this.state.assignedSubjects || []);
    const isAdmin = String(user.role || '').toUpperCase() === 'ADMIN';
    const subjectOptions = this.state.subjectsCatalog
      .filter(s => isAdmin || assignedSet.size === 0 || assignedSet.has(s.id) || assignedSet.has(s.code))
      .map(s => `<option value="${this._esc(s.id)}" ${f.subjectId === s.id ? 'selected' : ''}>${this._esc(s.code || s.id)} — ${this._esc(s.name || s.id)}</option>`)
      .join('');

    const qListHtml = this.state.draftQuestions.map((q, idx) => `
      <div class="card" style="padding:16px; margin-bottom:12px; border:1px solid var(--border-color, #E2E8F0);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <strong>Question ${idx + 1}</strong>
          ${lockQuestions ? '<span style="font-size:12px; color:#92400E;">Locked (submissions exist)</span>' : `<button type="button" class="btn btn-secondary" style="padding:2px 8px; font-size:12px; color:#991B1B;" onclick="QuizView.removeDraftQuestion(${idx})">Remove</button>`}
        </div>
        <div style="margin-bottom:8px;">
          <label style="font-size:12px; font-weight:600;">Prompt</label>
          <input type="text" class="form-control" ${lockQuestions ? 'disabled' : ''} value="${this._esc(q.prompt)}" oninput="QuizView.updateDraftQuestion(${idx}, 'prompt', this.value)" placeholder="Enter question text">
        </div>
        <div style="display:grid; grid-template-columns:1fr 120px; gap:8px; margin-bottom:8px;">
          <div>
            <label style="font-size:12px; font-weight:600;">Marks</label>
            <input type="number" min="0.5" step="0.5" class="form-control" ${lockQuestions ? 'disabled' : ''} value="${this._esc(q.marks)}" oninput="QuizView.updateDraftQuestion(${idx}, 'marks', this.value)">
          </div>
          <div>
            <label style="font-size:12px; font-weight:600;">Correct Option</label>
            <select class="form-control" ${lockQuestions ? 'disabled' : ''} onchange="QuizView.updateDraftQuestion(${idx}, 'correctOptionIndex', Number(this.value))">
              ${q.options.map((_, oi) => `<option value="${oi}" ${Number(q.correctOptionIndex) === oi ? 'selected' : ''}>Option ${oi + 1}</option>`).join('')}
            </select>
          </div>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
          ${q.options.map((opt, oi) => `
            <input type="text" class="form-control" ${lockQuestions ? 'disabled' : ''} value="${this._esc(opt)}" oninput="QuizView.updateDraftOption(${idx}, ${oi}, this.value)" placeholder="Option ${oi + 1}">
          `).join('')}
        </div>
      </div>`).join('');

    return `
      <div class="quiz-builder">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <h2 style="margin:0; font-size:20px;">${isEdit ? 'Edit Quiz' : 'Create New Quiz'}</h2>
          <button type="button" class="btn btn-secondary" onclick="QuizView.backToList()">&larr; Back to Quizzes</button>
        </div>

        <form onsubmit="QuizView.saveQuizForm(event)">
          <div class="card" style="padding:20px; margin-bottom:16px;">
            <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:12px;">
              <div>
                <label style="font-size:12px; font-weight:600;">Quiz Title *</label>
                <input type="text" class="form-control" required value="${this._esc(f.title)}" oninput="QuizView.state.form.title = this.value">
              </div>
              <div>
                <label style="font-size:12px; font-weight:600;">Subject ID *</label>
                ${subjectOptions
                  ? `<select class="form-control" required ${isEdit ? 'disabled' : ''} onchange="QuizView.state.form.subjectId = this.value"><option value="">Select subject...</option>${subjectOptions}</select>`
                  : `<input type="text" class="form-control" required ${isEdit ? 'disabled' : ''} value="${this._esc(f.subjectId)}" oninput="QuizView.state.form.subjectId = this.value" placeholder="e.g. SUB_CS201">`}
              </div>
              <div>
                <label style="font-size:12px; font-weight:600;">Department *</label>
                <input type="text" class="form-control" required ${isEdit ? 'disabled' : ''} value="${this._esc(f.department)}" oninput="QuizView.state.form.department = this.value">
              </div>
              <div>
                <label style="font-size:12px; font-weight:600;">Semester *</label>
                <input type="number" min="1" max="10" class="form-control" required ${isEdit ? 'disabled' : ''} value="${this._esc(f.semester)}" oninput="QuizView.state.form.semester = Number(this.value)">
              </div>
              <div>
                <label style="font-size:12px; font-weight:600;">Programme</label>
                <input type="text" class="form-control" ${isEdit ? 'disabled' : ''} value="${this._esc(f.programme)}" oninput="QuizView.state.form.programme = this.value" placeholder="B.Tech or ALL">
              </div>
              <div>
                <label style="font-size:12px; font-weight:600;">Section</label>
                <input type="text" class="form-control" ${isEdit ? 'disabled' : ''} value="${this._esc(f.section)}" oninput="QuizView.state.form.section = this.value" placeholder="A, B or ALL">
              </div>
              <div>
                <label style="font-size:12px; font-weight:600;">Deadline (Asia/Kolkata IST) *</label>
                <input type="datetime-local" class="form-control" required value="${this._esc(f.deadlineIstInput)}" oninput="QuizView.state.form.deadlineIstInput = this.value">
              </div>
              <div>
                <label style="font-size:12px; font-weight:600;">Duration (minutes)</label>
                <input type="number" min="1" class="form-control" value="${this._esc(f.durationMinutes)}" oninput="QuizView.state.form.durationMinutes = Number(this.value)">
              </div>
            </div>
            <div style="margin-top:12px;">
              <label style="font-size:12px; font-weight:600;">Description / Instructions</label>
              <textarea class="form-control" rows="2" oninput="QuizView.state.form.description = this.value">${this._esc(f.description)}</textarea>
            </div>
            ${!isEdit ? `
            <label style="display:flex; align-items:center; gap:8px; margin-top:12px; font-size:13px;">
              <input type="checkbox" ${f.publishNow ? 'checked' : ''} onchange="QuizView.state.form.publishNow = this.checked">
              Publish immediately and notify enrolled students
            </label>` : ''}
            <p style="margin:10px 0 0; font-size:12px; color:var(--text-muted);">
              Correct answers are stored separately in the protected <code>quizAnswerKeys</code> collection and are never exposed to students.
            </p>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <h3 style="margin:0; font-size:16px;">Questions &amp; Protected Answer Key</h3>
            ${!lockQuestions ? `<button type="button" class="btn btn-secondary" onclick="QuizView.addDraftQuestion()">+ Add Question</button>` : ''}
          </div>
          ${qListHtml}

          <div style="display:flex; gap:10px; justify-content:flex-end; margin-top:16px;">
            <button type="button" class="btn btn-secondary" onclick="QuizView.backToList()">Cancel</button>
            <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Save Quiz'}</button>
          </div>
        </form>
      </div>`;
  },

  _renderSubmissionsPanel(quiz) {
    const subs = this.state.facultySubmissions || [];
    const rows = subs.length === 0
      ? `<tr><td colspan="5" style="text-align:center; padding:24px; color:var(--text-muted);">No submissions recorded yet.</td></tr>`
      : subs.map(s => `
          <tr>
            <td><strong>${this._esc(s.studentName || s.studentEmail)}</strong><div style="font-size:12px; color:var(--text-muted);">${this._esc(s.studentEmail)}</div></td>
            <td>${this._esc(s.section || '—')}</td>
            <td>${s.status === 'GRADED' ? `<span class="badge" style="background:#DCFCE7; color:#166534;">GRADED</span>` : `<span class="badge" style="background:#FEF3C7; color:#92400E;">PENDING GRADE</span>`}</td>
            <td>${s.score != null ? `<strong>${this._esc(s.score)} / ${this._esc(s.totalMarks)}</strong> (${this._esc(s.percentage)}%)` : 'Awaiting trusted backend'}</td>
            <td>${this._esc(s.submittedAt || '—')}</td>
          </tr>`).join('');

    return `
      <div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <div>
            <h2 style="margin:0; font-size:20px;">Submissions — ${this._esc(quiz.title)}</h2>
            <p style="margin:4px 0 0; font-size:13px; color:var(--text-muted);">Deadline: ${this._esc(quiz.deadlineIstDisplay || window.QuizService.formatDeadlineIst(quiz.deadlineEpochMs))} &middot; Total: ${subs.length} submission(s)</p>
          </div>
          <button type="button" class="btn btn-secondary" onclick="QuizView.backToList()">&larr; Back</button>
        </div>
        <div class="card" style="overflow-x:auto;">
          <table class="table" style="width:100%; border-collapse:collapse;">
            <thead><tr><th>Student</th><th>Section</th><th>Status</th><th>Score</th><th>Submitted At</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>`;
  },

  // ============================================================
  // STUDENT LMS PORTAL
  // ============================================================

  renderStudentView(user) {
    if (this.state.mode === 'attempt' && this.state.activeQuiz) {
      return this._renderStudentAttempt(this.state.activeQuiz);
    }
    if (this.state.mode === 'result' && this.state.activeQuiz) {
      return this._renderStudentResult(this.state.activeQuiz, this.state.activeSubmission);
    }

    const nowMs = window.QuizService.getAuthoritativeNowMs();
    const cardsHtml = this.state.quizzes.length === 0
      ? `<div class="card" style="padding:28px; text-align:center; color:var(--text-muted);">No published quizzes assigned to your department, semester, and section right now.</div>`
      : this.state.quizzes.map(q => {
          const sub = this.state.submissionsMap[q.quizId];
          const expired = window.QuizService.isQuizExpired(q, nowMs);
          const deadlineText = q.deadlineIstDisplay || window.QuizService.formatDeadlineIst(q.deadlineEpochMs);
          const remaining = window.QuizService.getTimeRemainingLabel(q, nowMs);

          let actionHtml = '';
          let statusPill = '';
          if (sub) {
            statusPill = sub.status === 'GRADED'
              ? `<span class="badge" style="background:#DCFCE7; color:#166534;">SUBMITTED &middot; ${this._esc(sub.score)}/${this._esc(sub.totalMarks)}</span>`
              : `<span class="badge" style="background:#DBEAFE; color:#1E40AF;">SUBMITTED</span>`;
            actionHtml = `<button type="button" class="btn btn-secondary" onclick="QuizView.openStudentResult('${this._esc(q.quizId)}')">View Submission</button>`;
          } else if (expired) {
            statusPill = `<span class="badge" style="background:#FEE2E2; color:#991B1B; font-weight:700;">QUIZ IS OVER</span>`;
            actionHtml = `<span style="font-weight:700; color:#991B1B; font-size:13px;">QUIZ IS OVER</span>`;
          } else {
            statusPill = `<span class="badge" style="background:#FEF3C7; color:#92400E;">${this._esc(remaining)}</span>`;
            actionHtml = `<button type="button" class="btn btn-primary" onclick="QuizView.startAttempt('${this._esc(q.quizId)}')">Attempt Quiz</button>`;
          }

          return `
            <div class="card" style="padding:18px; display:flex; flex-direction:column; gap:10px;">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                <div>
                  <div style="font-size:12px; color:var(--text-muted);">${this._esc(q.subjectCode || q.subjectId)} &middot; ${this._esc(q.subjectName || '')}</div>
                  <h3 style="margin:4px 0 0; font-size:16px;">${this._esc(q.title)}</h3>
                </div>
                ${statusPill}
              </div>
              <div style="font-size:13px; color:var(--text-muted);">
                ${this._esc(q.questions ? q.questions.length : 0)} questions &middot; ${this._esc(q.totalMarks || 0)} marks &middot; Deadline: <strong>${this._esc(deadlineText)}</strong>
              </div>
              <div style="display:flex; justify-content:flex-end; align-items:center; margin-top:4px;">
                ${actionHtml}
              </div>
            </div>`;
        }).join('');

    return `
      <div class="quiz-student-page">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:20px;">
          <div>
            <h2 style="margin:0; font-size:20px;">Quizzes &amp; Assessments</h2>
            <p style="margin:4px 0 0; font-size:13px; color:var(--text-muted);">Deadlines are strictly enforced in Asia/Kolkata (IST) using server time. One submission allowed per quiz.</p>
          </div>
          <button type="button" class="btn btn-secondary" onclick="QuizView.loadData()">Refresh</button>
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fill,minmax(320px,1fr)); gap:16px;">
          ${cardsHtml}
        </div>
      </div>`;
  },

  _renderStudentAttempt(quiz) {
    const expired = window.QuizService.isQuizExpired(quiz);
    if (expired) {
      return `
        <div class="card" style="padding:32px; text-align:center;">
          <h2 style="color:#991B1B; margin:0 0 8px;">QUIZ IS OVER</h2>
          <p style="color:var(--text-muted); margin:0 0 16px;">The deadline (${this._esc(quiz.deadlineIstDisplay || '')}) has passed. Submissions are closed.</p>
          <button type="button" class="btn btn-secondary" onclick="QuizView.backToList()">&larr; Back to Quizzes</button>
        </div>`;
    }

    const qHtml = (quiz.questions || []).map((q, idx) => `
      <div class="card" style="padding:16px; margin-bottom:12px;">
        <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
          <strong>Q${idx + 1}. ${this._esc(q.prompt)}</strong>
          <span style="font-size:12px; color:var(--text-muted);">${this._esc(q.marks)} mark(s)</span>
        </div>
        <div style="display:flex; flex-direction:column; gap:6px;">
          ${(q.options || []).map((opt, oi) => `
            <label style="display:flex; align-items:center; gap:8px; padding:8px 10px; border:1px solid var(--border-color, #E2E8F0); border-radius:6px; cursor:pointer;">
              <input type="radio" name="q_${this._esc(q.id)}" value="${oi}" ${this.state.attemptAnswers[q.id] === oi ? 'checked' : ''} onchange="QuizView.selectAnswer('${this._esc(q.id)}', ${oi})">
              <span>${this._esc(opt)}</span>
            </label>`).join('')}
        </div>
      </div>`).join('');

    return `
      <div>
        <div class="card" style="padding:16px 20px; margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div>
            <h2 style="margin:0; font-size:18px;">${this._esc(quiz.title)}</h2>
            <div style="font-size:12px; color:var(--text-muted);">Deadline: <strong>${this._esc(quiz.deadlineIstDisplay || '')}</strong> &middot; ${this._esc(window.QuizService.getTimeRemainingLabel(quiz))}</div>
          </div>
          <button type="button" class="btn btn-secondary" onclick="QuizView.backToList()">&larr; Cancel</button>
        </div>
        ${qHtml}
        <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
          <button type="button" class="btn btn-secondary" onclick="QuizView.backToList()">Cancel</button>
          <button type="button" class="btn btn-primary" onclick="QuizView.submitAttempt()">Submit Quiz</button>
        </div>
      </div>`;
  },

  _renderStudentResult(quiz, sub) {
    if (!sub) return this.renderStudentView(this._getCurrentUser());
    return `
      <div class="card" style="padding:28px; max-width:600px;">
        <h2 style="margin:0 0 8px;">Submission Confirmed — ${this._esc(quiz.title)}</h2>
        <p style="font-size:13px; color:var(--text-muted); margin:0 0 16px;">Submission ID: <code>${this._esc(sub.id || sub.submissionId || '')}</code></p>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:16px;">
          <div><div style="font-size:12px; color:var(--text-muted);">Status</div><strong>${this._esc(sub.status)}</strong></div>
          <div><div style="font-size:12px; color:var(--text-muted);">Score</div><strong>${sub.score != null ? `${this._esc(sub.score)} / ${this._esc(sub.totalMarks)} (${this._esc(sub.percentage)}%)` : 'Pending trusted grading'}</strong></div>
        </div>
        <button type="button" class="btn btn-secondary" onclick="QuizView.backToList()">&larr; Back to Quizzes</button>
      </div>`;
  },

  // ============================================================
  // Interactive Actions
  // ============================================================

  openCreateQuiz() {
    const defaultDeadline = window.QuizService.epochToIstInput(window.QuizService.getAuthoritativeNowMs() + 48 * 60 * 60 * 1000);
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

  async openEditQuiz(quizId) {
    const quiz = this.state.quizzes.find(q => q.quizId === quizId);
    if (!quiz) return;
    this.state.error = null;
    let keyDoc = null;
    try {
      keyDoc = await window.QuizService.getQuizAnswerKey(quizId);
    } catch (_) {}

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
      deadlineIstInput: quiz.deadlineIstInput || window.QuizService.epochToIstInput(quiz.deadlineEpochMs),
      publishNow: false
    };
    this.state.draftQuestions = (quiz.questions || []).map(q => ({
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

  removeDraftQuestion(idx) {
    if (this.state.draftQuestions.length <= 1) return;
    this.state.draftQuestions.splice(idx, 1);
    this._rerender();
  },

  updateDraftQuestion(idx, field, value) {
    if (!this.state.draftQuestions[idx]) return;
    this.state.draftQuestions[idx][field] = value;
  },

  updateDraftOption(qIdx, optIdx, value) {
    if (!this.state.draftQuestions[qIdx] || !this.state.draftQuestions[qIdx].options) return;
    this.state.draftQuestions[qIdx].options[optIdx] = value;
  },

  async saveQuizForm(event) {
    event.preventDefault();
    this.state.error = null;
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
        await window.QuizService.updateQuiz(this.state.editingQuizId, payload);
        if (window.UIService) UIService.showToast('Quiz updated.', 'success');
      } else {
        await window.QuizService.createQuiz(payload);
        if (window.UIService) UIService.showToast(f.publishNow ? 'Quiz published and notifications dispatched.' : 'Quiz saved as draft.', 'success');
      }
      this.state.mode = 'list';
      await this.loadData();
    } catch (err) {
      this.state.error = err.message || 'Could not save quiz.';
      this._rerender();
    }
  },

  async publishQuiz(quizId) {
    try {
      const res = await window.QuizService.publishQuiz(quizId);
      if (window.UIService) UIService.showToast(`Quiz published (${res.notificationsCreated || 0} student notifications created).`, 'success');
      await this.loadData();
    } catch (err) {
      this.state.error = err.message || 'Failed to publish quiz.';
      this._rerender();
    }
  },

  async cancelQuiz(quizId) {
    try {
      await window.QuizService.cancelQuiz(quizId);
      if (window.UIService) UIService.showToast('Quiz cancelled. Existing submissions preserved.', 'info');
      await this.loadData();
    } catch (err) {
      this.state.error = err.message || 'Failed to cancel quiz.';
      this._rerender();
    }
  },

  async viewSubmissions(quizId) {
    const state = this.state;
    const quiz = state.quizzes.find(q => q.quizId === quizId);
    if (!quiz) return;
    state.activeQuiz = quiz;
    state.mode = 'submissions';
    try {
      state.facultySubmissions = await window.QuizService.getQuizSubmissions(quizId);
    } catch (err) {
      state.error = err.message || 'Failed to load submissions.';
    }
    if (state === this.state) this._rerender();
  },

  startAttempt(quizId) {
    const quiz = this.state.quizzes.find(q => q.quizId === quizId);
    if (!quiz) return;
    if (this.state.submissionsMap[quizId]) {
      this.openStudentResult(quizId);
      return;
    }
    if (window.QuizService.isQuizExpired(quiz)) {
      this.state.error = 'QUIZ IS OVER — deadline has passed.';
      this._rerender();
      return;
    }
    this.state.activeQuiz = quiz;
    this.state.attemptAnswers = {};
    this.state.mode = 'attempt';
    this._rerender();
  },

  selectAnswer(qId, optIdx) {
    this.state.attemptAnswers[qId] = Number(optIdx);
  },

  async submitAttempt() {
    const state = this.state;
    if (!state.activeQuiz) return;
    try {
      const res = await window.QuizService.submitQuizAttempt(
        state.activeQuiz.quizId,
        state.attemptAnswers
      );
      if (state !== this.state) return;
      state.submissionsMap[state.activeQuiz.quizId] = res;
      state.activeSubmission = res;
      state.mode = 'result';
      if (window.UIService) UIService.showToast('Quiz submitted successfully.', 'success');
      this._rerender();
    } catch (err) {
      state.error = err.message || 'Submission failed.';
      if (state === this.state) this._rerender();
    }
  },

  openStudentResult(quizId) {
    this.state.activeQuiz = this.state.quizzes.find(q => q.quizId === quizId) || null;
    this.state.activeSubmission = this.state.submissionsMap[quizId] || null;
    this.state.mode = 'result';
    this._rerender();
  },

  backToList() {
    this.state.mode = 'list';
    this.state.activeQuiz = null;
    this.state.activeSubmission = null;
    this.state.editingQuizId = null;
    this.state.error = null;
    this._rerender();
  }
};

window.QuizView = QuizView;
