const C = 'auto26-v43';
const FILES = ['./', 'index.html', 'style.css', 'docs/design/tokens.css', 'fonts/fonts.css', 'fonts/inter-latin.woff2', 'fonts/inter-latin-ext.woff2', 'fonts/plus-jakarta-sans-latin.woff2', 'fonts/plus-jakarta-sans-latin-ext.woff2', 'makes.js', 'data.js', 'leiras.js', 'leiras-sablon.js', 'car.js', 'belso-nezetek.js', 'img/belso/1-muszerfal.webp', 'img/belso/2-konzol.webp', 'img/belso/3-ulesek-elol.webp', 'img/belso/4-ulesek-hatul.webp', 'img/belso/5-ajtok.webp', 'img/belso/6-tetokarpit.webp', 'img/belso/7-padlo-csomagter.webp', 'config.js', 'sync.js', 'ocr.js', 'theme-init.js', 'vendor/supabase.min.js', 'app.js', 'logo.png', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png', 'vendor/html2canvas-pro.min.js', 'vendor/jspdf.umd.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  // csak az app saját fájljait és a supabase-js könyvtárat kezeljük; a Supabase API-hívásokat
  // (adatok, fotók) soha nem tesszük gyorsítótárba
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  // csak a saját origin (a könyvtárak is a vendor/ alól jönnek; külső CDN nincs)
  if (u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request)));
});
