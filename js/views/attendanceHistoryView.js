/* ==========================================================================
   POORNIMA ATTENDANCE MANAGEMENT SYSTEM (PAMS) - ATTENDANCE HISTORY VIEW
   With Faculty Subject Privacy Enforcement
   ========================================================================== */

const AttendanceHistoryView = {
  state: {
    attendance: [],
    classes: [],
    subjects: [],
    sessions: [],
    subjectSummaries: [],
    studentProfile: null,
    selectedSemester: null,
    expandedSubjectId: null,
    searchQuery: '',
    error: null,
    _loadedForKey: null,
    _isFetching: false,
    loading: true
  },

  _escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  render() {
    const user = authService.getCurrentUser();
    if (!user) return `<div>Please log in.</div>`;

    if (user.role === 'STUDENT') {
      return this.renderStudentSubjectWiseView(user);
    }

    if (this.state.loading) {
      return `
        <div class="page-header">
          <h1 style="font-size:1.75rem; font-weight:800; color:var(--color-navy-dark); margin:0 0 0.25rem 0;">Attendance History & Logs</h1>
          <p style="color:var(--color-text-muted); font-size:0.9rem; margin:0;">
            Review submitted attendance sessions and filter records. ${AuthorizationService.isAcademicStaff(user) ? '<strong style="color:var(--color-primary);">(Faculty Scope: Assigned Subjects Only)</strong>' : ''}
          </p>
        </div>
        <div class="card" style="padding: 3rem; text-align: center;">
          <div style="display: inline-block; width: 36px; height: 36px; border: 3px solid #E2E8F0; border-top-color: #2563EB; border-radius: 50%; animation: spin 1s infinite linear;"></div>
          <p style="margin-top: 1rem; color: var(--color-text-muted);">Loading history...</p>
        </div>
      `;
    }

    const { classes, subjects, sessions } = this.state;

    return `
      <div class="page-header">
        <h1 style="font-size:1.75rem; font-weight:800; color:var(--color-navy-dark); margin:0 0 0.25rem 0;">Attendance History & Logs</h1>
        <p style="color:var(--color-text-muted); font-size:0.9rem; margin:0;">
          Review submitted attendance sessions and filter records. ${AuthorizationService.isAcademicStaff(user) ? '<strong style="color:var(--color-primary);">(Faculty Scope: Assigned Subjects Only)</strong>' : ''}
        </p>
      </div>

      <div class="toolbar" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom:1.5rem;">
        <div class="filter-group" style="display:flex; gap:0.75rem; flex-wrap:wrap;">
          <input type="text" class="search-input" style="width:240px; background:white; font-size:0.85rem;" placeholder="Filter by date or class..." onkeyup="AttendanceHistoryView.filterTable(this.value)">
          <select class="form-select" style="font-size:0.85rem; font-weight:600;">
            <option value="">All Assigned Classes</option>
            ${classes.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
          </select>
          <select class="form-select" style="font-size:0.85rem; font-weight:600;">
            <option value="">All Assigned Subjects</option>
            ${subjects.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
          </select>
        </div>

        <div>
          ${user.role !== 'STUDENT' ? `
          <button class="btn-primary" onclick="App.navigateTo('mark-attendance')" >
            <i data-lucide="plus" style="width:16px; height:16px; display:inline;"></i> Mark New Attendance
          </button>
          ` : ''}
        </div>
      </div>

      <div class="table-container">
        <table class="data-table" id="history-table" style="width:100%; border-collapse:collapse;">
          <thead>
            <tr>
              <th>Date</th>
              <th>Class</th>
              <th>Subject</th>
              <th style="text-align:center;">Present</th>
              <th style="text-align:center;">Absent</th>
              <th style="text-align:center;">Total Students</th>
              <th style="text-align:center;">Attendance %</th>
              <th style="text-align:center;">Status</th>
              <th style="text-align:center;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${sessions.length === 0 ? `
              <tr>
                <td colspan="9" style="text-align:center;">
                  <i data-lucide="calendar-x" style="font-size:2rem; color:var(--color-text-light);"></i>
                  <p style="margin-top:0.5rem; color:var(--color-text-muted);">No attendance sessions recorded for your assigned subjects.</p>
                </td>
              </tr>
            ` : sessions.map(s => {
              const cls = classes.find(c => c.id === s.classId);
              const sub = subjects.find(sub => sub.id === s.subjectId);
              const pct = Math.round((s.present / s.total) * 100);
              const formattedDate = new Date(s.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
              return `
                <tr>
                  <td><strong>${formattedDate}</strong></td>
                  <td><span class="status-badge active">${cls ? cls.name : s.classId}</span></td>
                  <td>${sub ? sub.name : s.subjectId}</td>
                  <td style="text-align:center;">${s.present}</td>
                  <td style="text-align:center;">${s.absent}</td>
                  <td style="text-align:center;">${s.total}</td>
                  <td style="text-align:center;"><strong>${pct}%</strong></td>
                  <td style="text-align:center;">
                    <span class="status-badge ${pct >= 75 ? 'present' : pct >= 65 ? 'warning' : 'absent'}">
                      ${pct >= 75 ? 'Good' : pct >= 65 ? 'Warning' : 'Low'}
                    </span>
                  </td>
                  <td style="text-align:center;">
                    <div style="display:flex; gap:0.5rem; justify-content:center;">
                      <button class="btn-secondary btn-sm" onclick="App.navigateTo('mark-attendance', { classId: '${s.classId}', subjectId: '${s.subjectId}', date: '${s.date}', mode: 'VIEW' })">
                        <i data-lucide="eye" style="width:14px; height:14px; display:inline;"></i> View
                      </button>
                      ${user.role !== 'STUDENT' ? `
                      <button class="btn-primary btn-sm" onclick="App.navigateTo('mark-attendance', { classId: '${s.classId}', subjectId: '${s.subjectId}', date: '${s.date}', mode: 'EDIT' })">
                        <i data-lucide="edit-2" style="width:14px; height:14px; display:inline;"></i> Edit
                      </button>
                      ` : ''}
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  },

  renderStudentSubjectWiseView(user) {
    const fromLms = Boolean(typeof App !== 'undefined' && App.isAttendanceOpenedFromLms && App.isAttendanceOpenedFromLms());
    const lmsBackBtnHtml = fromLms ? `
      <button
        type="button"
        class="btn-secondary btn-sm"
        aria-label="Back to LMS Dashboard"
        onclick="App.returnFromAttendanceToLms()"
        style="display:inline-flex; align-items:center; gap:6px; margin-bottom:0.5rem; font-weight:700;"
      >
        <i data-lucide="arrow-left" style="width:15px; height:15px;" aria-hidden="true"></i>
        <span>Back to LMS Dashboard</span>
      </button>
    ` : '';

    if (this.state.loading) {
      return `
        <div class="page-header">
          <div>
            ${lmsBackBtnHtml}
            <h1 style="font-size:1.55rem; font-weight:800; color:var(--color-navy-dark); margin:0 0 0.2rem 0;">Subject-Wise Attendance</h1>
            <p style="color:var(--color-text-muted); font-size:0.88rem; margin:0;">Organised attendance summary and lecture logs per subject.</p>
          </div>
        </div>
        <div class="card" style="padding: 2.5rem; text-align: center;">
          <div style="display: inline-block; width: 34px; height: 34px; border: 3px solid #E2E8F0; border-top-color: #2563EB; border-radius: 50%; animation: spin 1s infinite linear;"></div>
          <p style="margin-top: 0.75rem; color: var(--color-text-muted);">Loading subject-wise attendance...</p>
        </div>
      `;
    }

    if (this.state.error) {
      return `
        <div class="page-header">
          <div>
            ${lmsBackBtnHtml}
            <h1 style="font-size:1.55rem; font-weight:800; color:var(--color-navy-dark); margin:0 0 0.2rem 0;">Subject-Wise Attendance</h1>
          </div>
        </div>
        <div class="card" style="padding: 2.5rem; text-align: center;">
          <p style="color:#DC2626; font-weight:700; margin-bottom:1rem;">${this._escapeHtml(this.state.error)}</p>
          <button type="button" class="btn-primary" onclick="AttendanceHistoryView.retryStudentLoad()">Retry</button>
        </div>
      `;
    }

    const q = (this.state.searchQuery || '').trim().toLowerCase();
    const curSem = this.state.studentProfile ? Number(this.state.studentProfile.currentSemester || this.state.studentProfile.semester || 0) : 0;
    const selSem = this.state.selectedSemester || (curSem ? String(curSem) : 'ALL');
    const allAttendance = this.state.attendance || [];
    const subjectsList = this.state.allSubjects || this.state.subjects || [];

    const hasUntagged = allAttendance.some(rec => {
      if (rec.semester !== undefined && rec.semester !== null && rec.semester !== '') return false;
      const sub = subjectsList.find(s => s.id === rec.subjectId);
      return !(sub && sub.semester !== undefined && sub.semester !== null);
    });

    const knownSemesters = new Set();
    if (curSem > 0) {
      for (let i = 1; i <= curSem; i++) knownSemesters.add(i);
    }
    allAttendance.forEach(rec => {
      if (rec.semester !== undefined && rec.semester !== null && rec.semester !== '') {
        knownSemesters.add(Number(rec.semester));
      }
    });
    const sortedSemesters = Array.from(knownSemesters).toSorted((a, b) => a - b);

    // Filter records strictly by selected semester (never guess untagged records!)
    const scopedRecords = allAttendance.filter(rec => {
      if (selSem === 'ALL') return true;
      const sub = subjectsList.find(s => s.id === rec.subjectId);
      const effectiveSem = (rec.semester !== undefined && rec.semester !== null && rec.semester !== '')
        ? Number(rec.semester)
        : (sub && sub.semester !== undefined && sub.semester !== null ? Number(sub.semester) : null);
      if (selSem === 'LEGACY') return effectiveSem === null;
      return effectiveSem === Number(selSem);
    });

    const dept = this.state.studentProfile && this.state.studentProfile.department;
    const bySubject = new Map();
    subjectsList.forEach(s => {
      const subSem = s.semester !== undefined && s.semester !== null ? Number(s.semester) : null;
      const matchesDept = !dept || s.department === dept;
      const matchesSem = selSem === 'ALL' ? true : (selSem === 'LEGACY' ? false : subSem === Number(selSem));
      if (matchesDept && matchesSem) {
        bySubject.set(s.id, { subjectId: s.id, name: s.name || s.id, code: s.code || 'SUB', records: [] });
      }
    });
    scopedRecords.forEach(rec => {
      const sid = rec.subjectId || 'UNKNOWN';
      if (!bySubject.has(sid)) {
        const subMeta = subjectsList.find(s => s.id === sid);
        bySubject.set(sid, {
          subjectId: sid,
          name: (subMeta && subMeta.name) || rec.subjectName || sid,
          code: (subMeta && subMeta.code) || rec.subjectCode || 'SUB',
          records: []
        });
      }
      bySubject.get(sid).records.push(rec);
    });

    const summaries = Array.from(bySubject.values()).map(entry => {
      const sortedRecords = entry.records.toSorted((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      const total = sortedRecords.length;
      const present = sortedRecords.filter(r => r.status === 'PRESENT').length;
      const absent = total - present;
      const percentage = total > 0 ? Math.round((present / total) * 100) : 0;
      return { subjectId: entry.subjectId, name: entry.name, code: entry.code, total, present, absent, percentage, records: sortedRecords };
    }).toSorted((a, b) => a.name.localeCompare(b.name));

    const filtered = q
      ? summaries.filter(s => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q))
      : summaries;

    const totalConducted = summaries.reduce((sum, s) => sum + s.total, 0);
    const totalAttended = summaries.reduce((sum, s) => sum + s.present, 0);
    const totalMissed = totalConducted - totalAttended;
    const overallPct = totalConducted > 0 ? Math.round((totalAttended / totalConducted) * 100) : 0;
    const isHistorical = curSem > 0 && selSem !== 'ALL' && selSem !== 'LEGACY' && Number(selSem) < curSem;

    return `
      <div class="page-header">
        <div>
          ${lmsBackBtnHtml}
          <h1 style="font-size:1.55rem; font-weight:800; color:var(--color-navy-dark); margin:0 0 0.2rem 0;">Subject-Wise Attendance</h1>
          <p style="color:var(--color-text-muted); font-size:0.88rem; margin:0;">
            Organised breakdown across ${summaries.length} subjects.
            ${isHistorical ? '<span class="status-badge active" style="margin-left:6px;">Historical Semester (Read-Only)</span>' : ''}
          </p>
        </div>
        <div style="display:flex; gap:0.65rem; flex-wrap:wrap; align-items:center;">
          <select class="form-control" aria-label="Select semester" onchange="AttendanceHistoryView.selectStudentSemester(this.value)" style="min-width:155px; font-weight:600;">
            ${sortedSemesters.map(sem => `<option value="${sem}" ${String(selSem) === String(sem) ? 'selected' : ''}>Semester ${sem}${sem === curSem ? ' (Current)' : ''}</option>`).join('')}
            <option value="ALL" ${selSem === 'ALL' ? 'selected' : ''}>All Semesters</option>
            ${hasUntagged ? `<option value="LEGACY" ${selSem === 'LEGACY' ? 'selected' : ''}>Legacy / Unspecified</option>` : ''}
          </select>
          <div class="search-box" style="max-width:260px; flex:1 1 200px;">
            <i data-lucide="search"></i>
            <input type="search" class="search-input" placeholder="Filter by subject name or code..." value="${this._escapeHtml(this.state.searchQuery || '')}" oninput="AttendanceHistoryView.filterStudentSubjects(this.value)">
          </div>
        </div>
      </div>

      <section class="stu-stats-grid" aria-label="Overall Attendance Totals">
        <article class="stu-stat-card stu-stat-card--sky">
          <div class="stu-stat-top">
            <span class="stu-stat-label">Overall Rate</span>
            <span class="stu-stat-icon" aria-hidden="true"><i data-lucide="percent"></i></span>
          </div>
          <div class="stu-stat-value">${overallPct}%</div>
          <div class="stu-stat-note">${overallPct >= 75 ? 'Meets 75% requirement' : 'Below 75% threshold'}</div>
        </article>
        <article class="stu-stat-card stu-stat-card--lavender">
          <div class="stu-stat-top">
            <span class="stu-stat-label">Classes Conducted</span>
            <span class="stu-stat-icon" aria-hidden="true"><i data-lucide="calendar"></i></span>
          </div>
          <div class="stu-stat-value">${totalConducted}</div>
          <div class="stu-stat-note">Across ${summaries.length} subjects</div>
        </article>
        <article class="stu-stat-card stu-stat-card--mint">
          <div class="stu-stat-top">
            <span class="stu-stat-label">Classes Attended</span>
            <span class="stu-stat-icon" aria-hidden="true"><i data-lucide="check-circle-2"></i></span>
          </div>
          <div class="stu-stat-value">${totalAttended}</div>
          <div class="stu-stat-note">Present sessions</div>
        </article>
        <article class="stu-stat-card stu-stat-card--gold">
          <div class="stu-stat-top">
            <span class="stu-stat-label">Classes Missed</span>
            <span class="stu-stat-icon" aria-hidden="true"><i data-lucide="x-circle"></i></span>
          </div>
          <div class="stu-stat-value">${totalMissed}</div>
          <div class="stu-stat-note">Absent sessions</div>
        </article>
      </section>

      ${filtered.length === 0 ? `
        <div class="stu-state-box">
          <div style="font-weight:700; color:#071D49; margin-bottom:4px;">No subject attendance records found.</div>
          <div style="font-size:0.84rem;">Subject-wise statistics will appear once faculty record sessions for your semester subjects.</div>
        </div>
      ` : `
        <div class="stu-subj-att-grid">
          ${filtered.map(sub => {
            const isExpanded = this.state.expandedSubjectId === sub.subjectId;
            const panelId = `subj-history-${sub.subjectId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
            const statusClass = sub.total === 0 ? 'not-marked' : (sub.percentage >= 75 ? 'present' : (sub.percentage >= 65 ? 'warning' : 'absent'));
            const statusText = sub.total === 0 ? 'No Sessions' : (sub.percentage >= 75 ? 'Good' : 'Low (<75%)');
            return `
              <article class="stu-subj-att-card">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                  <div style="min-width:0;">
                    <span class="stu-file-badge" style="background:#EFF6FF; color:#1D4ED8; border-color:#BFDBFE;">${this._escapeHtml(sub.code || 'SUB')}</span>
                    <h2 style="margin:6px 0 2px; font-size:0.98rem; font-weight:800; color:#071D49;">${this._escapeHtml(sub.name)}</h2>
                  </div>
                  <div style="text-align:right; flex-shrink:0;">
                    <div style="font-size:1.35rem; font-weight:800; color:${sub.total === 0 ? '#64748B' : (sub.percentage >= 75 ? '#047857' : '#DC2626')};">${sub.percentage}%</div>
                    <span class="status-badge ${statusClass}" style="font-size:0.68rem;">${statusText}</span>
                  </div>
                </div>

                <div style="width:100%; height:7px; background:#E2E8F0; border-radius:999px; overflow:hidden;">
                  <div style="height:100%; width:${sub.percentage}%; background:${sub.percentage >= 75 ? '#10B981' : '#F59E0B'}; border-radius:999px;"></div>
                </div>

                <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8px; text-align:center; padding:8px; border-radius:10px; background:#F8FAFC; border:1px solid #E2E8F0; font-size:0.8rem;">
                  <div><strong style="display:block; color:#071D49; font-size:0.95rem;">${sub.total}</strong><span style="color:#64748B;">Conducted</span></div>
                  <div><strong style="display:block; color:#047857; font-size:0.95rem;">${sub.present}</strong><span style="color:#64748B;">Attended</span></div>
                  <div><strong style="display:block; color:#DC2626; font-size:0.95rem;">${sub.absent}</strong><span style="color:#64748B;">Missed</span></div>
                </div>

                <button
                  type="button"
                  class="btn btn-secondary btn-sm"
                  aria-expanded="${isExpanded ? 'true' : 'false'}"
                  aria-controls="${panelId}"
                  style="width:100%; justify-content:center;"
                  onclick="AttendanceHistoryView.toggleSubjectHistory('${this._escapeHtml(sub.subjectId)}')"
                >
                  <i data-lucide="${isExpanded ? 'chevron-up' : 'history'}" style="width:15px; height:15px;" aria-hidden="true"></i>
                  <span>${isExpanded ? 'Hide Attendance History' : `View History (${sub.records.length})`}</span>
                </button>

                <div id="${panelId}" class="stu-subj-history-panel" ${isExpanded ? '' : 'hidden'}>
                  ${sub.records.length === 0 ? `
                    <div style="text-align:center; font-size:0.82rem; color:#64748B; padding:8px 0;">No sessions recorded yet for this subject.</div>
                  ` : `
                    <div class="table-container" role="region" aria-label="${this._escapeHtml(sub.name)} attendance log" tabindex="0">
                      <table class="data-table">
                        <thead>
                          <tr>
                            <th scope="col">Date</th>
                            <th scope="col">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${sub.records.map(r => `
                            <tr>
                              <td style="white-space:nowrap;">${this._escapeHtml(r.date || '—')}</td>
                              <td><span class="status-badge ${r.status === 'PRESENT' ? 'present' : 'absent'}">${this._escapeHtml(r.status || '—')}</span></td>
                            </tr>
                          `).join('')}
                        </tbody>
                      </table>
                    </div>
                  `}
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `}
    `;
  },

  toggleSubjectHistory(subjectId) {
    this.state.expandedSubjectId = (this.state.expandedSubjectId === subjectId) ? null : subjectId;
    App.renderCurrentView();
  },

  filterStudentSubjects(query) {
    this.state.searchQuery = query || '';
    App.renderCurrentView();
  },

  selectStudentSemester(semValue) {
    this.state.selectedSemester = semValue || 'ALL';
    this.state.expandedSubjectId = null;
    App.renderCurrentView();
  },

  retryStudentLoad() {
    this.state.loading = true;
    this.state.error = null;
    this.state._loadedForKey = null;
    this.fetchData();
  },

  afterRender() {
    const user = authService.getCurrentUser();
    if (!user) return;
    const key = `${user.role}:${(user.uid || user.id || user.email || '').toLowerCase()}`;
    if (this.state._loadedForKey !== key || this.state.loading) {
      this.fetchData();
    } else if (window.lucide) {
      window.lucide.createIcons();
    }
  },

  async fetchData() {
    if (this.state._isFetching) return;
    this.state._isFetching = true;
    try {
      const user = authService.getCurrentUser();
      if (!user) {
        this.state.loading = false;
        this.state._isFetching = false;
        return;
      }

      const key = `${user.role}:${(user.uid || user.id || user.email || '').toLowerCase()}`;
      this.state.error = null;

      if (user.role === 'STUDENT') {
        let studentProfile = null;
        if (typeof studentService !== 'undefined' && studentService.resolveStudentProfile) {
          studentProfile = await studentService.resolveStudentProfile(user);
        }

        const attendance = await attendanceService.getAttendance(user);
        let subjects = [];
        if (typeof subjectService !== 'undefined' && subjectService.getSubjectsFromFirestore) {
          try {
            subjects = await subjectService.getSubjectsFromFirestore();
          } catch (e) {
            subjects = subjectService.getSubjects ? subjectService.getSubjects() : [];
          }
        } else if (typeof subjectService !== 'undefined' && subjectService.getSubjects) {
          subjects = subjectService.getSubjects();
        } else {
          subjects = DataStore.get('SUBJECTS') || (typeof MOCK_DATA !== 'undefined' ? MOCK_DATA.subjects : []);
        }

        const dept = studentProfile && studentProfile.department;
        const sem = studentProfile && studentProfile.semester;
        const recordSubjectIds = new Set((attendance || []).map(r => r.subjectId).filter(Boolean));
        const studentSubjects = (subjects || []).filter(s => {
          if (recordSubjectIds.has(s.id)) return true;
          if (dept && sem) return s.department === dept && Number(s.semester) === Number(sem);
          return false;
        });

        const bySubject = new Map();
        studentSubjects.forEach(s => {
          bySubject.set(s.id, {
            subjectId: s.id,
            name: s.name || s.id,
            code: s.code || 'SUB',
            records: []
          });
        });

        (attendance || []).forEach(rec => {
          const sid = rec.subjectId || 'UNKNOWN';
          if (!bySubject.has(sid)) {
            bySubject.set(sid, {
              subjectId: sid,
              name: rec.subjectName || sid,
              code: rec.subjectCode || 'SUB',
              records: []
            });
          }
          bySubject.get(sid).records.push(rec);
        });

        const subjectSummaries = Array.from(bySubject.values()).map(entry => {
          const sortedRecords = entry.records.toSorted((a, b) =>
            String(b.date || '').localeCompare(String(a.date || ''))
          );
          const total = sortedRecords.length;
          const present = sortedRecords.filter(r => r.status === 'PRESENT').length;
          const absent = total - present;
          const percentage = total > 0 ? Math.round((present / total) * 100) : 0;
          return {
            subjectId: entry.subjectId,
            name: entry.name,
            code: entry.code,
            total,
            present,
            absent,
            percentage,
            records: sortedRecords
          };
        }).toSorted((a, b) => a.name.localeCompare(b.name));

        this.state.studentProfile = studentProfile || null;
        this.state.allSubjects = subjects || [];
        if (this.state.selectedSemester === null) {
          const curSem = studentProfile && (studentProfile.currentSemester || studentProfile.semester);
          this.state.selectedSemester = curSem ? String(curSem) : 'ALL';
        }
        this.state.attendance = attendance || [];
        this.state.subjects = studentSubjects;
        this.state.subjectSummaries = subjectSummaries;
        this.state.loading = false;
        this.state._loadedForKey = key;
        this.state._isFetching = false;
        App.renderCurrentView();
        return;
      }

      const attendance = await attendanceService.getAttendance(user);
      let classes = DataStore.get('CLASSES') || (typeof MOCK_DATA !== 'undefined' ? MOCK_DATA.classes : []);
      let subjects = DataStore.get('SUBJECTS') || (typeof MOCK_DATA !== 'undefined' ? MOCK_DATA.subjects : []);

      if (AuthorizationService.isAcademicStaff(user)) {
        const authorizedClassIds = await AuthorizationService.getAuthorizedClassIds(user);
        const authorizedSubjectIds = await AuthorizationService.getAuthorizedSubjectIds(user);

        classes = classes.filter(c => authorizedClassIds.includes(c.id));
        subjects = subjects.filter(s => authorizedSubjectIds.includes(s.id));
      }

      // Group raw attendance records by session (Class + Subject + Date)
      const sessionsMap = {};
      attendance.forEach(rec => {
        const sessionKey = `${rec.classId}_${rec.subjectId}_${rec.date}`;
        if (!sessionsMap[sessionKey]) {
          sessionsMap[sessionKey] = {
            classId: rec.classId,
            subjectId: rec.subjectId,
            date: rec.date,
            present: 0,
            absent: 0,
            total: 0
          };
        }
        sessionsMap[sessionKey].total++;
        if (rec.status === 'PRESENT') sessionsMap[sessionKey].present++;
        else sessionsMap[sessionKey].absent++;
      });

      this.state.attendance = attendance;
      this.state.classes = classes;
      this.state.subjects = subjects;
      this.state.sessions = Object.values(sessionsMap);
      this.state.loading = false;
      this.state._loadedForKey = key;
      this.state._isFetching = false;

      App.renderCurrentView();
    } catch (err) {
      this.state.error = err.message || "Unable to load attendance history.";
      this.state.loading = false;
      this.state._isFetching = false;
      UIService.showToast(this.state.error, "danger");
      App.renderCurrentView();
    }
  },

  filterTable(query) {
    const rows = document.querySelectorAll('#history-table tbody tr');
    const q = query.toLowerCase();
    rows.forEach(r => {
      r.style.display = r.innerText.toLowerCase().includes(q) ? '' : 'none';
    });
  }
};

window.AttendanceHistoryView = AttendanceHistoryView;

