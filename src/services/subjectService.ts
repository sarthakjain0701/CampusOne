/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - SUBJECT SERVICE (FIRESTORE)
   ========================================================================== */

const subjectService = {
  _collection() {
    return 'subjects';
  },

  async _ensureDb() {
    if (!window.FirebaseService) throw new Error("Firebase Service is not loaded.");
    await window.FirebaseService.init();
    if (!window.FirebaseService.db) throw new Error("Firestore is not available.");
    return window.FirebaseService.db;
  },

  async getSubjectsFromFirestore() {
    const db = await this._ensureDb();
    try {
      const snapshot = await db.collection(this._collection()).get();
      const list: DocumentFields[] = [];
      snapshot.forEach(doc => {
        list.push({ ...doc.data(), id: doc.id });
      });
      return list;
    } catch (err) {
      console.error("Failed to fetch subjects from Firestore", err);
      throw new Error("Unable to load subjects from database.");
    }
  },

  async getSubjectById(id: string): Promise<DocumentFields | null> {
    const db = await this._ensureDb();
    try {
      const doc = await db.collection(this._collection()).doc(id).get();
      if (!doc.exists) return null;
      return { ...doc.data(), id: doc.id };
    } catch (err) {
      console.error("Failed to fetch subject", err);
      throw new Error("Unable to load subject information.");
    }
  },

  // Legacy sync methods
  getSubjects() {
    return [...MOCK_DATA.subjects];
  },

  async addSubject(subData: Partial<import("../types/academic").Subject> & {name:string;code:string}) {
    if (!Validation.isRequired(subData.code) || !Validation.isRequired(subData.name)) {
      throw new Error("Subject Code and Name are required.");
    }
    const db = await this._ensureDb();
    const data = {
      code: subData.code.trim().toUpperCase(),
      name: subData.name.trim(),
      department: subData.department || "Computer Science & Engineering",
      semester: Number(subData.semester) || 2,
      credits: Number(subData.credits) || 3,
      status: subData.status || "ACTIVE"
    };
    const ref = await db.collection(this._collection()).add(data);
    return { ...data, id: ref.id };
  },

  async updateSubject(id: string, updatedFields: DocumentFields) {
    const db = await this._ensureDb();
    const ref = db.collection(this._collection()).doc(id);
    const { id: ignored, ...changes } = updatedFields;
    return db.runTransaction(async transaction => {
      const doc = await transaction.get(ref);
      if (!doc.exists) throw new Error("Subject not found.");
      transaction.update(ref, changes);
      return { ...doc.data(), ...changes, id };
    });
  },

  async deleteSubject(id: string) {
    const db = await this._ensureDb();
    const record = await this.getSubjectById(id);
    if (!record) throw new Error("Subject not found.");
    // Keep references intact. Assignments have their own removal and authorization workflow.
    const references = [['assignments', 'subjectId', id], ['facultySubjectAssignments', 'subjectId', id],
      ['attendance', 'subjectId', id], ['quizzes', 'subjectId', id]];
    for (const [collection, field, value] of references) {
      if (!value) continue;
      const links = await db.collection(collection).where(field, '==', value).limit(1).get({ source: 'server' });
      if (!links.empty) throw new Error("This Subject is still in use. Remove its links before deleting it.");
    }
    await db.collection(this._collection()).doc(id).delete();
    return record;
  }
};

window.subjectService = subjectService;

