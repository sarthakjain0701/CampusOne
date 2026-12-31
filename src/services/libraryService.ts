/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM - LIBRARY SERVICE (FIRESTORE)
   Comprehensive Library Operations
   Policy: 15-day issue period | ₹2/day overdue fine | Day 13/14/15 reminders
   ========================================================================== */

/* ==========================================================================
   LIBRARY POLICY — CENTRALIZED CONSTANTS & FINE CALCULATOR
   Single source of truth used by all callers (Circulation, View, Dashboard)
   ========================================================================== */
const LibraryPolicy = {
  get ISSUE_DAYS() {
    return (window.LibrarySettingsService && window.LibrarySettingsService.cache)
      ? (window.LibrarySettingsService.cache.issuePeriodDays || 15)
      : 15;
  },
  get FINE_PER_DAY() {
    return (window.LibrarySettingsService && window.LibrarySettingsService.cache)
      ? (window.LibrarySettingsService.cache.overdueFinePerDay !== undefined ? window.LibrarySettingsService.cache.overdueFinePerDay : 2)
      : 2;
  },
  get REMINDER_DAYS() {
    return (window.LibrarySettingsService && window.LibrarySettingsService.cache && Array.isArray(window.LibrarySettingsService.cache.reminderDays))
      ? window.LibrarySettingsService.cache.reminderDays
      : [13, 14, 15];
  },
  get MAX_BOOKS_PER_STUDENT() {
    return (window.LibrarySettingsService && window.LibrarySettingsService.cache)
      ? (window.LibrarySettingsService.cache.maxBooksPerStudent || 3)
      : 3;
  },
  get REISSUE_ENABLED() {
    return (window.LibrarySettingsService && window.LibrarySettingsService.cache)
      ? (window.LibrarySettingsService.cache.reissueEnabled !== false)
      : true;
  },
  get NEW_BOOK_NOTIF_ENABLED() {
    return (window.LibrarySettingsService && window.LibrarySettingsService.cache)
      ? (window.LibrarySettingsService.cache.newBookNotificationsEnabled !== false)
      : true;
  },
  get RETURN_REMINDERS_ENABLED() {
    return (window.LibrarySettingsService && window.LibrarySettingsService.cache)
      ? (window.LibrarySettingsService.cache.returnRemindersEnabled !== false)
      : true;
  },

  /**
   * Calculate overdue days and fine amount.
   * Works on calendar-day boundaries (India timezone-safe via date-only comparison).
   * @param {string|Date} issueDate
   * @param {string|Date} dueDate
   * @param {Date} [asOf]  - defaults to now
   * @returns {{ overdueDays: number, fineAmount: number }}
   */
  calculateOverdueFine(_issueDate: string | Date, dueDate: string | Date, asOf?: Date): LibraryFineCalculation {
    const today = asOf ? this._toDay(asOf) : this._toDay(new Date());
    const due   = this._toDay(new Date(dueDate));
    const overdueDays = Math.max(0, Math.floor((today - due) / 86400000));
    return { overdueDays, fineAmount: overdueDays * this.FINE_PER_DAY };
  },

  /**
   * How many days elapsed since issue (0-based from day 1).
   * Day 1 = issueDate itself.
   */
  daysSinceIssue(issueDate: string | Date, asOf?: Date) {
    const today  = this._toDay(asOf ? new Date(asOf) : new Date());
    const issued = this._toDay(new Date(issueDate));
    return Math.floor((today - issued) / 86400000) + 1;
  },

  /**
   * Days remaining until due date (negative = overdue).
   */
  daysRemaining(dueDate: string | Date, asOf?: Date): number {
    const today = this._toDay(asOf ? new Date(asOf) : new Date());
    const due   = this._toDay(new Date(dueDate));
    return Math.floor((due - today) / 86400000);
  },

  /**
   * Human-readable status label for a transaction.
   */
  getTransactionStatus(t: LibraryLoan, asOf?: Date) {
    if (t.status === 'RETURNED') return { label: 'RETURNED', variant: 'active' };
    const rem = this.daysRemaining(t.dueDate, asOf);
    if (rem < 0)  return { label: `Overdue by ${Math.abs(rem)} day${Math.abs(rem) !== 1 ? 's' : ''}`, variant: 'danger' };
    if (rem === 0) return { label: 'Due Today',    variant: 'warning' };
    if (rem === 1) return { label: 'Due Tomorrow', variant: 'warning' };
    if (rem <= 2)  return { label: 'Due Soon',     variant: 'warning' };
    return { label: 'Issued', variant: 'present' };
  },

  /** Strip time component — returns midnight UTC ms of local calendar date */
  _toDay(d: Date) {
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  },

  /** Calculate due date string (ISO) from issue date + 15 calendar days */
  calcDueDate(from: string | Date) {
    const d = new Date(from);
    d.setDate(d.getDate() + this.ISSUE_DAYS);
    return d.toISOString();
  }
};

window.LibraryPolicy = LibraryPolicy;

/* ==========================================================================
   LIBRARY SERVICE
   ========================================================================== */
