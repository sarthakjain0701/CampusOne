import { useLayoutEffect, useReducer, useState } from 'react'
const display=(value:unknown)=>String(value ?? '')

export function AdminLeaveView() {
  const [,refresh]=useReducer(n=>n+1,0)
  const [state]=useState(()=>({
    active:false,
    pending:new Set<string>(),

    tab: 'overview', // 'overview' | 'final' | 'all' | 'policies' | 'settings' | 'approvers' | 'reports'
    loading: false,
    error: null as string|null,
    config: null as DocumentFields|null,
    policies: [] as DocumentFields[],
    assignments: [] as DocumentFields[],
    applications: [] as DocumentFields[],
    remarksMap: {} as Record<string,string>,
    policyDraft: {
      code: 'CL', isPaid: true, annualEntitlement: 0, allowHalfDay: true,
      allowNegativeBalance: false, carryForwardEnabled: false, maxCarryForwardDays: 0,
      resetPeriod: 'ACADEMIC_YEAR', requireDocument: false, requireDocumentAfterDays: 0,
      maxConsecutiveDays: 0, status: 'ACTIVE'
    },
    approverDraft: { facultyUid: '', facultyEmail: '', facultyName: '', type: 'HOD', department: '' }
  }))
  useLayoutEffect(()=>{
    state.active=true
    let cancelled=false
    Object.assign(window,{AdminLeaveView:{state,loadData}})
    queueMicrotask(()=>{if(!cancelled)void loadData()})
    return ()=>{
      state.active=false
      cancelled=true
      Reflect.deleteProperty(window,'AdminLeaveView')
    }
  },[state])

  function redraw(){
    if(state.active)refresh()
  }
  async function loadData() {
    if(!state.active)return

    if (!window.LeaveService) return;
    if (state.loading) return;
    state.loading = true;
    state.error = null;
    redraw();
    try {
      const [config, policies, assignments, applications] = await Promise.all([
        window.LeaveService.getWorkflowConfig(),
        window.LeaveService.getLeavePolicies(),
        window.LeaveService.getApproverAssignments(),
        window.LeaveService.getAllApplicationsForAdmin()
      ]);
      state.config = config;
      state.policies = policies;
      state.assignments = assignments;
      state.applications = applications;
    } catch (err) {
      state.error = (err instanceof Error ? err.message : String(err)) || 'Failed to load Admin leave console.';
    } finally {
      state.loading = false;
      redraw();
    }
  }


  function switchTab(tab:string) {
    state.tab = tab;
    state.error = null;
    redraw();
  }

  async function finalAct(appId:string,decision:string) {
    if(!state.active || state.pending.has(appId))return
    state.pending.add(appId)
    try {
      const remarks = state.remarksMap[appId] || '';
      await window.LeaveService.processFinalDecision(appId, decision, remarks);
      if (state.active && window.UIService) UIService.showToast(`Final processing completed (${decision}).`, 'success');
      await loadData();
    } catch (err) {
      state.error = (err instanceof Error ? err.message : String(err)) || 'Final processing failed.';
      redraw();
    } finally {
      state.pending.delete(appId)
    }
  }

  async function savePolicy(e:React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if(!state.active || state.pending.has('form'))return
    state.pending.add('form')
    try {
      await window.LeaveService.saveLeavePolicy(state.policyDraft);
      if (state.active && window.UIService) UIService.showToast(`Policy ${state.policyDraft.code} saved.`, 'success');
      await loadData();
    } catch (err) {
      state.error = (err instanceof Error ? err.message : String(err)) || 'Could not save policy.';
      redraw();
    } finally {
      state.pending.delete('form')
    }
  }

  async function saveApprover(e:React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if(!state.active || state.pending.has('form'))return
    state.pending.add('form')
    try {
      await window.LeaveService.saveApproverAssignment(state.approverDraft);
      if (state.active && window.UIService) UIService.showToast('Approver assignment saved.', 'success');
      await loadData();
    } catch (err) {
      state.error = (err instanceof Error ? err.message : String(err)) || 'Could not save assignment.';
      redraw();
    } finally {
      state.pending.delete('form')
    }
  }

  async function saveWorkingDays(e:React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if(!state.active || state.pending.has('form'))return
    state.pending.add('form')
    try {
      const checked = Array.from(document.querySelectorAll<HTMLInputElement>('input[name="leave_weekly_holiday"]:checked')).map(el => Number(el.value));
      const finalRoleEl = document.getElementById('leave_final_approver_role');
      await window.LeaveService.saveWorkflowConfig({
        weeklyHolidayDays: checked,
        finalApproverRole: finalRoleEl instanceof HTMLSelectElement ? finalRoleEl.value : 'ADMIN'
      });
      if (state.active && window.UIService) UIService.showToast('Institutional working-day settings saved.', 'success');
      await loadData();
    } catch (err) {
      state.error = (err instanceof Error ? err.message : String(err)) || 'Could not save settings.';
      redraw();
    } finally {
      state.pending.delete('form')
    }
  }


    const apps = state.applications;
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

    const nav = tabs.map(t => (<button key={t.id} type="button" className={`btn ${state.tab === t.id ? 'btn-primary' : 'btn-secondary'}`} style={{fontSize: "13px"}} data-action="AdminLeaveView.switchTab" onClick={() => { switchTab(t.id) }}>{display(t.label)}</button>));
    const err = state.error ? (<><div className="card" style={{padding: "12px 16px", marginBottom: "14px", borderLeft: "4px solid #DC2626", background: "#FEF2F2", color: "#991B1B"}}>{display(state.error)}</div></>) : '';

    let body:React.ReactNode;
    if (state.tab === 'overview') {
      body = (<><div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: "12px"}}>
          <div className="card" style={{padding: "16px"}}><div style={{fontSize: "12px", color: "var(--text-muted)"}}>Total Applications</div><div style={{fontSize: "24px", fontWeight: "700"}}>{apps.length}</div></div>
          <div className="card" style={{padding: "16px"}}><div style={{fontSize: "12px", color: "var(--text-muted)"}}>Pending HOD</div><div style={{fontSize: "24px", fontWeight: "700"}}>{pHod}</div></div>
          <div className="card" style={{padding: "16px"}}><div style={{fontSize: "12px", color: "var(--text-muted)"}}>Pending Principal/Dean</div><div style={{fontSize: "24px", fontWeight: "700"}}>{pL2}</div></div>
          <div className="card" style={{padding: "16px"}}><div style={{fontSize: "12px", color: "var(--text-muted)"}}>Pending Final</div><div style={{fontSize: "24px", fontWeight: "700"}}>{pFin.length}</div></div>
          <div className="card" style={{padding: "16px"}}><div style={{fontSize: "12px", color: "var(--text-muted)"}}>Approved</div><div style={{fontSize: "24px", fontWeight: "700", color: "#166534"}}>{approved}</div></div>
          <div className="card" style={{padding: "16px"}}><div style={{fontSize: "12px", color: "var(--text-muted)"}}>Rejected</div><div style={{fontSize: "24px", fontWeight: "700", color: "#991B1B"}}>{rejected}</div></div>
        </div></>);
    } else if (state.tab === 'final') {
      body = pFin.length === 0
        ? (<><div className="card" style={{padding: "24px", textAlign: "center", color: "var(--text-muted)"}}>No applications awaiting final processing.</div></>)
        : pFin.map(a => (<div key={a.id} className="card" style={{padding: "16px", marginBottom: "12px"}}>
              <strong>{display(a.applicantName || a.applicantEmail)}</strong> &middot; {display(a.department)} &middot; <span className="badge">{display(a.leaveType)}</span> &middot; {display(a.fromDate)} &rarr; {display(a.toDate)} ({display(a.chargeableDays)} day(s))
              <div style={{fontSize: "12px", color: "var(--text-muted)", margin: "6px 0"}}>HOD approved &middot; {display(a.level2Designation || 'Principal/Dean')} approved &middot; {a.isPaidLeave ? 'Paid' : 'Unpaid'}</div>
              <input className="form-control" style={{marginBottom: "8px"}} placeholder="Remarks (required for rejection)" defaultValue={display(state.remarksMap[a.id] || '')} onInput={event => { state.remarksMap[display(a.id)] = event.currentTarget.value }} />
              <div style={{display: "flex", gap: "8px", justifyContent: "flex-end"}}>
                <button type="button" className="btn btn-secondary" style={{color: "#991B1B"}} data-action="AdminLeaveView.finalAct" onClick={() => { finalAct(display(a.id), 'REJECT') }}>Reject</button>
                <button type="button" className="btn btn-primary" data-action="AdminLeaveView.finalAct" onClick={() => { finalAct(display(a.id), 'APPROVE') }}>Final Approve &amp; Deduct Balance</button>
              </div>
            </div>));
    } else if (state.tab === 'all') {
      const rows = apps.map(a => (<tr key={a.id}><td>{display(a.applicationId || a.id)}</td><td>{display(a.applicantName || a.applicantEmail)}</td><td>{display(a.department)}</td><td>{display(a.leaveType)}</td><td>{display(a.fromDate)} &rarr; {display(a.toDate)}</td><td>{display(a.chargeableDays)}</td><td><span className="badge">{display(a.status)}</span></td></tr>));
      body = (<><div className="card" style={{overflowX: "auto"}}><table className="table" style={{width: "100%"}}><thead><tr><th>ID</th><th>Faculty</th><th>Dept</th><th>Type</th><th>Dates</th><th>Days</th><th>Status</th></tr></thead><tbody>{rows || (<><tr><td colSpan={7} style={{textAlign: "center", padding: "20px"}}>No applications.</td></tr></>)}</tbody></table></div></>);
    } else if (state.tab === 'policies') {
      const d = state.policyDraft;
      const catOpts = window.LeaveService.LEAVE_CATEGORIES.map(c => (<option key={c.code} value={c.code}>{c.code} — {c.name}</option>));
      const existingRows = state.policies.map(p => (<tr key={p.code}><td><strong>{display(p.code)}</strong></td><td>{p.isPaid ? 'Paid' : 'Unpaid'}</td><td>{display(p.annualEntitlement)}</td><td>{p.allowHalfDay ? 'Yes' : 'No'}</td><td>{display(p.requireDocumentAfterDays || 0)}</td><td>{display(p.status)}</td></tr>));
      body = (<><form className="card" style={{padding: "18px", marginBottom: "16px"}} data-action="AdminLeaveView.savePolicy" onSubmit={event => { savePolicy(event) }}>
          <h3 style={{margin: "0 0 12px", fontSize: "15px"}}>Configure Leave Category Policy</h3>
          <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: "10px"}}>
            <div><label style={{fontSize: "12px"}}>Category</label><select className="form-control" defaultValue={d.code} onChange={event => { state.policyDraft.code = event.currentTarget.value }}>{catOpts}</select></div>
            <div><label style={{fontSize: "12px"}}>Annual Entitlement</label><input type="number" min="0" step="0.5" className="form-control" defaultValue={d.annualEntitlement} onInput={event => { state.policyDraft.annualEntitlement = Number(event.currentTarget.value) }} /></div>
            <div><label style={{fontSize: "12px"}}>Medical Doc Threshold (days)</label><input type="number" min="0" className="form-control" defaultValue={d.requireDocumentAfterDays} onInput={event => { state.policyDraft.requireDocumentAfterDays = Number(event.currentTarget.value) }} /></div>
            <div><label style={{fontSize: "12px"}}>Max Consecutive Days</label><input type="number" min="0" className="form-control" defaultValue={d.maxConsecutiveDays} onInput={event => { state.policyDraft.maxConsecutiveDays = Number(event.currentTarget.value) }} /></div>
          </div>
          <div style={{display: "flex", gap: "16px", flexWrap: "wrap", marginTop: "10px", fontSize: "13px"}}>
            <label><input type="checkbox" defaultChecked={d.isPaid} onChange={event => { state.policyDraft.isPaid = event.currentTarget.checked }} /> Paid Leave</label>
            <label><input type="checkbox" defaultChecked={d.allowHalfDay} onChange={event => { state.policyDraft.allowHalfDay = event.currentTarget.checked }} /> Allow Half-Day</label>
            <label><input type="checkbox" defaultChecked={d.requireDocument} onChange={event => { state.policyDraft.requireDocument = event.currentTarget.checked }} /> Always Require Document</label>
          </div>
          <div style={{marginTop: "12px"}}><button type="submit" className="btn btn-primary">Save Policy</button></div>
        </form>
        <div className="card" style={{overflowX: "auto"}}><table className="table" style={{width: "100%"}}><thead><tr><th>Code</th><th>Type</th><th>Annual Quota</th><th>Half-Day</th><th>Doc Threshold</th><th>Status</th></tr></thead><tbody>{existingRows || (<><tr><td colSpan={6} style={{textAlign: "center", padding: "16px"}}>No policies configured yet.</td></tr></>)}</tbody></table></div></>);
    } else if (state.tab === 'settings') {
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const cur = (state.config && Array.isArray(state.config.weeklyHolidayDays)) ? state.config.weeklyHolidayDays : [];
      const checkboxes = days.map((name, idx) => (<label key={name} style={{display: "inline-flex", gap: "6px", alignItems: "center", marginRight: "12px"}}><input type="checkbox" name="leave_weekly_holiday" defaultValue={idx} defaultChecked={cur.includes(idx)} /> {name}</label>));
      const finalRole = (state.config && state.config.finalApproverRole) || 'ADMIN';
      body = (<><form className="card" style={{padding: "20px"}} data-action="AdminLeaveView.saveWorkingDays" onSubmit={event => { saveWorkingDays(event) }}>
          <h3 style={{margin: "0 0 8px", fontSize: "15px"}}>Institutional Weekly Holidays (Asia/Kolkata)</h3>
          <p style={{fontSize: "12px", color: "var(--text-muted)", margin: "0 0 12px"}}>Select institutional weekly holidays explicitly. Overlapping college holidays are deduplicated automatically.</p>
          <div style={{marginBottom: "16px"}}>{checkboxes}</div>
          <h3 style={{margin: "0 0 8px", fontSize: "15px"}}>Final Approval Destination (Phase C Ready)</h3>
          <select id="leave_final_approver_role" defaultValue={finalRole} className="form-control" style={{maxWidth: "280px", marginBottom: "16px"}}>
            <option value="ADMIN">ADMIN (Current Active)</option>
            <option value="FINANCE_OFFICER">FINANCE_OFFICER (Future Accounts Module)</option>
          </select>
          <div><button type="submit" className="btn btn-primary">Save Settings</button></div>
        </form></>);
    } else if (state.tab === 'approvers') {
      const d = state.approverDraft;
      const rows = state.assignments.map(a => (<tr key={a.id}><td>{display(a.facultyName || a.facultyEmail)}</td><td>{display(a.type)}</td><td>{display(a.department)}</td><td>{display(a.status)}</td></tr>));
      body = (<><form className="card" style={{padding: "18px", marginBottom: "16px"}} data-action="AdminLeaveView.saveApprover" onSubmit={event => { saveApprover(event) }}>
          <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: "10px"}}>
            <input className="form-control" required placeholder="Faculty UID" defaultValue={display(d.facultyUid)} onInput={event => { state.approverDraft.facultyUid = event.currentTarget.value }} />
            <input className="form-control" required placeholder="Faculty Email" defaultValue={display(d.facultyEmail)} onInput={event => { state.approverDraft.facultyEmail = event.currentTarget.value }} />
            <input className="form-control" placeholder="Faculty Name" defaultValue={display(d.facultyName)} onInput={event => { state.approverDraft.facultyName = event.currentTarget.value }} />
            <select className="form-control" onChange={event => { state.approverDraft.type = event.currentTarget.value }}>
              <option value="HOD">HOD</option><option value="ALT_HOD">ALT_HOD</option>
              <option value="PRINCIPAL">PRINCIPAL</option><option value="DEAN">DEAN</option>
              <option value="FINAL_PROCESSOR">FINAL_PROCESSOR</option>
            </select>
            <input className="form-control" placeholder="Department (for HOD/ALT_HOD)" defaultValue={display(d.department)} onInput={event => { state.approverDraft.department = event.currentTarget.value }} />
          </div>
          <div style={{marginTop: "12px"}}><button type="submit" className="btn btn-primary">Assign Approver</button></div>
        </form>
        <div className="card" style={{overflowX: "auto"}}><table className="table" style={{width: "100%"}}><thead><tr><th>Officer</th><th>Designation</th><th>Department</th><th>Status</th></tr></thead><tbody>{rows || (<><tr><td colSpan={4} style={{textAlign: "center", padding: "16px"}}>No approvers assigned yet.</td></tr></>)}</tbody></table></div></>);
    } else if (state.tab === 'reports') {
      const deptMap:Record<string,{days:number;total:number;approved:number}> = {};
      apps.forEach(a => {
        const key = a.department || 'Unassigned';
        if (!deptMap[key]) deptMap[key] = { total: 0, approved: 0, days: 0 };
        deptMap[key].total++;
        if (a.status === 'APPROVED') { deptMap[key].approved++; deptMap[key].days += Number(a.chargeableDays) || 0; }
      });
      const rows = Object.entries(deptMap).map(([dept, s]) => (<tr key={dept}><td>{display(dept)}</td><td>{s.total}</td><td>{s.approved}</td><td>{s.days}</td></tr>));
      body = (<><div className="card" style={{overflowX: "auto"}}><table className="table" style={{width: "100%"}}><thead><tr><th>Department</th><th>Total Applications</th><th>Approved</th><th>Approved Leave Days</th></tr></thead><tbody>{rows || (<><tr><td colSpan={4} style={{textAlign: "center", padding: "16px"}}>No data yet.</td></tr></>)}</tbody></table></div></>);
    }

    return (<><div>
        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "16px"}}>
          <h2 style={{margin: "0", fontSize: "20px"}}>Admin Leave Management</h2>
          <button type="button" className="btn btn-secondary" data-action="AdminLeaveView.loadData" onClick={() => { loadData() }}>Refresh</button>
        </div>
        <div style={{display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "16px"}}>{nav}</div>
        {err}{state.loading ? (<><div className="card" style={{padding: "24px", textAlign: "center"}}>Loading...</div></>) : body}
      </div></>);
  }
