/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - DEPARTMENT SERVICE (FIRESTORE)
   ========================================================================== */

const departmentService = {
  _collection() {
    return 'departments';
  },

  async _ensureDb() {
    if (!window.FirebaseService) throw new Error("Firebase Service is not loaded.");
    await window.FirebaseService.init();
    if (!window.FirebaseService.db) throw new Error("Firestore is not available.");
    return window.FirebaseService.db;
  },

  async getDepartmentsFromFirestore() {
    const db = await this._ensureDb();
    try {
      const snapshot = await db.collection(this._collection()).get();
      const list: DocumentFields[] = [];
      snapshot.forEach(doc => {
        list.push({ ...doc.data(), id: doc.id });
      });
      return list;
    } catch (err) {
      console.error("Failed to fetch departments from Firestore", err);
      throw new Error("Unable to load departments from database.");
    }
  },

  async getDepartmentById(id: string): Promise<DocumentFields | null> {
    const db = await this._ensureDb();
    try {
      const doc = await db.collection(this._collection()).doc(id).get();
      if (!doc.exists) return null;
      return { ...doc.data(), id: doc.id };
    } catch (err) {
      console.error("Failed to fetch department", err);
      throw new Error("Unable to load department information.");
    }
  },

  getDepartments() {
    return [...MOCK_DATA.departments];
  },

  async addDepartment(deptData: Partial<import("../types/academic").Department> & {name:string;code:string}) {
    if (!Validation.isRequired(deptData.name) || !Validation.isRequired(deptData.code)) {
      throw new Error("Department Name and Code are required.");
    }

    const db = await this._ensureDb();
    const data = {
      code: deptData.code.trim().toUpperCase(),
      name: deptData.name.trim(),
      hod: deptData.hod ? deptData.hod.trim() : "TBD",
      status: deptData.status || "ACTIVE"
    };
    const ref = await db.collection(this._collection()).add(data);
    return { ...data, id: ref.id };
  },

  async updateDepartment(id: string, updatedFields: DocumentFields) {
    const db = await this._ensureDb();
    const ref = db.collection(this._collection()).doc(id);
    const { id: ignored, ...changes } = updatedFields;
    return db.runTransaction(async transaction => {
      const doc = await transaction.get(ref);
      if (!doc.exists) throw new Error("Department not found.");
      transaction.update(ref, changes);
      return { ...doc.data(), ...changes, id };
    });
  },

  async deleteDepartment(id: string) {
    const db = await this._ensureDb();
    const record = await this.getDepartmentById(id);
    if (!record) throw new Error("Department not found.");
    // Keep references intact. Assignments have their own removal and authorization workflow.
    const identifiers = [...new Set([record.name, record.code, id].filter(Boolean))];
    for (const collection of ['classes', 'subjects', 'authorizedUsers', 'faculties']) {
      const links = await db.collection(collection).where('department', 'in', identifiers).limit(1).get({ source: 'server' });
      if (!links.empty) throw new Error("This Department is still in use. Remove its links before deleting it.");
    }
    await db.collection(this._collection()).doc(id).delete();
    return record;
  }
};

window.departmentService = departmentService;

