import { Icon } from '../ui/Icon'
import { usePage, input, message } from './usePage'

import type { PageActions } from './usePage'
function createPage({refresh, showDialog, closeDialog}:PageActions) {
  return {
  saving:false,
  books: [] as DocumentFields[],
  loading: true,
  errorMessage: null as string | null,
  lastVisible: null as QueryDocument | null,
  hasMore: true,
  searchTimeout: undefined as number | undefined,

  dispose(){clearTimeout(this.searchTimeout)},
  enter() {
    if (this.loading) {
      this.fetchBooks();
    }
  },

  async fetchBooks(loadMore = false) {
    this.errorMessage = null;
    try {
      if (!loadMore) {
        this.books = [];
        this.lastVisible = null;
        this.hasMore = true;
      }
      const res = await LibraryService.getBooks(50, this.lastVisible);
      this.books = [...this.books, ...(res.books || [])];
      this.lastVisible = res.lastVisible;
      if (!res.books || res.books.length < 50) this.hasMore = false;

      this.loading = false;
      refresh();
    } catch (error) {
      console.error("LibraryBooksView fetch error:", error);
      this.errorMessage = message(error) || "Failed to load library books.";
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

  content() {
    if (this.loading) {
      return (<><div className="page-header">
          <div><h1>Books & Inventory</h1></div>
        </div>
        <div className="card" style={{padding: "3rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "36px", height: "36px", border: "3px solid #E2E8F0", borderTopColor: "#2563EB", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
          <p style={{marginTop: "1rem", color: "var(--color-text-muted)"}}>Loading books from Firestore...</p>
        </div></>);
    }

    if (this.errorMessage) {
      return (<><div className="page-header">
          <div><h1>Books & Inventory</h1></div>
        </div>
        <div className="card" style={{padding: "3rem", textAlign: "center", borderColor: "#FECACA"}}>
          <div style={{width: "48px", height: "48px", borderRadius: "50%", background: "#FEE2E2", color: "#DC2626", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem auto"}}>
            <Icon name="alert-circle" style={{width: "28px", height: "28px"}} />
          </div>
          <h3 style={{color: "#991B1B", fontWeight: "700", marginBottom: "0.5rem"}}>Unable to load library catalog</h3>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", marginBottom: "1.25rem"}}>{this.errorMessage}</p>
          <button className="btn-primary" data-action="LibraryBooksView.retry" onClick={() => { this.retry() }}>
            <Icon name="refresh-cw" /> Retry
          </button>
        </div></>);
    }

    return (<><div className="page-header">
        <div>
          <h1>Books & Inventory</h1>
          <p>Manage library books, catalog, and physical copies.</p>
        </div>
        <button className="btn-primary" data-action="LibraryBooksView.openAddBookModal" onClick={() => { this.openAddBookModal() }}>
          <Icon name="book-plus" /> Add New Book
        </button>
      </div>

      <div className="card">
        <div className="card-header" style={{display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", flexWrap: "wrap"}}>
          <h3 className="card-title" style={{display: "inline-flex", alignItems: "center", gap: "0.5rem", margin: 0}}><Icon name="library" aria-hidden="true" /> <span>Book Catalog</span></h3>
          <div className="search-box">
            <Icon name="search" aria-hidden="true" />
            <input type="search" id="library-book-search" className="search-input" aria-label="Search books by title, author, or ISBN" placeholder="Search title, author, ISBN..." onKeyUp={event => { this.filterBooks(event.currentTarget.value) }} onChange={event => { this.filterBooks(event.currentTarget.value) }} />
          </div>
        </div>

        {this.books.length === 0 ? (<><div style={{padding: "2rem", textAlign: "center", color: "var(--color-text-muted)"}}>
            No books found in the library catalog.
          </div></>) : (<><div className="table-responsive">
            <table className="data-table" id="books-table">
              <thead>
                <tr>
                  <th>Title & Info</th>
                  <th>Author</th>
                  <th>Category</th>
                  <th>Total Copies</th>
                  <th>Available</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {this.books.map(b => (<tr key={b.id}>
                    <td>
                      <strong>{b.title}</strong>
                      <br /><small style={{color: "var(--color-text-muted)"}}>ISBN: {b.isbn || 'N/A'}</small>
                    </td>
                    <td>{b.author}</td>
                    <td>{b.category || 'General'}</td>
                    <td>{b.totalCopies}</td>
                    <td><strong style={{color: b.availableCopies > 0 ? 'var(--color-success)' : 'var(--color-danger)'}}>{b.availableCopies}</strong></td>
                    <td><span className={`status-badge ${b.status === 'ACTIVE' ? 'present' : 'danger'}`}>{b.status}</span></td>
                    <td>
                      <div style={{display: "inline-flex", gap: "0.35rem", flexWrap: "nowrap", alignItems: "center"}}>
                        <button type="button" className="btn-xs btn-secondary" data-action="LibraryBooksView.openAddCopiesModal" onClick={() => { this.openAddCopiesModal(b.id) }} aria-label="Add physical copies" title="Add Physical Copies">
                          <Icon name="plus-circle" style={{width: "14px", height: "14px"}} aria-hidden="true" />
                        </button>
                        <button type="button" className="btn-xs btn-secondary" data-action="LibraryBooksView.openEditBookModal" onClick={() => { this.openEditBookModal(b.id) }} aria-label="Edit book" title="Edit Book">
                          <Icon name="edit-2" style={{width: "14px", height: "14px"}} aria-hidden="true" />
                        </button>
                        {b.status === 'ARCHIVED' ? (
                          <button type="button" className="btn-xs btn-secondary" data-action="LibraryBooksView.restoreBook" onClick={() => { this.restoreBook(b.id) }} aria-label="Restore book" title="Restore Book">
                            <Icon name="rotate-ccw" style={{width: "14px", height: "14px"}} aria-hidden="true" />
                          </button>
                        ) : (
                          <button type="button" className="btn-xs btn-secondary" data-action="LibraryBooksView.archiveBook" onClick={() => { this.archiveBook(b.id) }} aria-label="Archive book" title="Archive Book">
                            <Icon name="archive" style={{width: "14px", height: "14px"}} aria-hidden="true" />
                          </button>
                        )}
                        <button type="button" className="btn-xs btn-secondary" style={{color: "var(--color-danger)"}} data-action="LibraryBooksView.deleteBook" onClick={() => { this.deleteBook(b.id) }} aria-label="Delete book" title="Delete Book">
                          <Icon name="trash-2" style={{width: "14px", height: "14px"}} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>
          {this.hasMore ? (<><div style={{padding: "1.5rem", textAlign: "center"}}>
            <button className="btn-secondary" data-action="LibraryBooksView.fetchBooks" onClick={() => { this.fetchBooks(true) }}>
              Load More Books
            </button>
          </div></>) : ''}</>)}
      </div></>);
  },

  filterBooks(query:string) {
    if (this.searchTimeout) clearTimeout(this.searchTimeout);
    this.searchTimeout = setTimeout(async () => {
      const q = query.trim();
      if (!q) {
        this.fetchBooks(false);
        return;
      }
      try {
        const searched = await LibraryService.searchBooks(q, 50);
        this.books = searched;
        this.hasMore = false; // Disable load more during search
        refresh();
      } catch (err) {
        console.error("Search error:", err);
      }
    }, 400);
  },

  openAddBookModal() {
    const modalId = 'pams-add-book-modal';


    const modalHtml = (<><div id={modalId} style={{position: "fixed", top: "0", left: "0", width: "100vw", height: "100vh", background: "rgba(15,23,42,0.8)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: "999", padding: "1rem"}}>
        <div style={{background: "white", borderRadius: "16px", width: "600px", maxWidth: "100%", boxShadow: "0 20px 40px rgba(0,0,0,0.3)", overflow: "hidden", border: "1px solid var(--color-border)", animation: "fadeIn 0.2s ease-out", display: "flex", flexDirection: "column", maxHeight: "90vh"}}>

          <div style={{background: "var(--color-navy-dark)", color: "white", padding: "1.25rem 1.5rem", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: "0"}}>
            <div style={{display: "flex", alignItems: "center", gap: "0.6rem"}}>
              <Icon name="book-plus" style={{color: "#60A5FA"}} />
              <h3 style={{margin: "0", fontSize: "1.15rem", fontWeight: "800"}}>ADD NEW BOOK</h3>
            </div>
            <button onClick={() => { closeDialog() }} style={{background: "none", border: "none", color: "white", cursor: "pointer"}}>✕</button>
          </div>

          <div style={{padding: "1.5rem", overflowY: "auto", flexGrow: "1"}}>
            <form onSubmit={event => { this.submitAddBookForm(event) }}>
              <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
                <div className="form-group">
                  <label className="form-label">ISBN *</label>
                  <input type="text" id="book-isbn" className="form-input" required />
                </div>
                <div className="form-group">
                  <label className="form-label">Category *</label>
                  <select id="book-category" className="form-select" required>
                    <option value="Computer Science">Computer Science</option>
                    <option value="Engineering">Engineering</option>
                    <option value="Mathematics">Mathematics</option>
                    <option value="Physics">Physics</option>
                    <option value="Management">Management</option>
                  </select>
                </div>
              </div>

              <div className="form-group" style={{marginBottom: "1rem"}}>
                <label className="form-label">Book Title *</label>
                <input type="text" id="book-title" className="form-input" required />
              </div>

              <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1.5rem"}}>
                <div className="form-group">
                  <label className="form-label">Author *</label>
                  <input type="text" id="book-author" className="form-input" required />
                </div>
                <div className="form-group">
                  <label className="form-label">Publisher *</label>
                  <input type="text" id="book-publisher" className="form-input" required />
                </div>
              </div>

              <div style={{display: "flex", justifyContent: "flex-end", gap: "0.75rem"}}>
                <button type="button" className="btn-secondary" onClick={() => { closeDialog() }}>Cancel</button>
                <button type="submit" className="btn-primary"><Icon name="check" /> Save Book</button>
              </div>
            </form>
          </div>
        </div>
      </div></>);

    showDialog(modalHtml);

  },

  async submitAddBookForm(e:React.FormEvent) {
    e.preventDefault();
    if(this.saving)return
    const payload = {
      isbn: input('book-isbn').value,
      title: input('book-title').value,
      author: input('book-author').value,
      publisher: input('book-publisher').value,
      category: input('book-category').value,
    };

    this.saving=true
    try {
      await LibraryService.addBook(payload);
      UIService.showToast("Book added successfully!", "success");
      closeDialog();
      this.loading = true;
      refresh();
      await this.fetchBooks();
    } catch (err) {
      UIService.showToast("Failed to add book.", "danger");
      console.error(err);
    } finally {this.saving=false}
  },

  openAddCopiesModal(bookId:string) {
    const book = this.books.find(b => b.id === bookId);
    if(!book) return;

    const modalId = 'pams-add-copy-modal';


    const modalHtml = (<><div id={modalId} style={{position: "fixed", top: "0", left: "0", width: "100vw", height: "100vh", background: "rgba(15,23,42,0.8)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: "999", padding: "1rem"}}>
        <div style={{background: "white", borderRadius: "16px", width: "500px", maxWidth: "100%", boxShadow: "0 20px 40px rgba(0,0,0,0.3)", overflow: "hidden", border: "1px solid var(--color-border)", animation: "fadeIn 0.2s ease-out"}}>
          <div style={{background: "var(--color-navy-dark)", color: "white", padding: "1.25rem 1.5rem", display: "flex", justifyContent: "space-between", alignItems: "center"}}>
            <div style={{display: "flex", alignItems: "center", gap: "0.6rem"}}>
              <Icon name="layers" style={{color: "#60A5FA"}} />
              <h3 style={{margin: "0", fontSize: "1.15rem", fontWeight: "800"}}>ADD COPIES</h3>
            </div>
            <button onClick={() => { closeDialog() }} style={{background: "none", border: "none", color: "white", cursor: "pointer"}}>✕</button>
          </div>

          <div style={{padding: "1.5rem"}}>
            <p style={{marginBottom: "1rem", color: "var(--color-text-muted)"}}>Add physical copies for <strong>{book.title}</strong>.</p>
            <form onSubmit={event => { this.submitAddCopiesForm(event, bookId) }}>
              <div className="form-group" style={{marginBottom: "1rem"}}>
                <label className="form-label">Number of Copies *</label>
                <input type="number" id="copy-count" className="form-input" min="1" max="50" required />
              </div>
              <div className="form-group" style={{marginBottom: "1.5rem"}}>
                <label className="form-label">Condition *</label>
                <select id="copy-condition" className="form-select" required>
                  <option value="GOOD">Good</option>
                  <option value="NEW">New</option>
                  <option value="FAIR">Fair</option>
                </select>
              </div>
              <div style={{display: "flex", justifyContent: "flex-end", gap: "0.75rem"}}>
                <button type="button" className="btn-secondary" onClick={() => { closeDialog() }}>Cancel</button>
                <button type="submit" className="btn-primary"><Icon name="check" /> Add Copies</button>
              </div>
            </form>
          </div>
        </div>
      </div></>);

    showDialog(modalHtml);

  },

  async submitAddCopiesForm(e:React.FormEvent, bookId:string) {
    e.preventDefault();
    if(this.saving)return
    const count = parseInt(input('copy-count').value, 10);
    const condition = input('copy-condition').value;

    this.saving=true
    try {
      await LibraryService.addCopies(bookId, count, condition);
      UIService.showToast(`Successfully added ${count} copies!`, "success");
      closeDialog();
      this.loading = true;
      refresh();
      await this.fetchBooks();
    } catch (err) {
      UIService.showToast(message(err) || "Failed to add copies.", "danger");
      console.error(err);
    } finally {this.saving=false}
  },

  openEditBookModal(bookId:string) {
    const book = this.books.find(b => b.id === bookId);
    if (!book) return;
    const categories = ['Computer Science', 'Engineering', 'Mathematics', 'Physics', 'Management', 'Electronics', 'General'];
    if (book.category && !categories.includes(String(book.category))) {
      categories.push(String(book.category));
    }

    showDialog(
      <div style={{position: "fixed", inset: 0, background: "rgba(15,23,42,0.8)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 999, padding: "1rem"}}>
        <div style={{background: "white", borderRadius: "16px", width: "600px", maxWidth: "100%", boxShadow: "0 20px 40px rgba(0,0,0,0.3)", overflow: "hidden", display: "flex", flexDirection: "column", maxHeight: "90vh"}}>
          <div style={{background: "var(--color-navy-dark)", color: "white", padding: "1.25rem 1.5rem", display: "flex", justifyContent: "space-between", alignItems: "center"}}>
            <div style={{display: "flex", alignItems: "center", gap: "0.6rem"}}>
              <Icon name="edit-2" style={{color: "#60A5FA"}} />
              <h3 style={{margin: 0, fontSize: "1.1rem", fontWeight: 800}}>EDIT BOOK</h3>
            </div>
            <button type="button" onClick={() => { closeDialog() }} style={{background: "none", border: "none", color: "white", cursor: "pointer"}} aria-label="Close">✕</button>
          </div>
          <div style={{padding: "1.5rem", overflowY: "auto"}}>
            <form onSubmit={event => { this.submitEditBookForm(event, bookId) }}>
              <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
                <div className="form-group">
                  <label className="form-label" htmlFor="edit-book-isbn">ISBN *</label>
                  <input type="text" id="edit-book-isbn" className="form-input" defaultValue={String(book.isbn || '')} required />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="edit-book-category">Category *</label>
                  <select id="edit-book-category" className="form-select" defaultValue={String(book.category || 'General')} required>
                    {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-group" style={{marginBottom: "1rem"}}>
                <label className="form-label" htmlFor="edit-book-title">Book Title *</label>
                <input type="text" id="edit-book-title" className="form-input" defaultValue={String(book.title || '')} required />
              </div>
              <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1.5rem"}}>
                <div className="form-group">
                  <label className="form-label" htmlFor="edit-book-author">Author *</label>
                  <input type="text" id="edit-book-author" className="form-input" defaultValue={String(book.author || '')} required />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="edit-book-publisher">Publisher</label>
                  <input type="text" id="edit-book-publisher" className="form-input" defaultValue={String(book.publisher || '')} />
                </div>
              </div>
              <div style={{display: "flex", justifyContent: "flex-end", gap: "0.75rem"}}>
                <button type="button" className="btn-secondary" onClick={() => { closeDialog() }}>Cancel</button>
                <button type="submit" className="btn-primary"><Icon name="check" /> Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  },

  async submitEditBookForm(e:React.FormEvent, bookId:string) {
    e.preventDefault();
    if (this.saving) return;
    const payload = {
      isbn: input('edit-book-isbn').value,
      title: input('edit-book-title').value,
      author: input('edit-book-author').value,
      publisher: input('edit-book-publisher').value,
      category: input('edit-book-category').value
    };
    this.saving = true;
    try {
      await LibraryService.updateBook(bookId, payload);
      UIService.showToast("Book details updated successfully!", "success");
      closeDialog();
      this.loading = true;
      refresh();
      await this.fetchBooks();
    } catch (err) {
      UIService.showToast(message(err) || "Failed to update book.", "danger");
    } finally {
      this.saving = false;
    }
  },

  archiveBook(bookId:string) {
    const book = this.books.find(b => b.id === bookId);
    UIService.showConfirm("Archive Book", `Archive "${book ? book.title : 'this book'}"? It will remain in historical records but cannot be newly reserved.`, async () => {
      try {
        await LibraryService.archiveBook(bookId);
        UIService.showToast("Book archived.", "info");
        this.loading = true;
        refresh();
        await this.fetchBooks();
      } catch (err) {
        UIService.showToast(message(err) || "Failed to archive book.", "danger");
      }
    });
  },

  restoreBook(bookId:string) {
    UIService.showConfirm("Restore Book", "Restore this archived book back to the active catalog?", async () => {
      try {
        await LibraryService.restoreBook(bookId);
        UIService.showToast("Book restored to active catalog.", "success");
        this.loading = true;
        refresh();
        await this.fetchBooks();
      } catch (err) {
        UIService.showToast(message(err) || "Failed to restore book.", "danger");
      }
    });
  },

  async deleteBook(bookId:string) {
    const book = this.books.find(b => b.id === bookId);
    try {
      const deps = await LibraryService.getBookDependencies(bookId);
      if (!deps.canHardDelete) {
        UIService.showConfirm(
          "Cannot Permanently Delete",
          `"${book ? book.title : 'This book'}" has existing transactions/reservations/fines (${deps.activeTransactions} active loans, ${deps.totalTransactions} total loans, ${deps.activeReservations} active reservations, ${deps.pendingFines} pending fines). Archive it instead to preserve history?`,
          async () => {
            await LibraryService.archiveBook(bookId);
            UIService.showToast("Book archived safely instead of deleting.", "info");
            this.loading = true;
            refresh();
            await this.fetchBooks();
          }
        );
        return;
      }
      UIService.showConfirm(
        "Delete Book Permanently",
        `Permanently delete "${book ? book.title : 'this book'}" and all its physical copy records? This cannot be undone.`,
        async () => {
          try {
            await LibraryService.deleteBook(bookId);
            UIService.showToast("Book deleted permanently.", "success");
            this.loading = true;
            refresh();
            await this.fetchBooks();
          } catch (err) {
            UIService.showToast(message(err) || "Failed to delete book.", "danger");
          }
        }
      );
    } catch (err) {
      UIService.showToast(message(err) || "Could not check book dependencies.", "danger");
    }
  }

  }
}

export function LibraryBooksView() {
  const {model, portal}=usePage(createPage)
  return <>{model.content()}{portal}</>
}
