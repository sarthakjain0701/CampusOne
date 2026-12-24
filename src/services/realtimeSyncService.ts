/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - SCOPED REAL-TIME SYNC MANAGER
   Manages Firestore onSnapshot lifecycles with scope isolation, staleness
   guards, duplicate prevention, permission-error handling, and quota metrics.
   ========================================================================== */

const RealtimeSyncService = {
  _subscriptions: new Map<string, SubscriptionEntry>(),
  _generation: 0,
  _stats: {
    activeCount: 0,
    totalAttached: 0,
    totalDetached: 0,
    snapshotEvents: 0,
    snapshotDocsRead: 0,
    permissionErrors: 0
  },

  /**
   * Registers a scoped Firestore onSnapshot listener.
   *
   * @param {string} key - Unique logical subscription key
   * @param {Function} subscribeFn - Receives ({ onNext, onError }) and returns Firestore unsubscribe()
   * @param {Object} options - { scope: 'VIEW'|'WORKSPACE'|'SESSION', viewId, workspace, uid, onData, onError }
   */
  registerListener<T extends {size?:number} = QueryResult>(key: string, subscribeFn: (handlers: ListenerHandlers<T>) => Unsubscribe | void, options: SubscriptionOptions<T> = {}) {
    if (!key || typeof subscribeFn !== 'function') return () => {};

    const scope = options.scope || 'VIEW';
    const currentUser = (typeof authService !== 'undefined' && authService.getCurrentUser)
      ? authService.getCurrentUser()
      : null;
    const expectedUid = options.uid !== undefined ? options.uid : (currentUser ? (currentUser.uid || currentUser.id || currentUser.email) : null);
    const expectedViewId = options.viewId !== undefined ? options.viewId : (typeof App !== 'undefined' ? App.currentView : null);
    const expectedWorkspace = options.workspace !== undefined
      ? options.workspace
      : (typeof App !== 'undefined' && App.getStudentWorkspace ? App.getStudentWorkspace() : null);

    // Replace any pre-existing listener with same key to guarantee zero duplicates
    if (this._subscriptions.has(key)) {
      this.unsubscribeKey(key);
    }

    const gen = ++this._generation;
    const entry: SubscriptionEntry = {
      key,
      scope,
      viewId: expectedViewId,
      workspace: expectedWorkspace,
      uid: expectedUid,
      generation: gen,
      unsubscribe: null
    };

    const isStale = () => {
      const tracked = this._subscriptions.get(key);
      if (!tracked || tracked.generation !== gen) return true;

      if (expectedUid && typeof authService !== 'undefined' && authService.getCurrentUser) {
        const liveUser = authService.getCurrentUser();
        const liveUid = liveUser ? (liveUser.uid || liveUser.id || liveUser.email) : null;
        if (liveUid !== expectedUid) return true;
      }

      if (scope === 'VIEW' && expectedViewId && typeof App !== 'undefined' && App.currentView !== expectedViewId) {
        return true;
      }

      if (scope === 'WORKSPACE' && expectedWorkspace && typeof App !== 'undefined' && App.getStudentWorkspace) {
        const liveUser = (typeof authService !== 'undefined' && authService.getCurrentUser) ? authService.getCurrentUser() : null;
        if (liveUser && liveUser.role === 'STUDENT' && App.getStudentWorkspace() !== expectedWorkspace) {
          return true;
        }
      }
      return false;
    };

    const onNext = (snapshotOrData: T) => {
      if (isStale()) {
        this.unsubscribeKey(key);
        return;
      }

      this._stats.snapshotEvents++;
      if (snapshotOrData && typeof snapshotOrData.size === 'number') {
        this._stats.snapshotDocsRead += snapshotOrData.size;
      } else if (Array.isArray(snapshotOrData)) {
        this._stats.snapshotDocsRead += snapshotOrData.length;
      }

      if (typeof options.onData === 'function') {
        try {
          options.onData(snapshotOrData);
        } catch (cbErr) {
          console.error(`[RealtimeSyncService] Callback error for '${key}':`, cbErr);
        }
      }
    };

    const onError = (err: ServiceFailure) => {
      const code = err && err.code ? String(err.code) : '';
      if (code === 'permission-denied') {
        this._stats.permissionErrors++;
        console.warn(`[RealtimeSyncService] Permission denied on '${key}'. Detaching listener cleanly.`);
      } else {
        console.warn(`[RealtimeSyncService] Listener error on '${key}':`, err && (err as ServiceFailure).message ? (err as ServiceFailure).message : err);
      }

      if (!isStale() && typeof options.onError === 'function') {
        try {
          options.onError(err);
        } catch (errCb) {
          console.error(`[RealtimeSyncService] Error handler failed for '${key}':`, errCb);
        }
      }
      this.unsubscribeKey(key);
    };

    try {
      const unsub = subscribeFn({ onNext, onError });
      entry.unsubscribe = typeof unsub === 'function' ? unsub : () => {};
      this._subscriptions.set(key, entry);
      this._stats.totalAttached++;
      this._stats.activeCount = this._subscriptions.size;
      return () => this.unsubscribeKey(key);
    } catch (attachErr) {
      console.warn(`[RealtimeSyncService] Failed to attach '${key}':`, attachErr);
      return () => {};
    }
  },

  /**
   * Unsubscribes a single registered listener by key.
   */
  unsubscribeKey(key: string) {
    const entry = this._subscriptions.get(key);
    if (!entry) return false;
    this._subscriptions.delete(key);
    try {
      if (typeof entry.unsubscribe === 'function') {
        entry.unsubscribe();
      }
    } catch (err) {
      console.warn(`[RealtimeSyncService] Error detaching '${key}':`, err);
    }
    this._stats.totalDetached++;
    this._stats.activeCount = this._subscriptions.size;
    return true;
  },

  /**
   * Detaches VIEW-scoped listeners that do not match activeViewId,
   * and WORKSPACE-scoped listeners that do not match activeWorkspace.
   */
  cleanupInactiveViewListeners(activeViewId: string, activeWorkspace: string | null = null) {
    const keysToRemove: string[] = [];
    this._subscriptions.forEach((entry, key) => {
      if (entry.scope === 'VIEW' && entry.viewId && entry.viewId !== activeViewId) {
        keysToRemove.push(key);
      } else if (entry.scope === 'WORKSPACE' && activeWorkspace && entry.workspace && entry.workspace !== activeWorkspace) {
        keysToRemove.push(key);
      }
    });
    keysToRemove.forEach(k => this.unsubscribeKey(k));
    return keysToRemove.length;
  },

  /**
   * Detaches listeners tied to a leaving student workspace (erp or lms).
   */
  cleanupWorkspaceListeners(leavingWorkspace: string) {
    if (!leavingWorkspace) return 0;
    const keysToRemove: string[] = [];
    this._subscriptions.forEach((entry, key) => {
      if (entry.workspace === leavingWorkspace && entry.scope !== 'SESSION') {
        keysToRemove.push(key);
      }
    });
    keysToRemove.forEach(k => this.unsubscribeKey(k));
    return keysToRemove.length;
  },

  /**
   * Detaches all active listeners (mandatory on logout or account change).
   */
  unsubscribeAll() {
    const keys = Array.from(this._subscriptions.keys());
    keys.forEach(k => this.unsubscribeKey(k));
    this._stats.activeCount = 0;
    return keys.length;
  },

  /**
   * Returns current listener diagnostics for audit and testing.
   */
  getDiagnostics() {
    return {
      ...this._stats,
      activeKeys: Array.from(this._subscriptions.keys())
    };
  }
};

window.RealtimeSyncService = RealtimeSyncService;

