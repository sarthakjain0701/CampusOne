/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - PHASE B DATA MIGRATION & DRY-RUN AUDIT
   Non-destructive migration & conflict-safe localStorage -> Firestore sync.
   Rules:
   - Never overwrites newer or conflicting cloud records blindly.
   - Never guesses uncertain historical semester values; flags them for review.
   - Never deletes localStorage records until Firestore migration is verified.
   ========================================================================== */

const PhaseBMigrationService = {
  PII_FIELDS: [
    'dob', 'dateOfBirth', 'gender', 'phone', 'mobile', 'contactNumber',
    'alternateEmail', 'personalEmail', 'fatherName', 'motherName',
    'fatherPhone', 'motherPhone', 'parentPhone', 'permanentAddress',
    'residentialAddress', 'city', 'state', 'pinCode', 'pincode',
    'admissionNumber', 'admissionNo', 'admissionDate', 'additionalInfo'
  ],

  _getDb() {
    if (window.FirebaseService && window.FirebaseService.db) {
      return window.FirebaseService.db;
    }
    throw new Error('Firestore database is not initialized.');
  },

  _requireAdmin() {
    const user = (typeof authService !== 'undefined' && authService.getCurrentUser)
      ? authService.getCurrentUser()
      : null;
    if (!user || user.role !== 'ADMIN') {
      throw new Error('Access Denied: Only administrators may run Phase B data audits or migrations.');
    }
    return user;
  },

  /**
   * Runs a strictly read-only dry-run audit across local storage and bounded Firestore collections.
   * Reports what needs migration without modifying any records.
   */
  async runDryRunAudit() {
    this._requireAdmin();
    const db = this._getDb();

    const audit = {
      generatedAt: new Date().toISOString(),
      localHolidays: { count: 0, newForFirestore: 0, conflicts: [] as DocumentFields[] },
      studentPiiSplit: { checked: 0, requiresPiiMigration: [] as DocumentFields[] },
      hallTicketSplit: { checked: 0, legacySingleDocTickets: [] as string[] },
      semesterTagging: {
        attendanceMissingSemester: 0,
        midTermMarksMissingSemester: 0,
        examResultsMissingSemester: 0,
        derivableCount: 0,
        uncertainFlaggedForReview: [] as DocumentFields[]
      }
    };

    // 1. Inspect localStorage holidays vs Firestore holidays
    let localHolidays = [];
    try {
      const raw = localStorage.getItem('pams_holidays');
      if (raw) localHolidays = JSON.parse(raw);
    } catch (_) {
      localHolidays = [];
    }
    if (Array.isArray(localHolidays)) {
      audit.localHolidays.count = localHolidays.length;
    }

    let cloudHolidays: DocumentFields[] = [];
    try {
      const holSnap = await db.collection('holidays').limit(250).get();
      cloudHolidays = holSnap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
    } catch (_) {}

    (Array.isArray(localHolidays) ? localHolidays : []).forEach(lh => {
      if (!lh || !lh.date || !lh.name) return;
      const match = cloudHolidays.find(ch =>
        ch.id === lh.id ||
        (ch.date === lh.date && String(ch.name || '').trim().toLowerCase() === String(lh.name || '').trim().toLowerCase())
      );
      if (!match) {
        audit.localHolidays.newForFirestore++;
      } else if (
        (match.type || '') !== (lh.type || '') ||
        (match.description || '') !== (lh.description || '') ||
        (match.status || 'ACTIVE') !== (lh.status || 'ACTIVE')
      ) {
        audit.localHolidays.conflicts.push({
          id: match.id,
          date: lh.date,
          name: lh.name,
          localStatus: lh.status || 'ACTIVE',
          cloudStatus: match.status || 'ACTIVE'
        });
      }
    });

    // 2. Inspect authorizedUsers for PII fields that should reside in studentPrivateProfiles
    try {
      const stuSnap = await db.collection('authorizedUsers').limit(200).get();
      stuSnap.docs.forEach(doc => {
        audit.studentPiiSplit.checked++;
        const data = doc.data();
        const foundPii = this.PII_FIELDS.filter(k => data[k] !== undefined && data[k] !== null && data[k] !== '');
        if (foundPii.length > 0) {
          audit.studentPiiSplit.requiresPiiMigration.push({
            email: doc.id,
            fields: foundPii
          });
        }
      });
    } catch (_) {}

    // 3. Inspect hallTickets for legacy unsplit records
    try {
      const htSnap = await db.collection('hallTickets').limit(200).get();
      htSnap.docs.forEach(doc => {
        audit.hallTicketSplit.checked++;
        const data = doc.data();
        if (data.subjects || data.examCenter || data.hallTicketNo) {
          audit.hallTicketSplit.legacySingleDocTickets.push(doc.id);
        }
      });
    } catch (_) {}

    // 4. Inspect historical semester metadata (never guess uncertain records!)
    let subjectSemMap = new Map<string, number>();
    try {
      const subSnap = await db.collection('subjects').limit(200).get();
      subSnap.docs.forEach(d => {
        const sub = d.data();
        if (sub.semester !== undefined && sub.semester !== null && !isNaN(Number(sub.semester))) {
          subjectSemMap.set(d.id, Number(sub.semester));
        }
      });
    } catch (_) {}

    const checkCollectionSemester = async (colName: string, counterKey: keyof typeof audit.semesterTagging) => {
      try {
        const snap = await db.collection(colName).limit(200).get();
        snap.docs.forEach(doc => {
          const data = doc.data();
          if (data.semester === undefined || data.semester === null || data.semester === '') {
            audit.semesterTagging[counterKey]++;
            if (data.subjectId && subjectSemMap.has(data.subjectId)) {
              audit.semesterTagging.derivableCount++;
            } else {
              audit.semesterTagging.uncertainFlaggedForReview.push({
                collection: colName,
                docId: doc.id,
                studentId: data.studentId || null,
                subjectId: data.subjectId || null,
                date: data.date || data.createdAt || null
              });
            }
          }
        });
      } catch (_) {}
    };

    await Promise.all([
      checkCollectionSemester('attendance', 'attendanceMissingSemester'),
      checkCollectionSemester('midTermMarks', 'midTermMarksMissingSemester'),
      checkCollectionSemester('examResults', 'examResultsMissingSemester')
    ]);

    return audit;
  },

  /**
   * Conflict-safe migration of localStorage holidays into Firestore 'holidays'.
   * Never deletes local records unless verified in Firestore and zero conflicts exist.
   */
  async reconcileLocalHolidaysToFirestore({ dryRun = true } = {}) {
    const admin = this._requireAdmin();
    const db = this._getDb();

    let localHolidays = [];
    try {
      const raw = localStorage.getItem('pams_holidays');
      if (raw) localHolidays = JSON.parse(raw);
    } catch (_) {
      localHolidays = [];
    }
    if (!Array.isArray(localHolidays)) localHolidays = [];

    const holSnap = await db.collection('holidays').limit(250).get();
    const cloudHolidays = holSnap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));

    const result = {
      dryRun,
      totalLocal: localHolidays.length,
      inserted: 0,
      skippedExisting: 0,
      conflicts: [] as DocumentFields[]
    };

    const batch = !dryRun ? db.batch() : null;

    localHolidays.forEach(lh => {
      if (!lh || !lh.date || !lh.name) return;
      const slug = String(lh.name).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 32) || 'holiday';
      const deterministicId = lh.id && !String(lh.id).startsWith('HOL')
        ? String(lh.id)
        : `hol_${lh.date}_${slug}`;

      const match = cloudHolidays.find(ch =>
        ch.id === deterministicId ||
        (ch.date === lh.date && String(ch.name || '').trim().toLowerCase() === String(lh.name || '').trim().toLowerCase())
      );

      if (match) {
        if ((match.type || '') !== (lh.type || '') || (match.description || '') !== (lh.description || '')) {
          result.conflicts.push({ id: match.id, name: lh.name, date: lh.date });
        } else {
          result.skippedExisting++;
        }
        return;
      }

      result.inserted++;
      if (!dryRun && batch) {
        const ref = db.collection('holidays').doc(deterministicId);
        batch.set(ref, {
          name: String(lh.name).trim(),
          date: String(lh.date).trim(),
          type: lh.type || 'COLLEGE',
          description: String(lh.description || '').trim(),
          academicYear: lh.academicYear || (window.PAMS_CONFIG && window.PAMS_CONFIG.ACADEMIC_YEAR) || '2025–26',
          status: lh.status || 'ACTIVE',
          migratedFromLocal: true,
          migratedBy: admin.email,
          createdAt: lh.createdAt || new Date().toISOString().split('T')[0],
          updatedAt: new Date().toISOString().split('T')[0]
        }, { merge: true });
      }
    });

    if (!dryRun && batch && result.inserted > 0) {
      await batch.commit();
      await db.collection('migrationAudit').add({
        type: 'HOLIDAYS_LOCAL_TO_FIRESTORE',
        executedBy: admin.email,
        inserted: result.inserted,
        skippedExisting: result.skippedExisting,
        conflictCount: result.conflicts.length,
        executedAt: new Date().toISOString()
      });
    }

    return result;
  }
};

window.PhaseBMigrationService = PhaseBMigrationService;

