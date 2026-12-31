import { Icon } from '../ui/Icon'
import { usePage, input, message } from './usePage'
import type { PageActions } from './usePage'

function createPage({ refresh, showDialog, closeDialog }: PageActions) {
  return {
    loading: true,
    saving: false,
    errorMessage: null as string | null,
    fines: [] as DocumentFields[],
    activeLoans: [] as DocumentFields[],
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
        const [fines, activeLoans] = await Promise.all([
          LibraryService.getFines(300),
          LibraryService.getActiveLoansForFinePreview(200)
        ])
        this.fines = fines
        this.activeLoans = activeLoans
      } catch (err) {
        console.error('LibraryFinesView fetch error:', err)
        this.errorMessage = message(err) || 'Failed to load fine records.'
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

    setFilter(field: 'statusFilter' | 'searchQuery', value: string) {
      this[field] = value
      refresh()
    },

    getFilteredFines() {
      const q = this.searchQuery.trim().toLowerCase()
      return this.fines.filter(f => {
        const status = String(f.status || 'PENDING').toUpperCase()
        if (this.statusFilter !== 'ALL' && status !== this.statusFilter) return false
        if (q) {
          const hay = [f.bookTitle, f.memberEmail, f.userId, f.receiptNo, f.paymentReference].filter(Boolean).join(' ').toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
    },

    openPaymentModal(fine: DocumentFields) {
      const totalP = Number.isInteger(fine.amountPaise) && Number(fine.amountPaise) >= 0 ? Number(fine.amountPaise) : Math.round(Number(fine.amount || 0) * 100)
      const paidP = Number.isInteger(fine.paidPaise) && Number(fine.paidPaise) >= 0 ? Math.min(totalP, Number(fine.paidPaise)) : Math.max(0, Math.min(totalP, Math.round(Number(fine.amountPaid ?? fine.paidAmount ?? 0) * 100)))
      const remainingP = Number.isInteger(fine.remainingPaise) && Number(fine.remainingPaise) >= 0
        ? Math.min(totalP, Number(fine.remainingPaise))
        : (fine.remainingBalance !== undefined && fine.remainingBalance !== null && fine.remainingBalance !== '' && Number.isFinite(Number(fine.remainingBalance))
          ? Math.max(0, Math.min(totalP, Math.round(Number(fine.remainingBalance) * 100)))
          : Math.max(0, totalP - paidP))
      const total = totalP / 100
      const paid = paidP / 100
      const remaining = remainingP / 100
      showDialog(
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.75)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: '1rem' }}>
          <div style={{ background: 'white', borderRadius: '16px', width: '480px', maxWidth: '100%', overflow: 'hidden', boxShadow: '0 20px 40px rgba(0,0,0,0.3)' }}>
            <div style={{ background: 'var(--color-navy-dark)', color: 'white', padding: '1.1rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>Record Fine Payment</h3>
              <button type="button" onClick={() => closeDialog()} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }} aria-label="Close">✕</button>
            </div>
            <div style={{ padding: '1.25rem 1.5rem' }}>
              <div style={{ background: '#F8FAFC', border: '1px solid var(--color-border)', borderRadius: '8px', padding: '0.85rem', marginBottom: '1rem', fontSize: '0.88rem' }}>
                <div><strong>Book:</strong> {String(fine.bookTitle || '—')}</div>
                <div><strong>Member:</strong> {String(fine.memberEmail || fine.userId)}</div>
                <div><strong>Total Fine:</strong> ₹{total} · <strong>Paid:</strong> ₹{paid}</div>
                <div><strong>Remaining Balance:</strong> <span style={{ color: 'var(--color-danger)', fontWeight: 800 }}>₹{remaining}</span></div>
              </div>
              <form onSubmit={e => void this.submitPayment(e, String(fine.id))}>
                <div className="form-group" style={{ marginBottom: '0.85rem' }}>
                  <label className="form-label" htmlFor="fine-pay-amount">Payment Amount (₹) — Partial or Full *</label>
                  <input id="fine-pay-amount" type="number" className="form-input" min="0.5" max={remaining} step="0.5" defaultValue={remaining} required />
                </div>
                <div className="form-group" style={{ marginBottom: '0.85rem' }}>
                  <label className="form-label" htmlFor="fine-pay-method">Payment Method *</label>
                  <select id="fine-pay-method" className="form-select" required defaultValue="CASH">
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="CARD">Card</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: '0.85rem' }}>
                  <label className="form-label" htmlFor="fine-pay-ref">Reference / Transaction ID (Optional)</label>
                  <input id="fine-pay-ref" type="text" className="form-input" placeholder="e.g. UPI ref or cash voucher no." />
                </div>
                <div className="form-group" style={{ marginBottom: '1rem' }}>
                  <label className="form-label" htmlFor="fine-pay-notes">Notes (Optional)</label>
                  <input id="fine-pay-notes" type="text" className="form-input" placeholder="Any remarks" />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                  <button type="button" className="btn-secondary" onClick={() => closeDialog()}>Cancel</button>
                  <button type="submit" className="btn-primary"><Icon name="check" /> Confirm Payment</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )
    },

    async submitPayment(e: React.FormEvent, fineId: string) {
      e.preventDefault()
      if (this.saving) return
      const amount = Number(input('fine-pay-amount').value)
      const paymentMethod = input('fine-pay-method').value
      const paymentReference = input('fine-pay-ref').value
      const notes = input('fine-pay-notes').value
      this.saving = true
      try {
        const receipt = await LibraryService.recordFinePayment(fineId, { amount, paymentMethod, paymentReference, notes })
        UIService.showToast(`Payment recorded (${receipt.status}). Receipt: ${receipt.receiptNo}`, 'success')
        closeDialog()
        this.loading = true
        refresh()
        await this.fetchData()
      } catch (err) {
        UIService.showToast(message(err) || 'Failed to record payment.', 'danger')
      } finally {
        this.saving = false
      }
    },

    openWaiveModal(fine: DocumentFields) {
      showDialog(
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.75)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: '1rem' }}>
          <div style={{ background: 'white', borderRadius: '16px', width: '460px', maxWidth: '100%', overflow: 'hidden', boxShadow: '0 20px 40px rgba(0,0,0,0.3)' }}>
            <div style={{ background: '#991B1B', color: 'white', padding: '1.1rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>Waive Fine (Admin Only)</h3>
              <button type="button" onClick={() => closeDialog()} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }} aria-label="Close">✕</button>
            </div>
            <div style={{ padding: '1.25rem 1.5rem' }}>
              <p style={{ fontSize: '0.86rem', marginBottom: '0.85rem' }}>
                Waive remaining balance for <strong>{String(fine.bookTitle || '—')}</strong> ({String(fine.memberEmail || fine.userId)})?
              </p>
              <form onSubmit={e => void this.submitWaiver(e, String(fine.id))}>
                <div className="form-group" style={{ marginBottom: '1rem' }}>
                  <label className="form-label" htmlFor="fine-waive-reason">Mandatory Waiver Reason *</label>
                  <input id="fine-waive-reason" type="text" className="form-input" placeholder="e.g. Institutional exemption approved" required minLength={3} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                  <button type="button" className="btn-secondary" onClick={() => closeDialog()}>Cancel</button>
                  <button type="submit" className="btn-primary" style={{ background: '#991B1B' }}>Confirm Waiver</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )
    },

    async submitWaiver(e: React.FormEvent, fineId: string) {
      e.preventDefault()
      if (this.saving) return
      const reason = input('fine-waive-reason').value
      this.saving = true
      try {
        await LibraryService.waiveFine(fineId, reason)
        UIService.showToast('Fine waived and recorded in audit ledger.', 'info')
        closeDialog()
        this.loading = true
        refresh()
        await this.fetchData()
      } catch (err) {
        UIService.showToast(message(err) || 'Failed to waive fine.', 'danger')
      } finally {
        this.saving = false
      }
    },

    openReceiptModal(fine: DocumentFields) {
      showDialog(
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.75)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: '1rem' }}>
          <div style={{ background: 'white', borderRadius: '16px', width: '460px', maxWidth: '100%', overflow: 'hidden', boxShadow: '0 20px 40px rgba(0,0,0,0.3)' }}>
            <div style={{ background: 'var(--color-navy-dark)', color: 'white', padding: '1.1rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>Fine Payment Receipt</h3>
              <button type="button" onClick={() => closeDialog()} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }} aria-label="Close">✕</button>
            </div>
            <div style={{ padding: '1.5rem', fontSize: '0.9rem', lineHeight: 1.7 }}>
              <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
                <strong style={{ fontSize: '1rem' }}>CampusOne Library</strong>
                <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>Poornima Institute of Engineering &amp; Technology</div>
              </div>
              <div style={{ borderTop: '1px dashed var(--color-border)', borderBottom: '1px dashed var(--color-border)', padding: '0.75rem 0', marginBottom: '1rem' }}>
                <div><strong>Receipt No:</strong> {String(fine.receiptNo || '—')}</div>
                <div><strong>Member:</strong> {String(fine.memberEmail || fine.userId)}</div>
                <div><strong>Book:</strong> {String(fine.bookTitle || '—')}</div>
                <div><strong>Amount Paid:</strong> ₹{Number(fine.amountPaid || fine.amount || 0)}</div>
                <div><strong>Method:</strong> {String(fine.paymentMethod || '—')}</div>
                {fine.paymentReference ? <div><strong>Reference:</strong> {String(fine.paymentReference)}</div> : null}
                <div><strong>Paid At:</strong> {fine.paidAt ? new Date(String(fine.paidAt)).toLocaleString('en-IN') : '—'}</div>
                <div><strong>Recorded By:</strong> {String(fine.paidBy || '—')}</div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button type="button" className="btn-secondary" onClick={() => window.print()}><Icon name="printer" /> Print</button>
                <button type="button" className="btn-primary" onClick={() => closeDialog()}>Done</button>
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
            <p style={{ color: 'var(--color-text-muted)' }}>Fine management is restricted to Librarian and Admin accounts.</p>
          </div>
        )
      }

      if (this.loading) {
        return (
          <>
            <div className="page-header"><div><h1>Fines &amp; Payments</h1></div></div>
            <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>Loading fines and overdue balances...</div>
          </>
        )
      }

      if (this.errorMessage) {
        return (
          <>
            <div className="page-header"><div><h1>Fines &amp; Payments</h1></div></div>
            <div className="card" style={{ padding: '3rem', textAlign: 'center', borderColor: '#FECACA' }}>
              <h3 style={{ color: '#991B1B' }}>Unable to load fines</h3>
              <p style={{ color: 'var(--color-text-muted)', marginBottom: '1rem' }}>{this.errorMessage}</p>
              <button type="button" className="btn-primary" onClick={() => this.retry()}><Icon name="refresh-cw" /> Retry</button>
            </div>
          </>
        )
      }

      const now = new Date()
      const accruedLoans: DocumentFields[] = this.activeLoans
        .map((t): DocumentFields => {
          const calc = t.dueDate ? LibraryPolicy.calculateOverdueFine(t.issueDate || t.dueDate, t.dueDate, now) : { overdueDays: 0, fineAmount: 0 }
          return { ...t, overdueDays: calc.overdueDays, accruedFine: calc.fineAmount }
        })
        .filter(t => Number(t.accruedFine || 0) > 0)

      const toP = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? Math.round(n * 100) : 0 }
      const pendingPaise = this.fines
        .filter(f => {
          const st = String(f.status || 'PENDING').toUpperCase()
          return st === 'PENDING' || st === 'PARTIAL'
        })
        .reduce((s, f) => {
          const totalP = Number.isInteger(f.amountPaise) && Number(f.amountPaise) >= 0 ? Number(f.amountPaise) : Math.max(0, toP(f.amount || 0))
          const paidP = Number.isInteger(f.paidPaise) && Number(f.paidPaise) >= 0 ? Math.min(totalP, Number(f.paidPaise)) : Math.max(0, Math.min(totalP, toP(f.amountPaid ?? f.paidAmount ?? 0)))
          const remP = Number.isInteger(f.remainingPaise) && Number(f.remainingPaise) >= 0
            ? Math.min(totalP, Number(f.remainingPaise))
            : (f.remainingBalance !== undefined && f.remainingBalance !== null && f.remainingBalance !== '' && Number.isFinite(Number(f.remainingBalance))
              ? Math.max(0, Math.min(totalP, toP(f.remainingBalance)))
              : Math.max(0, totalP - paidP))
          return s + remP
        }, 0)
      const pendingTotal = Math.round(pendingPaise) / 100
      const collectedPaise = this.fines.reduce((s, f) => {
        const st = String(f.status || 'PENDING').toUpperCase()
        const totalP = Number.isInteger(f.amountPaise) && Number(f.amountPaise) >= 0 ? Number(f.amountPaise) : Math.max(0, toP(f.amount || 0))
        const paidRaw = f.amountPaid !== undefined ? f.amountPaid : f.paidAmount
        const paidP = Number.isInteger(f.paidPaise) && Number(f.paidPaise) >= 0
          ? Math.min(totalP, Number(f.paidPaise))
          : (st === 'PAID' && paidRaw === undefined ? totalP : Math.max(0, Math.min(totalP, toP(paidRaw || 0))))
        return s + paidP
      }, 0)
      const collectedTotal = Math.round(collectedPaise) / 100
      const isAdmin = String(user.role || '').toUpperCase() === 'ADMIN'
      const accruedTotal = accruedLoans.reduce((s, t) => s + Number(t.accruedFine || 0), 0)
      const filtered = this.getFilteredFines()

      return (
        <>
          <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h1>Fines &amp; Payments</h1>
              <p>Track overdue fines (₹{LibraryPolicy.FINE_PER_DAY}/day after due date), record full settlements, and print receipts.</p>
            </div>
            <button type="button" className="btn-secondary" onClick={() => this.retry()}><Icon name="refresh-cw" /> Refresh</button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
            <div className="card" style={{ padding: '1rem' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Pending Recorded Fines</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--color-danger)' }}>₹{pendingTotal}</div>
            </div>
            <div className="card" style={{ padding: '1rem' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Collected Fines</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--color-success)' }}>₹{collectedTotal}</div>
            </div>
            <div className="card" style={{ padding: '1rem' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Accrued (Not Yet Returned)</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#D97706' }}>₹{accruedTotal}</div>
            </div>
            <div className="card" style={{ padding: '1rem' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Policy Rate</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>₹{LibraryPolicy.FINE_PER_DAY}/day</div>
            </div>
          </div>

          <div className="card" style={{ marginBottom: '1.25rem' }}>
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <h3 className="card-title"><Icon name="indian-rupee" /> Recorded Fine Ledger ({filtered.length})</h3>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <input
                  type="search"
                  className="form-input"
                  style={{ width: '220px' }}
                  placeholder="Search member, book, receipt..."
                  value={this.searchQuery}
                  onInput={e => this.setFilter('searchQuery', e.currentTarget.value)}
                />
                <select className="form-select" value={this.statusFilter} onChange={e => this.setFilter('statusFilter', e.currentTarget.value)} aria-label="Filter fine status">
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING">Pending</option>
                  <option value="PARTIAL">Partially Paid</option>
                  <option value="PAID">Paid</option>
                  <option value="WAIVED">Waived</option>
                </select>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>No fine records match your filters.</div>
            ) : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Book</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Method / Receipt</th>
                      <th>Date</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(f => {
                      const st = String(f.status || 'PENDING').toUpperCase()
                      const paid = st === 'PAID'
                      const waived = st === 'WAIVED'
                      const totalP = Number.isInteger(f.amountPaise) && Number(f.amountPaise) >= 0 ? Number(f.amountPaise) : Math.round(Number(f.amount || 0) * 100)
                      const paidP = Number.isInteger(f.paidPaise) && Number(f.paidPaise) >= 0 ? Math.min(totalP, Number(f.paidPaise)) : Math.max(0, Math.min(totalP, Math.round(Number(f.amountPaid ?? f.paidAmount ?? 0) * 100)))
                      const bal = (paid || waived)
                        ? 0
                        : ((Number.isInteger(f.remainingPaise) && Number(f.remainingPaise) >= 0
                          ? Math.min(totalP, Number(f.remainingPaise))
                          : (f.remainingBalance !== undefined && f.remainingBalance !== null && f.remainingBalance !== '' && Number.isFinite(Number(f.remainingBalance))
                            ? Math.max(0, Math.min(totalP, Math.round(Number(f.remainingBalance) * 100)))
                            : Math.max(0, totalP - paidP))) / 100)
                      return (
                        <tr key={String(f.id)}>
                          <td>{String(f.memberEmail || f.userId)}</td>
                          <td><strong>{String(f.bookTitle || '—')}</strong></td>
                          <td>
                            <strong>₹{totalP / 100}</strong>
                            {st === 'PARTIAL' ? <><br /><small style={{ color: '#92400E' }}>Paid ₹{paidP / 100} · Due ₹{bal}</small></> : null}
                          </td>
                          <td><span className={`status-badge ${paid ? 'present' : waived ? 'active' : st === 'PARTIAL' ? 'warning' : 'danger'}`}>{st}</span></td>
                          <td>{paid || st === 'PARTIAL' ? `${String(f.paymentMethod || '')} · ${String(f.receiptNo || '')}` : waived ? `Waived: ${String(f.waiverReason || '')}` : '—'}</td>
                          <td>{f.createdAt ? new Date(String(f.createdAt)).toLocaleDateString('en-IN') : '—'}</td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                              {(paid || st === 'PARTIAL' || waived) ? (
                                <button type="button" className="btn-xs btn-secondary" onClick={() => this.openReceiptModal(f)}>Receipt</button>
                              ) : null}
                              {(!paid && !waived) ? (
                                <button type="button" className="btn-xs btn-primary" onClick={() => this.openPaymentModal(f)}>Pay</button>
                              ) : null}
                              {(!paid && !waived && isAdmin) ? (
                                <button type="button" className="btn-xs btn-secondary" style={{ color: '#991B1B' }} onClick={() => this.openWaiveModal(f)}>Waive</button>
                              ) : null}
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

          {accruedLoans.length > 0 && (
            <div className="card">
              <div className="card-header">
                <h3 className="card-title"><Icon name="alert-triangle" /> Active Overdue Loans (Accrued Preview: {accruedLoans.length})</h3>
              </div>
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr><th>Book</th><th>Member</th><th>Due Date</th><th>Overdue Days</th><th>Accrued Fine</th></tr>
                  </thead>
                  <tbody>
                    {accruedLoans.map(t => (
                      <tr key={String(t.id)}>
                        <td><strong>{String(t.bookTitle || 'Untitled')}</strong></td>
                        <td>{String(t.memberEmail || t.userId)}</td>
                        <td>{t.dueDate ? new Date(String(t.dueDate)).toLocaleDateString('en-IN') : '—'}</td>
                        <td>{Number(t.overdueDays)} day(s)</td>
                        <td style={{ color: 'var(--color-danger)', fontWeight: 700 }}>₹{Number(t.accruedFine)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p style={{ padding: '0.75rem 1.25rem', margin: 0, fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                Accrued fines are finalized and added to the ledger automatically when the book is returned in Circulation Management.
              </p>
            </div>
          )}
        </>
      )
    }
  }
}

export function LibraryFinesView() {
  const { model, portal } = usePage(createPage)
  return <>{model.content()}{portal}</>
}
