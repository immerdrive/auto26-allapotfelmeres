# VehicleBuddy – fejlesztői dokumentáció

Ez a dokumentum az új fejlesztőnek szól: hogyan épül fel a rendszer, hogyan futtasd, hogyan változtass rajta úgy, hogy ne törj el semmit. A részletes terv a `docs/` többi fájljában van (lásd „Hol találok mit”); a gyors szabályok a `CLAUDE.md`-ben. Ha eltérés van, a „VehicleBuddy projektterv” artifact az érvényes.

## 1. Mi ez

Az Auto26 (budapesti használtautó-kereskedő, **kizárólag bizományi értékesítés**) ügyviteli rendszere. Két felület, közös háttérrel:

| Felület | Hol | Kinek |
|---|---|---|
| **Állapotfelmérő app** (a „pilot”) | repó gyökere: `index.html`, `app.js`, `sync.js`, … | felmérők, iPaden / telefonon, offline is |
| **Irodai webes felület** | `web/` | értékesítők, admin, asztali böngészőben |
| Háttér | Supabase (Postgres, auth, tároló, függvények), EU | mindkettő |

Az autó útja 8 szakasz: Lead → Bevét → Felmérés → Felkészítés → Hirdetés → Értékesítés → Üzletkötés → Lezárás (`projects.stage`).

## 2. Technológia és alapelvek

- **Build nélküli, vanilla HTML/CSS/JS.** Nincs npm, nincs framework. Új függőséghez indoklás kell.
- **Tokenek:** színt, sugarat, betűt csak a `docs/design/tokens.css`-ből használj; keményen beírt érték nincs. Világos és sötét mód minden képernyőn kötelező (`data-theme` a `<html>`-en, `localStorage['vb-theme']`).
- **Betűk saját tárhelyről** (`fonts/`), nincs Google Fonts (GDPR).
- **Magyar** a felület, a komment és a commit üzenet is.
- **A közös magban nincs A26-név, domain vagy kulcs;** az A26-specifikus rész külön van (`web/brand.js`: név, logó, állapotlisták, költségtípusok).
- **A pilot működését nem szabad eltörni:** offline mentés, szinkron, Supabase-szabályok. A pilot IndexedDB- és cache-neve (`auto26`) nem nevezhető át veszteség nélkül.
- **Adatvédelem:** személyes adat felhős szolgáltatóhoz nem megy (a felhős OCR ki van kapcsolva). Külső szolgáltatóhoz csak járműadat mehet (VIN-lekérdezés, MI-szintjavaslat). Az okmánykép a kiolvasás után törlődik; a személyes adat megnyitása naplózódik.

## 3. Futtatás helyben

```
python3 -m http.server 8000        # a repó gyökerében
```

- Pilot: `http://localhost:8000/` · Irodai felület: `http://localhost:8000/web/`.
- A service worker csak http(s)-en fut; a pilot `file://`-ről is megnyílik.
- Az irodai felületen belépéshez Supabase-felhasználó kell (Dashboard → Authentication → Users → Add user, „Auto confirm”). A szerepkör a `profiles` táblában van (`admin` / `sales` / `inspector`).
- Titkot ne commitolj. Az adatbázis-jelszó a `.env.local`-ban van (gitignore). A `config.js`-ben csak a publikus (publishable) kulcs van; a védelem az RLS.

## 4. A repó felépítése

```
index.html app.js sync.js style.css data.js ocr.js car.js makes.js   a pilot (állapotfelmérő)
web/            irodai webes felület (index.html, web.js, web.css, brand.js)
docs/           DESIGN, SPEC, ARCHITEKTURA, SEMA, FEJLESZTOI, FELHASZNALOI_KEZIKONYV, design/tokens.css
supabase/       config.toml, migrations/, functions/, tests/
fonts/ icons/   betűk, ikonok       tools/   generátorok (gen-car.py, gen-icons.py)
```

- `car.js` **generált** (`python3 tools/gen-car.py`), kézzel ne szerkeszd.
- A `VehicleBuddy_*.zip` és `VehicleBuddy_Claude_Code_atado.md` az átadó csomag: **nem kerül commitba.**

### Pilot (állapotfelmérő)
`app.js` minden logikát tartalmaz (DOM helper `h()`, IndexedDB, hash-routing `#/e/<id>/<oldal>`, 4 lépéses szerkesztő (`PAGES`: Alap, Telepi, Felszereltség, Összegzés; a Telepi és a Felszereltség részeit a `SUBS` adja, a fejlécben „kicsúszó” `.substeps` sor, az Előző/Következő a `FLOW()` szerint megy, az URL `#/e/<id>/<oldal>/<rész>`; a Telepi felmérés részei: jelölések / gumik / állapot (+ szerviz); külső ábra `car.js`; a belső tér 7 képes nézet: `belso-nezetek.js` + `img/belso/*.webp`, a zónák kézzel mért sokszögek 2048×1536-os koordinátákban; ellenőrzés: egy átlátszó színezett átfedéssel kirajzolni, lásd a git-előzményt), sérülés-jelölő, összegzés, nyomtatás/PDF). `sync.js` az offline-first szinkron (ütközésnél a nagyobb `updated` nyer; fotók: data URL ↔ Storage). `ocr.js` a forgalmi helyi OCR-je (Tesseract.js). Az MI-szintjavaslat a `supabase/functions/felszereltseg` Edge Function. A részletek a `CLAUDE.md`-ben vannak; itt csak a legfontosabb csapdák:

- **Telepi felmérés (2026-12-17):** új felmérés csak rendszámot kér (`newInspection`). A jelölés új mezői: `area` (`ext`/`int`), `subs` (tömb; a `sub` az összefűzött régi alak, a szinkron miatt marad); a `migratePins` a régi jelöléseket átviszi. A sorszám típusonként 1-től (`pidx`: külső előbb, aztán belső). Rétegvastagság az alapértelmezett (`dmgType = 'paint'`). Diktálás: `micBtn` + `huNumber` (`data.js`; Web Speech API, `hu-HU`, az iPad Safari hangfelismerése Apple-szerveren fut, csak szám hangzik el). Az oldal-azonosító `telepi` (régen `serules`); az `allapot` és a `szerviz` oldal ide olvadt (`TELEPI_TABS`).
- A `h()` csak egy szintet lapít; beágyazott tömb helyett `flatMap`.
- A sérülés-ábra generált; a `.canvas svg` alatt ne legyen általános `fill/stroke` szabály.
- Az `iOS` fotónézegetőben a kép `position:absolute` + `object-fit:contain` (ne grid + `max-height`).
- Headless Chrome-ban a `focus()` nem vált ki eseményt, a dialog `close` esemény sem fut; lásd a `CLAUDE.md` „csapdák” részét.

### Irodai webes felület (`web/`)
Egy IIFE (`web.js`), állapot az `S` objektumban, `render()` / `renderBody()` újrarajzol, a képernyők `…View()` függvények. Képernyők:

