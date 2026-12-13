/* ==========================================================================
   POORNIMA GROUP OF COLLEGE — HALL TICKET VIEW
   Authoritative Eligibility Enforcement:
   - feePaid === true OR adminApproved === true -> UNLOCKED (only when PUBLISHED)
   - Locked or unpublished tickets never display subjects, codes, dates,
     timings, hall ticket numbers, or Print/PDF controls.
   ========================================================================== */

const HallTicketView = {
  loading: true,
  hasError: false,
  tickets: [],
  selectedTicketId: null,
  ticket: null,
  studentInfo: null,
  examForm: null,
  examPeriod: null,
  _listenerAttached: false,

  _escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  afterRender() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (user && user.role === 'STUDENT' && !this._listenerAttached && typeof hallTicketService !== 'undefined' && hallTicketService.subscribeStudentHallTickets) {
      this._listenerAttached = true;
      hallTicketService.subscribeStudentHallTickets(user, (hydratedTickets) => {
        if (typeof App !== 'undefined' && App.currentView === 'hall-ticket') {
          this.tickets = hydratedTickets || [];
          this._syncSelectedTicket();
          this.loading = false;
          App.renderCurrentView();
        } else {
          this._listenerAttached = false;
        }
      }, 'hall-ticket');
    }

    if (this.loading) {
      this.fetchData();
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
  },

  _syncSelectedTicket() {
    if (!Array.isArray(this.tickets) || this.tickets.length === 0) {
      this.ticket = null;
      this.selectedTicketId = null;
      return;
    }
    if (this.selectedTicketId) {
      const found = this.tickets.find(t => t.id === this.selectedTicketId);
      if (found) {
        this.ticket = found;
        return;
      }
    }
    const publishedList = this.tickets.filter(t => t._isPublished);
    const chosen = publishedList[0] || this.tickets[0];
    this.ticket = chosen;
    this.selectedTicketId = chosen ? chosen.id : null;
  },

  selectTicket(ticketId) {
    this.selectedTicketId = ticketId;
    this._syncSelectedTicket();
    App.renderCurrentView();
  },

  async fetchData() {
    if (this._isFetching) return;
    this._isFetching = true;
    this.loading = true;
    this.hasError = false;
    App.renderCurrentView();

    try {
      const fetchPromise = (async () => {
        const user = authService.getCurrentUser();
        if (!user || user.role !== 'STUDENT') {
          return false;
        }

        if (typeof studentService !== 'undefined' && studentService.resolveStudentProfile) {
          this.studentInfo = await studentService.resolveStudentProfile(user);
        }

        this.tickets = (typeof hallTicketService !== 'undefined' && hallTicketService.getStudentHallTickets)
          ? await hallTicketService.getStudentHallTickets(user)
          : [];

        this._syncSelectedTicket();

        if (this.ticket && typeof ExamFormService !== 'undefined') {
          try {
            if (this.ticket.examId) {
              const periods = await ExamFormService.getExamPeriods();
              this.examPeriod = periods.find(p => p.id === this.ticket.examId) || null;
            }
          } catch (_) {}
        }
        return true;
      })();

      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('Request timed out')), 10000));
      await Promise.race([fetchPromise, timeoutPromise]);

      this.loading = false;
      this._isFetching = false;
      App.renderCurrentView();
    } catch (e) {
      console.error('Hall Ticket fetchData error:', e);
      this.hasError = true;
      this.loading = false;
      this._isFetching = false;
      App.renderCurrentView();
    }
  },

  render() {
    const user = authService.getCurrentUser();
    if (!user) return `<div class="card" style="padding:2rem; text-align:center;">Please log in to view your hall ticket.</div>`;

    if (user.role !== 'STUDENT') {
      return `
        <div class="page-header">
          <h1 style="font-size:1.75rem; font-weight:800; color:var(--color-navy-dark);">Hall Ticket Management</h1>
          <p style="color:var(--color-text-muted);">Admin features for publishing and unlocking hall tickets are located in Exam Form Management.</p>
        </div>
      `;
    }

    if (this.loading) {
      return `
        <div class="page-header no-print" style="margin-bottom:2rem;">
          <h1 style="font-size:1.75rem; font-weight:800; color:var(--color-navy-dark); margin:0 0 0.25rem 0;">Hall Ticket</h1>
          <p style="color:var(--color-text-muted); font-size:0.9rem; margin:0;">Download and print your examination hall ticket.</p>
        </div>
        <div class="card" style="padding:4rem; text-align:center;">
          <div style="display:inline-block; width:40px; height:40px; border:4px solid var(--glass-border); border-top-color:var(--color-primary); border-radius:50%; animation:spin 1s infinite linear;"></div>
          <p style="margin-top:1.5rem; color:var(--color-text-muted); font-weight:600;">Loading Hall Ticket...</p>
        </div>
      `;
    }

    if (this.hasError) {
      return `
        <div class="page-header no-print" style="margin-bottom:2rem;">
          <h1 style="font-size:1.75rem; font-weight:800; color:var(--color-navy-dark); margin:0;">Hall Ticket</h1>
        </div>
        <div class="card" style="padding:4rem; text-align:center;">
          <i data-lucide="alert-triangle" style="width:48px; height:48px; color:var(--color-danger); margin-bottom:1rem;"></i>
          <h2 style="color:var(--color-navy-dark); margin-bottom:0.5rem;">Unable to load hall ticket.</h2>
          <p style="color:var(--color-text-muted); margin-bottom:1.5rem;">There was a problem connecting to the server.</p>
          <button class="btn btn-primary" onclick="HallTicketView.fetchData()">
            <i data-lucide="refresh-cw" style="width:16px; height:16px; margin-right:8px;"></i> Try Again
          </button>
        </div>
      `;
    }

    if (!this.ticket || !this.ticket._isPublished) {
      return `
        <div class="page-header no-print" style="margin-bottom:2rem;">
          <h1 style="font-size:1.75rem; font-weight:800; color:var(--color-navy-dark); margin:0 0 0.25rem 0;">Hall Ticket</h1>
          <p style="color:var(--color-text-muted); font-size:0.9rem; margin:0;">Download and print your examination hall ticket.</p>
        </div>
        <div class="card" style="text-align:center; padding:4rem 2rem;">
          <div style="font-size:3rem; margin-bottom:1rem;">📄</div>
          <h2 style="font-size:1.35rem; font-weight:700; color:var(--color-navy-dark); margin-bottom:0.5rem;">No published hall ticket is available for this examination.</h2>
          <p style="color:var(--color-text-muted); max-width:440px; margin:0 auto;">Hall tickets become visible once released and published by the examination office.</p>
        </div>
      `;
    }

    return this.renderHallTicket(user);
  },

  renderHallTicket(user) {
    const si = this.studentInfo || {};
    const t = this.ticket || {};
    const isEligible = Boolean(t._isEligible && t.schedule);
    const sched = isEligible ? t.schedule : null;

    const candidateName = this._escapeHtml((t.candidateName || si.name || user.name || '—').toUpperCase());
    const rollNumber = this._escapeHtml(t.rollNumber || si.rollNumber || si.rollNo || '—');
    const enrollmentNo = this._escapeHtml(t.enrollmentNumber || si.enrollmentNumber || t.registrationNumber || si.registrationNumber || '—');
    const programme = this._escapeHtml(t.programme || si.programme || si.course || 'B.Tech');
    const branchDept = this._escapeHtml(t.branch || t.department || si.department || '—');
    const section = this._escapeHtml(t.section || si.section || '—');
    const semester = this._escapeHtml(t.semester || si.currentSemester || si.semester || '—');
    const academicYear = this._escapeHtml(t.academicYear || si.academicYear || '2025–26');
    const examName = this._escapeHtml((sched && sched.examName) || (this.examPeriod && this.examPeriod.name) || 'End Semester Examination');

    const publishedTickets = (this.tickets || []).filter(tk => tk._isPublished);
    const semesterSelectorHtml = publishedTickets.length > 1 ? `
      <select class="form-control" aria-label="Select examination semester hall ticket" onchange="HallTicketView.selectTicket(this.value)" style="min-width:180px;">
        ${publishedTickets.map(tk => `
          <option value="${this._escapeHtml(tk.id)}" ${tk.id === t.id ? 'selected' : ''}>
            Semester ${this._escapeHtml(tk.semester || '—')} (${this._escapeHtml(tk.academicYear || '—')})
          </option>
        `).join('')}
      </select>
    ` : '';

    // -----------------------------------------------------------------------
    // STATE A: LOCKED PREVIEW (feePaid !== true && adminApproved !== true)
    // Subjects, codes, dates, timings, hallTicketNo & Print/PDF strictly OMITTED
    // -----------------------------------------------------------------------
    if (!isEligible) {
      return `
        <div class="no-print" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom:1.25rem;">
          <div>
            <h1 style="font-size:1.65rem; font-weight:800; color:var(--color-navy-dark); margin:0 0 0.25rem 0;">Hall Ticket (Locked Preview)</h1>
            <p style="color:var(--color-text-muted); font-size:0.9rem; margin:0;">Complete examination fee payment or obtain Admin approval to unlock your full Hall Ticket.</p>
          </div>
          ${semesterSelectorHtml}
        </div>

        <div class="card" style="max-width:740px; margin:0 auto 1.25rem; border:1px solid #FCA5A5; background:#FEF2F2; padding:1rem 1.25rem;">
          <div style="display:flex; align-items:flex-start; gap:0.75rem;">
            <i data-lucide="lock" style="width:22px; height:22px; color:#B91C1C; flex-shrink:0; margin-top:2px;"></i>
            <div>
              <div style="font-weight:800; color:#991B1B; font-size:0.98rem;">Hall Ticket Locked — Pending Eligibility Clearance</div>
              <p style="margin:4px 0 0; font-size:0.86rem; color:#7F1D1D;">
                Your examination schedule, subject codes, dates, timings, and Print/PDF download controls remain restricted until examination fees are marked <strong>PAID</strong> or an Administrator grants <strong>Hall Ticket Approval</strong>.
              </p>
            </div>
          </div>
        </div>

        <div class="card" style="max-width:740px; margin:0 auto;">
          <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #E2E8F0; padding-bottom:0.85rem; margin-bottom:1rem;">
            <div>
              <div style="font-size:0.75rem; font-weight:800; letter-spacing:0.8px; text-transform:uppercase; color:#1D4ED8;">Poornima Group of College</div>
              <h2 style="margin:2px 0 0; font-size:1.15rem; font-weight:800; color:#071D49;">Candidate Eligibility Preview</h2>
            </div>
            <span class="status-badge absent" style="font-weight:800;">LOCKED</span>
          </div>

          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:0.85rem; margin-bottom:1.25rem; font-size:0.9rem;">
            <div><div style="font-size:0.72rem; color:#64748B; text-transform:uppercase; font-weight:700;">Candidate Name</div><strong>${candidateName}</strong></div>
            <div><div style="font-size:0.72rem; color:#64748B; text-transform:uppercase; font-weight:700;">Roll Number</div><strong>${rollNumber}</strong></div>
            <div><div style="font-size:0.72rem; color:#64748B; text-transform:uppercase; font-weight:700;">Enrollment / Reg. No.</div><strong>${enrollmentNo}</strong></div>
            <div><div style="font-size:0.72rem; color:#64748B; text-transform:uppercase; font-weight:700;">Programme &amp; Branch</div><strong>${programme} — ${branchDept}</strong></div>
            <div><div style="font-size:0.72rem; color:#64748B; text-transform:uppercase; font-weight:700;">Semester / Section</div><strong>Semester ${semester} (Sec ${section})</strong></div>
            <div><div style="font-size:0.72rem; color:#64748B; text-transform:uppercase; font-weight:700;">Academic Year</div><strong>${academicYear}</strong></div>
          </div>

          <div style="border:1px solid #E2E8F0; border-radius:8px; padding:0.9rem 1.1rem; background:#FFFBEB;">
            <h3 style="margin:0 0 0.5rem; font-size:0.88rem; font-weight:800; color:#92400E; text-transform:uppercase;">General Examination Instructions</h3>
            <ol style="margin:0; padding-left:1.2rem; font-size:0.84rem; color:#475569; line-height:1.55;">
              <li>Candidates must carry an unlocked Hall Ticket and a valid College ID Card to every examination.</li>
              <li>Report to the examination hall at least 30 minutes before commencement.</li>
              <li>Mobile phones, smartwatches, and unauthorized electronic devices are strictly prohibited.</li>
              <li>Malpractice of any form will result in disciplinary action per university rules.</li>
            </ol>
          </div>
        </div>
      `;
    }

    // -----------------------------------------------------------------------
    // STATE B: UNLOCKED & PUBLISHED FULL A4 HALL TICKET
    // -----------------------------------------------------------------------
    const hallTicketNo = this._escapeHtml(sched.hallTicketNo || `HT-${new Date().getFullYear()}-${rollNumber}`);
    const subjectList = Array.isArray(sched.subjects) ? sched.subjects : [];
    const examStartDate = sched.startDate
      ? new Date(sched.startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      : 'TBA';

    const theorySubjects = subjectList.filter(s => !s.isLab && !String(s.type || '').toLowerCase().includes('lab') && !String(s.type || '').toLowerCase().includes('practical'));
    const practicalSubjects = subjectList.filter(s => s.isLab || String(s.type || '').toLowerCase().includes('lab') || String(s.type || '').toLowerCase().includes('practical'));

    const buildRows = (list, emptyMsg) => {
      if (list.length === 0) {
        return `<tr><td colspan="5" style="border:1px solid #ccc; padding:8px; text-align:center; font-size:10.5px; color:#888; font-style:italic;">${emptyMsg}</td></tr>`;
      }
      return list.map((s, i) => `
        <tr style="background:${i % 2 === 0 ? '#fff' : '#f4f6ff'};">
          <td style="border:1px solid #ccc; padding:4px 5px; text-align:center; font-size:10px;">${i + 1}</td>
          <td style="border:1px solid #ccc; padding:4px 6px; font-size:10px; font-weight:700; font-family:monospace; white-space:nowrap;">${this._escapeHtml(s.code || '—')}</td>
          <td style="border:1px solid #ccc; padding:4px 6px; font-size:10px;">${this._escapeHtml(s.name || '—')}</td>
          <td style="border:1px solid #ccc; padding:4px 5px; text-align:center; font-size:10px; white-space:nowrap;">${this._escapeHtml(s.date || examStartDate)}</td>
          <td style="border:1px solid #ccc; padding:4px 5px; text-align:center; font-size:10px; white-space:nowrap;">${this._escapeHtml(s.time || '10:00 AM')}</td>
        </tr>`).join('');
    };

    const theoryRows = buildRows(theorySubjects, 'No Theory Subjects');
    const practicalRows = buildRows(practicalSubjects, 'No Practical Subjects');

    const photoSrc = t.photoUrl || si.photoUrl || si.photo || null;
    const photoHtml = photoSrc
      ? `<img src="${this._escapeHtml(photoSrc)}" alt="Student Photo" style="width:100%; height:100%; object-fit:cover;">`
      : `<div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:100%; color:#aaa; gap:4px;"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg><span style="font-size:10px; letter-spacing:0.5px;">PHOTO</span></div>`;

    return `
      <style>
        .ht-wrap {
          max-width: 720px;
          margin: 0 auto 2rem auto;
          background: #fff;
          border: 1px solid #d1d5db;
          border-radius: 8px;
          box-shadow: 0 4px 24px rgba(0,0,0,0.10);
          font-family: 'Times New Roman', Times, serif;
          color: #111;
          line-height: 1.4;
        }
        .ht-inner { padding: 20px 24px; }
        .ht-header { display: flex; align-items: center; border-bottom: 3px double #1a237e; padding-bottom: 12px; margin-bottom: 12px; }
        .ht-logo { width: 62px; height: 62px; object-fit: contain; flex-shrink: 0; }
        .ht-title-block { flex: 1; text-align: center; padding: 0 10px; }
        .ht-college-name { font-size: 15px; font-weight: 900; letter-spacing: 1.5px; text-transform: uppercase; color: #1a237e; margin: 0 0 2px 0; font-family: Arial, sans-serif; }
        .ht-doc-title { font-size: 13px; font-weight: bold; text-decoration: underline; letter-spacing: 1px; margin: 0 0 3px 0; }
        .ht-exam-title { font-size: 11.5px; font-weight: bold; margin: 0; }
        .ht-student-section { display: flex; gap: 12px; border: 1.5px solid #1a237e; border-radius: 4px; padding: 10px; margin-bottom: 10px; background: #fafbff; }
        .ht-info-table { flex: 1; border-collapse: collapse; font-size: 11.5px; }
        .ht-info-table td { padding: 3px 6px 3px 0; vertical-align: top; }
        .ht-info-table td:first-child { font-weight: bold; width: 135px; white-space: nowrap; }
        .ht-photo-col { display: flex; flex-direction: column; align-items: center; gap: 6px; flex-shrink: 0; }
        .ht-photo-box { width: 88px; height: 108px; border: 2px solid #1a237e; overflow: hidden; background: #f0f0f0; display: flex; align-items: center; justify-content: center; }
        .ht-sig-box { width: 88px; border-top: 1.5px solid #333; padding-top: 4px; text-align: center; font-size: 10px; font-weight: bold; color: #333; }
        .ht-section-label { font-size: 11px; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; color: #1a237e; border-bottom: 1.5px solid #1a237e; padding-bottom: 3px; margin: 10px 0 6px 0; }
        .ht-schedule-row { display: flex; gap: 8px; margin-bottom: 0; }
        .ht-schedule-panel { flex: 1; min-width: 0; }
        .ht-panel-header { display: flex; align-items: center; gap: 5px; padding: 4px 7px; font-size: 10px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.8px; border-radius: 3px 3px 0 0; }
        .ht-panel-theory { background: #1a237e; color: #fff; border: 1px solid #1a237e; }
        .ht-panel-practical { background: #1b5e20; color: #fff; border: 1px solid #1b5e20; }
        .ht-schedule-table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
        .ht-schedule-table th { color: #fff; border: 1px solid #555; padding: 4px 6px; text-align: left; font-weight: 700; font-size: 10px; }
        .ht-theory-th { background: #283593 !important; border-color: #1a237e !important; }
        .ht-practical-th { background: #2e7d32 !important; border-color: #1b5e20 !important; }
        .ht-schedule-table th:nth-child(1), .ht-schedule-table th:nth-child(4), .ht-schedule-table th:nth-child(5) { text-align: center; }
        .ht-instructions { border: 1px solid #aaa; border-radius: 3px; padding: 7px 10px; margin-top: 8px; font-size: 10.5px; background: #fffef5; }
        .ht-instructions h4 { font-size: 10.5px; font-weight: 900; text-transform: uppercase; text-decoration: underline; margin: 0 0 4px 0; }
        .ht-instructions ol { margin: 0; padding-left: 18px; line-height: 1.55; }
        .ht-footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 10px; padding-top: 8px; border-top: 1px dashed #bbb; }
        .ht-sig-line { text-align: center; font-size: 10.5px; font-weight: bold; }
        .ht-sig-line div { width: 140px; border-top: 1.5px solid #333; padding-top: 4px; margin: 0 auto; }
        @media print {
          @page { size: A4 portrait; margin: 8mm; }
          html, body { width: 100%; margin: 0 !important; padding: 0 !important; background: #fff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          body > *, .sidebar, .stu-sidebar, .stu-header, .navbar, .sidebar-overlay, .no-print { display: none !important; }
          #app, #view-container, .main-layout, .main-wrapper, .content-area, .stu-shell, .stu-body, .stu-main-wrapper, .stu-content-area {
            all: unset !important; display: block !important; padding: 0 !important; margin: 0 !important; width: 100% !important; background: #fff !important;
          }
          .ht-wrap { max-width: 100% !important; width: 100% !important; margin: 0 !important; box-shadow: none !important; border: none !important; border-radius: 0 !important; }
          .ht-inner { padding: 0 !important; }
          .ht-header, .ht-student-section, .ht-schedule-row, .ht-instructions, .ht-footer { break-inside: avoid; page-break-inside: avoid; }
        }
      </style>

      <div class="no-print" style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:1rem; margin-bottom:1.5rem;">
        <div>
          <h1 style="font-size:1.75rem; font-weight:800; color:var(--color-navy-dark); margin:0 0 0.25rem 0;">Hall Ticket</h1>
          <p style="color:var(--color-text-muted); font-size:0.9rem; margin:0;">Download and print your verified examination hall ticket.</p>
        </div>
        <div style="display:flex; gap:0.75rem; flex-wrap:wrap; align-items:center;">
          ${semesterSelectorHtml}
          <button class="btn btn-secondary" onclick="window.print()" style="display:flex; align-items:center; gap:0.5rem;">
            <i data-lucide="download" style="width:16px; height:16px;"></i> Save as PDF
          </button>
          <button class="btn btn-primary" onclick="window.print()" style="display:flex; align-items:center; gap:0.5rem;">
            <i data-lucide="printer" style="width:16px; height:16px;"></i> Print Hall Ticket
          </button>
        </div>
      </div>

      <div class="ht-wrap">
        <div class="ht-inner">
          <div class="ht-header">
            <img class="ht-logo" src="assets/logo/poornima_logo_transparent.png" alt="Poornima Logo" onerror="this.style.display='none'">
            <div class="ht-title-block">
              <p class="ht-college-name">Poornima Group of College</p>
              <p class="ht-doc-title">Examination Hall Ticket</p>
              <p class="ht-exam-title">${examName} &nbsp;|&nbsp; Academic Year: ${academicYear}</p>
            </div>
            <div style="text-align:right; font-size:10px; flex-shrink:0;">
              <div style="font-weight:bold; color:#555;">Hall Ticket No.</div>
              <div style="font-family:monospace; font-weight:900; font-size:11px; color:#1a237e;">${hallTicketNo}</div>
            </div>
          </div>

          <div class="ht-student-section">
            <div style="flex:1;">
              <div style="font-size:10px; font-weight:900; text-transform:uppercase; letter-spacing:1px; color:#1a237e; margin-bottom:6px;">Student Information</div>
              <table class="ht-info-table">
                <tr>
                  <td>Candidate Name:</td>
                  <td><strong>${candidateName}</strong></td>
                  <td style="padding-left:16px;">Programme:</td>
                  <td>${programme}</td>
                </tr>
                <tr>
                  <td>Roll Number:</td>
                  <td>${rollNumber}</td>
                  <td style="padding-left:16px;">Section:</td>
                  <td>${section}</td>
                </tr>
                <tr>
                  <td>Enrollment / Reg.:</td>
                  <td><strong>${enrollmentNo}</strong></td>
                  <td style="padding-left:16px;">Semester:</td>
                  <td>${semester}</td>
                </tr>
                <tr>
                  <td>Branch / Dept.:</td>
                  <td colspan="3">${branchDept}</td>
                </tr>
              </table>
            </div>
            <div class="ht-photo-col">
              <div class="ht-photo-box">${photoHtml}</div>
              <div class="ht-sig-box">Student Signature</div>
            </div>
          </div>

          <div class="ht-section-label">Examination Schedule</div>
          <div class="ht-schedule-row">
            <div class="ht-schedule-panel">
              <div class="ht-panel-header ht-panel-theory">Theory Subjects</div>
              <table class="ht-schedule-table">
                <thead>
                  <tr>
                    <th class="ht-theory-th" style="width:28px;">#</th>
                    <th class="ht-theory-th" style="width:72px;">Code</th>
                    <th class="ht-theory-th">Subject Name</th>
                    <th class="ht-theory-th" style="width:68px;">Date</th>
                    <th class="ht-theory-th" style="width:60px;">Time</th>
                  </tr>
                </thead>
                <tbody>${theoryRows}</tbody>
              </table>
            </div>
            <div class="ht-schedule-panel">
              <div class="ht-panel-header ht-panel-practical">Practical Subjects</div>
              <table class="ht-schedule-table">
                <thead>
                  <tr>
                    <th class="ht-practical-th" style="width:28px;">#</th>
                    <th class="ht-practical-th" style="width:72px;">Code</th>
                    <th class="ht-practical-th">Subject Name</th>
                    <th class="ht-practical-th" style="width:68px;">Date</th>
                    <th class="ht-practical-th" style="width:60px;">Time</th>
                  </tr>
                </thead>
                <tbody>${practicalRows}</tbody>
              </table>
            </div>
          </div>

          <div class="ht-instructions">
            <h4>Important Instructions to Candidates</h4>
            <ol>
              <li>Candidates must carry this Hall Ticket and a valid College ID Card to every examination.</li>
              <li>Report to the examination hall at least <strong>30 minutes</strong> before commencement.</li>
              <li>No candidate will be admitted to the hall after 30 minutes from the scheduled start time.</li>
              <li>Mobile phones, smartwatches, and electronic devices are strictly prohibited inside the hall.</li>
              <li>Malpractice of any form will result in immediate cancellation and disciplinary action per university rules.</li>
            </ol>
          </div>

          <div class="ht-footer">
            <div class="ht-sig-line"><div>&nbsp;</div>Candidate Signature</div>
            <div class="ht-sig-line"><div>&nbsp;</div>Controller of Examination</div>
            <div class="ht-sig-line"><div>&nbsp;</div>Principal</div>
          </div>
        </div>
      </div>
    `;
  }
};

window.HallTicketView = HallTicketView;