const LibraryService = {
  db: null as CompatDb | null,
  listeners: [] as Unsubscribe[],

  _getDb() {
    if (!this.db && window.FirebaseService && window.FirebaseService.db) {
      this.db = window.FirebaseService.db;
    }
    if (!this.db) {
      throw new Error("Firestore database is not initialized.");
    }
    return this.db;
  },

  // ------------------------------------------------------------------------
  // BOOKS
  // ------------------------------------------------------------------------
  async getBooks(limitCount = 50, lastVisible: QueryDocument | null = null) {
    const db = this._getDb();
    let query: CompatQuery = db.collection('libraryBooks').orderBy('title').limit(limitCount);
    if (lastVisible) {
      query = query.startAfter(lastVisible);
    }
    const snapshot = await query.get();
    return {
      books: snapshot.docs.map((doc): DocumentFields => ({ id: doc.id, ...doc.data() })),
      lastVisible: snapshot.docs[snapshot.docs.length - 1] || null
    };
  },

  async searchBooks(searchQuery: string, limitCount = 50) {
    const db = this._getDb();
    if (!searchQuery) {
      const snap = await db.collection('libraryBooks').orderBy('title').limit(limitCount).get();
      return snap.docs.map((doc): DocumentFields => ({ id: doc.id, ...doc.data() }));
    }

    // Support prefix search with Title Case
    const upperQuery = searchQuery.charAt(0).toUpperCase() + searchQuery.slice(1);
    const snapshot = await db.collection('libraryBooks')
      .where('title', '>=', upperQuery)
      .where('title', '<=', upperQuery + '\uf8ff')
      .limit(limitCount)
      .get();
    return snapshot.docs.map((doc): DocumentFields => ({ id: doc.id, ...doc.data() }));
  },

  async getBook(bookId: string) {
    const db = this._getDb();
    const doc = await db.collection('libraryBooks').doc(bookId).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() };
  },

  /**
   * Add a new book. After a successful Firestore write, automatically sends
   * a "New Book Available" notification to all STUDENT-role users.
   */
  async addBook(bookData: BookInput) {
    const db = this._getDb();
    const newBookRef = db.collection('libraryBooks').doc();
    const payload: DocumentFields = {
      ...bookData,
      totalCopies: 0,
      availableCopies: 0,
      issuedCopies: 0,
      reservedCopies: 0,
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    // Write first — only notify on success
    await newBookRef.set(payload);
    const created = { id: newBookRef.id, ...payload };

    // Send new-book notification if enabled (fire-and-forget, non-blocking)
    if (LibraryPolicy.NEW_BOOK_NOTIF_ENABLED) {
      this._sendNewBookNotification(created).catch(e =>
        console.warn('New-book notification failed (non-critical):', e)
      );
    }

    return created;
  },

  /** @private */
  async _sendNewBookNotification(book: DocumentFields) {
    if (!window.notificationService) return;
    const details = [
      book.author   ? `Author: ${book.author}`   : null,
      book.isbn     ? `ISBN: ${book.isbn}`        : null,
      book.category ? `Category: ${book.category}`: null,
      book.availableCopies != null
        ? `Copies Available: ${book.availableCopies}` : null
    ].filter(Boolean).join(' | ');

    await window.notificationService.createNotification({
      title: 'New Book Available',
      message: `A new book '${book.title}' has been added to the library collection. ${details}. Check the library portal for details and availability.`,
      recipientId: 'ALL',
      recipientRole: 'STUDENT',
      type: 'INFO',
      priority: 'MEDIUM',
      category: 'LIBRARY',
      relatedModule: 'library'
    });
  },

  async updateBook(bookId: string, updates: DocumentFields) {
    const db = this._getDb();
    if (!bookId) throw new Error("Book ID is required.");
    if (updates.title !== undefined && !String(updates.title).trim()) {
      throw new Error("Book title cannot be empty.");
    }
    if (updates.author !== undefined && !String(updates.author).trim()) {
      throw new Error("Book author cannot be empty.");
    }
    const sanitized: DocumentFields = { ...updates };
    if (sanitized.title !== undefined) sanitized.title = String(sanitized.title).trim();
    if (sanitized.author !== undefined) sanitized.author = String(sanitized.author).trim();
    if (sanitized.isbn !== undefined) sanitized.isbn = String(sanitized.isbn).trim();
    if (sanitized.publisher !== undefined) sanitized.publisher = String(sanitized.publisher).trim();
    if (sanitized.category !== undefined) sanitized.category = String(sanitized.category).trim();
    const payload: DocumentFields = { ...sanitized, updatedAt: new Date().toISOString() };
    await db.collection('libraryBooks').doc(bookId).update(payload);
    return { id: bookId, ...payload };
  },

  async archiveBook(bookId: string) {
    const db = this._getDb();
    if (!bookId) throw new Error("Book ID is required.");
    const now = new Date().toISOString();
    await db.collection('libraryBooks').doc(bookId).update({
      status: 'ARCHIVED',
      archivedAt: now,
      updatedAt: now
    });
    return { id: bookId, status: 'ARCHIVED', archivedAt: now };
  },

  async restoreBook(bookId: string) {
    const db = this._getDb();
    if (!bookId) throw new Error("Book ID is required.");
    const now = new Date().toISOString();
    await db.collection('libraryBooks').doc(bookId).update({
      status: 'ACTIVE',
      archivedAt: null,
      updatedAt: now
    });
    return { id: bookId, status: 'ACTIVE' };
  },

  async getBookDependencies(bookId: string) {
    const db = this._getDb();
    if (!bookId) throw new Error("Book ID is required.");
    const [txSnap, resSnap, fineSnap] = await Promise.all([
      db.collection('libraryTransactions').where('bookId', '==', bookId).limit(100).get(),
      db.collection('libraryReservations').where('bookId', '==', bookId).limit(100).get(),
      db.collection('libraryFines').where('bookId', '==', bookId).limit(100).get()
    ]);
    const activeTransactions = txSnap.docs.filter(d => {
      const s = String(d.data().status || '').toUpperCase();
      return s === 'ISSUED' || s === 'OVERDUE';
    }).length;
    const totalTransactions = txSnap.size || txSnap.docs.length;
    const activeReservations = resSnap.docs.filter(d => {
      const s = String(d.data().status || '').toUpperCase();
      return s === 'PENDING' || s === 'READY';
    }).length;
    const toPaiseVal = (v: unknown) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.round(n * 100) : 0;
    };
    const pendingFines = fineSnap.docs.filter(d => {
      const f = d.data();
      const s = String(f.status || 'PENDING').toUpperCase();
      if (s !== 'PENDING' && s !== 'PARTIAL') return false;
      const totalP = Number.isInteger(f.amountPaise) && Number(f.amountPaise) >= 0 ? Number(f.amountPaise) : toPaiseVal(f.amount || 0);
      const paidRaw = f.amountPaid !== undefined ? f.amountPaid : f.paidAmount;
      const paidP = Number.isInteger(f.paidPaise) && Number(f.paidPaise) >= 0 ? Number(f.paidPaise) : Math.max(0, toPaiseVal(paidRaw || 0));
      const remP = Number.isInteger(f.remainingPaise) && Number(f.remainingPaise) >= 0
        ? Number(f.remainingPaise)
        : (f.remainingBalance !== undefined && f.remainingBalance !== null && f.remainingBalance !== '' && Number.isFinite(Number(f.remainingBalance))
          ? Math.max(0, toPaiseVal(f.remainingBalance))
          : Math.max(0, totalP - paidP));
      return remP > 0;
    }).length;
    return {
      activeTransactions,
      totalTransactions,
      activeReservations,
      pendingFines,
      canHardDelete: activeTransactions === 0 && activeReservations === 0 && pendingFines === 0 && totalTransactions === 0
    };
  },

  async deleteBook(bookId: string) {
    const db = this._getDb();
    if (!bookId) throw new Error("Book ID is required.");
    const bookRef = db.collection('libraryBooks').doc(bookId);
    const bookDoc = await bookRef.get();
    if (!bookDoc.exists) throw new Error("Book not found.");

    const deps = await this.getBookDependencies(bookId);
    if (!deps.canHardDelete) {
      const reasons: string[] = [];
      if (deps.activeTransactions > 0) reasons.push(`${deps.activeTransactions} active loan(s)`);
      if (deps.activeReservations > 0) reasons.push(`${deps.activeReservations} active reservation(s)`);
      if (deps.pendingFines > 0) reasons.push(`${deps.pendingFines} pending fine(s)`);
      if (deps.totalTransactions > 0 && deps.activeTransactions === 0) {
        reasons.push(`${deps.totalTransactions} historical transaction(s)`);
      }
      throw new Error(`Cannot permanently delete this book because it has ${reasons.join(', ')}. Archive it instead to preserve library records.`);
    }

    const copiesSnap = await db.collection('libraryBookCopies').where('bookId', '==', bookId).limit(500).get();
    const batch = db.batch();
    copiesSnap.docs.forEach(doc => {
      batch.delete(doc.ref);
    });
    batch.delete(bookRef);
    await batch.commit();
    return { id: bookId, deletedCopies: copiesSnap.docs.length };
  },

  // ------------------------------------------------------------------------
  // F01: MEMBERS (REUSES authorizedUsers & faculties — NO DUPLICATE RECORDS)
  // ------------------------------------------------------------------------
  async getMembers(limitPerRole = 150) {
    const db = this._getDb();
    const [stuSnap, facSnap, txSnap, fineSnap] = await Promise.all([
      db.collection('authorizedUsers').limit(limitPerRole).get(),
      db.collection('faculties').limit(limitPerRole).get(),
      db.collection('libraryTransactions').where('status', 'in', ['ISSUED', 'OVERDUE']).limit(500).get(),
      db.collection('libraryFines').where('status', 'in', ['PENDING', 'PARTIAL']).limit(300).get()
    ]);

    const activeByKey = new Map<string, number>();
    const bumpMap = (map: Map<string, number>, key: string, amt = 1) => {
      const norm = String(key || '').toLowerCase().trim();
      if (!norm) return;
      map.set(norm, (map.get(norm) || 0) + amt);
    };
    txSnap.docs.forEach(d => {
      const data = d.data();
      const emailKey = String(data.memberEmail || '').toLowerCase().trim();
      const uidKey = String(data.userId || '').toLowerCase().trim();
      if (emailKey) bumpMap(activeByKey, emailKey, 1);
      else if (uidKey) bumpMap(activeByKey, uidKey, 1);
    });

    const finesPaiseByKey = new Map<string, number>();
    const toMemberPaise = (v: unknown) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.round(n * 100) : 0;
    };
    fineSnap.docs.forEach(d => {
      const data = d.data();
      const status = String(data.status || 'PENDING').toUpperCase();
      if (status !== 'PENDING' && status !== 'PARTIAL') return;
      const totalP = Number.isInteger(data.amountPaise) && Number(data.amountPaise) >= 0 ? Number(data.amountPaise) : toMemberPaise(data.amount || 0);
      const paidRaw = data.amountPaid !== undefined ? data.amountPaid : data.paidAmount;
      const paidP = Number.isInteger(data.paidPaise) && Number(data.paidPaise) >= 0 ? Number(data.paidPaise) : Math.max(0, toMemberPaise(paidRaw || 0));
      const remP = Number.isInteger(data.remainingPaise) && Number(data.remainingPaise) >= 0
        ? Math.min(totalP, Number(data.remainingPaise))
        : (data.remainingBalance !== undefined && data.remainingBalance !== null && data.remainingBalance !== '' && Number.isFinite(Number(data.remainingBalance))
          ? Math.max(0, Math.min(totalP, toMemberPaise(data.remainingBalance)))
          : Math.max(0, totalP - paidP));
      if (remP <= 0) return;
      const emailKey = String(data.memberEmail || '').toLowerCase().trim();
      const uidKey = String(data.userId || '').toLowerCase().trim();
      if (emailKey) bumpMap(finesPaiseByKey, emailKey, remP);
      else if (uidKey) bumpMap(finesPaiseByKey, uidKey, remP);
    });
    const finesByKey = new Map<string, number>();
    finesPaiseByKey.forEach((p, k) => finesByKey.set(k, Math.round(p) / 100));

    const maxBooks = LibraryPolicy.MAX_BOOKS_PER_STUDENT;
    const toMember = (doc: QueryDocument, fallbackRole: string): DocumentFields => {
      const d = doc.data();
      const email = String(d.email || doc.id || '').toLowerCase().trim();
      const uid = String(d.uid || doc.id || '').trim();
      const role = String(d.role || fallbackRole).toUpperCase();
      const status = String(d.status || 'ACTIVE').toUpperCase();
      const activeLoans = (activeByKey.get(email) || 0) + (uid.toLowerCase() !== email ? (activeByKey.get(uid.toLowerCase()) || 0) : 0);
      const pendingFinesTotal = (finesByKey.get(email) || 0) + (uid.toLowerCase() !== email ? (finesByKey.get(uid.toLowerCase()) || 0) : 0);
      const limit = role === 'STUDENT' ? maxBooks : null;
      const eligibleToBorrow = status === 'ACTIVE' && (limit === null || activeLoans < limit);
      return {
        id: doc.id,
        uid,
        email,
        name: String(d.name || email || doc.id),
        role,
        department: String(d.department || d.branch || 'General'),
        semester: d.semester ?? d.currentSemester ?? null,
        section: String(d.section || ''),
        identifier: String(d.rollNumber || d.rollNo || d.registrationNumber || d.employeeId || ''),
        accountStatus: status,
        activeLoans,
        borrowLimit: limit,
        pendingFinesTotal: Math.round(pendingFinesTotal * 100) / 100,
        eligibleToBorrow
      };
    };

    const students = stuSnap.docs
      .filter(d => String(d.data().role || 'STUDENT').toUpperCase() === 'STUDENT')
      .map(d => toMember(d, 'STUDENT'));
    const staff = facSnap.docs
      .filter(d => String(d.data().role || 'FACULTY').toUpperCase() === 'FACULTY')
      .map(d => toMember(d, 'FACULTY'));

    return [...students, ...staff].toSorted((a, b) => String(a.name).localeCompare(String(b.name)));
  },

  async getMemberHistory(memberEmail: string, memberUid = '') {
    const db = this._getDb();
    const normEmail = String(memberEmail || '').toLowerCase().trim();
    const normUid = String(memberUid || '').trim();
    if (!normEmail && !normUid) return { transactions: [], fines: [], reservations: [] };

    const dedupe = (snaps: Array<{ docs: QueryDocument[] }>): DocumentFields[] => {
      const map = new Map<string, DocumentFields>();
      snaps.forEach(s => s.docs.forEach(d => {
        if (!map.has(d.id)) map.set(d.id, { id: d.id, ...d.data() });
      }));
      return Array.from(map.values());
    };

    const txQueries: Promise<{ docs: QueryDocument[] }>[] = [];
    const fineQueries: Promise<{ docs: QueryDocument[] }>[] = [];
    const resQueries: Promise<{ docs: QueryDocument[] }>[] = [];
    if (normEmail) {
      txQueries.push(db.collection('libraryTransactions').where('memberEmail', '==', normEmail).limit(100).get());
      txQueries.push(db.collection('libraryTransactions').where('userId', '==', normEmail).limit(100).get());
      fineQueries.push(db.collection('libraryFines').where('memberEmail', '==', normEmail).limit(100).get());
      fineQueries.push(db.collection('libraryFines').where('userId', '==', normEmail).limit(100).get());
      resQueries.push(db.collection('libraryReservations').where('memberEmail', '==', normEmail).limit(100).get());
    }
    if (normUid && normUid !== normEmail) {
      txQueries.push(db.collection('libraryTransactions').where('userId', '==', normUid).limit(100).get());
      fineQueries.push(db.collection('libraryFines').where('userId', '==', normUid).limit(100).get());
      resQueries.push(db.collection('libraryReservations').where('userId', '==', normUid).limit(100).get());
    }

    const [txSnaps, fineSnaps, resSnaps] = await Promise.all([
      Promise.all(txQueries),
      Promise.all(fineQueries),
      Promise.all(resQueries)
    ]);

    return {
      transactions: dedupe(txSnaps).toSorted((a, b) => String(b.issueDate || b.createdAt || '').localeCompare(String(a.issueDate || a.createdAt || ''))),
      fines: dedupe(fineSnaps).toSorted((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))),
      reservations: dedupe(resSnaps).toSorted((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    };
  },

  // ------------------------------------------------------------------------
  // F02: FINES & PAYMENT RECORDS (PARTIAL/FULL, PAISES SAFE, ADMIN WAIVER)
  // ------------------------------------------------------------------------
  async getFines(limitCount = 300) {
    const db = this._getDb();
    const snap = await db.collection('libraryFines').limit(limitCount).get();
    return snap.docs
      .map((d): DocumentFields => ({ id: d.id, ...d.data() }))
      .toSorted((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  },

  async getActiveLoansForFinePreview(limitCount = 200) {
    const db = this._getDb();
    const snap = await db.collection('libraryTransactions')
      .where('status', 'in', ['ISSUED', 'OVERDUE'])
      .limit(limitCount)
      .get();
    return snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
  },

  async getFineLedger(fineId: string) {
    const db = this._getDb();
    if (!fineId) return [];
    const snap = await db.collection('libraryFineLedger').where('fineId', '==', fineId).limit(100).get();
    return snap.docs
      .map((d): DocumentFields => ({ id: d.id, ...d.data() }))
      .toSorted((a, b) => String(b.recordedAt || '').localeCompare(String(a.recordedAt || '')));
  },

  async recordFinePayment(fineId: string, paymentDetails: DocumentFields = {}) {
    const db = this._getDb();
    if (!fineId) throw new Error("Fine ID is required.");
    const allowedMethods = ['CASH', 'UPI', 'CARD', 'BANK_TRANSFER'];
    const method = String(paymentDetails.paymentMethod || 'CASH').toUpperCase().trim();
    if (!allowedMethods.includes(method)) {
      throw new Error("Invalid payment method.");
    }
    const actor = (typeof authService !== 'undefined' && authService.getCurrentUser) ? authService.getCurrentUser() : null;
    const paidBy = actor ? String(actor.email || actor.name || actor.uid || 'LIBRARIAN') : 'LIBRARIAN';
    const paymentRef = String(paymentDetails.paymentReference || '').trim();
    const requestedAmount = paymentDetails.amount !== undefined && paymentDetails.amount !== null && paymentDetails.amount !== ''
      ? Number(paymentDetails.amount)
      : null;

    if (requestedAmount !== null && (!Number.isFinite(requestedAmount) || requestedAmount <= 0)) {
      throw new Error("Payment amount must be greater than zero.");
    }

    const toPaise = (v: number) => Math.round(v * 100);
    const fromPaise = (p: number) => Math.round(p) / 100;

    const paidResult: DocumentFields = await db.runTransaction(async (transaction): Promise<DocumentFields> => {
      const fineRef = db.collection('libraryFines').doc(fineId);
      const fineDoc = await transaction.get(fineRef);
      if (!fineDoc.exists) throw new Error("Fine record not found.");

      const fData = fineDoc.data();
      const curStatus = String(fData.status || 'PENDING').toUpperCase();
      if (curStatus === 'PAID') {
        throw new Error("This fine has already been paid. Duplicate payment prevented.");
      }
      if (curStatus === 'WAIVED') {
        throw new Error("This fine has been waived and cannot accept payments.");
      }

      const totalPaise = Number.isInteger(fData.amountPaise) && Number(fData.amountPaise) > 0
        ? Number(fData.amountPaise)
        : toPaise(Number(fData.amount || 0));
      if (!Number.isFinite(totalPaise) || totalPaise <= 0) {
        throw new Error("Invalid fine amount on record.");
      }
      const rawPaid = fData.amountPaid !== undefined ? fData.amountPaid : fData.paidAmount;
      const alreadyPaidPaise = Number.isInteger(fData.paidPaise) && Number(fData.paidPaise) >= 0
        ? Math.min(totalPaise, Number(fData.paidPaise))
        : Math.max(0, Math.min(totalPaise, toPaise(Number(rawPaid || 0))));
      const remainingBeforePaise = Number.isInteger(fData.remainingPaise) && Number(fData.remainingPaise) >= 0
        ? Math.min(totalPaise, Number(fData.remainingPaise))
        : (fData.remainingBalance !== undefined && fData.remainingBalance !== null && fData.remainingBalance !== '' && Number.isFinite(Number(fData.remainingBalance))
          ? Math.max(0, Math.min(totalPaise, toPaise(Number(fData.remainingBalance))))
          : Math.max(0, totalPaise - alreadyPaidPaise));
      if (remainingBeforePaise <= 0) {
        throw new Error("This fine has already been paid. Duplicate payment prevented.");
      }

      const payPaise = requestedAmount !== null ? toPaise(requestedAmount) : remainingBeforePaise;
      if (payPaise <= 0) {
        throw new Error("Payment amount must be greater than zero.");
      }
      if (payPaise > remainingBeforePaise) {
        throw new Error(`Payment amount (₹${fromPaise(payPaise)}) exceeds remaining balance (₹${fromPaise(remainingBeforePaise)}).`);
      }

      const newPaidPaise = Math.min(totalPaise, alreadyPaidPaise + payPaise);
      const newRemainingPaise = remainingBeforePaise - payPaise;
      const newStatus = newRemainingPaise === 0 ? 'PAID' : 'PARTIAL';

      const nowIso = new Date().toISOString();
      const dateTag = nowIso.slice(0, 10).replace(/-/g, '');
      const existingHistory = Array.isArray(fData.paymentHistory) ? fData.paymentHistory : [];
      const seq = existingHistory.length + 1;
      const receiptNo = `LIB-${dateTag}-${fineId.replace(/[^a-zA-Z0-9]/g, '').slice(-5).toUpperCase()}-${seq}`;

      const paymentEntry: DocumentFields = {
        receiptNo,
        amount: fromPaise(payPaise),
        paymentMethod: method,
        paymentReference: paymentRef,
        notes: String(paymentDetails.notes || '').trim(),
        recordedBy: paidBy,
        recordedAt: nowIso
      };

      const updatePayload: DocumentFields = {
        status: newStatus,
        amountPaid: fromPaise(newPaidPaise),
        paidPaise: newPaidPaise,
        remainingBalance: fromPaise(newRemainingPaise),
        remainingPaise: newRemainingPaise,
        paymentMethod: method,
        paymentReference: paymentRef,
        receiptNo,
        lastPaymentAmount: fromPaise(payPaise),
        paymentHistory: [...existingHistory, paymentEntry],
        paidAt: newStatus === 'PAID' ? nowIso : (fData.paidAt || null),
        paidBy,
        notes: String(paymentDetails.notes || '').trim(),
        updatedAt: nowIso
      };

      const ledgerRef = db.collection('libraryFineLedger').doc(`${fineId}_PAY_${seq}`);
      transaction.update(fineRef, updatePayload);
      transaction.set(ledgerRef, {
        fineId,
        type: 'PAYMENT',
        userId: String(fData.userId || ''),
        memberEmail: String(fData.memberEmail || ''),
        bookTitle: String(fData.bookTitle || ''),
        amount: fromPaise(payPaise),
        balanceAfter: fromPaise(newRemainingPaise),
        receiptNo,
        paymentMethod: method,
        paymentReference: paymentRef,
        notes: String(paymentDetails.notes || '').trim(),
        recordedBy: paidBy,
        recordedAt: nowIso
      });
      const merged: DocumentFields = { id: fineId, ...fData, ...updatePayload };
      return merged;
    });

    if (window.notificationService && window.notificationService.createDeterministicNotification) {
      const recipient = paidResult.memberEmail || paidResult.userId;
      if (recipient) {
        const seqKey = Array.isArray(paidResult.paymentHistory) ? paidResult.paymentHistory.length : 1;
        window.notificationService.createDeterministicNotification(`lib-fine-paid-${fineId}-${seqKey}`, {
          title: paidResult.status === 'PAID' ? 'Library Fine Settled' : 'Library Partial Fine Payment',
          message: `Payment of ₹${paidResult.lastPaymentAmount} received for '${paidResult.bookTitle || 'Library Item'}'. Remaining: ₹${paidResult.remainingBalance}. Receipt: ${paidResult.receiptNo}.`,
          recipientId: recipient,
          recipientEmail: paidResult.memberEmail || '',
          recipientRole: 'STUDENT',
          type: 'SUCCESS',
          priority: 'LOW',
          category: 'LIBRARY_REMINDER_FINE',
          relatedModule: 'library'
        }).catch(() => {});
      }
    }

    return paidResult;
  },

  async waiveFine(fineId: string, reason: string) {
    const db = this._getDb();
    if (!fineId) throw new Error("Fine ID is required.");
    const actor = (typeof authService !== 'undefined' && authService.getCurrentUser) ? authService.getCurrentUser() : null;
    if (!actor || String(actor.role || '').toUpperCase() !== 'ADMIN') {
      throw new Error("Access Denied: Only Administrators can waive library fines.");
    }
    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 3) {
      throw new Error("A mandatory waiver reason (at least 3 characters) is required.");
    }
    const waivedBy = String(actor.email || actor.name || actor.uid || 'ADMIN');

    const result: DocumentFields = await db.runTransaction(async (transaction): Promise<DocumentFields> => {
      const fineRef = db.collection('libraryFines').doc(fineId);
      const fineDoc = await transaction.get(fineRef);
      if (!fineDoc.exists) throw new Error("Fine record not found.");
      const fData = fineDoc.data();
      const curStatus = String(fData.status || 'PENDING').toUpperCase();
      if (curStatus === 'PAID') throw new Error("Paid fines cannot be waived.");
      if (curStatus === 'WAIVED') throw new Error("This fine is already waived.");

      const totalPaise = Number.isInteger(fData.amountPaise) && Number(fData.amountPaise) >= 0
        ? Number(fData.amountPaise)
        : Math.round(Number(fData.amount || 0) * 100);
      const rawPaid = fData.amountPaid !== undefined ? fData.amountPaid : fData.paidAmount;
      const paidPaise = Number.isInteger(fData.paidPaise) && Number(fData.paidPaise) >= 0
        ? Math.min(totalPaise, Number(fData.paidPaise))
        : Math.max(0, Math.min(totalPaise, Math.round(Number(rawPaid || 0) * 100)));
      const waivedPaise = Number.isInteger(fData.remainingPaise) && Number(fData.remainingPaise) >= 0
        ? Math.min(totalPaise, Number(fData.remainingPaise))
        : (fData.remainingBalance !== undefined && fData.remainingBalance !== null && fData.remainingBalance !== '' && Number.isFinite(Number(fData.remainingBalance))
          ? Math.max(0, Math.min(totalPaise, Math.round(Number(fData.remainingBalance) * 100)))
          : Math.max(0, totalPaise - paidPaise));
      const waivedAmount = waivedPaise / 100;
      const nowIso = new Date().toISOString();
      const existingAdj = Array.isArray(fData.adjustments) ? fData.adjustments : [];
      const adjEntry: DocumentFields = {
        type: 'WAIVER',
        amount: waivedAmount,
        reason: cleanReason,
        recordedBy: waivedBy,
        recordedAt: nowIso
      };

      const patch: DocumentFields = {
        status: 'WAIVED',
        remainingBalance: 0,
        remainingPaise: 0,
        waivedAmount,
        waiverReason: cleanReason,
        waivedBy,
        waivedAt: nowIso,
        adjustments: [...existingAdj, adjEntry],
        updatedAt: nowIso
      };

      const ledgerRef = db.collection('libraryFineLedger').doc(`${fineId}_WAIVE`);
      transaction.update(fineRef, patch);
      transaction.set(ledgerRef, {
        fineId,
        type: 'WAIVER',
        userId: String(fData.userId || ''),
        memberEmail: String(fData.memberEmail || ''),
        bookTitle: String(fData.bookTitle || ''),
        amount: waivedAmount,
        balanceAfter: 0,
        reason: cleanReason,
        recordedBy: waivedBy,
        recordedAt: nowIso
      });
      const merged: DocumentFields = { id: fineId, ...fData, ...patch };
      return merged;
    });

    return result;
  },

  // ------------------------------------------------------------------------
  // F03: LIBRARY REPORTS (REAL FIRESTORE AGGREGATIONS)
  // ------------------------------------------------------------------------
  async getReportData(filters: DocumentFields = {}) {
    const db = this._getDb();
    const [booksSnap, txSnap, fineSnap, resSnap] = await Promise.all([
      db.collection('libraryBooks').limit(300).get(),
      db.collection('libraryTransactions').limit(500).get(),
      db.collection('libraryFines').limit(300).get(),
      db.collection('libraryReservations').limit(300).get()
    ]);

    const books = booksSnap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
    const allTx = txSnap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
    const allFines = fineSnap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
    const allRes = resSnap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));

    const from = filters.dateFrom ? String(filters.dateFrom).slice(0, 10) : '';
    const to = filters.dateTo ? String(filters.dateTo).slice(0, 10) : '';
    const inRange = (iso: unknown) => {
      if (!from && !to) return true;
      const day = String(iso || '').slice(0, 10);
      if (!day) return false;
      if (from && day < from) return false;
      if (to && day > to) return false;
      return true;
    };

    const transactions = allTx
      .filter(t => inRange(t.issueDate || t.createdAt))
      .toSorted((a, b) => String(b.issueDate || b.createdAt || '').localeCompare(String(a.issueDate || a.createdAt || '')));
    const fines = allFines
      .filter(f => inRange(f.createdAt))
      .toSorted((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const reservations = allRes
      .filter(r => inRange(r.createdAt))
      .toSorted((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    const categoryMap = new Map<string, { category: string; titles: number; totalCopies: number; availableCopies: number; issuedCopies: number }>();
    let activeTitles = 0;
    let archivedTitles = 0;
    let totalCopies = 0;
    let availableCopies = 0;
    let issuedCopies = 0;
    books.forEach(b => {
      if (String(b.status || 'ACTIVE').toUpperCase() === 'ARCHIVED') archivedTitles++;
      else activeTitles++;
      const tc = Number(b.totalCopies || 0);
      const ac = Number(b.availableCopies || 0);
      const ic = Number(b.issuedCopies || 0);
      totalCopies += tc;
      availableCopies += ac;
      issuedCopies += ic;
      const cat = String(b.category || 'General');
      const cur = categoryMap.get(cat) || { category: cat, titles: 0, totalCopies: 0, availableCopies: 0, issuedCopies: 0 };
      cur.titles += 1;
      cur.totalCopies += tc;
      cur.availableCopies += ac;
      cur.issuedCopies += ic;
      categoryMap.set(cat, cur);
    });

    const now = new Date();
    let activeLoans = 0;
    let overdueLoans = 0;
    let returnedLoans = 0;
    transactions.forEach(t => {
      const s = String(t.status || '').toUpperCase();
      if (s === 'RETURNED') {
        returnedLoans++;
      } else {
        activeLoans++;
        if (s === 'OVERDUE' || (t.dueDate && LibraryPolicy.daysRemaining(t.dueDate, now) < 0)) {
          overdueLoans++;
        }
      }
    });

    let pendingFinesCount = 0;
    let pendingFinesPaise = 0;
    let collectedFinesCount = 0;
    let collectedFinesPaise = 0;
    let waivedFinesCount = 0;
    let waivedFinesPaise = 0;
    const toReportPaise = (v: unknown) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.round(n * 100) : 0;
    };
    fines.forEach(f => {
      const st = String(f.status || 'PENDING').toUpperCase();
      const totalP = Number.isInteger(f.amountPaise) && Number(f.amountPaise) >= 0 ? Number(f.amountPaise) : Math.max(0, toReportPaise(f.amount || 0));
      const paidRaw = f.amountPaid !== undefined ? f.amountPaid : f.paidAmount;
      const paidP = Number.isInteger(f.paidPaise) && Number(f.paidPaise) >= 0
        ? Math.min(totalP, Number(f.paidPaise))
        : (st === 'PAID' && paidRaw === undefined ? totalP : Math.max(0, Math.min(totalP, toReportPaise(paidRaw || 0))));
      const remP = (st === 'PAID' || st === 'WAIVED')
        ? 0
        : (Number.isInteger(f.remainingPaise) && Number(f.remainingPaise) >= 0
          ? Math.min(totalP, Number(f.remainingPaise))
          : (f.remainingBalance !== undefined && f.remainingBalance !== null && f.remainingBalance !== '' && Number.isFinite(Number(f.remainingBalance))
            ? Math.max(0, Math.min(totalP, toReportPaise(f.remainingBalance)))
            : Math.max(0, totalP - paidP)));
      if (st === 'PAID') {
        collectedFinesCount++;
        collectedFinesPaise += paidP;
      } else if (st === 'PARTIAL') {
        if (paidP > 0) {
          collectedFinesCount++;
          collectedFinesPaise += paidP;
        }
        if (remP > 0) {
          pendingFinesCount++;
          pendingFinesPaise += remP;
        }
      } else if (st === 'WAIVED') {
        waivedFinesCount++;
        if (paidP > 0) {
          collectedFinesCount++;
          collectedFinesPaise += paidP;
        }
        const waivedP = f.waivedAmount !== undefined ? Math.max(0, toReportPaise(f.waivedAmount)) : Math.max(0, totalP - paidP);
        waivedFinesPaise += waivedP;
      } else if (remP > 0) {
        pendingFinesCount++;
        pendingFinesPaise += remP;
      }
    });
    const pendingFinesTotal = Math.round(pendingFinesPaise) / 100;
    const collectedFinesTotal = Math.round(collectedFinesPaise) / 100;
    const waivedFinesTotal = Math.round(waivedFinesPaise) / 100;

    const reservationsByStatus: Record<string, number> = { PENDING: 0, READY: 0, FULFILLED: 0, CANCELLED: 0 };
    reservations.forEach(r => {
      const s = String(r.status || 'PENDING').toUpperCase();
      reservationsByStatus[s] = (reservationsByStatus[s] || 0) + 1;
    });

    return {
      summary: {
        totalTitles: books.length,
        activeTitles,
        archivedTitles,
        totalCopies,
        availableCopies,
        issuedCopies,
        activeLoans,
        overdueLoans,
        returnedLoans,
        pendingFinesCount,
        pendingFinesTotal,
        collectedFinesCount,
        collectedFinesTotal,
        waivedFinesCount,
        waivedFinesTotal,
        reservationsByStatus
      },
      categoryBreakdown: Array.from(categoryMap.values()).toSorted((a, b) => b.totalCopies - a.totalCopies),
      transactions,
      fines,
      reservations,
      truncated: {
        books: booksSnap.docs.length >= 300,
        transactions: txSnap.docs.length >= 500,
        fines: fineSnap.docs.length >= 300,
        reservations: resSnap.docs.length >= 300
      }
    };
  },

  // ------------------------------------------------------------------------
  // F04: BOOK RESERVATIONS (DUPLICATE-SAFE, ROLE-COMPATIBLE)
  // ------------------------------------------------------------------------
  async getReservations(statusFilter = 'ALL', limitCount = 200) {
    const db = this._getDb();
    let query: CompatQuery = db.collection('libraryReservations');
    const norm = String(statusFilter || 'ALL').toUpperCase();
    if (norm !== 'ALL') {
      query = query.where('status', '==', norm);
    }
    const snap = await query.limit(limitCount).get();
    const list = snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
    if (norm === 'PENDING') {
      return list.toSorted((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    }
    return list.toSorted((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  },

  async getMemberReservations(memberEmail: string, memberUid = '') {
    const db = this._getDb();
    const normEmail = String(memberEmail || '').toLowerCase().trim();
    const normUid = String(memberUid || '').trim();
    if (!normEmail && !normUid) return [];
    const queries: Promise<{ docs: QueryDocument[] }>[] = [];
    if (normEmail) {
      queries.push(db.collection('libraryReservations').where('memberEmail', '==', normEmail).limit(100).get());
    }
    if (normUid) {
      queries.push(db.collection('libraryReservations').where('userId', '==', normUid).limit(100).get());
    }
    const snaps = await Promise.all(queries);
    const map = new Map<string, DocumentFields>();
    snaps.forEach(s => s.docs.forEach(d => {
      if (!map.has(d.id)) map.set(d.id, { id: d.id, ...d.data() });
    }));
    return Array.from(map.values()).toSorted((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  },

  async createReservation(bookId: string, memberInfo: DocumentFields = {}) {
    const db = this._getDb();
    if (!bookId) throw new Error("Please select a book to reserve.");
    const memberEmail = String(memberInfo.memberEmail || memberInfo.email || '').toLowerCase().trim();
    if (!memberEmail || !memberEmail.includes('@')) {
      throw new Error("A valid member email address is required.");
    }
    const actor = (typeof authService !== 'undefined' && authService.getCurrentUser) ? authService.getCurrentUser() : null;
    const isStaff = Boolean(actor && (String(actor.role).toUpperCase() === 'ADMIN' || String(actor.role).toUpperCase() === 'LIBRARIAN'));

    const bookRef = db.collection('libraryBooks').doc(bookId);
    const bookDoc = await bookRef.get();
    if (!bookDoc.exists) throw new Error("Book not found.");
    const bData = bookDoc.data();
    if (String(bData.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') {
      throw new Error("Archived books cannot be reserved.");
    }

    // Duplicate prevention + max 3 active reservations per member (FIFO queue)
    const maxActive = 3;
    const memberResSnap = await db.collection('libraryReservations')
      .where('memberEmail', '==', memberEmail)
      .limit(50)
      .get();
    const activeMemberRes = memberResSnap.docs.filter(d => {
      const s = String(d.data().status || '').toUpperCase();
      return s === 'PENDING' || s === 'READY';
    });
    if (activeMemberRes.some(d => String(d.data().bookId) === String(bookId))) {
      throw new Error("An active reservation already exists for this member and book.");
    }
    if (activeMemberRes.length >= maxActive) {
      throw new Error(`Reservation limit reached (${maxActive} active reservations maximum per member).`);
    }

    const nowIso = new Date().toISOString();
    const userId = String(memberInfo.userId || memberInfo.uid || memberEmail).trim();
    const allowedMemberRoles = ['STUDENT', 'FACULTY', 'LAB_ASSISTANT'];
    const normRole = String(memberInfo.memberRole || memberInfo.role || 'STUDENT').toUpperCase();
    const resolvedRole = allowedMemberRoles.includes(normRole) ? normRole : 'STUDENT';
    const payload: DocumentFields = {
      bookId,
      bookTitle: String(bData.title || ''),
      bookIsbn: String(bData.isbn || ''),
      memberEmail,
      userId,
      memberName: String(memberInfo.memberName || memberInfo.name || memberEmail),
      memberRole: resolvedRole,
      status: 'PENDING',
      readyExpiresAt: null,
      notes: String(memberInfo.notes || '').trim(),
      createdAt: nowIso,
      updatedAt: nowIso
    };

    if (isStaff) {
      return await db.runTransaction(async (transaction) => {
        const latestBook = await transaction.get(bookRef);
        const resRef = db.collection('libraryReservations').doc();
        transaction.set(resRef, payload);
        if (latestBook.exists) {
          transaction.update(bookRef, {
            reservedCopies: Math.max(0, Number(latestBook.data().reservedCopies || 0)) + 1,
            updatedAt: nowIso
          });
        }
        return { id: resRef.id, ...payload };
      });
    }

    // Student rule allows writing to libraryReservations only (not libraryBooks).
    const resRef = db.collection('libraryReservations').doc();
    await resRef.set(payload);
    return { id: resRef.id, ...payload };
  },

  async updateReservationStatus(reservationId: string, newStatus: string, notes = '') {
    const db = this._getDb();
    if (!reservationId) throw new Error("Reservation ID is required.");
    const next = String(newStatus || '').toUpperCase().trim();
    const transitions: Record<string, string[]> = {
      PENDING: ['READY', 'FULFILLED', 'CANCELLED'],
      READY: ['FULFILLED', 'CANCELLED', 'EXPIRED'],
      FULFILLED: [],
      CANCELLED: [],
      EXPIRED: []
    };
    const READY_HOLD_MS = 48 * 60 * 60 * 1000;
    const actor = (typeof authService !== 'undefined' && authService.getCurrentUser) ? authService.getCurrentUser() : null;
    const isStaff = Boolean(actor && (String(actor.role).toUpperCase() === 'ADMIN' || String(actor.role).toUpperCase() === 'LIBRARIAN'));

    const resRef = db.collection('libraryReservations').doc(reservationId);
    const updated: DocumentFields = await db.runTransaction(async (transaction): Promise<DocumentFields> => {
      const resDoc = await transaction.get(resRef);
      if (!resDoc.exists) throw new Error("Reservation not found.");
      const rData = resDoc.data();
      const cur = String(rData.status || 'PENDING').toUpperCase();
      if (!(transitions[cur] || []).includes(next)) {
        throw new Error(`Invalid reservation transition from ${cur} to ${next}.`);
      }
      if (!isStaff && next !== 'CANCELLED') {
        throw new Error("Only Librarian or Admin can mark reservations as ready, fulfilled, or expired.");
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const patch: DocumentFields = {
        status: next,
        updatedAt: nowIso
      };
      if (notes) patch.notes = String(notes).trim();
      if (next === 'READY') {
        patch.readyAt = nowIso;
        patch.readyExpiresAt = new Date(nowMs + READY_HOLD_MS).toISOString();
      }
      if (next === 'FULFILLED') patch.fulfilledAt = nowIso;
      if (next === 'CANCELLED') patch.cancelledAt = nowIso;
      if (next === 'EXPIRED') patch.expiredAt = nowIso;
      if (actor && actor.email) patch.updatedBy = String(actor.email).toLowerCase();

      transaction.update(resRef, patch);

      if (isStaff && (next === 'FULFILLED' || next === 'CANCELLED' || next === 'EXPIRED') && rData.bookId) {
        const bookRef = db.collection('libraryBooks').doc(String(rData.bookId));
        const bookDoc = await transaction.get(bookRef);
        if (bookDoc.exists) {
          transaction.update(bookRef, {
            reservedCopies: Math.max(0, Number(bookDoc.data().reservedCopies || 0) - 1),
            updatedAt: nowIso
          });
        }
      }

      const merged: DocumentFields = { id: reservationId, ...rData, ...patch };
      return merged;
    });

    if (isStaff && next === 'READY' && window.notificationService && window.notificationService.createDeterministicNotification) {
      window.notificationService.createDeterministicNotification(`lib-res-ready-${reservationId}`, {
        title: 'Reserved Book Ready for Pickup',
        message: `Your reserved book '${updated.bookTitle}' is now ready for pickup at the library.`,
        recipientId: updated.memberEmail || updated.userId,
        recipientEmail: updated.memberEmail || '',
        recipientRole: updated.memberRole || 'STUDENT',
        type: 'INFO',
        priority: 'MEDIUM',
        category: 'LIBRARY_TRANSACTION',
        relatedModule: 'library'
      }).catch(() => {});
    }

    return updated;
  },

  async cancelReservation(reservationId: string, reason = '') {
    return this.updateReservationStatus(reservationId, 'CANCELLED', reason);
  },

  async reconcileExpiredReservations(asOfMs = Date.now()) {
    const db = this._getDb();
    const snap = await db.collection('libraryReservations')
      .where('status', '==', 'READY')
      .limit(100)
      .get();
    let expiredCount = 0;
    for (const d of snap.docs) {
      const data = d.data();
      const expMs = data.readyExpiresAt ? Date.parse(String(data.readyExpiresAt)) : NaN;
      if (Number.isFinite(expMs) && asOfMs >= expMs) {
        await this.updateReservationStatus(d.id, 'EXPIRED', '48-hour collection window elapsed');
        expiredCount++;
      }
    }
    return { expiredCount };
  },

  // ------------------------------------------------------------------------
  // BOOK COPIES
  // ------------------------------------------------------------------------
  async getBookCopies(bookId: string) {
    const db = this._getDb();
    const snapshot = await db.collection('libraryBookCopies').where('bookId', '==', bookId).get();
    return snapshot.docs.map((doc): DocumentFields => ({ id: doc.id, ...doc.data() }));
  },

  async addCopies(bookId: string, numberOfCopies: number, condition = 'GOOD') {
    const db = this._getDb();
    const bookDoc = await db.collection('libraryBooks').doc(bookId).get();
    if (!bookDoc.exists) throw new Error("Book not found.");

    const batch = db.batch();
    for(let i=0; i<numberOfCopies; i++) {
      const copyRef = db.collection('libraryBookCopies').doc();
      batch.set(copyRef, {
        bookId,
        status: 'AVAILABLE',
        condition,
        createdAt: new Date().toISOString()
      });
    }

    // Update book inventory
    const currentBook = bookDoc.data();
    batch.update(bookDoc.ref, {
      totalCopies: currentBook.totalCopies + numberOfCopies,
      availableCopies: currentBook.availableCopies + numberOfCopies,
      updatedAt: new Date().toISOString()
    });

    await batch.commit();
  },

  // ------------------------------------------------------------------------
  // CIRCULATION (ISSUE, RETURN, REISSUE)
  // ------------------------------------------------------------------------

  /**
   * Issue a book to a user.
   * Due date = issueDate + 15 calendar days (LibraryPolicy.ISSUE_DAYS).
   */
  async issueBook(userId: string, bookId: string, copyId: string) {
    const db = this._getDb();

    // Validate parameters
    if (!userId || !bookId) throw new Error("Invalid parameters.");

    const txResult = await db.runTransaction(async (transaction) => {
      const bookRef = db.collection('libraryBooks').doc(bookId);
      const copyRef = db.collection('libraryBookCopies').doc(copyId);

      const [bookDoc, copyDoc] = await Promise.all([
        transaction.get(bookRef),
        transaction.get(copyRef)
      ]);

      if (!bookDoc.exists || !copyDoc.exists) throw new Error("Book or Copy not found.");
      if (copyDoc.data().status !== 'AVAILABLE') throw new Error("This physical copy is not available.");

      const currentBook = bookDoc.data();
      if (currentBook.availableCopies <= 0) throw new Error("No available copies for this book.");

      // 15-day issue period (policy-driven)
      const issueDate = new Date();
      const dueDate   = LibraryPolicy.calcDueDate(issueDate);
      const memberEmail = String(userId).includes('@') ? String(userId).toLowerCase().trim() : '';

      const transRef = db.collection('libraryTransactions').doc();
      const newTransaction = {
        userId,
        memberEmail,
        bookId,
        copyId,
        bookTitle: currentBook.title,
        issueDate: issueDate.toISOString(),
        dueDate,
        returnDate: null,
        status: 'ISSUED',
        fineAmount: 0,
        issuePeriodDays: LibraryPolicy.ISSUE_DAYS,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      // 1. Create Transaction
      transaction.set(transRef, newTransaction);

      // 2. Update Copy Status
      transaction.update(copyRef, {
        status: 'ISSUED',
        currentTransactionId: transRef.id,
        updatedAt: new Date().toISOString()
      });

      // 3. Update Book Inventory
      transaction.update(bookRef, {
        availableCopies: currentBook.availableCopies - 1,
        issuedCopies: currentBook.issuedCopies + 1,
        updatedAt: new Date().toISOString()
      });

      return { id: transRef.id, ...newTransaction };
    });

    // Event #6: Library Transaction (Issue)
    if (window.notificationService && window.notificationService.createDeterministicNotification) {
      const dueStr = new Date(txResult.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      window.notificationService.createDeterministicNotification(`lib-issue-${txResult.id}`, {
        title: 'Library Book Issued',
        message: `'${txResult.bookTitle}' has been issued for ${LibraryPolicy.ISSUE_DAYS} days (Due: ${dueStr}).`,
        recipientId: txResult.memberEmail || txResult.userId,
        recipientEmail: txResult.memberEmail || '',
        recipientRole: 'STUDENT',
        type: 'INFO',
        priority: 'MEDIUM',
        category: 'LIBRARY_TRANSACTION',
        relatedModule: 'library'
      }).catch(() => {});
    }

    return txResult;
  },

  /**
   * Return a book.
   * Fine = ₹2 × overdue calendar days (LibraryPolicy.FINE_PER_DAY).
   * Fine is ₹0 if returned on or before due date.
   */
  async returnBook(transactionId: string) {
    const db = this._getDb();

    const returnOutcome = await db.runTransaction(async (transaction) => {
      const transRef = db.collection('libraryTransactions').doc(transactionId);
      const transDoc = await transaction.get(transRef);

      if (!transDoc.exists) throw new Error("Transaction not found.");
      const tData = transDoc.data();
      if (tData.status === 'RETURNED') throw new Error("Book already returned.");

      const bookRef = db.collection('libraryBooks').doc(tData.bookId);
      const copyRef = db.collection('libraryBookCopies').doc(tData.copyId);

      const [bookDoc, copyDoc] = await Promise.all([
        transaction.get(bookRef),
        transaction.get(copyRef)
      ]);

      // Calculate fine using centralized policy: ₹2/day
      const today = new Date();
      const { overdueDays, fineAmount } = LibraryPolicy.calculateOverdueFine(
        tData.issueDate, tData.dueDate, today
      );

      // 1. Update Transaction
      transaction.update(transRef, {
        returnDate: today.toISOString(),
        status: 'RETURNED',
        fineAmount,
        updatedAt: new Date().toISOString()
      });

      // 2. Update Copy Status
      if (copyDoc.exists) {
        transaction.update(copyRef, {
          status: 'AVAILABLE',
          currentTransactionId: null,
          updatedAt: new Date().toISOString()
        });
      }

      // 3. Update Book Inventory
      if (bookDoc.exists) {
        const bData = bookDoc.data();
        transaction.update(bookRef, {
          availableCopies: bData.availableCopies + 1,
          issuedCopies: Math.max(0, bData.issuedCopies - 1),
          updatedAt: new Date().toISOString()
        });
      }

      // 4. Create fine record if applicable
      const resolvedMemberEmail = tData.memberEmail || (String(tData.userId || '').includes('@') ? String(tData.userId).toLowerCase().trim() : '');
      if (fineAmount > 0) {
        const fineRef = db.collection('libraryFines').doc();
        transaction.set(fineRef, {
          userId: tData.userId,
          memberEmail: resolvedMemberEmail,
          transactionId: transRef.id,
          bookId: tData.bookId,
          bookTitle: tData.bookTitle || '',
          amount: fineAmount,
          finePerDay: LibraryPolicy.FINE_PER_DAY,
          status: 'PENDING',
          createdAt: new Date().toISOString()
        });
      }

      return { fineAmount, overdueDays, userId: tData.userId, memberEmail: resolvedMemberEmail, bookTitle: tData.bookTitle || '' };
    });

    // Event #6 (Return) & Event #7 (Fine if overdue)
    if (window.notificationService && window.notificationService.createDeterministicNotification) {
      const recipient = returnOutcome.memberEmail || returnOutcome.userId;
      window.notificationService.createDeterministicNotification(`lib-return-${transactionId}`, {
        title: 'Library Book Returned',
        message: `'${returnOutcome.bookTitle}' has been returned.${returnOutcome.fineAmount > 0 ? ` Overdue fine assessed: ₹${returnOutcome.fineAmount}.` : ' No overdue fine.'}`,
        recipientId: recipient,
        recipientEmail: returnOutcome.memberEmail || '',
        recipientRole: 'STUDENT',
        type: 'SUCCESS',
        priority: 'LOW',
        category: 'LIBRARY_TRANSACTION',
        relatedModule: 'library'
      }).catch(() => {});

      if (returnOutcome.fineAmount > 0) {
        window.notificationService.createDeterministicNotification(`lib-fine-${transactionId}`, {
          title: 'Library Overdue Fine Assessed',
          message: `An overdue fine of ₹${returnOutcome.fineAmount} (${returnOutcome.overdueDays} day(s) × ₹${LibraryPolicy.FINE_PER_DAY}/day) applies for '${returnOutcome.bookTitle}'.`,
          recipientId: recipient,
          recipientEmail: returnOutcome.memberEmail || '',
          recipientRole: 'STUDENT',
          type: 'WARNING',
          priority: 'HIGH',
          category: 'LIBRARY_REMINDER_FINE',
          relatedModule: 'library'
        }).catch(() => {});
      }
    }

    return { fineAmount: returnOutcome.fineAmount };
  },

  /**
   * Reissue (renew) a book for another full 15-day period.
   * The transaction's issueDate is updated to today and dueDate to +15 days.
   * Historical data is preserved via previousDueDate.
   */
  async reissueBook(transactionId: string) {
    if (!LibraryPolicy.REISSUE_ENABLED) {
      throw new Error("Book reissuance is currently disabled in Library Settings.");
    }
    const db = this._getDb();

    const reissueOutcome = await db.runTransaction(async (transaction) => {
      const transRef = db.collection('libraryTransactions').doc(transactionId);
      const transDoc = await transaction.get(transRef);

      if (!transDoc.exists) throw new Error("Transaction not found.");
      const tData = transDoc.data();
      if (tData.status === 'RETURNED') throw new Error("Cannot reissue a returned book.");

      const today    = new Date();
      const newDue   = LibraryPolicy.calcDueDate(today);

      transaction.update(transRef, {
        issueDate: today.toISOString(),
        dueDate: newDue,
        previousDueDate: tData.dueDate,   // preserve history
        status: 'ISSUED',
        fineAmount: 0,                     // reset fine on reissue
        issuePeriodDays: LibraryPolicy.ISSUE_DAYS,
        updatedAt: today.toISOString()
      });

      return {
        id: transactionId,
        issueDate: today.toISOString(),
        dueDate: newDue,
        userId: tData.userId,
        memberEmail: tData.memberEmail || '',
        bookTitle: tData.bookTitle || ''
      };
    });

    // Event #6: Library Transaction (Reissue)
    if (window.notificationService && window.notificationService.createDeterministicNotification) {
      const dayKey = new Date().toISOString().split('T')[0];
      const dueStr = new Date(reissueOutcome.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      window.notificationService.createDeterministicNotification(`lib-reissue-${transactionId}-${dayKey}`, {
        title: 'Library Book Reissued',
        message: `'${reissueOutcome.bookTitle}' has been renewed for ${LibraryPolicy.ISSUE_DAYS} days (New Due: ${dueStr}).`,
        recipientId: reissueOutcome.memberEmail || reissueOutcome.userId,
        recipientEmail: reissueOutcome.memberEmail || '',
        recipientRole: 'STUDENT',
        type: 'INFO',
        priority: 'LOW',
        category: 'LIBRARY_TRANSACTION',
        relatedModule: 'library'
      }).catch(() => {});
    }

    return { id: reissueOutcome.id, issueDate: reissueOutcome.issueDate, dueDate: reissueOutcome.dueDate };
  },

  // ------------------------------------------------------------------------
  // RETURN REMINDERS (Day 13 / 14 / 15)
  // Idempotent — safe to call multiple times on the same day.
  // Uses a deterministic Firestore document ID to prevent duplicates.
  // ------------------------------------------------------------------------

  /**
   * Generate return reminders for all active transactions.
   * Call this once per day (e.g., on app load or via a scheduled trigger).
   * @param {Date} [asOf]  - override "today" for testing
   */
  async generateReturnReminders(asOf?: Date) {
    if (!window.notificationService) return;
    if (!LibraryPolicy.RETURN_REMINDERS_ENABLED) return;
    const db = this._getDb();

    try {
      const snap = await db.collection('libraryTransactions')
        .where('status', 'in', ['ISSUED', 'OVERDUE'])
        .limit(200)
        .get();

      for (const doc of snap.docs) {
        const t: DocumentFields = { id: doc.id, ...doc.data() };
        if (!t.dueDate || !t.userId || !t.bookTitle) continue;

        const day = LibraryPolicy.daysSinceIssue(t.issueDate, asOf);
        if (!LibraryPolicy.REMINDER_DAYS.includes(day)) continue;

        const rem = LibraryPolicy.daysRemaining(t.dueDate, asOf);
        void rem;

        // Build message
        let title, message;
        const dueDateStr = new Date(t.dueDate).toLocaleDateString('en-IN', {
          day: '2-digit', month: 'short', year: 'numeric'
        });

        if (day === 13) {
          title   = 'Book Return Reminder';
          message = `Your library book '${t.bookTitle}' is due in 2 days on ${dueDateStr}. Please return or reissue the book before the due date to avoid overdue fines.`;
        } else if (day === 14) {
          title   = 'Book Return Reminder';
          message = `Reminder: Your library book '${t.bookTitle}' is due tomorrow, ${dueDateStr}. Please return or reissue the book to avoid overdue fines.`;
        } else if (day === 15) {
          title   = 'Book Due Today';
          message = `Your library book '${t.bookTitle}' is due today. Please return or reissue the book today. An overdue fine of ₹${LibraryPolicy.FINE_PER_DAY} per day will apply from tomorrow.`;
        }

        // Idempotent: use deterministic Firestore document ID
        const reminderDocId = `return-reminder-${t.id}-day${day}`;
        const reminderRef   = db.collection('notifications').doc(reminderDocId);
        const existing      = await reminderRef.get();
        if (existing.exists) continue; // already sent for this transaction+day

        const notif = {
          title,
          message,
          recipientId: t.userId,
          recipientRole: 'STUDENT',
          type: 'WARNING',
          priority: 'HIGH',
          category: 'LIBRARY',
          relatedModule: 'library',
          transactionId: t.id,
          reminderDay: day,
          isRead: false,
          read: false,
          createdAt: new Date().toISOString()
        };

        await reminderRef.set(notif);
        // Also push to local cache
        if (window.notificationService.localCache) {
          window.notificationService.localCache.push({ id: reminderDocId, ...notif });
        }
      }
    } catch (err) {
      console.warn('generateReturnReminders error (non-critical):', err);
    }
  },

  // ------------------------------------------------------------------------
  // DASHBOARD & ANALYTICS (PARALLELIZED QUERIES)
  // ------------------------------------------------------------------------
  async getDashboardStats() {
    const db = this._getDb();
    const stats = {
      totalBooks: 0,
      totalCopies: 0,
      availableCopies: 0,
      issuedCopies: 0,
      overdueCount: 0,
      pendingFinesTotal: 0
    };

    const todayStr = new Date().toISOString();

    try {
      // Parallelize independent collection queries
      const [booksSnap, finesSnap, overdueSnap] = await Promise.all([
        db.collection('libraryBooks').limit(200).get(),
        db.collection('libraryFines').where('status', 'in', ['PENDING', 'PARTIAL']).limit(200).get(),
        db.collection('libraryTransactions')
          .where('status', 'in', ['ISSUED', 'OVERDUE'])
          .where('dueDate', '<', todayStr)
          .limit(100)
          .get()
      ]);

      // Process Books Aggregation
      stats.totalBooks = booksSnap.size || 0;
      booksSnap.forEach(doc => {
        const data = doc.data();
        stats.totalCopies    += (data.totalCopies    || 0);
        stats.availableCopies += (data.availableCopies || 0);
        stats.issuedCopies   += (data.issuedCopies   || 0);
      });

      // Process Fines Aggregation (integer paise; includes PARTIAL remaining balances, respects 0)
      let pendingPaise = 0;
      const toDashPaise = (v: unknown) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.round(n * 100) : 0;
      };
      finesSnap.forEach(doc => {
        const f = doc.data();
        const st = String(f.status || 'PENDING').toUpperCase();
        if (st !== 'PENDING' && st !== 'PARTIAL') return;
        const totalP = Number.isInteger(f.amountPaise) && Number(f.amountPaise) >= 0 ? Number(f.amountPaise) : Math.max(0, toDashPaise(f.amount || 0));
        const paidRaw = f.amountPaid !== undefined ? f.amountPaid : f.paidAmount;
        const paidP = Number.isInteger(f.paidPaise) && Number(f.paidPaise) >= 0 ? Math.min(totalP, Number(f.paidPaise)) : Math.max(0, Math.min(totalP, toDashPaise(paidRaw || 0)));
        const remP = Number.isInteger(f.remainingPaise) && Number(f.remainingPaise) >= 0
          ? Math.min(totalP, Number(f.remainingPaise))
          : (f.remainingBalance !== undefined && f.remainingBalance !== null && f.remainingBalance !== '' && Number.isFinite(Number(f.remainingBalance))
            ? Math.max(0, Math.min(totalP, toDashPaise(f.remainingBalance)))
            : Math.max(0, totalP - paidP));
        pendingPaise += remP;
      });
      stats.pendingFinesTotal = Math.round(pendingPaise) / 100;

      // Process Overdue Aggregation
      stats.overdueCount = overdueSnap.size || 0;

      return stats;
    } catch (err) {
      console.error("Failed to load library dashboard stats in parallel:", err);
      throw new Error("Unable to load library dashboard statistics.");
    }
  },

  // ------------------------------------------------------------------------
  // REAL-TIME LISTENERS
  // ------------------------------------------------------------------------
  listenToActiveTransactions(callback: RowListener) {
    this.stopListening(); // Ensure previous listeners are cleaned up before starting a new one
    const db = this._getDb();
    const unsubscribe = db.collection('libraryTransactions')
      .where('status', 'in', ['ISSUED', 'OVERDUE'])
      .limit(100)
      .onSnapshot(snapshot => {
        const transactions = snapshot.docs.map((doc): DocumentFields => ({ id: doc.id, ...doc.data() }));
        callback(transactions);
      });
    this.listeners.push(unsubscribe);
    return unsubscribe;
  },

  listenToBooks(callback: RowListener) {
    this.stopListening(); // Ensure previous listeners are cleaned up before starting a new one
    const db = this._getDb();
    const unsubscribe = db.collection('libraryBooks')
      .limit(100)
      .onSnapshot(snapshot => {
        const books = snapshot.docs.map((doc): DocumentFields => ({ id: doc.id, ...doc.data() }));
        callback(books);
      });
    this.listeners.push(unsubscribe);
    return unsubscribe;
  },


  async getStudentLibraryHistory(studentId: string) {
    try {
      const db = this._getDb();
      if (!studentId) return [];
      const snapshot = await db.collection('libraryTransactions')
        .where('userId', '==', studentId)
        .get();

      let records = snapshot.docs.map((doc): DocumentFields => ({ id: doc.id, ...doc.data() }));
      if (records.length === 0) {
        const altSnapshot = await db.collection('libraryTransactions')
          .where('studentId', '==', studentId)
          .get();
        records = altSnapshot.docs.map((doc): DocumentFields => ({ id: doc.id, ...doc.data() }));
      }
      return records;
    } catch (err) {
      console.error("Failed to fetch student library history from Firestore:", err);
      return [];
    }
  },

  async seedTestData() {
    try {
      const db = this._getDb();
      // Check if test data exists
      const testCheck = await db.collection('libraryBooks').where('isTestData', '==', true).limit(1).get();
      if (!testCheck.empty) {
        throw new Error("Test data already seeded. Refresh to view.");
      }

      const booksData = [
        { title: "Data Structures and Algorithms", author: "Mark Allen Weiss", isbn: "9780132576277", category: "Computer Science", total: 5 },
        { title: "Introduction to Algorithms", author: "Thomas H. Cormen", isbn: "9780262033848", category: "Computer Science", total: 3 },
        { title: "Calculus: Early Transcendentals", author: "James Stewart", isbn: "9781285741550", category: "Mathematics", total: 4 },
        { title: "Physics for Scientists and Engineers", author: "Raymond A. Serway", isbn: "9781133947271", category: "Physics", total: 3 },
        { title: "Digital Design", author: "M. Morris Mano", isbn: "9780132774208", category: "Electronics", total: 2 },
        { title: "Engineering Mechanics: Statics", author: "R. C. Hibbeler", isbn: "9780133918922", category: "Engineering", total: 4 },
        { title: "The C Programming Language", author: "Brian W. Kernighan", isbn: "9780131103627", category: "Computer Science", total: 6 },
        { title: "Clean Code", author: "Robert C. Martin", isbn: "9780132350884", category: "Computer Science", total: 3 },
        { title: "Advanced Engineering Mathematics", author: "Erwin Kreyszig", isbn: "9780470458365", category: "Mathematics", total: 5 },
        { title: "Modern Control Engineering", author: "Katsuhiko Ogata", isbn: "9780136156734", category: "Engineering", total: 2 }
      ];

      const createdBooks = [];
      for (const b of booksData) {
        const bookRef = db.collection('libraryBooks').doc();
        const bookDoc = {
          title: b.title,
          author: b.author,
          isbn: b.isbn,
          category: b.category,
          totalCopies: b.total,
          availableCopies: b.total,
          issuedCopies: 0,
          reservedCopies: 0,
          status: 'ACTIVE',
          isTestData: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        await bookRef.set(bookDoc);
        createdBooks.push({ id: bookRef.id, ...bookDoc });

        // Add copies
        const batch = db.batch();
        for(let i=0; i<b.total; i++) {
          const copyRef = db.collection('libraryBookCopies').doc();
          batch.set(copyRef, {
            bookId: bookRef.id,
            status: 'AVAILABLE',
            condition: 'GOOD',
            isTestData: true,
            createdAt: new Date().toISOString()
          });
        }
        await batch.commit();
      }

      // Fetch up to 3 students to use as test borrowers
      const studentSnap = await db.collection('authorizedUsers').where('role', '==', 'STUDENT').limit(3).get();
      const students = studentSnap.docs.map((doc): DocumentFields => ({ id: doc.id, email: doc.id, ...doc.data() }));

      if (students.length > 0) {
        const now = new Date();
        // Use 18-day-old issue so it's already overdue by 3 days (15+3)
        const pastIssue   = new Date(now.getTime() - 18 * 86400000);
        const overdueDate = new Date(pastIssue.getTime() + LibraryPolicy.ISSUE_DAYS * 86400000);

        const student1 = students[0];
        const student2 = students[1] || students[0];
        const student3 = students[2] || students[0];

        const copies1 = await this.getBookCopies(createdBooks[0].id);
        const copies2 = await this.getBookCopies(createdBooks[1].id);
        const copies3 = await this.getBookCopies(createdBooks[2].id);

        // 1. ACTIVE (ISSUED) — fresh 15-day issue
        if (copies1.length > 0) {
          const t1 = await this.issueBook(student1.id, createdBooks[0].id, copies1[0].id);
          await db.collection('libraryTransactions').doc(t1.id).update({
             memberEmail: student1.email || student1.id,
             isTestData: true
          });
        }

        // 2. OVERDUE — 18 days ago, so 3 days overdue, fine = ₹6
        if (copies2.length > 0) {
          const t2 = await this.issueBook(student2.id, createdBooks[1].id, copies2[0].id);
          await db.collection('libraryTransactions').doc(t2.id).update({
            issueDate: pastIssue.toISOString(),
            dueDate: overdueDate.toISOString(),
            status: 'OVERDUE',
            memberEmail: student2.email || student2.id,
            isTestData: true
          });
          // Fine = ₹2 × 3 = ₹6
          await db.collection('libraryFines').doc().set({
            userId: student2.id,
            memberEmail: student2.email || student2.id,
            transactionId: t2.id,
            bookTitle: createdBooks[1].title,
            amount: 3 * LibraryPolicy.FINE_PER_DAY,
            finePerDay: LibraryPolicy.FINE_PER_DAY,
            status: 'PENDING',
            isTestData: true,
            createdAt: new Date().toISOString()
          });
        }

        // 3. RETURNED
        if (copies3.length > 0) {
          const t3 = await this.issueBook(student3.id, createdBooks[2].id, copies3[0].id);
          await db.collection('libraryTransactions').doc(t3.id).update({
             memberEmail: student3.email || student3.id,
             isTestData: true
          });
          await this.returnBook(t3.id);
        }
      }
      return true;
    } catch (err) {
      console.error("Test Data Seeding failed", err);
      throw err;
    }
  },

  stopListening() {
    if (this.listeners && this.listeners.length > 0) {
      this.listeners.forEach(unsub => unsub && typeof unsub === 'function' && unsub());
      this.listeners = [];
    }
  }
};

window.LibraryService = LibraryService;

