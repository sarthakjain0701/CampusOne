import { useLayoutEffect, useReducer, useState } from 'react'
const display=(value:unknown)=>String(value ?? '')

export function FacultyLeaveView() {
  const [,refresh]=useReducer(n=>n+1,0)
  const [state]=useState(()=>({
    active:false,
    pending:new Set<string>(),

    tab: 'apply', // 'apply' | 'applications' | 'balance' | 'tracking' | 'history' | 'policy'
    loading: false,
    error: null as string|null,
    config: null as DocumentFields|null,
    policies: [] as DocumentFields[],
    holidays: [] as DocumentFields[],
    balance: null as DocumentFields|null,
    applications: [] as DocumentFields[],
    approverInfo: null as DocumentFields|null,
    previewDuration: null as DocumentFields|null,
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
  }))
  useLayoutEffect(()=>{
    state.active=true
    let cancelled=false
    Object.assign(window,{FacultyLeaveView:{state,loadData}})
    queueMicrotask(()=>{if(!cancelled)void loadData()})
    return ()=>{
      state.active=false
      cancelled=true
      Reflect.deleteProperty(window,'FacultyLeaveView')
    }
  },[state])

  function redraw(){
    if(state.active)refresh()
  }
  async function loadData() {
    if(!state.active)return

    const user = authService.getCurrentUser();
    if (!user || !window.LeaveService) return;
    if (state.loading) return;
    state.loading = true;
    state.error = null;
    redraw();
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
      state.config = config;
      state.policies = policies;
      state.holidays = holidays;
      state.balance = balance;
      state.applications = applications;
      state.approverInfo = approverInfo;
    } catch (err) {
      state.error = (err instanceof Error ? err.message : String(err)) || 'Failed to load leave module data.';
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

  function updateForm(field:'fromDate'|'toDate'|'leaveType'|'dayMode',value:string) {
    state.form[field] = value;
    if (field === 'fromDate' && (!state.form.toDate || state.form.dayMode !== 'FULL_DAY')) {
      state.form.toDate = value;
    }
    if ((field === 'dayMode') && value !== 'FULL_DAY' && state.form.fromDate) {
      state.form.toDate = state.form.fromDate;
    }
    _recomputePreview();
  }

  function _recomputePreview() {
    const f = state.form;
    if (!f.fromDate || !f.toDate || !state.config || !window.LeaveService) {
      state.previewDuration = null;
      redraw()
      return;
    }
    try {
      state.previewDuration = window.LeaveService.calculateLeaveDuration({
        fromDate: f.fromDate,
        toDate: f.toDate,
        dayMode: f.dayMode,
        weeklyHolidayDays: state.config.weeklyHolidayDays || [],
        officialHolidays: state.holidays || []
      });
    } catch (_) {
      state.previewDuration = null;
    }
    redraw();
  }

  async function handleSubmit(e:React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if(!state.active || state.pending.has('form'))return
    state.pending.add('form')
    state.error = null;
    try {
      const f = state.form;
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
      if (state.active && window.UIService) UIService.showToast('Leave application submitted for HOD approval.', 'success');
      state.form = { leaveType: 'CL', fromDate: '', toDate: '', dayMode: 'FULL_DAY', reason: '', fileName: '', contentType: '', sizeBytes: 0 };
      state.previewDuration = null;
      state.tab = 'applications';
      await loadData();
    } catch (err) {
      state.error = (err instanceof Error ? err.message : String(err)) || 'Could not submit leave application.';
      redraw();
    } finally {
      state.pending.delete('form')
    }
  }

  async function cancelApp(appId:string) {
    if(!state.active || state.pending.has(appId))return
    state.pending.add(appId)
    try {
      await window.LeaveService.cancelApplication(appId);
      if (state.active && window.UIService) UIService.showToast('Leave application cancelled.', 'info');
      await loadData();
    } catch (err) {
      state.error = (err instanceof Error ? err.message : String(err)) || 'Could not cancel application.';
      redraw();
    } finally {
      state.pending.delete(appId)
    }
  }

  function _renderApply(user:Actor) {
    const f = state.form;
    const activePolicies = state.policies.filter(p => p.status === 'ACTIVE');
    const opts = (activePolicies.length > 0 ? activePolicies : window.LeaveService.LEAVE_CATEGORIES)
      .map(p => (<option key={p.code} value={display(p.code)}>{display(p.code)} — {display(p.name)}</option>))
      ;
    const hodLabel = state.approverInfo && state.approverInfo.firstApprover
      ? `${state.approverInfo.firstApprover.facultyName} (${state.approverInfo.firstApprover.type})`
      : 'Not configured (Admin setup required)';
    const d = state.previewDuration;
    const durHtml = d
      ? (<><div style={{marginTop: "10px", padding: "10px 14px", background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "6px", fontSize: "13px"}}>
           Calendar days: <strong>{d.calendarDays}</strong> &middot;
           Excluded weekly/official holidays (deduplicated): <strong>{d.excludedTotalUnique}</strong> &middot;
           Chargeable leave days: <strong>{d.chargeableDays}</strong>
         </div></>)
      : '';

    return (<><form className="card" style={{padding: "20px"}} data-action="FacultyLeaveView.handleSubmit" onSubmit={event => { handleSubmit(event) }}>
        <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: "12px"}}>
          <div><label style={{fontSize: "12px", fontWeight: "600"}}>Faculty Name</label><input className="form-control" disabled defaultValue={display(user.name || user.email)} /></div>
          <div><label style={{fontSize: "12px", fontWeight: "600"}}>Employee ID</label><input className="form-control" disabled defaultValue={display(user.employeeId || user.id || '—')} /></div>
          <div><label style={{fontSize: "12px", fontWeight: "600"}}>Department</label><input className="form-control" disabled defaultValue={display(user.department || 'Unassigned')} /></div>
          <div><label style={{fontSize: "12px", fontWeight: "600"}}>Assigned HOD / Alternate</label><input className="form-control" disabled defaultValue={display(hodLabel)} /></div>
          <div><label style={{fontSize: "12px", fontWeight: "600"}}>Leave Category *</label><select className="form-control" required data-action="FacultyLeaveView.updateForm" defaultValue={f.leaveType} onChange={event => { updateForm('leaveType', event.currentTarget.value) }}>{opts}</select></div>
          <div><label style={{fontSize: "12px", fontWeight: "600"}}>Day Mode *</label>{' '}
            <select className="form-control" data-action="FacultyLeaveView.updateForm" defaultValue={f.dayMode} onChange={event => { updateForm('dayMode', event.currentTarget.value) }}>
              <option value="FULL_DAY">Full Day</option>
              <option value="FIRST_HALF">First Half (0.5 day)</option>
              <option value="SECOND_HALF">Second Half (0.5 day)</option>
            </select>
          </div>
          <div><label style={{fontSize: "12px", fontWeight: "600"}}>From Date (IST) *</label><input type="date" className="form-control" required value={f.fromDate} data-action="FacultyLeaveView.updateForm" onChange={event => { updateForm('fromDate', event.currentTarget.value) }} /></div>
          <div><label style={{fontSize: "12px", fontWeight: "600"}}>To Date (IST) *</label><input type="date" className="form-control" required value={f.toDate} data-action="FacultyLeaveView.updateForm" onChange={event => { updateForm('toDate', event.currentTarget.value) }} /></div>
        </div>
        {durHtml}
        <div style={{marginTop: "12px"}}>
          <label style={{fontSize: "12px", fontWeight: "600"}}>Reason for Leave *</label>{' '}
          <textarea className="form-control" rows={3} required onInput={event => { state.form.reason = event.currentTarget.value }} defaultValue={f.reason} />
        </div>
        <div style={{display: "flex", justifyContent: "flex-end", marginTop: "16px"}}>
          <button type="submit" className="btn btn-primary" disabled={!state.config}>Submit Leave Application</button>
        </div>
      </form></>);
  }

  function _renderList(list:DocumentFields[],showCancel:boolean) {
    if (!list.length) return (<><div className="card" style={{padding: "24px", textAlign: "center", color: "var(--text-muted)"}}>No leave applications found.</div></>);
    const rows = list.map(a => (<tr key={a.id}>
        <td><strong>{display(a.applicationId || a.id)}</strong><div style={{fontSize: "12px", color: "var(--text-muted)"}}>{display(a.leaveType)} &middot; {display(a.dayMode)}</div></td>
        <td>{display(a.fromDate)} &rarr; {display(a.toDate)}</td>
        <td><strong>{display(a.chargeableDays)}</strong> day(s)</td>
        <td><span className="badge">{display(a.status)}</span></td>
        <td>{display(a.rejectionReason || a.hodRemarks || a.level2Remarks || '—')}</td>
        <td>{showCancel && a.status === 'PENDING_HOD_APPROVAL' ? (<><button type="button" className="btn btn-secondary" style={{fontSize: "12px", padding: "4px 8px"}} data-action="FacultyLeaveView.cancelApp" onClick={() => { cancelApp(display(a.applicationId || a.id)) }}>Cancel</button></>) : '—'}</td>
      </tr>));
    return (<><div className="card" style={{overflowX: "auto"}}><table className="table" style={{width: "100%"}}><thead><tr><th>Application</th><th>Dates</th><th>Chargeable</th><th>Status</th><th>Remarks</th><th>Action</th></tr></thead><tbody>{rows}</tbody></table></div></>);
  }

  function _renderBalance() {
    const cats = (state.balance && state.balance.categories) || {};
    const keys = Object.keys(cats);
    if (!keys.length) return (<><div className="card" style={{padding: "24px", textAlign: "center", color: "var(--text-muted)"}}>No leave balance initialized yet. Admin configures annual entitlements.</div></>);
    const cards = keys.map(k => {
      const c = cats[k];
      return (<div key={k} className="card" style={{padding: "16px"}}><div style={{fontSize: "12px", color: "var(--text-muted)"}}>{display(k)}</div><div style={{fontSize: "22px", fontWeight: "700"}}>{display(c.remaining)} / {display(c.entitlement)}</div><div style={{fontSize: "12px", color: "var(--text-muted)"}}>Used: {display(c.used)}</div></div>);
    });
    return (<><div style={{display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))", gap: "12px"}}>{cards}</div></>);
  }

  function _renderTracking() {
    if (!state.applications.length) return (<><div className="card" style={{padding: "24px", textAlign: "center", color: "var(--text-muted)"}}>No active applications to track.</div></>);
    return state.applications.map(a => {
      const steps = ['PENDING_HOD_APPROVAL', 'PENDING_PRINCIPAL_DEAN_APPROVAL', 'PENDING_FINAL_PROCESSING', 'APPROVED'];
      const curIdx = steps.indexOf(a.status);
      const timeline = steps.map((st, i) => {
        const done = curIdx >= i || a.status === 'APPROVED';
        return (<span key={st} className="badge" style={{background: done ? '#DCFCE7' : '#F1F5F9', color: done ? '#166534' : '#64748B'}}>{i + 1}. {display(st.replace(/_/g, ' '))}</span>);
      });
      return (<div key={a.id} className="card" style={{padding: "16px", marginBottom: "10px"}}><div style={{fontWeight: "600", marginBottom: "8px"}}>{display(a.applicationId || a.id)} &middot; {display(a.leaveType)} ({display(a.fromDate)} &rarr; {display(a.toDate)})</div><div style={{display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center", fontSize: "12px"}}>{timeline.map((step,i)=><span key={steps[i]}>{i>0 && ' → '}{step}</span>)}</div>{a.status === 'REJECTED' ? (<><div style={{marginTop: "8px", color: "#991B1B", fontSize: "12px"}}><strong>Rejected:</strong> {display(a.rejectionReason || '')}</div></>) : ''}</div>);
    });
  }

  function _renderPolicies() {
    const list = state.policies;
    if (!list.length) return (<><div className="card" style={{padding: "24px", textAlign: "center", color: "var(--text-muted)"}}>Leave policies have not been configured by Admin yet.</div></>);
    const rows = list.map(p => (<tr key={p.code}><td><strong>{display(p.code)}</strong></td><td>{display(p.name)}</td><td>{p.isPaid ? 'Paid' : 'Unpaid'}</td><td>{display(p.annualEntitlement)}</td><td>{p.allowHalfDay ? 'Yes' : 'No'}</td><td>{display(p.requireDocument ? 'Always' : (p.requireDocumentAfterDays > 0 ? `≥ ${p.requireDocumentAfterDays} days` : 'Optional'))}</td><td>{display(p.status)}</td></tr>));
    return (<><div className="card" style={{overflowX: "auto"}}><table className="table" style={{width: "100%"}}><thead><tr><th>Code</th><th>Category</th><th>Type</th><th>Annual Quota</th><th>Half-Day</th><th>Document</th><th>Status</th></tr></thead><tbody>{rows}</tbody></table></div></>);
  }
    const user = authService.getCurrentUser();
    if (!user) return (<><div className="card" style={{padding: "24px"}}>Please sign in.</div></>);

    const tabs = [
      { id: 'apply', label: 'Apply for Leave' },
      { id: 'applications', label: 'My Applications' },
      { id: 'balance', label: 'Leave Balance' },
      { id: 'tracking', label: 'Application Tracking' },
      { id: 'history', label: 'Leave History' },
      { id: 'policy', label: 'Leave Policy' }
    ];

    const nav = tabs.map(t => (<button key={t.id} type="button" className={`btn ${state.tab === t.id ? 'btn-primary' : 'btn-secondary'}`} style={{fontSize: "13px"}} data-action="FacultyLeaveView.switchTab" onClick={() => { switchTab(t.id) }}>{display(t.label)}</button>)
    );

    const err = state.error
      ? (<><div className="card" style={{padding: "12px 16px", marginBottom: "14px", borderLeft: "4px solid #DC2626", background: "#FEF2F2", color: "#991B1B"}}>{display(state.error)}</div></>)
      : '';

    const configNotice = !state.config
      ? (<><div className="card" style={{padding: "12px 16px", marginBottom: "14px", borderLeft: "4px solid #D97706", background: "#FFFBEB", color: "#92400E"}}>Configuration required: Institutional working days and leave policies must be configured by Admin before applications can be submitted.</div></>)
      : '';

    let body:React.ReactNode;
    if (state.tab === 'apply') body = _renderApply(user);
    else if (state.tab === 'applications') body = _renderList(state.applications, true);
    else if (state.tab === 'balance') body = _renderBalance();
    else if (state.tab === 'tracking') body = _renderTracking();
    else if (state.tab === 'history') body = _renderList(state.applications.filter(a => ['APPROVED', 'REJECTED', 'CANCELLED'].includes(a.status)), false);
    else if (state.tab === 'policy') body = _renderPolicies();

    return (<><div>
        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "16px"}}>
          <div>
            <h2 style={{margin: "0", fontSize: "20px"}}>Faculty Leave Management</h2>
            <p style={{margin: "4px 0 0", fontSize: "13px", color: "var(--text-muted)"}}>Sequential Workflow: Faculty &rarr; Department HOD &rarr; Principal or Dean &rarr; Final Processing</p>
          </div>
          <button type="button" className="btn btn-secondary" data-action="FacultyLeaveView.loadData" onClick={() => { loadData() }}>Refresh</button>
        </div>
        <div style={{display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "16px"}}>{nav}</div>
        {err}{configNotice}{state.loading ? (<><div className="card" style={{padding: "24px", textAlign: "center"}}>Loading...</div></>) : body}
      </div></>);
  }
