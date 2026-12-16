# Auto26 – Gépjármű állapotfelmérő lap (digitális változat)

## VehicleBuddy: a pilot továbbfejlesztése (2026-12-14-től)
A pilot az Auto26 teljes ügyviteli rendszerévé (VehicleBuddy) bővül: iOS-app (Capacitor) + irodai webes felület, közös háttérrel. Az élő terv, a kérdések és a funkcióazonosítók a „VehicleBuddy projektterv” artifactban vannak; ha a dokumentumok eltérnek tőle, az érvényes.

**Olvasd el először:** `docs/DESIGN.md` (design, elrendezések, átállási sorrend), `docs/design/tokens.css` (az egyetlen forrás színre, sugárra, betűre), `docs/SPEC.md` (funkcióazonosítók), `docs/ARCHITEKTURA.md` (rétegek, hosting, adatvédelem, integrációk, nyitott döntések), `docs/SEMA.md` (adatmodell-terv, jóváhagyásra).

**Munkamód**
- Egy szakasz = egy ág (`design/<szakasz>`, `db/…`, `web/…`, `ios/…`), kis commitokkal; a commit üzenet a funkcióazonosítóval kezdődik: `a-lap: gumik képernyő`.
- Sorrend: tokenek és betűk, majd komponensek, majd új elrendezések. A pilot működését ne told el: offline mentés, szinkron, Supabase-szabályok maradnak. Minden séma-változtatás migrációban legyen, előre jelezve.
- Az állapotfelmérés iPaden fut (vízszintes, 10 lépéses léptető, 40 px-es vezérlők, ≥ 44 px érintési zóna); ezt teszteld először. A lépések sorrendje a pilot szerinti.
- Világos és sötét módot is ellenőrizz minden képernyőn, sortörés és levágott szöveg nélkül.
- A terv mintaadatai (autók, rendszámok, nevek, e-mail-címek) kitaláltak, nem kerülhetnek az éles adatba és a repóba.
- A nyitott döntésekre (`docs/ARCHITEKTURA.md` 7. pont) ne építs.

**Adatvédelem**
- Személyes adat felhős szolgáltatóhoz nem megy; a felhős OCR funkciókapcsoló mögött **ki** van kapcsolva (az API-kulcsot a jogi egyeztetés után kötjük be).
- Az okmánykép a kiolvasás és ellenőrzés után törlődik; a kiolvasott adat marad. Naplózd, ki nyitott meg okmányt.
- A repó privát lesz; a demó előtte átköltözik Cloudflare Pagesre (a GitHub Pages privát repóból nem ingyenes).

**Ne tedd**
- Ne írj be színt vagy sugarat keményen, csak a tokeneket. Ne vezess be új függőséget indoklás nélkül. Titkot ne commitolj.
- A közös magban ne legyen A26-név, domain vagy kulcs (A26-specifikus rész külön). A pilot mai `auto26` nevű tárolóit (IndexedDB, cache) nem szabad átnevezéssel elveszíteni: átköltöztetés kell.
- A `VehicleBuddy_*.zip` és a `VehicleBuddy_Claude_Code_atado.md` az átadó csomag: nem kerül commitba.

## Téma, betűk, tokenek (F1, design/alapok)
- A `style.css` csak tokeneket használ (`docs/design/tokens.css`); az app-specifikus `--paint`/`--paint-ink` a stíluslap elején. Világos / sötét / automatikus téma: `data-theme` a `<html>`-en, a választás `localStorage['vb-theme']` (fiók menü → „Téma”, `setTheme`); az `index.html` korai szkriptje a villogás ellen állítja be.
- Betűk saját tárhelyről (`fonts/`, Inter + Plus Jakarta Sans, woff2), nincs Google Fonts (GDPR).
- Nyomtatás/PDF mindig világos: `#printdoc, .pdf-render` külön szkópban felülírja a tokeneket.
- Az autó-ábra osztályokat kap (`car-body`, `car-glass`, `car-rubber`, `car-line`, `car-guide`, `car-label`), a színek CSS-változók (világos/sötét); a `tools/gen-car.py` ezeket írja ki. A logó sötétben `filter`-rel világosodik.

