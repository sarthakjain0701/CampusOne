/* ==========================================================================
   CAMPUSONE — FIREBASE CLOUD MESSAGING SERVICE WORKER
   Enforces generic lock-screen notification payloads (no PII, marks, or fees).
   ========================================================================== */

importScripts('https://www.gstatic.com/firebasejs/10.8.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.1/firebase-messaging-compat.js');

// Initialize default messaging receiver when project config is passed via push event
self.addEventListener('push', function (event) {
  let raw = {};
  try {
    raw = event.data ? event.data.json() : {};
  } catch (_) {
    raw = {};
  }

  const data = raw.data || {};
  const allowedRoute = String(data.relatedModule || 'notifications').replace(/[^a-z0-9-_/]/gi, '');

  // Strict privacy guard: never display marks, fee balances, or student PII on lock screen
  event.waitUntil(
    self.registration.showNotification('CampusOne Update', {
      body: 'You have a new update in CampusOne. Sign in to view details.',
      icon: '/assets/logo/CampusOne_Emblem.png',
      badge: '/assets/logo/CampusOne_Emblem.png',
      data: { route: allowedRoute }
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const route = (event.notification.data && event.notification.data.route) || 'notifications';
  const targetUrl = `/#/${route}`;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsArr) => {
      for (const client of clientsArr) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) return client.navigate(targetUrl);
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return null;
    })
  );
});
