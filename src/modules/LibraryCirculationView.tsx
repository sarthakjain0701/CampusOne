import { Icon } from '../ui/Icon'
import { usePage, input, message } from './usePage'
import { useState, useReducer, useLayoutEffect } from 'react'

import type { PageActions } from './usePage'
function createPage({refresh, showDialog, closeDialog}:PageActions) {
  return {
  saving:false,
  transactions: [] as DocumentFields[],
  loading: true,

  enter() {
    if (this.loading) {
      this.fetchTransactions();
    }
  },

  dispose(){LibraryService.stopListening()},
  fetchTransactions() {
    LibraryService.listenToActiveTransactions((data) => {
      this.transactions = data;
      this.loading = false;

      refresh();
    });
  },

  content() {
    if (this.loading) {
      return (<><div className="page-header">
          <div><h1>Circulation Management</h1></div>
        </div>
        <div className="card" style={{padding: "3rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "36px", height: "36px", border: "3px solid #E2E8F0", borderTopColor: "#2563EB", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
          <p style={{marginTop: "1rem", color: "var(--color-text-muted)"}}>Loading active transactions...</p>
        </div></>);
    }

    return (<><div className="page-header">
        <div>
          <h1>Circulation Management</h1>
          <p>Issue books, process returns, and manage overdue items.</p>
        </div>
        <div style={{display: "flex", gap: "0.75rem"}}>
          <button className="btn-primary" data-action="LibraryCirculationView.openIssueModal" onClick={() => { this.openIssueModal() }}>
            <Icon name="book-up" /> Issue Book
          </button>
          <button className="btn-secondary" data-action="LibraryCirculationView.openReturnModal" onClick={() => { this.openReturnModal() }}>
            <Icon name="book-down" /> Return Book
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-header" style={{display: "flex", justifyContent: "space-between", alignItems: "center"}}>
          <h3 className="card-title"><Icon name="arrow-right-left" /> Active Transactions</h3>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Book Title</th>
                <th>Copy ID</th>
                <th>Borrower (User ID)</th>
                <th>Issue Date</th>
                <th>Due Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="circulation-table-body">
              {this.renderTableRows()}
            </tbody>
          </table>
        </div>
      </div></>);
  },

  renderTableRows() {
    if (this.transactions.length === 0) {
      return (<><tr><td colSpan={7} style={{textAlign: "center"}}>No active transactions.</td></tr></>);
    }

    return this.transactions.map(t => {
      const statusInfo = window.LibraryPolicy
        ? window.LibraryPolicy.getTransactionStatus({status:t.status,dueDate:t.dueDate})
        : { label: t.status, variant: t.status === 'OVERDUE' ? 'danger' : 'present' };

      return (<tr key={t.id}>
          <td><strong>{t.bookTitle || 'Untitled Book'}</strong></td>
          <td><small style={{color: "var(--color-text-muted)"}}>{t.copyId || t.accessionNumber || '-'}</small></td>
          <td><strong>{t.memberName || t.memberEmail || t.userId}</strong></td>
          <td>{t.issueDate ? new Date(t.issueDate).toLocaleDateString() : '-'}</td>
          <td><strong style={{color: statusInfo.variant === 'danger' ? 'var(--color-danger)' : 'inherit'}}>{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '-'}</strong></td>
          <td><span className={`status-badge ${statusInfo.variant}`}>{statusInfo.label}</span></td>
          <td>
            <div style={{display: "flex", gap: "0.4rem", alignItems: "center"}}>
              <button className="btn-xs btn-secondary" data-action="LibraryCirculationView.processReturn" onClick={() => { this.processReturn(t.id) }}>
                Return
              </button>
              <button className="btn-xs btn-outline" style={{border: "1px solid var(--color-border)", background: "white", padding: "0.25rem 0.5rem", borderRadius: "4px", fontSize: "0.75rem", cursor: "pointer"}} data-action="LibraryCirculationView.processReissue" onClick={() => { this.processReissue(t.id) }}>
                Reissue
              </button>
            </div>
          </td>
        </tr>);
    });
  },

  async openIssueModal() {
    const res = await LibraryService.getBooks(50);
    const books = res.books || [];
    const availableBooks = books.filter(b => b.availableCopies > 0);

    showDialog(<IssueDialog initial={availableBooks} closeDialog={closeDialog} submitIssueForm={e=>this.submitIssueForm(e)} />);
  },

  async submitIssueForm(e:React.FormEvent) {
    e.preventDefault();
    if(this.saving)return
    const userId = input('issue-user-id').value;
    const bookId = input('issue-book-id').value;
    const copyId = input('issue-copy-id').value;

    this.saving=true
    try {
      await LibraryService.issueBook(userId, bookId, copyId);
      UIService.showToast("Book issued successfully!", "success");
      closeDialog();
    } catch (err) {
      UIService.showToast(message(err) || "Failed to issue book.", "danger");
      console.error(err);
    } finally {this.saving=false}
  },

  openReturnModal() {
    const modalId = 'pams-return-book-modal';


    const modalHtml = (<><div id={modalId} style={{position: "fixed", top: "0", left: "0", width: "100vw", height: "100vh", background: "rgba(15,23,42,0.8)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: "999", padding: "1rem"}}>
        <div style={{background: "white", borderRadius: "16px", width: "500px", maxWidth: "100%", boxShadow: "0 20px 40px rgba(0,0,0,0.3)", overflow: "hidden", border: "1px solid var(--color-border)", animation: "fadeIn 0.2s ease-out"}}>
          <div style={{background: "var(--color-navy-dark)", color: "white", padding: "1.25rem 1.5rem", display: "flex", justifyContent: "space-between", alignItems: "center"}}>
            <div style={{display: "flex", alignItems: "center", gap: "0.6rem"}}>
              <Icon name="book-down" style={{color: "#60A5FA"}} />
              <h3 style={{margin: "0", fontSize: "1.15rem", fontWeight: "800"}}>RETURN BOOK</h3>
            </div>
            <button onClick={() => { closeDialog() }} style={{background: "none", border: "none", color: "white", cursor: "pointer"}}>✕</button>
          </div>

          <div style={{padding: "1.5rem"}}>
            <form onSubmit={event => { this.submitReturnForm(event) }}>
              <div className="form-group" style={{marginBottom: "1.5rem"}}>
                <label className="form-label">Select Active Transaction *</label>
                <select id="return-transaction-id" className="form-select" required>
                  <option value="">-- Select Transaction --</option>
                  {this.transactions.map(t => (<option key={t.id} value={t.id}>{t.bookTitle} (User: {t.userId})</option>))}
                </select>
              </div>

              <div style={{display: "flex", justifyContent: "flex-end", gap: "0.75rem"}}>
                <button type="button" className="btn-secondary" onClick={() => { closeDialog() }}>Cancel</button>
                <button type="submit" className="btn-primary"><Icon name="check" /> Confirm Return</button>
              </div>
            </form>
          </div>
        </div>
      </div></>);

    showDialog(modalHtml);

  },

  async submitReturnForm(e:React.FormEvent) {
    e.preventDefault();
    const transactionId = input('return-transaction-id').value;
    this.processReturn(transactionId);
    closeDialog();
  },

  processReturn(transactionId:string) {
    UIService.showConfirm("Confirm Return", "Are you sure you want to return this book?", async () => {
      try {
        await LibraryService.returnBook(transactionId);
        UIService.showToast("Book returned successfully! Any applicable fines have been recorded.", "success");
      } catch (err) {
        UIService.showToast(message(err) || "Failed to return book.", "danger");
        console.error(err);
      }
    });
  },

  processReissue(transactionId:string) {
    UIService.showConfirm("Reissue Book", "Are you sure you want to reissue this book for another 15 days?", async () => {
      try {
        const res = await LibraryService.reissueBook(transactionId);
        UIService.showToast(`Book reissued successfully! New due date: ${new Date(res.dueDate).toLocaleDateString()}`, "success");
      } catch (err) {
        UIService.showToast(message(err) || "Failed to reissue book.", "danger");
        console.error(err);
      }
    });
  }

  }
}

export function LibraryCirculationView() {
  const {model, portal}=usePage(createPage)
  return <>{model.content()}{portal}</>
}

function IssueDialog({initial,submitIssueForm,closeDialog}:{initial:DocumentFields[];submitIssueForm:(event:React.FormEvent)=>void;closeDialog:()=>void}) {
  const modalId='pams-issue-book-modal'
  const [availableBooks,setBooks]=useState(initial)
  const [revision,update]=useReducer((v:number)=>v+1,0)
  const [book,setBook]=useState('')
  const [copies,setCopies]=useState<DocumentFields[]>([])
  const [label,setLabel]=useState('-- Select Book First --')
  const [query,searchDropdown]=useState<string|null>(null)
  function loadAvailableCopies(id:string){
    setBook(id)
    setCopies([])
    setLabel(id?'Loading copies...':'-- Select Book First --')
  }
  useLayoutEffect(()=>{
    if(query===null)return
    let active=true
    const timer=setTimeout(async()=>{
      try {
        const results=await LibraryService.searchBooks(query.trim(),50)
        if(!active)return
        setBooks(results.filter(b=>b.availableCopies>0))
        loadAvailableCopies('')
        update()
      } catch(error){console.error('Error searching dropdown books:',error)}
    },400)
    return ()=>{active=false;clearTimeout(timer)}
  },[query])
  useLayoutEffect(()=>{
    if(!book)return
    let active=true
    LibraryService.getBookCopies(book).then(rows=>{
      if(!active)return
      const available=rows.filter(c=>c.status==='AVAILABLE')
      setCopies(available)
      setLabel(available.length?'-- Select a Copy --':'No available copies')
    }).catch(()=>{
      if(!active)return
      UIService.showToast('Failed to load copies.','danger')
      setLabel('Error loading copies')
    })
    return ()=>{active=false}
  },[book])
  const copyOptions=<><option value="">{label}</option>{copies.map(c=><option key={c.id} value={c.id}>{c.id} (Condition: {c.condition})</option>)}</>
  const body=(<><div id={modalId} style={{position: "fixed", top: "0", left: "0", width: "100vw", height: "100vh", background: "rgba(15,23,42,0.8)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: "999", padding: "1rem"}}>
        <div style={{background: "white", borderRadius: "16px", width: "500px", maxWidth: "100%", boxShadow: "0 20px 40px rgba(0,0,0,0.3)", overflow: "hidden", border: "1px solid var(--color-border)", animation: "fadeIn 0.2s ease-out"}}>
          <div style={{background: "var(--color-navy-dark)", color: "white", padding: "1.25rem 1.5rem", display: "flex", justifyContent: "space-between", alignItems: "center"}}>
            <div style={{display: "flex", alignItems: "center", gap: "0.6rem"}}>
              <Icon name="book-up" style={{color: "#60A5FA"}} />
              <h3 style={{margin: "0", fontSize: "1.15rem", fontWeight: "800"}}>ISSUE BOOK</h3>
            </div>
            <button onClick={() => { closeDialog() }} style={{background: "none", border: "none", color: "white", cursor: "pointer"}}>✕</button>
          </div>

          <div style={{padding: "1.5rem"}}>
            <form onSubmit={event => { submitIssueForm(event) }}>
              <div className="form-group" style={{marginBottom: "1rem"}}>
                <label className="form-label">User Email / ID *</label>
                <input type="text" id="issue-user-id" className="form-input" placeholder="e.g. student@poornima.edu.in" required />
              </div>
              <div className="form-group" style={{marginBottom: "1.5rem"}}>
                <label className="form-label">Search & Select Book *</label>
                <input type="text" id="issue-book-search" className="form-input" style={{marginBottom: "0.5rem"}} placeholder="Search book title..." onKeyUp={event => { searchDropdown(event.currentTarget.value) }} />
                <select key={revision} id="issue-book-id" className="form-select" onChange={event => { loadAvailableCopies(event.currentTarget.value) }} required>
                  <option value="">-- Select a Book --</option>
                  {availableBooks.map(b => (<option key={b.id} value={b.id}>{b.title} ({b.availableCopies} available)</option>))}
                </select>
              </div>
              <div className="form-group" style={{marginBottom: "1.5rem"}}>
                <label className="form-label">Select Physical Copy *</label>
                <select key={book} id="issue-copy-id" className="form-select" required disabled={!copies.length}>
                  {copyOptions}
                </select>
              </div>

              <div style={{display: "flex", justifyContent: "flex-end", gap: "0.75rem"}}>
                <button type="button" className="btn-secondary" onClick={() => { closeDialog() }}>Cancel</button>
                <button type="submit" className="btn-primary"><Icon name="check" /> Confirm Issue</button>
              </div>
            </form>
          </div>
        </div>
      </div></>);


  return body
}
