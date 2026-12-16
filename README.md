# Auto26 – Gépjármű állapotfelmérő lap
Mobilra/tabletre optimalizált, build nélküli PWA. Adatok helyben (IndexedDB), JSON export, nyomtatás/PDF.
Futtatás: bármilyen statikus tárhely (GitHub Pages: Settings → Pages → main / root), helyben `python3 -m http.server 8000`.
Az autó-ábra saját, generált rajz: `python3 tools/gen-car.py` → `car.js`.

Dokumentáció: fejlesztőknek `docs/FEJLESZTOI.md`, a felhasználóknak `docs/FELHASZNALOI_KEZIKONYV.md`; szabályok és csapdák: `CLAUDE.md`.