## Irodai webes felület (F4, `web/`)
Build nélküli, vanilla JS (q13). Belépési pont: `web/index.html` (a GitHub Pages-en `/web/`), a pilot app (`index.html`) érintetlen. Közös: `docs/design/tokens.css`, `fonts/`, `config.js` (Supabase), `data.js` (`vinCheck`). Külön: `web/web.css` (csak tokenek), `web/web.js` (belépés, keret, Projektek lista + Kanban, új projekt, részletpanel), `web/brand.js` (az A26-specifikus név és logó; a mag csak innen olvassa).
- Az adatot közvetlenül a Supabase RLS mögül olvassa; a felület csak a szerepkörhöz igazodik (`canWrite()`: admin, sales). A munkamenet a pilot appéval közös (ugyanaz az origin és kulcs).
- **Állapotváltásnál (`setStage`) a lezárásnál a `closed_at` kitöltése kötelező**: a személyes okmányadat 90 napos törlése (`purge_contact_documents`) ettől számít. Az újranyitás törli.
- Új projekt (`createProject`): jármű → eladó (contacts) → projekt, hiba esetén a létrejött sorok puha törlése. (Tranzakciós függvény későbbi migrációban.)
- A Kanban húzással vált szakaszt (csak admin / sales); a változás a `project_events` naplóba kerül.
- Teszt: a `window.__VB_FAKE` lecseréli a Supabase klienst; headless Chrome + kitalált adat. Éles adatot a tesztbe ne tegyél.
- **Érdeklődők** (`#/leads`, `web/web.js` „Érdeklődők és ügyféllap”): lista + szűrők (érdeklődő / vevő / eladó) + jobb oldali ügyféllap (mezők szerkesztése, kapcsolt autók a `project_contacts` és a projektek eladó/vevő mezői alapján, előzmények a `contact_events` táblából). Az állapotlista az A26-specifikus `brand.js`-ben (`leadStatuses`). **Okmányadat** csak a „Megnyitás” gombbal, az `open_contact_documents` / `save_contact_documents` függvényeken át (naplózódik); a megnyitott adat másik ügyfélre váltáskor eldobódik. A `contact_events` migráció (`20261216100000`) élesítés előtt jóváhagyást kér.
- **Készlet** (`#/stock`, `stockView`): nincs külön tábla, a `projects` aktív sorai a Felkészítés–Üzletkötés szakaszban (`STOCK_STAGES`). 4 összesítő (készleten, készletérték = a listaárak összege, átlagos állásidő, foglalt = üzletkötés), szűrő-chipek szakaszra és „45 napnál régebbi”-re (`STALE_DAYS`), táblázat állásidő szerint csökkenően; a sor a Projektek részletpaneljét nyitja. Állásidő = a bizomány kezdetétől (hiányában a létrehozástól). A kép még helyőrző ikon (nincs fotó-tábla, `project_photos` lásd `docs/SEMA.md`).
- **Okmányok** (`#/docs`, `docsView`; b-ocr): két mód. **Forgalmi (autó):** kép (húzás vagy fájlválasztás) → `Forgalmi.read` (az `ocr.js` és `makes.js` első használatkor töltődik, Tesseract.js a CDN-ről, ~10 MB; a kép nem megy ki) → mezőnként pipa, jelenlegi érték, VIN-ellenőrzőszám, bizonytalan olvasat alapból nincs bepipálva → csak a bepipáltak mennek a `vehicles` táblába, a projekt naplójába is kerül egy sor. **Személyi / lakcímkártya (ügyfél):** a kép mellett kézi beírás (a személyi okmány OCR-je **még nincs**, valódi minta nélkül nem hangolható); mentés a naplózó `save_contact_documents`-szel, csak a kitöltött mezők íródnak, a meglévő adat nem nyílik meg. **A kép csak a böngésző memóriájában él** (`objectURL`), mentés, mégse, kép eldobása vagy képernyőváltás után eldobódik (`docsReset`).
- A `h()` az `aria-*` attribútumokat stringgé alakítja (az `aria-pressed="true"` nélkül a CSS nem találta el, a chipek és a váltók nem látszottak kijelöltnek).
- **Felkészítés** (`#/prep`, `prepView`; f-lap): a Felkészítés és Hirdetés szakaszú aktív autók listája, jobbra a munkalap. **A költségek csak adminnak látszanak és írhatók** (a `costs` RLS-e admin-only; a sales csak a listát és a szakaszváltást kapja). Új költség: típus (az A26-specifikus `brand.js` `costTypes` listája, „Egyéb” megjegyzéssel kötelező), összeg (kötelező, ≥ 0), dátum, „tulajdonosra terhelve” (a levonás szabálya az A26-tól tisztázandó). Törlés puha, kétlépéses („Biztosan?”); minden rögzítés/törlés a projekt naplójába kerül. A számla feltöltése még nincs (R2). „Kész, mehet a hirdetésre” gomb a szakaszt váltja.
- **Riportok** (`#/reports`, `reportsView`): csak a meglévő adatból (időszak 30/90/365/mind): kártyák, tölcsér, készlet állásideje, érdeklődők forrás/állapot szerint, felkészítési költség típus szerint (admin), CSV-export (személyes adat nélkül). Az elutasítási ok és az árrés riportja az adatbevitel után jön.
- **Dokumentáció:** `docs/FEJLESZTOI.md` (fejlesztőknek) és `docs/FELHASZNALOI_KEZIKONYV.md` (az ügyfélnek, felhasználói kézikönyv). **Új vagy megváltozó funkciónál mindkettőt frissítsd.**
- **Beállítások** (`#/settings`, `settingsView`, csak admin; a rail alján a fogaskerék): felhasználók szerepköre (`profiles.role`; a saját szerepkör nem módosítható, hogy ne zárd ki magad; új felhasználót a Supabase Dashboardon kell felvenni), cégadatok (`settings.company`), listák (`list.cost_types`, az „Egyéb” mindig a végén; `list.lead_statuses`), a felhős OCR kapcsoló **csak kijelzés** (adatvédelmi okból nem itt kapcsolható). A `settings` hiányában a `brand.js` alapértékei élnek (`loadSettings`).
- Még nincs: Szerződések (az A26 jóváhagyott szövegeire vár, q17).

