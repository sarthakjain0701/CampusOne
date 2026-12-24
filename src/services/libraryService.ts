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
    const payload: DocumentFields = { ...updates, updatedAt: new Date().toISOString() };
    await db.collection('libraryBooks').doc(bookId).update(payload);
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
        db.collection('libraryFines').where('status', '==', 'PENDING').limit(100).get(),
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

      // Process Fines Aggregation
      finesSnap.forEach(doc => {
        stats.pendingFinesTotal += (doc.data().amount || 0);
      });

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

