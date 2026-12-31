/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - EXAM RESULT REPOSITORY (FIRESTORE)
   Data Access Layer abstraction.
   ========================================================================== */

class ExamResultRepository {
  async getAll(): Promise<DocumentFields[]> { throw new Error("Not implemented"); }
  async getById(_id: string): Promise<DocumentFields | null> { throw new Error("Not implemented"); }
  async getByStudent(_studentId: string, _semester: number | string | null = null): Promise<DocumentFields[]> { throw new Error("Not implemented"); }
  async create(_data: DocumentFields): Promise<DocumentFields | null> { throw new Error("Not implemented"); }
  async update(_id: string, _data: DocumentFields): Promise<DocumentFields | null> { throw new Error("Not implemented"); }
  async delete(_id: string): Promise<boolean> { throw new Error("Not implemented"); }
}

class FirebaseExamResultRepository extends ExamResultRepository {
  get db() {
    return window.FirebaseService ? window.FirebaseService.db : null;
  }

  async getAll() {
    // A failed or incomplete lookup cannot establish that a new result is unique.
    if (!this.db) throw new Error("Result database unavailable.");
    const baseCol = this.db.collection('examResults');
    const docIdField = (window.firebase && window.firebase.firestore && window.firebase.firestore.FieldPath && typeof window.firebase.firestore.FieldPath.documentId === 'function')
      ? window.firebase.firestore.FieldPath.documentId()
      : '__name__';
    const supportsCursor = typeof baseCol.orderBy === 'function' && typeof baseCol.startAfter === 'function' && typeof baseCol.limit === 'function';
    const pageSize = 250;
    const maxPages = 40;
    const results: DocumentFields[] = [];
    let lastDoc: QueryDocument | null = null;
    for (let page = 0; page < maxPages; page++) {
      let query: CompatQuery = baseCol;
      if (supportsCursor) {
        query = query.orderBy(docIdField);
        if (lastDoc) query = query.startAfter(lastDoc);
        query = query.limit(pageSize);
      }
      const snap = await query.get();
      const docs = (snap && Array.isArray(snap.docs)) ? snap.docs : [];
      docs.forEach(d => results.push({ ...d.data(), id: d.id }));
      if (!supportsCursor || docs.length < pageSize) {
        return results;
      }
      lastDoc = docs[docs.length - 1];
    }
    throw new Error("Result dataset exceeded safe pagination cap. Cannot guarantee uniqueness.");
  }

  async getById(id: string): Promise<DocumentFields | null> {
    if (!this.db) return null;
    try {
      const doc = await this.db.collection('examResults').doc(id).get();
      return doc.exists ? { ...doc.data(), id: doc.id } : null;
    } catch (e) {
      console.error(e);
      return null;
    }
  }

  async getByStudent(studentId: string, semester: number | string | null = null) {
    if (!this.db || !studentId) return [];
    try {
      const user = typeof authService !== 'undefined' ? authService.getCurrentUser() : null;
      let query: CompatQuery = this.db.collection('examResults').where('studentId', '==', studentId);
      if (user && user.role === 'STUDENT') {
        query = query.where('status', '==', 'PUBLISHED');
      }
      if (semester && semester !== 'ALL') {
        query = query.where('semester', '==', Number(semester));
      }
      const snap = await query.limit(150).get();
      return snap.docs.map((d): DocumentFields => ({ ...d.data(), id: d.id }));
    } catch (e) {
      console.error(e);
      return [];
    }
  }

  async create(data: DocumentFields): Promise<DocumentFields | null> {
    if (!this.db) return null;
    try {
      const docRef = await this.db.collection('examResults').add(data);
      return { ...data, id: docRef.id };
    } catch (e) {
      console.error(e);
      return null;
    }
  }

  async update(id: string, data: DocumentFields) {
    if (!this.db) return null;
    try {
      await this.db.collection('examResults').doc(id).update(data);
      return { ...data, id };
    } catch (e) {
      console.error(e);
      return null;
    }
  }

  async delete(id: string) {
    if (!this.db) return false;
    try {
      await this.db.collection('examResults').doc(id).delete();
      return true;
    } catch(e) {
      console.error(e);
      return false;
    }
  }
}

// Export the singleton instance
window.examResultRepository = new FirebaseExamResultRepository();

