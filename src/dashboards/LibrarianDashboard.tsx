import { router } from '../routing/router'
import { Icon } from '../ui/Icon'
import { DashboardData, useDashboard, type DashboardProps } from './session'

export class LibrarianData extends DashboardData {
  stats: Awaited<ReturnType<typeof LibraryService.getDashboardStats>> | null = null
  private pending = false
  seeding = false

  async load() {
    if (this.stats || this.pending) return
    this.pending = true
    try {
      this.stats = await LibraryService.getDashboardStats()
      this.refresh()
    } catch (err) {
      console.error('Failed to fetch library stats',err)
    } finally {
      this.pending = false
    }
  }

  async seedDemoData() {
    if (this.seeding || this.retired) return
    this.seeding = true
    this.refresh()
    try {
      await LibraryService.seedTestData()
      if (this.retired) return
      UIService.showToast('Test data seeded successfully.', 'success')
      this.stats = null
      void this.load()
    } catch (err) {
      if (!this.retired) UIService.showToast(err instanceof Error ? err.message : String(err), 'danger')
    } finally {
      this.seeding = false
      this.refresh()
    }
  }
}

export function LibrarianDashboard({screen,data}: DashboardProps & {data:LibrarianData}) {
  useDashboard(data,screen)
  const {user} = screen
  const s = data.stats || { totalBooks: 0, availableCopies: 0, issuedCopies: 0, overdueCount: 0, pendingFinesTotal: 0 };
    const loading = !data.stats;
    const loadingVal = (<><span className="lib-skeleton"></span></>);

    return (<><div className="lib-dash-header">
        <div>
          <h1 className="lib-dash-title">Welcome, {user.name}</h1>
          <p className="lib-dash-subtitle">Library Management Dashboard — Live statistics and quick operations.</p>
        </div>
        {data.stats && s.totalBooks === 0 ? (<><button type="button" className="btn-primary" id="seed-demo-btn" disabled={data.seeding} onClick={() => { data.seedDemoData() }} style={{background: "#047857", borderColor: "#065F46"}}>
            {data.seeding ? <><span className="loading-dots">...</span> Seeding...</> : <><Icon name="database" /> Seed Library Demo Data</>}
          </button></>) : ''}
      </div>


      <div className="lib-stats-grid">


        <div className="lib-stat-card lib-stat-card--issued" onClick={() => { router.navigateTo('library-circulation') }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); router.navigateTo('library-circulation') } }} role="button" tabIndex={0} aria-label="Currently Issued books">
          <div className="lib-stat-icon-wrap lib-stat-icon-wrap--light">
            <Icon name="book-open" />
          </div>
          <div className="lib-stat-title">Currently Issued</div>
          <div className="lib-stat-value" id="lib-dash-issued">{loading ? loadingVal : s.issuedCopies}</div>
          <div className="lib-stat-meta">Active borrowings</div>
        </div>


        <div className="lib-stat-card lib-stat-card--overdue" onClick={() => { router.navigateTo('library-circulation') }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); router.navigateTo('library-circulation') } }} role="button" tabIndex={0} aria-label="Overdue Books">
          <div className="lib-stat-icon-wrap lib-stat-icon-wrap--dark">
            <Icon name="triangle-alert" />
          </div>
          <div className="lib-stat-title">Overdue Books</div>
          <div className="lib-stat-value" id="lib-dash-overdue">{loading ? loadingVal : s.overdueCount}</div>
          <div className="lib-stat-meta">{s.overdueCount > 0 ? 'Attention required' : 'No overdue items'}</div>
        </div>


        <div className="lib-stat-card lib-stat-card--fines" onClick={() => { router.navigateTo('library-fines') }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); router.navigateTo('library-fines') } }} role="button" tabIndex={0} aria-label="Pending Fines">
          <div className="lib-stat-icon-wrap lib-stat-icon-wrap--mint">
            <Icon name="indian-rupee" />
          </div>
          <div className="lib-stat-title">Pending Fines</div>
          <div className="lib-stat-value" id="lib-dash-fines">{loading ? loadingVal : `₹${s.pendingFinesTotal}`}</div>
          <div className="lib-stat-meta">Unpaid library fines</div>
        </div>


        <div className="lib-stat-card lib-stat-card--titles" onClick={() => { router.navigateTo('library-books') }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); router.navigateTo('library-books') } }} role="button" tabIndex={0} aria-label="Total Book Titles">
          <div className="lib-stat-icon-wrap lib-stat-icon-wrap--light">
            <Icon name="library" />
          </div>
          <div className="lib-stat-title">Total Book Titles</div>
          <div className="lib-stat-value" id="lib-dash-books">{loading ? loadingVal : s.totalBooks}</div>
          <div className="lib-stat-meta" id="lib-dash-avail">{s.availableCopies} available copies</div>
        </div>

      </div>


      <div className="lib-quick-actions">
        <div className="lib-quick-actions-info">
          <h3 className="lib-quick-actions-title">Library Quick Actions</h3>
          <p className="lib-quick-actions-desc">Manage inventory, issue/return books, and track library operations.</p>
        </div>
        <div className="lib-quick-actions-btns">
          <button className="btn-primary lib-action-btn" onClick={() => { router.navigateTo('library-books') }}>
            <Icon name="book-plus" /> Add Book
          </button>
          <button className="btn-primary lib-action-btn lib-action-btn--secondary" onClick={() => { router.navigateTo('library-circulation') }}>
            <Icon name="rotate-ccw" /> Circulation
          </button>
        </div>
      </div></>);
}
