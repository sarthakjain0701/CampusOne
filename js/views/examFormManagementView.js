/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - ADMIN EXAM FORM MANAGEMENT VIEW CONTROLLER
   Firestore-connected with Hall Ticket Fee Payment & Admin Approval Controls
   ========================================================================== */

const ExamFormManagementView = {
  selectedExamId: 'ALL',
  selectedSemester: 'ALL',
  selectedStatus: 'ALL',
  selectedDepartmentId: 'ALL',
  searchQuery: '',
  loading: true,
  examPeriods: [],
  submissions: [],
  hallTickets: [],
  students: [],
  departments: [],
  subjects: [],
  _listenersAttached: false,

  _escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  _formatTimestampIST(iso) {
    if (!iso) return '—';
    try {
      return new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(iso)) + ' IST';
    } catch (_) {
      return iso;
    }
  },

  async fetchData() {
    try {
      const [periods, submissions, tickets, students, departments, subjects] = await Promise.all([
        ExamFormService.getExamPeriods(),
        ExamFormService.searchExamForms({
          examId: this.selectedExamId,
          semester: this.selectedSemester,
          status: this.selectedStatus,
          departmentId: this.selectedDepartmentId,
          query: this.searchQuery
        }),
        typeof hallTicketService !== 'undefined' && hallTicketService.getAllHallTickets ? hallTicketService.getAllHallTickets() : [],
        typeof studentService !== 'undefined' && studentService.getStudentsFromFirestore ? studentService.getStudentsFromFirestore() : [],
        typeof departmentService !== 'undefined' && departmentService.getDepartmentsFromFirestore ? departmentService.getDepartmentsFromFirestore() : (DataStore.get('DEPARTMENTS') || []),
        typeof subjectService !== 'undefined' && subjectService.getSubjectsFromFirestore ? subjectService.getSubjectsFromFirestore() : []
      ]);

      this.examPeriods = periods;
      this.submissions = submissions;
      this.hallTickets = tickets;
      this.students = students;
      this.departments = departments;
      this.subjects = subjects;
    } catch (err) {
      console.error('[ExamFormManagementView] fetchData error:', err);
    } finally {
      this.loading = false;
      App.renderCurrentView();
    }
  },

  afterRender() {
    if (!this._listenersAttached) {
      this._listenersAttached = true;
      if (typeof ExamFormService !== 'undefined' && ExamFormService.subscribeSubmissions) {
        ExamFormService.subscribeSubmissions(() => {
          if (typeof App !== 'undefined' && App.currentView === 'exam-form-management') {
            this.fetchData();
          } else {
            this._listenersAttached = false;
          }
        }, 'exam-form-management');
      }
      if (typeof hallTicketService !== 'undefined' && hallTicketService.subscribeAllHallTickets) {
        hallTicketService.subscribeAllHallTickets((tickets) => {
          if (typeof App !== 'undefined' && App.currentView === 'exam-form-management') {
            this.hallTickets = tickets;
            App.renderCurrentView();
          }
        }, 'exam-form-management');
      }
    }

    if (this.loading) {
      this.fetchData();
    } else if (window.lucide) {
      window.lucide.createIcons();
    }
  },

  _findStudentForForm(form) {
    return this.students.find(st =>
      st.id === form.studentId ||
      st.email === form.studentEmail ||
      st.id === form.studentEmail ||
      st.uid === form.studentId
    ) || null;
  },

  _findTicketForForm(form, student) {
    const stuKey = String(form.studentEmail || (student && student.email) || form.studentId || '').toLowerCase().trim();
    const expectedId = typeof hallTicketService !== 'undefined' && hallTicketService.buildTicketId
      ? hallTicketService.buildTicketId(form.examId, stuKey)
      : '';
    return this.hallTickets.find(t =>
      t.id === expectedId ||
      t.examFormId === form.id ||
      (t.examId === form.examId && (String(t.studentEmail || '').toLowerCase() === stuKey || t.studentId === form.studentId))
    ) || null;
  },

  render() {
    const user = authService.getCurrentUser();
    if (!user || user.role !== 'ADMIN') {
      return `<div class="card" style="padding:2rem; text-align:center; color:var(--color-danger);">Access Denied. Admins only.</div>`;
    }

    if (this.loading) {
      return `
        <div class="page-header"><h1>EXAM FORM MANAGEMENT</h1></div>
        <div class="card" style="padding: 3rem; text-align: center;">
          <div style="display: inline-block; width: 36px; height: 36px; border: 3px solid #E2E8F0; border-top-color: #2563EB; border-radius: 50%; animation: spin 1s infinite linear;"></div>
          <p style="margin-top: 1rem; color: var(--color-text-muted);">Loading exam forms...</p>
        </div>
      `;
    }

    const examPeriods = this.examPeriods;
    const departments = this.departments;
    const submissions = this.submissions;

    return `
      <div class="exam-form-management">
        <div class="page-header" style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:16px;">
          <div style="flex: 1; min-width: 0;">
            <h1 style="overflow-wrap: anywhere; word-break: break-word;">EXAM FORM MANAGEMENT</h1>
            <p>Manage exam periods, review applications, and control Hall Ticket fee/approval eligibility.</p>
          </div>
          <button class="btn-primary" style="flex-shrink: 0; white-space: nowrap; height: 40px; padding: 0 16px; font-size: 14px;" onclick="ExamFormManagementView.openCreatePeriodModal()">
            <i data-lucide="plus-circle" style="width: 16px; height: 16px;"></i> Add Exam Period
          </button>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title"><i data-lucide="calendar"></i> Exam Registration Periods</h3>
          </div>
          <div class="exam-period-grid">
            ${examPeriods.map(p => {
              const isExpired = p.status !== 'CLOSED' && typeof ExamFormService !== 'undefined' && ExamFormService.isExamPeriodExpired && ExamFormService.isExamPeriodExpired(p);
              const badgeCls = isExpired ? 'danger' : (p.status === 'OPEN' ? 'present' : p.status === 'UPCOMING' ? 'warning' : 'danger');
              const badgeLabel = isExpired ? 'Form Expired' : p.status;
              return `
              <div class="card exam-period-card">
                <div style="min-width: 0; width: 100%;">
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem; flex-wrap:wrap; gap:8px;">
                    <span class="status-badge ${badgeCls}">${this._escapeHtml(badgeLabel)}</span>
                    <span style="font-size:0.75rem; color:var(--color-text-muted); white-space:nowrap;">Sem ${this._escapeHtml(p.semester)}</span>
                  </div>
                  <h4 style="font-weight:700; margin:0 0 0.5rem 0; color:var(--color-navy-dark); overflow-wrap: anywhere; word-break: break-word;">${this._escapeHtml(p.name)}</h4>
                  <p style="font-size:0.8rem; color:var(--color-text-muted); margin-bottom:1rem;">
                    Start: ${this.formatDateDisplay(p.startDate)}<br>
                    End: ${this.formatDateDisplay(p.endDate)} (11:59 PM IST)
                  </p>
                </div>
                <div style="display:flex; gap:0.5rem; border-top:1px solid #E2E8F0; padding-top:0.75rem; width:100%;">
                  ${p.status !== 'CLOSED' && !isExpired ? `
                    <button class="btn-secondary" style="width:100%; justify-content:center;" onclick="ExamFormManagementView.closePeriod('${this._escapeHtml(p.id)}')">
                      Close Period
                    </button>
                  ` : `<span style="font-size:0.75rem; color:var(--color-text-light); text-align:center; width:100%;">${isExpired ? 'Expired Automatically (IST)' : 'Registration Closed'}</span>`}
                </div>
              </div>
            `;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <div class="exam-filters">
            <div>
              <label class="form-label" style="font-size:0.8rem;">Search Student / Roll No / App No</label>
              <input type="text" class="form-control" placeholder="Search..." value="${this._escapeHtml(this.searchQuery)}" onkeyup="ExamFormManagementView.handleSearch(this.value)">
            </div>
            <div>
              <label class="form-label" style="font-size:0.8rem;">Filter Exam</label>
              <select class="form-control" onchange="ExamFormManagementView.filterExam(this.value)">
                <option value="ALL">All Exams</option>
                ${examPeriods.map(p => `<option value="${this._escapeHtml(p.id)}" ${p.id === this.selectedExamId ? 'selected' : ''}>${this._escapeHtml(p.name)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="form-label" style="font-size:0.8rem;">Filter Status</label>
              <select class="form-control" onchange="ExamFormManagementView.filterStatus(this.value)">
                <option value="ALL" ${this.selectedStatus === 'ALL' ? 'selected' : ''}>All Statuses</option>
                <option value="SUBMITTED" ${this.selectedStatus === 'SUBMITTED' ? 'selected' : ''}>SUBMITTED</option>
                <option value="APPROVED" ${this.selectedStatus === 'APPROVED' ? 'selected' : ''}>APPROVED</option>
                <option value="REJECTED" ${this.selectedStatus === 'REJECTED' ? 'selected' : ''}>REJECTED</option>
                <option value="MANUAL_REVIEW_REQUIRED" ${this.selectedStatus === 'MANUAL_REVIEW_REQUIRED' ? 'selected' : ''}>MANUAL_REVIEW_REQUIRED</option>
              </select>
            </div>
            <div>
              <label class="form-label" style="font-size:0.8rem;">Filter Department</label>
              <select class="form-control" onchange="ExamFormManagementView.filterDepartment(this.value)">
                <option value="ALL">All Departments</option>
                ${departments.map(d => `<option value="${this._escapeHtml(d.name || d.id)}" ${(d.name === this.selectedDepartmentId || d.id === this.selectedDepartmentId) ? 'selected' : ''}>${this._escapeHtml(d.name)}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title"><i data-lucide="clipboard-list"></i> Submissions &amp; Hall Ticket Eligibility (${submissions.length})</h3>
          </div>

          ${submissions.length === 0 ? `
            <div style="padding: 2rem; text-align: center; color: var(--color-text-muted);">
              No examination form submissions found matching criteria.
            </div>
          ` : `
            <div class="exam-submissions-wrapper">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Application No</th>
                    <th>Student</th>
                    <th>Exam &amp; Sem</th>
                    <th>Form Status</th>
                    <th>Fee Status</th>
                    <th>Admin Approval</th>
                    <th>Hall Ticket Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${submissions.map(s => {
                    const student = this._findStudentForForm(s);
                    const period = examPeriods.find(p => p.id === s.examId);
                    const ticket = this._findTicketForForm(s, student);

                    let badgeClass = 'warning';
                    if (s.status === 'APPROVED') badgeClass = 'present';
                    if (s.status === 'REJECTED') badgeClass = 'danger';
                    if (s.status === 'SUBMITTED') badgeClass = 'active';

                    const feePaid = Boolean(ticket && ticket.feePaid === true);
                    const adminApproved = Boolean(ticket && ticket.adminApproved === true);
                    const published = Boolean(ticket && hallTicketService.isPublished(ticket));
                    const eligible = Boolean(ticket && hallTicketService.isEligible(ticket));

                    const htBadge = !ticket
                      ? '<span class="status-badge">NOT GENERATED</span>'
                      : (!published
                        ? '<span class="status-badge warning">UNPUBLISHED</span>'
                        : (eligible
                          ? '<span class="status-badge present">UNLOCKED</span>'
                          : '<span class="status-badge absent">LOCKED</span>'));

                    return `
                      <tr>
                        <td><strong>${this._escapeHtml(s.applicationNumber)}</strong></td>
                        <td>
                          <div><strong>${this._escapeHtml(student ? student.name : (s.studentEmail || s.studentId))}</strong></div>
                          <div style="font-size:0.74rem; color:#64748B;">${this._escapeHtml(student ? (student.rollNumber || student.rollNo || student.registrationNumber) : '')}</div>
                        </td>
                        <td>
                          <div>${this._escapeHtml(period ? period.name : s.examId)}</div>
                          <div style="font-size:0.74rem; color:#64748B;">Sem ${this._escapeHtml(s.semester)}</div>
                        </td>
                        <td><span class="status-badge ${badgeClass}">${this._escapeHtml(s.status)}</span></td>
                        <td>
                          <span class="status-badge ${feePaid ? 'present' : 'absent'}">${feePaid ? 'PAID' : 'UNPAID'}</span>
                        </td>
                        <td>
                          <span class="status-badge ${adminApproved ? 'present' : 'warning'}">${adminApproved ? 'APPROVED' : 'NOT APPROVED'}</span>
                          ${adminApproved && ticket && ticket.approvedBy ? `<div style="font-size:0.7rem; color:#64748B; margin-top:2px;">By ${this._escapeHtml(ticket.approvedBy)}<br>${this._escapeHtml(this._formatTimestampIST(ticket.approvedAt))}</div>` : ''}
                        </td>
                        <td>${htBadge}</td>
                        <td class="action-btn-container">
                          <div style="display:flex; flex-wrap:wrap; gap:4px;">
                            <button class="btn-primary btn-sm" onclick="ExamFormManagementView.openReviewModal('${this._escapeHtml(s.id)}')">
                              <i data-lucide="check-square" style="width:12px; height:12px;"></i> Manage
                            </button>
                            <button class="btn-secondary btn-sm" onclick="ExamFormManagementView.toggleFee('${this._escapeHtml(s.id)}', ${!feePaid})">
                              ${feePaid ? 'Mark Unpaid' : 'Mark Paid'}
                            </button>
                            <button class="btn-secondary btn-sm" onclick="ExamFormManagementView.toggleApproval('${this._escapeHtml(s.id)}', ${!adminApproved})">
                              ${adminApproved ? 'Revoke' : 'Approve HT'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      </div>
    `;
  },

  formatDateDisplay(dateStr) {
    if (!dateStr) return '—';
    const parts = String(dateStr).split('-');
    if (parts.length !== 3) return dateStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const year = parts[0];
    const month = months[parseInt(parts[1], 10) - 1] || parts[1];
    const day = parts[2];
    return `${day} ${month} ${year}`;
  },

  handleSearch(val) {
    this.searchQuery = val;
    this.loading = true;
    App.renderCurrentView();
  },

  filterExam(examId) {
    this.selectedExamId = examId;
    this.loading = true;
    App.renderCurrentView();
  },

  filterStatus(status) {
    this.selectedStatus = status;
    this.loading = true;
    App.renderCurrentView();
  },

  filterDepartment(deptId) {
    this.selectedDepartmentId = deptId;
    this.loading = true;
    App.renderCurrentView();
  },

  closePeriod(id) {
    UIService.showConfirm("Close Exam Period", "Are you sure you want to close this exam period? Students will not be able to fill new applications.", async () => {
      try {
        await ExamFormService.closeExamPeriod(id);
        UIService.showToast("Exam period closed successfully.", "info");
        await this.fetchData();
      } catch (err) {
        UIService.showToast(err.message || "Failed to close period.", "danger");
      }
    });
  },

  async toggleFee(formId, nextFeePaid) {
    const form = this.submissions.find(s => s.id === formId) || await ExamFormService.getExamFormById(formId);
    if (!form) return;
    const student = this._findStudentForForm(form);
    const period = this.examPeriods.find(p => p.id === form.examId);
    const ticket = this._findTicketForForm(form, student);
    const ticketId = ticket ? ticket.id : hallTicketService.buildTicketId(form.examId, form.studentEmail || (student && student.email) || form.studentId);
    try {
      await hallTicketService.setFeePaymentStatus(ticketId, nextFeePaid, null, {
        examForm: form,
        student,
        examPeriod: period,
        subjects: this.subjects
      });
      UIService.showToast(`Examination fee marked ${nextFeePaid ? 'PAID' : 'UNPAID'}.`, 'success');
      await this.fetchData();
    } catch (err) {
      UIService.showToast(err.message || 'Unable to update fee status.', 'danger');
    }
  },

  async toggleApproval(formId, nextApproved) {
    const form = this.submissions.find(s => s.id === formId) || await ExamFormService.getExamFormById(formId);
    if (!form) return;
    const student = this._findStudentForForm(form);
    const period = this.examPeriods.find(p => p.id === form.examId);
    const ticket = this._findTicketForForm(form, student);
    const ticketId = ticket ? ticket.id : hallTicketService.buildTicketId(form.examId, form.studentEmail || (student && student.email) || form.studentId);
    try {
      await hallTicketService.setAdminApproval(ticketId, nextApproved, nextApproved ? 'Approved via Exam Form Management' : 'Revoked by Admin', null, {
        examForm: form,
        student,
        examPeriod: period,
        subjects: this.subjects
      });
      UIService.showToast(`Hall Ticket ${nextApproved ? 'approved & unlocked' : 'approval revoked'}.`, nextApproved ? 'success' : 'warning');
      await this.fetchData();
    } catch (err) {
      UIService.showToast(err.message || 'Unable to update Hall Ticket approval.', 'danger');
    }
  },

  async publishTicketForForm(formId) {
    const form = this.submissions.find(s => s.id === formId) || await ExamFormService.getExamFormById(formId);
    if (!form) return;
    const student = this._findStudentForForm(form);
    const period = this.examPeriods.find(p => p.id === form.examId);
    try {
      const pair = await hallTicketService.ensureHallTicketPair(form, student, period, this.subjects, null, { publish: true });
      await hallTicketService.publishHallTicket(pair.id);
      UIService.showToast('Hall Ticket published for student.', 'success');
      await this.fetchData();
    } catch (err) {
      UIService.showToast(err.message || 'Failed to publish Hall Ticket.', 'danger');
    }
  },

  openCreatePeriodModal() {
    const modalHtml = `
      <form id="create-exam-period-form">
        <div class="form-group" style="margin-bottom:1rem;">
          <label class="form-label">Exam Name <span style="color:red;">*</span></label>
          <input type="text" id="p-name" class="form-control" placeholder="e.g. End Semester Examination (May 2026)" required>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem; margin-bottom:1rem;">
          <div>
            <label class="form-label">Semester <span style="color:red;">*</span></label>
            <select id="p-sem" class="form-control" required>
              ${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}" ${n === 2 ? 'selected' : ''}>Semester ${n}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="form-label">Academic Year</label>
            <input type="text" id="p-year" class="form-control" value="2025–26" required>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem; margin-bottom:1rem;">
          <div>
            <label class="form-label">Start Date <span style="color:red;">*</span></label>
            <input type="date" id="p-start" class="form-control" required>
          </div>
          <div>
            <label class="form-label">End Date <span style="color:red;">*</span></label>
            <input type="date" id="p-end" class="form-control" required>
          </div>
        </div>
      </form>
    `;

    UIService.openModal(
      "CREATE EXAM REGISTRATION PERIOD",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Create Period',
          className: 'btn-primary',
          onClick: async () => {
            const name = document.getElementById('p-name').value;
            const semester = document.getElementById('p-sem').value;
            const academicYear = document.getElementById('p-year').value;
            const startDate = document.getElementById('p-start').value;
            const endDate = document.getElementById('p-end').value;

            try {
              await ExamFormService.createExamPeriod({ name, semester, academicYear, startDate, endDate });
              UIService.showToast("Exam period created successfully!", "success");
              UIService.closeModal();
              await this.fetchData();
            } catch (err) {
              UIService.showToast(err.message, "danger");
            }
          }
        }
      ]
    );
  },

  async openReviewModal(id) {
    const sub = this.submissions.find(s => s.id === id) || await ExamFormService.getExamFormById(id);
    if (!sub) return;

    const student = this._findStudentForForm(sub);
    const examPeriod = this.examPeriods.find(ep => ep.id === sub.examId);
    const ticket = this._findTicketForForm(sub, student);
    const selectedSubjects = (this.subjects || []).filter(s => (sub.selectedSubjectIds || []).includes(s.id));

    const feePaid = Boolean(ticket && ticket.feePaid === true);
    const adminApproved = Boolean(ticket && ticket.adminApproved === true);
    const published = Boolean(ticket && hallTicketService.isPublished(ticket));
    const eligible = Boolean(ticket && hallTicketService.isEligible(ticket));
    const auditLog = (ticket && Array.isArray(ticket.eligibilityAuditLog)) ? ticket.eligibilityAuditLog : [];

    const contentHtml = `
      <div style="line-height:1.55; font-size:0.88rem;">
        <h4 style="margin-bottom:0.5rem; color:var(--color-navy-dark);">Student Information</h4>
        <div style="background:#F8FAFC; padding:0.75rem; border-radius:6px; margin-bottom:1rem; display:grid; grid-template-columns: 1fr 1fr; gap:0.5rem;">
          <div>Name: <strong>${this._escapeHtml(student ? student.name : (sub.studentEmail || '—'))}</strong></div>
          <div>Roll No: <strong>${this._escapeHtml(student ? (student.rollNumber || student.rollNo) : '—')}</strong></div>
          <div>Reg No: <strong>${this._escapeHtml(student ? student.registrationNumber : '—')}</strong></div>
          <div>Department: <strong>${this._escapeHtml(student ? student.department : '—')}</strong></div>
          <div>Semester: <strong>Semester ${this._escapeHtml(sub.semester)}</strong></div>
          <div>Form Status: <strong>${this._escapeHtml(sub.status)}</strong></div>
        </div>

        <h4 style="margin-bottom:0.5rem; color:var(--color-navy-dark);">Hall Ticket Eligibility Controls (Fee Paid OR Admin Approved)</h4>
        <div style="background:#EFF6FF; border:1px solid #BFDBFE; padding:0.85rem; border-radius:8px; margin-bottom:1rem;">
          <div style="display:flex; flex-wrap:wrap; gap:0.75rem; align-items:center; justify-content:space-between; margin-bottom:0.65rem;">
            <div>
              <strong>Status:</strong> ${!published ? 'UNPUBLISHED' : (eligible ? 'UNLOCKED' : 'LOCKED')} |
              <strong>Fees:</strong> ${feePaid ? 'PAID' : 'UNPAID'} |
              <strong>Admin Approval:</strong> ${adminApproved ? 'APPROVED' : 'NOT APPROVED'}
            </div>
            ${ticket && ticket.approvedBy ? `<div style="font-size:0.78rem; color:#475569;">Approved by ${this._escapeHtml(ticket.approvedBy)} at ${this._escapeHtml(this._formatTimestampIST(ticket.approvedAt))}</div>` : ''}
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:0.5rem;">
            <button type="button" class="btn-secondary btn-sm" onclick="UIService.closeModal(); ExamFormManagementView.toggleFee('${this._escapeHtml(sub.id)}', ${!feePaid})">
              ${feePaid ? 'Mark Fees Unpaid' : 'Mark Fees Paid'}
            </button>
            <button type="button" class="btn-primary btn-sm" onclick="UIService.closeModal(); ExamFormManagementView.toggleApproval('${this._escapeHtml(sub.id)}', ${!adminApproved})">
              ${adminApproved ? 'Revoke Hall Ticket Approval' : 'Approve Hall Ticket'}
            </button>
            ${!published ? `
              <button type="button" class="btn-secondary btn-sm" onclick="UIService.closeModal(); ExamFormManagementView.publishTicketForForm('${this._escapeHtml(sub.id)}')">
                Publish Hall Ticket
              </button>
            ` : ''}
          </div>
        </div>

        <h4 style="margin-bottom:0.5rem; color:var(--color-navy-dark);">Selected Subjects (${selectedSubjects.length})</h4>
        <div style="max-height:110px; overflow-y:auto; border:1px solid #E2E8F0; padding:0.5rem; border-radius:6px; background:#FFF; margin-bottom:0.85rem;">
          <ul style="padding-left:1.25rem; margin:0;">
            ${selectedSubjects.map(s => `<li>${this._escapeHtml(s.name)} (${this._escapeHtml(s.code)})</li>`).join('') || '<li>No subjects attached</li>'}
          </ul>
        </div>

        ${auditLog.length > 0 ? `
          <h4 style="margin-bottom:0.4rem; color:var(--color-navy-dark);">Eligibility Audit Trail (${auditLog.length})</h4>
          <div style="max-height:100px; overflow-y:auto; border:1px solid #E2E8F0; padding:0.5rem; border-radius:6px; background:#F8FAFC; font-size:0.76rem; margin-bottom:0.85rem;">
            ${auditLog.map(item => `<div><strong>${this._escapeHtml(item.action)}</strong> — ${this._escapeHtml(item.actorEmail || '')} (${this._escapeHtml(this._formatTimestampIST(item.timestamp))})</div>`).join('')}
          </div>
        ` : ''}

        <div class="form-group">
          <label class="form-label">Review Remarks / Rejection Reason</label>
          <input type="text" id="review-comment" class="form-control" placeholder="Add comment (required for rejection)" value="${this._escapeHtml(sub.adminComment || '')}">
        </div>
      </div>
    `;

    UIService.openModal(
      `Review Exam Form — ${sub.applicationNumber}`,
      contentHtml,
      [
        { text: 'Close', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Reject Application',
          className: 'btn-secondary',
          onClick: async () => {
            const comment = document.getElementById('review-comment').value;
            try {
              await ExamFormService.rejectExamForm(id, comment);
              UIService.showToast("Application rejected.", "warning");
              UIService.closeModal();
              await this.fetchData();
            } catch (err) {
              UIService.showToast(err.message, "danger");
            }
          }
        },
        {
          text: 'Approve Exam Form',
          className: 'btn-primary',
          onClick: () => {
            UIService.closeModal();
            UIService.showConfirm("Confirm Approval", "Approve this examination form and prepare Hall Ticket metadata (remains locked until Fee Paid or Hall Ticket Approved)?", async () => {
              try {
                await ExamFormService.approveExamForm(id);
                UIService.showToast("Application approved successfully!", "success");
                await this.fetchData();
              } catch (err) {
                UIService.showToast(err.message || "Approval failed.", "danger");
              }
            });
          }
        }
      ]
    );
  }
};

window.ExamFormManagementView = ExamFormManagementView;