| Útvonal | Függvény | Megjegyzés |
|---|---|---|
| `#/projects` | `projectsView` | lista + Kanban (húzással szakaszváltás), részletpanel (`drawer`) |
| `#/leads` | `leadsView` | érdeklődők, ügyféllap, előzmények (`contact_events`), naplózott okmányadat |
| `#/stock` | `stockView` | készlet (nincs külön tábla: aktív projektek Felkészítés–Üzletkötés) |
| `#/docs` | `docsView` | forgalmi helyi OCR + személyi adat kézi beírás; a kép csak memóriában |
| `#/prep` | `prepView` | felkészítés, munkalap költségekkel (csak admin) |
| `#/reports` | `reportsView` | riportok (szűrők: időszak, felelős, márka; diagramok a `web/charts.js` `window.VBC` elemeivel: `line`, `hist`, `donut`, `table`), CSV-export |
| `#/settings` | `settingsView` | csak admin: felhasználók (meghívás, szerepkör, letiltás), cégadatok, listák (`settings` tábla), funkciókapcsolók kijelzése |

- Új képernyő: a `NAV` tömbben a 4. elem `true`, a `render()`-ben a `body` és a topbar-vezérlők, a `bodyView()`-ban a route.
- A `h()` az `aria-*` attribútumokat stringgé alakítja; a CSS `[aria-pressed=true]`-ra támaszkodik.
- **Szakaszváltás (`setStage`):** a `Lezárás`-nál a `closed_at` kitöltése kötelező (a 90 napos személyi adat törlés ettől számít); újranyitáskor törlődik. Minden változás a `project_events` naplóba megy.
- Jogosultság a kliensen csak a megjelenítéshez van (`canWrite()`, `isAdmin()`); **az igazi védelem az RLS.**

## 5. Adatbázis

A séma a `supabase/migrations/*.sql`-ben van, időrendben; a modellt a `docs/SEMA.md` írja le. Főbb táblák: `profiles` (szerepkörök), `vehicles`, `projects`, `project_events`, `project_finance` (csak admin), `contacts`, `contact_events`, `contact_documents` (zárt, csak függvényeken át), `project_contacts`, `costs` (csak admin), `contracts`, `templates`, `listings`, `invoices`, `calendar_events`, `vin_lookups`, `access_log`, `settings`, `inspections` (a pilot felmérései).

**Szabályok**
1. Minden sémaváltozás **migrációban** legyen, előre jelezve, és ne futtasd az élesre jóváhagyás nélkül: `set -a; source .env.local; set +a; supabase db push -p "$SUPABASE_DB_PASSWORD"`.
2. Új tábla: `enable row level security`, szerepkör-szabályok `coalesce(public.auth_role(), '') in (...)` alakban, `revoke all … from anon`.
3. Új `public` függvény: a Supabase alapból az `anon`-nak is ad futtatási jogot, és a `revoke … from public` ezt **nem** veszi el; `from anon` is kell.
4. Migráció után ellenőrizd névtelen hívással (publishable kulcs): `…/rest/v1/<tábla>` → 401, `…/rest/v1/rpc/<függvény>` → hozzáférés megtagadva.
5. A PostgREST sémagyorsítótára pár másodpercig késhet (átmeneti 404 az új táblára).
6. `supabase config push` **élesít a „n” válasz ellenére is**; előtte vesd össze a `config.toml`-t az éles beállítással. A `[auth.email] enable_signup` valójában az e-mailes belépést kapcsolja (maradjon `true`); a regisztrációt az `[auth] enable_signup = false` tiltja.
7. A `supabase/tests/*.sql` szerepkör-tesztek `auth.users`-be szúrnak, ezért **éles adatbázison nem futtathatók**; dev projektben igen (még nincs).

**Személyes adat:** a `contact_documents`-nek nincs közvetlen joga; az `open_contact_documents(id)` és `save_contact_documents(id, jsonb)` függvényeken át érhető el, mindkettő az `access_log`-ba naplóz. A `purge_contact_documents` naponta (pg_cron, 03:15 UTC) törli az okmányadatot, ha az ügyfél minden projektje 90 napja le van zárva.

### Felhasználók meghívása
`supabase/functions/felhasznalok/` (Edge Function, csak admin): `list`, `invite`, `resend`, `link`, `disable`, `enable`. Az `invite` az Auth `inviteUserByEmail`-jét hívja, a `handle_new_user` trigger létrehozza a profilt, a függvény beállítja a szerepkört. A levélsablonok (`supabase/templates/`) a mi oldalunkra mutatnak (`token_hash` + `verifyOtp`), nem a Supabase-es hosszú linkre, hogy az e-mail-szkennerek ne égessék el az egyszer használatos tokent. A jelszó-beállító oldal a `web.js` `renderSetPassword`-je; ugyanez szolgálja az „Elfelejtettem a jelszavam” folyamatot. Élesítéshez kell: a függvény telepítése, SMTP (a beépített küldő csak a csapattagoknak ad), a sablonok és a redirect-engedélylista élesítése (`config push` csapda, lásd fent). A logika (`logic.ts`) Deno nélkül, node-ban tesztelhető.

## 6. Tesztelés

Nincs tesztkeretrendszer; az ellenőrzés headless Chrome-mal megy, **kitalált adattal** (éles adatot a tesztbe ne tegyél, a minta autók, nevek, e-mailek nem kerülhetnek a repóba).

- Irodai felület: a `window.__VB_FAKE` egy memóriás Supabase-klienst ad a valódi helyett (táblák, `select/eq/order/insert/update`, `rpc`, `auth`). Chrome DevTools-protokollon: oldal betöltés, kattintás, képernyőkép, adatellenőrzés. A tesztszkriptek és a Chrome-profil **ne a repó mappájában** keletkezzenek (ellenkező esetben a `git add -A` bevisz mindent; ez egyszer megtörtént, az `ow/` a `.gitignore`-ban van).
- Irodai felület: szerepkörönként (admin / sales / inspector) × 1440 / 1024 / 820 / 390 px × világos / sötét végig kell járni minden képernyőt; keresd a vízszintes kilógást (`documentElement.scrollWidth`). Szűk képernyőn (≤ 640 px) a felső sáv törik, a táblák a kártyán belül görgethetők. A felmérő csak a Projektek és a Készlet menüt látja (`INSPECTOR_NAV`). Látható billentyűzetes fókusz (`:focus-visible`), az oldalcím képernyőnként változik.
- Pilot: iPad vízszintes (először!), álló, telefon; világos és sötét; túlcsordulás-teszt 360–1032 px-en iframe-ekkel. A szinkront és a PDF-et minden átállás után újra ki kell próbálni.
- Az OCR-t valódi forgalmin kell mérni (`forgalmi-teszt.html`).

## 7. Munkamód

