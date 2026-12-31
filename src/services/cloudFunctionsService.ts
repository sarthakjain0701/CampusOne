/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - USER PROVISIONING SERVICE
   Client-Side Provisioning using Secondary Firebase App (Spark Plan Compatible).
   - Verifies caller is an authenticated Active Admin in Firestore.
   - Generates a high-entropy CSPRNG initial password via WebCrypto (never
     predictable email prefixes or shared default passwords).
   - Optionally dispatches a Firebase Auth password-setup / reset link so
     students set their own password directly without exposing credentials.
   - Writes roster-safe authorizedUsers/{email}, restricted PII to
     studentPrivateProfiles/{email} (for students), and users/{uid} atomically.
   - Rolls back created Auth accounts on Firestore failure and logs
     reconciliation records if cleanup fails.
   ========================================================================== */

const CloudFunctionsService = {
  /**
   * Generates a high-entropy 24-character cryptographically random initial
   * credential (WebCrypto CSPRNG). Never uses shared defaults or email prefixes.
   */
  _generateSecureTempPassword(length = 24) {
    const cryptoObj = (typeof window !== 'undefined' && window.crypto) || (typeof globalThis !== 'undefined' && globalThis.crypto);
    if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
      throw new Error('Secure WebCrypto CSPRNG is unavailable in this environment.');
    }
    const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_';
    const bytes = new Uint8Array(length * 2);
    cryptoObj.getRandomValues(bytes);
    let out = '';
    for (let i = 0; i < bytes.length && out.length < length; i++) {
      // Rejection sampling to avoid modulo bias
      if (bytes[i] < 256 - (256 % charset.length)) {
        out += charset[bytes[i] % charset.length];
      }
    }
    while (out.length < length) {
      const extra = new Uint8Array(1);
      cryptoObj.getRandomValues(extra);
      out += charset[extra[0] % charset.length];
    }
    return out;
  },

  /**
   * Provisions a user securely without disrupting the Admin's active session.
   *
   * @param {Object} userData - Core role profile (roster-safe for students)
   * @param {string} role - 'STUDENT', 'FACULTY', 'LAB_ASSISTANT', 'LIBRARIAN', or 'ADMIN'
   * @param {Object} [options] - { privateProfileData, sendActivationEmail, secondaryAuthOverride }
   */
  async provisionUser(userData: DocumentFields, role: string, options: ProvisionOptions = {}) {
    if (!window.firebase) {
      throw new Error("Firebase SDK is not loaded.");
    }
    if (!window.FirebaseService) {
      throw new Error("Firebase Service is not available.");
    }

    await window.FirebaseService.init();
    const db = window.FirebaseService.db;
    const primaryAuth = window.firebase.auth();

    if (!db || !primaryAuth) {
      throw new Error("Database or Authentication service is offline.");
    }

    // 1. Verify Caller is Authenticated & is Active Admin (strictly fail-closed!)
    const currentAuthUser = primaryAuth.currentUser;
    if (!currentAuthUser) {
      throw new Error("Unauthorized: You must be logged in as an administrator to provision users.");
    }

    const callerEmail = (currentAuthUser.email || '').toLowerCase().trim();
    const adminDoc = await db.collection('admins').doc(callerEmail).get();
    if (!adminDoc.exists) {
      throw new Error("Unauthorized: Your account does not have administrator privileges.");
    }
    const adminData = adminDoc.data();
    if ((adminData.role || '').toUpperCase() !== 'ADMIN' || (adminData.status || '').toUpperCase() !== 'ACTIVE') {
      throw new Error("Unauthorized: Your administrator account is inactive.");
    }

    // 2. Validate payload and role
    if (!userData || !userData.email || !role) {
      throw new Error("Missing required user data or role.");
    }

    const email = userData.email.toLowerCase().trim();
    let normalizedRole = role.toUpperCase();
    if (normalizedRole === 'ADMINISTRATOR') normalizedRole = 'ADMIN';

    let collectionName = "";
    if (normalizedRole === "STUDENT") {
      collectionName = "authorizedUsers";
    } else if (["FACULTY", "LAB_ASSISTANT", "LIBRARIAN"].includes(normalizedRole)) {
      collectionName = "faculties";
    } else if (normalizedRole === "ADMIN") {
      collectionName = "admins";
    } else {
      throw new Error(`Invalid role specified: ${role}. Accepted roles: Student, Faculty, Lab Assistant, Librarian, Administrator.`);
    }

    // 3. Duplicate checks in Firestore
    const existingTargetDoc = await db.collection(collectionName).doc(email).get();
    if (existingTargetDoc.exists) {
      throw new Error(`An account with email "${email}" already exists in the system.`);
    }

    const crossCollections = ["authorizedUsers", "faculties", "admins"].filter(c => c !== collectionName);
    for (const crossCol of crossCollections) {
      const crossDoc = await db.collection(crossCol).doc(email).get();
      if (crossDoc.exists) {
        throw new Error(`Email "${email}" is already registered under a different role in the system.`);
      }
    }

    // 4. Generate non-predictable initial CSPRNG credential (never logged or based on email)
    const initialCredential = this._generateSecureTempPassword(24);

    // 5. Create Firebase Auth user using Secondary Firebase App (keeps Admin session active)
    const secondaryAppName = `ProvisionApp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    let secondaryApp = null;
    let newUserCredential = null;
    let newUid = "";
    let activationEmailSent = false;

    const firebaseConfig = (window.PAMS_CONFIG && window.PAMS_CONFIG.FIREBASE_CONFIG)
      ? window.PAMS_CONFIG.FIREBASE_CONFIG
      : (window.firebase.app ? window.firebase.app().options : {});

    try {
      let secondaryAuth = options.secondaryAuthOverride || null;
      if (!secondaryAuth) {
        const isLocalUat = Boolean(window.PAMS_CONFIG && window.PAMS_CONFIG.LOCAL_UAT_MODE === true);
        if (isLocalUat) {
          const host = typeof window !== 'undefined' && window.location ? window.location.hostname : '';
          const emuUrl = window.PAMS_CONFIG.AUTH_EMULATOR_URL;
          const validLoopback = (host === '127.0.0.1' || host === 'localhost') &&
            typeof emuUrl === 'string' && /^http:\/\/(127\.0\.0\.1|localhost):\d+/.test(emuUrl);
          if (!validLoopback) {
            throw new Error("Local UAT isolation error: valid loopback AUTH_EMULATOR_URL is required before secondary Auth provisioning.");
          }
          secondaryApp = window.firebase.initializeApp(firebaseConfig, secondaryAppName);
          secondaryAuth = secondaryApp.auth();
          if (typeof secondaryAuth.useEmulator !== 'function') {
            throw new Error("Local UAT isolation error: secondary Auth emulator hook is unavailable.");
          }
          secondaryAuth.useEmulator(emuUrl, { disableWarnings: true });
        } else {
          if (window.PAMS_CONFIG && window.PAMS_CONFIG.ENVIRONMENT === 'staging') {
            const stgPid = String((firebaseConfig && firebaseConfig.projectId) || '').trim();
            if (!stgPid || stgPid === 'poornima-attendance-syst-aa3f1' || stgPid.startsWith('demo-')) {
              throw new Error(`Staging isolation error: disallowed secondary Auth projectId "${stgPid || '(missing)'}".`);
            }
          }
          secondaryApp = window.firebase.initializeApp(firebaseConfig, secondaryAppName);
          secondaryAuth = secondaryApp.auth();
        }
      }

      newUserCredential = await secondaryAuth.createUserWithEmailAndPassword(email, initialCredential);
      newUid = newUserCredential.user.uid;

      if (userData.name && newUserCredential.user.updateProfile) {
        await newUserCredential.user.updateProfile({ displayName: userData.name.trim() }).catch(() => {});
      }

      if (options.sendActivationEmail !== false && secondaryAuth.sendPasswordResetEmail) {
        try {
          await secondaryAuth.sendPasswordResetEmail(email);
          activationEmailSent = true;
        } catch (resetErr) {
          console.warn(`[CloudFunctionsService] Activation email dispatch notice for ${email}:`, (resetErr as ServiceFailure).message || resetErr);
        }
      }
    } catch (authErr) {
      if (secondaryApp) {
        await secondaryApp.delete().catch(() => {});
      }

      console.error("Auth creation failed:", authErr);
      if ((authErr as ServiceFailure).code === 'auth/email-already-in-use') {
        const err: Error & ServiceFailure = new Error(`Authentication account "${email}" already exists without an active Firestore profile. Manual reconciliation required (existing accounts are never overwritten).`);
        err.code = 'AUTH_ACCOUNT_EXISTS_RECONCILIATION_REQUIRED';
        throw err;
      }
      if ((authErr as ServiceFailure).code === 'auth/invalid-email') {
        throw new Error("The specified email address is invalid.");
      }
      if ((authErr as ServiceFailure).code === 'auth/admin-restricted-operation') {
        throw new Error(
          "Account creation is disabled in Firebase Console. Please enable 'Enable create (sign-up)' or use a privileged backend provisioning endpoint."
        );
      }
      throw new Error((authErr as ServiceFailure).message || "Failed to create user authentication account.");
    }

    // 6. Write Firestore Documents Atomically using Primary App (Authenticated as Admin)
    const serverTs = window.firebase.firestore.FieldValue && window.firebase.firestore.FieldValue.serverTimestamp
      ? window.firebase.firestore.FieldValue.serverTimestamp()
      : new Date().toISOString();

    const cleanRosterData = { ...userData };
    const regSync = cleanRosterData.registrationNumber || cleanRosterData.registrationNo || '';
    if (regSync) {
      cleanRosterData.registrationNumber = regSync;
      cleanRosterData.registrationNo = regSync;
    }

    const docData = {
      ...cleanRosterData,
      uid: newUid,
      email: email,
      role: normalizedRole,
      status: cleanRosterData.status || "ACTIVE",
      mustChangePassword: true,
      activationEmailSent,
      createdBy: callerEmail,
      createdAt: serverTs,
      updatedAt: serverTs
    };

    const userProfileDoc = {
      uid: newUid,
      email: email,
      name: cleanRosterData.name || email.split('@')[0],
      role: normalizedRole.toLowerCase(),
      status: (cleanRosterData.status || "ACTIVE").toLowerCase(),
      mustChangePassword: true,
      createdAt: serverTs,
      updatedAt: serverTs
    };

    try {
      const batch = db.batch();
      batch.set(db.collection(collectionName).doc(email), docData);

      if (normalizedRole === "STUDENT" && options.privateProfileData && typeof options.privateProfileData === 'object') {
        batch.set(db.collection('studentPrivateProfiles').doc(email), {
          ...options.privateProfileData,
          email: email,
          uid: newUid,
          createdBy: callerEmail,
          createdAt: serverTs,
          updatedAt: serverTs
        });
      }

      batch.set(db.collection('users').doc(newUid), userProfileDoc);
      await batch.commit();
    } catch (dbErr) {
      console.error("Firestore creation failed. Initiating rollback of Auth user...", dbErr);

      let rollbackSucceeded = false;
      if (newUserCredential && newUserCredential.user && typeof newUserCredential.user.delete === 'function') {
        try {
          await newUserCredential.user.delete();
          rollbackSucceeded = true;
        } catch (cleanupErr) {
          console.warn("Rollback warning: Could not delete orphaned Auth user:", cleanupErr);
        }
      }

      if (!rollbackSucceeded) {
        try {
          await db.collection('provisioningFailures').doc(email).set({
            email,
            uid: newUid,
            role: normalizedRole,
            status: 'ORPHAN_AUTH_REQUIRES_RECONCILIATION',
            error: (dbErr as ServiceFailure).message || String(dbErr),
            callerEmail,
            createdAt: new Date().toISOString()
          });
        } catch (_) {}
        const partialErr: Error & ServiceFailure = new Error(`Firestore save failed and Auth rollback could not complete for ${email} (${newUid}). Logged to provisioningFailures for reconciliation.`);
        partialErr.code = 'PARTIAL_PROVISIONING_RECONCILIATION_REQUIRED';
        throw partialErr;
      }

      if ((dbErr as ServiceFailure).code === 'permission-denied') {
        throw new Error("Permission denied: You do not have administrator permissions to save this user to Firestore.", { cause: dbErr });
      }
      throw new Error("Failed to save user record to database (Auth account rolled back): " + ((dbErr as ServiceFailure).message || "Network error."), { cause: dbErr });
    } finally {
      if (secondaryApp) {
        try {
          await secondaryApp.auth().signOut().catch(() => {});
          await secondaryApp.delete();
        } catch (_) {}
      }
    }

    return {
      success: true,
      message: activationEmailSent
        ? "User provisioned successfully. Password-setup activation link sent."
        : "User provisioned successfully (share one-time activation password securely).",
      uid: newUid,
      email: email,
      role: normalizedRole,
      activationEmailSent,
      tempPassword: options.returnTempPassword === true ? initialCredential : null,
      profile: docData
    };
  }
};

window.CloudFunctionsService = CloudFunctionsService;
window.BackendSimulationService = CloudFunctionsService;

