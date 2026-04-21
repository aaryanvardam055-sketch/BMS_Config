// BMS Engineering Suite — Service Worker v3.0.0
const CACHE_NAME = 'bms-suite-v3.0.0';
const STATIC_ASSETS = [
  './index.html',
  './manifest.json',
];
const CDN_ASSETS = [
  'https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=Rajdhani:wght@400;500;600;700&family=Exo+2:wght@300;400;600;800&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
];

// ── Install: cache static assets ─────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

// ── Activate: clear old caches ───────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// ── Fetch: cache-first for static, network-first for CDN ─
self.addEventListener('fetch', event => {
  const url = event.request.url;

  // Always try network first for CDN resources (fonts, xlsx)
  const isCDN = CDN_ASSETS.some(a => url.startsWith(a.split('?')[0])) ||
                url.includes('fonts.googleapis.com') ||
                url.includes('fonts.gstatic.com') ||
                url.includes('cdnjs.cloudflare.com');

  if (isCDN) {
    event.respondWith(
      fetch(event.request)
        .then(res => {
          if(res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
          }
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Cache-first for local assets
  event.respondWith(
    caches.match(event.request)
      .then(cached => {
        if(cached) return cached;
        return fetch(event.request)
          .then(res => {
            if(res && res.status === 200 && res.type !== 'opaque') {
              const clone = res.clone();
              caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
            }
            return res;
          })
          .catch(() => {
            // Offline fallback: return index.html for document requests
            if(event.request.destination === 'document') {
              return caches.match('./index.html');
            }
          });
      })
  );
});

// ── Message handler: force update ────────────────────────
self.addEventListener('message', event => {
  if(event.data === 'skipWaiting') self.skipWaiting();
});
