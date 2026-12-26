import { useLayoutEffect, useReducer, useState } from 'react'
const display=(value:unknown)=>String(value ?? '')

export function LeaveApprovalView() {
  const [,refresh]=useReducer(n=>n+1,0)
  const [state]=useState(()=>({
    active:false,
    pending:new Set<string>(),

    loading: false,
    error: null as string|null,
    hodQueue: [] as DocumentFields[],
    level2Queue: [] as DocumentFields[],
    roles: [] as DocumentFields[],
    remarksMap: {} as Record<string,string>
  }))
  useLayoutEffect(()=>{
    state.active=true
    let cancelled=false
    Object.assign(window,{LeaveApprovalView:{state,loadData}})
    queueMicrotask(()=>{if(!cancelled)void loadData()})
    return ()=>{
      state.active=false
      cancelled=true
      Reflect.deleteProperty(window,'LeaveApprovalView')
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
      const res = await window.LeaveService.getApprovalQueueForUser();
      state.hodQueue = res.hodQueue || [];
      state.level2Queue = res.level2Queue || [];
      state.roles = res.roles || [];
    } catch (err) {
      state.error = (err instanceof Error ? err.message : String(err)) || 'Failed to load approval queue.';
    } finally {
      state.loading = false;
      redraw();
    }
  }


  async function actHod(appId:string,decision:string) {
    if(!state.active || state.pending.has(appId))return
    state.pending.add(appId)
    state.error = null;
    try {
      const remarks = state.remarksMap[appId] || '';
      await window.LeaveService.processHodDecision(appId, decision, remarks);
      if (state.active && window.UIService) UIService.showToast(`HOD decision recorded (${decision}).`, 'success');
      await loadData();
    } catch (err) {
      state.error = (err instanceof Error ? err.message : String(err)) || 'Decision failed.';
      redraw();
    } finally {
      state.pending.delete(appId)
    }
  }

  async function actLevel2(appId:string,decision:string) {
    if(!state.active || state.pending.has(appId))return
    state.pending.add(appId)
    state.error = null;
    try {
      const remarks = state.remarksMap[appId] || '';
      const desig = state.roles.some(r => r.type === 'PRINCIPAL') ? 'PRINCIPAL' : 'DEAN';
      await window.LeaveService.processLevel2Decision(appId, decision, remarks, desig);
      if (state.active && window.UIService) UIService.showToast(`${desig} decision recorded (${decision}).`, 'success');
      await loadData();
    } catch (err) {
      state.error = (err instanceof Error ? err.message : String(err)) || 'Decision failed.';
      redraw();
    } finally {
      state.pending.delete(appId)
    }
  }


    const err = state.error
      ? (<><div className="card" style={{padding: "12px 16px", marginBottom: "14px", borderLeft: "4px solid #DC2626", background: "#FEF2F2", color: "#991B1B"}}>{display(state.error)}</div></>)
      : '';

    const hasRoles = state.roles.length > 0;
    if (!state.loading && !hasRoles) {
      return (<><div className="card" style={{padding: "28px", textAlign: "center"}}>
          <h3 style={{margin: "0 0 6px"}}>No Active Leave Approver Designation</h3>
          <p style={{margin: "0", color: "var(--text-muted)", fontSize: "13px"}}>Your account has no active HOD, Alternate HOD, Principal, or Dean assignment configured by Admin.</p>
        </div></>);
    }

    const renderCards = (items:DocumentFields[], handlerName:(id:string, decision:string)=>void) => items.length === 0
      ? (<><div className="card" style={{padding: "18px", color: "var(--text-muted)", fontSize: "13px"}}>No pending applications in this queue.</div></>)
      : items.map(a => (<div key={a.id} className="card" style={{padding: "16px", marginBottom: "12px"}}>
            <div style={{display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px"}}>
              <div><strong>{display(a.applicantName || a.applicantEmail)}</strong> &middot; {display(a.department)} &middot; <span className="badge">{display(a.leaveType)}</span></div>
              <div style={{fontSize: "12px", color: "var(--text-muted)"}}>{display(a.fromDate)} &rarr; {display(a.toDate)} ({display(a.chargeableDays)} day(s))</div>
            </div>
            <div style={{fontSize: "13px", margin: "8px 0"}}>{display(a.reason)}</div>
            <input className="form-control" style={{marginBottom: "10px"}} placeholder="Remarks (mandatory for rejection)" defaultValue={display(state.remarksMap[a.id] || '')} onInput={event => { state.remarksMap[display(a.id)] = event.currentTarget.value }} />
            <div style={{display: "flex", gap: "8px", justifyContent: "flex-end"}}>
              <button type="button" className="btn btn-secondary" style={{color: "#991B1B"}} data-action="handlerName" onClick={() => { handlerName(display(a.id), 'REJECT') }}>Reject</button>
              <button type="button" className="btn btn-primary" data-action="handlerName" onClick={() => { handlerName(display(a.id), 'APPROVE') }}>Approve &amp; Forward</button>
            </div>
          </div>));

    return (<><div>
        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px"}}>
          <h2 style={{margin: "0", fontSize: "20px"}}>Leave Approvals</h2>
          <button type="button" className="btn btn-secondary" data-action="LeaveApprovalView.loadData" onClick={() => { loadData() }}>Refresh</button>
        </div>
        {err}
        {state.loading ? (<><div className="card" style={{padding: "24px", textAlign: "center"}}>Loading...</div></>) : (<><h3 style={{margin: "12px 0 8px", fontSize: "16px"}}>Department Leave Applications (HOD Stage)</h3>
          {renderCards(state.hodQueue, actHod)}
          <h3 style={{margin: "20px 0 8px", fontSize: "16px"}}>Principal / Dean Approvals (Level 2 — First Valid Decision Wins)</h3>
          {renderCards(state.level2Queue, actLevel2)}</>)}
      </div></>);
  }
