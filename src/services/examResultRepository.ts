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
    if (!this.db) return [];
    try {
      const snap = await this.db.collection('examResults').get();
      return snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
    } catch(e) {
      console.error(e);
      return [];
    }
  }

  async getById(id: string): Promise<DocumentFields | null> {
    if (!this.db) return null;
    try {
      const doc = await this.db.collection('examResults').doc(id).get();
      return doc.exists ? { id: doc.id, ...doc.data() } : null;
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
      return snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.error(e);
      return [];
    }
  }

  async create(data: DocumentFields): Promise<DocumentFields | null> {
    if (!this.db) return null;
    try {
      const docRef = await this.db.collection('examResults').add(data);
      return { id: docRef.id, ...data };
    } catch (e) {
      console.error(e);
      return null;
    }
  }

  async update(id: string, data: DocumentFields) {
    if (!this.db) return null;
    try {
      await this.db.collection('examResults').doc(id).update(data);
      return { id, ...data };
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

