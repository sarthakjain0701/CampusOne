import { useLayoutEffect, useReducer, useState } from 'react'
import { Icon } from '../ui/Icon'
import { router, type Screen } from '../routing/router'

export function LaboratoryView({screen}:{screen:Screen}) {
  const [,refresh]=useReducer(n=>n+1,0)
  const [state]=useState(()=>({
    loading:true,active:false,myLabs:[] as DocumentFields[],selectedLab:undefined as DocumentFields|undefined,
    equipment:[] as DocumentFields[],maintenance:[] as DocumentFields[],instructions:[] as DocumentFields[]
  }))
  useLayoutEffect(()=>{
    state.active=true
    let cancelled=false
    queueMicrotask(()=>{if (!cancelled) void load()})
    return ()=>{cancelled=true;state.active=false}
  },[state])
  async function load(){
    try {
      const user = screen.user;
      // A. My Laboratories
      state.myLabs = await window.LaboratoryService.getMyLaboratories(user.uid);
      
      if (state.myLabs.length > 0) {
        await selectLab(state.myLabs[0].id);
      } else {
        state.loading = false;
        if(state.active)refresh()
      }
    } catch (err) {
      console.error("Failed to load laboratories:", err);
      state.loading = false;
      if(state.active)UIService.showToast("Failed to load laboratory data", "error");
      if(state.active)refresh()
    }

  }
  async function selectLab(labId:string){
    if(!state.active)return
    state.loading = true;
    if(state.active)refresh()

    try {
      state.selectedLab = state.myLabs.find(l => l.id === labId);
      
      if(!state.selectedLab)return
      const [equip, inst, maint] = await Promise.all([
        window.LaboratoryService.getLabEquipment(labId),
        window.LaboratoryService.getLabInstructions(labId),
        window.LaboratoryService.getMaintenanceReports(state.selectedLab.name || state.selectedLab.roomNumber)
      ]);

      state.equipment = equip;
      state.instructions = inst;
      state.maintenance = maint;
      
    } catch (err) {
      console.error("Failed to load lab details:", err);
      if(state.active)UIService.showToast("Failed to load lab details", "error");
    } finally {
      state.loading = false;
      if(state.active)refresh()
    }

  }
  function renderLabDetails(){
    if (!state.selectedLab) return '';
    return (<><div className="glass-panel" style={{padding: "1.5rem", display: "flex", justifyContent: "space-between", alignItems: "center"}}>
        <div>
          <h2 style={{fontSize: "1.5rem", fontWeight: "700", color: "var(--text-primary)", marginBottom: "0.25rem"}}>
            {state.selectedLab.name || state.selectedLab.roomNumber || 'Unknown Lab'}
          </h2>
          <p style={{color: "var(--text-muted)", fontSize: "0.9rem", margin: "0"}}>
            {state.selectedLab.department || 'General'} Department
            {state.selectedLab.roomNumber ? `• Room ${state.selectedLab.roomNumber}` : ''}
            {state.selectedLab.capacity ? `• Capacity: ${state.selectedLab.capacity}` : ''}
          </p>
        </div>
      </div></>);

  }
  function renderStatusBadge(status:string){
    const s = (status || 'Available').toUpperCase();
    let bg = '#F3F4F6', color = '#4B5563';
    
    if (s === 'AVAILABLE') {
      bg = 'var(--color-success-bg)'; color = 'var(--color-success)';
    } else if (s === 'IN USE' || s === 'IN_USE') {
      bg = 'var(--color-warning-bg)'; color = 'var(--color-warning)';
    } else if (s === 'UNDER MAINTENANCE' || s === 'MAINTENANCE') {
      bg = '#FFF7ED'; color = '#EA580C';
    } else if (s === 'DAMAGED') {
      bg = 'var(--color-danger-bg)'; color = 'var(--color-danger)';
    }

    return (<><span style={{fontSize: "0.7rem", fontWeight: "700", padding: "2px 6px", borderRadius: "4px", background: bg, color: color, letterSpacing: "0.5px"}}>{s}</span></>);

  }
    if (state.loading) {
      return (<><div className="page-header">
          <h1 className="page-title">Laboratory Management</h1>
          <p className="text-muted">Loading laboratory data...</p>
        </div>
        <div className="glass-panel" style={{padding: "4rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "40px", height: "40px", border: "4px solid var(--glass-border)", borderTopColor: "var(--role-primary)", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
          <p style={{marginTop: "1.5rem", color: "var(--text-muted)", fontWeight: "600"}}>Loading...</p>
        </div></>);
    }

    if (state.myLabs.length === 0) {
      return (<><div className="page-header">
          <h1 className="page-title">Laboratory Management</h1>
          <p className="text-muted">Manage your assigned laboratories</p>
        </div>
        <div className="glass-panel" style={{padding: "3rem", textAlign: "center"}}>
          <Icon name="building" style={{width: "48px", height: "48px", color: "var(--text-muted)", marginBottom: "1rem"}} />
          <h3 style={{marginBottom: "0.5rem", color: "var(--text-primary)"}}>No Laboratories Assigned</h3>
          <p style={{color: "var(--text-muted)"}}>You currently have no laboratories assigned to you in the system.</p>
        </div></>);
    }

    return (<><div className="page-header">
        <h1 className="page-title">Laboratory Management</h1>
        <p className="text-muted">Manage equipment, maintenance, and instructions</p>
      </div>

      <div className="lab-grid" style={{display: "grid", gridTemplateColumns: "280px 1fr", gap: "1.5rem"}}>
        
        
        <div>
          <div className="glass-panel" style={{padding: "1rem"}}>
            <h3 style={{fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.5px", color: "var(--text-muted)", marginBottom: "1rem"}}>My Laboratories</h3>
            <div style={{display: "flex", flexDirection: "column", gap: "0.5rem"}}>
              {state.myLabs.map(lab => (<button key={lab.id} 
                  data-action="LaboratoryView.selectLab" onClick={() => { selectLab(lab.id) }}
                  style={{textAlign: "left", padding: "0.75rem 1rem", borderRadius: "8px", border: `1px solid ${state.selectedLab?.id === lab.id ? 'var(--role-primary)' : 'transparent'}`, background: state.selectedLab?.id === lab.id ? 'var(--page-background)' : 'transparent', color: state.selectedLab?.id === lab.id ? 'var(--role-primary)' : 'var(--text-primary)', fontWeight: state.selectedLab?.id === lab.id ? '600' : '400', cursor: "pointer", transition: "all 0.2s"}}
                >
                  <div style={{fontSize: "0.95rem"}}>{lab.name || lab.roomNumber}</div>
                  <div style={{fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "2px"}}>{lab.department || 'General'}</div>
                </button>))}
            </div>
          </div>
        </div>

        
        <div>
          {renderLabDetails()}
          
          <div className="lab-grid" style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem", marginTop: "1.5rem"}}>
            
            <div className="glass-panel" style={{padding: "1.5rem"}}>
              <h3 style={{marginBottom: "1rem", color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "0.5rem"}}>
                <Icon name="cpu" style={{width: "18px", height: "18px", color: "var(--role-primary)"}} />
                Equipment Status
              </h3>
              {state.equipment.length === 0 ? (<><p style={{color: "var(--text-muted)", fontSize: "0.9rem"}}>No equipment recorded for this laboratory.</p></>) : (<><div style={{display: "flex", flexDirection: "column", gap: "0.75rem"}}>
                  {state.equipment.map(eq => (<div key={eq.id} style={{display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem", border: "1px solid var(--border-color)", borderRadius: "8px"}}>
                      <div>
                        <div style={{fontWeight: "600", fontSize: "0.9rem"}}>{eq.name}</div>
                        <div style={{fontSize: "0.75rem", color: "var(--text-muted)"}}>ID: {eq.identificationNumber || 'N/A'} • Qty: {eq.quantity || 1}</div>
                      </div>
                      {renderStatusBadge(eq.status)}
                    </div>))}
                </div></>)}
            </div>

            
            <div className="glass-panel" style={{padding: "1.5rem"}}>
              <h3 style={{marginBottom: "1rem", color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "0.5rem"}}>
                <Icon name="wrench" style={{width: "18px", height: "18px", color: "var(--role-primary)"}} />
                Recent Maintenance
              </h3>
              {state.maintenance.length === 0 ? (<><p style={{color: "var(--text-muted)", fontSize: "0.9rem"}}>No maintenance reports found.</p></>) : (<><div style={{display: "flex", flexDirection: "column", gap: "0.75rem"}}>
                  {state.maintenance.slice(0, 5).map(m => (<div key={m.id} style={{display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem", background: "var(--page-background)", borderRadius: "8px"}}>
                      <div>
                        <div style={{fontWeight: "600", fontSize: "0.85rem"}}>{m.title}</div>
                        <div style={{fontSize: "0.75rem", color: "var(--text-muted)"}}>{m.category}</div>
                      </div>
                      <span style={{fontSize: "0.75rem", padding: "2px 6px", borderRadius: "4px", background: m.status === 'RESOLVED' ? 'var(--color-success-bg)' : 'var(--color-warning-bg)', color: m.status === 'RESOLVED' ? 'var(--color-success)' : 'var(--color-warning)'}}>{m.status}</span>
                    </div>))}
                </div>
                {state.maintenance.length > 5 ? (<><div style={{textAlign: "center", marginTop: "1rem"}}><button className="btn-secondary btn-sm" data-action="router.navigateTo" onClick={() => { router.navigateTo('my-lab-reports') }}>View All Reports</button></div></>) : ''}</>)}
            </div>
          </div>

          
          <div className="glass-panel" style={{padding: "1.5rem", marginTop: "1.5rem"}}>
            <h3 style={{marginBottom: "1rem", color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "0.5rem"}}>
              <Icon name="clipboard-list" style={{width: "18px", height: "18px", color: "var(--role-primary)"}} />
              Lab Instructions & Safety
            </h3>
            {state.instructions.length === 0 ? (<><p style={{color: "var(--text-muted)", fontSize: "0.9rem"}}>No special instructions posted.</p></>) : (<><ul style={{paddingLeft: "1.5rem", color: "var(--text-main)", fontSize: "0.95rem", lineHeight: "1.6"}}>
                {state.instructions.map(inst => (<li key={inst.id} style={{marginBottom: "0.5rem"}}>
                    <strong>{inst.title}:</strong> {inst.content}
                  </li>))}
              </ul></>)}
          </div>

        </div>
      </div></>);

}