## Cél
Az Auto26 (auto26.hu, budapesti használtautó-kereskedő) papír alapú „Gépjármű állapotfelmérő lap"-jának mobilra/tabletre optimalizált, többoldalas webapp (PWA) változata. **Pilot / ügyfélbemutató.** Az értékesítésre átvett autókat a felmérők ezen dokumentálják. A felszereltség-mezők a hasznaltauto.hu mezőit tükrözik, hogy át lehessen másolni (API-integráció egyelőre NEM cél).

Megrendelő/fejlesztő: Boti (ImmerDrive). Nyelv: **magyar** (UI, kommentek, commit üzenetek is).

## Követelmények (a felhasználó kérései)
- Több oldalas app, látható lapozó/stepper, lapozás (gombok + swipe).
- Nagy, kattintható checkboxok; a label is kattintható. Dizájn a papír lapra hasonlít, világos téma.
- Auto26 logó minden oldal tetején (`logo.png`).
- Utolsó előtti oldal: **sérülés / rétegvastagság jelölő** (lásd lent). Bárhova (az autóra) tehető pont, mindegyikhez megjegyzés és fotó.
- Supabase (ingyenes) DB, bejelentkezéssel – **bekötve** (lásd lent).
- Publikus GitHub repo + GitHub Pages a demóhoz.

