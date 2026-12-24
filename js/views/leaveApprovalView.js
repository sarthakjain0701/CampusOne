/* ==========================================================================
   CAMPUSONE — HOD & PRINCIPAL/DEAN LEAVE APPROVAL VIEW (#/leave-approvals)
   Scoped designations only — NO full Admin privileges granted.
   ========================================================================== */

const LeaveApprovalView = {
  state: {
    loading: false,
    error: null,
    hodQueue: [],
    level2Queue: [],
    roles: [],
    remarksMap: {}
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
      const res = await window.LeaveService.getApprovalQueueForUser();
      this.state.hodQueue = res.hodQueue || [];
      this.state.level2Queue = res.level2Queue || [];
      this.state.roles = res.roles || [];
    } catch (err) {
      this.state.error = err.message || 'Failed to load approval queue.';
    } finally {
      this.state.loading = false;
      this._rerender();
    }
  },

  _rerender() {
    if (window.App && window.App.currentView === 'leave-approvals' && typeof window.App.renderCurrentView === 'function') {
      window.App.renderCurrentView();
    }
  },

  async actHod(appId, decision) {
    this.state.error = null;
    try {
      const remarks = this.state.remarksMap[appId] || '';
      await window.LeaveService.processHodDecision(appId, decision, remarks);
      if (window.UIService) UIService.showToast(`HOD decision recorded (${decision}).`, 'success');
      await this.loadData();
    } catch (err) {
      this.state.error = err.message || 'Decision failed.';
      this._rerender();
    }
  },

  async actLevel2(appId, decision) {
    this.state.error = null;
    try {
      const remarks = this.state.remarksMap[appId] || '';
      const desig = this.state.roles.some(r => r.type === 'PRINCIPAL') ? 'PRINCIPAL' : 'DEAN';
      await window.LeaveService.processLevel2Decision(appId, decision, remarks, desig);
      if (window.UIService) UIService.showToast(`${desig} decision recorded (${decision}).`, 'success');
      await this.loadData();
    } catch (err) {
      this.state.error = err.message || 'Decision failed.';
      this._rerender();
    }
  },

  render() {
    const err = this.state.error
      ? `<div class="card" style="padding:12px 16px; margin-bottom:14px; border-left:4px solid #DC2626; background:#FEF2F2; color:#991B1B;">${this._esc(this.state.error)}</div>`
      : '';

    const hasRoles = this.state.roles.length > 0;
    if (!this.state.loading && !hasRoles) {
      return `
        <div class="card" style="padding:28px; text-align:center;">
          <h3 style="margin:0 0 6px;">No Active Leave Approver Designation</h3>
          <p style="margin:0; color:var(--text-muted); font-size:13px;">Your account has no active HOD, Alternate HOD, Principal, or Dean assignment configured by Admin.</p>
        </div>`;
    }

    const renderCards = (items, handlerName) => items.length === 0
      ? `<div class="card" style="padding:18px; color:var(--text-muted); font-size:13px;">No pending applications in this queue.</div>`
      : items.map(a => `
          <div class="card" style="padding:16px; margin-bottom:12px;">
            <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;">
              <div><strong>${this._esc(a.applicantName || a.applicantEmail)}</strong> &middot; ${this._esc(a.department)} &middot; <span class="badge">${this._esc(a.leaveType)}</span></div>
              <div style="font-size:12px; color:var(--text-muted);">${this._esc(a.fromDate)} &rarr; ${this._esc(a.toDate)} (${this._esc(a.chargeableDays)} day(s))</div>
            </div>
            <div style="font-size:13px; margin:8px 0;">${this._esc(a.reason)}</div>
            <input class="form-control" style="margin-bottom:10px;" placeholder="Remarks (mandatory for rejection)" value="${this._esc(this.state.remarksMap[a.id] || '')}" oninput="LeaveApprovalView.state.remarksMap['${this._esc(a.id)}'] = this.value">
            <div style="display:flex; gap:8px; justify-content:flex-end;">
              <button type="button" class="btn btn-secondary" style="color:#991B1B;" onclick="LeaveApprovalView.${handlerName}('${this._esc(a.id)}', 'REJECT')">Reject</button>
              <button type="button" class="btn btn-primary" onclick="LeaveApprovalView.${handlerName}('${this._esc(a.id)}', 'APPROVE')">Approve &amp; Forward</button>
            </div>
          </div>`).join('');

    return `
      <div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <h2 style="margin:0; font-size:20px;">Leave Approvals</h2>
          <button type="button" class="btn btn-secondary" onclick="LeaveApprovalView.loadData()">Refresh</button>
        </div>
        ${err}
        ${this.state.loading ? '<div class="card" style="padding:24px; text-align:center;">Loading...</div>' : `
          <h3 style="margin:12px 0 8px; font-size:16px;">Department Leave Applications (HOD Stage)</h3>
          ${renderCards(this.state.hodQueue, 'actHod')}
          <h3 style="margin:20px 0 8px; font-size:16px;">Principal / Dean Approvals (Level 2 — First Valid Decision Wins)</h3>
          ${renderCards(this.state.level2Queue, 'actLevel2')}
        `}
      </div>`;
  }
};

window.LeaveApprovalView = LeaveApprovalView;