- Egy szakasz = egy ág (`design/…`, `db/…`, `web/…`, `ios/…`), kis commitokkal; a commit üzenet a funkcióazonosítóval kezdődik (`a-lap: gumik képernyő`). Funkcióazonosítók: `docs/SPEC.md`.
- Egy ág → egy PR → `main`. A `main`-be merge és az éles migráció csak a megrendelő jóváhagyásával.
- A GitHub Pages a `main`-ből épít (a demó). **A repó privát lesz, a demó előtte átköltözik Cloudflare Pagesre** (a GitHub Pages privát repóból nem ingyenes); ez még nem történt meg.
- A nyitott döntésekre (`docs/ARCHITEKTURA.md` 7. pont) ne építs.

## 8. Mi van kész, mi nincs

| Kész | Még nincs |
|---|---|
| Pilot + F1 (tokenek, sötét mód) + F2 (iPad elrendezés) | iOS-app (Capacitor, TestFlight) |
| Séma (migrációk 1–7 élesen), szerepkörök, RLS | R2 és aláírt URL-es feltöltés (a fotók még Supabase Storage-ban) |
| Irodai felület: Projektek, Érdeklődők, Készlet, Okmányok, Felkészítés, Riportok, Beállítások, Szerződések (mentéssel, MINTA szöveggel) | Szerződések **jóváhagyott szövege** (q17; a szerkesztő kész, a szöveg az A26-tól jön) |
| VIN-ellenőrzés (ISO 3779), forgalmi helyi OCR, MI-szintjavaslat | VINdata, Billingo, Naptár/Gmail, Használtautó.hu-bővítmény |
| Fotószerkesztő és automatikus korrekció, **csak frontend** (`web/foto.html`, f-szerk / f-auto) | Fotók tárolása és feltöltés (R2, `project_photos`), iPhone-os irányított fotózás, szenzoros kiegyenesítés, 3D LUT |
| | személyi okmány OCR, elutasítási ok, jutalék/árrés rögzítése |

## 9. Hol találok mit

| Kérdés | Fájl |
|---|---|
| Szabályok, csapdák, a pilot részletei | `CLAUDE.md` |
| Design, elrendezések, átállási sorrend | `docs/DESIGN.md`, `docs/design/tokens.css` |
| Funkcióazonosítók | `docs/SPEC.md` |
| Rétegek, hosting, adatvédelem, integrációk, nyitott döntések, fotókorrekció | `docs/ARCHITEKTURA.md` |
| Adatmodell | `docs/SEMA.md` |
| Felhasználói leírás (az ügyfélnek) | `docs/FELHASZNALOI_KEZIKONYV.md` |

### Rendezés, megjegyzett szűrők, gyorsbillentyűk (`web/web.js`)
- `sortTh(nézet, kulcs, felirat, osztály)` rendezhető `<th>`-t ad (`aria-sort`, gomb); `sortRows(nézet, lista, getterek)` rendez (`PROJ_SORT`, `STOCK_SORT`; a `null` mindig a végére). Állapot: `S.sort` → `localStorage['vb-sort']`; harmadik kattintás törli (alapsorrend: Projektek a lekérdezés szerint, Készlet állásidő csökkenően).
- A szűrők (`stage`, `kstage`, `cfilter`) a `renderBody()`-ban mentődnek (`vb-filters`), indításkor visszaállnak; a keresőszöveg szándékosan nem. A „Szűrők törlése” (`#clr`) a `filtersOn(route)` alapján jelenik meg.
- Gyorsbillentyűk: egyetlen `document` `keydown`; nem fut beírás közben (input/textarea/select) és nyitott `dialog` alatt; `g` + betű (1,5 s) navigál (`GO`), `/`, `n` (a topbar első elsődleges gombja), `j`/`k` (a sorok `tabindex`-e), `?` súgó. Új útvonal esetén a `GO` és a súgó listáját is bővítsd.

### hasznaltauto.hu oldal (`#/hahu`, `hahuView`; h-hahu előkészítése)
A letöltő / telepítő oldal és a bővítmény (`extension/`) is kész, a bővítmény **béta** (a valódi hasznaltauto.hu-n még nincs kipróbálva). A letölthető csomag a repóban van: `web/letoltes/vehiclebuddy-hasznaltauto.zip` + `bovitmeny.json` (verzió a `manifest.json`-ból, méret, SHA-256, forrás-hash). **Az `extension/` változásakor** futtasd: `node tools/sync-extension.mjs` (közös fájlok másolata), majd `node tools/pack-extension.mjs` (zip + json; a `--check` hibával áll meg, ha a csomag elavult, a `test-extension.mjs` is ezt ellenőrzi), és emeld a `manifest.json` verzióját. Az oldal a `letoltes/bovitmeny.json`-t olvassa (`loadHahuInfo`), a gomb a zipre mutat (same-origin, a CSP-t nem érinti). A `settings['hahu.extension'] = { url, version, note }` (Beállítások → „hasznaltauto.hu bővítmény”, admin; az `url` csak `https:`, `httpsUrl` ellenőrzi) **felülírja** a beépített csomagot (pl. Chrome Web Store-hivatkozás). Nem Web Store-os terjesztés: fejlesztői módú, kicsomagolt betöltés. Nincs migráció (a `settings` tábla kulcs-érték). Billentyű: `g`, majd `h`. **A bal sávban nincs menüpontja** (`NAV` 6. eleme = rejtett): a Beállítások → „hasznaltauto.hu bővítmény” harmonika az `hahuView()`-t ágyazza be, a Profil és súgó ablakból (admin / sales) a `#/hahu` oldalra visz; a `g`+`h` megmaradt. A letöltő kártyán húzható csempe (`DownloadURL` dataTransfer) a `chrome://extensions` oldalra húzáshoz; **Chrome-ban még nincs kipróbálva** (headless nem tudja), a letöltés + kézi lépések a tartalék.

### Fotófeltöltés előkészítése (`web/foto-feltoltes.js`, f-szerk; **a tárolás még nincs**)
A kliens oldala az R2-höz, a háttér nélkül kész és tesztelt; **még sehol nincs bekötve a felületbe** (a fotószerkesztő továbbra is csak a böngészőben dolgozik). Tartalma:
- `prepare(file)`: a képből **újrakódolt** JPEG-ek: munkakép (≤ 1600 px, q 0,86) és bélyegkép (≤ 360 px, q 0,8) + SHA-1. **Az eredeti fájl és az EXIF (GPS, készülék) nem megy ki**: a vászon-újrakódolás eldobja (ellenőrizve: az eredeti EXIF-es, a kimenet nem).
- `makeKey(projekt, fotó, fajta)` → `<projekt>/<fotó>/{thumb|work}.jpg`; csak betű/szám/`_`/`-` marad, a fájlnév nem kerül a kulcsba.
- `createQueue(store)`: **tartós sor** (`idbStore`: IndexedDB `vb-foto-queue`; `memoryStore` a teszthez). A kulcs egyben a feladat azonosítója, ezért idempotens (ismételt sorba állítás nem duplikál; kész feladatot csak más SHA-1 állít újra sorba). A bélyegkép előbb megy. Hiba esetén exponenciális várakozás (1 s … 60 s), `MAX_TRIES` = 6 után `failed`, `retryFailed()` kézzel visszaállítja; egyszerre egy `drain` fut; a kész feladat nem tartja a képet.
- **Transport-szerződés** (a Worker/R2 ide kapcsolódik): `transport.upload({ key, blob, contentType, meta })` (hiba esetén dobjon; a kulcsra újrafeltöltés felülír), opcionálisan `transport.ready()` (hamis = nincs belépve/beállítva: a sor vár, a próbaszám nem nő). A Worker a Supabase JWT-t ellenőrzi és aláírt URL-t ad; a `project_photos` migráció előtt SQL-jóváhagyás kell.
- Teszt: `node tools/test-foto-feltoltes.mjs` (sor, újrapróbálás, kulcs, sha1); a vászon és az IndexedDB headless Chrome-ban is kipróbálva (EXIF nélküli kimenet, a sor újratöltés után is megvan).

