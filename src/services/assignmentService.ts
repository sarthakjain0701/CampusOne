/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - FACULTY ASSIGNMENT SERVICE (MOCK)
   ========================================================================== */

const assignmentService = {
  _getDb() {
    if (window.FirebaseService && window.FirebaseService.db) {
      return window.FirebaseService.db;
    }
    throw new Error("Firestore database is not initialized.");
  },

  async getAssignments(actorUser: Actor | null = null) {
    try {
      const db = this._getDb();
      const user = actorUser || (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);

      let query: CompatQuery = db.collection('assignments');

      if (user && user.role === 'FACULTY') {
        // Faculty-specific: Safe filter
        query = query.where('facultyId', '==', user.uid);
      } else {
        // Admin: Bounded read for reference collection
        query = query.orderBy('createdAt', 'desc').limit(200);
      }

      const snapshot = await query.get();
      return snapshot.docs.map((doc): DocumentFields => ({ id: doc.id, ...doc.data() }));
    } catch (err) {
      console.error("Failed to fetch assignments:", err);
      throw new Error("Failed to load assignments from the database.");
    }
  },

  async addAssignment(facultyId: string, subjectId: string, classId: string, academicYear = (window.AcademicYear ? window.AcademicYear.resolve(null, "2026-27") : "2026-27")) {
    if (!facultyId || !subjectId || !classId) {
      throw new Error("Faculty, Subject, and Class must be selected.");
    }

    const db = this._getDb();

    // Check duplicate assignment
    const existingQuery = await db.collection('assignments')
      .where('facultyId', '==', facultyId)
      .where('subjectId', '==', subjectId)
      .where('classId', '==', classId)
      .where('academicYear', '==', academicYear)
      .get();

    if (!existingQuery.empty) {
      throw new Error("This faculty member is already assigned to teach this subject for the selected class.");
    }

    const nowIso = new Date().toISOString();
    const newAssignmentRef = db.collection('assignments').doc();
    const newAssignment = {
      facultyId,
      subjectId,
      classId,
      academicYear,
      status: "ACTIVE",
      createdAt: nowIso,
      updatedAt: nowIso
    };

    // Sync deterministic authorization record used by Firestore quiz rules
    // (single source of truth driven by existing Admin Faculty Assignment workflow)
    const authAssignRef = db.collection('facultySubjectAssignments').doc(`${facultyId}_${subjectId}`);
    const batch = db.batch();
    batch.set(newAssignmentRef, newAssignment);
    batch.set(authAssignRef, {
      facultyUid: facultyId,
      subjectId,
      academicYear,
      sourceAssignmentId: newAssignmentRef.id,
      status: "ACTIVE",
      updatedAt: nowIso
    }, { merge: true });
    await batch.commit();
    return { id: newAssignmentRef.id, ...newAssignment };
  },

  async deleteAssignment(id: string) {
    if (!id) throw new Error("Assignment ID is required.");
    const db = this._getDb();
    const docRef = db.collection('assignments').doc(id);
    const doc = await docRef.get();
    if (!doc.exists) throw new Error("Assignment record not found.");
    const data = doc.data();

    await docRef.delete();

    // Remove facultySubjectAssignments record only if no other active assignment exists for same faculty+subject
    if (data && data.facultyId && data.subjectId) {
      const remaining = await db.collection('assignments')
        .where('facultyId', '==', data.facultyId)
        .where('subjectId', '==', data.subjectId)
        .limit(1)
        .get()
        .catch(() => ({ empty: true }));
      if (remaining.empty) {
        await db.collection('facultySubjectAssignments')
          .doc(`${data.facultyId}_${data.subjectId}`)
          .delete()
          .catch(() => {});
      }
    }

    return { id, ...data };
  },

  /**
   * Idempotent, deterministically paginated backfill utility for pre-existing `assignments` documents.
   * Mirrors active assignments into `facultySubjectAssignments/{facultyUid}_{subjectId}`.
   * Defaults to `dryRun: true`. Never executes automatically; Admin triggers explicitly.
   */
  async syncExistingAssignmentsToAuth({
    dryRun = true,
    pageSize = 200,
    maxPages = 50,
    startAfterDoc = null as QueryDocument | null
  } = {}) {
    const db = this._getDb();
    const safePageSize = Math.max(1, Math.min(500, Math.floor(Number(pageSize) || 200)));
    const safeMaxPages = Math.max(1, Math.min(200, Math.floor(Number(maxPages) || 50)));
    const report = {
      dryRun: Boolean(dryRun),
      scanned: 0,
      toCreate: 0,
      created: 0,
      skippedExisting: 0,
      skippedInvalid: 0,
      pagesScanned: 0,
      complete: true,
      truncated: false,
      nextCursor: null as string | null,
      errors: [] as DocumentFields[]
    };

    const seenKeys = new Set<string>();
    const seenDocIds = new Set<string>();
    const nowIso = new Date().toISOString();
    const baseCol = db.collection('assignments');
    const docIdField = (window.firebase && window.firebase.firestore && window.firebase.firestore.FieldPath && typeof window.firebase.firestore.FieldPath.documentId === 'function')
      ? window.firebase.firestore.FieldPath.documentId()
      : '__name__';
    const supportsCursor = typeof baseCol.orderBy === 'function' && typeof baseCol.startAfter === 'function';
    let lastDoc: QueryDocument | null = startAfterDoc;

    for (let page = 0; page < safeMaxPages; page++) {
      let query: CompatQuery = baseCol;
      if (supportsCursor) {
        query = query.orderBy(docIdField);
        if (lastDoc) query = query.startAfter(lastDoc);
      }
      const snap = await query.limit(safePageSize).get();
      const docs = snap && Array.isArray(snap.docs) ? snap.docs : [];
      report.pagesScanned++;

      for (const doc of docs) {
        if (seenDocIds.has(doc.id)) continue;
        seenDocIds.add(doc.id);
        report.scanned++;
        try {
          const data = doc.data() || {};
          const facultyUid = String(data.facultyId || data.facultyUid || '').trim();
          const subjectId = String(data.subjectId || '').trim();
          if (!facultyUid || !subjectId || String(data.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') {
            report.skippedInvalid++;
            continue;
          }

          const key = `${facultyUid}_${subjectId}`;
          if (seenKeys.has(key)) {
            report.skippedExisting++;
            continue;
          }
          seenKeys.add(key);

          const targetRef = db.collection('facultySubjectAssignments').doc(key);
          const existing = await targetRef.get();
          if (existing && existing.exists) {
            report.skippedExisting++;
            continue;
          }

          report.toCreate++;
          if (!dryRun) {
            const preservedYear = String(data.academicYear || '').trim();
            await targetRef.set({
              facultyUid,
              subjectId,
              academicYear: preservedYear || (window.AcademicYear ? window.AcademicYear.resolve('', '2026-27') : '2026-27'),
              sourceAssignmentId: doc.id,
              status: 'ACTIVE',
              backfilledAt: nowIso,
              updatedAt: nowIso
            });
            report.created++;
          }
        } catch (err) {
          report.errors.push({ docId: doc.id, error: err && (err as ServiceFailure).message ? (err as ServiceFailure).message : String(err) });
        }
      }

      if (docs.length < safePageSize) {
        report.complete = true;
        report.truncated = false;
        report.nextCursor = null;
        return report;
      }

      if (!supportsCursor) {
        // Minimal mock or non-cursor adapter hit page limit without continuation support
        report.complete = false;
        report.truncated = true;
        report.nextCursor = docs[docs.length - 1]?.id || null;
        return report;
      }

      lastDoc = docs[docs.length - 1];
      report.nextCursor = lastDoc ? lastDoc.id : null;
    }

    report.complete = false;
    report.truncated = true;
    return report;
  }
};

window.assignmentService = assignmentService;

