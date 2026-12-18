/* ==========================================================================
   CAMPUSONE — ISOLATED LOCAL UAT MODE BOOTSTRAP (LOOPBACK ONLY)
   Activated ONLY when:
     1) hostname is 127.0.0.1 or localhost
     2) ?uat=1 is passed (persisted in sessionStorage for page refreshes; ?uat=0 exits)
   Zero production Firebase keys, zero production endpoints used in UAT Mode.
   ========================================================================== */
(function () {
  const HOST = window.location && window.location.hostname;
  const IS_LOOPBACK = HOST === '127.0.0.1' || HOST === 'localhost';
  if (!IS_LOOPBACK) return;

  const KEY = 'campusone_local_uat_mode';
  const params = new URLSearchParams(window.location.search || '');
  if (params.get('uat') === '1') {
    sessionStorage.setItem(KEY, '1');
  } else if (params.get('uat') === '0') {
    sessionStorage.removeItem(KEY);
  }

  if (sessionStorage.getItem(KEY) !== '1') return;

  // Override configuration strictly to demo-campusone local emulators + local Worker
  window.PAMS_CONFIG = window.PAMS_CONFIG || {};
  window.PAMS_CONFIG.LOCAL_UAT_MODE = true;
  window.PAMS_CONFIG.AUTH_EMULATOR_URL = 'http://127.0.0.1:9099';
  window.PAMS_CONFIG.FIRESTORE_EMULATOR_HOST = '127.0.0.1';
  window.PAMS_CONFIG.FIRESTORE_EMULATOR_PORT = 8080;
  window.PAMS_CONFIG.LEAVE_WORKER_URL = 'http://127.0.0.1:8787';
  window.PAMS_CONFIG.QUIZ_WORKER_URL = 'http://127.0.0.1:8787';
  window.PAMS_CONFIG.FCM_VAPID_PUBLIC_KEY = null;
  window.PAMS_CONFIG.FIREBASE_CONFIG = {
    apiKey: 'demo-local-uat-api-key',
    authDomain: 'demo-campusone.firebaseapp.com',
    projectId: 'demo-campusone',
    appId: '1:000000000000:web:localuatdemo'
  };

  function renderUatBanner() {
    if (document.getElementById('campusone-uat-banner')) return;
    const banner = document.createElement('div');
    banner.id = 'campusone-uat-banner';
    banner.setAttribute('role', 'status');
    banner.textContent = 'LOCAL UAT MODE — SYNTHETIC DATA ONLY';
    banner.style.cssText = 'position:fixed;bottom:10px;right:12px;z-index:99999;background:#B45309;color:#FFFBEB;font-family:Inter,system-ui,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.04em;padding:5px 10px;border-radius:999px;box-shadow:0 2px 8px rgba(0,0,0,0.2);pointer-events:none;';
    document.body.appendChild(banner);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderUatBanner);
  } else {
    renderUatBanner();
  }
})();
