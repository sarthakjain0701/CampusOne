import { createPortal } from 'react-dom'
import { Icon } from '../ui/Icon'
import { useLabReports } from './useLabReports'
import { router, type Screen } from '../routing/router'

export function MyLabReportsView({screen}:{screen:Screen}){
  const {reports,loading,selectedReport,visible,viewDetails,closeModal}=useLabReports(screen.user.uid)
  function details(report:DocumentFields){

    const statusDetails = LabProblemService.getStatusDetails(report.status);
    const priorityDetails = LabProblemService.getPriorityDetails(report.priority);
    const dateObj = new Date(report.createdAt);
    const dateStr = dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const updateDateObj = new Date(report.updatedAt);
    const updateStr = updateDateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

    // Status timeline
    const allStatuses = ['SUBMITTED', 'ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
    const currentIdx = allStatuses.indexOf(report.status);
    
    const timelineHtml = (<><div style={{display: "flex", justifyContent: "space-between", alignItems: "center", position: "relative", margin: "2rem 0"}}>
      <div style={{position: "absolute", top: "12px", left: "0", right: "0", height: "3px", background: "#E2E8F0", zIndex: "0"}}></div>
      {allStatuses.map((status,idx)=> {
      const isCompleted = idx <= currentIdx;
      const isCurrent = idx === currentIdx;
      const sDet = LabProblemService.getStatusDetails(status);
      
      const bgColor = isCompleted ? sDet.color : '#F1F5F9';
      const fgColor = isCompleted ? 'white' : '#94A3B8';
      const labelColor = isCurrent ? sDet.color : (isCompleted ? '#64748B' : '#CBD5E1');
      const labelWeight = isCurrent ? '800' : '600';
      
      return (<div key={status} style={{display: "flex", flexDirection: "column", alignItems: "center", zIndex: "1", width: "60px"}}>
          <div style={{width: "26px", height: "26px", borderRadius: "50%", background: bgColor, color: fgColor, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 0 0 4px white", border: `2px solid ${isCompleted ? bgColor : '#E2E8F0'}`, transition: "all 0.3s"}}>
            {isCompleted ? (<><Icon name="check" style={{width: "14px", height: "14px"}} /></>) : ''}
          </div>
          <div style={{marginTop: "0.5rem", fontSize: "0.65rem", fontWeight: labelWeight, color: labelColor, textTransform: "uppercase", letterSpacing: "0.5px", textAlign: "center"}}>
            {sDet.label}
          </div>
        </div>);
      })}</div></>);
    return (<><div id="reportDetailModal" style={{display: "flex", position: "fixed", top: "0", left: "0", right: "0", bottom: "0", background: "rgba(15, 23, 42, 0.4)", zIndex: "1000", alignItems: "center", justifyContent: "center", opacity: visible ? 1 : 0, transition: "opacity 0.2s", backdropFilter: "blur(4px)"}}>
        <div className="modal-content" style={{background: "white", width: "95%", maxWidth: "600px", borderRadius: "16px", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)", transform: visible ? 'translateY(0) scale(1)' : 'translateY(10px) scale(0.98)', transition: "transform 0.2s", maxHeight: "90vh", display: "flex", flexDirection: "column"}}>
          
          <div style={{padding: "1.5rem", borderBottom: "1px solid var(--color-border-light)", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#F8FAFC", borderRadius: "16px 16px 0 0"}}>
            <div>
              <h2 style={{fontSize: "1.25rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0"}}>Report Details</h2>
              <p style={{fontSize: "0.8rem", color: "var(--color-text-muted)", margin: "0.25rem 0 0 0"}}>ID: {report.id}</p>
            </div>
            <button data-action="MyLabReportsView.closeModal" onClick={() => { closeModal() }} style={{background: "transparent", border: "none", color: "var(--color-text-light)", cursor: "pointer", padding: "0.5rem", borderRadius: "50%", transition: "background 0.2s"}} onMouseOver={event => { event.currentTarget.style.background='#E2E8F0'; event.currentTarget.style.color='#1E293B'; }} onMouseOut={event => { event.currentTarget.style.background='transparent'; event.currentTarget.style.color='var(--color-text-light)'; }}>
              <Icon name="x" style={{width: "20px", height: "20px"}} />
            </button>
          </div>
          
          <div style={{padding: "1.5rem", overflowY: "auto"}}>
            
            {timelineHtml}

            <div style={{display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1rem", marginBottom: "1.5rem", background: "#F8FAFC", padding: "1.25rem", borderRadius: "12px"}}>
              <div>
                <p style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", margin: "0 0 0.25rem 0"}}>Laboratory / Room</p>
                <p style={{fontSize: "0.95rem", fontWeight: "600", color: "var(--color-navy-dark)", margin: "0"}}>{report.laboratoryName}</p>
              </div>
              <div>
                <p style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", margin: "0 0 0.25rem 0"}}>Category</p>
                <p style={{fontSize: "0.95rem", fontWeight: "600", color: "var(--color-navy-dark)", margin: "0"}}>{LabProblemService.getCategoryLabel(report.category)}</p>
              </div>
              <div>
                <p style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", margin: "0 0 0.25rem 0"}}>Priority</p>
                <span style={{display: "inline-flex", alignItems: "center", gap: "0.25rem", fontSize: "0.85rem", fontWeight: "700", color: priorityDetails.color}}>
                  {priorityDetails.label}
                </span>
              </div>
              <div>
                <p style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", margin: "0 0 0.25rem 0"}}>Status</p>
                <span style={{display: "inline-block", padding: "0.15rem 0.6rem", borderRadius: "999px", fontSize: "0.8rem", fontWeight: "700", background: statusDetails.bg, color: statusDetails.color, border: `1px solid ${statusDetails.color}30`}}>
                  {statusDetails.label}
                </span>
              </div>
            </div>

            <div style={{marginBottom: "1.5rem"}}>
              <p style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", margin: "0 0 0.5rem 0"}}>Problem Title</p>
              <h3 style={{fontSize: "1.15rem", fontWeight: "700", color: "var(--color-navy-dark)", margin: "0"}}>{report.title}</h3>
            </div>

            <div style={{marginBottom: "1.5rem"}}>
              <p style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", margin: "0 0 0.5rem 0"}}>Description</p>
              <div style={{fontSize: "0.9rem", color: "var(--color-text-regular)", lineHeight: "1.6", background: "#F1F5F9", padding: "1rem", borderRadius: "8px", borderLeft: "4px solid var(--poornima-blue)", whiteSpace: "pre-wrap"}}>{report.description}</div>
            </div>

            <div style={{display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--color-text-light)", borderTop: "1px solid var(--color-border-light)", paddingTop: "1rem"}}>
              <div><span style={{fontWeight: "600"}}>Submitted:</span> {dateStr}</div>
              <div><span style={{fontWeight: "600"}}>Last Updated:</span> {updateStr}</div>
            </div>

          </div>
        </div>
      </div></>);

  }
  function table(){
    if(!reports.length)return (<><div style={{padding: "4rem 2rem", textAlign: "center", color: "var(--color-text-muted)"}}>
          <div style={{width: "64px", height: "64px", borderRadius: "50%", background: "#F1F5F9", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem auto", color: "#94A3B8"}}>
            <Icon name="inbox" style={{width: "32px", height: "32px"}} />
          </div>
          <p style={{fontSize: "1.1rem", fontWeight: "600", color: "var(--color-navy-dark)", margin: "0 0 0.5rem 0"}}>No Reports Found</p>
          <p style={{margin: "0 0 1.5rem 0", fontSize: "0.95rem"}}>You haven't submitted any laboratory problem reports yet.</p>
          <button className="btn-primary" data-action="router.navigateTo" onClick={() => { router.navigateTo('lab-problem-report') }} style={{background: "var(--poornima-blue)"}}>Report a Problem</button>
        </div></>);
    return (<><table className="data-table" style={{width: "100%", borderCollapse: "collapse"}}>
        <thead>
          <tr style={{background: "#F8FAFC", borderBottom: "2px solid #E2E8F0"}}>
            <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Problem</th>
            <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Category & Lab</th>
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
                  <div style={{fontSize: "0.75rem", color: "var(--color-text-light)"}}>ID: {report.id}</div>
                </td>
                <td style={{padding: "1rem"}}>
                  <div style={{fontSize: "0.85rem", fontWeight: "600", color: "var(--color-navy-dark)", marginBottom: "0.15rem"}}>{LabProblemService.getCategoryLabel(report.category)}</div>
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
                  <button className="btn-secondary btn-sm" data-action="MyLabReportsView.viewDetails" onClick={() => { viewDetails(report.id) }} style={{display: "inline-flex", alignItems: "center", gap: "0.35rem", fontSize: "0.75rem", padding: "0.4rem 0.75rem"}}>
                    <Icon name="eye" style={{width: "14px", height: "14px"}} /> View
                  </button>
                </td>
              </tr>);
          })}
        </tbody>
      </table></>);

  }

    if (loading) {
      return (<><div className="page-header" style={{marginBottom: "2rem"}}>
          <h1 style={{fontSize: "1.85rem", fontWeight: "800", color: "var(--color-navy-dark)", marginBottom: "0.25rem"}}>My Problem Reports</h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "1rem"}}>View and track the status of your submitted reports.</p>
        </div>
        <div className="glass-panel" style={{padding: "4rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "40px", height: "40px", border: "4px solid var(--glass-border)", borderTopColor: "var(--color-primary)", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
          <p style={{marginTop: "1.5rem", color: "var(--color-text-muted)", fontWeight: "600"}}>Loading reports...</p>
        </div></>);
    }

    

    return (<><div className="page-header" style={{marginBottom: "2rem", display: "flex", justifyContent: "space-between", alignItems: "flex-end"}}>
        <div>
          <h1 style={{fontSize: "1.85rem", fontWeight: "800", color: "var(--color-navy-dark)", marginBottom: "0.25rem"}}>My Problem Reports</h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "1rem"}}>View and track the status of your submitted reports.</p>
        </div>
        <div>
          <button className="btn-primary" data-action="router.navigateTo" onClick={() => { router.navigateTo('lab-problem-report') }} style={{display: "flex", alignItems: "center", gap: "0.5rem", background: "var(--poornima-blue)"}}>
            <Icon name="plus-circle" style={{width: "18px", height: "18px"}} />
            Report Problem
          </button>
        </div>
      </div>

      <div className="glass-panel" style={{padding: "0", overflow: "hidden", borderRadius: "12px", boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05)"}}>
        <div id="myReportsTableContainer" style={{width: "100%", overflowX: "auto"}}>
          {table()}
          {selectedReport && createPortal(<div id="reportDetailModalContainer">{details(selectedReport)}</div>,document.body)}
        </div>
      </div></>);
}
