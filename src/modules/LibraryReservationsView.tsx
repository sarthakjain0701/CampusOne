import { Icon } from '../ui/Icon'
import { usePage, input, message } from './usePage'
import type { PageActions } from './usePage'

function createPage({ refresh, showDialog, closeDialog }: PageActions) {
  return {
    loading: true,
    saving: false,
    errorMessage: null as string | null,
    reservations: [] as DocumentFields[],
    books: [] as DocumentFields[],
    statusFilter: 'ALL',
    searchQuery: '',

    enter() {
      if (this.loading) {
        void this.fetchData()
      }
    },

    async fetchData() {
      this.errorMessage = null
      try {
        await LibraryService.reconcileExpiredReservations().catch(() => ({ expiredCount: 0 }))
        const [reservations, booksRes] = await Promise.all([
          LibraryService.getReservations(this.statusFilter, 200),
          LibraryService.getBooks(150)
        ])
        this.reservations = reservations
        this.books = (booksRes.books || []).filter(b => String(b.status || 'ACTIVE').toUpperCase() === 'ACTIVE')
      } catch (err) {
        console.error('LibraryReservationsView error:', err)
        this.errorMessage = message(err) || 'Failed to load book reservations.'
      } finally {
        this.loading = false
        refresh()
      }
    },

    retry() {
      this.loading = true
      this.errorMessage = null
      refresh()
      void this.fetchData()
    },

    changeStatusFilter(val: string) {
      this.statusFilter = val
      this.loading = true
      refresh()
      void this.fetchData()
    },

    getFiltered() {
      const q = this.searchQuery.trim().toLowerCase()
      if (!q) return this.reservations
      return this.reservations.filter(r => {
        const hay = [r.bookTitle, r.bookIsbn, r.memberName, r.memberEmail, r.userId, r.status].filter(Boolean).join(' ').toLowerCase()
        return hay.includes(q)
      })
    },

    openCreateModal() {
      showDialog(
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.75)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: '1rem' }}>
          <div style={{ background: 'white', borderRadius: '16px', width: '500px', maxWidth: '100%', overflow: 'hidden', boxShadow: '0 20px 40px rgba(0,0,0,0.3)' }}>
            <div style={{ background: 'var(--color-navy-dark)', color: 'white', padding: '1.1rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>New Book Reservation</h3>
              <button type="button" onClick={() => closeDialog()} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }} aria-label="Close">✕</button>
            </div>
            <div style={{ padding: '1.25rem 1.5rem' }}>
              <form onSubmit={e => void this.submitCreate(e)}>
                <div className="form-group" style={{ marginBottom: '0.85rem' }}>
                  <label className="form-label" htmlFor="res-book-id">Select Book *</label>
                  <select id="res-book-id" className="form-select" required>
                    <option value="">-- Select Book --</option>
                    {this.books.map(b => (
                      <option key={String(b.id)} value={String(b.id)}>
                        {String(b.title)} ({Number(b.availableCopies || 0)}/{Number(b.totalCopies || 0)} available)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: '0.85rem' }}>
                  <label className="form-label" htmlFor="res-member-email">Member Email *</label>
                  <input id="res-member-email" type="email" className="form-input" placeholder="student@poornima.org" required />
                </div>
                <div className="form-group" style={{ marginBottom: '0.85rem' }}>
                  <label className="form-label" htmlFor="res-member-name">Member Name (Optional)</label>
                  <input id="res-member-name" type="text" className="form-input" placeholder="Full name" />
                </div>
                <div className="form-group" style={{ marginBottom: '0.85rem' }}>
                  <label className="form-label" htmlFor="res-member-role">Member Role</label>
                  <select id="res-member-role" className="form-select" defaultValue="STUDENT">
                    <option value="STUDENT">Student</option>
                    <option value="FACULTY">Faculty</option>
                    <option value="LAB_ASSISTANT">Lab Assistant</option>
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: '1rem' }}>
                  <label className="form-label" htmlFor="res-notes">Notes (Optional)</label>
                  <input id="res-notes" type="text" className="form-input" placeholder="Pickup instructions or remarks" />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                  <button type="button" className="btn-secondary" onClick={() => closeDialog()}>Cancel</button>
                  <button type="submit" className="btn-primary"><Icon name="check" /> Create Reservation</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )
    },

    async submitCreate(e: React.FormEvent) {
      e.preventDefault()
      if (this.saving) return
      const bookId = input('res-book-id').value
      const memberEmail = input('res-member-email').value
      const memberName = input('res-member-name').value
      const memberRole = input('res-member-role').value
      const notes = input('res-notes').value
      this.saving = true
      try {
        await LibraryService.createReservation(bookId, { memberEmail, memberName, memberRole, notes })
        UIService.showToast('Book reservation created.', 'success')
        closeDialog()
        this.loading = true
        refresh()
        await this.fetchData()
      } catch (err) {
        UIService.showToast(message(err) || 'Failed to create reservation.', 'danger')
      } finally {
        this.saving = false
      }
    },

    transition(reservationId: string, status: string, label: string) {
      UIService.showConfirm(`${label} Reservation`, `Mark this reservation as ${status}?`, async () => {
        try {
          await LibraryService.updateReservationStatus(reservationId, status)
          UIService.showToast(`Reservation updated to ${status}.`, 'success')
          this.loading = true
          refresh()
          await this.fetchData()
        } catch (err) {
          UIService.showToast(message(err) || 'Failed to update reservation.', 'danger')
        }
      })
    },

    content() {
      const user = typeof authService !== 'undefined' ? authService.getCurrentUser() : null
      if (!user || (user.role !== 'LIBRARIAN' && user.role !== 'ADMIN')) {
        return (
          <div className="card" style={{ padding: '3rem', textAlign: 'center', borderColor: '#FECACA' }}>
            <h2 style={{ color: '#991B1B' }}>Access Restricted</h2>
            <p style={{ color: 'var(--color-text-muted)' }}>Reservation management is restricted to Librarian and Admin accounts.</p>
          </div>
        )
      }

      if (this.loading) {
        return (
          <>
            <div className="page-header"><div><h1>Reservations</h1></div></div>
            <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>Loading reservation queue...</div>
          </>
        )
      }

      if (this.errorMessage) {
        return (
          <>
            <div className="page-header"><div><h1>Reservations</h1></div></div>
            <div className="card" style={{ padding: '3rem', textAlign: 'center', borderColor: '#FECACA' }}>
              <h3 style={{ color: '#991B1B' }}>Unable to load reservations</h3>
              <p style={{ color: 'var(--color-text-muted)', marginBottom: '1rem' }}>{this.errorMessage}</p>
              <button type="button" className="btn-primary" onClick={() => this.retry()}><Icon name="refresh-cw" /> Retry</button>
            </div>
          </>
        )
      }

      const filtered = this.getFiltered()
      const badgeClass = (s: string) => s === 'READY' || s === 'FULFILLED' ? 'present' : s === 'CANCELLED' ? 'danger' : 'warning'

      return (
        <>
          <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h1>Reservations</h1>
              <p>Manage student and faculty book reservation requests (FIFO order by request time).</p>
            </div>
            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <button type="button" className="btn-secondary" onClick={() => this.retry()}><Icon name="refresh-cw" /> Refresh</button>
              <button type="button" className="btn-primary" onClick={() => this.openCreateModal()}><Icon name="calendar-plus" /> New Reservation</button>
            </div>
          </div>

          <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '10px', padding: '0.75rem 1rem', marginBottom: '1.25rem', fontSize: '0.82rem', color: '#1E40AF' }}>
            Active policies: FIFO priority queue · Max 3 active reservations per member · 48-hour collection window after READY (reconciled automatically on queue load and staff actions; background auto-expiry requires scheduled Worker cron).
          </div>

          <div className="card">
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <h3 className="card-title"><Icon name="calendar-clock" /> Reservation Queue ({filtered.length})</h3>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <input
                  type="search"
                  className="form-input"
                  style={{ width: '220px' }}
                  placeholder="Search book or member..."
                  value={this.searchQuery}
                  onInput={e => { this.searchQuery = e.currentTarget.value; refresh() }}
                />
                <select className="form-select" value={this.statusFilter} onChange={e => this.changeStatusFilter(e.currentTarget.value)} aria-label="Filter reservation status">
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING">Pending</option>
                  <option value="READY">Ready for Pickup</option>
                  <option value="FULFILLED">Fulfilled</option>
                  <option value="CANCELLED">Cancelled</option>
                  <option value="EXPIRED">Expired</option>
                </select>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>No reservations found.</div>
            ) : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Book</th>
                      <th>Member</th>
                      <th>Role</th>
                      <th>Requested</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(r => {
                      const st = String(r.status || 'PENDING').toUpperCase()
                      return (
                        <tr key={String(r.id)}>
                          <td>
                            <strong>{String(r.bookTitle || 'Untitled')}</strong>
                            {r.bookIsbn ? <><br /><small style={{ color: 'var(--color-text-muted)' }}>ISBN: {String(r.bookIsbn)}</small></> : null}
                          </td>
                          <td>
                            <strong>{String(r.memberName || r.memberEmail)}</strong>
                            <br /><small style={{ color: 'var(--color-text-muted)' }}>{String(r.memberEmail)}</small>
                          </td>
                          <td>{String(r.memberRole || 'STUDENT')}</td>
                          <td>{r.createdAt ? new Date(String(r.createdAt)).toLocaleString('en-IN') : '—'}</td>
                          <td><span className={`status-badge ${badgeClass(st)}`}>{st}</span></td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                              {st === 'PENDING' && (
                                <button type="button" className="btn-xs btn-primary" onClick={() => this.transition(String(r.id), 'READY', 'Mark Ready')}>Mark Ready</button>
                              )}
                              {(st === 'PENDING' || st === 'READY') && (
                                <>
                                  <button type="button" className="btn-xs btn-secondary" onClick={() => this.transition(String(r.id), 'FULFILLED', 'Fulfill')}>Fulfill</button>
                                  <button type="button" className="btn-xs btn-secondary" style={{ color: 'var(--color-danger)' }} onClick={() => this.transition(String(r.id), 'CANCELLED', 'Cancel')}>Cancel</button>
                                </>
                              )}
                              {(st === 'FULFILLED' || st === 'CANCELLED') && <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>Closed</span>}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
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

export function LibraryReservationsView() {
  const { model, portal } = usePage(createPage)
  return <>{model.content()}{portal}</>
}