### Felszereltség-listák (pilot `data.js`, `SECTIONS`)
- A rovatok és a feliratok **betűre** a hasznaltauto.hu admin hirdetésfeladó űrlapját követik (a Chrome-bővítmény a feliratok alapján jelöli ki a mezőket), a sorrend az űrlap oszlopain lefelé olvasva; az egyetlen szándékos eltérés a „keveset futott” (helyesen írva; a hasznaltauto.hu-n „keveset futtott”): ezt a Chrome-bővítménynek kell megfeleltetnie (felirat-alias). Rovatok: `muszaki` (+ `klima` rádiócsoport), `kenyelmi`, `biztonsagi`, `multimedia` (csak HiFi), `kiegeszito`, `egyeb` (Egyéb információk). A lépések (`PAGES`) száma 10 maradt: az „Egyéb” lépés két rovatot mutat (`PAGE_SECTIONS`, `pageSecs`), a `checkPage` több rovatot is kezel; a tárolás rovatonként külön (`checks.<rovat>`).
- A jelölés azonosítója a felirat `slug`-ja, ezért az átnevezés/áthelyezés a `CHECK_REMAP`-ben szerepel (régi → új `rovat/azonosító`), a `migrateChecks` (app.js) alkalmazza a felmérés megnyitásakor, nyomtatáskor, és az `ai.pre` / MI-jelölt listákon is; idempotens. Új felirat-változtatásnál bővítsd a `CHECK_REMAP`-et.
- A kék „kedvenc felszereltség” blokk a hasznaltauto.hu űrlapján a teljes lista elején ismétlődik; az nem külön lista.

### VIN-lekérdezés (VINdata.io; `supabase/functions/vindata/`, pilot `app.js` „VIN-lekérdezés”)
- **Edge Function** `vindata` (`index.ts` + függőségmentes `logic.ts`): csak bejelentkezett felhasználó (JWT az Auth szerveren, `verify_jwt = false`). Csak az alvázszám megy a szolgáltatóhoz (`GET https://vindata.io/api/public/vin-decode?vin=…&features=1`, `x-api-key` fejléc; a kulcs sosem kerül a kliensbe). A választ a `normalise` rövidíti (jármű-adatok, `options`, `equipment_features`; az alap és a `normalized`/`enriched` szerkezetet is megérti, mert a valódi `equipment_features` helyét még nem láttuk). Hibakódok → magyar üzenet (`errorFor`; a sikertelen lekérdezés a szolgáltatónál nem fogyaszt keretet). Teszt: `node --experimental-strip-types tools/test-vindata.mjs`.
- **Kulcs:** `supabase/functions/.env` (gitignore-olt; sablon: `.env.example`, egyetlen sor: `VINDATA_API_KEY=`). Feltöltés: `supabase secrets set --env-file supabase/functions/.env`; telepítés: `supabase functions deploy vindata --no-verify-jwt --use-api` (külön jóváhagyás). Kulcs nélkül a függvény 503-mal, magyar üzenettel válaszol.
- **Kliens:** az Alap oldalon az alvázszám mező alatt (`vinBox`), csak `vinOk` (formailag érvényes, észak-amerikai VIN-nél az ellenőrzőszám is) esetén aktív; `vinLookup`: bejelentkezés/internet ellenőrzés → **jóváhagyó ablak** (díjköteles, az alvázszám kiírva) → `Sync.invoke('vindata')`. Az eredmény a felmérésben `rec.vd = {vin, at, source, vehicle, options, features}` (szinkronizálódik a `data.vd` mezőben, séma-változtatás nélkül); ugyanarra a VIN-re nem kérdez újra (`vinSheet` nyílik). Az eredmény **még nem tölti ki** az autó adatait és a checkboxokat: a leképezést az első valódi válasz alapján írjuk (VINdata-feliratok → a felmérő listái, `MI`-jelöléssel és ellenőrzéssel).

### Chrome-bővítmény: hasznaltauto.hu kitöltő (`extension/`, Manifest V3)
- **Mit csinál:** a hasznaltauto.hu személyautó-feladó űrlapját (`form#adInsertion`) tölti ki a felmérés adataival; **csak kitölt és bepipál, soha nem küld** (nincs kód, ami a „Hirdetésfeladás folytatása” gombra kattintana vagy az űrlapot elküldené; a próba ezt ellenőrzi). Nem érinti: telefonszám, hitel, bérlés, akciós ár; nem szed le pipát.
- **Felépítés:** `popup.js` (belépés, autólista, kitöltés indítása), `mapping.js` (tiszta függvény: felmérés → kitöltési terv, node-ban tesztelhető), `fill.js` (content script, a `admin.hasznaltauto.hu`-n; beírja a terv értékeit, és jelentést ad vissza). Build nincs; függőség nincs (a Supabase-t sima `fetch`-csel hívja, supabase-js nélkül).
- **Belépés és adat:** e-mail + jelszó a Supabase Auth-on; a munkamenet **csak a böngésző-munkamenetig** él (`chrome.storage.session`), jelszót nem tárol. Az adatot az RLS mögül olvassa (`inspections`, a vételár a `projects.list_price`-ból, a leírás záró blokkja a `settings['listing.description']`-ből): ugyanaz a jogosultság, mint az appban. MFA még nincs bekötve (lásd `docs/TODO.md`).
- **Megfeleltetés:** gyártmány/modell/kivitel/szín/gumi **szöveg** szerint, üzemanyag/váltó/okmányok/állapot **érték** szerint. Üzemanyag: Benzin 1, Dízel 2, Benzin/Gáz 3, Hibrid (benzin) 11, Hibrid (dízel) 12, Plug-in hibrid 5, Elektromos 6, LPG 8, CNG 9, Hidrogén 16. Váltó: Mechanikus `M0`, Automata `A0`. Szín: „Arany” → aranysárga. A modell és a típus AJAX-szal töltődik: a kitöltő megvárja. A típust a „Felszereltségi szint” alapján keresi (egyértelmű találatnál); ha nincs, jelzi.
- **Felszereltség:** a checkbox-feliratból `slug` készül (ugyanaz, mint az appban), és a rovat (`m_e`, `k_e`, `b_e`, `a_e`, `ki_e`, `e_e` + `klima` rádió) szerint egyeztet; alias: „keveset futtott” → `keveset_futott`. A régi azonosítókat a `CHECK_REMAP` viszi át (másolaton). Ami nincs a hasznaltauto.hu listáján, a jelentésben szerepel. Az oldal „automatikus extra lista” funkciója átírhat, ezért a kitöltő 1,2 s múlva még egyszer ellenőriz.
- **Javaslatok** (alapból ki, a popupban kapcsolható): állapot (nincs sérülés-jelölés → Normál, van → Sérült), okmányok jellege és érvényessége (a „Magyarországi”, a forgalmi és a lejárati dátumok alapján). A felmérő hagyja jóvá.
- **Leírás:** a `leiras.js` kimenete; csak **üres** mezőbe ír. **Telephely** (vármegye, település, cím): a popupban adható meg, `chrome.storage.local`-ban él.
- **Közös fájlok:** `data.js`, `leiras*.js`, `config.js`, tokenek, ikonok másolatban (`node tools/sync-extension.mjs`); a `tools/test-extension.mjs` jelzi az eltérést. Teszt: `node tools/test-extension.mjs` + a `tools/hahu-fixture.html` az űrlap egyszerűsített mása (headless Chrome-ban a `fill.js` ezen próbálható, `chrome.runtime` kamuval).
- **Nincs még:** Chrome Web Store-os közzététel (egyelőre kicsomagolt, fejlesztői módú telepítés), MFA, a hajtás/ajtók/tömeg/kárpit/tető mezők (nincs adat az appban), fotó-feltöltés (R2-vel együtt), a hasznaltauto.hu valódi oldalán végzett próba (**a hivatalos oldalon még nem próbáltam: első használatnál egy tesztautóval nézd át**).

