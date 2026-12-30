/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - CLASS SERVICE (FIRESTORE)
   ========================================================================== */

const classService = {
  _collection() {
    return 'classes';
  },

  async _ensureDb() {
    if (!window.FirebaseService) throw new Error("Firebase Service is not loaded.");
    await window.FirebaseService.init();
    if (!window.FirebaseService.db) throw new Error("Firestore is not available.");
    return window.FirebaseService.db;
  },

  async getClassesFromFirestore() {
    const db = await this._ensureDb();
    try {
      const snapshot = await db.collection(this._collection()).get();
      const list: DocumentFields[] = [];
      snapshot.forEach(doc => {
        list.push({ ...doc.data(), id: doc.id });
      });
      return list;
    } catch (err) {
      console.error("Failed to fetch classes from Firestore", err);
      throw new Error("Unable to load classes from database.");
    }
  },

  async getClassById(id: string): Promise<DocumentFields | null> {
    const db = await this._ensureDb();
    try {
      const doc = await db.collection(this._collection()).doc(id).get();
      if (!doc.exists) return null;
      return { ...doc.data(), id: doc.id };
    } catch (err) {
      console.error("Failed to fetch class", err);
      throw new Error("Unable to load class information.");
    }
  },

  getClasses() {
    return [...MOCK_DATA.classes];
  },

  async addClass(clsData: Partial<import("../types/academic").AcademicClass> & {name:string}) {
    if (!Validation.isRequired(clsData.name)) {
      throw new Error("Class Name is required.");
    }

    const db = await this._ensureDb();
    const data = {
      name: clsData.name.trim().toUpperCase(),
      department: clsData.department || "Computer Science & Engineering",
      semester: Number(clsData.semester) || 2,
      section: clsData.section || "A",
      academicYear: window.AcademicYear ? window.AcademicYear.resolve(clsData.academicYear, "2026-27") : (clsData.academicYear || "2026-27"),
      status: clsData.status || "ACTIVE"
    };
    const ref = await db.collection(this._collection()).add(data);
    return { ...data, id: ref.id };
  },

  async updateClass(id: string, updatedFields: DocumentFields) {
    const db = await this._ensureDb();
    const ref = db.collection(this._collection()).doc(id);
    const { id: ignored, ...changes } = updatedFields;
    return db.runTransaction(async transaction => {
      const doc = await transaction.get(ref);
      if (!doc.exists) throw new Error("Class not found.");
      transaction.update(ref, changes);
      return { ...doc.data(), ...changes, id };
    });
  },

  async deleteClass(id: string) {
    const db = await this._ensureDb();
    const record = await this.getClassById(id);
    if (!record) throw new Error("Class not found.");
    // Keep references intact. Assignments have their own removal and authorization workflow.
    const references = [['assignments', 'classId', id], ['authorizedUsers', 'classId', id], ['attendance', 'classId', id]];
    for (const [collection, field, value] of references) {
      if (!value) continue;
      const links = await db.collection(collection).where(field, '==', value).limit(1).get({ source: 'server' });
      if (!links.empty) throw new Error("This Class is still in use. Remove its links before deleting it.");
    }
    await db.collection(this._collection()).doc(id).delete();
    return record;
  }
};

window.classService = classService;

