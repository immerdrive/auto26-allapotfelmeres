# VehicleBuddy – architektúra és üzemeltetés (v3.7)

Az élő, kérdésekkel és státuszokkal ellátott terv a "VehicleBuddy projektterv" artifactban van; ha eltér, az az érvényes. Ez a kivonat csak azt rögzíti, ami a fejlesztéshez kell. Árak, díjak és szerződéses feltételek nincsenek benne, szándékosan.

## 1. Rétegek

| Réteg | Tartalom |
|---|---|
| Bemenetek | iPad (állapotfelmérés), iPhone (fotózás, okmány), iroda (böngésző, szkenner), VIN-lekérdezés |
| Felületek | iOS-app (Capacitor-héj a webes kód körül), irodai webes felület, Chrome-bővítmény (Használtautó.hu) |
| Közös háttér (EU) | Supabase (Postgres, bejelentkezés, szerveroldali függvények), Cloudflare R2 (képek, PDF), Cloudflare Pages (webes felület) |
| Kimenetek | Billingo (számla API-val), Használtautó.hu (bővítménnyel), A26 weboldal, Google-fiók (Naptár, Gmail, dokumentum-másolat Drive-ba) |

## 2. Folyamat: az autó útja (8 szakasz)

Lead → Bevét → Felmérés → Felkészítés → Hirdetés → Értékesítés → Üzletkötés → Lezárás. A Kanban 8 oszlopos (q24); a vevő-érdeklődők külön, az Érdeklődők képernyőn vannak.

## 3. Technikai döntések

- **Webes felület:** vanilla JS, közös modulokkal (tokenek, `h()`, szinkron, `data.js`), build nélkül. Ha később lassít, Vite + TypeScript a következő lépés (q13).
- **Mobil:** Capacitorral csomagolt iOS-app (q02). Natív Swift-bővítmény csak ott, ahol kell: irányított fotózás vakuval, dokumentumszkenner, Apple Vision OCR.
- **Hosting:** Cloudflare Pages. A repó privát (q14). Cím: aldomain (pl. `rendszer.auto26.hu`) az ajánlott; az `auto26.hu/rendszer` útvonal külön Workert igényel. A domainről az A26-val egyeztetni kell, addig a cím konfigurációból jöjjön, ne legyen beégetve.
- **Adatbázis és auth:** Supabase (EU, Frankfurt). Production-ben fizetős csomag kell, az ingyenes nem. Hogy az A26-nak van-e már saját adatbázisa, egyeztetés alatt (q10); a kód ezért ne kösse magát Supabase-specifikus megoldásokhoz ott, ahol egyszerűen elkerülhető.
- **Képek és PDF:** mindig Cloudflare R2 (EU). Egy autóhoz kb. 40 fotó tartozik (kb. 10 az állapotfelmérésből, ha van sérülés, kb. 30 az appban fotózott). Feltöltéskor a kliens méretezzen és tömörítsen (hosszabb oldal kb. 2000 px, JPEG ~80%), az eredeti ne menjen fel.
- **Méretezés (q16):** kb. 5 felhasználó, 10–15 eszköz, egyszerre kb. 5; havi 50–100 autó.
- **Fiókok:** az Apple Developer, a Supabase és a Cloudflare fiók az A26 nevén legyen (kulcsemberfüggés ellen, q29). Titkot ne commitolj; a kulcsok környezeti változóban vagy a platform titokkezelőjében legyenek.
- **Kódszerkezet:** az A26-specifikus rész (arculat, szerződéssablonok, listák, integrációs beállítások) legyen külön a közös magtól (állapotfelmérés, VIN, OCR, projektlista, szinkron). A mag nem tartalmazhat A26-nevet, domaint vagy kulcsot.

## 4. Adatvédelem (kötelező szabályok)