### Jogosultsági tesztek (`supabase/tests/`)
- **`000_audit.sql`** – csak olvas (katalógus), az **éles projekten is** futtatható: `supabase db query --linked -f supabase/tests/000_audit.sql`. Bukik, ha: valamelyik `public` táblán nincs RLS; táblának nincs szabálya (kivéve a szándékosan zárt `contact_documents`); `anon`/PUBLIC szabály van; `security definer` függvénynek nincs fix `search_path`-ja; az `anon` hívhat `public` függvényt; nézet `security_invoker` nélkül; a `photos` tároló nem privát vagy nincs ≤5 MB / `image/jpeg` korlát; kliens létrehozhat objektumot a `public` sémában; Realtime-közzététel van; az okmány/napló közvetlen táblajoga helytelen. **Minden új migráció után futtasd.**
- **`100_matrix.sql`** – szerepkör-mátrix: 6 szerep (anon, profil nélküli, felmérő, értékesítő, admin, kijelző) × ~70 eset (minden tábla olvasás/írás/módosítás/törlés, a fotók, a naplózó és a segéd-függvények). Kitalált felhasználók és adatok, egy tranzakció, a végén `rollback` (commit-útvonal nincs; az esetek részleges visszagörgetéssel futnak). Az elvárás-kódok: `+` hatott, `N` nincs hatása (tiltva vagy 0 sor), `D` kizárólag tiltva (42501). **Új táblánál/szabálynál bővítsd az esetlistát.** Bukáskor az összes eltérést kiírja („értékesítő / költség írás: elvárt D, kapott +”). Futtatás: `supabase db query --linked -f supabase/tests/100_matrix.sql` (ideális: staging projekten; élesen is volt futtatva, semmi nem marad, lásd TODO).
- **`200_wall_data.sql`** – a kivetítő függvénye és a `display` szerepkör: a kijelző-fiók csak a megengedett mezőket kapja a `wall_data()`-ból (nincs eladó, telefon, alvázszám, okmány), közvetlenül semmit nem olvas, a felmérő nem hívhatja (rollback; éles projekten csak jóváhagyással).
- A `001`–`007` az egyes migrációk részletes, adat-szintű próbái (korábban „auto26-dev” projektre írva; staging nélkül óvatosan futtasd, `begin … rollback` van bennük).
- **Ismert, tudatos viselkedés** (a mátrix rögzíti): minden bejelentkezett felhasználó olvassa a `profiles`-t (név, szerepkör), a profil nélküli is; minden profillal rendelkező felhasználó olvassa a `vin_lookups`-t és a `settings`-et; a felmérő minden felmérést lát és ír (döntésre vár, lásd TODO).

### Külső könyvtárak és CSP (`vendor/`, `_headers`)
- **Nincs külső CDN.** A `vendor/` rögzített verziójú, build nélküli másolatok (`vendor/README.md`: csomag, verzió, frissítés). `node tools/check-vendor.mjs`: a `vendor/SHA384SUMS` összegeit ellenőrzi, és hibázik, ha a kódban külső CDN-hivatkozás van (frissítés után `--update`, a változás átnézésével). A Tesseract a `ocr.js`-ben `workerPath` / `corePath` / `langPath` beállítással a `vendor/tesseract/`, `vendor/tessdata/` alól tölt (az útvonal az `ocr.js` saját helyéből számolódik, így az irodai oldalról is jó); csak az LSTM magváltozatok vannak meg (`lstm`, `simd-lstm`, `relaxedsimd-lstm`).
- **A service worker** csak a saját origint kezeli (gyorsítótár `auto26-v43`); a supabase-js és a PDF-könyvtárak előre cache-elődnek, az OCR-fájlok az első használatkor.
- **`_headers`** (Cloudflare Pages; a GitHub Pages nem olvassa): CSP (`default-src 'self'`, `script-src 'self' 'wasm-unsafe-eval'`, `style-src 'self' 'unsafe-inline'` – a `style=` attribútumok miatt, `connect-src` a saját origin + a Supabase projekt, `worker-src 'self' blob:`, `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`), `nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, COOP, HSTS. Inline szkript nincs (a téma-szkript a `theme-init.js`).
- **`node tools/test-csp.mjs [--init fake.js,…]`**: a repót a `_headers` fejléceivel szolgálja ki, headless Chrome végigjárja a pilotot, az irodai oldalakat, a fotószerkesztőt és az OCR-tesztoldalt, kipróbálja a supabase-js, a PDF-könyvtárak és a helyi OCR (worker + wasm + nyelvi adat) betöltését, és minden CSP-sértésre hibával áll meg. Ellenőrizve: ha a `wasm-unsafe-eval` hiányzik, az OCR-próba és a sértés-ellenőrzés is bukik.
- **Nincs még kipróbálva:** a Supabase-hívások valódi hálózaton a `connect-src` mellett, az iOS Safari, és a Cloudflare Pages tényleges fejléc-összefűzése. Ezeket az első Cloudflare-es telepítés után kell végignézni (először `Content-Security-Policy-Report-Only`-val érdemes).

### Biztonsági védelmek (kód-szinten)
- **XSS-őr:** `node tools/check-xss.mjs` hibával áll meg, ha új `innerHTML=` / `html:` / `insertAdjacentHTML` / `document.write` / `eval` jelenik meg a `tools/xss-engedelyezett.json`-on kívül. A meglévő helyek statikus SVG-sablonok (nincs bennük felhasználói szöveg). Felhasználói szöveg: mindig `h()` gyerek vagy `textContent`. Új engedélyezés csak átvizsgálás után (`--update`), indoklással a PR-ben.
- **`window.__VB_FAKE`** (teszt-kliens) csak `localhost` / `127.0.0.1` / `file:` alatt él; éles domainen nem cseréli a klienst.
- **CSV-export:** a `csvCell` a képletnek látszó cella (`= + - @`, tab, CR) elé aposztrófot tesz (CSV/formula-injekció ellen); a tiszta szám (pl. `-5`) marad.
- **CORS** (`felszereltseg`, `vindata`, `felhasznalok`): csak `https://immerdrive.github.io`, a `localhost` / `127.0.0.1` és az `ALLOWED_ORIGINS` titokban (vesszővel) megadott origin kap `Access-Control-Allow-Origin`-t. **A Cloudflare Pagesre költözéskor az új domaint add hozzá** (`supabase secrets set ALLOWED_ORIGINS=…`), különben a függvények elromlanak. Élesítés: külön jóváhagyás (függvény-deploy).

