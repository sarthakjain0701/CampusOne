/* ==========================================================================
   CAMPUSONE — ADMIN LEAVE MANAGEMENT VIEW (#/admin-leave-management)
   Includes: Overview, All/Pending/Approved/Rejected/Cancelled Applications,
   Final Processing, Policy & Working-Day Settings, Approver Assignments,
   Department-wise Reports & Approval History.
   ========================================================================== */

const AdminLeaveView = {
  state: {
    tab: 'overview', // 'overview' | 'final' | 'all' | 'policies' | 'settings' | 'approvers' | 'reports'
    loading: false,
    error: null,
    config: null,
    policies: [],
    assignments: [],
    applications: [],
    remarksMap: {},
    policyDraft: {
      code: 'CL', isPaid: true, annualEntitlement: 0, allowHalfDay: true,
      allowNegativeBalance: false, carryForwardEnabled: false, maxCarryForwardDays: 0,
      resetPeriod: 'ACADEMIC_YEAR', requireDocument: false, requireDocumentAfterDays: 0,
      maxConsecutiveDays: 0, status: 'ACTIVE'
    },
    approverDraft: { facultyUid: '', facultyEmail: '', facultyName: '', type: 'HOD', department: '' }
  },

  _esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },

  async afterRender() {
    await this.loadData();
  },

  async loadData() {
    if (!window.LeaveService) return;
    if (this.state.loading) return;
    this.state.loading = true;
    this.state.error = null;
    this._rerender();
    try {
      const [config, policies, assignments, applications] = await Promise.all([
        window.LeaveService.getWorkflowConfig(),
        window.LeaveService.getLeavePolicies(),
        window.LeaveService.getApproverAssignments(),
        window.LeaveService.getAllApplicationsForAdmin()
      ]);
      this.state.config = config;
      this.state.policies = policies;
      this.state.assignments = assignments;
      this.state.applications = applications;
    } catch (err) {
      this.state.error = err.message || 'Failed to load Admin leave console.';
    } finally {
      this.state.loading = false;
      this._rerender();
    }
  },

  _rerender() {
    if (window.App && window.App.currentView === 'admin-leave-management' && typeof window.App.renderCurrentView === 'function') {
      window.App.renderCurrentView();
    }
  },

  switchTab(tab) {
    this.state.tab = tab;
    this.state.error = null;
    this._rerender();
  },

  async finalAct(appId, decision) {
    try {
      const remarks = this.state.remarksMap[appId] || '';
      await window.LeaveService.processFinalDecision(appId, decision, remarks);
      if (window.UIService) UIService.showToast(`Final processing completed (${decision}).`, 'success');
      await this.loadData();
    } catch (err) {
      this.state.error = err.message || 'Final processing failed.';
      this._rerender();
    }
  },

  async savePolicy(e) {
    e.preventDefault();
    try {
      await window.LeaveService.saveLeavePolicy(this.state.policyDraft);
      if (window.UIService) UIService.showToast(`Policy ${this.state.policyDraft.code} saved.`, 'success');
      await this.loadData();
    } catch (err) {
      this.state.error = err.message || 'Could not save policy.';
      this._rerender();
    }
  },

  async saveApprover(e) {
    e.preventDefault();
    try {
      await window.LeaveService.saveApproverAssignment(this.state.approverDraft);
      if (window.UIService) UIService.showToast('Approver assignment saved.', 'success');
      await this.loadData();
    } catch (err) {
      this.state.error = err.message || 'Could not save assignment.';
      this._rerender();
    }
  },

  async saveWorkingDays(e) {
    e.preventDefault();
    try {
      const checked = Array.from(document.querySelectorAll('input[name="leave_weekly_holiday"]:checked')).map(el => Number(el.value));
      const finalRoleEl = document.getElementById('leave_final_approver_role');
      await window.LeaveService.saveWorkflowConfig({
        weeklyHolidayDays: checked,
        finalApproverRole: finalRoleEl ? finalRoleEl.value : 'ADMIN'
      });
      if (window.UIService) UIService.showToast('Institutional working-day settings saved.', 'success');
      await this.loadData();
    } catch (err) {
      this.state.error = err.message || 'Could not save settings.';
      this._rerender();
    }
  },

  render() {
    const apps = this.state.applications;
    const pHod = apps.filter(a => a.status === 'PENDING_HOD_APPROVAL').length;
    const pL2 = apps.filter(a => a.status === 'PENDING_PRINCIPAL_DEAN_APPROVAL').length;
    const pFin = apps.filter(a => a.status === 'PENDING_FINAL_PROCESSING');
    const approved = apps.filter(a => a.status === 'APPROVED').length;
    const rejected = apps.filter(a => a.status === 'REJECTED').length;

    const tabs = [
      { id: 'overview', label: 'Overview' },
      { id: 'final', label: `Final Processing (${pFin.length})` },
      { id: 'all', label: 'All Applications' },
      { id: 'policies', label: 'Leave Policy Settings' },
      { id: 'settings', label: 'Working Days & Workflow' },
      { id: 'approvers', label: 'HOD / Principal-Dean Assignments' },
      { id: 'reports', label: 'Dept Reports' }
    ];

    const nav = tabs.map(t => `<button type="button" class="btn ${this.state.tab === t.id ? 'btn-primary' : 'btn-secondary'}" style="font-size:13px;" onclick="AdminLeaveView.switchTab('${t.id}')">${this._esc(t.label)}</button>`).join('');
    const err = this.state.error ? `<div class="card" style="padding:12px 16px; margin-bottom:14px; border-left:4px solid #DC2626; background:#FEF2F2; color:#991B1B;">${this._esc(this.state.error)}</div>` : '';

    let body = '';
    if (this.state.tab === 'overview') {
      body = `
        <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px;">
          <div class="card" style="padding:16px;"><div style="font-size:12px; color:var(--text-muted);">Total Applications</div><div style="font-size:24px; font-weight:700;">${apps.length}</div></div>
          <div class="card" style="padding:16px;"><div style="font-size:12px; color:var(--text-muted);">Pending HOD</div><div style="font-size:24px; font-weight:700;">${pHod}</div></div>
          <div class="card" style="padding:16px;"><div style="font-size:12px; color:var(--text-muted);">Pending Principal/Dean</div><div style="font-size:24px; font-weight:700;">${pL2}</div></div>
          <div class="card" style="padding:16px;"><div style="font-size:12px; color:var(--text-muted);">Pending Final</div><div style="font-size:24px; font-weight:700;">${pFin.length}</div></div>
          <div class="card" style="padding:16px;"><div style="font-size:12px; color:var(--text-muted);">Approved</div><div style="font-size:24px; font-weight:700; color:#166534;">${approved}</div></div>
          <div class="card" style="padding:16px;"><div style="font-size:12px; color:var(--text-muted);">Rejected</div><div style="font-size:24px; font-weight:700; color:#991B1B;">${rejected}</div></div>
        </div>`;
    } else if (this.state.tab === 'final') {
      body = pFin.length === 0
        ? `<div class="card" style="padding:24px; text-align:center; color:var(--text-muted);">No applications awaiting final processing.</div>`
        : pFin.map(a => `
            <div class="card" style="padding:16px; margin-bottom:12px;">
              <strong>${this._esc(a.applicantName || a.applicantEmail)}</strong> &middot; ${this._esc(a.department)} &middot; <span class="badge">${this._esc(a.leaveType)}</span> &middot; ${this._esc(a.fromDate)} &rarr; ${this._esc(a.toDate)} (${this._esc(a.chargeableDays)} day(s))
              <div style="font-size:12px; color:var(--text-muted); margin:6px 0;">HOD approved &middot; ${this._esc(a.level2Designation || 'Principal/Dean')} approved &middot; ${a.isPaidLeave ? 'Paid' : 'Unpaid'}</div>
              <input class="form-control" style="margin-bottom:8px;" placeholder="Remarks (required for rejection)" value="${this._esc(this.state.remarksMap[a.id] || '')}" oninput="AdminLeaveView.state.remarksMap['${this._esc(a.id)}'] = this.value">
              <div style="display:flex; gap:8px; justify-content:flex-end;">
                <button type="button" class="btn btn-secondary" style="color:#991B1B;" onclick="AdminLeaveView.finalAct('${this._esc(a.id)}', 'REJECT')">Reject</button>
                <button type="button" class="btn btn-primary" onclick="AdminLeaveView.finalAct('${this._esc(a.id)}', 'APPROVE')">Final Approve &amp; Deduct Balance</button>
              </div>
            </div>`).join('');
    } else if (this.state.tab === 'all') {
      const rows = apps.map(a => `<tr><td>${this._esc(a.applicationId || a.id)}</td><td>${this._esc(a.applicantName || a.applicantEmail)}</td><td>${this._esc(a.department)}</td><td>${this._esc(a.leaveType)}</td><td>${this._esc(a.fromDate)} &rarr; ${this._esc(a.toDate)}</td><td>${this._esc(a.chargeableDays)}</td><td><span class="badge">${this._esc(a.status)}</span></td></tr>`).join('');
      body = `<div class="card" style="overflow-x:auto;"><table class="table" style="width:100%;"><thead><tr><th>ID</th><th>Faculty</th><th>Dept</th><th>Type</th><th>Dates</th><th>Days</th><th>Status</th></tr></thead><tbody>${rows || '<tr><td colspan="7" style="text-align:center; padding:20px;">No applications.</td></tr>'}</tbody></table></div>`;
    } else if (this.state.tab === 'policies') {
      const d = this.state.policyDraft;
      const catOpts = window.LeaveService.LEAVE_CATEGORIES.map(c => `<option value="${c.code}" ${d.code === c.code ? 'selected' : ''}>${c.code} — ${c.name}</option>`).join('');
      const existingRows = this.state.policies.map(p => `<tr><td><strong>${this._esc(p.code)}</strong></td><td>${p.isPaid ? 'Paid' : 'Unpaid'}</td><td>${this._esc(p.annualEntitlement)}</td><td>${p.allowHalfDay ? 'Yes' : 'No'}</td><td>${this._esc(p.requireDocumentAfterDays || 0)}</td><td>${this._esc(p.status)}</td></tr>`).join('');
      body = `
        <form class="card" style="padding:18px; margin-bottom:16px;" onsubmit="AdminLeaveView.savePolicy(event)">
          <h3 style="margin:0 0 12px; font-size:15px;">Configure Leave Category Policy</h3>
          <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:10px;">
            <div><label style="font-size:12px;">Category</label><select class="form-control" onchange="AdminLeaveView.state.policyDraft.code = this.value">${catOpts}</select></div>
            <div><label style="font-size:12px;">Annual Entitlement</label><input type="number" min="0" step="0.5" class="form-control" value="${d.annualEntitlement}" oninput="AdminLeaveView.state.policyDraft.annualEntitlement = Number(this.value)"></div>
            <div><label style="font-size:12px;">Medical Doc Threshold (days)</label><input type="number" min="0" class="form-control" value="${d.requireDocumentAfterDays}" oninput="AdminLeaveView.state.policyDraft.requireDocumentAfterDays = Number(this.value)"></div>
            <div><label style="font-size:12px;">Max Consecutive Days</label><input type="number" min="0" class="form-control" value="${d.maxConsecutiveDays}" oninput="AdminLeaveView.state.policyDraft.maxConsecutiveDays = Number(this.value)"></div>
          </div>
          <div style="display:flex; gap:16px; flex-wrap:wrap; margin-top:10px; font-size:13px;">
            <label><input type="checkbox" ${d.isPaid ? 'checked' : ''} onchange="AdminLeaveView.state.policyDraft.isPaid = this.checked"> Paid Leave</label>
            <label><input type="checkbox" ${d.allowHalfDay ? 'checked' : ''} onchange="AdminLeaveView.state.policyDraft.allowHalfDay = this.checked"> Allow Half-Day</label>
            <label><input type="checkbox" ${d.requireDocument ? 'checked' : ''} onchange="AdminLeaveView.state.policyDraft.requireDocument = this.checked"> Always Require Document</label>
          </div>
          <div style="margin-top:12px;"><button type="submit" class="btn btn-primary">Save Policy</button></div>
        </form>
        <div class="card" style="overflow-x:auto;"><table class="table" style="width:100%;"><thead><tr><th>Code</th><th>Type</th><th>Annual Quota</th><th>Half-Day</th><th>Doc Threshold</th><th>Status</th></tr></thead><tbody>${existingRows || '<tr><td colspan="6" style="text-align:center; padding:16px;">No policies configured yet.</td></tr>'}</tbody></table></div>`;
    } else if (this.state.tab === 'settings') {
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const cur = (this.state.config && Array.isArray(this.state.config.weeklyHolidayDays)) ? this.state.config.weeklyHolidayDays : [];
      const checkboxes = days.map((name, idx) => `<label style="display:inline-flex; gap:6px; align-items:center; margin-right:12px;"><input type="checkbox" name="leave_weekly_holiday" value="${idx}" ${cur.includes(idx) ? 'checked' : ''}> ${name}</label>`).join('');
      const finalRole = (this.state.config && this.state.config.finalApproverRole) || 'ADMIN';
      body = `
        <form class="card" style="padding:20px;" onsubmit="AdminLeaveView.saveWorkingDays(event)">
          <h3 style="margin:0 0 8px; font-size:15px;">Institutional Weekly Holidays (Asia/Kolkata)</h3>
          <p style="font-size:12px; color:var(--text-muted); margin:0 0 12px;">Select institutional weekly holidays explicitly. Overlapping college holidays are deduplicated automatically.</p>
          <div style="margin-bottom:16px;">${checkboxes}</div>
          <h3 style="margin:0 0 8px; font-size:15px;">Final Approval Destination (Phase C Ready)</h3>
          <select id="leave_final_approver_role" class="form-control" style="max-width:280px; margin-bottom:16px;">
            <option value="ADMIN" ${finalRole === 'ADMIN' ? 'selected' : ''}>ADMIN (Current Active)</option>
            <option value="FINANCE_OFFICER" ${finalRole === 'FINANCE_OFFICER' ? 'selected' : ''}>FINANCE_OFFICER (Future Accounts Module)</option>
          </select>
          <div><button type="submit" class="btn btn-primary">Save Settings</button></div>
        </form>`;
    } else if (this.state.tab === 'approvers') {
      const d = this.state.approverDraft;
      const rows = this.state.assignments.map(a => `<tr><td>${this._esc(a.facultyName || a.facultyEmail)}</td><td>${this._esc(a.type)}</td><td>${this._esc(a.department)}</td><td>${this._esc(a.status)}</td></tr>`).join('');
      body = `
        <form class="card" style="padding:18px; margin-bottom:16px;" onsubmit="AdminLeaveView.saveApprover(event)">
          <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:10px;">
            <input class="form-control" required placeholder="Faculty UID" value="${this._esc(d.facultyUid)}" oninput="AdminLeaveView.state.approverDraft.facultyUid = this.value">
            <input class="form-control" required placeholder="Faculty Email" value="${this._esc(d.facultyEmail)}" oninput="AdminLeaveView.state.approverDraft.facultyEmail = this.value">
            <input class="form-control" placeholder="Faculty Name" value="${this._esc(d.facultyName)}" oninput="AdminLeaveView.state.approverDraft.facultyName = this.value">
            <select class="form-control" onchange="AdminLeaveView.state.approverDraft.type = this.value">
              <option value="HOD">HOD</option><option value="ALT_HOD">ALT_HOD</option>
              <option value="PRINCIPAL">PRINCIPAL</option><option value="DEAN">DEAN</option>
              <option value="FINAL_PROCESSOR">FINAL_PROCESSOR</option>
            </select>
            <input class="form-control" placeholder="Department (for HOD/ALT_HOD)" value="${this._esc(d.department)}" oninput="AdminLeaveView.state.approverDraft.department = this.value">
          </div>
          <div style="margin-top:12px;"><button type="submit" class="btn btn-primary">Assign Approver</button></div>
        </form>
        <div class="card" style="overflow-x:auto;"><table class="table" style="width:100%;"><thead><tr><th>Officer</th><th>Designation</th><th>Department</th><th>Status</th></tr></thead><tbody>${rows || '<tr><td colspan="4" style="text-align:center; padding:16px;">No approvers assigned yet.</td></tr>'}</tbody></table></div>`;
    } else if (this.state.tab === 'reports') {
      const deptMap = {};
      apps.forEach(a => {
        const key = a.department || 'Unassigned';
        if (!deptMap[key]) deptMap[key] = { total: 0, approved: 0, days: 0 };
        deptMap[key].total++;
        if (a.status === 'APPROVED') { deptMap[key].approved++; deptMap[key].days += Number(a.chargeableDays) || 0; }
      });
      const rows = Object.entries(deptMap).map(([dept, s]) => `<tr><td>${this._esc(dept)}</td><td>${s.total}</td><td>${s.approved}</td><td>${s.days}</td></tr>`).join('');
      body = `<div class="card" style="overflow-x:auto;"><table class="table" style="width:100%;"><thead><tr><th>Department</th><th>Total Applications</th><th>Approved</th><th>Approved Leave Days</th></tr></thead><tbody>${rows || '<tr><td colspan="4" style="text-align:center; padding:16px;">No data yet.</td></tr>'}</tbody></table></div>`;
    }

    return `
      <div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:16px;">
          <h2 style="margin:0; font-size:20px;">Admin Leave Management</h2>
          <button type="button" class="btn btn-secondary" onclick="AdminLeaveView.loadData()">Refresh</button>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:16px;">${nav}</div>
        ${err}${this.state.loading ? '<div class="card" style="padding:24px; text-align:center;">Loading...</div>' : body}
      </div>`;
  }
};

window.AdminLeaveView = AdminLeaveView;
