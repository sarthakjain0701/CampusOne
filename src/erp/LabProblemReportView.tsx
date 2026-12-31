import { useRef,useState } from 'react'
import { Icon } from '../ui/Icon'
import { router } from '../routing/router'
declare const uiService:typeof UIService | undefined

export function LabProblemReportView() {
  const pending=useRef(false)
  const [saving,setSaving]=useState(false)
  async function submitReport(event:React.SyntheticEvent<HTMLFormElement>){
    event.preventDefault();
    if (pending.current) return;

    const form = event.currentTarget;
    const formData = new FormData(form);

    const get=(key:string)=>String(formData.get(key) ?? "")
    const payload = {
      laboratoryName: get('laboratoryName'),
      category: get('category'),
      title: get('title'),
      description: get('description'),
      priority: get('priority')
    };

    if (!payload.laboratoryName || !payload.category || !payload.title || !payload.description) {
      if (typeof uiService !== 'undefined') {
        uiService.showToast('Please fill out all required fields.', 'error');
      } else {
        UIService.showToast('Please fill out all required fields.', 'danger');
      }
      return;
    }


    pending.current=true
    setSaving(true)
    try {
      if (typeof LabProblemService === 'undefined') throw new Error("Service not loaded.");
      
      await LabProblemService.createReport(payload);
      
      if (typeof uiService !== 'undefined') {
        uiService.showToast('Problem report submitted successfully.', 'success');
      } else {
        UIService.showToast('Problem report submitted successfully.', 'success');
      }
      
      router.navigateTo('my-lab-reports');
    } catch (err) {
      console.error(err);
      if (typeof uiService !== 'undefined') {
        uiService.showToast((err instanceof Error ? err.message : String(err)) || 'Failed to submit report.', 'error');
      } else {
        UIService.showToast((err instanceof Error ? err.message : String(err)) || 'Failed to submit report.', 'danger');
      }

    } finally {
      pending.current=false
      setSaving(false)
    }
  }
    const categoriesOptions = LabProblemService.CATEGORIES.map(c => (<option key={c.id} value={c.id}>{c.label}</option>));
    const prioritiesOptions = LabProblemService.PRIORITIES.map(p => (<option key={p.id} value={p.id}>{p.label}</option>));

    return (<><div className="page-header" style={{marginBottom: "2rem"}}>
        <h1 style={{fontSize: "1.85rem", fontWeight: "800", color: "var(--color-navy-dark)", marginBottom: "0.25rem"}}>
          Report a Laboratory Problem
        </h1>
        <p style={{color: "var(--color-text-muted)", fontSize: "1rem"}}>
          Submit details about broken equipment, network issues, or maintenance needs.
        </p>
      </div>

      <div className="glass-panel" style={{padding: "2.5rem", maxWidth: "800px", margin: "0 auto"}}>
        <form id="labProblemForm" data-action="LabProblemReportView.submitReport" onSubmit={event => { submitReport(event) }} style={{display: "flex", flexDirection: "column", gap: "1.5rem"}}>
          
          <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "1.5rem"}}>
            
            <div className="form-group">
              <label style={{fontSize: "0.85rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "0.5rem", display: "block"}}>Laboratory / Room <span style={{color: "#DC2626"}}>*</span></label>
              <input type="text" name="laboratoryName" className="form-control" placeholder="e.g., CS Lab 3, Network Lab" required style={{width: "100%", padding: "0.75rem", border: "1px solid var(--color-border-light)", borderRadius: "8px", fontFamily: "'Inter', sans-serif"}} />
            </div>

            
            <div className="form-group">
              <label style={{fontSize: "0.85rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "0.5rem", display: "block"}}>Problem Category <span style={{color: "#DC2626"}}>*</span></label>
              <select name="category" className="form-control" required style={{width: "100%", padding: "0.75rem", border: "1px solid var(--color-border-light)", borderRadius: "8px", background: "white", fontFamily: "'Inter', sans-serif"}}>
                <option value="">Select a category...</option>
                {categoriesOptions}
              </select>
            </div>
          </div>

          
          <div className="form-group">
            <label style={{fontSize: "0.85rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "0.5rem", display: "block"}}>Problem Title <span style={{color: "#DC2626"}}>*</span></label>
            <input type="text" name="title" className="form-control" placeholder="Short description of the issue..." required style={{width: "100%", padding: "0.75rem", border: "1px solid var(--color-border-light)", borderRadius: "8px", fontFamily: "'Inter', sans-serif"}} />
          </div>

          
          <div className="form-group">
            <label style={{fontSize: "0.85rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "0.5rem", display: "block"}}>Priority <span style={{color: "#DC2626"}}>*</span></label>
            <select name="priority" className="form-control" required style={{width: "100%", padding: "0.75rem", border: "1px solid var(--color-border-light)", borderRadius: "8px", background: "white", fontFamily: "'Inter', sans-serif"}}>
              {prioritiesOptions}
            </select>
          </div>

          
          <div className="form-group">
            <label style={{fontSize: "0.85rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "0.5rem", display: "block"}}>Detailed Description <span style={{color: "#DC2626"}}>*</span></label>
            <textarea name="description" className="form-control" rows={5} placeholder="Provide as much detail as possible..." required style={{width: "100%", padding: "0.75rem", border: "1px solid var(--color-border-light)", borderRadius: "8px", fontFamily: "'Inter', sans-serif", resize: "vertical"}}></textarea>
          </div>

          <div style={{display: "flex", justifyContent: "flex-end", gap: "1rem", marginTop: "1rem", paddingTop: "1.5rem", borderTop: "1px solid var(--color-border-light)"}}>
            <button type="button" className="btn-secondary" data-action="router.navigateTo" onClick={() => { router.navigateTo('dashboard') }} style={{padding: "0.75rem 1.5rem"}}>Cancel</button>
            <button type="submit" id="submitReportBtn" disabled={saving} className="btn-primary" style={{padding: "0.75rem 1.5rem", background: "var(--poornima-blue)", display: "flex", alignItems: "center", gap: "0.5rem"}}>
              {saving ? <><Icon name="loader-2" style={{animation:"spin 1s infinite linear"}} /> Submitting...</> : <><Icon name="send" style={{width: "18px", height: "18px"}} />
              Submit Report</>}
            </button>
          </div>
        </form>
      </div>
      
      <style>{"        .form-control:focus { outline: none; border-color: var(--poornima-blue); box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1); }      "}</style></>);
  }