### Hirdetésleírás-generátor (`leiras.js`, `leiras-sablon.js`; pilot Összegzés + Beállítások)
- `leiras.js` (UMD, tiszta, `window.Leiras`; a Chrome-bővítmény is ezt használja): `build(rec, tpl, SECTIONS)` → `{text, warnings}`; `lint(text)` → a hasznaltauto.hu által tiltott ár/költség kifejezések (`PRICE_RE`, unicode-os szóhatárokkal). Rész-sorrend: név („gyártmány modell [szint] eladó.”), rovatonként a bejelöltek (műszaki, kényelmi, biztonsági, HiFi; a klíma-rádió is), kiegészítők, további információk, gumiabroncsok, leinformálható előélet, végül a sablon záró blokkja. Az ár-jellegű „Egyéb információk” (`SKIP_EGYEB`: ÁFA, autó-/motorbeszámítás) kimarad. Teszt: `node tools/test-leiras.mjs`.
- A sablon: `settings['listing.description'] = {tail, ids}` (írás: admin a Beállításokban; olvasás: `Sync.setting(kulcs)`, utolsó ismert érték a localStorage-ban `vb-set-<kulcs>`); hiányában az A26-specifikus `window.LEIRAS_DEFAULT` (`leiras-sablon.js`, a mag nem tartalmaz A26-szöveget). Séma-változtatás nincs. A pilot `descSheet`-je szerkeszthető szövegmezőt ad, nem tárol semmit.

### Meghívás és jelszó: két belépési út (`web/web.js`)
- **Saját sablon** (`supabase/templates/invite.html`, `recovery.html`; csak `config push` után él): a link `?token_hash=…&type=…`, a `renderSetPassword(tokenHash, type)` a gombnyomásra `verifyOtp` + `updateUser`.
- **Supabase alapértelmezett levele** (amíg a sablonok nincsenek élesítve): a link a hash-ben (`#access_token=…&type=invite`) **jelszó nélkül belépteti** a felhasználót. A `HASH_AUTH` a modul elején eltárolja a típust (a kliens elfogyasztja a hash-t), a `boot` ilyenkor a belépett felhasználónak a jelszó-beállító oldalt mutatja (`renderSetPassword(null, típus)`: `verifyOtp` nélkül, csak `updateUser`).
- Belépve bármikor: monogram → „Profil és súgó” → „Jelszó beállítása / módosítása” (`renderSetPassword(null, 'change')`, Mégse gombbal).

### Kivetítő (`#/wall`, `renderWall` / `wallView`; `web/web.js` „Kivetítő” blokk, `web/web.css` `.wall`)
Irodai fal-kijelző (nagy kijelzőre, csak olvasás). Admin és értékesítő éri el (a felmérőt a `render()` a Projektekre irányítja); a rail-menüben „Kivetítő”, `g`+`w`, `F` = teljes képernyő, `Esc` = kilépés.
**Kijelző-szerepkör (`display`, migráció `20261219100000_display_role`):** a falon maradó fiók. Semmilyen táblát nem olvas közvetlenül (a `profiles`-ból csak a saját sorát; a `settings` és a `vin_lookups` szabálya is kizárja); a kivetítő a `wall_data()` függvényből (security definer, csak admin / sales / display hívhatja) kapja a minimális, személyes adat nélküli JSON-t (`loadWallDataRpc`). A kliensben `isDisplay()`: a `loadAll` nem tölt semmit, a `render()` minden útvonalat a `#/wall`-ra irányít, nincs menü, a jobb felső gomb „Kijelentkezés”, az Esc nem lép ki, az inaktivitási kilépés szünetel (a fiók csak olvas). A szerepkört a Beállítások → Új felhasználó ablakban (vagy a Felhasználók listában) lehet kiosztani; a `felhasznalok` függvény `ROLES` listája is tartalmazza (a függvény újratelepítése kell hozzá, külön jóváhagyás). A pilot felmérő app a kijelző-fiókkal belépve üres listát kap (az RLS miatt). Az admin / sales a kivetítőt továbbra is közvetlen táblaolvasással tölti.
- **Adat** (`loadWallData`): `projects`, `profiles` (felelős keresztneve), `calendar_events`, `project_events` (`type='stage'`: az utolsó szakaszváltás ideje = „N napja ebben a szakaszban”), `contacts` (visszahívandó érdeklődők száma). Új tábla/szabály nincs.
- **Beakadás** (`STUCK_DAYS`: szakaszonként küszöb, nap): a kártya sárga szélű „⏱ N napja itt” jelzést kap, a „Beakadt” panelben a legrégebbiek elöl. **Értékesítési idő** (`saleBar`): a bizomány kezdetétől telt idő a bizományi időtartamhoz (alapértelmezés `WALL_DEFAULT_DAYS` = 60) viszonyítva; szintek: ok < 50%, mid ≥ 50%, late ≥ 80%, over > 100% (csíkos).
- **Személyes adat nincs rajta** (nincs eladó/vevő név, telefon, okmány): csak autó, rendszám, felelős keresztneve, listaár.
- **Üzemmód:** 60 s-onként újratölt, 1 s-onként óra; Wake Lock (nem alszik el a kijelző); a túlcsorduló oszlopok/panelek maguktól lassan görögnek (`wallAutoScroll`, `prefers-reduced-motion` esetén nem). **Az inaktivitási kilépés a kivetítőn szünetel** (állandó munkamenet kell) – biztonsági kérdés, lásd a `docs/TODO.md`-t.
- **Események** (részletpanel, `calSection`): `calendar_events` (átadás / megtekintés / határidő / egyéb), hozzáadás és puha törlés; a változás a projekt naplójába kerül (`calendar`). A kivetítő „Ma / Holnap” panelje ezekből és a bizomány-lejáratokból áll.
- Teszt: headless Chrome + `__VB_FAKE`, 1920×1080 és 1366×768, világos és sötét; a jogosultságot a `100_matrix.sql` naptár-esetei fedik.

