/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - STUDENT SERVICE
   Firestore-backed CRUD for Students (authorizedUsers + studentPrivateProfiles).
   - Roster-safe fields reside in authorizedUsers/{email}.
   - Restricted PII (Personal, Contact, Parent, Address, Admission, Additional)
     resides in studentPrivateProfiles/{email}, readable ONLY by Admin & owner.
   ========================================================================== */

const studentService = {
  _unsubscribe: null as (Unsubscribe) | null,

  generateOfficialEmail(firstName: string, enrollmentYear: string | number, department: string, registrationNumber: string) {
    if (!firstName || !enrollmentYear || !department || !registrationNumber) return "";

    const cleanFirstName = firstName.trim().split(' ')[0].toLowerCase().replace(/[^a-z]/g, '');

    const deptMap: Record<string,string> = {
      "computer science & engineering": "cs",
      "cs": "cs",
      "cse": "cs",
      "information technology": "it",
      "it": "it",
      "artificial intelligence": "ai",
      "artificial intelligence & data science": "ai",
      "ai": "ai",
      "electronics": "ec",
      "electronics & communication": "ec",
      "ec": "ec",
      "mechanical": "me",
      "mechanical engineering": "me",
      "me": "me",
      "civil": "ce",
      "civil engineering": "ce",
      "ce": "ce"
    };
    const cleanDept = deptMap[department.toLowerCase()] || department.toLowerCase().substring(0, 2).replace(/[^a-z]/g, '');

    const regNoMatch = String(registrationNumber).match(/\d+$/);
    const suffix = regNoMatch ? regNoMatch[0] : String(registrationNumber).toLowerCase().replace(/[^a-z0-9]/g, '').slice(-3);

    return `${enrollmentYear}piet${cleanDept}${cleanFirstName}${suffix}@poornima.org`.toLowerCase();
  },

  async _ensureDb() {
    if (!window.FirebaseService) throw new Error("Firebase Service is not loaded.");
    await window.FirebaseService.init();
    if (!window.FirebaseService.db) throw new Error("Firestore is not available. Please check your connection.");
    return window.FirebaseService.db;
  },

  _collection() {
    return 'authorizedUsers';
  },

  async _tryMergePrivateProfile(db: CompatDb, email: string, rosterProfile: DocumentFields) {
    if (!db || !email || !rosterProfile) return rosterProfile;
    const caller = (typeof authService !== 'undefined' && authService.getCurrentUser) ? authService.getCurrentUser() : null;
    const callerEmail = caller ? String(caller.email || '').toLowerCase().trim() : '';
    const targetEmail = String(email).toLowerCase().trim();
    const canReadPrivate = caller && (caller.role === 'ADMIN' || (caller.role === 'STUDENT' && callerEmail === targetEmail));
    if (!canReadPrivate) return rosterProfile;

    try {
      const privDoc = await db.collection('studentPrivateProfiles').doc(targetEmail).get();
      if (privDoc.exists) {
        return { ...privDoc.data(), ...rosterProfile, email: targetEmail };
      }
    } catch (_) {}
    return rosterProfile;
  },

  /**
   * Resolves the full student profile for an authenticated user (merging
   * studentPrivateProfiles/{email} strictly for Admin or the owning Student).
   */
  async resolveStudentProfile(authUser: Actor) {
    if (!authUser) return null;
    const db = await this._ensureDb();

    let studentId = null;
    const authUserEmail = (authUser.email || '').toLowerCase().trim();

    if (authUserEmail) {
      try {
        const authDoc = await db.collection(this._collection()).doc(authUserEmail).get();
        if (authDoc.exists) {
          const authData = authDoc.data();
          studentId = authData.studentId || authData.profileId;

          if (studentId) {
            try {
              const studentDoc = await db.collection('students').doc(studentId).get();
              if (studentDoc.exists) {
                const merged = { id: studentDoc.id, email: authUserEmail, ...authData, ...studentDoc.data() };
                return await this._tryMergePrivateProfile(db, authUserEmail, merged);
              }
            } catch (_) {}
          }

          const role = (authData.role || '').toUpperCase();
          if (role === 'STUDENT' || authUser.role === 'STUDENT') {
            const roster = { id: authDoc.id, email: authDoc.id, ...authData };
            return await this._tryMergePrivateProfile(db, authDoc.id, roster);
          }
        }
      } catch (e) {
        console.warn('[StudentResolver] authorizedUsers lookup failed:', e);
      }
    }

    try {
      if (authUserEmail) {
        const snap = await db.collection('students').where('email', '==', authUserEmail).limit(1).get();
        if (!snap.empty) {
          return { id: snap.docs[0].id, ...snap.docs[0].data() };
        }
      }
      if (authUser.uid) {
        let snap = await db.collection('students').where('userId', '==', authUser.uid).limit(1).get();
        if (!snap.empty) return { id: snap.docs[0].id, ...snap.docs[0].data() };
        snap = await db.collection('students').where('uid', '==', authUser.uid).limit(1).get();
        if (!snap.empty) return { id: snap.docs[0].id, ...snap.docs[0].data() };
      }
    } catch (_) {}

    return null;
  },

  async getStudentsFromFirestore() {
    const db = await this._ensureDb();
    try {
      const user = typeof authService !== 'undefined' ? authService.getCurrentUser() : null;
      let query: CompatQuery = db.collection(this._collection());

      if (user && user.role === 'STUDENT') {
        const studentEmail = String(user.email || user.uid || '').toLowerCase().trim();
        query = query.where(window.firebase.firestore.FieldPath.documentId(), '==', studentEmail);
      } else {
        query = query.limit(200);
      }

      const snapshot = await query.get();
      const students: DocumentFields[] = [];
      snapshot.forEach(doc => {
        students.push({ id: doc.id, email: doc.id, ...doc.data() });
      });
      return students;
    } catch (err) {
      console.error("Failed to fetch students from Firestore", err);
      throw new Error("Unable to load student records. Please try again.");
    }
  },

  async getStudentsByClassId(classId: string) {
    const db = await this._ensureDb();
    try {
      let classData = null;
      const classDoc = await db.collection('classes').doc(classId).get();

      if (classDoc.exists) {
        classData = classDoc.data();
      } else if (typeof window.classService !== 'undefined') {
        const classes = window.classService.getClasses();
        classData = classes.find(c => c.id === classId);
      }

      if (!classData) {
        throw new Error("Class not found.");
      }

      const query = db.collection(this._collection())
        .where('role', '==', 'STUDENT')
        .where('department', '==', classData.department)
        .where('semester', '==', classData.semester)
        .where('section', '==', classData.section);

      const snapshot = await query.get();
      const students: DocumentFields[] = [];
      snapshot.forEach(doc => {
        students.push({ id: doc.id, email: doc.id, ...doc.data() });
      });
      return students;
    } catch (err) {
      console.error("Failed to fetch students by class", err);
      throw new Error("Unable to load student records for this class.");
    }
  },

  async getStudentById(docId: string): Promise<DocumentFields | null> {
    const db = await this._ensureDb();
    try {
      const cleanId = String(docId || '').toLowerCase().trim();
      const doc = await db.collection(this._collection()).doc(cleanId).get();
      if (!doc.exists) return null;
      const roster = { id: doc.id, email: doc.id, ...doc.data() };
      return await this._tryMergePrivateProfile(db, doc.id, roster);
    } catch (err) {
      console.error("Failed to fetch student", err);
      throw new Error("Unable to load student information.");
    }
  },

  async loadStudents(lastDoc: QueryDocument | null = null, pageSize = 50) {
    const db = await this._ensureDb();
    try {
      let query: CompatQuery = db.collection(this._collection())
        .orderBy('name', 'asc')
        .limit(pageSize);

      if (lastDoc) {
        query = query.startAfter(lastDoc);
      }

      const snapshot = await query.get();
      const students: DocumentFields[] = [];
      snapshot.forEach(doc => {
        students.push({ id: doc.id, email: doc.id, ...doc.data() });
      });

      const newLastDoc = snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : null;

      return {
        students,
        lastDoc: newLastDoc,
        hasMore: snapshot.docs.length === pageSize
      };
    } catch (err) {
      console.error("Failed to load students", err);
      throw new Error("Unable to load student records. Please try again.");
    }
  },

  stopListening() {
    if (this._unsubscribe && typeof this._unsubscribe === 'function') {
      this._unsubscribe();
      this._unsubscribe = null;
    }
  },

  async addStudent(studentData: RosterInput) {
    const rules = {
      name: { required: true, label: "Student Name" },
      firstName: { required: true, label: "First Name" },
      rollNumber: { required: true, label: "Roll Number" },
      registrationNumber: { required: true, label: "Registration Number" },
      department: { required: true, label: "Department" },
      enrollmentYear: { required: true, label: "Enrollment Year" }
    };

    const valResult = Validation.validateForm(studentData, rules);
    if (!valResult.isValid) {
      throw new Error(Object.values(valResult.errors)[0]);
    }

    const officialEmail = studentData.email && String(studentData.email).toLowerCase().endsWith('@poornima.org')
      ? String(studentData.email).toLowerCase().trim()
      : this.generateOfficialEmail(
          studentData.firstName,
          studentData.enrollmentYear,
          studentData.department,
          studentData.registrationNumber
        );

    if (!officialEmail) {
      throw new Error("Could not generate an official email. Please verify inputs.");
    }

    const regNo = studentData.registrationNumber.trim();
    const semNum = Number(studentData.semester) || 1;
    const payload = {
      rollNumber: studentData.rollNumber.trim().toUpperCase(),
      rollNo: studentData.rollNumber.trim().toUpperCase(),
      registrationNumber: regNo,
      registrationNo: regNo,
      enrollmentNumber: studentData.enrollmentNumber ? studentData.enrollmentNumber.trim() : regNo,
      name: studentData.name.trim(),
      firstName: studentData.firstName.trim(),
      email: officialEmail,
      programme: studentData.programme || "B.Tech",
      department: studentData.department,
      branch: studentData.branch || (studentData.department === 'Computer Science & Engineering' ? 'CS' : 'IT'),
      enrollmentYear: studentData.enrollmentYear,
      semester: semNum,
      currentSemester: semNum,
      section: studentData.section || "A",
      batch: studentData.batch || `${studentData.enrollmentYear}-${Number(studentData.enrollmentYear) + 4}`,
      academicYear: studentData.academicYear || (window.PAMS_CONFIG && window.PAMS_CONFIG.ACADEMIC_YEAR) || "2025–26",
      academicHold: false,
      promotionHistory: [] as DocumentFields[],
      status: studentData.status || "ACTIVE"
    };

    const privateProfileData = {
      email: officialEmail,
      name: payload.name,
      phone: studentData.phone ? studentData.phone.trim() : ""
    };

    if (!window.CloudFunctionsService) {
      throw new Error("Client Provisioning Service is not loaded.");
    }

    const provisionResult = await window.CloudFunctionsService.provisionUser(payload, 'STUDENT', {
      privateProfileData,
      sendActivationEmail: true,
      returnTempPassword: false
    });
    return {
      ...payload,
      uid: provisionResult.uid,
      activationEmailSent: provisionResult.activationEmailSent
    };
  },

  /**
   * Provisions validated 7-category bulk student rows sequentially via CloudFunctionsService.
   * Never marks partial failures as successful; returns detailed per-row outcomes.
   */
  async bulkProvisionStudents(validRecords: DocumentFields[], onProgress: ((progress: DocumentFields) => void) | null = null) {
    if (!window.CloudFunctionsService) {
      throw new Error("Provisioning service is not loaded.");
    }
    const records = Array.isArray(validRecords) ? validRecords : [];
    const results = [];
    let succeeded = 0;
    let failed = 0;

    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      if (!rec || !rec.__rosterPayload) {
        failed++;
        rec.__importStatus = 'FAILED';
        rec.__importError = 'Missing mapped roster payload.';
        results.push(rec);
      } else {
        try {
          const res = await window.CloudFunctionsService.provisionUser(
            rec.__rosterPayload,
            'STUDENT',
            {
              privateProfileData: rec.__privatePayload || null,
              sendActivationEmail: true,
              returnTempPassword: false
            }
          );
          succeeded++;
          rec.__provisionedUid = res.uid;
          rec.__activationEmailSent = res.activationEmailSent;
          results.push(rec);
        } catch (err) {
          failed++;
          rec.__importStatus = (err as ServiceFailure).code === 'AUTH_ACCOUNT_EXISTS_RECONCILIATION_REQUIRED' ? 'RECONCILIATION_REQUIRED' : 'FAILED';
          rec.__importError = (err as ServiceFailure).message || 'Provisioning failed.';
          results.push(rec);
        }
      }

      if (typeof onProgress === 'function') {
        try {
          onProgress({
            completed: i + 1,
            total: records.length,
            succeeded,
            failed,
            currentEmail: rec && rec.__rosterPayload ? rec.__rosterPayload.email : ''
          });
        } catch (_) {}
      }

      // Gentle throttle between Firebase Auth calls
      if (i < records.length - 1) {
        await new Promise(r => setTimeout(r, 150));
      }
    }

    return {
      total: records.length,
      succeeded,
      failed,
      results
    };
  },

  async updateStudent(docId: string, updatedFields: DocumentFields) {
    const db = await this._ensureDb();

    const cleanId = String(docId || '').toLowerCase().trim();
    const rosterUpdates = { ...updatedFields };
    if (rosterUpdates.rollNumber) {
      rosterUpdates.rollNumber = rosterUpdates.rollNumber.trim().toUpperCase();
      rosterUpdates.rollNo = rosterUpdates.rollNumber;
    }
    if (rosterUpdates.registrationNumber) {
      rosterUpdates.registrationNo = rosterUpdates.registrationNumber.trim();
    }
    if (rosterUpdates.semester !== undefined) {
      rosterUpdates.semester = Number(rosterUpdates.semester);
      rosterUpdates.currentSemester = rosterUpdates.semester;
    }

    const serverTs = window.firebase.firestore.FieldValue && window.firebase.firestore.FieldValue.serverTimestamp
      ? window.firebase.firestore.FieldValue.serverTimestamp()
      : new Date().toISOString();
    rosterUpdates.updatedAt = serverTs;

    try {
      const studentDoc = await db.collection(this._collection()).doc(cleanId).get();
      await db.collection(this._collection()).doc(cleanId).update(rosterUpdates);

      if (studentDoc.exists && studentDoc.data().uid) {
        const centralUpdates: DocumentFields = {};
        if (rosterUpdates.name !== undefined) centralUpdates.name = rosterUpdates.name;
        if (rosterUpdates.status !== undefined) centralUpdates.status = rosterUpdates.status;
        if (rosterUpdates.updatedAt !== undefined) centralUpdates.updatedAt = rosterUpdates.updatedAt;

        if (Object.keys(centralUpdates).length > 0) {
          db.collection('users').doc(studentDoc.data().uid).update(centralUpdates).catch(() => {});
        }
      }
    } catch (err) {
      console.error("Failed to update student in Firestore", err);
      if ((err as ServiceFailure).code === 'not-found') throw new Error("Student record not found in the database.");
      if ((err as ServiceFailure).code === 'permission-denied') throw new Error("You do not have permission to update this record.");
      throw new Error("Unable to save student information. Please try again.");
    }
  },

  async deleteStudent(docId: string) {
    const db = await this._ensureDb();
    try {
      const cleanId = String(docId || '').toLowerCase().trim();
      const studentDoc = await db.collection(this._collection()).doc(cleanId).get();
      const uid = studentDoc.exists ? studentDoc.data().uid : null;

      await db.collection(this._collection()).doc(cleanId).delete();
      await db.collection('studentPrivateProfiles').doc(cleanId).delete().catch(() => {});
      if (uid) {
        await db.collection('users').doc(uid).delete().catch(() => {});
      }
    } catch (err) {
      console.error("Failed to delete student from Firestore", err);
      if ((err as ServiceFailure).code === 'permission-denied') throw new Error("You do not have permission to delete this record.");
      throw new Error("Unable to delete student record. Please try again.");
    }
  },

  searchStudentsInList(students: DocumentFields[], query: string) {
    if (!query || !query.trim()) return students;
    const q = query.trim().toLowerCase();
    return students.filter(s =>
      (s.name || '').toLowerCase().includes(q) ||
      (s.rollNumber || s.rollNo || '').toLowerCase().includes(q) ||
      (s.registrationNumber || s.registrationNo || '').toLowerCase().includes(q) ||
      (s.enrollmentNumber || '').toLowerCase().includes(q) ||
      (s.email || '').toLowerCase().includes(q)
    );
  },

  getStudents() {
    return window.MOCK_DATA ? [...MOCK_DATA.students] : [];
  }
};

window.studentService = studentService;

