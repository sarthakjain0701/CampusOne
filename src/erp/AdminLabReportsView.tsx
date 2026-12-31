import { createPortal } from 'react-dom'
import { Icon } from '../ui/Icon'
import { useLabReports } from './useLabReports'
import { useRef } from 'react'
declare const uiService:typeof UIService|undefined

export function AdminLabReportsView(){
  const {reports,loading,selectedReport,visible,viewDetails,closeModal,active}=useLabReports()
  const updating=useRef(false)
  function updateStatus(newStatus:string){
    if (updating.current || !selectedReport) return;
    UIService.showConfirm(
      'Confirm Status Change',
      `Are you sure you want to change the status to ${newStatus}?`,
      () => { void performStatusUpdate(newStatus) }
    );
  }
  async function performStatusUpdate(newStatus:string){
    if (updating.current || !selectedReport) return;

    updating.current = true;
    const user=authService.getCurrentUser()
    if(!user){ updating.current = false; return }
    
    try {
      await LabProblemService.updateReportStatus(selectedReport.id, newStatus, user.uid, user.role);
      
      if(!active.current)return
      // Send notification to the reporter
      if (typeof notificationService !== 'undefined') {
        let msg = '';
        if (newStatus === 'ACKNOWLEDGED') msg = `Your ${LabProblemService.getCategoryLabel(selectedReport.category)} report has been acknowledged.`;
        else if (newStatus === 'IN_PROGRESS') msg = `Work is now in progress for your ${LabProblemService.getCategoryLabel(selectedReport.category)} issue.`;
        else if (newStatus === 'RESOLVED') msg = `Your ${LabProblemService.getCategoryLabel(selectedReport.category)} issue has been marked resolved.`;
        else if (newStatus === 'CLOSED') msg = `Your ${LabProblemService.getCategoryLabel(selectedReport.category)} report has been closed.`;

        if (msg) {
          // Preserve the positional call used by the original lab controller.
          Reflect.apply(notificationService.createNotification, notificationService, [
            selectedReport.reportedByUid,
            `Problem Report Update`,
            msg,
            'MEDIUM',
            'my-lab-reports'
          ]);
        }
      }

      if (typeof uiService !== 'undefined') {
        uiService.showToast('Status updated successfully.', 'success');
      }
      
      closeModal();
    } catch (err) {
      console.error(err);
      if (typeof uiService !== 'undefined') {
        uiService.showToast((err instanceof Error?err.message:String(err)) || 'Failed to update status.', 'error');
      } else {
        UIService.showToast((err instanceof Error?err.message:String(err)) || 'Failed to update status.', 'danger');
      }
    } finally {
      updating.current = false;
    }
  }
  function details(report:DocumentFields){

    const statusDetails = LabProblemService.getStatusDetails(report.status);
    const priorityDetails = LabProblemService.getPriorityDetails(report.priority);
    const dateObj = new Date(report.createdAt);
    const dateStr = dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    
    // Status action buttons
    let actionButtons:React.ReactNode;
    const s = report.status;
    
    if (s === 'SUBMITTED') {
      actionButtons = (<><button className="btn-primary" data-action="AdminLabReportsView.updateStatus" onClick={() => { updateStatus('ACKNOWLEDGED') }} style={{background: "#06B6D4"}}>Acknowledge</button></>);
    } else if (s === 'ACKNOWLEDGED') {
      actionButtons = (<><button className="btn-primary" data-action="AdminLabReportsView.updateStatus" onClick={() => { updateStatus('IN_PROGRESS') }} style={{background: "#EA580C"}}>Start Work</button></>);
    } else if (s === 'IN_PROGRESS') {
      actionButtons = (<><button className="btn-primary" data-action="AdminLabReportsView.updateStatus" onClick={() => { updateStatus('RESOLVED') }} style={{background: "#16A34A"}}>Mark Resolved</button></>);
    } else if (s === 'RESOLVED') {
      actionButtons = (<><button className="btn-secondary" data-action="AdminLabReportsView.updateStatus" onClick={() => { updateStatus('CLOSED') }}>Close Ticket</button></>);
    }

    return (<><div id="adminReportDetailModal" style={{display: "flex", position: "fixed", top: "0", left: "0", right: "0", bottom: "0", background: "rgba(15, 23, 42, 0.4)", zIndex: "1000", alignItems: "center", justifyContent: "center", opacity: visible ? 1 : 0, transition: "opacity 0.2s", backdropFilter: "blur(4px)"}}>
        <div className="modal-content" style={{background: "white", width: "95%", maxWidth: "650px", borderRadius: "16px", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1)", transform: visible ? 'translateY(0) scale(1)' : 'translateY(10px) scale(0.98)', transition: "transform 0.2s", maxHeight: "90vh", display: "flex", flexDirection: "column"}}>
          
          <div style={{padding: "1.5rem", borderBottom: "1px solid var(--color-border-light)", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#F8FAFC", borderRadius: "16px 16px 0 0"}}>
            <div>
              <h2 style={{fontSize: "1.25rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0"}}>Manage Report</h2>
              <p style={{fontSize: "0.8rem", color: "var(--color-text-muted)", margin: "0.25rem 0 0 0"}}>ID: {report.id}</p>
            </div>
            <button data-action="AdminLabReportsView.closeModal" onClick={() => { closeModal() }} style={{background: "transparent", border: "none", color: "var(--color-text-light)", cursor: "pointer", padding: "0.5rem", borderRadius: "50%"}}>
              <Icon name="x" style={{width: "20px", height: "20px"}} />
            </button>
          </div>
          
          <div style={{padding: "1.5rem", overflowY: "auto"}}>
            
            <div style={{display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1rem", marginBottom: "1.5rem", background: "#F8FAFC", padding: "1.25rem", borderRadius: "12px", border: "1px solid var(--color-border-light)"}}>
              <div>
                <p style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", margin: "0 0 0.25rem 0"}}>Reported By</p>
                <p style={{fontSize: "0.95rem", fontWeight: "600", color: "var(--color-navy-dark)", margin: "0"}}>{report.reportedByName}</p>
                <p style={{fontSize: "0.75rem", color: "var(--color-text-light)", margin: "0"}}>{report.reportedByEmail}</p>
              </div>
              <div>
                <p style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", margin: "0 0 0.25rem 0"}}>Laboratory / Room</p>
                <p style={{fontSize: "0.95rem", fontWeight: "600", color: "var(--color-navy-dark)", margin: "0"}}>{report.laboratoryName}</p>
              </div>
              <div style={{marginTop: "0.5rem"}}>
                <p style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", margin: "0 0 0.25rem 0"}}>Category</p>
                <p style={{fontSize: "0.95rem", fontWeight: "600", color: "var(--color-navy-dark)", margin: "0"}}>{LabProblemService.getCategoryLabel(report.category)}</p>
              </div>
              <div style={{marginTop: "0.5rem"}}>
                <p style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", margin: "0 0 0.25rem 0"}}>Priority & Status</p>
                <div style={{display: "flex", gap: "0.5rem", alignItems: "center"}}>
                  <span style={{fontSize: "0.8rem", fontWeight: "700", color: priorityDetails.color}}>{priorityDetails.label}</span>
                  <span style={{color: "#CBD5E1"}}>|</span>
                  <span style={{padding: "0.15rem 0.5rem", borderRadius: "4px", fontSize: "0.75rem", fontWeight: "700", background: statusDetails.bg, color: statusDetails.color}}>
                    {statusDetails.label}
                  </span>
                </div>
              </div>
            </div>

            <div style={{marginBottom: "1.5rem"}}>
              <p style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", margin: "0 0 0.5rem 0"}}>Problem Title</p>
              <h3 style={{fontSize: "1.15rem", fontWeight: "700", color: "var(--color-navy-dark)", margin: "0"}}>{report.title}</h3>
            </div>

            <div style={{marginBottom: "1.5rem"}}>
              <p style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", margin: "0 0 0.5rem 0"}}>Description</p>
              <div style={{fontSize: "0.9rem", color: "var(--color-text-regular)", lineHeight: "1.6", background: "#F1F5F9", padding: "1rem", borderRadius: "8px", borderLeft: `4px solid ${priorityDetails.color}`, whiteSpace: "pre-wrap"}}>{report.description}</div>
            </div>

          </div>

          <div style={{padding: "1.25rem 1.5rem", borderTop: "1px solid var(--color-border-light)", background: "#F8FAFC", borderRadius: "0 0 16px 16px", display: "flex", justifyContent: "space-between", alignItems: "center"}}>
            <div style={{fontSize: "0.75rem", color: "var(--color-text-light)"}}>
              Submitted: {dateStr}
            </div>
            <div style={{display: "flex", gap: "0.75rem"}}>
              {actionButtons}
            </div>
          </div>
        </div>
      </div></>);
  }
  function table(){
    if(!reports.length)return (<><div style={{padding: "4rem 2rem", textAlign: "center", color: "var(--color-text-muted)"}}>
          <div style={{width: "64px", height: "64px", borderRadius: "50%", background: "#F1F5F9", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem auto", color: "#94A3B8"}}>
            <Icon name="check-circle" style={{width: "32px", height: "32px"}} />
          </div>
          <p style={{fontSize: "1.1rem", fontWeight: "600", color: "var(--color-navy-dark)", margin: "0 0 0.5rem 0"}}>All Clear!</p>
          <p style={{margin: "0", fontSize: "0.95rem"}}>There are no laboratory problems reported.</p>
        </div></>);
    return (<><table className="data-table" style={{width: "100%", borderCollapse: "collapse"}}>
        <thead>
          <tr style={{background: "#F8FAFC", borderBottom: "2px solid #E2E8F0"}}>
            <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Problem</th>
            <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Reporter & Lab</th>
            <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Priority</th>
            <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Status</th>
            <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Date</th>
            <th style={{padding: "1rem", textAlign: "right", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Action</th>
          </tr>
        </thead>
        <tbody>
          {reports.map(report => {
            const statusDetails = LabProblemService.getStatusDetails(report.status);
            const priorityDetails = LabProblemService.getPriorityDetails(report.priority);
            const dateObj = new Date(report.createdAt);
            const dateStr = dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
            
            return (<tr key={report.id} style={{borderBottom: "1px solid var(--color-border-light)", transition: "background 0.2s"}} onMouseOver={event => { event.currentTarget.style.background='#F8FAFC' }} onMouseOut={event => { event.currentTarget.style.background='transparent' }}>
                <td style={{padding: "1rem"}}>
                  <div style={{fontSize: "0.95rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "0.15rem"}}>{report.title}</div>
                  <div style={{fontSize: "0.75rem", color: "var(--color-text-light)"}}>{LabProblemService.getCategoryLabel(report.category)}</div>
                </td>
                <td style={{padding: "1rem"}}>
                  <div style={{fontSize: "0.85rem", fontWeight: "600", color: "var(--color-navy-dark)", marginBottom: "0.15rem"}}>{report.reportedByName}</div>
                  <div style={{fontSize: "0.75rem", color: "var(--color-text-muted)"}}>{report.laboratoryName}</div>
                </td>
                <td style={{padding: "1rem"}}>
                  <span style={{display: "inline-flex", alignItems: "center", gap: "0.25rem", fontSize: "0.75rem", fontWeight: "700", color: priorityDetails.color}}>
                    {report.priority === 'URGENT' || report.priority === 'HIGH' ? (<><Icon name="alert-triangle" style={{width: "14px", height: "14px"}} /></>) : ''}
                    {priorityDetails.label}
                  </span>
                </td>
                <td style={{padding: "1rem"}}>
                  <span style={{display: "inline-block", padding: "0.25rem 0.75rem", borderRadius: "999px", fontSize: "0.75rem", fontWeight: "700", background: statusDetails.bg, color: statusDetails.color, border: `1px solid ${statusDetails.color}30`}}>
                    {statusDetails.label}
                  </span>
                </td>
                <td style={{padding: "1rem", fontSize: "0.85rem", color: "var(--color-text-muted)"}}>{dateStr}</td>
                <td style={{padding: "1rem", textAlign: "right"}}>
                  <button className="btn-secondary btn-sm" data-action="AdminLabReportsView.viewDetails" onClick={() => { viewDetails(report.id) }} style={{display: "inline-flex", alignItems: "center", gap: "0.35rem", fontSize: "0.75rem", padding: "0.4rem 0.75rem"}}>
                    Manage <Icon name="chevron-right" style={{width: "14px", height: "14px"}} />
                  </button>
                </td>
              </tr>);
          })}
        </tbody>
      </table></>);

  }

    if (loading) {
      return (<><div className="page-header" style={{marginBottom: "2rem"}}>
          <h1 style={{fontSize: "1.85rem", fontWeight: "800", color: "var(--color-navy-dark)", marginBottom: "0.25rem"}}>Lab Problem Reports</h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "1rem"}}>Manage and update laboratory maintenance tickets.</p>
        </div>
        <div className="glass-panel" style={{padding: "4rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "40px", height: "40px", border: "4px solid var(--glass-border)", borderTopColor: "var(--color-primary)", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
        </div></>);
    }

    

    return (<><div className="page-header" style={{marginBottom: "2rem"}}>
        <h1 style={{fontSize: "1.85rem", fontWeight: "800", color: "var(--color-navy-dark)", marginBottom: "0.25rem"}}>Lab Problem Reports</h1>
        <p style={{color: "var(--color-text-muted)", fontSize: "1rem"}}>Manage and update laboratory maintenance tickets.</p>
      </div>

      <div className="glass-panel" style={{padding: "0", overflow: "hidden", borderRadius: "12px", boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05)"}}>
        <div id="adminReportsTableContainer" style={{width: "100%", overflowX: "auto"}}>
          {table()}
          {selectedReport && createPortal(<div id="adminReportDetailModalContainer">{details(selectedReport)}</div>,document.body)}
        </div>
      </div></>);
}
