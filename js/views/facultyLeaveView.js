/* ==========================================================================
   CAMPUSONE — FACULTY LEAVE MANAGEMENT VIEW (#/leave-management)
   Includes: Apply for Leave, My Leave Applications, Leave Balance,
   Application Tracking timeline, Leave History, Leave Policy.
   Zero guessed quotas / zero fake submissions.
   ========================================================================== */

const FacultyLeaveView = {
  state: {
    tab: 'apply', // 'apply' | 'applications' | 'balance' | 'tracking' | 'history' | 'policy'
    loading: false,
    error: null,
    config: null,
    policies: [],
    holidays: [],
    balance: null,
    applications: [],
    approverInfo: null,
    previewDuration: null,
    form: {
      leaveType: 'CL',
      fromDate: '',
      toDate: '',
      dayMode: 'FULL_DAY',
      reason: '',
      fileName: '',
      contentType: '',
      sizeBytes: 0
    }
  },

  _esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },

  _user() {
    return typeof authService !== 'undefined' ? authService.getCurrentUser() : null;
  },

  async afterRender() {
    await this.loadData();
  },

  async loadData() {
    const user = this._user();
    if (!user || !window.LeaveService) return;
    if (this.state.loading) return;
    this.state.loading = true;
    this.state.error = null;
    this._rerender();
    try {
      const uid = user.uid || user.id || '';
      const dept = user.department || '';
      const [config, policies, holidays, balance, applications, approverInfo] = await Promise.all([
        window.LeaveService.getWorkflowConfig(),
        window.LeaveService.getLeavePolicies(),
        window.LeaveService.getOfficialHolidays(),
        window.LeaveService.getLeaveBalance(uid),
        window.LeaveService.getMyApplications(user),
        dept ? window.LeaveService.resolveApproversForApplicant(uid, dept) : Promise.resolve(null)
      ]);
      this.state.config = config;
      this.state.policies = policies;
      this.state.holidays = holidays;
      this.state.balance = balance;
      this.state.applications = applications;
      this.state.approverInfo = approverInfo;
    } catch (err) {
      this.state.error = err.message || 'Failed to load leave module data.';
    } finally {
      this.state.loading = false;
      this._rerender();
    }
  },

  _rerender() {
    if (window.App && window.App.currentView === 'leave-management' && typeof window.App.renderCurrentView === 'function') {
      window.App.renderCurrentView();
    }
  },

  switchTab(tab) {
    this.state.tab = tab;
    this.state.error = null;
    this._rerender();
  },

  updateForm(field, value) {
    this.state.form[field] = value;
    if (field === 'fromDate' && (!this.state.form.toDate || this.state.form.dayMode !== 'FULL_DAY')) {
      this.state.form.toDate = value;
    }
    if ((field === 'dayMode') && value !== 'FULL_DAY' && this.state.form.fromDate) {
      this.state.form.toDate = this.state.form.fromDate;
    }
    this._recomputePreview();
  },

  _recomputePreview() {
    const f = this.state.form;
    if (!f.fromDate || !f.toDate || !this.state.config || !window.LeaveService) {
      this.state.previewDuration = null;
      return;
    }
    try {
      this.state.previewDuration = window.LeaveService.calculateLeaveDuration({
        fromDate: f.fromDate,
        toDate: f.toDate,
        dayMode: f.dayMode,
        weeklyHolidayDays: this.state.config.weeklyHolidayDays || [],
        officialHolidays: this.state.holidays || []
      });
    } catch (_) {
      this.state.previewDuration = null;
    }
    this._rerender();
  },

  async handleSubmit(e) {
    e.preventDefault();
    this.state.error = null;
    try {
      const f = this.state.form;
      const docMeta = f.fileName
        ? { fileName: f.fileName, contentType: f.contentType, sizeBytes: f.sizeBytes }
        : null;
      await window.LeaveService.submitLeaveApplication({
        leaveType: f.leaveType,
        fromDate: f.fromDate,
        toDate: f.toDate,
        dayMode: f.dayMode,
        reason: f.reason,
        supportingDocument: docMeta
      });
      if (window.UIService) UIService.showToast('Leave application submitted for HOD approval.', 'success');
      this.state.form = { leaveType: 'CL', fromDate: '', toDate: '', dayMode: 'FULL_DAY', reason: '', fileName: '', contentType: '', sizeBytes: 0 };
      this.state.previewDuration = null;
      this.state.tab = 'applications';
      await this.loadData();
    } catch (err) {
      this.state.error = err.message || 'Could not submit leave application.';
      this._rerender();
    }
  },

  async cancelApp(appId) {
    try {
      await window.LeaveService.cancelApplication(appId);
      if (window.UIService) UIService.showToast('Leave application cancelled.', 'info');
      await this.loadData();
    } catch (err) {
      this.state.error = err.message || 'Could not cancel application.';
      this._rerender();
    }
  },

  render() {
    const user = this._user();
    if (!user) return `<div class="card" style="padding:24px;">Please sign in.</div>`;

    const tabs = [
      { id: 'apply', label: 'Apply for Leave' },
      { id: 'applications', label: 'My Applications' },
      { id: 'balance', label: 'Leave Balance' },
      { id: 'tracking', label: 'Application Tracking' },
      { id: 'history', label: 'Leave History' },
      { id: 'policy', label: 'Leave Policy' }
    ];

    const nav = tabs.map(t =>
      `<button type="button" class="btn ${this.state.tab === t.id ? 'btn-primary' : 'btn-secondary'}" style="font-size:13px;" onclick="FacultyLeaveView.switchTab('${t.id}')">${this._esc(t.label)}</button>`
    ).join('');

    const err = this.state.error
      ? `<div class="card" style="padding:12px 16px; margin-bottom:14px; border-left:4px solid #DC2626; background:#FEF2F2; color:#991B1B;">${this._esc(this.state.error)}</div>`
      : '';

    const configNotice = !this.state.config
      ? `<div class="card" style="padding:12px 16px; margin-bottom:14px; border-left:4px solid #D97706; background:#FFFBEB; color:#92400E;">Configuration required: Institutional working days and leave policies must be configured by Admin before applications can be submitted.</div>`
      : '';

    let body = '';
    if (this.state.tab === 'apply') body = this._renderApply(user);
    else if (this.state.tab === 'applications') body = this._renderList(this.state.applications, true);
    else if (this.state.tab === 'balance') body = this._renderBalance();
    else if (this.state.tab === 'tracking') body = this._renderTracking();
    else if (this.state.tab === 'history') body = this._renderList(this.state.applications.filter(a => ['APPROVED', 'REJECTED', 'CANCELLED'].includes(a.status)), false);
    else if (this.state.tab === 'policy') body = this._renderPolicies();

    return `
      <div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:16px;">
          <div>
            <h2 style="margin:0; font-size:20px;">Faculty Leave Management</h2>
            <p style="margin:4px 0 0; font-size:13px; color:var(--text-muted);">Sequential Workflow: Faculty &rarr; Department HOD &rarr; Principal or Dean &rarr; Final Processing</p>
          </div>
          <button type="button" class="btn btn-secondary" onclick="FacultyLeaveView.loadData()">Refresh</button>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:16px;">${nav}</div>
        ${err}${configNotice}${this.state.loading ? '<div class="card" style="padding:24px; text-align:center;">Loading...</div>' : body}
      </div>`;
  },

  _renderApply(user) {
    const f = this.state.form;
    const activePolicies = this.state.policies.filter(p => p.status === 'ACTIVE');
    const opts = (activePolicies.length > 0 ? activePolicies : window.LeaveService.LEAVE_CATEGORIES)
      .map(p => `<option value="${this._esc(p.code)}" ${f.leaveType === p.code ? 'selected' : ''}>${this._esc(p.code)} — ${this._esc(p.name)}</option>`)
      .join('');
    const hodLabel = this.state.approverInfo && this.state.approverInfo.firstApprover
      ? `${this.state.approverInfo.firstApprover.facultyName} (${this.state.approverInfo.firstApprover.type})`
      : 'Not configured (Admin setup required)';
    const d = this.state.previewDuration;
    const durHtml = d
      ? `<div style="margin-top:10px; padding:10px 14px; background:#F8FAFC; border:1px solid #E2E8F0; border-radius:6px; font-size:13px;">
           Calendar days: <strong>${d.calendarDays}</strong> &middot;
           Excluded weekly/official holidays (deduplicated): <strong>${d.excludedTotalUnique}</strong> &middot;
           Chargeable leave days: <strong>${d.chargeableDays}</strong>
         </div>`
      : '';

    return `
      <form class="card" style="padding:20px;" onsubmit="FacultyLeaveView.handleSubmit(event)">
        <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:12px;">
          <div><label style="font-size:12px; font-weight:600;">Faculty Name</label><input class="form-control" disabled value="${this._esc(user.name || user.email)}"></div>
          <div><label style="font-size:12px; font-weight:600;">Employee ID</label><input class="form-control" disabled value="${this._esc(user.employeeId || user.id || '—')}"></div>
          <div><label style="font-size:12px; font-weight:600;">Department</label><input class="form-control" disabled value="${this._esc(user.department || 'Unassigned')}"></div>
          <div><label style="font-size:12px; font-weight:600;">Assigned HOD / Alternate</label><input class="form-control" disabled value="${this._esc(hodLabel)}"></div>
          <div><label style="font-size:12px; font-weight:600;">Leave Category *</label><select class="form-control" required onchange="FacultyLeaveView.updateForm('leaveType', this.value)">${opts}</select></div>
          <div><label style="font-size:12px; font-weight:600;">Day Mode *</label>
            <select class="form-control" onchange="FacultyLeaveView.updateForm('dayMode', this.value)">
              <option value="FULL_DAY" ${f.dayMode === 'FULL_DAY' ? 'selected' : ''}>Full Day</option>
              <option value="FIRST_HALF" ${f.dayMode === 'FIRST_HALF' ? 'selected' : ''}>First Half (0.5 day)</option>
              <option value="SECOND_HALF" ${f.dayMode === 'SECOND_HALF' ? 'selected' : ''}>Second Half (0.5 day)</option>
            </select>
          </div>
          <div><label style="font-size:12px; font-weight:600;">From Date (IST) *</label><input type="date" class="form-control" required value="${this._esc(f.fromDate)}" onchange="FacultyLeaveView.updateForm('fromDate', this.value)"></div>
          <div><label style="font-size:12px; font-weight:600;">To Date (IST) *</label><input type="date" class="form-control" required value="${this._esc(f.toDate)}" onchange="FacultyLeaveView.updateForm('toDate', this.value)"></div>
        </div>
        ${durHtml}
        <div style="margin-top:12px;">
          <label style="font-size:12px; font-weight:600;">Reason for Leave *</label>
          <textarea class="form-control" rows="3" required oninput="FacultyLeaveView.state.form.reason = this.value">${this._esc(f.reason)}</textarea>
        </div>
        <div style="display:flex; justify-content:flex-end; margin-top:16px;">
          <button type="submit" class="btn btn-primary" ${!this.state.config ? 'disabled' : ''}>Submit Leave Application</button>
        </div>
      </form>`;
  },

  _renderList(list, showCancel) {
    if (!list.length) return `<div class="card" style="padding:24px; text-align:center; color:var(--text-muted);">No leave applications found.</div>`;
    const rows = list.map(a => `
      <tr>
        <td><strong>${this._esc(a.applicationId || a.id)}</strong><div style="font-size:12px; color:var(--text-muted);">${this._esc(a.leaveType)} &middot; ${this._esc(a.dayMode)}</div></td>
        <td>${this._esc(a.fromDate)} &rarr; ${this._esc(a.toDate)}</td>
        <td><strong>${this._esc(a.chargeableDays)}</strong> day(s)</td>
        <td><span class="badge">${this._esc(a.status)}</span></td>
        <td>${this._esc(a.rejectionReason || a.hodRemarks || a.level2Remarks || '—')}</td>
        <td>${showCancel && a.status === 'PENDING_HOD_APPROVAL' ? `<button type="button" class="btn btn-secondary" style="font-size:12px; padding:4px 8px;" onclick="FacultyLeaveView.cancelApp('${this._esc(a.applicationId || a.id)}')">Cancel</button>` : '—'}</td>
      </tr>`).join('');
    return `<div class="card" style="overflow-x:auto;"><table class="table" style="width:100%;"><thead><tr><th>Application</th><th>Dates</th><th>Chargeable</th><th>Status</th><th>Remarks</th><th>Action</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  },

  _renderBalance() {
    const cats = (this.state.balance && this.state.balance.categories) || {};
    const keys = Object.keys(cats);
    if (!keys.length) return `<div class="card" style="padding:24px; text-align:center; color:var(--text-muted);">No leave balance initialized yet. Admin configures annual entitlements.</div>`;
    const cards = keys.map(k => {
      const c = cats[k];
      return `<div class="card" style="padding:16px;"><div style="font-size:12px; color:var(--text-muted);">${this._esc(k)}</div><div style="font-size:22px; font-weight:700;">${this._esc(c.remaining)} / ${this._esc(c.entitlement)}</div><div style="font-size:12px; color:var(--text-muted);">Used: ${this._esc(c.used)}</div></div>`;
    }).join('');
    return `<div style="display:grid; grid-template-columns:repeat(auto-fill,minmax(180px,1fr)); gap:12px;">${cards}</div>`;
  },

  _renderTracking() {
    if (!this.state.applications.length) return `<div class="card" style="padding:24px; text-align:center; color:var(--text-muted);">No active applications to track.</div>`;
    return this.state.applications.map(a => {
      const steps = ['PENDING_HOD_APPROVAL', 'PENDING_PRINCIPAL_DEAN_APPROVAL', 'PENDING_FINAL_PROCESSING', 'APPROVED'];
      const curIdx = steps.indexOf(a.status);
      const timeline = steps.map((st, i) => {
        const done = curIdx >= i || a.status === 'APPROVED';
        return `<span class="badge" style="background:${done ? '#DCFCE7' : '#F1F5F9'}; color:${done ? '#166534' : '#64748B'};">${i + 1}. ${this._esc(st.replace(/_/g, ' '))}</span>`;
      }).join(' &rarr; ');
      return `<div class="card" style="padding:16px; margin-bottom:10px;"><div style="font-weight:600; margin-bottom:8px;">${this._esc(a.applicationId || a.id)} &middot; ${this._esc(a.leaveType)} (${this._esc(a.fromDate)} &rarr; ${this._esc(a.toDate)})</div><div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; font-size:12px;">${timeline}</div>${a.status === 'REJECTED' ? `<div style="margin-top:8px; color:#991B1B; font-size:12px;"><strong>Rejected:</strong> ${this._esc(a.rejectionReason || '')}</div>` : ''}</div>`;
    }).join('');
  },

  _renderPolicies() {
    const list = this.state.policies;
    if (!list.length) return `<div class="card" style="padding:24px; text-align:center; color:var(--text-muted);">Leave policies have not been configured by Admin yet.</div>`;
    const rows = list.map(p => `<tr><td><strong>${this._esc(p.code)}</strong></td><td>${this._esc(p.name)}</td><td>${p.isPaid ? 'Paid' : 'Unpaid'}</td><td>${this._esc(p.annualEntitlement)}</td><td>${p.allowHalfDay ? 'Yes' : 'No'}</td><td>${this._esc(p.requireDocument ? 'Always' : (p.requireDocumentAfterDays > 0 ? `≥ ${p.requireDocumentAfterDays} days` : 'Optional'))}</td><td>${this._esc(p.status)}</td></tr>`).join('');
    return `<div class="card" style="overflow-x:auto;"><table class="table" style="width:100%;"><thead><tr><th>Code</th><th>Category</th><th>Type</th><th>Annual Quota</th><th>Half-Day</th><th>Document</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }
};

window.FacultyLeaveView = FacultyLeaveView;
