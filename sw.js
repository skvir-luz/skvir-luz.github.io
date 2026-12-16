/* offline copy of the site + showing notifications */
const C = 'luz-v18';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'auth.js', 'firebase-config.js', 'manifest.webmanifest', 'img/icon-192.png',
  'fonts/yarden-regular-alefalefalef.otf', 'fonts/yarden-bold-alefalefalef.otf', 'fonts/OHYaelLeibushor2.0-Regular.ttf'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
// network first (so updates show right away), the saved copy when offline
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin) || e.request.url.includes('/__/')) return; // /__/ = Google sign-in helper
  // no-cache: always ask the server whether there is a newer version (GitHub Pages keeps files 10 minutes)
  e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request)));
});
// later: messages from the server arrive here, even when the site is closed
self.addEventListener('push', e => {
  const d = e.data ? e.data.json() : { title: 'הלו"ז שלי', body: '' };
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body, icon: 'img/icon-192.png', lang: 'he', dir: 'rtl' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : self.clients.openWindow('./#now')));
});
