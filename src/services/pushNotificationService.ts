/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - PUSH NOTIFICATION SERVICE (FCM WEB PUSH)
   - User-consented opt-in (never prompts silently on load).
   - Multi-device token registration in pushSubscriptions/{tokenHash}.
   - Sanitizes push payloads to prevent PII/marks/fees on lock screens.
   - Token deactivation upon logout while still authenticated.
   - Zero service-account / VAPID private secrets stored in client JS.
   ========================================================================== */

const PushNotificationService = {
  _foregroundUnsubscribe: null as (Unsubscribe) | null,
  _currentTokenHash: null as string | null,
  STORAGE_KEY: 'campusone_fcm_token_hash',

  _getDb() {
    return (window.FirebaseService && window.FirebaseService.db) ? window.FirebaseService.db : null;
  },

  /**
   * Sanitizes push payloads so lock-screen notifications contain NO marks,
   * grades, fee balances, or student PII.
   */
  sanitizeLockScreenPayload(raw: DocumentFields = {}) {
    const allowedModule = raw.relatedModule || (raw.data && raw.data.relatedModule) || 'notifications';
    const category = raw.category || (raw.data && raw.data.category) || 'SYSTEM';
    return {
      title: 'CampusOne Update',
      body: 'You have a new academic/campus notification. Sign in to view details.',
      category,
      relatedModule: String(allowedModule).replace(/[^a-z0-9-_/]/gi, '')
    };
  },

  getInfrastructureStatus() {
    const hasNotificationApi = typeof window !== 'undefined' && 'Notification' in window;
    const hasServiceWorker = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
    const hasMessagingSdk = typeof window !== 'undefined' && window.firebase && typeof window.firebase.messaging === 'function';
    const vapidKey = (window.PAMS_CONFIG && window.PAMS_CONFIG.FCM_VAPID_PUBLIC_KEY) || null;
    const permission = hasNotificationApi ? window.Notification.permission : 'unsupported';

    return {
      browserSupported: Boolean(hasNotificationApi && hasServiceWorker),
      messagingSdkLoaded: Boolean(hasMessagingSdk),
      permission,
      vapidConfigured: Boolean(vapidKey),
      trustedPushSenderConfigured: false, // Requires Cloudflare Worker / Blaze Cloud Function with Service Account FCM v1 credentials
      readyForEndToEndPush: Boolean(hasNotificationApi && hasServiceWorker && hasMessagingSdk && vapidKey)
    };
  },

  async _hashToken(token: string) {
    const cryptoObj = (typeof window !== 'undefined' && window.crypto) || (typeof globalThis !== 'undefined' && globalThis.crypto);
    if (cryptoObj && cryptoObj.subtle && typeof TextEncoder !== 'undefined') {
      const encoded = new TextEncoder().encode(String(token));
      const digest = await cryptoObj.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    // Non-cryptographic deterministic fallback only if WebCrypto subtle is absent
    let hash = 2166136261;
    const str = String(token);
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return `tok_${(hash >>> 0).toString(16)}`;
  },

  async requestPermissionAndRegister(user: Actor) {
    const status = this.getInfrastructureStatus();
    if (!status.browserSupported) {
      throw new Error('This browser does not support Web Push / Service Workers.');
    }
    if (!user || !user.uid || !user.email) {
      throw new Error('You must be signed in to enable push notifications.');
    }

    const permission = await window.Notification.requestPermission();
    if (permission !== 'granted') {
      throw new Error('Push notification permission was not granted.');
    }

    if (!status.vapidConfigured) {
      return {
        registered: false,
        permission,
        blocker: 'Browser permission granted, but FCM Web Push VAPID public key (PAMS_CONFIG.FCM_VAPID_PUBLIC_KEY) and backend FCM HTTP v1 sender are not yet configured.'
      };
    }

    if (!status.messagingSdkLoaded) {
      throw new Error('Firebase Messaging SDK is not loaded.');
    }

    const swReg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    const messaging = window.firebase.messaging();
    const token = await messaging.getToken({
      vapidKey: window.PAMS_CONFIG.FCM_VAPID_PUBLIC_KEY!,
      serviceWorkerRegistration: swReg
    });

    if (!token) {
      throw new Error('Could not obtain a Web Push registration token.');
    }

    const tokenHash = await this._hashToken(token);
    const db = this._getDb();
    if (db) {
      await db.collection('pushSubscriptions').doc(tokenHash).set({
        tokenHash,
        token,
        uid: user.uid,
        userEmail: String(user.email).toLowerCase().trim(),
        role: String(user.role || '').toUpperCase(),
        platform: 'web',
        userAgentSummary: (navigator.userAgent || '').slice(0, 120),
        active: true,
        updatedAt: new Date().toISOString()
      }, { merge: true });
    }

    this._currentTokenHash = tokenHash;
    try { localStorage.setItem(this.STORAGE_KEY, tokenHash); } catch (_) {}

    if (typeof this._foregroundUnsubscribe === 'function') {
      this._foregroundUnsubscribe();
    }
    this._foregroundUnsubscribe = messaging.onMessage((payload) => {
      const safe = this.sanitizeLockScreenPayload(payload);
      if (typeof UIService !== 'undefined' && UIService.showToast) {
        UIService.showToast(`${safe.title}: ${safe.body}`, 'info');
      }
    });

    return {
      registered: true,
      permission,
      tokenHash
    };
  },

  /**
   * Must be called BEFORE FirebaseService.signOut() while request.auth.uid is still valid.
   */
  async deactivateCurrentDeviceToken() {
    if (typeof this._foregroundUnsubscribe === 'function') {
      this._foregroundUnsubscribe();
      this._foregroundUnsubscribe = null;
    }
    let tokenHash = this._currentTokenHash;
    if (!tokenHash) {
      try { tokenHash = localStorage.getItem(this.STORAGE_KEY); } catch (_) {}
    }
    const db = this._getDb();
    if (db && tokenHash) {
      try {
        await db.collection('pushSubscriptions').doc(tokenHash).delete();
      } catch (_) {}
    }
    this._currentTokenHash = null;
    try { localStorage.removeItem(this.STORAGE_KEY); } catch (_) {}
  }
};

window.PushNotificationService = PushNotificationService;

