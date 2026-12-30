/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - HOLIDAY CALENDAR SERVICE (FIRESTORE + SYNC)
   Requirement 12 (Google Calendar Integration) remains ON HOLD; existing
   GoogleCalendarService merge behavior is preserved without modification.
   ========================================================================== */

const HolidayService = {
  _holidaysCache: [] as DocumentFields[],
  _loadedFromFirestore: false,

  clearCache() {
    this._holidaysCache = [];
    this._loadedFromFirestore = false;
  },

  _getDb() {
    return (window.FirebaseService && window.FirebaseService.db) ? window.FirebaseService.db : null;
  },

  _mergeGoogleEvents(baseList: DocumentFields[]) {
    const merged = [...(baseList || [])];
    if (typeof GoogleCalendarService !== 'undefined' && GoogleCalendarService.getEvents) {
      const googleEvents = GoogleCalendarService.getEvents() || [];
      googleEvents.forEach(ge => {
        const isDuplicate = merged.some(lh =>
          (lh.externalEventId && lh.externalEventId === ge.externalEventId) ||
          (lh.date === ge.date && String(lh.name || '').toLowerCase() === String(ge.name || '').toLowerCase())
        );
        if (!isDuplicate) {
          merged.push(ge);
        }
      });
    }
    return merged;
  },

  async fetchHolidaysFromFirestore() {
    const db = this._getDb();
    if (!db) {
      return this.getAllHolidays();
    }
    try {
      const snap = await db.collection('holidays').limit(250).get();
      this._holidaysCache = snap.docs.map((doc): DocumentFields => ({ id: doc.id, ...doc.data() }));
      this._loadedFromFirestore = true;
      return this._mergeGoogleEvents(this._holidaysCache);
    } catch (err) {
      console.warn('[HolidayService] Firestore fetch failed:', (err as ServiceFailure).message || err);
      return this.getAllHolidays();
    }
  },

  subscribeHolidays(onChange: RowListener, viewId = 'holiday-calendar') {
    const db = this._getDb();
    if (!db || !window.RealtimeSyncService) return () => {};
    return window.RealtimeSyncService.registerListener(
      'holidays:active-view',
      ({ onNext, onError }) => db.collection('holidays').limit(250).onSnapshot(onNext, onError),
      {
        scope: 'VIEW',
        viewId,
        onData: (snap: DocumentFields) => {
          this._holidaysCache = snap.docs.map((doc: QueryDocument): DocumentFields => ({ id: doc.id, ...doc.data() }));
          this._loadedFromFirestore = true;
          if (typeof onChange === 'function') {
            onChange(this._mergeGoogleEvents(this._holidaysCache));
          }
        },
        onError: () => {}
      }
    );
  },

  getAllHolidays() {
    if (this._loadedFromFirestore) {
      return this._mergeGoogleEvents(this._holidaysCache);
    }
    const localHolidays = (typeof DataStore !== 'undefined' && DataStore.get)
      ? (DataStore.get('HOLIDAYS') || [])
      : [];
    return this._mergeGoogleEvents(localHolidays);
  },

  getHolidayById(id: string) {
    return this.getAllHolidays().find(h => h.id === id) || null;
  },

  getHolidays(year: number | string | null = null) {
    const list = this.getAllHolidays().filter(h => h.status === 'ACTIVE' || h.status === 'GOOGLE_EVENT');
    if (year && year !== 'ALL') {
      return list.filter(h => String(h.date || '').startsWith(String(year)));
    }
    return list;
  },

  getUpcomingHolidays(limit = 5) {
    const today = new Date().toISOString().split('T')[0];
    const active = this.getAllHolidays().filter(h => h.status === 'ACTIVE' && h.date >= today);
    active.sort((a, b) => a.date.localeCompare(b.date));
    return active.slice(0, limit);
  },

  async createHoliday(data: HolidayInput) {
    if (!Validation.isRequired(data.name)) throw new Error("Holiday Name is required.");
    if (!Validation.isRequired(data.date)) throw new Error("Holiday Date is required.");
    if (!Validation.isRequired(data.type)) throw new Error("Holiday Type is required.");

    const validTypes = ['NATIONAL', 'COLLEGE', 'FESTIVAL', 'ACADEMIC', 'OTHER'];
    if (!validTypes.includes(data.type)) {
      throw new Error(`Invalid type. Allowed types: ${validTypes.join(', ')}`);
    }

    const slug = String(data.name).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 32) || 'holiday';
    const docId = `hol_${data.date}_${slug}`;
    const nowDate = new Date().toISOString().split('T')[0];

    const newHoliday = {
      id: docId,
      name: data.name.trim(),
      date: data.date,
      type: data.type,
      description: data.description ? data.description.trim() : "",
      academicYear: data.academicYear || (window.PAMS_CONFIG && window.PAMS_CONFIG.ACADEMIC_YEAR) || "2025–26",
      status: data.status || "ACTIVE",
      createdAt: nowDate,
      updatedAt: nowDate
    };

    const db = this._getDb();
    if (db) {
      await db.collection('holidays').doc(docId).set(newHoliday);
      if (!this._loadedFromFirestore) this._holidaysCache = [];
      const idx = this._holidaysCache.findIndex(h => h.id === docId);
      if (idx >= 0) this._holidaysCache[idx] = newHoliday;
      else this._holidaysCache.push(newHoliday);
      this._loadedFromFirestore = true;
    }

    if (typeof DataStore !== 'undefined' && DataStore.addItem) {
      try { DataStore.addItem('HOLIDAYS', newHoliday); } catch (_) {}
    }
    return newHoliday;
  },

  async updateHoliday(id: string, data: DocumentFields) {
    const updated = {
      ...data,
      updatedAt: new Date().toISOString().split('T')[0]
    };
    const db = this._getDb();
    if (db) {
      await db.collection('holidays').doc(id).set(updated, { merge: true });
      const idx = this._holidaysCache.findIndex(h => h.id === id);
      if (idx >= 0) this._holidaysCache[idx] = { ...this._holidaysCache[idx], ...updated };
    }
    if (typeof DataStore !== 'undefined' && DataStore.updateItem) {
      try { DataStore.updateItem('HOLIDAYS', id, updated); } catch (_) {}
    }
    return { id, ...updated };
  },

  async deleteHoliday(id: string) {
    const db = this._getDb();
    if (db) {
      await db.collection('holidays').doc(id).delete();
      this._holidaysCache = this._holidaysCache.filter(h => h.id !== id);
    }
    if (typeof DataStore !== 'undefined' && DataStore.deleteItem) {
      try { DataStore.deleteItem('HOLIDAYS', id); } catch (_) {}
    }
  },

  searchHolidays({ month, year, type, query }: DocumentFields) {
    let list = this.getAllHolidays();

    if (year && year !== 'ALL') {
      list = list.filter(h => String(h.date || '').startsWith(String(year)));
    }

    if (month && month !== 'ALL') {
      const monthStr = String(month).padStart(2, '0');
      list = list.filter(h => String(h.date || '').split('-')[1] === monthStr);
    }

    if (type && type !== 'ALL') {
      list = list.filter(h => h.type === type);
    }

    if (query && query.trim() !== '') {
      const q = query.toLowerCase().trim();
      list = list.filter(h =>
        String(h.name || '').toLowerCase().includes(q) ||
        String(h.description || '').toLowerCase().includes(q)
      );
    }

    return list;
  }
};

window.HolidayService = HolidayService;