## Stack
Build nélküli, vanilla HTML/CSS/JS. Nincs npm, nincs framework.
- `index.html` – váz (`#app`, `#toast`, `<dialog id="dlg">`), betölti: `makes.js`, `data.js`, `car.js`, `config.js`, supabase-js (jsDelivr, rögzített verzió), `sync.js`, `app.js`.
- `config.js` – Supabase URL + publishable kulcs (nyilvános, a védelem az RLS).
- `sync.js` – `Sync` modul: bejelentkezés, offline-first szinkron (lásd lent).
- `supabase/` – `config.toml` (auth beállítások) és `migrations/` (séma). `.env.local` (gitignore) – adatbázis-jelszó.
- `makes.js` – a hasznaltauto.hu hivatalos márka–modell listája (`window.MAKES`: `[márka, hahuKód, [modellek]]`), a megrendelőtől.
- `data.js` – `SECTIONS` (műszaki, kényelmi, biztonsági, multimédia (HiFi/multimédia + kiegészítők, a papír lap alapján), egyéb – checkbox listák, a „Klíma" rádiócsoport), `FORMS` (azonosító, dokumentumok, tisztaság, műszaki állapot, szerviz, gumi; `showIf` feltételekkel; mezőtípusok: `text`, `number` (+`unit`, `note`, `max`, `group` – ezres tagolás; csak számjegy, tárolás számjegyekkel), `seg`, `area`, `date` (natív), `combo` (kereshető lenyíló; `strict: true` = csak listaelem, a listákban van „Egyéb”; `opts` lehet függvény), `yearmonth` (`year` + `year_m`), `pick` (natív lenyíló, `opts`; telefonon görgethető választó – pl. tulajdonosok száma), `plate` (maszk: ABC-123 / AA BC-123; `plate_custom` kapcsolóval egyedi/külföldi), `vin` (17 karakter, I/O/Q nem írható), `tire` (205/55 R16; csak a számokat kell beírni)), `BODY_TYPES`/`FUELS`/`COLORS` (ezek NEM a hasznaltauto hivatalos listái – egyeztetni), `REQUIRED` (kötelező alapadatok, az összegzés hiánylistája), `DAMAGE_SUBS`, `PAGES` (10 oldal).
- `app.js` – minden logika: DOM helper `h(tag, attrs, ...kids)`, IndexedDB (`DB`, store `insp`, db `auto26`), hash-routing `#/e/<id>/<oldal>`, lista képernyő, szerkesztő keret, oldal-renderelők (`PAGE_RENDER`), sérülés oldal (`renderDamage`, `openPin`), összegzés (nyomtatás, JSON export, hasznaltauto-másolás), teljes képernyős fotónézegető (`openViewer(pin, index, after)`: lapozás gombbal/húzással, Csere, Törlés megerősítéssel; a jelölés-ablakból, a sérüléslista bélyegképéről és az összegzésből is nyílik).
- `style.css` – téma (`--navy:#0a0a45`, `--red:#ff2e1f`), `.opt` kártyás checkbox, `.seg` gombok, sérülés-ábra stílusok.
- `ocr.js` – `Forgalmi` modul: a forgalmi engedély kiolvasása a készüléken (lásd lent). `forgalmi-teszt.html` – házon belüli tesztoldal hozzá (a fiók menüből is nyílik).
- `sw.js` (network-first cache `auto26-v32`; csak a saját fájlokat és a supabase-js-t cache-eli, a Supabase API-hívásokat soha), `manifest.webmanifest`, `icons/`.
- `car.js` – **generált** autó-ábra (`window.CAR_ART`: `w`, `h`, `fill`, `zones`, `lines`, `hit`). Kézzel ne szerkeszd!
- `tools/gen-icons.py` – az app-ikonok (`icons/`) generátora a `logo.png` betűiből („AUTO” / „26”, fehér alapon; Pillow kell): `python3 tools/gen-icons.py`. Telepíthető PWA: `manifest.webmanifest` (short_name „Auto26”, maskable ikon is), iOS-en `apple-touch-icon.png`.
- `tools/gen-car.py` – a `car.js` generátora (Python, csak standard könyvtár): `python3 tools/gen-car.py`.

## Beviteli formátumok
A `MASKS` (app.js) gépelés közben alakítja/szűri az értéket (`remask`, a kurzor a helyén marad), az eldobott karakterről toast szól. A `fieldNote` adja a mező alatti ✓/⚠ jegyzetet; a `badFields` a hibás formátumú (pl. régebben beírt) értékeket, ezek az összegzés hiánylistáján „(hibás)” jelzéssel szerepelnek.

## Lista képernyő
Kártyánként: rendszám, típus, dátum · felmérő, „Kész ✓” / „N hiányzó adat” (`probCount`: kötelező + hibás formátumú), jelölésszám, felhő ikon (☁ / ⏳). A kártya bárhol koppintva nyílik; a „⋯” gomb műveleti lapot nyit (`itemMenu`: megnyitás, JSON, törlés). Fejléc: koppintható szinkronjelző (`syncNow`) + monogramos fiók gomb (`userMenu`: név módosítása, szinkronizálás, kilépés). Új felmérés: fix alsó sáv (`.bottom-bar`). A menük közös `sheetMenu()`-vel készülnek a `#dlg`-ben.

## Felmérő neve
Első belépéskor az app kötelezően bekéri a teljes nevet (`askName`), és a Supabase fiók `user_metadata.name` mezőjébe menti (`Sync.setName`; offline esetén `localStorage`). A név a fiók menüben (monogram, jobbra fent) látszik és módosítható (a keresztnév a név utolsó szava), a felmérő mezőbe a név kerül. Mentéskor a korábbi, e-mail-címes felmérők nevet kapnak.

## Nyomtatás / PDF
Az összegzés „Nyomtatás / PDF” gombja a papír lap elrendezését adja vissza: a `buildPrint(r)` külön `#printdoc` elemet épít a body végére (a képernyőn rejtett; `@media print` alatt csak ez látszik, A4). A `preparePrint(r)` csak akkor építi újra, ha a felmérés változott (`data-id`, `data-u`); az összegzés előre elkészíti (betöltődnek a képek), a `beforeprint` frissíti. Oldalak: 1. azonosító paraméterek + dokumentumok; 2–6. felszereltség (☒, 3 oszlop, kék fejléc-sáv); 7. tisztaság, műszaki állapot, szerviztörténet, gumik; 8. autó-ábra a jelölésekkel + lista; melléklet: fotók. A választós mezőknél minden lehetőség kiírva, a kiválasztott bekarikázva (`.pp-o.on`). A fotó-melléklet laponként legfeljebb 4 képsor. A `h()` csak egy szintet lapít: beágyazott tömb helyett `flatMap`. Teszt: `--print-to-pdf`, majd `pdftoppm -png`.
- **Telepített appban (standalone PWA) a `window.print()` iOS-en nem csinál semmit**, ezért ott (`isStandalone()`) az `exportPdf(r)` fut: a `makePdf` a `buildPrint` oldalait a képernyőn kívül (`.pdf-render`, 186 mm széles; a CSS-ben minden `#printdoc` szabály `.pdf-render`-re is szól) html2canvas-pro-val képpé, jsPDF-fel A4-es PDF-fé alakítja. Az autó-SVG-t előbb `svgToImg` képpé alakítja beírt számított stílusokkal (különben a zónák feketék lennének). A könyvtárak (`PDF_LIBS`, jsDelivr, rögzített verzió) első használatkor töltődnek be, a service worker előre cache-eli őket. Kész után menü: „Nyomtatás / megosztás” (`navigator.share` fájllal – friss koppintás kell hozzá, ezért külön gomb) és „Letöltés”.

## Kitöltés forgalmiból (helyi OCR)
Az Alap oldal tetején „Kitöltés forgalmiból” (Fotózás / Kép). **A kép nem hagyja el a készüléket** (GDPR miatt döntöttünk így; az Anthropic API-t erre NEM használjuk): Tesseract.js 7.0.0 (jsDelivr, rögzített verzió, WebAssembly; első használatkor ~10 MB, utána a SW és a Tesseract saját IndexedDB-cache-e adja). Csak járműadatot olvasunk ki, a C.1.x (név, cím) mezőket nem; a képet nem tároljuk.
- A valódi minták az **eredeti** forgalmi színes fotói (zöld-sárga guilloche háttér, a kódok – A, B, D.1 … – fehér betűk sötét bordó dobozban; két elrendezés: újabb, ill. régebbi, ahol az E a jobb oszlopban van). Ezeken a teljes oldalas OCR gyenge, ezért a fő út a **kódmezők** felől indul.
- `Forgalmi.read(file)`:
  1. Előfeldolgozás (`toCanvas`): 1800–3200 px, a csatornák maximuma (a bordó doboz és a zöld háttér így szétválik), 1–99 percentilis kontraszt-nyújtás. Közben a `findBoxes` sablonillesztéssel (integrálkép a sötét pixelekről, fél felbontásban; durva, majd finom méretpásztázás a medián dobozmagasság körül; NMS „szélesítéssel”, hogy a „D.1” egész doboza maradjon, ne csak a „.1”) megkeresi a kódmezőket.
  2. A dobozfeliratok egyben olvasódnak (`labelBoxes`: kitöltés a szélekről → a világos betűk feketék lesznek; egy csíkba rakva, angol modell, PSM 6). A `codeBoxes` hozzárendeli a kódokat; az A/B/D.1/D.2/D.3/P.1 oszlopban a pozíció is számít (a legbiztosabb dobozból, a sorközzel); a „D” kódhoz valódi D kell (a 0.2 ne legyen D.2).
  3. Mezőnként (`BOX_FIELD`: kód + legnagyobb szélesség) a doboz jobb oldalán az érték sora vízszintes vetületi profillal (`boxValueRect`; az ékezet-sort csak rövid réssel csatolja), majd több változatban olvasva (Otsu fekete-fehér / szürke, kétféle nagyítás; a szöveges mezők – márka, típus, üzemanyag, szín – a **magyar**, a kódszerűek az **angol** modellel elöl), szavazással; két egyező olvasatnál megáll. Évjáratnál az alvázszám 10. karaktere (modellév) dönt a jelöltek közt; kW/ccm-nél a hosszabb, előtagként egyező érték nyer (96 vs. 9). VIN/rendszám/dátumnál az eltérő második olvasat `alt` (az ellenőrző ablak sárgán kiemeli az eltérő karaktereket).
  4. Ha a doboz-út nem ad értéket: sablon → felirat mellől (teljes OCR, magyar modell; a hátoldali „Kódmagyarázat” blokk nem számít feliratnak) → keresés az egész szövegben (rendszámnál min. 2 valódi számjegy, hogy a motorkódból ne legyen rendszám) → a márka végső esetben az alvázszám gyártókódjából (`WMI`, src „alvázszámból”, az ellenőrző ablak jelzi).
- Formai ellenőrzés: `Forgalmi.extract` (VIN 17 kar., I/O/Q→1/0, ismeretlen WMI-nél egy betű-szám csere, a 12–17. hely számjegy; rendszám ABC-123 / AA BC-123; dátum; márka/modell a `MAKES` listából OCR-tévesztés-súlyozott Levenshtein-távolsággal (`lev`, `CONF` párok 0,4), CEE'D → CEED, BMW 320D → 3-AS SOROZAT, Mercedes C 220 → C-OSZTÁLY; üzemanyag/szín a `FUELS`/`COLORS` szerint, szintén közelítő egyezéssel). Az **évjárat a B mező** (első nyilvántartásba vétel), NEM az I (első magyarországi).
- Eredmény: a fejlesztői próbán (5 valódi fotó, csak a járműadatos rész) 43/45 helyes; az Auto26 első ellenőrzött exportján (2026-12-10, 4 autó, egy duplán; teljes fotók) a 9 fő mezőből 42/45 helyes (a Gázolaj = Dízel egyezőnek számít), hibás: a Mazda VIN-je (két karakter; az eltérő második olvasat miatt sárgán jelölve), a Kia típusa („GYÁRTÁSI ÉV: 2018”-ból „EV2” – javítva: a típusnév csak önálló szóként számít, a szabad keresésben csak pontos egyezés), üres: a Mazda típusa („MAZDAG” – most „6”, bizonytalanként). A műszaki érvényesség kézírásos/bélyegzett: a forgalmi-olvasó NEM olvassa (kivéve a `Forgalmi.FIELDS`-ből); a felmérők kézzel írják be, a mező kötelező (`REQUIRED`), üresen „⚠ Nincs kitöltve” jegyzetet kap, és az összegzés hiánylistáján szerepel.
- Bizonytalan olvasat (`unsure`): rövid típusnév egyetlen összetéveszthető karakterrel a gyártmány után (MAZDAG → 6); az ellenőrző ablakban alapból NINCS bepipálva, a nyers szöveggel. A szavazásban a biztos olvasat előbbre kerül.
- Üzemanyag: a forgalmin „Gázolaj”, az appban „Dízel” (a hasznaltauto.hu-s lista eleme; a megrendelő jóváhagyta, maradhat); a tesztoldal az `Forgalmi.extract` szerint kanonizálva hasonlít (`canon`/`same`).
- Ellenőrző ablak (`ocrReview`): mezőnként pipa; ahol már van eltérő érték, alapból nincs bepipálva („Jelenleg: …”).
- Sablon (`localStorage['auto26-ocr-tpl2']`; a régi kulcs a kódmezők előtti, hibás – az I sorra jelölt évjáratú – sablont tárolta): a tesztoldalon a „Hely jelölése” gombbal az értékre húzott téglalap; a legközelebbi felirathoz viszonyítva (`rel`, a felirat magasságának egységében) és a kép arányában (`page`) is mentődik, így másik másolaton is megtalálja. Csak helyeket tartalmaz; ugyanazon a készüléken az app is használja.
- Teszt: `forgalmi-teszt.html` – több kép, a felismert kódmezők a képen, kiolvasott vs. helyes érték. A „Helyes érték” **üresen indul**: mezőnként „✓ Jó” vagy a helyes érték beírása (korábban a kiolvasottal indult, így az export mindent helyesnek mutatott); az összesítés csak az ellenőrzötteket számolja, az exportban (`v: 2`) az ellenőrizetlen `ok: null` (csak járműadatok). Fejlesztéskor: szintetikus forgalmi-kép PIL-lel + headless Chrome DevTools-protokollon (a `--dump-dom` nem várja meg a workert).

## Felszereltségi szint javaslat (MI)
Az Összegzés oldalon a „Felszereltségi szint” kártya (`trimCard`) → „Javaslat kérése” (`requestTrim`): a Supabase Edge Function (`supabase/functions/felszereltseg/index.ts`) a Claude-ot hívja (`claude-opus-5-5`, webes kereséssel – `web_search_20260318`, max. 4 keresés –, az eredményt a `javaslat` nevű, `strict` sémájú eszközzel adja vissza; `pause_turn` esetén folytatja). **Csak járműadat megy ki**: gyártmány, modell, évjárat, kivitel, üzemanyag, kW, cm³, váltó, a bejelölt extrák és az extrák katalógusa (`extrasCatalogue()`: `[„<rovat>/<slug>”, felirat, rovat]`; rádiócsoportnál a csoport kulcsa, pl. `klima/automata_klima`). Rendszám, alvázszám, név, fotó soha.
- A függvény maga ellenőrzi a felhasználói JWT-t (`/auth/v1/user`), ezért `verify_jwt = false` (`config.toml` `[functions.felszereltseg]`). Kulcs: `supabase secrets set ANTHROPIC_API_KEY=...` – **beállítva** (2026-12-11; ha hiányozna, 503-mal, magyar hibaüzenettel válaszol). Telepítés: `supabase functions deploy felszereltseg --no-verify-jwt --use-api`. A válaszban csak a katalógusban létező kódok maradnak.
- Kliens: `Sync.invoke(név, body)` (150 s időkorlát, a függvény hibaüzenetét dobja). Eredmény a rekordban: `r.ai = { trim: { at, model, candidates:[{name, likelihood, reason, matching, optional, typical_missing}], note, sources, n, pick }, pre: [...] }` – a `sync.js` ezt is feltölti/letölti.
- Javaslat-ablak (`trimSheet`): 1–3 jelölt valószínűséggel, indoklással, „széria / nem széria” extrákkal, forrásokkal. „Ezt választom” → `f.trim` (új mező az Alap oldalon, „Felszereltségi szint”) és `ai.trim.pick`; a „széria, de nincs bejelölve” extrák közül a kiválasztottak bejelölődnek, és bekerülnek az `ai.pre` listába (**MI-becslésként jelölve**).
- MI-jelölés: a felszereltség oldalain sárga, szaggatott keret + „MI” címke (`.opt.ai`), fent sáv „Mind ellenőrizve” gombbal; az elem megérintése után már a felmérő döntése (kikerül az `ai.pre`-ből). Összegzés: sárga címke; nyomtatás: „(MI)” + lábjegyzet, a szint mellett „(MI-becslés)”. A `trimIsAi(r)` igaz, ha az `f.trim` a választott javaslat; kézi átírás után már nem.
- Teszt: headless Chrome-ban a `Sync.invoke` kamu válasszal pótolva. Valódi hívással a felhasználó 1 autón kipróbálta (2026-12-11): jó eredmény; több autós próba még hátravan.

## Mentés
Automatikus, 350 ms debounce, IndexedDB-be (`touch()`), utána `Sync.queue()` (2,5 s múlva feltöltés). Egy felmérés rekord: `{id, created, updated, f:{}, checks:{}, pins:[], prior:'', layout, ai, synced, up}` (`synced` = utoljára feltöltött `updated`; `up` = feltöltött fotók sha1-listája).

## Supabase (felhő)
- Projekt: `auto26`, ref `aowzmlufkqalnfrodubo`, régió eu-central-1, az **immerdrive** Supabase-fiók „immerdrive” szervezetében (NEM a Prestivo-fiókban). CLI-vel linkelve (`supabase link`).
- Séma: `supabase/migrations/*_init.sql` – `public.inspections` (`id` text PK, `plate`, `data` jsonb, `updated` bigint (kliens ms), `deleted` bool – puha törlés, `created_by/updated_by`), RLS: csak `authenticated` olvas/ír, törlés nincs. Fotók: privát `photos` bucket, `<felmérés id>/<sha1>.jpg`, csak JPEG, ≤5 MB.
- Auth: e-mail + jelszó, **nyilvános regisztráció kikapcsolva** (`supabase/config.toml`). Felhasználót a Supabase Dashboardon kell felvenni (Authentication → Users → Add user, „Auto confirm”).
- Szinkron (`sync.js`): offline-first; indításkor és listanyitáskor teljes szinkron (függő törlések → távoli lista → letöltés, ha a felhőben újabb → helyi módosítások feltöltése). Ütközésnél a nagyobb `updated` nyer; a szerkesztőben nyitott felmérést nem írja felül. Fotók: feltöltéskor data URL → Storage, a felhős JSON-ban útvonal; letöltéskor vissza data URL-lé.
- Séma módosítása: új migráció a `supabase/migrations/` alá, majd `supabase db push -p "$SUPABASE_DB_PASSWORD"` (`source .env.local`).
- **Csapda:** a `config.toml`-ban az `[auth.email] enable_signup` valójában az e-mailes BELÉPÉST kapcsolja; maradjon `true`, a regisztrációt az `[auth] enable_signup = false` tiltja.
- **Csapda (függvények):** a Supabase alapból az `anon` szerepkörnek is ad futtatási jogot minden új `public` függvényre; a `revoke ... from public` ezt NEM veszi el, `from anon` is kell. A szerepkör-ellenőrzés `coalesce(auth_role(), '') not in (...)` legyen: a névtelennek nincs szerepköre (`null`), és `null not in (...)` nem igaz, így az ellenőrzés átengedné. Új migráció után anon-hívással (`curl .../rest/v1/rpc/<függvény>` a publishable kulccsal) ellenőrizd.
- **Csapda:** a `supabase config push` a megerősítő kérdésre adott „n” válasz ellenére is élesít. Előtte mindig vesd össze a `config.toml`-t az éles beállításokkal.

## A sérülés-jelölő (a legérzékenyebb rész)
- Az ábra **saját, kódból rajzolt** szedán (nincs licencelt kép). A `tools/gen-car.py` ugyanabból a geometriából készíti a vonalakat, a koppintható panel-zónákat és a sziluettet, így a zónák pontosan a varratvonalakig érnek. Módosítás: a generátorban (Bézier-görbék, `cut()` a görbék kettévágására), utána újragenerálás, majd ellenőrzés headless Chrome-mal (renderelés, a zónák külön színezve).
- **Elrendezés (v5): „kiterített” autó, mint a papír lapon.** Középen felülnézet (eleje fent), két oldalt a kihajtott bal és jobb oldal (eleje fent, kerekek kifelé), fent az eleje fejjel lefelé, lent a hátulja. A kép bal fele mindenhol az autó BAL oldala. A generátor a meglévő nézeteket forgatja/tükrözi (`mapped`), az eleje/hátulja nézetből csak a szélvédő alatti rész marad (`cropped`, Sutherland–Hodgman vágás; a 40 egységnél kisebb maradékok kiesnek).
- Vászon: 980×1270 (álló). Rétegek: `fill` (fehér karosszéria, üveg-, gumi-kitöltés) → zónák (`<path class="pn" data-p="<panel neve>">`, átlátszó, `fill-rule:evenodd`, így a lyukak, pl. a fényszóró, kimaradnak) → `lines` + feliratok (`pointer-events:none`).
- Azonos nevű panel (pl. „Első lökhárító") minden nézeten ugyanaz. A jelölések **nem színezik** a panelt (a felhasználó kérése): csak a pötty látszik. A rajzon a `pinMark()`: sérülés = piros, számozott kerek pötty; rétegvastagság-mérés = vékony sárga X (egymás mellett 3–6 mérés is elfér). A rajzon az adatok csak rámutatáskor látszanak (`.pin-tip` buborék, `hover:hover`), koppintásra a jelölés ablaka nyílik; nyomtatásban az X mellett ott a mért érték (`.mk-v`). A listában és a nyomtatás táblázatában a `pinEl()` címke: sorszám, ill. a mért érték („320 µm”). Telefonon (≤520 px) a rajzon kisebbek a jelek. Az X kis SVG-je nincs `non-scaling-stroke` alatt (különben a PDF-ben megvastagodik).
- Pont tétele: kattintás a vásznon → `onCar(fx,fy)` `Path2D` + `isPointInPath` segítségével ellenőrzi a `CAR_ART.hit` sziluetteken, hogy az autón van-e (±5 egység tűrés). Pin: `{id, panel, view:'all', layout:'v5', x, y (a vászon törtrésze), type:'damage'|'paint', sub, thick (µm), note, photos[] (JPEG data URL, ≤1280 px, q .78)}`.
- Régi elrendezésű pinek (`layout !== LAYOUT`, most `'v5'`) a panel neve alapján a legnagyobb azonos nevű zóna egy biztosan belső pontjára kerülnek (`migratePins`; a pontot a generátor számolja: `CAR_ART.anchors`, a zóna szélektől legtávolabbi pontja; azonos panelen több jelölés kicsit eltolva). DOM nélkül fut, így a sérülés-oldal és a nyomtatás is használja. Panel nélküli régi pin a helyén marad.
- Nagyítás 1× / 1,5× / 2× görgethető tárolóban (`.zoomwrap`); 1×-nél a rajz a képernyő magasságához igazodik (`.canvas.fit`, `--ar` = szélesség/magasság). Nyomtatásban az ábra 118 mm széles. A vonalak `vector-effect:non-scaling-stroke`-kal minden nagyításnál azonos vastagságúak.
- CSS: a `.canvas svg` alatt **ne** legyen általános `*{fill/stroke}` szabály, mert felülírja a generált rajz saját színeit.

## Futtatás helyben
`python3 -m http.server 8000` a projekt mappájában, majd `http://localhost:8000` (a service worker csak http(s)-en fut; az app maga `file://`-ről is működik).

## Fontos tudnivalók / csapdák
- A `h()` helper az `aria-*` attribútumokat stringgé alakítja (`aria-pressed="false"` is kell a stílushoz).
- A `color-scheme` direkt `light` (sötét módú ablakban a dialog különben fehér-fehér lett).
- Dátummező: natív `type=date`, de a tárolt érték a korábbi `ÉÉÉÉ.HH.NN` formátum (oda-vissza konvertálva).
- Headless Chrome-tesztben a valódi IndexedDB megnyitása (virtuális idővel) másodpercekig tart, és közben újrarajzolja az oldalt; a tesztoldalon az `indexedDB`-t le kell cserélni, és a `DB`-t memóriás változattal pótolni. A `focus()` headless módban nem vált ki eseményt, ezért `dispatchEvent(new FocusEvent('focus'))` kell.
- A jelölés-ablak alján nagy „Kész” gomb, mellette csak egy kis kuka-ikon (`.icon-btn`) a törléshez, hogy ne nyomják meg véletlenül (a felhasználó kérése).
- Megerősítés: a böngésző `confirm()`-ja helyett mindenhol a saját `ask(cím, szöveg, gombfelirat, veszélyes)` (Promise<boolean>, külön `#ask` dialog, így a nézegető fölött is megjelenik). Az eredményt a gombok közvetlenül adják vissza, mert headless Chrome-ban a dialog `close` eseménye nem fut le.
- Fotó: telefonon/tableten (`canCapture()` = `pointer: coarse`) két gomb: „📷 Fotózás” (`capture="environment"`, közvetlenül a hátsó kamera) és „🖼 Feltöltés” (galéria, több kép); asztali gépen csak feltöltés. A nézegetőben: Újrafotózás / Csere / Törlés.
- Az előnézeti (Claude artifact) másolatban `window.confirm` kiiktatva, és nincs `sw.js`; ez csak a sandbox miatt kellett, a repóban nem releváns.
- Ikonok: emoji helyett mindenhol vonalas SVG ikonok (`ICONS` + `ico(név)` az app.js-ben, `currentColor`); a `sheetMenu` elemei `[ikon, felirat, művelet, osztály]`; kereső: `searchBox()`. A mezőjegyzetek belül „✓ ”/„⚠ ” jelölővel kezdődnek (ebből dől el, hibás-e), megjelenítéskor a `noteContent()` ikonra cseréli. Tipográfiai jelek (✓, ‹ ›, ▾, ●/■, ⋯) maradhatnak.
- Felszereltség-kereső (`checkPage`): ha a kereső fókuszban van, az elemek és a × gomb koppintása (`keepKb`: `touchend` + `preventDefault`, kézi `inp.click()`; egérnél `mousedown` + `preventDefault`) nem veszi el a fókuszt, így a billentyűzet nyitva marad (a `<label>` különben a rejtett checkboxra tenné a fókuszt). Pipálás után a keresett szó kijelölve marad, a következő gépelés felülírja; a keresőbe koppintva az egész szöveg kijelölődik. 10 px-nél nagyobb elmozdulás görgetés, nem jelöl.
- Fotónézegető: a kép `position:absolute` + `object-fit:contain` a `.vw-stage`-ben. **Ne** grid + `max-height:100%` legyen: iOS Safari-n az álló kép így rálógott a gombsorra (headless Chrome-ban nem jön elő).
- Vízszintes túlcsordulás elkerülése: `.dmg-wrap`/`.list{grid-template-columns:minmax(0,1fr)}`, `min-width:0`; telefonon (≤520 px) kisebb logó, rövid szinkron-felirat (`SYNC_SHORT`), levágható rendszám-chip. A lépéssort **ne** `scrollIntoView`-val görgesd (az a body-t is elgörgette oldalra → „elcsúszott” oldal), hanem `scrollLeft`-tel.
- Túlcsordulás-teszt: headless Chrome-ban iframe-ekben 360/375/390/768/1032 px szélességen végigjárni az oldalakat, és jelezni minden elemet, ami kilóg (a headless ablak min. ~500 px széles, ezért kellenek az iframe-ek).

## Jogosultság
Az autó-ábra saját, generált rajz (`tools/gen-car.py`), licencgond nincs. A korábbi stock kép (`car.jpg`) és a `mask.png` törölve; soha nem került fel a GitHubra.

## Nyitott feladatok
1. GitHub: a repo `immerdrive/auto26-allapotfelmeres` (a GitHub szervezet neve valószínűleg `immer-drive`); a Claude GitHub App telepítése jóváhagyásra vár, addig kézi push. Utána GitHub Pages: Settings → Pages → `main` / root.
2. Supabase: bekötve; teljes körű teszt valódi felhasználóval, igény esetén szerepkörök (pl. csak saját felmérések).
3. Az ábra igény szerinti finomítása a generátorban (pl. kombi/SUV változat).
4. Telefonos használat próba (a rajz kicsi, a nagyítás segít); igény esetén a nézetek külön lapfülekre bonthatók.
5. A hasznaltauto.hu-mezők pontos megfeleltetése, ha az ügyfél kéri.
6. **Függő, mindig rákérdezni** (a felhasználó kérése): (a) forgalmi-kitöltés: KÉSZ, helyi OCR-rel (lásd fent); az Auto26 házon belül teszteli valódi forgalmikon, a sablont / exportot visszaküldhetik a hangoláshoz; (b) felszereltségi szint javaslat: KÉSZ és élesben működik (API-kulcs beállítva, 1 autón jó eredménnyel tesztelve) – további tapasztalatokra rákérdezni. Gyári felszereltség VIN-ből csak fizetős szolgáltatótól (pl. JATO VINView) – árajánlat kell.
