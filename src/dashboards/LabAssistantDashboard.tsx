import { DashboardLoading, ReportCard } from '../ui/DashboardWidgets'
import { router } from '../routing/router'
import { Icon } from '../ui/Icon'
import { DashboardData, useDashboard, type DashboardProps, type User } from './session'

export class LabAssistantData extends DashboardData {
  loading = true
  private started = false
  myReports: Awaited<ReturnType<typeof LabProblemService.getReportsByUser>> = []

  async load(user: User) {
    if (this.started) return
    this.started = true
    try {
      if (typeof LabProblemService !== 'undefined') {
        this.myReports = await LabProblemService.getReportsByUser(user.uid)
      }
    } catch (err) {
      console.error('Failed to load dashboard data:',err)
    } finally {
      this.loading = false
      this.refresh()
    }
  }
}

export function LabAssistantDashboard({screen,data}: DashboardProps & {data:LabAssistantData}) {
  useDashboard(data,screen)
  const {user} = screen
  if (data.loading) return <DashboardLoading name={user.name} description="Lab Assistant Portal — Loading your dashboard..." />
  const openProblems = data.myReports.filter(r => r.status === 'SUBMITTED' || r.status === 'ACKNOWLEDGED').length;
    const highPriority = data.myReports.filter(r => r.priority === 'HIGH' || r.priority === 'URGENT').length;
    const inProgress = data.myReports.filter(r => r.status === 'IN_PROGRESS').length;
    const resolved = data.myReports.filter(r => r.status === 'RESOLVED' || r.status === 'CLOSED').length;

    const recentReports = data.myReports.slice(0, 5);

    return (<><div className="page-header" style={{marginBottom: "2rem", display: "flex", justifyContent: "space-between", alignItems: "flex-end"}}>
        <div>
          <h1 style={{fontSize: "1.85rem", fontWeight: "800", color: "var(--color-navy-dark)", marginBottom: "0.25rem"}}>
            Welcome, {user.name}! 👋
          </h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "1rem"}}>
            Lab Assistant Portal
          </p>
        </div>
        <div>
          <button className="btn-primary" onClick={() => { router.navigateTo('lab-problem-report') }} style={{display: "flex", alignItems: "center", gap: "0.5rem", background: "var(--poornima-blue)"}}>
            <Icon name="plus-circle" style={{width: "18px", height: "18px"}} />
            Report Problem
          </button>
        </div>
      </div>


      <div className="dashboard-grid" style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "1.5rem", marginBottom: "2rem"}}>

        <ReportCard label="Open Problems" value={openProblems} icon="alert-circle" color="#2563EB" background="#EFF6FF" />
        <ReportCard label="High Priority" value={highPriority} icon="flame" color="#DC2626" background="#FEF2F2" />
        <ReportCard label="In Progress" value={inProgress} icon="wrench" color="#EA580C" background="#FFF7ED" />
        <ReportCard label="Resolved" value={resolved} icon="check-circle-2" color="#16A34A" background="#F0FDF4" />

      </div>
      <div className="glass-panel" style={{padding: "1.5rem", marginBottom: "2rem"}}>
        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem", paddingBottom: "1rem", borderBottom: "1px solid var(--color-border-light)"}}>
          <h2 style={{fontSize: "1.25rem", fontWeight: "700", color: "var(--color-navy-dark)", margin: "0", display: "flex", alignItems: "center", gap: "0.5rem"}}>
            <Icon name="clock" style={{width: "20px", height: "20px", color: "var(--color-primary)"}} />
            Recent Problem Reports
          </h2>
          <button className="btn-secondary btn-sm" onClick={() => { router.navigateTo('my-lab-reports') }}>View All</button>
        </div>

        <div className="table-container" style={{overflowX: "auto"}}>
          <table className="data-table" style={{width: "100%", borderCollapse: "collapse"}}>
            <thead>
              <tr style={{background: "#F8FAFC", borderBottom: "2px solid #E2E8F0"}}>
                <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Problem</th>
                <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Category</th>
                <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Lab</th>
                <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Priority</th>
                <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Status</th>
                <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Date</th>
              </tr>
            </thead>
            <tbody>
              {recentReports.length > 0 ? recentReports.map(report => {
                const statusDetails = LabProblemService.getStatusDetails(report.status);
                const priorityDetails = LabProblemService.getPriorityDetails(report.priority);
                const dateObj = new Date(report.createdAt);
                const dateStr = dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

                return (<tr key={report.id} style={{borderBottom: "1px solid var(--color-border-light)", transition: "background 0.2s"}} onMouseOver={event => { event.currentTarget.style.background='#F8FAFC' }} onMouseOut={event => { event.currentTarget.style.background='transparent' }}>
                    <td style={{padding: "1rem", fontSize: "0.9rem", fontWeight: "600", color: "var(--color-navy-dark)"}}>{report.title}</td>
                    <td style={{padding: "1rem", fontSize: "0.85rem", color: "var(--color-text-regular)"}}>{LabProblemService.getCategoryLabel(report.category)}</td>
                    <td style={{padding: "1rem", fontSize: "0.85rem", color: "var(--color-text-regular)"}}>{report.laboratoryName}</td>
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
                  </tr>);
              }) : (<><tr>
                  <td colSpan={6} style={{padding: "3rem 1rem", textAlign: "center", color: "var(--color-text-muted)"}}>
                    <div style={{display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem"}}>
                      <div style={{width: "48px", height: "48px", borderRadius: "50%", background: "#F1F5F9", display: "flex", alignItems: "center", justifyContent: "center", color: "#94A3B8"}}>
                        <Icon name="inbox" style={{width: "24px", height: "24px"}} />
                      </div>
                      <p style={{margin: "0", fontSize: "0.95rem"}}>No laboratory problems reported yet.</p>
                      <button className="btn-secondary btn-sm" onClick={() => { router.navigateTo('lab-problem-report') }}>Create Report</button>
                    </div>
                  </td>
                </tr></>)}
            </tbody>
          </table>
        </div>
      </div></>);
}
