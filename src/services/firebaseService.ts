/* ==========================================================================
   POORNIMA ATTENDANCE MANAGEMENT SYSTEM (PAMS) - CENTRALIZED FIREBASE SERVICE
   Firebase Web SDK v10 Auth & Cloud Firestore Adapter with Centralized Auth State
   ========================================================================== */

const FirebaseService = {
  isInitialized: false,
  auth: null as (CompatAuth) | null,
  db: null as CompatDb | null,
  storage: null as (CompatStorage) | null,
  currentUser: null as (SessionUser) | null,
  rawFirebaseUser: null as (CompatUser) | null,
  isAuthReady: false,
  _authReadyResolve: null as ((user: SessionUser | null) => void) | null,
  _authReadyPromise: null as (Promise<SessionUser | null>) | null,
  _authListenerRegistered: false,
  _authSubscribers: new Set<(user: SessionUser | null) => void>(),

  init() {
    if (this._authReadyPromise) {
      return this._authReadyPromise;
    }

    let resolveAuthReady: (user: SessionUser | null) => void = () => {};
    const authReadyPromise = new Promise<SessionUser | null>((resolve) => {
      resolveAuthReady = resolve;
    });
    this._authReadyPromise = authReadyPromise;
    this._authReadyResolve = resolveAuthReady;

    try {
      if (!this.isInitialized) {
        if (window.PAMS_CONFIG && window.PAMS_CONFIG.ENVIRONMENT === 'staging') {
          const stgCfg = window.PAMS_CONFIG.FIREBASE_CONFIG;
          const stgPid = String((stgCfg && stgCfg.projectId) || '').trim();
          if (!stgCfg || !stgCfg.apiKey || !stgCfg.authDomain || !stgCfg.appId || !stgPid) {
            throw new Error('Staging isolation error: incomplete staging FIREBASE_CONFIG.');
          }
          if (stgPid === 'poornima-attendance-syst-aa3f1' || stgPid.startsWith('demo-')) {
            throw new Error(`Staging isolation error: disallowed projectId "${stgPid}".`);
          }
          if (window.PAMS_CONFIG.LOCAL_UAT_MODE === true) {
            throw new Error('Staging isolation error: LOCAL_UAT_MODE must be false in staging.');
          }
          for (const wk of [window.PAMS_CONFIG.QUIZ_WORKER_URL, window.PAMS_CONFIG.LEAVE_WORKER_URL]) {
            if (wk && (!/^https:\/\//i.test(String(wk)) || /poornima-attendance-syst-aa3f1|127\.0\.0\.1|localhost/i.test(String(wk)))) {
              throw new Error(`Staging isolation error: invalid staging Worker URL "${wk}".`);
            }
          }
        }
        if (window.firebase && window.firebase.apps && window.firebase.apps.length === 0) {
          window.firebase.initializeApp(window.PAMS_CONFIG.FIREBASE_CONFIG);
        }

        if (window.firebase) {
          this.auth = window.firebase.auth();
          this.db = window.firebase.firestore();
          const isLocalUat = Boolean(
            window.PAMS_CONFIG &&
            window.PAMS_CONFIG.LOCAL_UAT_MODE === true &&
            ['127.0.0.1', 'localhost'].includes(window.location.hostname)
          );
          if (isLocalUat) {
            this.auth.useEmulator(window.PAMS_CONFIG.AUTH_EMULATOR_URL || 'http://127.0.0.1:9099', { disableWarnings: true });
            this.db.useEmulator(window.PAMS_CONFIG.FIRESTORE_EMULATOR_HOST || '127.0.0.1', window.PAMS_CONFIG.FIRESTORE_EMULATOR_PORT || 8080);
            console.info('[FirebaseService] Connected to LOCAL UAT EMULATORS (demo-campusone). Production disabled.');
          } else {
            try {
              if (typeof window.firebase.storage === 'function') {
                this.storage = window.firebase.storage();
              }
            } catch (sErr) {
              console.warn('Firebase Storage init notice:', sErr);
            }
          }

          // Enable offline cache if available
          try {
            this.auth.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL).catch(e => console.warn("Auth persistence:", e));
          } catch (pErr) {
            console.warn("Set persistence notice:", pErr);
          }

          // Register SINGLE centralized onAuthStateChanged listener
          if (!this._authListenerRegistered && this.auth) {
            this._authListenerRegistered = true;
            this.auth.onAuthStateChanged(async (firebaseUser) => {
              this.rawFirebaseUser = firebaseUser;

              if (firebaseUser) {
                // If we don't have user in memory, try loading from local session or Firestore
                if (!this.currentUser) {
                  const stored = localStorage.getItem('pas_session_user');
                  if (stored) {
                    try {
                      this.currentUser = JSON.parse(stored);
                      if (window.DataStore) window.DataStore.setCurrentUser(this.currentUser);
                    } catch (e) {
                      console.warn("Error parsing stored session:", e);
                    }
                  }

                  // Non-blocking background verification if needed
                  this._verifyAndRefreshProfile(firebaseUser).catch(err => {
                    console.warn("Background profile sync:", err);
                  });
                }
              } else {
                // Signed out
                this.currentUser = null;
                if (window.DataStore) window.DataStore.setCurrentUser(null);
                localStorage.removeItem('pas_session_user');
              }

              this.isAuthReady = true;
              if (this._authReadyResolve) {
                this._authReadyResolve(this.currentUser);
                this._authReadyResolve = null;
              }
              this._notifyAuthSubscribers(this.currentUser);
            });
          }
        }
        this.isInitialized = true;
      }
    } catch (err) {
      console.warn("Firebase Init notice: Using hybrid DataStore fallback mode.", err);
      this.isInitialized = true;
      this.isAuthReady = true;
      if (this._authReadyResolve) {
        this._authReadyResolve(this.currentUser);
        this._authReadyResolve = null;
      }
    }

    return this._authReadyPromise;
  },

  async waitForAuthReady() {
    if (this.isAuthReady) return this.currentUser;
    return this.init();
  },

  subscribeAuthState(callback: (user: SessionUser | null) => void) {
    if (typeof callback === 'function') {
      this._authSubscribers.add(callback);
      if (this.isAuthReady) {
        callback(this.currentUser);
      }
    }
    return () => this._authSubscribers.delete(callback);
  },

  _notifyAuthSubscribers(user: SessionUser | null) {
    this._authSubscribers.forEach(cb => {
      try {
        cb(user);
      } catch (err) {
        console.error("Auth subscriber error:", err);
      }
    });
  },

  async _verifyAndRefreshProfile(firebaseUser: CompatUser) {
    if (!this.db || !firebaseUser) return null;
    try {
      const userDoc = await this.db.collection('users').doc(firebaseUser.uid).get();
      if (userDoc.exists) {
        const userData = userDoc.data();
        const roleLower = (userData.role || '').toLowerCase();
        const normalizedRole = (roleLower === 'administrator' || roleLower === 'admin') ? 'ADMIN' : roleLower.toUpperCase();

        let mustChange = userData.mustChangePassword === true;
        if (mustChange) {
          try {
            const authEmail = (userData.email || firebaseUser.email || '').toLowerCase().trim();
            let roleCol = 'authorizedUsers';
            if (['FACULTY', 'LAB_ASSISTANT', 'LIBRARIAN'].includes(normalizedRole)) roleCol = 'faculties';
            if (normalizedRole === 'ADMIN') roleCol = 'admins';
            const rDoc = await this.db.collection(roleCol).doc(authEmail).get();
            if (rDoc.exists) {
              mustChange = rDoc.data().mustChangePassword === true;
            }
          } catch (_) {}
        }

        this.currentUser = {
          uid: firebaseUser.uid,
          email: userData.email || firebaseUser.email,
          role: normalizedRole,
          name: userData.name || (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'User'),
          active: (userData.status || 'ACTIVE').toUpperCase() === 'ACTIVE',
          mustChangePassword: mustChange
        };

        localStorage.setItem('pas_session_user', JSON.stringify(this.currentUser));
        if (window.DataStore) window.DataStore.setCurrentUser(this.currentUser);
        return this.currentUser;
      }
    } catch (err) {
      console.warn("Silent profile sync skipped:", err);
    }
    return this.currentUser;
  },

  async loginWithEmailAndPassword(email: string, password: string) {
    await this.init();

    if (!this.auth || !this.db) {
      throw new Error("Firebase is not properly configured. Cannot sign in.");
    }

    let result;
    try {
      result = await this.auth.signInWithEmailAndPassword(email, password);
    } catch (err) {
      if ((err as ServiceFailure).code === 'auth/invalid-credential' || (err as ServiceFailure).code === 'auth/user-not-found' || (err as ServiceFailure).code === 'auth/wrong-password') {
        throw new Error("Invalid email or password.");
      } else {
        throw new Error("Unable to connect. Please check your internet connection and try again.");
      }
    }

    const firebaseUser = result.user;
    const authenticatedEmail = firebaseUser.email!.toLowerCase().trim();

    // 1. Fetch from centralized "users" collection first
    let userDoc;
    try {
      userDoc = await this.db.collection('users').doc(firebaseUser.uid).get();
    } catch (err) {
      console.error(err);
      await this.auth.signOut();
      throw new Error("Unable to verify authorization. Please check your connection.");
    }

    let userData;
    if (userDoc.exists) {
      userData = userDoc.data();
    } else {
      // 2. Dynamic Migration Fallback: Query legacy collections in PARALLEL
      console.log(`Profile missing in centralized "users" collection for ${authenticatedEmail}. Searching legacy collections in parallel...`);

      let legacyDoc = null;
      let legacyRole = '';

      try {
        const [adminSnap, facultySnap, studentSnap] = await Promise.allSettled([
          this.db.collection('admins').doc(authenticatedEmail).get(),
          this.db.collection('faculties').doc(authenticatedEmail).get(),
          this.db.collection('authorizedUsers').doc(authenticatedEmail).get()
        ]);

        if (adminSnap.status === 'fulfilled' && adminSnap.value.exists) {
          legacyDoc = adminSnap.value;
          legacyRole = 'ADMIN';
        } else if (facultySnap.status === 'fulfilled' && facultySnap.value.exists) {
          legacyDoc = facultySnap.value;
          const data = legacyDoc.data();
          legacyRole = (data.role || data.staffRole || 'FACULTY').toUpperCase();
        } else if (studentSnap.status === 'fulfilled' && studentSnap.value.exists) {
          legacyDoc = studentSnap.value;
          legacyRole = 'STUDENT';
        }
      } catch (err) {
        console.error("Failed to fetch legacy documents during fallback check", err);
      }

      if (legacyDoc && legacyDoc.exists) {
        const legacyData = legacyDoc.data();

        // Write the normalized document to users/{uid}
        userData = {
          uid: firebaseUser.uid,
          email: authenticatedEmail,
          role: legacyRole.toLowerCase(),
          status: (legacyData.status || 'ACTIVE').toLowerCase(),
          name: legacyData.name || authenticatedEmail.split('@')[0],
          updatedAt: new Date().toISOString(),
          createdAt: legacyData.createdAt || new Date().toISOString()
        };

        // Write non-blocking
        this.db.collection('users').doc(firebaseUser.uid).set(userData).catch(err => {
          console.error("Failed to write migrated user profile to Firestore", err);
        });
      } else {
        await this.auth.signOut();
        throw new Error("User profile not found. Please contact the administrator.");
      }
    }

    // 3. Validation Checks
    if (!userData.role) {
      await this.auth.signOut();
      throw new Error("Your account role is not configured. Please contact the administrator.");
    }

    const roleLower = userData.role.toLowerCase();
    if (!window.ROLE_CONFIG[roleLower]) {
      await this.auth.signOut();
      throw new Error("Your account role is not configured. Please contact the administrator.");
    }

    const statusLower = (userData.status || '').toLowerCase();
    if (statusLower !== 'active') {
      await this.auth.signOut();
      throw new Error("Your account is inactive. Please contact the administrator.");
    }

    // 4. Convert to PAMS internal user object structure for the session
    const normalizedRole = (roleLower === 'administrator' || roleLower === 'admin') ? 'ADMIN' : roleLower.toUpperCase();

    // Check mustChangePassword against source-of-truth role doc
    let mustChangePassword = userData.mustChangePassword === true;
    if (mustChangePassword) {
      try {
        let roleCol = 'authorizedUsers';
        if (['FACULTY', 'LAB_ASSISTANT', 'LIBRARIAN'].includes(normalizedRole)) roleCol = 'faculties';
        if (normalizedRole === 'ADMIN') roleCol = 'admins';
        const roleSnap = await this.db.collection(roleCol).doc(authenticatedEmail).get();
        if (roleSnap.exists) {
          mustChangePassword = roleSnap.data().mustChangePassword === true;
        }
      } catch (roleFetchErr) {
        console.warn("Could not check role doc for mustChangePassword:", roleFetchErr);
      }
    }

    const pamsUser = {
      uid: firebaseUser.uid,
      email: userData.email || authenticatedEmail,
      role: normalizedRole,
      name: userData.name || authenticatedEmail.split('@')[0],
      active: true,
      mustChangePassword: mustChangePassword
    };

    this.currentUser = pamsUser;
    this.rawFirebaseUser = firebaseUser;
    if (window.DataStore) window.DataStore.setCurrentUser(pamsUser);
    localStorage.setItem('pas_session_user', JSON.stringify(pamsUser));
    this._notifyAuthSubscribers(pamsUser);

    return pamsUser;
  },

  async signOut() {
    if (this.auth) {
      try {
        await this.auth.signOut();
      } catch (err) {
        console.warn("Sign out notice:", err);
      }
    }
    this.currentUser = null;
    this.rawFirebaseUser = null;
    if (window.DataStore) window.DataStore.setCurrentUser(null);
    localStorage.removeItem('pas_session_user');
    this._notifyAuthSubscribers(null);
    return true;
  },

  getCurrentUser() {
    if (this.currentUser) return this.currentUser;
    const stored = localStorage.getItem('pas_session_user');
    if (stored) {
      try {
        this.currentUser = JSON.parse(stored);
      } catch (e) {
        this.currentUser = null;
      }
    }
    return this.currentUser;
  }
};

window.FirebaseService = FirebaseService;


