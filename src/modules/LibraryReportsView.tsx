import { Icon } from '../ui/Icon'
import { usePage, message } from './usePage'
import type { PageActions } from './usePage'

function escapeCsvCell(value: unknown) {
  const raw = String(value ?? '')
  const safe = /^[\s\t\r]*[=+\-@\t\r]/.test(raw) || /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return `"${safe.replace(/"/g, '""')}"`
}

function finePaiseSummary(f: DocumentFields) {
  const toP = (v: unknown) => {
    const n = Number(v)
    return Number.isFinite(n) ? Math.round(n * 100) : 0
  }
  const status = String(f.status || 'PENDING').toUpperCase()
  const totalPaise = Number.isInteger(f.amountPaise) && Number(f.amountPaise) >= 0 ? Number(f.amountPaise) : Math.max(0, toP(f.amount || 0))
  const paidRaw = f.amountPaid !== undefined ? f.amountPaid : f.paidAmount
  const paidPaise = Number.isInteger(f.paidPaise) && Number(f.paidPaise) >= 0
    ? Math.min(totalPaise, Number(f.paidPaise))
    : (status === 'PAID' && paidRaw === undefined ? totalPaise : Math.max(0, Math.min(totalPaise, toP(paidRaw || 0))))
  const remainingPaise = (status === 'PAID' || status === 'WAIVED')
    ? 0
    : (Number.isInteger(f.remainingPaise) && Number(f.remainingPaise) >= 0
      ? Math.min(totalPaise, Number(f.remainingPaise))
      : (f.remainingBalance !== undefined && f.remainingBalance !== null && f.remainingBalance !== '' && Number.isFinite(Number(f.remainingBalance))
        ? Math.max(0, Math.min(totalPaise, toP(f.remainingBalance)))
        : Math.max(0, totalPaise - paidPaise)))
  return { status, total: totalPaise / 100, paid: paidPaise / 100, remaining: remainingPaise / 100 }
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const lines = [headers.map(escapeCsvCell).join(',')]
  rows.forEach(r => lines.push(r.map(escapeCsvCell).join(',')))
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function createPage({ refresh }: PageActions) {
  return {
    loading: true,
    errorMessage: null as string | null,
    dateFrom: '',
    dateTo: '',
    report: null as Awaited<ReturnType<typeof LibraryService.getReportData>> | null,

    enter() {
      if (this.loading) {
        void this.fetchReport()
      }
    },

    async fetchReport() {
      this.errorMessage = null
      try {
        this.report = await LibraryService.getReportData({
          dateFrom: this.dateFrom || undefined,
          dateTo: this.dateTo || undefined
        })
      } catch (err) {
        console.error('LibraryReportsView error:', err)
        this.errorMessage = message(err) || 'Failed to generate library reports.'
      } finally {
        this.loading = false
        refresh()
      }
    },

    applyFilters() {
      this.loading = true
      refresh()
      void this.fetchReport()
    },

    clearFilters() {
      this.dateFrom = ''
      this.dateTo = ''
      this.applyFilters()
    },

    exportTransactionsCsv() {
      if (!this.report) return
      downloadCsv(
        `campusone-library-transactions-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Transaction ID', 'Book Title', 'Copy ID', 'Member', 'Issue Date', 'Due Date', 'Return Date', 'Status', 'Fine (INR)'],
        this.report.transactions.map(t => [
          t.id, t.bookTitle, t.copyId, t.memberEmail || t.userId,
          t.issueDate, t.dueDate, t.returnDate || '', t.status, t.fineAmount || 0
        ])
      )
      UIService.showToast('Transactions CSV exported.', 'success')
    },

    exportFinesCsv() {
      if (!this.report) return
      downloadCsv(
        `campusone-library-fines-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Fine ID', 'Member', 'Book Title', 'Amount (INR)', 'Paid (INR)', 'Remaining (INR)', 'Status', 'Payment Method', 'Receipt No', 'Paid At', 'Created At'],
        this.report.fines.map(f => {
          const calc = finePaiseSummary(f)
          return [
            f.id, f.memberEmail || f.userId, f.bookTitle, calc.total, calc.paid, calc.remaining, calc.status,
            f.paymentMethod || '', f.receiptNo || '', f.paidAt || '', f.createdAt || ''
          ]
        })
      )
      UIService.showToast('Fines CSV exported.', 'success')
    },

    exportInventoryCsv() {
      if (!this.report) return
      downloadCsv(
        `campusone-library-inventory-summary-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Category', 'Titles', 'Total Copies', 'Available Copies', 'Issued Copies'],
        this.report.categoryBreakdown.map(c => [
          c.category, c.titles, c.totalCopies, c.availableCopies, c.issuedCopies
        ])
      )
      UIService.showToast('Inventory summary CSV exported.', 'success')
    },

    content() {
      const user = typeof authService !== 'undefined' ? authService.getCurrentUser() : null
      if (!user || (user.role !== 'LIBRARIAN' && user.role !== 'ADMIN')) {
        return (
          <div className="card" style={{ padding: '3rem', textAlign: 'center', borderColor: '#FECACA' }}>
            <h2 style={{ color: '#991B1B' }}>Access Restricted</h2>
            <p style={{ color: 'var(--color-text-muted)' }}>Library Reports are restricted to Librarian and Admin accounts.</p>
          </div>
        )
      }

      if (this.loading) {
        return (
          <>
            <div className="page-header"><div><h1>Library Reports</h1></div></div>
            <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>Generating live reports from Firestore...</div>
          </>
        )
      }

      if (this.errorMessage || !this.report) {
        return (
          <>
            <div className="page-header"><div><h1>Library Reports</h1></div></div>
            <div className="card" style={{ padding: '3rem', textAlign: 'center', borderColor: '#FECACA' }}>
              <h3 style={{ color: '#991B1B' }}>Unable to generate library reports</h3>
              <p style={{ color: 'var(--color-text-muted)', marginBottom: '1rem' }}>{this.errorMessage}</p>
              <button type="button" className="btn-primary" onClick={() => this.applyFilters()}><Icon name="refresh-cw" /> Retry</button>
            </div>
          </>
        )
      }

      const { summary, categoryBreakdown, transactions, fines, truncated } = this.report
      const anyTruncated = truncated.books || truncated.transactions || truncated.fines || truncated.reservations

      return (
        <>
          <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h1>Library Reports</h1>
              <p>Real-time collection, circulation, fine collection, and reservation analytics computed directly from Firestore.</p>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button type="button" className="btn-secondary" onClick={() => this.exportInventoryCsv()}><Icon name="download" /> Inventory CSV</button>
              <button type="button" className="btn-secondary" onClick={() => this.exportTransactionsCsv()}><Icon name="download" /> Circulation CSV</button>
              <button type="button" className="btn-secondary" onClick={() => this.exportFinesCsv()}><Icon name="download" /> Fines CSV</button>
              <button type="button" className="btn-primary" onClick={() => window.print()}><Icon name="printer" /> Print Report</button>
            </div>
          </div>

          <div className="card" style={{ padding: '1rem 1.25rem', marginBottom: '1.25rem' }}>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" htmlFor="rep-from">From Date</label>
                <input id="rep-from" type="date" className="form-input" value={this.dateFrom} onChange={e => { this.dateFrom = e.currentTarget.value; refresh() }} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" htmlFor="rep-to">To Date</label>
                <input id="rep-to" type="date" className="form-input" value={this.dateTo} onChange={e => { this.dateTo = e.currentTarget.value; refresh() }} />
              </div>
              <button type="button" className="btn-primary" onClick={() => this.applyFilters()}>Apply Filter</button>
              {(this.dateFrom || this.dateTo) && (
                <button type="button" className="btn-secondary" onClick={() => this.clearFilters()}>Clear</button>
              )}
            </div>
            {anyTruncated && (
              <div style={{ marginTop: '0.6rem', fontSize: '0.78rem', color: '#B45309' }}>
                Note: Report totals are bounded to stay within Spark read quotas (up to 300 books / 500 transactions / 300 fines / 300 reservations). Use date filters for narrower windows.
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
            <div className="card" style={{ padding: '1rem' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Book Titles</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{summary.totalTitles}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{summary.activeTitles} active · {summary.archivedTitles} archived</div>
            </div>
            <div className="card" style={{ padding: '1rem' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Physical Copies</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{summary.totalCopies}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{summary.availableCopies} available · {summary.issuedCopies} issued</div>
            </div>
            <div className="card" style={{ padding: '1rem' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Circulation (Filtered)</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{summary.activeLoans + summary.returnedLoans}</div>
              <div style={{ fontSize: '0.75rem', color: summary.overdueLoans > 0 ? 'var(--color-danger)' : 'var(--color-text-muted)' }}>{summary.activeLoans} active · {summary.overdueLoans} overdue · {summary.returnedLoans} returned</div>
            </div>
            <div className="card" style={{ padding: '1rem' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Fines Collected</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--color-success)' }}>₹{summary.collectedFinesTotal}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{summary.collectedFinesCount} paid · ₹{summary.pendingFinesTotal} pending ({summary.pendingFinesCount})</div>
            </div>
            <div className="card" style={{ padding: '1rem' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Reservations</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{(summary.reservationsByStatus.PENDING || 0) + (summary.reservationsByStatus.READY || 0)}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{summary.reservationsByStatus.PENDING || 0} pending · {summary.reservationsByStatus.READY || 0} ready · {summary.reservationsByStatus.FULFILLED || 0} fulfilled</div>
            </div>
          </div>

          <div className="card" style={{ marginBottom: '1.25rem' }}>
            <div className="card-header"><h3 className="card-title"><Icon name="layers" /> Inventory by Category</h3></div>
            {categoryBreakdown.length === 0 ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>No inventory data available.</div>
            ) : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead><tr><th>Category</th><th>Titles</th><th>Total Copies</th><th>Available</th><th>Issued</th></tr></thead>
                  <tbody>
                    {categoryBreakdown.map(c => (
                      <tr key={c.category}>
                        <td><strong>{c.category}</strong></td>
                        <td>{c.titles}</td>
                        <td>{c.totalCopies}</td>
                        <td style={{ color: 'var(--color-success)', fontWeight: 600 }}>{c.availableCopies}</td>
                        <td>{c.issuedCopies}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))', gap: '1.25rem' }}>
            <div className="card">
              <div className="card-header"><h3 className="card-title"><Icon name="arrow-right-left" /> Recent Borrowing History ({transactions.length})</h3></div>
              {transactions.length === 0 ? (
                <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>No transactions in selected range.</div>
              ) : (
                <div className="table-responsive">
                  <table className="data-table">
                    <thead><tr><th>Book</th><th>Member</th><th>Issue Date</th><th>Status</th></tr></thead>
                    <tbody>
                      {transactions.slice(0, 20).map(t => (
                        <tr key={String(t.id)}>
                          <td>{String(t.bookTitle || 'Untitled')}</td>
                          <td>{String(t.memberEmail || t.userId)}</td>
                          <td>{t.issueDate ? new Date(String(t.issueDate)).toLocaleDateString('en-IN') : '—'}</td>
                          <td><span className={`status-badge ${t.status === 'RETURNED' ? 'active' : t.status === 'OVERDUE' ? 'danger' : 'present'}`}>{String(t.status)}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header"><h3 className="card-title"><Icon name="indian-rupee" /> Fine Records ({fines.length})</h3></div>
              {fines.length === 0 ? (
                <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>No fines in selected range.</div>
              ) : (
                <div className="table-responsive">
                  <table className="data-table">
                    <thead><tr><th>Member</th><th>Book</th><th>Amount</th><th>Status</th></tr></thead>
                    <tbody>
                      {fines.slice(0, 20).map(f => {
                        const calc = finePaiseSummary(f)
                        return (
                          <tr key={String(f.id)}>
                            <td>{String(f.memberEmail || f.userId)}</td>
                            <td>{String(f.bookTitle || '—')}</td>
                            <td>
                              <strong>₹{calc.total}</strong>
                              {calc.status === 'PARTIAL' ? <><br /><small style={{ color: '#92400E' }}>Paid ₹{calc.paid} · Due ₹{calc.remaining}</small></> : null}
                            </td>
                            <td><span className={`status-badge ${calc.status === 'PAID' ? 'present' : calc.status === 'WAIVED' ? 'active' : calc.status === 'PARTIAL' ? 'warning' : 'danger'}`}>{calc.status}</span></td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )
    }
  }
}

export function LibraryReportsView() {
  const { model, portal } = usePage(createPage)
  return <>{model.content()}{portal}</>
}
