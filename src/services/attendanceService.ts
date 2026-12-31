/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - ATTENDANCE SERVICE
   With Global Role-Based Privacy Controls & Authorization Guards
   ========================================================================== */

const attendanceService = {
  _getDb() {
    if (window.FirebaseService && window.FirebaseService.db) {
      return window.FirebaseService.db;
    }
    throw new Error("Firestore database is not initialized.");
  },

  async getAttendance(actorUser: Actor | null = null) {
    try {
      const db = this._getDb();
      const user = actorUser || (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);
      if (!user) return [];

      let query: CompatQuery = db.collection('attendance');

      if (user.role === 'STUDENT') {
        let studentId = user.uid;
        if (typeof studentService !== 'undefined' && studentService.resolveStudentProfile) {
          const profile = await studentService.resolveStudentProfile(user);
          if (profile && profile.id) {
            studentId = profile.id;
          }
        }
        query = query.where('studentId', '==', studentId);
      } else if (typeof AuthorizationService !== 'undefined' && AuthorizationService.isAcademicStaff(user)) {
        const authorizedSubjectIds = await AuthorizationService.getAuthorizedSubjectIds(user);
        if (authorizedSubjectIds.length > 0 && authorizedSubjectIds.length <= 10) {
          query = query.where('subjectId', 'in', authorizedSubjectIds);
        } else if (authorizedSubjectIds.length === 0) {
          return [];
        } else {
          query = query.orderBy('createdAt', 'desc').limit(300);
        }
      } else {
        // Admin fallback
        query = query.orderBy('createdAt', 'desc').limit(300);
      }

      const snapshot = await query.get();
      return snapshot.docs.map((doc): DocumentFields => ({ id: doc.id, ...doc.data() }));
    } catch (err) {
      console.error("Failed to fetch attendance:", err);
      return [];
    }
  },

  async getStudentAttendance(studentId: string) {
    try {
      const db = this._getDb();
      const snapshot = await db.collection('attendance')
        .where('studentId', '==', studentId)
        .orderBy('date', 'desc')
        .limit(500)
        .get();
      const records = snapshot.docs.map(doc => doc.data());

      const total = records.length;
      const present = records.filter(a => a.status === 'PRESENT').length;
      return typeof AttendanceCalculator !== 'undefined' ? AttendanceCalculator.calculateAttendance(present, total) : { total, present, percentage: total ? Math.round((present / total) * 100) : 0 };
    } catch (err) {
      console.error("Failed to fetch student attendance:", err);
      return { total: 0, present: 0, percentage: 0 };
    }
  },

  async getStudentSubjectAttendance(studentId: string, subjectId: string) {
    try {
      const db = this._getDb();
      const snapshot = await db.collection('attendance')
        .where('studentId', '==', studentId)
        .where('subjectId', '==', subjectId)
        .orderBy('date', 'desc')
        .limit(200)
        .get();
      const records = snapshot.docs.map(doc => doc.data());

      const total = records.length;
      const present = records.filter(a => a.status === 'PRESENT').length;
      return typeof AttendanceCalculator !== 'undefined' ? AttendanceCalculator.calculateAttendance(present, total) : { total, present, percentage: total ? Math.round((present / total) * 100) : 0 };
    } catch (err) {
      console.error("Failed to fetch student subject attendance:", err);
      return { total: 0, present: 0, percentage: 0 };
    }
  },

  async checkDuplicateAttendance(classId: string, subjectId: string, date: string) {
    try {
      const db = this._getDb();
      const snapshot = await db.collection('attendance')
        .where('classId', '==', classId)
        .where('subjectId', '==', subjectId)
        .where('date', '==', date)
        .limit(1)
        .get();
      return !snapshot.empty;
    } catch (err) {
      console.error("Failed to check duplicate attendance:", err);
      return false;
    }
  },

  async getSessionAttendance(classId: string, subjectId: string, date: string) {
    try {
      const db = this._getDb();
      const user = authService.getCurrentUser();
      if (!user) throw new Error('Authentication required.');
      const session = db.collection('attendance')
        .where('classId', '==', classId)
        .where('subjectId', '==', subjectId)
        .where('date', '==', date);
      if (user.role === 'STUDENT') {
        // Each query must prove ownership. Older records use different identifiers.
        const email = user.email!.trim().toLowerCase();
        const owners = [['studentId', email], ['studentEmail', email]];
        if (user.uid && user.uid !== email) owners.push(['studentId', user.uid]);
        const snapshots = await Promise.all(owners.map(([field, value]) =>
          session.where(field, '==', value).limit(200).get()
        ));
        const records = new Map<string, DocumentFields & { id: string }>();
        snapshots.forEach(snapshot => snapshot.forEach(doc => records.set(doc.id, { id: doc.id, ...doc.data() })));
        return [...records.values()];
      }
      const snapshot = await session.limit(200).get();
      return snapshot.docs.map((doc): DocumentFields => ({ id: doc.id, ...doc.data() }));
    } catch (err) {
      console.error("Failed to fetch session attendance:", err);
      return [];
    }
  },

  async saveAttendance(classId: string, subjectId: string, date: string, facultyId: string, records: AttendanceInput[], actorUser: Actor | null = null) {
    const user = actorUser || (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);

    let authorizedFacultyIds: string[] = user ? [String(user.uid || user.id || '')].filter(Boolean) : [];
    if (user && typeof AuthorizationService !== 'undefined') {
      if (!(await AuthorizationService.canEditAttendance(user, subjectId, classId))) {
        throw new Error("Access Denied: You are not authorized to mark or update attendance for this subject/class.");
      }
      if (AuthorizationService.isAcademicStaff(user) && window.MasterTimetableService) {
        authorizedFacultyIds = window.MasterTimetableService.resolveAuthorizedFacultyIds
          ? await window.MasterTimetableService.resolveAuthorizedFacultyIds(user)
          : authorizedFacultyIds;
        if (authorizedFacultyIds.length === 0) {
          throw new Error("Access Denied: Faculty identity mapping is inactive, missing, or ambiguous.");
        }
        const schedule = await window.MasterTimetableService.getFacultyScheduleForDate(authorizedFacultyIds, date);
        const canMark = schedule.some(s => (s.sectionId === classId || s.classId === classId) && s.subjectId === subjectId);
        if (!canMark) {
          throw new Error("Access Denied: You do not have an active timetable slot for this class, subject, and date.");
        }
      }
    }

    if (!classId || !subjectId || !date) {
      throw new Error("Class, Subject, and Date are required.");
    }
    if (!records || records.length === 0) {
      throw new Error("No student attendance records to save.");
    }

    for (let r of records) {
      if (r.status !== 'PRESENT' && r.status !== 'ABSENT') {
        throw new Error(`Invalid status '${r.status}' provided for student. Only PRESENT or ABSENT allowed.`);
      }
      if (!r.studentId) {
        throw new Error(`Missing student ID in attendance payload.`);
      }
    }

    const db = this._getDb();
    const batch = db.batch();
    const savedRecords = [];

    // Resolve authoritative semester & academicYear without overwriting historical records
    let sessionSemester = null;
    let sessionAcademicYear = (window.PAMS_CONFIG && window.PAMS_CONFIG.ACADEMIC_YEAR) || '2025–26';
    try {
      const [clsDoc, subDoc] = await Promise.all([
        db.collection('classes').doc(classId).get().catch(() => null),
        db.collection('subjects').doc(subjectId).get().catch(() => null)
      ]);
      if (clsDoc && clsDoc.exists) {
        const cd = clsDoc.data();
        if (cd.semester !== undefined && cd.semester !== null) sessionSemester = Number(cd.semester);
        if (cd.academicYear) sessionAcademicYear = cd.academicYear;
      }
      if (sessionSemester === null && subDoc && subDoc.exists) {
        const sd = subDoc.data();
        if (sd.semester !== undefined && sd.semester !== null) sessionSemester = Number(sd.semester);
      }
    } catch (_) {}

    // Check existing records for updates
    const existingSnapshot = await db.collection('attendance')
      .where('classId', '==', classId)
      .where('subjectId', '==', subjectId)
      .where('date', '==', date)
      .limit(300) // Bound by max theoretical class size
      .get();

    const existingRecords = new Map<string, DocumentFields & { id: string }>();
    existingSnapshot.docs.forEach(doc => {
      existingRecords.set(doc.data().studentId, { id: doc.id, ...doc.data() });
    });

    for (const r of records) {
      const existing = existingRecords.get(r.studentId);
      let docRef;

      if (existing) {
        if (user && AuthorizationService.isAcademicStaff(user) && existing.facultyId && !authorizedFacultyIds.includes(String(existing.facultyId))) {
          throw new Error("Access Denied: You cannot modify attendance records submitted by another faculty member.");
        }
        docRef = db.collection('attendance').doc(existing.id);
      } else {
        docRef = db.collection('attendance').doc();
      }

      const recSemester = existing && existing.semester !== undefined
        ? existing.semester
        : (r.semester !== undefined ? Number(r.semester) : sessionSemester);

      const rec = {
        studentId: r.studentId,
        studentEmail: r.studentEmail || (String(r.studentId).includes('@') ? String(r.studentId).toLowerCase().trim() : ''),
        facultyId: facultyId || (user ? user.uid : null),
        subjectId: subjectId,
        classId: classId,
        semester: recSemester,
        academicYear: (existing && existing.academicYear) || r.academicYear || sessionAcademicYear,
        date: date,
        status: r.status,
        createdAt: existing ? existing.createdAt : new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      batch.set(docRef, rec);
      savedRecords.push({ id: docRef.id, ...rec });
    }

    await batch.commit();

    // Event #1: Attendance Shortage Notification (strictly < 75%; 75% exact does NOT trigger)
    if (window.notificationService && (window.notificationService as Partial<typeof notificationService>).createDeterministicNotification) {
      this._evaluateAndNotifyShortage(savedRecords, subjectId, sessionSemester).catch(err =>
        console.warn('[AttendanceService] Shortage check notice:', err.message || err)
      );
    }

    return savedRecords;
  },

  /**
   * Evaluates authoritative subject attendance for affected students after save.
   * Threshold policy: percentage < 75 triggers ONCE; percentage === 75 does NOT trigger.
   * Resets conditionActive to false when attendance rises back >= 75%.
   */
  async _evaluateAndNotifyShortage(savedRecords: AttendanceInput[], subjectId: string, semester: number | null = null) {
    const db = this._getDb();
    if (!db || !window.notificationService) return;

    let subjectName = subjectId;
    try {
      const subDoc = await db.collection('subjects').doc(subjectId).get();
      if (subDoc.exists && subDoc.data().name) subjectName = subDoc.data().name;
    } catch (_) {}

    const semTag = (semester !== null && semester !== undefined) ? `sem${semester}` : 'cur';

    for (const r of savedRecords) {
      const sid = r.studentId;
      if (!sid) continue;

      const stats = await this.getStudentSubjectAttendance(sid, subjectId);
      if (!stats || !stats.total || stats.total <= 0) continue;

      const safeStudentSlug = String(sid).toLowerCase().replace(/[^a-z0-9_-]/g, '_');
      const docId = `att-shortage-${safeStudentSlug}-${String(subjectId).replace(/[^a-zA-Z0-9_-]/g, '_')}-${semTag}`;
      const notifRef = db.collection('notifications').doc(docId);

      // Strictly below 75% (< 75); exactly 75% must NOT trigger!
      if (stats.percentage < 75) {
        await window.notificationService.createDeterministicNotification(docId, {
          title: 'Low Attendance Warning (< 75%)',
          message: `Your attendance in ${subjectName} has dropped to ${stats.percentage}% (${stats.present}/${stats.total} classes), which is below the 75% requirement.`,
          recipientId: sid,
          recipientEmail: r.studentEmail || (String(sid).includes('@') ? String(sid).toLowerCase() : ''),
          recipientRole: 'STUDENT',
          type: 'WARNING',
          priority: 'HIGH',
          category: 'ATTENDANCE_SHORTAGE',
          subjectId,
          relatedModule: 'attendance-history',
          conditionActive: true
        });
      } else {
        // Re-arm deduplication only if student previously had an active shortage notification
        try {
          const existing = await notifRef.get();
          if (existing.exists && existing.data().conditionActive === true) {
            await notifRef.update({ conditionActive: false, resolvedAt: new Date().toISOString() });
          }
        } catch (_) {}
      }
    }
  }
};

window.attendanceService = attendanceService;

