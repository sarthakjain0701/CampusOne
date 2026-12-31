import { Icon } from '../ui/Icon'
import { usePage, message } from './usePage'
import type { PageActions } from './usePage'

function createPage({ refresh, showDialog, closeDialog }: PageActions) {
  return {
    loading: true,
    errorMessage: null as string | null,
    members: [] as DocumentFields[],
    searchQuery: '',
    roleFilter: 'ALL',
    statusFilter: 'ALL',
    deptFilter: 'ALL',
    detailMember: null as DocumentFields | null,
    detailLoading: false,
    detailHistory: null as { transactions: DocumentFields[]; fines: DocumentFields[]; reservations: DocumentFields[] } | null,

    enter() {
      if (this.loading) {
        void this.fetchMembers()
      }
    },

    async fetchMembers() {
      this.errorMessage = null
      try {
        this.members = await LibraryService.getMembers(200)
      } catch (err) {
        console.error('LibraryMembersView fetch error:', err)
        this.errorMessage = message(err) || 'Failed to load library members.'
      } finally {
        this.loading = false
        refresh()
      }
    },

    retry() {
      this.loading = true
      this.errorMessage = null
      refresh()
      void this.fetchMembers()
    },

    setFilter(field: 'searchQuery' | 'roleFilter' | 'statusFilter' | 'deptFilter', value: string) {
      this[field] = value
      refresh()
    },

    getFilteredMembers() {
      const q = this.searchQuery.trim().toLowerCase()
      return this.members.filter(m => {
        if (this.roleFilter !== 'ALL' && m.role !== this.roleFilter) return false
        if (this.statusFilter === 'ELIGIBLE' && !m.eligibleToBorrow) return false
        if (this.statusFilter === 'INELIGIBLE' && m.eligibleToBorrow) return false
        if (this.statusFilter === 'WITH_FINES' && Number(m.pendingFinesTotal || 0) <= 0) return false
        if (this.statusFilter === 'INACTIVE' && m.accountStatus === 'ACTIVE') return false
        if (this.deptFilter !== 'ALL' && m.department !== this.deptFilter) return false
        if (q) {
          const hay = [m.name, m.email, m.identifier, m.department, m.role].filter(Boolean).join(' ').toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
    },

    async openMemberDetails(member: DocumentFields) {
      this.detailMember = member
      this.detailLoading = true
      this.detailHistory = null
      this.renderDetailDialog()
      try {
        this.detailHistory = await LibraryService.getMemberHistory(String(member.email || ''), String(member.uid || ''))
      } catch (err) {
        UIService.showToast(message(err) || 'Could not load member history.', 'danger')
        this.detailHistory = { transactions: [], fines: [], reservations: [] }
      } finally {
        this.detailLoading = false
        this.renderDetailDialog()
      }
    },

    renderDetailDialog() {
      const m = this.detailMember
      if (!m) return
      const h = this.detailHistory
      showDialog(
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.75)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: '1rem' }}>
          <div style={{ background: 'white', borderRadius: '16px', width: '760px', maxWidth: '100%', maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 20px 40px rgba(0,0,0,0.3)' }}>
            <div style={{ background: 'var(--color-navy-dark)', color: 'white', padding: '1.1rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>{String(m.name)}</h3>
                <div style={{ fontSize: '0.8rem', opacity: 0.85 }}>{String(m.email)} · {String(m.role)} · {String(m.department)}</div>
              </div>
              <button type="button" onClick={() => { this.detailMember = null; closeDialog() }} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '1.1rem' }} aria-label="Close">✕</button>
            </div>

            <div style={{ padding: '1.25rem 1.5rem', overflowY: 'auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <div className="card" style={{ padding: '0.75rem' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>ID / Roll No</div>
                  <div style={{ fontWeight: 700 }}>{String(m.identifier || '—')}</div>
                </div>
                <div className="card" style={{ padding: '0.75rem' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Active Loans</div>
                  <div style={{ fontWeight: 700 }}>{Number(m.activeLoans || 0)}{m.borrowLimit ? ` / ${m.borrowLimit}` : ''}</div>
                </div>
                <div className="card" style={{ padding: '0.75rem' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Pending Fines</div>
                  <div style={{ fontWeight: 700, color: Number(m.pendingFinesTotal || 0) > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}>₹{Number(m.pendingFinesTotal || 0)}</div>
                </div>
                <div className="card" style={{ padding: '0.75rem' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Eligibility</div>
                  <div><span className={`status-badge ${m.eligibleToBorrow ? 'present' : 'danger'}`}>{m.eligibleToBorrow ? 'Eligible' : (m.accountStatus !== 'ACTIVE' ? 'Inactive' : 'Limit Reached')}</span></div>
                </div>
              </div>

              {this.detailLoading || !h ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>Loading borrowing history...</div>
              ) : (
                <>
                  <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.92rem' }}>Borrowing History ({h.transactions.length})</h4>
                  {h.transactions.length === 0 ? (
                    <p style={{ fontSize: '0.84rem', color: 'var(--color-text-muted)', marginBottom: '1rem' }}>No transactions recorded for this member.</p>
                  ) : (
                    <div className="table-responsive" style={{ marginBottom: '1.25rem' }}>
                      <table className="data-table">
                        <thead><tr><th>Book</th><th>Issued</th><th>Due</th><th>Status</th><th>Fine</th></tr></thead>
                        <tbody>
                          {h.transactions.map(t => (
                            <tr key={String(t.id)}>
                              <td><strong>{String(t.bookTitle || 'Untitled')}</strong></td>
                              <td>{t.issueDate ? new Date(String(t.issueDate)).toLocaleDateString('en-IN') : '—'}</td>
                              <td>{t.dueDate ? new Date(String(t.dueDate)).toLocaleDateString('en-IN') : '—'}</td>
                              <td><span className={`status-badge ${t.status === 'RETURNED' ? 'active' : t.status === 'OVERDUE' ? 'danger' : 'present'}`}>{String(t.status)}</span></td>
                              <td>₹{Number(t.fineAmount || 0)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.92rem' }}>Fine History ({h.fines.length})</h4>
                  {h.fines.length === 0 ? (
                    <p style={{ fontSize: '0.84rem', color: 'var(--color-text-muted)', marginBottom: '1rem' }}>No fines recorded.</p>
                  ) : (
                    <div className="table-responsive" style={{ marginBottom: '1.25rem' }}>
                      <table className="data-table">
                        <thead><tr><th>Book</th><th>Amount</th><th>Status</th><th>Receipt</th></tr></thead>
                        <tbody>
                          {h.fines.map(f => {
                            const st = String(f.status || 'PENDING').toUpperCase()
                            const totalP = Number.isInteger(f.amountPaise) && Number(f.amountPaise) >= 0 ? Number(f.amountPaise) : Math.round(Number(f.amount || 0) * 100)
                            const paidP = Number.isInteger(f.paidPaise) && Number(f.paidPaise) >= 0 ? Math.min(totalP, Number(f.paidPaise)) : Math.max(0, Math.min(totalP, Math.round(Number(f.amountPaid ?? f.paidAmount ?? 0) * 100)))
                            const remP = (st === 'PAID' || st === 'WAIVED') ? 0 : (Number.isInteger(f.remainingPaise) && Number(f.remainingPaise) >= 0 ? Math.min(totalP, Number(f.remainingPaise)) : (f.remainingBalance !== undefined && f.remainingBalance !== null && f.remainingBalance !== '' ? Math.max(0, Math.min(totalP, Math.round(Number(f.remainingBalance) * 100))) : Math.max(0, totalP - paidP)))
                            return (
                              <tr key={String(f.id)}>
                                <td>{String(f.bookTitle || '—')}</td>
                                <td>
                                  <strong>₹{totalP / 100}</strong>
                                  {st === 'PARTIAL' ? <><br /><small style={{ color: '#92400E' }}>Due ₹{remP / 100}</small></> : null}
                                </td>
                                <td><span className={`status-badge ${st === 'PAID' ? 'present' : st === 'WAIVED' ? 'active' : st === 'PARTIAL' ? 'warning' : 'danger'}`}>{st}</span></td>
                                <td>{String(f.receiptNo || '—')}</td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.92rem' }}>Reservations ({h.reservations.length})</h4>
                  {h.reservations.length === 0 ? (
                    <p style={{ fontSize: '0.84rem', color: 'var(--color-text-muted)' }}>No reservations recorded.</p>
                  ) : (
                    <div className="table-responsive">
                      <table className="data-table">
                        <thead><tr><th>Book</th><th>Requested</th><th>Status</th></tr></thead>
                        <tbody>
                          {h.reservations.map(r => (
                            <tr key={String(r.id)}>
                              <td>{String(r.bookTitle || '—')}</td>
                              <td>{r.createdAt ? new Date(String(r.createdAt)).toLocaleDateString('en-IN') : '—'}</td>
                              <td><span className="status-badge active">{String(r.status)}</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}

              <p style={{ marginTop: '1rem', fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                Note: Member records come directly from <code>authorizedUsers</code> and <code>faculties</code>. Account activation/deactivation is managed by Admin to avoid duplicate user records.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.75rem' }}>
                <button type="button" className="btn-secondary" onClick={() => { this.detailMember = null; closeDialog() }}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )
    },

    content() {
      const user = typeof authService !== 'undefined' ? authService.getCurrentUser() : null
      if (!user || (user.role !== 'LIBRARIAN' && user.role !== 'ADMIN')) {
        return (
          <div className="card" style={{ padding: '3rem', textAlign: 'center', borderColor: '#FECACA' }}>
            <h2 style={{ color: '#991B1B' }}>Access Restricted</h2>
            <p style={{ color: 'var(--color-text-muted)' }}>Library Member Management is restricted to Librarian and Admin accounts.</p>
          </div>
        )
      }

      if (this.loading) {
        return (
          <>
            <div className="page-header"><div><h1>Library Members</h1></div></div>
            <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>Loading library members from Firestore...</div>
          </>
        )
      }

      if (this.errorMessage) {
        return (
          <>
            <div className="page-header"><div><h1>Library Members</h1></div></div>
            <div className="card" style={{ padding: '3rem', textAlign: 'center', borderColor: '#FECACA' }}>
              <h3 style={{ color: '#991B1B' }}>Unable to load library members</h3>
              <p style={{ color: 'var(--color-text-muted)', marginBottom: '1rem' }}>{this.errorMessage}</p>
              <button type="button" className="btn-primary" onClick={() => this.retry()}><Icon name="refresh-cw" /> Retry</button>
            </div>
          </>
        )
      }

      const departments = Array.from(new Set(this.members.map(m => String(m.department || 'General')))).toSorted()
      const filtered = this.getFilteredMembers()
      const studentCount = this.members.filter(m => m.role === 'STUDENT').length
      const facultyCount = this.members.filter(m => m.role === 'FACULTY').length
      const withLoansCount = this.members.filter(m => Number(m.activeLoans || 0) > 0).length
      const withFinesCount = this.members.filter(m => Number(m.pendingFinesTotal || 0) > 0).length

      return (
        <>
          <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h1>Library Members</h1>
              <p>Unified student &amp; faculty directory sourced directly from CampusOne user records (no duplicate accounts).</p>
            </div>
            <button type="button" className="btn-secondary" onClick={() => this.retry()}>
              <Icon name="refresh-cw" /> Refresh
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
            <div className="card" style={{ padding: '1rem' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Total Members</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>{this.members.length}</div>
            </div>
            <div className="card" style={{ padding: '1rem' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Students / Faculty</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>{studentCount} / {facultyCount}</div>
            </div>
            <div className="card" style={{ padding: '1rem' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>With Active Loans</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#1D4ED8' }}>{withLoansCount}</div>
            </div>
            <div className="card" style={{ padding: '1rem' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>With Pending Fines</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: withFinesCount > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}>{withFinesCount}</div>
            </div>
          </div>

          <div className="card">
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <h3 className="card-title"><Icon name="users" /> Member Directory ({filtered.length})</h3>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  type="search"
                  className="form-input"
                  style={{ width: '220px' }}
                  placeholder="Search name, email, roll/emp ID..."
                  value={this.searchQuery}
                  onInput={e => this.setFilter('searchQuery', e.currentTarget.value)}
                />
                <select className="form-select" value={this.roleFilter} onChange={e => this.setFilter('roleFilter', e.currentTarget.value)} aria-label="Filter by role">
                  <option value="ALL">All Roles</option>
                  <option value="STUDENT">Students</option>
                  <option value="FACULTY">Faculty</option>
                </select>
                <select className="form-select" value={this.deptFilter} onChange={e => this.setFilter('deptFilter', e.currentTarget.value)} aria-label="Filter by department">
                  <option value="ALL">All Departments</option>
                  {departments.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
                <select className="form-select" value={this.statusFilter} onChange={e => this.setFilter('statusFilter', e.currentTarget.value)} aria-label="Filter by eligibility">
                  <option value="ALL">All Statuses</option>
                  <option value="ELIGIBLE">Eligible to Borrow</option>
                  <option value="INELIGIBLE">Not Eligible</option>
                  <option value="WITH_FINES">With Pending Fines</option>
                  <option value="INACTIVE">Inactive Accounts</option>
                </select>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>No library members match your filters.</div>
            ) : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Role</th>
                      <th>Dept / Sem</th>
                      <th>ID / Roll No</th>
                      <th>Active Loans</th>
                      <th>Pending Fines</th>
                      <th>Eligibility</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(m => (
                      <tr key={`${m.role}-${m.id}`}>
                        <td>
                          <strong>{String(m.name)}</strong>
                          <br /><small style={{ color: 'var(--color-text-muted)' }}>{String(m.email)}</small>
                        </td>
                        <td><span className="status-badge active">{String(m.role)}</span></td>
                        <td>{String(m.department)}{m.semester ? ` · Sem ${String(m.semester)}` : ''}</td>
                        <td>{String(m.identifier || '—')}</td>
                        <td>{Number(m.activeLoans || 0)}{m.borrowLimit ? ` / ${m.borrowLimit}` : ''}</td>
                        <td style={{ color: Number(m.pendingFinesTotal || 0) > 0 ? 'var(--color-danger)' : 'inherit', fontWeight: Number(m.pendingFinesTotal || 0) > 0 ? 700 : 400 }}>
                          ₹{Number(m.pendingFinesTotal || 0)}
                        </td>
                        <td>
                          <span className={`status-badge ${m.eligibleToBorrow ? 'present' : 'danger'}`}>
                            {m.eligibleToBorrow ? 'Eligible' : (m.accountStatus !== 'ACTIVE' ? String(m.accountStatus) : 'Limit Reached')}
                          </span>
                        </td>
                        <td>
                          <button type="button" className="btn-xs btn-secondary" onClick={() => void this.openMemberDetails(m)}>
                            View History
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )
    }
  }
}

export function LibraryMembersView() {
  const { model, portal } = usePage(createPage)
  return <>{model.content()}{portal}</>
}
