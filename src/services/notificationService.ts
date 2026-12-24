/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - NOTIFICATION SERVICE (FIRESTORE)
   - Fixed markAllAsRead ordering bug (computes unread BEFORE local mutation).
   - Independent per-user read receipts in notificationReads/{uid}_{notifId}
     so marking a broadcast notification read never affects other users.
   - Scoped real-time listener integration via RealtimeSyncService.
   - Zero MOCK_DATA fallback when Firestore is connected.
   ========================================================================== */

const notificationService = {
  localCache: [] as DocumentFields[],
  _readIds: new Set<string>(),

  get db() {
    return window.FirebaseService ? window.FirebaseService.db : null;
  },

  _getCurrentUid(user: Actor | null) {
    return user ? String(user.uid || user.id || '').trim() : '';
  },

  _getCurrentEmail(user: Actor | null) {
    return user && user.email ? String(user.email).toLowerCase().trim() : '';
  },

  async fetchNotificationsFromFirestore(user: Actor) {
    if (!this.db || !user) return [];
    const uid = this._getCurrentUid(user);
    const email = this._getCurrentEmail(user);
    const role = String(user.role || '').toUpperCase();

    try {
      const queries = [];
      if (email) {
        queries.push(this.db.collection('notifications').where('recipientEmail', '==', email).limit(50).get().catch(() => ({ docs: [] })));
        queries.push(this.db.collection('notifications').where('recipientId', '==', email).limit(50).get().catch(() => ({ docs: [] })));
      }
      if (uid && uid !== email) {
        queries.push(this.db.collection('notifications').where('recipientId', '==', uid).limit(50).get().catch(() => ({ docs: [] })));
      }
      queries.push(
        this.db.collection('notifications')
          .where('recipientId', '==', 'ALL')
          .where('recipientRole', '==', 'ALL')
          .limit(50).get().catch(() => ({ docs: [] }))
      );
      if (role) {
        queries.push(
          this.db.collection('notifications')
            .where('recipientId', '==', 'ALL')
            .where('recipientRole', '==', role)
            .limit(50).get().catch(() => ({ docs: [] }))
        );
      }

      const readPromise = uid
        ? this.db.collection('notificationReads').where('uid', '==', uid).limit(200).get().catch(() => ({ docs: [] }))
        : Promise.resolve({ docs: [] });

      const [notifSnaps, readSnap] = await Promise.all([Promise.all(queries), readPromise]);

      const readIds = new Set<string>();
      readSnap.docs.forEach(doc => {
        const d = doc.data();
        if (d && d.notificationId) readIds.add(d.notificationId);
      });
      this._readIds = readIds;

      const merged = new Map<string, DocumentFields & { id: string }>();
      notifSnaps.forEach(snap => {
        (snap.docs || []).forEach(doc => {
          merged.set(doc.id, { id: doc.id, ...doc.data() });
        });
      });

      this.localCache = Array.from(merged.values()).toSorted((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      );

      return this.filterForUser(this.localCache, user);
    } catch (e) {
      console.error('[notificationService] Firestore fetch failed:', e);
      throw e;
    }
  },

  /**
   * Attaches scoped session-level notification listeners for real-time bell updates.
   * Detached automatically on logout by RealtimeSyncService.unsubscribeAll().
   */
  subscribeNotifications(user: Actor, onChange: (RowListener) | null = null) {
    if (!this.db || !user || !window.RealtimeSyncService) return () => {};
    const uid = this._getCurrentUid(user);
    const email = this._getCurrentEmail(user);
    const role = String(user.role || '').toUpperCase();
    const unsubs: Unsubscribe[] = [];

    const refresh = async () => {
      try {
        const list = await this.fetchNotificationsFromFirestore(user);
        if (typeof onChange === 'function') onChange(list);
      } catch (_) {}
    };

    if (email) {
      unsubs.push(window.RealtimeSyncService.registerListener(
        `notifications:direct:${email}`,
        ({ onNext, onError }) => this.db!.collection('notifications').where('recipientEmail', '==', email).limit(50).onSnapshot(onNext, onError),
        { scope: 'SESSION', uid, onData: refresh, onError: () => {} }
      ));
    }
    if (role) {
      unsubs.push(window.RealtimeSyncService.registerListener(
        `notifications:role:${role}`,
        ({ onNext, onError }) => this.db!.collection('notifications').where('recipientId', '==', 'ALL').where('recipientRole', '==', role).limit(50).onSnapshot(onNext, onError),
        { scope: 'SESSION', uid, onData: refresh, onError: () => {} }
      ));
    }
    unsubs.push(window.RealtimeSyncService.registerListener(
      `notifications:role:ALL`,
      ({ onNext, onError }) => this.db!.collection('notifications').where('recipientId', '==', 'ALL').where('recipientRole', '==', 'ALL').limit(50).onSnapshot(onNext, onError),
      { scope: 'SESSION', uid, onData: refresh, onError: () => {} }
    ));

    if (uid) {
      unsubs.push(window.RealtimeSyncService.registerListener(
        `notificationReads:${uid}`,
        ({ onNext, onError }) => this.db!.collection('notificationReads').where('uid', '==', uid).limit(200).onSnapshot(onNext, onError),
        {
          scope: 'SESSION',
          uid,
          onData: (snap: DocumentFields) => {
            const nextReads = new Set<string>();
            snap.docs.forEach((d: QueryDocument) => {
              const data = d.data();
              if (data && data.notificationId) nextReads.add(data.notificationId);
            });
            this._readIds = nextReads;
            if (typeof onChange === 'function') onChange(this.getNotifications(user));
          },
          onError: () => {}
        }
      ));
    }

    return () => unsubs.forEach(u => typeof u === 'function' && u());
  },

  clearCache() {
    this.localCache = [];
    this._readIds = new Set<string>();
  },

  filterForUser(all: DocumentFields[], user: Actor) {
    if (!user || !Array.isArray(all)) return [];
    const userId = this._getCurrentUid(user);
    const userEmail = this._getCurrentEmail(user);
    const userRole = String(user.role || '').toUpperCase();

    return all.filter(n => {
      const roleMatches = n.recipientRole === userRole || n.recipientRole === 'ALL';
      if (!roleMatches) return false;

      if (n.recipientId && n.recipientId !== 'ALL') {
        const recIdLower = String(n.recipientId).toLowerCase().trim();
        const recEmailLower = String(n.recipientEmail || '').toLowerCase().trim();
        return n.recipientId === userId ||
          n.recipientUid === userId ||
          recIdLower === userEmail ||
          (recEmailLower && recEmailLower === userEmail) ||
          (user.studentId && n.recipientId === user.studentId) ||
          (user.employeeId && n.recipientId === user.employeeId);
      }
      return true;
    }).map((n): DocumentFields => {
      const isBroadcast = n.recipientId === 'ALL';
      const isRead = this._readIds.has(n.id) || (!isBroadcast && Boolean(n.isRead || n.read));
      return {
        ...n,
        isRead,
        read: isRead,
        priority: n.priority || (n.type === 'WARNING' ? 'HIGH' : n.type === 'SUCCESS' ? 'MEDIUM' : 'LOW')
      };
    }).toSorted((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  },

  getNotifications(user: Actor) {
    if (!user) return [];
    return this.filterForUser(this.localCache || [], user);
  },

  getUnreadNotifications(user: Actor) {
    return this.getNotifications(user).filter(n => !n.isRead);
  },

  getUnreadCount(user: Actor) {
    return this.getUnreadNotifications(user).length;
  },

  getBadgeText(user: Actor) {
    const count = this.getUnreadCount(user);
    if (count <= 0) return '';
    if (count > 99) return '99+';
    return String(count);
  },

  /**
   * Marks a single notification read for the current user ONLY using notificationReads/{uid}_{id}.
   * Broadcast documents in notifications/ are NEVER mutated globally.
   */
  async markAsRead(notificationId: string, actorUser: Actor | null = null) {
    const user = actorUser || (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);
    const uid = this._getCurrentUid(user);
    const userEmail = this._getCurrentEmail(user);

    const item = this.localCache.find(n => n.id === notificationId);
    this._readIds.add(notificationId);
    if (item && item.recipientId !== 'ALL') {
      item.isRead = true;
      item.read = true;
    }

    if (this.db && uid) {
      const receiptId = `${uid}_${notificationId}`;
      const nowIso = new Date().toISOString();
      const ops = [
        this.db.collection('notificationReads').doc(receiptId).set({
          notificationId,
          uid,
          userEmail,
          readAt: nowIso
        }, { merge: true })
      ];
      if (item && item.recipientId !== 'ALL') {
        ops.push(
          this.db.collection('notifications').doc(notificationId).update({
            isRead: true,
            read: true,
            readAt: nowIso
          }).catch(() => {})
        );
      }
      await Promise.all(ops);
    }

    if (typeof App !== 'undefined' && App.renderMainLayout) {
      setTimeout(() => App.renderMainLayout(), 0);
    }
    return item;
  },

  /**
   * Fixes legacy markAllAsRead bug: computes unread items BEFORE mutating local cache,
   * then persists independent per-user read receipts in notificationReads/{uid}_{id}.
   */
  async markAllAsRead(user: Actor) {
    if (!user) return false;
    const uid = this._getCurrentUid(user);
    const userEmail = this._getCurrentEmail(user);

    // CRITICAL FIX: Identify unread notifications BEFORE setting local read flags
    const unreadNotifs = this.filterForUser(this.localCache, user).filter(n => !n.isRead);
    if (unreadNotifs.length === 0) return true;

    unreadNotifs.forEach(n => {
      this._readIds.add(n.id);
      const cached = this.localCache.find(c => c.id === n.id);
      if (cached && cached.recipientId !== 'ALL') {
        cached.isRead = true;
        cached.read = true;
      }
    });

    if (this.db && uid) {
      const nowIso = new Date().toISOString();
      const batch = this.db.batch();
      unreadNotifs.forEach(n => {
        const receiptId = `${uid}_${n.id}`;
        const receiptRef = this.db!.collection('notificationReads').doc(receiptId);
        batch.set(receiptRef, {
          notificationId: n.id,
          uid,
          userEmail,
          readAt: nowIso
        }, { merge: true });

        if (n.recipientId !== 'ALL') {
          batch.update(this.db!.collection('notifications').doc(n.id), {
            isRead: true,
            read: true,
            readAt: nowIso
          });
        }
      });
      await batch.commit();
    }

    if (typeof App !== 'undefined' && App.renderMainLayout) {
      setTimeout(() => App.renderMainLayout(), 0);
    }
    return true;
  },

  /**
   * Creates a deterministic notification document only if not already emitted,
   * preventing repeated duplicate alerts for unchanged conditions.
   */
  async createDeterministicNotification(docId: string, data: CampusNotification) {
    if (!docId || !data) return null;
    const cleanRecId = data.recipientId || 'ALL';
    const cleanRecEmail = data.recipientEmail
      ? String(data.recipientEmail).toLowerCase().trim()
      : (cleanRecId !== 'ALL' && String(cleanRecId).includes('@') ? String(cleanRecId).toLowerCase().trim() : '');

    const payload: DocumentFields = {
      title: data.title,
      message: data.message,
      recipientId: cleanRecId,
      recipientEmail: cleanRecEmail,
      recipientUid: data.recipientUid || null,
      recipientRole: data.recipientRole || 'ALL',
      type: data.type || 'INFO',
      priority: data.priority || 'MEDIUM',
      category: data.category || 'SYSTEM',
      relatedModule: data.relatedModule || '',
      conditionActive: data.conditionActive !== undefined ? Boolean(data.conditionActive) : true,
      isRead: false,
      read: false,
      createdAt: data.createdAt || new Date().toISOString()
    };

    if (!this.db) {
      if (!this.localCache.some(n => n.id === docId)) {
        this.localCache.unshift({ id: docId, ...payload });
      }
      return { id: docId, ...payload };
    }

    const ref = this.db.collection('notifications').doc(docId);
    const existing = await ref.get();
    if (existing.exists && existing.data().conditionActive !== false && !data.forceOverwrite) {
      return { id: docId, ...existing.data(), deduplicated: true };
    }

    await ref.set(payload);
    const idx = this.localCache.findIndex(n => n.id === docId);
    if (idx >= 0) this.localCache[idx] = { id: docId, ...payload };
    else this.localCache.unshift({ id: docId, ...payload });

    return { id: docId, ...payload };
  },

  async createNotification(data: CampusNotification) {
    const cleanRecId = data.recipientId || 'ALL';
    const cleanRecEmail = data.recipientEmail
      ? String(data.recipientEmail).toLowerCase().trim()
      : (cleanRecId !== 'ALL' && String(cleanRecId).includes('@') ? String(cleanRecId).toLowerCase().trim() : '');

    const newNotif: DocumentFields = {
      title: data.title,
      message: data.message,
      recipientId: cleanRecId,
      recipientEmail: cleanRecEmail,
      recipientUid: data.recipientUid || null,
      recipientRole: data.recipientRole || 'ALL',
      type: data.type || 'INFO',
      priority: data.priority || 'LOW',
      category: data.category || 'SYSTEM',
      relatedModule: data.relatedModule || '',
      isRead: false,
      read: false,
      createdAt: new Date().toISOString()
    };

    if (this.db) {
      const docRef = await this.db.collection('notifications').add(newNotif);
      newNotif.id = docRef.id;
      this.localCache.unshift(newNotif);
    } else {
      newNotif.id = "NOT" + String(Date.now());
      this.localCache.unshift(newNotif);
    }

    if (typeof App !== 'undefined' && App.renderMainLayout) {
      setTimeout(() => App.renderMainLayout(), 0);
    }
    return newNotif;
  }
};

window.notificationService = notificationService;