- Személyes adat felhős szolgáltatóhoz nem megy (q01, q18). Külső szolgáltatóhoz (VIN-lekérdezés, MI) csak járműadat mehet.
- Az okmány (személyi, lakcímkártya) adatai háromféleképp kerülhetnek be: kézzel, a készüléken futó OCR-rel, vagy irodai szkenneléskor helyben futó OCR-rel. Az MVP-ben a készüléken futó OCR a fő út, a kézi kitöltés a tartalék.
- A felhős OCR (Gemini Flash, EU) modul elkészül, de funkciókapcsoló mögött **kikapcsolva** marad; az API-kulcsot csak a jogi egyeztetés után kötjük be. A kapcsoló alapértéke: ki.
- A kiolvasott okmányadat (név, anyja neve, igazolványszám, lakcím) a rendszerben marad, **az okmánykép a kiolvasás és az ellenőrzés után törlődik**. A forgalmiból csak járműadatot olvasunk, a tulajdonos adatait (C.1) nem.
- Adatkezelő az A26, a fejlesztők adatfeldolgozók (q27). A megőrzési idő nyitott (q11); a törlést konfigurálhatóra kell építeni (autó/ügyfél szintű törlés és export), hogy a döntés ne igényeljen átírást.
- Naplózd, ki és mikor nyitott meg okmányt vagy személyes adatot.

## 5. Integrációk

- **Használtautó.hu (q05):** nincs import-felület. Chrome-bővítmény (csak asztali Chrome): a felhasználó bejelentkezik, a bővítmény modáljában kiválasztja az autót, és a bővítmény a saját böngészőjében bepipálja a telepi appban rögzített, a Használtautó-sémának megfelelő extrákat és felszereltségi elemeket. Import felületet ne építs. A Kocsi.hu nem kell. A feltételek ellenőrzése nyitott (q28); építés előtt nézd meg.
- **Billingo (q06):** számlakiállítás API-val, automatikusan, amikor a folyamatban az autó odaér. A kulcs az A26 Billingo-fiókjához tartozik.
- **VIN-ből gyári felszereltség (q07):** VINdata, havidíjas csomagban. Az eredmény az Extrák képernyő előtöltése (`a-vin`); a gyártók lefedettsége eltér (VW-csoport teljes, BMW rövid, Kia/Hyundai/Toyota bizonytalan), ezért üres eredménynél a kézi kitöltés működjön.
- **Google-fiók:** Naptár és Gmail (értesítések, PDF-küldés). A generált szerződés-PDF **egyirányú másolatként** kerül az autó saját Drive-mappájába (A26 megosztott meghajtó). A Drive-ból a rendszerbe behozni csak kézi csatolással lehet. A fotók soha nem Drive-ban élnek; heti fotómentés Drive-ba csak kérésre készül.
- **A26 weboldal (q08):** az automatikus publikálás módja a weboldal rendszerétől függ; az A26-tól bekért adat, addig ne építsd.
- **Szerződésminták (q17):** az A26 jóváhagyott szövege; a rendszer mezőnként tölti ki (eladó, vevő, jármű, ár, foglaló, fizetési mód). A szöveget nem mi írjuk.

## 6. Adatmodell-megjegyzések

- Sérülés: méret kicsi (2 cm alatt) / közepes (2–10 cm) / nagy (10 cm fölött); típus: karc, horpadás, festékhiba, rozsda, repedés / törés, egyéb (kötelező megjegyzéssel) (q19, q20). A rétegvastagság µm-ben marad. Régi jelöléseknél a méret üres; átírás: Lepattogzás → festékhiba, Törés / repedés → repedés / törés, Hiányzik → egyéb („Hiányzik” megjegyzéssel).
- Munkalap (q09): a költség típusa listából (végén „Egyéb” + megjegyzés), az összeg kötelező, a számla feltöltése opcionális. Az árrés-riport típusonként összegez.
- VIN: az I, O, Q nem fordulhat elő; a pilot az I-t 1-re, az O-t és a Q-t 0-ra cseréli. Ezt tartsd meg.
- Minden séma-változtatás migrációban legyen, előre jelezve.

## 7. Nyitott, még nem eldöntött (ne építs rá)

| Azonosító | Téma |
|---|---|
| q10 | Marad-e a Supabase, vagy van saját adatbázis az A26-nál |
| q11 | Megőrzési idő a projekt lezárása után |
| q26 | A szoftver jogi státusza (felhasználási engedély vagy átruházás); ügyvédi ellenőrzés |
| q27 | Adatkezelő / adatfeldolgozó, adatfeldolgozói szerződés, adatkezelési tájékoztató |
| q28 | Használtautó.hu feltételei a bővítményre |
| q29 | Kulcsemberfüggés ellen: kódátadás, adatexport, fiókok az A26 nevén |
| q30 | A26 valós üzleti adatai (eladásszám, adminisztráció időigénye); a fejlesztést nem érinti |
| – | Domain / aldomain az A26-tól; Google Drive használatának részletei |
