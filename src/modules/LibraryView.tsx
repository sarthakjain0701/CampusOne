import { Icon } from '../ui/Icon'
import { usePage, message } from './usePage'

import type { PageActions } from './usePage'
function createPage({refresh}:PageActions) {
  return {
  loading: true,
  timeout:undefined as number|undefined,
  dispose(){clearTimeout(this.timeout)},
  transactions: [] as DocumentFields[],
  fines: [] as DocumentFields[],
  reservations: [] as DocumentFields[],
  catalogBooks: [] as DocumentFields[],
  catalogSearch: '',
  savingReservation: false,
  errorMessage: null as string | null,

  enter() {
    if (this.loading) {
      this.fetchData();
    }
  },

  async fetchData() {
    const user = authService.getCurrentUser();
    if (!user) return;

    this.errorMessage = null;

    try {
      const db = LibraryService._getDb();
      let userEmail = (user.email || '').toLowerCase().trim();
      let studentId = user.uid || user.id;

      if (user.role === 'STUDENT' && typeof studentService !== 'undefined' && studentService.resolveStudentProfile) {
        const profile = await studentService.resolveStudentProfile(user);
        if (profile) {
          studentId = profile.id;
          if (profile.email) userEmail = profile.email.toLowerCase().trim();
        }
      }

      // Parallelize queries aligning with Firestore security rules
      const fetchPromise = Promise.all([
        db.collection('libraryTransactions').where('userId', '==', studentId).get().then(snap => {
          if (!snap.empty) return snap;
          return userEmail ? db.collection('libraryTransactions').where('memberEmail', '==', userEmail).get() : snap;
        }),
        db.collection('libraryFines').where('userId', '==', studentId).get().then(snap => {
          if (!snap.empty) return snap;
          return userEmail ? db.collection('libraryFines').where('memberEmail', '==', userEmail).get() : snap;
        }),
        LibraryService.getMemberReservations(userEmail, user.uid || studentId).catch(() => []),
        LibraryService.getBooks(50).catch(() => ({ books: [] as DocumentFields[] }))
      ]);

      const timeoutPromise = new Promise<never>((_, reject) => {this.timeout=setTimeout(() => reject(new Error('Request timed out after 8 seconds')), 8000)});
      const [transSnapshot, fineSnapshot, reservations, catalogRes] = await Promise.race([fetchPromise, timeoutPromise]);

      this.transactions = transSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      this.fines = fineSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      this.reservations = reservations || [];
      this.catalogBooks = ((catalogRes && catalogRes.books) || []).filter(b => String(b.status || 'ACTIVE').toUpperCase() === 'ACTIVE');
    } catch (err) {
      console.error("LibraryView fetch error:", err);
      this.errorMessage = message(err) || "Failed to load library records.";
    } finally {
      clearTimeout(this.timeout)
      this.loading = false;
      refresh();
    }
  },

  retry() {
    this.loading = true;
    this.errorMessage = null;
    refresh();
    this.enter();
  },

  async reserveBook(bookId: string) {
    const user = authService.getCurrentUser();
    if (!user || this.savingReservation) return;
    const role = String(user.role || '').toUpperCase();
    if (!['STUDENT', 'FACULTY', 'LAB_ASSISTANT'].includes(role)) {
      UIService.showToast('Please ask the Librarian to place a reservation for this account.', 'info');
      return;
    }
    this.savingReservation = true;
    try {
      await LibraryService.createReservation(bookId, {
        memberEmail: user.email,
        userId: user.uid || user.id,
        memberName: user.name || user.email,
        memberRole: user.role
      });
      UIService.showToast('Book reservation requested!', 'success');
      this.loading = true;
      refresh();
      await this.fetchData();
    } catch (err) {
      UIService.showToast(message(err) || 'Could not reserve book.', 'danger');
    } finally {
      this.savingReservation = false;
    }
  },

  cancelMyReservation(reservationId: string) {
    UIService.showConfirm('Cancel Reservation', 'Cancel this book reservation request?', async () => {
      try {
        await LibraryService.cancelReservation(reservationId, 'Cancelled by student');
        UIService.showToast('Reservation cancelled.', 'info');
        this.loading = true;
        refresh();
        await this.fetchData();
      } catch (err) {
        UIService.showToast(message(err) || 'Failed to cancel reservation.', 'danger');
      }
    });
  },

  content() {
    const user = authService.getCurrentUser();
    if (!user) return (<><div className="card" style={{padding: "2rem", textAlign: "center"}}>Please log in to view Library Portal.</div></>);

    if (this.loading) {
      return (<><div className="page-header"><h1>Library Portal</h1></div>
        <div className="card" style={{padding: "3rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "36px", height: "36px", border: "3px solid #E2E8F0", borderTopColor: "#2563EB", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
          <p style={{marginTop: "1rem", color: "var(--color-text-muted)"}}>Loading your library records...</p>
        </div></>);
    }

    if (this.errorMessage) {
      return (<><div className="page-header"><h1>Library Portal</h1></div>
        <div className="card" style={{padding: "3rem", textAlign: "center", borderColor: "#FECACA"}}>
          <div style={{width: "48px", height: "48px", borderRadius: "50%", background: "#FEE2E2", color: "#DC2626", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem auto"}}>
            <Icon name="alert-circle" style={{width: "28px", height: "28px"}} />
          </div>
          <h3 style={{color: "#991B1B", fontWeight: "700", marginBottom: "0.5rem"}}>Unable to load library records</h3>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", marginBottom: "1.25rem"}}>{this.errorMessage}</p>
          <button className="btn-primary" data-action="LibraryView.retry" onClick={() => { this.retry() }}>
            <Icon name="refresh-cw" /> Retry
          </button>
        </div></>);
    }

    const activeIssued = this.transactions.filter(r => r.status !== 'RETURNED');
    const overdueBooks = this.transactions.filter(r => {
      if (r.status === 'RETURNED') return false;
      if (r.status === 'OVERDUE') return true;
      return r.dueDate && new Date(r.dueDate) < new Date();
    });

    const unpaidFines = this.fines.filter(r => r.status === 'PENDING');
    let unpaidFineSum = unpaidFines.reduce((sum, r) => sum + (r.amount || 0), 0);

    // Add dynamic overdue fine for active issues if not yet logged in fines collection
    let dynamicFineSum = 0;
    activeIssued.forEach(r => {
      if (r.dueDate && window.LibraryPolicy) {
        dynamicFineSum += window.LibraryPolicy.calculateOverdueFine(r.issueDate, r.dueDate).fineAmount;
      }
    });
    const totalFineAmount = Math.max(unpaidFineSum, dynamicFineSum);

    return (<><div className="page-header">
        <div>
          <h1>LIBRARY PORTAL</h1>
          <p>My Library History, Issued Books, and Fines</p>
        </div>
      </div>


      <style>{"\n        .library-stats-grid {\n          display: grid;\n          grid-template-columns: repeat(3, minmax(0, 1fr));\n          gap: 1rem;\n          margin-bottom: 1.25rem;\n        }\n        .library-stat-card {\n          border-radius: 14px;\n          padding: 0.9rem 1.15rem;\n          display: flex;\n          align-items: center;\n          gap: 0.9rem;\n          box-shadow: 0 4px 12px rgba(7, 29, 73, 0.05);\n          border: 1px solid rgba(255, 255, 255, 0.5);\n          transition: transform 0.2s ease, box-shadow 0.2s ease;\n          min-width: 0;\n        }\n        .library-stat-card:hover {\n          transform: translateY(-2px);\n          box-shadow: 0 8px 18px rgba(7, 29, 73, 0.1);\n        }\n        .library-stat-icon-wrapper {\n          width: 40px;\n          height: 40px;\n          border-radius: 10px;\n          display: flex;\n          align-items: center;\n          justify-content: center;\n          flex-shrink: 0;\n        }\n        .library-stat-title {\n          font-size: 0.78rem;\n          font-weight: 700;\n          text-transform: uppercase;\n          letter-spacing: 0.04em;\n          margin: 0 0 2px;\n          line-height: 1.2;\n        }\n        .library-stat-value {\n          font-size: 1.45rem;\n          font-weight: 800;\n          line-height: 1.1;\n          margin: 0 0 2px;\n        }\n        .library-stat-desc {\n          font-size: 0.76rem;\n          font-weight: 500;\n          opacity: 0.85;\n        }\n        \n        /* THEMES */\n        .library-stat-blue {\n          background: linear-gradient(145deg, #EFF6FF 0%, #DBEAFE 100%);\n          border-color: #BFDBFE;\n          color: #1E3A8A;\n        }\n        .library-stat-blue .library-stat-icon-wrapper {\n          background: #3B82F6;\n          color: white;\n        }\n        \n        .library-stat-amber {\n          background: linear-gradient(145deg, #FEF3C7 0%, #FDE68A 100%);\n          border-color: #FCD34D;\n          color: #92400E;\n        }\n        .library-stat-amber .library-stat-icon-wrapper {\n          background: #F59E0B;\n          color: white;\n        }\n        \n        .library-stat-green {\n          background: linear-gradient(145deg, #ECFDF5 0%, #D1FAE5 100%);\n          border-color: #A7F3D0;\n          color: #065F46;\n        }\n        .library-stat-green .library-stat-icon-wrapper {\n          background: #0F766E;\n          color: white;\n        }\n\n        @media (max-width: 900px) {\n          .library-stats-grid {\n            grid-template-columns: repeat(2, minmax(0, 1fr));\n          }\n        }\n        @media (max-width: 640px) {\n          .library-stats-grid {\n            grid-template-columns: 1fr;\n          }\n        }\n      "}</style>

      <div className="library-stats-grid">

        <div className="library-stat-card library-stat-blue">
          <div className="library-stat-icon-wrapper">
            <Icon name="book-open" style={{width: "20px", height: "20px"}} />
          </div>
          <div style={{minWidth: "0"}}>
            <div className="library-stat-title">Currently Issued</div>
            <div className="library-stat-value">{activeIssued.length}</div>
            <div className="library-stat-desc">Active borrowings</div>
          </div>
        </div>


        <div className="library-stat-card library-stat-amber">
          <div className="library-stat-icon-wrapper">
            <Icon name="alert-triangle" style={{width: "20px", height: "20px"}} />
          </div>
          <div style={{minWidth: "0"}}>
            <div className="library-stat-title">Overdue Books</div>
            <div className="library-stat-value">{overdueBooks.length}</div>
            <div className="library-stat-desc">{overdueBooks.length > 0 ? 'Action required' : 'No overdue items'}</div>
          </div>
        </div>


        <div className="library-stat-card library-stat-green">
          <div className="library-stat-icon-wrapper">
            <Icon name="indian-rupee" style={{width: "20px", height: "20px"}} />
          </div>
          <div style={{minWidth: "0"}}>
            <div className="library-stat-title">Pending Fine</div>
            <div className="library-stat-value">₹{totalFineAmount}</div>
            <div className="library-stat-desc">Outstanding library fines</div>
          </div>
        </div>
      </div>


      <div className="card" style={{marginBottom: "1.25rem"}}>
        <div className="card-header" style={{display: "flex", justifyContent: "space-between", alignItems: "center"}}>
          <h3 className="card-title"><Icon name="book" /> My Issued Books</h3>
        </div>

        {this.transactions.length === 0 ? (<><div style={{padding: "2rem", textAlign: "center", color: "var(--color-text-muted)"}}>
            You have no issued books.
          </div></>) : (<><div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Book Title</th>
                  <th>Issue Date</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Fine</th>
                </tr>
              </thead>
              <tbody>
                {this.transactions.map(r => {
                  const statusInfo = window.LibraryPolicy
                    ? window.LibraryPolicy.getTransactionStatus({status:r.status,dueDate:r.dueDate})
                    : { label: r.status, variant: r.status === 'OVERDUE' ? 'danger' : 'present' };

                  const dynamicFine = (r.status !== 'RETURNED' && window.LibraryPolicy && r.dueDate)
                    ? window.LibraryPolicy.calculateOverdueFine(r.issueDate, r.dueDate).fineAmount
                    : 0;

                  const fineDisp = Math.max(r.fineAmount || 0, dynamicFine);

                  return (<tr key={r.id}>
                      <td><strong>{r.bookTitle || 'Untitled Book'}</strong></td>
                      <td>{r.issueDate ? new Date(r.issueDate).toLocaleDateString() : '-'}</td>
                      <td><strong style={{color: statusInfo.variant === 'danger' ? 'var(--color-danger)' : 'inherit'}}>{r.dueDate ? new Date(r.dueDate).toLocaleDateString() : '-'}</strong></td>
                      <td>
                        <span className={`status-badge ${statusInfo.variant}`}>{statusInfo.label}</span>
                      </td>
                      <td>{fineDisp > 0 ? `₹${fineDisp}` : '₹0'}</td>
                    </tr>);
                })}
              </tbody>
            </table>
          </div></>)}
      </div>

      <div className="card" style={{marginBottom: "1.25rem"}}>
        <div className="card-header" style={{display: "flex", justifyContent: "space-between", alignItems: "center"}}>
          <h3 className="card-title"><Icon name="calendar-clock" /> My Reservations ({this.reservations.length})</h3>
        </div>
        {this.reservations.length === 0 ? (
          <div style={{padding: "1.5rem", textAlign: "center", color: "var(--color-text-muted)"}}>You have no book reservations.</div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead><tr><th>Book</th><th>Requested</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {this.reservations.map(r => {
                  const st = String(r.status || 'PENDING').toUpperCase();
                  return (
                    <tr key={String(r.id)}>
                      <td><strong>{String(r.bookTitle || 'Untitled')}</strong></td>
                      <td>{r.createdAt ? new Date(String(r.createdAt)).toLocaleDateString('en-IN') : '-'}</td>
                      <td><span className={`status-badge ${st === 'READY' || st === 'FULFILLED' ? 'present' : st === 'CANCELLED' ? 'danger' : 'warning'}`}>{st}</span></td>
                      <td>
                        {(st === 'PENDING' || st === 'READY') ? (
                          <button type="button" className="btn-xs btn-secondary" style={{color: "var(--color-danger)"}} onClick={() => this.cancelMyReservation(String(r.id))}>Cancel</button>
                        ) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header" style={{display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem"}}>
          <h3 className="card-title"><Icon name="library" /> Browse &amp; Reserve Books</h3>
          <input
            type="search"
            className="form-input"
            style={{width: "240px"}}
            placeholder="Filter catalog by title or author..."
            value={this.catalogSearch}
            onInput={e => { this.catalogSearch = e.currentTarget.value; refresh(); }}
          />
        </div>
        {(() => {
          const q = this.catalogSearch.trim().toLowerCase();
          const list = q
            ? this.catalogBooks.filter(b => [b.title, b.author, b.category, b.isbn].filter(Boolean).join(' ').toLowerCase().includes(q))
            : this.catalogBooks;
          const activeResBookIds = new Set(this.reservations.filter(r => r.status === 'PENDING' || r.status === 'READY').map(r => String(r.bookId)));
          if (list.length === 0) {
            return <div style={{padding: "1.5rem", textAlign: "center", color: "var(--color-text-muted)"}}>No matching books found in catalog.</div>;
          }
          return (
            <div className="table-responsive">
              <table className="data-table">
                <thead><tr><th>Title</th><th>Author</th><th>Category</th><th>Available</th><th>Action</th></tr></thead>
                <tbody>
                  {list.slice(0, 25).map(b => {
                    const reserved = activeResBookIds.has(String(b.id));
                    return (
                      <tr key={String(b.id)}>
                        <td><strong>{String(b.title)}</strong><br /><small style={{color: "var(--color-text-muted)"}}>ISBN: {String(b.isbn || 'N/A')}</small></td>
                        <td>{String(b.author || '-')}</td>
                        <td>{String(b.category || 'General')}</td>
                        <td><strong style={{color: Number(b.availableCopies || 0) > 0 ? 'var(--color-success)' : 'var(--color-danger)'}}>{Number(b.availableCopies || 0)}</strong> / {Number(b.totalCopies || 0)}</td>
                        <td>
                          {reserved ? (
                            <span className="status-badge warning">Reserved</span>
                          ) : (
                            <button type="button" className="btn-xs btn-primary" disabled={this.savingReservation} onClick={() => void this.reserveBook(String(b.id))}>Reserve</button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        })()}
      </div></>);
  }

  }
}

export function LibraryView() {
  const {model, portal}=usePage(createPage)
  return <>{model.content()}{portal}</>
}