### Üres, hiba és jogosultság kártyák (`web/web.js`)
`emptyCard(ikon, cím, szöveg, gomb, tónus)` az alap; `errCard(retry)` (hiba: offline-felismeréssel, „Újra” gomb, a `S.error` kis betűs részletként), `noAccess(szöveg)`, `noMatch()`. A `.empty .circle.bad` a hibához piros tónust ad. Új nézetben ezeket használd. Teszt: a kamu kliens `from('projects')` hibára cserélésével a hibakártya megjelenik.

### Áttekintés (`#/home`, `homeView`)
A belépés utáni kezdőképernyő (`defaultRoute()`: admin / sales → `home`, felmérő → `projects`; minden `location.hash.slice(2) || …` ezt használja). Az adat a kivetítővel közös: `loadWallData()` (projektek, profilok, naptár, utolsó szakaszváltás, visszahívandó érdeklődők), a nézet megnyitásakor és percenként frissül (`W.homeAt`); közben skeleton. A „Rám vár” lista elemei: lejárt bizomány (prio 0) > beakadt (`isStuck`, 1) > lejáró ≤ 7 nap (2) > `next_step` (3). Nincs köszöntés és „Az enyémek / Mindenki” kapcsoló (a régi `vb-home-mine` kulcs már nem használt): mindenki az egész iroda képét látja; az „Új projekt” gomb a felső sávban van. A böngészőfül címe mindenhol „VehicleBuddy” (`document.title`). Új menüpont: `NAV`/`RAIL_GROUPS`, a `GO` térkép `a` billentyűje. Személyes adat nincs a nézetben.

### Munkamenet (`web/web.js`)
- `startIdleWatch` (a belépés után indul): az utolsó mozdulat ideje a `localStorage['vb-last-active']`-ben van (több lapnál is közös), `IDLE_MS` = 4 óra (tesztben a `window.__VB_IDLE_MS` felülírja); lejáratkor `signOut(üzenet)`. **`PII_MS` = 10 perc** (`window.__VB_PII_MS`): ennyi tétlenség után a megnyitott okmányadat (`S.cdoc`) és az okmánykép (`D.url`, `docsReset`) bezárul értesítéssel, a munkamenet marad. A `clearSession` minden megnyitott személyes adatot (okmány, előzmények, panel, ablakok) eldob.
- `signOutEverywhere`: `auth.signOut({ scope: 'global' })`: minden munkamenet frissítő tokenjét érvényteleníti; a már kiadott hozzáférési token legfeljebb a lejáratáig él. A letiltott felhasználóra lásd a `docs/TODO.md`-t.

### Jelszószabály (jelszó-beállító oldal)
`web/web.js`: `pwCheck(jelszó, kontextus)` (≥ 12 karakter, kisbetű, nagybetű, szám, speciális karakter; tiltja a gyakori szavakat, sorozatokat, ismétlődő mintát, kevés különböző karaktert, az e-mail nevét) és `pwMeter` (élő checklist + 4 szegmenses sáv, `aria-live`). Az erősség-címke tájékoztató; a küldést a szabályok teljesülése engedi. A kliens megkerülhető, ezért a szerveroldali szabály a `supabase/config.toml`-ban van (`minimum_password_length = 12`, `password_requirements = "lower_upper_letters_digits_symbols"`), amely **csak `config push` után él** (előtte az élő beállításokkal vesd össze).

### Fotószerkesztő (`web/foto.html`, f-szerk / f-auto)
Önálló oldal, **nincs hozzá fiók, Supabase vagy feltöltés**: a képek a böngészőben maradnak (a fájlok, a bélyegképek és az 1600 px-es munkakép memóriában; a letöltés az eredeti fájlt dekódolja újra). Nem romboló: csak paraméterek vannak, az eredeti sosem változik.
- `web/foto-motor.js` – tiszta függvények (böngészőben és node-ban is fut): `stats` (percentilisek, középtónusok átlagszíne), `autoParams` (expozíció a célmediánra 0,8-as csillapítással, ± 1,5 EV, kiégés-védelem; fehéregyensúly szürke-világ alapon, **a színes jeleneten alig nyúl bele**, hogy egy piros autó ne legyen „kijavítva”; fekete pont), `compose` (auto + csoport-hangulat + a kép saját eltolása; **eltolás, nem abszolút érték**), `buildLuts`/`apply` (csatornánkénti keresőtábla: expozíció, fehéregyensúly, fekete pont, kontraszt; majd telítettség), `fitZoom` (kiegyenesítés után a kitöltő nagyítás), `describeAuto` (a felhasználónak szóló összegzés). Teszt: `node tools/test-foto-motor.mjs`.
- `web/foto-csoport.js` – **csoportjavaslat** (Külső / Belső / Részlet), tiszta függvények: `exifInfo` (JPEG APP1: gyújtótávolság 35 mm-ben, vaku, tárgytávolság, készítési idő; a fájl első 128 KB-jából), `features` (ég a kép felső 40 %-ában, telítettség, fényesség), `suggestOne` (pontozás; kevés jel vagy kis előny esetén **nem javasol**, gyenge jel esetén a bizalom legfeljebb 0,55), `suggestAll` (a bizonytalan képeket a két szomszéd adja, ha egyező csoportot kapott, idő szerinti sorrendben, 90 s-nál kisebb résnél). A felület (`suggestGroups`, `suggBanner`, `acceptSugg`) csak **felkínálja**: szaggatott „→B” jelvény a bélyegképen, sáv „Elfogadom / Elvetem” gombbal, a kép panelén indoklással. **A küszöbök még szintetikus képeken készültek, valódi telepi fotón nincsenek hangolva** (a kalibráció mintafotókkal hátravan). Teszt: `node tools/test-foto-csoport.mjs`.
- `web/foto.js` – a felület: több kép betöltése, csoportok (Külső / Belső / Részlet), a **hangulat csoportonként** érvényes és élőben követi minden kép (a bélyegképek is), „Ez a kép” fül a kézi eltoláshoz és a **képenkénti** kiegyenesítéshez (± 10°), Eredeti / Szerkesztett nézet, automatikus javítás kapcsoló, Shift / Ctrl+kattintás többes kijelölés a csoportváltáshoz, nyílbillentyűs léptetés, letöltés (1600 / 2400 / eredeti, max. 4096 px, JPEG 90 %; a „Mind letöltése” egymás után tölt, a böngésző rákérdezhet). A „Mentés alapértelmezettnek” a hangulatot a `localStorage['vb-look-v1']`-be teszi (később a Beállításokba kerül, A26-specifikus alapértékként).
- Osztott (előtte/utána) nézet: két vászon egymáson, az „eredeti” `clip-path`-szal vágva a `--x` változó szerint; egy átlátszó `input[type=range]` fedi (billentyűvel is állítható). Hangulat export/import: `hangulat.json` (`tipus: vehiclebuddy-hangulat`, `v: 1`, a három csoport `looks`-ja; importnál `cleanLook` szűri az értékeket). Betöltés közben váz-csempék (`.skeleton`) és haladásjelző. Az irodai felület oldalsávjában „Fotószerkesztő” menüpont (a `NAV` 5. eleme a külső cím: `foto.html`); a felmérő nem látja.
- A renderelés a `paintTo`-ban van (forgatás + nagyítás, majd `FotoMotor.apply`); a bélyegképek `requestAnimationFrame`-ben, időkeretesen frissülnek. A web-oldali kiegyenesítés kézi: a szenzoros (a telefon dőlésszögéből) az iPhone-appba kerül. HEIC-et csak a Safari nyit.
- Teszt: headless Chrome + szintetikus képek (`DOM.setFileInputFiles`); a `window.__FOTO` a teszteléshez van kiteve.

