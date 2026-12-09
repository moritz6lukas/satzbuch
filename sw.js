// Satzbuch Service Worker: hält die App auf dem Gerät, damit sie ohne Internet startet.
// Startet immer sofort aus dem Speicher und holt Updates im Hintergrund (beim nächsten Öffnen aktiv).
const CACHE = 'satzbuch-v4';
const CORE = ['./', './index.html', './logo.png', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function refresh(req, key) {
  return fetch(req).then(res => {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(key || req, copy));
    }
    return res;
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Die App selbst: sofort aus dem Speicher, im Hintergrund aktualisieren.
  if (req.mode === 'navigate' && url.origin === self.location.origin) {
    const net = refresh(req, './index.html').catch(() => null);
    e.waitUntil(net);
    e.respondWith(
      caches.match('./index.html').then(hit => hit || net.then(r => r || caches.match('./')))
    );
    return;
  }

  // Eigene Dateien und Schriften: Speicher zuerst, sonst Netz (und merken).
  if (url.origin === self.location.origin || FONTS.test(req.url)) {
    e.respondWith(
      caches.match(req, { ignoreSearch: url.origin === self.location.origin })
        .then(hit => hit || refresh(req))
    );
  }
});
