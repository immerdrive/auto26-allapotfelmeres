# VehicleBuddy – hasznaltauto.hu kitöltő (Chrome-bővítmény)

Kitölti a hasznaltauto.hu **személyautó-feladó** űrlapját a VehicleBuddy felmérés adataival. **Csak kitölt és bepipál: a hirdetést soha nem küldi be**, a telefonszámot, a hitelt, a bérlést és az akciós árat nem érinti.

## Telepítés (fejlesztői módban)
A felhasználóknak az irodai felület *hasznaltauto.hu* oldaláról tölthető le a csomag (`web/letoltes/`, `node tools/pack-extension.mjs` készíti).
1. Chrome → `chrome://extensions` → jobb felül **Fejlesztői mód** be.
2. **Kicsomagolt bővítmény betöltése** → ez a mappa (`extension/`).
3. A bővítmény ikonjára kattintva belépsz ugyanazzal a fiókkal, amit a VehicleBuddy-hoz használsz.

## Használat
1. Nyisd meg a hasznaltauto.hu adminban a **Személyautó felvétele** (hirdetésfeladó) oldalt.
2. Kattints a bővítmény ikonjára, keresd meg az autót (rendszám, márka, modell), jelöld ki, **Kitöltés**.
3. Nézd át az oldalt (a „Kézzel ellenőrizd” lista segít), és te küldd be a hirdetést.

Részletek: `docs/FEJLESZTOI.md` („Chrome-bővítmény”), `docs/FELHASZNALOI_KEZIKONYV.md`.

## Fejlesztés
- A közös fájlok (`data.js`, `leiras*.js`, `config.js`, tokenek, ikonok) másolatban vannak a `lib/` és `icons/` alatt: **`node tools/sync-extension.mjs`**, ha az eredeti változik (a teszt jelzi az eltérést). A `lib/` fájlokat kézzel ne szerkeszd.
- Új verziónál: `manifest.json` verzió emelése, `node tools/sync-extension.mjs`, `node tools/pack-extension.mjs` (a letölthető zip).
- Teszt: `node tools/test-extension.mjs`. A kitöltő DOM-os próbája: `tools/hahu-fixture.html` (a valódi űrlap egyszerűsített mása, a modell/típus/település AJAX-szal töltődik).
