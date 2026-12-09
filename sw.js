const C = 'auto26-v20';
const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.min.js';
// a PDF-készítő könyvtárak (app.js: PDF_LIBS) – csak az első PDF-nél töltődnek le, onnantól offline is megvannak
const PDF_LIBS = ['https://cdn.jsdelivr.net/npm/html2canvas-pro@2.6.6/dist/html2canvas-pro.min.js', 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js'];
const FILES = ['./', 'index.html', 'style.css', 'makes.js', 'data.js', 'car.js', 'config.js', 'sync.js', 'app.js', 'logo.png', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png', LIB, ...PDF_LIBS];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  // csak az app saját fájljait és a supabase-js könyvtárat kezeljük; a Supabase API-hívásokat
  // (adatok, fotók) soha nem tesszük gyorsítótárba
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin && e.request.url !== LIB && !PDF_LIBS.includes(e.request.url)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request)));
});
