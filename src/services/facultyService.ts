/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - FACULTY SERVICE
   Firestore-backed CRUD for Faculty (faculties collection).
   Firestore is the source of truth.
   ========================================================================== */

const facultyService = {
  _unsubscribe: null as (Unsubscribe) | null,

  generateOfficialEmail(firstName: string, lastName: string) {
    if (!firstName || !lastName) return "";
    const cleanFirst = firstName.trim().toLowerCase().replace(/[^a-z]/g, '');
    const cleanLast = lastName.trim().toLowerCase().replace(/[^a-z]/g, '');
    if (!cleanFirst || !cleanLast) return "";
    return `${cleanFirst}.${cleanLast}@poornima.org`;
  },

  // --------------------------------------------------------------------------
  // FIRESTORE HELPERS
  // --------------------------------------------------------------------------
  async _ensureDb() {
    if (!window.FirebaseService) throw new Error("Firebase Service is not loaded.");
    await window.FirebaseService.init();
    if (!window.FirebaseService.db) throw new Error("Firestore is not available. Please check your connection.");
    return window.FirebaseService.db;
  },

  _collection() {
    return 'faculties';
  },

  // --------------------------------------------------------------------------
  // READ — One-shot
  // --------------------------------------------------------------------------
  async getFacultyFromFirestore() {
    const db = await this._ensureDb();
    try {
      const snapshot = await db.collection(this._collection()).get();
      const facultyList: DocumentFields[] = [];
      snapshot.forEach(doc => {
        facultyList.push({ id: doc.id, email: doc.id, ...doc.data() });
      });
      return facultyList;
    } catch (err) {
      console.error("Failed to fetch faculty from Firestore", err);
      throw new Error("Unable to load faculty records. Please try again.");
    }
  },

  // --------------------------------------------------------------------------
  // READ — Single document
  // --------------------------------------------------------------------------
  async getFacultyById(docId: string): Promise<DocumentFields | null> {
    const db = await this._ensureDb();
    try {
      const doc = await db.collection(this._collection()).doc(docId).get();
      if (!doc.exists) return null;
      return { id: doc.id, email: doc.id, ...doc.data() };
    } catch (err) {
      console.error("Failed to fetch faculty member", err);
      throw new Error("Unable to load faculty information.");
    }
  },

  async loadFaculty(lastDoc: QueryDocument | null = null, pageSize = 50) {
    const db = await this._ensureDb();
    try {
      let query: CompatQuery = db.collection(this._collection())
        .orderBy('name', 'asc')
        .limit(pageSize);

      if (lastDoc) {
        query = query.startAfter(lastDoc);
      }

      const snapshot = await query.get();
      const facultyList: DocumentFields[] = [];
      snapshot.forEach(doc => {
        facultyList.push({ id: doc.id, email: doc.id, ...doc.data() });
      });

      const newLastDoc = snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : null;

      return {
        facultyList,
        lastDoc: newLastDoc,
        hasMore: snapshot.docs.length === pageSize
      };
    } catch (err) {
      console.error("Failed to load faculty", err);
      throw new Error("Unable to load faculty records. Please try again.");
    }
  },

  async listenToFaculty(callback: RowListener) {
    this.stopListening();
    try {
      const db = await this._ensureDb();
      const docIdField = (window.firebase && window.firebase.firestore && window.firebase.firestore.FieldPath && typeof window.firebase.firestore.FieldPath.documentId === 'function')
        ? window.firebase.firestore.FieldPath.documentId()
        : '__name__';
      const col = db.collection(this._collection());
      const listenerQuery = (typeof col.orderBy === 'function' && typeof col.limit === 'function')
        ? col.orderBy(docIdField).limit(300)
        : (typeof col.limit === 'function' ? col.limit(300) : col);
      this._unsubscribe = listenerQuery.onSnapshot(snapshot => {
        const facultyList = snapshot.docs.map((doc): DocumentFields => ({ id: doc.id, email: doc.id, ...doc.data() }));
        if (snapshot.docs.length >= 300) {
          console.warn('[facultyService] Realtime faculty listener hit bound of 300 records; use paginated fetch for full roster.');
        }
        callback(facultyList);
      }, err => console.error("Faculty snapshot listener error:", err));
      return this._unsubscribe;
    } catch (err) {
      console.error("Failed to start faculty snapshot listener:", err);
    }
  },

  stopListening() {
    if (this._unsubscribe) {
      if (typeof this._unsubscribe === 'function') {
        this._unsubscribe();
      }
      this._unsubscribe = null;
    }
  },

  // --------------------------------------------------------------------------
  // CREATE — Provisions Firebase Auth + Firestore doc
  // --------------------------------------------------------------------------
  async addFaculty(facultyData: StaffInput) {
    const rules = {
      name: { required: true, label: "Faculty Name" },
      employeeId: { required: true, label: "Employee ID" },
      email: { required: true, email: true, label: "Email Address" },
      department: { required: true, label: "Department" }
    };

    const valResult = Validation.validateForm(facultyData, rules);
    if (!valResult.isValid) {
      throw new Error(Object.values(valResult.errors)[0]);
    }

    const officialEmail = facultyData.email.trim().toLowerCase();

    // Determine the actual role (FACULTY, LAB_ASSISTANT, or LIBRARIAN)
    const provisionRole = facultyData.staffRole || 'FACULTY';
    void provisionRole;

    const payload: DocumentFields = {
      employeeId: facultyData.employeeId.trim().toUpperCase(),
      name: facultyData.name.trim(),
      email: officialEmail,
      phone: facultyData.phone ? facultyData.phone.trim() : "",
      department: facultyData.department,
      designation: facultyData.designation || "Assistant Professor",
      qualification: facultyData.qualification || "Ph.D.",
      specialization: facultyData.specialization || "General",
      status: facultyData.status || "ACTIVE",
      role: facultyData.staffRole || "FACULTY"
    };

    try {
      if (!window.CloudFunctionsService) {
        throw new Error("Client Provisioning Service is not loaded.");
      }
      const provisionResult = await window.CloudFunctionsService.provisionUser(payload, payload.role);
      payload.tempPassword = provisionResult.tempPassword;
      return payload;
    } catch (err) {
      console.error("[PAMS PROVISIONING ERROR]", err);
      let uiMessage = (err as ServiceFailure).message || "User provisioning could not be completed.";
      if ((err as ServiceFailure).message && (err as ServiceFailure).message!.includes('already exists')) {
        uiMessage = "Faculty account already exists.";
      }
      throw new Error(uiMessage);
    }
  },

  // --------------------------------------------------------------------------
  // UPDATE — Writes directly to Firestore
  // --------------------------------------------------------------------------
  async updateFaculty(docId: string, updatedFields: DocumentFields) {
    const db = await this._ensureDb();

    updatedFields.updatedAt = window.firebase.firestore.FieldValue.serverTimestamp();

    try {
      const facultyDoc = await db.collection(this._collection()).doc(docId).get();
      await db.collection(this._collection()).doc(docId).update(updatedFields);

      if (facultyDoc.exists && facultyDoc.data().uid) {
        const centralUpdates: DocumentFields = {};
        if (updatedFields.name !== undefined) centralUpdates.name = updatedFields.name;
        if (updatedFields.status !== undefined) centralUpdates.status = updatedFields.status;
        if (updatedFields.role !== undefined) centralUpdates.role = updatedFields.role.toLowerCase();
        if (updatedFields.updatedAt !== undefined) centralUpdates.updatedAt = updatedFields.updatedAt;

        if (Object.keys(centralUpdates).length > 0) {
          db.collection('users').doc(facultyDoc.data().uid).update(centralUpdates).catch(e => console.warn("User profile sync notice:", e));
        }
      }
    } catch (err) {
      console.error("Failed to update faculty in Firestore", err);
      if ((err as ServiceFailure).code === 'not-found') throw new Error("Faculty record not found in the database.");
      if ((err as ServiceFailure).code === 'permission-denied') throw new Error("You do not have permission to update this record.");
      throw new Error("Unable to save faculty information. Please try again.");
    }
  },

  // --------------------------------------------------------------------------
  // DELETE — Removes document from Firestore
  // --------------------------------------------------------------------------
  async deleteFaculty(docId: string) {
    const db = await this._ensureDb();
    try {
      const facultyDoc = await db.collection(this._collection()).doc(docId).get();
      const uid = facultyDoc.exists ? facultyDoc.data().uid : null;

      await db.collection(this._collection()).doc(docId).delete();

      if (uid) {
        await db.collection('users').doc(uid).delete().catch(e => console.warn("Central sync notice:", e));
      }
    } catch (err) {
      console.error("Failed to delete faculty from Firestore", err);
      if ((err as ServiceFailure).code === 'permission-denied') throw new Error("You do not have permission to delete this record.");
      throw new Error("Unable to delete faculty record. Please try again.");
    }
  },

  // --------------------------------------------------------------------------
  // Legacy stubs — kept for backward compatibility with bulk import
  // --------------------------------------------------------------------------
  getFaculty() {
    return window.MOCK_DATA ? [...MOCK_DATA.faculty] : [];
  },

  checkEmailCollision(email: string) {
    if (!window.MOCK_DATA) return false;
    return MOCK_DATA.faculty.some(f => f.email === email);
  },

  checkEmployeeIdCollision(employeeId: string) {
    if (!window.MOCK_DATA) return false;
    return MOCK_DATA.faculty.some(f => f.employeeId === employeeId);
  },

  bulkImportFaculty(validRecords: DocumentFields[]) {
    if (!validRecords || validRecords.length === 0) return 0;
    let importedCount = 0;
    for (const record of validRecords) {
      const newFaculty = {
        id: "FAC" + String(MOCK_DATA.faculty.length + 1).padStart(3, '0'),
        employeeId: String(record['Employee ID']).trim().toUpperCase(),
        name: String(record['Name']).trim(),
        email: record['Generated Email'] || String(record['Email']).trim(),
        phone: record['Phone'] ? String(record['Phone']).trim() : "",
        department: String(record['Department']).trim(),
        designation: record['Designation'] ? String(record['Designation']).trim() : "Assistant Professor",
        qualification: record['Qualification'] ? String(record['Qualification']).trim() : "Ph.D.",
        specialization: record['Specialization'] ? String(record['Specialization']).trim() : "General",
        status: record['Status'] ? String(record['Status']).trim().toUpperCase() : "ACTIVE"
      };
      MOCK_DATA.faculty.unshift(newFaculty);
      importedCount++;
    }
    return importedCount;
  },

  searchFaculty(query: string) {
    if (!query || !query.trim()) return this.getFaculty();
    const q = query.trim().toLowerCase();
    return MOCK_DATA.faculty.filter(f =>
      f.name.toLowerCase().includes(q) ||
      f.employeeId.toLowerCase().includes(q) ||
      f.email.toLowerCase().includes(q)
    );
  }
};

window.facultyService = facultyService;

