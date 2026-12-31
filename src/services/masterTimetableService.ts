/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - MASTER TIMETABLE SERVICE
   Handles recurring weekly section-wise timetables and date-specific resolution.
   ========================================================================== */

const MasterTimetableService = {
  get db() {
    return window.FirebaseService ? window.FirebaseService.db : null;
  },

  // --------------------------------------------------------------------------
  // MASTER TIMETABLE CRUD
  // --------------------------------------------------------------------------

  async getMasterTimetable(sectionId: string, academicYear: string): Promise<DocumentFields | null> {
    if (!this.db) return null;
    try {
      const snapshot = await this.db.collection('masterTimetables')
        .where('sectionId', '==', sectionId)
        .where('academicYear', '==', academicYear)
        .limit(1)
        .get();

      if (snapshot.empty) return null;
      return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
    } catch (e) {
      console.error("Error fetching master timetable:", e);
      return null;
    }
  },

  async getAllMasterTimetables(academicYear: string) {
    if (!this.db) return [];
    try {
      let query: CompatQuery = this.db.collection('masterTimetables');
      if (academicYear) {
        query = query.where('academicYear', '==', academicYear);
      }
      const snapshot = await query.get();
      return snapshot.docs.map((doc): DocumentFields => ({ id: doc.id, ...doc.data() }));
    } catch (e) {
      console.error("Error fetching all master timetables:", e);
      return [];
    }
  },

  async saveMasterTimetable(data: DocumentFields) {
    if (!this.db) throw new Error("Database not available.");

    // Check if exists
    const existing = await this.getMasterTimetable(data.sectionId, data.academicYear);

    const payload: DocumentFields = {
      ...data,
      updatedAt: new Date().toISOString()
    };

    if (existing) {
      await this.db.collection('masterTimetables').doc(existing.id).update(payload);
      this._notifyTimetableChange(`master-${existing.id}`, `Class schedule updated for section ${data.sectionId || ''}.`).catch(() => {});
      return { id: existing.id, ...payload };
    } else {
      payload.createdAt = new Date().toISOString();
      const docRef = await this.db.collection('masterTimetables').add(payload);
      this._notifyTimetableChange(`master-${docRef.id}`, `New class timetable published for section ${data.sectionId || ''}.`).catch(() => {});
      return { id: docRef.id, ...payload };
    }
  },

  async deleteMasterTimetable(id: string) {
    if (!this.db) return;
    await this.db.collection('masterTimetables').doc(id).delete();
  },

  // --------------------------------------------------------------------------
  // EXCEPTIONS (One-Day Overrides)
  // --------------------------------------------------------------------------

  async getExceptionsForDate(dateStr: string) {
    if (!this.db) return [];
    try {
      const snapshot = await this.db.collection('timetableExceptions')
        .where('date', '==', dateStr)
        .get();
      return snapshot.docs.map((doc): DocumentFields => ({ id: doc.id, ...doc.data() }));
    } catch (e) {
      console.error("Error fetching exceptions:", e);
      return [];
    }
  },

  async saveException(data: DocumentFields) {
    if (!this.db) throw new Error("Database not available.");
    data.createdAt = new Date().toISOString();
    const docRef = await this.db.collection('timetableExceptions').add(data);
    this._notifyTimetableChange(`exc-${docRef.id}`, `Schedule update on ${data.date || 'upcoming date'} for section ${data.sectionId || ''}.`, data.subjectId || '').catch(() => {});
    return { id: docRef.id, ...data };
  },

  async _notifyTimetableChange(key: string, message: string, subjectId = '') {
    if (!window.notificationService || !window.notificationService.createDeterministicNotification) return;
    const istDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    await window.notificationService.createDeterministicNotification(`tt-change-${key}-${istDate}`, {
      title: 'Timetable Updated',
      message,
      recipientId: 'ALL',
      recipientRole: 'STUDENT',
      type: 'INFO',
      priority: 'MEDIUM',
      category: 'TIMETABLE_CHANGE',
      ...(subjectId ? { subjectId } : {}),
      relatedModule: 'timetable'
    });
  },

  async deleteException(id: string) {
    if (!this.db) return;
    await this.db.collection('timetableExceptions').doc(id).delete();
  },

  // --------------------------------------------------------------------------
  // RESOLVERS (Daily Schedule calculation)
  // --------------------------------------------------------------------------

  getDayOfWeekString(dateStr: string) {
    const d = new Date(dateStr);
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[d.getDay()]; // Note: getDay() uses local timezone
  },

  /**
   * Resolve today's classes for a specific section, including overrides.
   */
  async getScheduleForDate(sectionId: string, dateStr: string, academicYear = (window.AcademicYear ? window.AcademicYear.resolve(null, '2026-27') : '2026-27')) {
    const dayOfWeek = this.getDayOfWeekString(dateStr);

    // 1. Get Master Timetable for Section
    const master = await this.getMasterTimetable(sectionId, academicYear);
    if (!master || !master.slots) return [];

    // 2. Filter slots for this Day
    let daySlots = master.slots.filter((s: DocumentFields) => s.day === dayOfWeek && s.active !== false);

    // 3. Get Exceptions for this date
    const exceptions = await this.getExceptionsForDate(dateStr);
    const sectionExceptions = exceptions.filter(e => e.sectionId === sectionId);

    // 4. Apply Exceptions
    let finalSlots = [];

    // Add master slots, modifying or excluding based on exceptions
    for (const slot of daySlots) {
      const override = sectionExceptions.find(e => e.originalTimetableSlotId === slot.slotId);

      if (override) {
        if (override.type === 'CANCEL') {
          // Do not include
          continue;
        } else {
          // Modify slot based on override
          finalSlots.push({
            ...slot,
            subjectId: override.newSubjectId || slot.subjectId,
            facultyId: override.newFacultyId || slot.facultyId,
            room: override.newRoom || slot.room,
            startTime: override.newStartTime || slot.startTime,
            endTime: override.newEndTime || slot.endTime,
            isOverride: true
          });
        }
      } else {
        finalSlots.push(slot);
      }
    }

    // Sort by start time
    finalSlots.sort((a, b) => a.startTime.localeCompare(b.startTime));
    return finalSlots;
  },

  /**
   * Resolves the authenticated academic staff member's authoritative faculty identifiers:
   * canonical Firebase UID plus, strictly for historical email-doc-ID compatibility,
   * the actor's own active `faculties/{email}` doc ID when UID mapping is unambiguous.
   * Never accepts arbitrary client-supplied emails or display names.
   */
  async resolveAuthorizedFacultyIds(actorUser: Actor | null): Promise<string[]> {
    if (!actorUser) return [];
    const uid = String(actorUser.uid || actorUser.id || '').trim();
    if (!uid) return [];
    if (!this.db) return [uid];

    const email = String(actorUser.email || '').trim().toLowerCase();
    const ids = new Set<string>([uid]);
    try {
      // Fail closed if multiple faculty documents claim the same Firebase UID (ambiguous identity).
      const byUid = await this.db.collection('faculties').where('uid', '==', uid).limit(2).get();
      if (byUid.size > 1) return [];
      if (byUid.size === 1) {
        const d = byUid.docs[0];
        const data = d.data() || {};
        if (String(data.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') return [];
        ids.add(d.id);
      }

      if (email) {
        const ownDoc = await this.db.collection('faculties').doc(email).get();
        if (ownDoc.exists) {
          const data = ownDoc.data() || {};
          if (String(data.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') return [];
          if (data.uid && String(data.uid).trim() !== uid) return [];
          ids.add(ownDoc.id);
        }
      }
    } catch (err) {
      console.error('Error resolving authoritative faculty identifiers:', err);
      return [];
    }
    return [...ids];
  },

  /**
   * Resolve today's classes for a specific FACULTY across all master timetables.
   * Accepts a single canonical UID or an array returned by resolveAuthorizedFacultyIds().
   */
  async getFacultyScheduleForDate(facultyId: string | string[] | undefined, dateStr: string, academicYear = (window.AcademicYear ? window.AcademicYear.resolve(null, '2026-27') : '2026-27')) {
    const allowedIds = Array.isArray(facultyId)
      ? facultyId.map(x => String(x || '').trim()).filter(Boolean)
      : (facultyId ? [String(facultyId).trim()] : []);
    if (allowedIds.length === 0) return [];

    const dayOfWeek = this.getDayOfWeekString(dateStr);

    // 1. Get ALL Master Timetables (cached or fetched)
    const allMasters = await this.getAllMasterTimetables(academicYear);

    // 2. Get ALL Exceptions for this date
    const exceptions = await this.getExceptionsForDate(dateStr);

    let facultySlots = [];

    // 3. Iterate over all masters to find this faculty's slots
    for (const master of allMasters) {
      const daySlots = (master.slots || []).filter((s: DocumentFields) => s.day === dayOfWeek && s.active !== false);
      const sectionExceptions = exceptions.filter(e => e.sectionId === master.sectionId);

      for (const slot of daySlots) {
        const override = sectionExceptions.find(e => e.originalTimetableSlotId === slot.slotId);

        let activeFacultyId = slot.facultyId;
        let finalSlot = { ...slot, sectionId: master.sectionId, departmentId: master.departmentId, semesterId: master.semesterId, academicYear: master.academicYear, masterId: master.id };

        if (override) {
          if (override.type === 'CANCEL') continue;
          if (override.newFacultyId) activeFacultyId = override.newFacultyId;
          finalSlot.subjectId = override.newSubjectId || finalSlot.subjectId;
          finalSlot.room = override.newRoom || finalSlot.room;
          finalSlot.startTime = override.newStartTime || finalSlot.startTime;
          finalSlot.endTime = override.newEndTime || finalSlot.endTime;
          finalSlot.isOverride = true;
        }

        if (activeFacultyId && allowedIds.includes(String(activeFacultyId))) {
          facultySlots.push(finalSlot);
        }
      }
    }

    // Sort by start time
    facultySlots.sort((a, b) => a.startTime.localeCompare(b.startTime));
    return facultySlots;
  },

  /**
   * Conflict Detection
   */
  detectConflicts(slots: DocumentFields[]) {
    const conflicts = [];
    // Basic detection: same faculty at same time on same day
    const facultyMap: Record<string,DocumentFields[]> = {};
    const roomMap: Record<string,DocumentFields[]> = {};

    for (const s of slots) {
      if (!s.day || !s.startTime || !s.endTime) continue;

      // Faculty Conflict
      if (s.facultyId) {
        const key = `${s.day}_${s.facultyId}`;
        if (!facultyMap[key]) facultyMap[key] = [];
        for (const existing of facultyMap[key]) {
          if ((s.startTime >= existing.startTime && s.startTime < existing.endTime) ||
              (s.endTime > existing.startTime && s.endTime <= existing.endTime) ||
              (s.startTime <= existing.startTime && s.endTime >= existing.endTime)) {
            conflicts.push(`Faculty conflict: ${s.facultyId} on ${s.day} at ${s.startTime}`);
          }
        }
        facultyMap[key].push(s);
      }

      // Room Conflict
      if (s.room && s.room.trim() !== '' && s.room !== '-') {
        const key = `${s.day}_${s.room}`;
        if (!roomMap[key]) roomMap[key] = [];
        for (const existing of roomMap[key]) {
          if ((s.startTime >= existing.startTime && s.startTime < existing.endTime) ||
              (s.endTime > existing.startTime && s.endTime <= existing.endTime) ||
              (s.startTime <= existing.startTime && s.endTime >= existing.endTime)) {
            conflicts.push(`Room conflict: ${s.room} on ${s.day} at ${s.startTime}`);
          }
        }
        roomMap[key].push(s);
      }
    }
    return conflicts;
  }
};

window.MasterTimetableService = MasterTimetableService;

