const C = 'auto26-v42';
const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.min.js';
// a PDF-készítő könyvtárak (app.js: PDF_LIBS) – csak az első PDF-nél töltődnek le, onnantól offline is megvannak
const PDF_LIBS = ['https://cdn.jsdelivr.net/npm/html2canvas-pro@2.6.6/dist/html2canvas-pro.min.js', 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js'];
const FILES = ['./', 'index.html', 'style.css', 'docs/design/tokens.css', 'fonts/fonts.css', 'fonts/inter-latin.woff2', 'fonts/inter-latin-ext.woff2', 'fonts/plus-jakarta-sans-latin.woff2', 'fonts/plus-jakarta-sans-latin-ext.woff2', 'makes.js', 'data.js', 'leiras.js', 'leiras-sablon.js', 'car.js', 'belso-nezetek.js', 'img/belso/1-muszerfal.webp', 'img/belso/2-konzol.webp', 'img/belso/3-ulesek-elol.webp', 'img/belso/4-ulesek-hatul.webp', 'img/belso/5-ajtok.webp', 'img/belso/6-tetokarpit.webp', 'img/belso/7-padlo-csomagter.webp', 'config.js', 'sync.js', 'ocr.js', 'app.js', 'logo.png', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png', LIB, ...PDF_LIBS];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  // csak az app saját fájljait és a supabase-js könyvtárat kezeljük; a Supabase API-hívásokat
  // (adatok, fotók) soha nem tesszük gyorsítótárba
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  // a forgalmi-olvasó (Tesseract.js, rögzített verzió) első használatkor töltődik le, utána innen is megvan
  const ocr = /^https:\/\/cdn\.jsdelivr\.net\/npm\/(tesseract\.js(-core)?@|@tesseract\.js-data\/)/.test(e.request.url);
  if (u.origin !== location.origin && e.request.url !== LIB && !PDF_LIBS.includes(e.request.url) && !ocr) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request)));
});