### Szerződések (`#/contracts`, `contractsView`)
Három típus: bizományi, adásvételi, elszámolás. **A sablon szövege adat**, nem kód: `web/szerzodes-sablonok.js` (`window.VB_CONTRACTS`, A26-specifikus); a mai szövegek **MINTA szövegek** (`sample: true` → „MINTA SZÖVEG” vízjel és figyelmeztetés), az Auto26 jóváhagyott szövegével cserélendők (q17). Blokkok: `{h}`, `{p}`, `{li}`, `{sig}`; a szövegben `{{kulcs}}` (a kulcsok: `web/szerzodes.js` `LABELS`).
- `web/szerzodes.js` – tiszta motor (node-teszt: `node tools/test-szerzodes.mjs`): `render(sablon, adat)` → blokkok + a hiányzó mezők listája; magyar számnév az árhoz (`huNumber`, „hárommillió-négyszázötvenezer forint”); a `MANUAL` mezők (lakcím, okmányszám, anyja neve, számlaszám…) **pontozott vonalat** kapnak: személyes okmányadatot a szerződés nem tölt ki magától (az csak a naplózott `open_contact_documents`-szel érhető el; ha később kitöltjük, azt is naplózni kell). Az `OPTIONAL` mezők üresen alapszöveget kapnak. Ismeretlen kulcs hiányzóként látszik (sablonhiba).
- A nézet (`contractsView`): űrlap (típus, projekt, vevő, ár, foglaló, fizetési mód, jutalék, dátum, helyszín) + élő A4 előnézet (`.paper`, mindig világos, helyben felülírt tokenekkel, mint a pilot `#printdoc`-ja); hiányzó mezők sárgán, összesítve; nyomtatás/PDF a böngészőből (`@media print`: csak a lap, A4). Az adat a már betöltött projektekből, ügyfelekből, járművekből és a cégadatokból (`settings.company`) jön; az elszámolás kifizetendő összege: ár − jutalék − költség.
- **Mentés:** a `contracts` táblába (6. migráció). Piszkozat (szerkeszthető, a `Piszkozat mentése` frissíti, nem duplikál) → `Véglegesítés` (csak nem MINTA sablonból, hiánytalan adattal; az adásvételihez vevő, a többihez eladó kell: ezt az adatbázis `contracts_parties` megszorítása is kikényszeríti) → `Aláírva` (`signed_at`) → `Érvénytelenítés`. Aláírás után az adatbázis trigger (`contracts_lock_signed`) tiltja a módosítást. A véglegesített lap a mentett **példányt** (`fields.snapshot`) mutatja, így a sablon későbbi cseréje nem írja át. A `body` a példány egyszerű szövege (`toText`). A kétlépéses gombok („Biztosan?”) a visszafordíthatatlan lépéseknél. A `Mentett` fül a listát adja. A változások a projekt naplójába kerülnek.
- **Sablonok az adatbázisból:** a `templates` tábla aktív, legnagyobb verziójú sora az elsőbbségű (`ctTemplate`); a `body` egyszerű szöveg: `# cím`, `- pont`, `---aláírás: Bal | Jobb`, üres sor = új bekezdés, `{{mező}}` jelölők (`parseBody`, node-teszt). `fields.sample = true` esetén MINTA-ként kezelődik. **Szerkesztő:** Beállítások → *Szerződéssablonok* (`tplCardEl`, `tplDialog`; csak admin, az RLS is csak adminnak enged írni). Minden mentés **új verzió** (`version` = a legnagyobb + 1, `active = true`), a korábbi aktív sorok `active = false`-ra váltanak, a régi sorok megmaradnak (a mentett szerződések a saját példányukat őrzik, a `template_id` a verzióra mutat). A párbeszédablak: szöveg (kezdetben a MINTA vagy a megnyitott verzió, `toBody`), mező beszúrása listából, élő előnézet kitalált adatokkal, ellenőrzés (**ismeretlen `{{mező}}` letiltja a mentést**, hiányzó aláírássor figyelmeztet), „Jóváhagyott szöveg” pipa (`fields.sample = false`); pipa nélkül MINTA marad (nem véglegesíthető). Mentés után `S.cts = null`, hogy a Szerződések újratöltse a sablonokat.
- **Még nincs:** a Drive-másolat (`d-drive`), a jutalék szabálya (nyitott kérdés, ezért szabad szöveg), a tulajdonosra terhelt költségek automatikus átvétele.

## Ár, időtartam, visszaadás és diagramok (migráció `20261220100000`, élesítés jóváhagyásra)
- `projects` új oszlopai: `start_price`, `consignment_days` (30/60/90), `returned_at`, `return_by` (`seller`/`auto26`), `return_reason`, `return_note`; a `status` kiegészül `returned`-del; a `projects_returned_check` kötelezővé teszi a `returned_at`, `return_by`, `closed_at` és `stage='closed'` értékét. A mátrixteszt új esete: „projekt visszaadás (új oszlopok)”. **A kód a migráció előtt is fut, de az új mezők mentése hibát ad, amíg az oszlopok nincsenek meg.**
- `web.js`: `setPrice` (az első ár az induló ár; `project_events` `price`), `setTerm`/`setStart`, `returnDialog` (a `list.return_reasons` beállítás, alapérték `brand.js` `returnReasons`), `termLevel` (0–4 szint a határidő előrehaladása szerint; `.pill.t0–t4`, `.tbar`), `priceDrop`, `stagePill`. Újranyitásnál (`setStage`) a visszaadás mezői törlődnek, a napló megmarad.
- Diagramok: `web/charts.js` (függőségmentes SVG); a színek a `tokens.css` `--chart-1…8` tokenjei (validált kategória-sorrend, világos/sötét). A fix sorrendű szín az entitáshoz tartozik (Új = 1, Eladva = 3, Visszaadva = 2). Minden diagramnak van hover/fókusz tooltipje és táblázatos nézete; a feliratok `textContent`-tel kerülnek be. A Riportok eladásnak a `stage='closed'` és nem `returned`/`cancelled` projekt számít (`soldEnd`: `sold_at`, ennek hiányában `closed_at`).
