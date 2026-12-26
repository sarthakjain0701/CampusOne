import { Icon } from '../ui/Icon'

export function LibraryMembersView() {
    return (<><div className="page-header">
        <div>
          <h1>Library Members</h1>
          <p>Search and view active library members (Students & Faculty).</p>
        </div>
      </div>
      <div className="card" style={{padding: "3rem", textAlign: "center", color: "var(--color-text-muted)"}}>
        <Icon name="users" style={{width: "48px", height: "48px", color: "var(--color-border)", marginBottom: "1rem"}} />
        <h2>Member Search Integration Coming Soon</h2>
        <p>This module will integrate with the existing PAMS user database to display library privileges.</p>
      </div></>);
}

export function LibraryFinesView() {
    return (<><div className="page-header">
        <div>
          <h1>Fines & Payments</h1>
          <p>Manage overdue fines and payments.</p>
        </div>
      </div>
      <div className="card" style={{padding: "3rem", textAlign: "center", color: "var(--color-text-muted)"}}>
        <Icon name="indian-rupee" style={{width: "48px", height: "48px", color: "var(--color-border)", marginBottom: "1rem"}} />
        <h2>Fine Management Portal</h2>
        <p>Outstanding fines are automatically generated upon overdue book returns. Check back here to manage collections.</p>
      </div></>);
}

export function LibraryReportsView() {
    return (<><div className="page-header">
        <div>
          <h1>Library Reports</h1>
          <p>Generate collection and circulation reports.</p>
        </div>
      </div>
      <div className="card" style={{padding: "3rem", textAlign: "center", color: "var(--color-text-muted)"}}>
        <Icon name="bar-chart" style={{width: "48px", height: "48px", color: "var(--color-border)", marginBottom: "1rem"}} />
        <h2>Analytics Dashboard</h2>
        <p>Detailed PDF/Excel reports for library inventory and transactions will be available here.</p>
      </div></>);
}


export function LibraryReservationsView() {
    return (<><div className="page-header">
        <div>
          <h1>Reservations</h1>
          <p>Manage student and faculty book reservation requests.</p>
        </div>
      </div>
      <div className="card" style={{padding: "3rem", textAlign: "center", color: "var(--color-text-muted)"}}>
        <Icon name="calendar-clock" style={{width: "48px", height: "48px", color: "var(--color-border)", marginBottom: "1rem"}} />
        <h2>Reservation Queue</h2>
        <p>Book reservation system will appear here when activated.</p>
      </div></>);
}
