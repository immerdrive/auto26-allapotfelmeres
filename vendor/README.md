# vendor/: saját tárhelyről szolgált könyvtárak

Rögzített verziók, build nélkül, **nincs külső CDN** (CSP: `script-src 'self'`; GDPR). Az épséget a `SHA384SUMS` őrzi: `node tools/check-vendor.mjs`.

| Fájl | Csomag | Verzió |
|---|---|---|
| `supabase.min.js` | `@supabase/supabase-js` (`dist/umd/supabase.js`) | 2.120.0 |
| `html2canvas-pro.min.js` | `html2canvas-pro` | 2.6.6 |
| `jspdf.umd.min.js` | `jspdf` | 4.2.1 |
| `tesseract/tesseract.min.js`, `worker.min.js` | `tesseract.js` | 7.0.0 |
| `tesseract/tesseract-core-*lstm.wasm.js` | `tesseract.js-core` | 7.0.0 |
| `tessdata/{hun,eng}.traineddata.gz` | `@tesseract.js-data/{hun,eng}` `4.0.0_best_int` | – |

**Frissítés:** `npm pack <csomag>@<verzió>` egy üres mappában, a fájlok másolása, `node tools/check-vendor.mjs --update`, a `sw.js` gyorsítótár-verziójának és a `?v=` számoknak az emelése, majd `node tools/test-csp.mjs`. A licencek a csomagokban vannak (Apache-2.0 / MIT).
