// Kipu · service worker: abre la app aunque la conexión sea lenta y la mantiene al día.
// La app (index.html) se pide primero a la red y, si no hay conexión, se usa la última copia.
// Las bibliotecas de CDN se sirven desde la copia guardada y se renuevan en segundo plano.
// Los datos (Supabase) nunca se guardan aquí: siempre van directo a la base.
const VERSION = 'kipu-v40';
const APP = ['./', './index.html', './presentacion.js', './manifest.webmanifest', './iconos/kipu-192.png', './iconos/kipu-512.png', './iconos/apple-touch-icon.png', './audio/narracion.mp3', './reportes.js'];
const CDN = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(APP.map(u => new Request(u, {cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.hostname.endsWith('supabase.co')) return;
  if (url.origin === self.location.origin) {
    // 'no-cache': siempre se confirma con el servidor, así cada cambio publicado se ve al momento
    e.respondWith(fetch(req.url, {cache:'no-cache', credentials:'same-origin'}).then(r => { if (r.ok && !/[?&](code|state|error)=/.test(url.search)) { const c = r.clone(); caches.open(VERSION).then(k => k.put(req, c)); } return r; })
      .catch(() => caches.match(req).then(r => r || caches.match('./index.html'))));
    return;
  }
  if (CDN.includes(url.hostname)) {
    e.respondWith(caches.open(VERSION).then(c => c.match(req).then(hit => {
      const red = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || red;
    })));
  }
});
