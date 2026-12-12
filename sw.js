// Kipu · service worker: abre la app aunque la conexión sea lenta y la mantiene al día.
// La app se sirve desde la copia guardada (abre al instante) y se renueva en segundo plano; version.json avisa si hay una versión nueva.
// Las bibliotecas de CDN se sirven desde la copia guardada y se renuevan en segundo plano.
// Los datos (Supabase) nunca se guardan aquí: siempre van directo a la base.
const VERSION = 'kipu-v62';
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
    // version.json y las vueltas del inicio de sesión de Microsoft van siempre a la red
    const red = () => fetch(req.url, {cache:'no-cache', credentials:'same-origin'});
    if (/version\.json$/.test(url.pathname) || /[?&](code|state|error)=/.test(url.search)) { e.respondWith(red().catch(() => caches.match(req))); return; }
    // La app se abre al instante con la copia guardada y se renueva en segundo plano; si hay versión nueva, la página muestra el aviso de actualizar
    e.respondWith(caches.open(VERSION).then(c => c.match(req).then(hit => {
      const nueva = red().then(r => { if (r.ok) c.put(req, r.clone()); return r; });
      if (hit) { e.waitUntil(nueva.catch(() => {})); return hit; }
      return nueva.catch(() => c.match('./index.html'));
    })));
    return;
  }
  if (CDN.includes(url.hostname)) {
    e.respondWith(caches.open(VERSION).then(c => c.match(req).then(hit => {
      const red = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || red;
    })));
  }
});
