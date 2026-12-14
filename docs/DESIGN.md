# VehicleBuddy – design átadó (Claude Code-nak)

Ez a dokumentum azt írja le, hogyan kell a UI-t a **VehicleBuddy design terv** szerint felépíteni, a jelenlegi állapotfelmérő pilotból (`immerdrive/auto26-allapotfelmeres`) kiindulva. A forrás a claude.ai-n a "VehicleBuddy design terv" artifact; ha nem éred el, a tokenek és szabályok ebben a mappában (`tokens.css`, `DESIGN.md`, `docs/design/*.png`) elegendők.

Funkcióazonosítók (pl. `a-lap`, `b-ocr`) a "VehicleBuddy projektterv" artifactból jönnek; a commitokban ezekre hivatkozz.

## 1. Alapelvek

1. **Egy képernyő, egy következő lépés.** Minden projekten látszik, mi a teendő, ki a felelős, mikorra.
2. **Hüvelykujj-zóna.** Telefonon és iPaden a fő művelet és a navigáció az alsó/jobb oldalon; a látható elemek visszafogott méretűek (40–48 px), az érintési zóna legalább 44 px (a látható elemnél nagyobb lehet, padding / ::after révén).
3. **Az adat az első** (asztali gép): sűrű, de tiszta táblázat, szűrők, mentett nézetek, szakasz-összesítő.
4. **Soha ne vesszen el semmi.** A mentés állapota mindig látszik; offline is működik; minden lépés visszavonható.
5. **Billentyűzettel is gyors** (asztali gép): `/` keresés, `Enter` jóváhagy, `Tab` következő mező, `Ctrl+Z` vissza.

## 2. Arculat

Az Auto26 sötétkék–piros színeiből indul, lágyabb, modernebb formákkal.

- Betűk: **Plus Jakarta Sans** (címek, 700/800), **Inter** (szöveg, adat, 400–700, számokhoz `font-variant-numeric: tabular-nums`).
- A **piros** (`--action`) csak a fő műveleté és a figyelmeztetésé. Minden más sötétkék vagy semleges.
- Sötét mód: semleges szénszürke (lásd 11. pont), nem sötétkék. `data-theme="dark"` vagy `prefers-color-scheme`.
- Minden érték a `tokens.css`-ben van; **színt, sugarat ne írj be keményen**, csak változót használj.

## 3. Komponensek (méretek)

| Elem | Specifikáció |
|---|---|
| Fő gomb | `--action` háttér, fehér felirat, `--r-sm` (10 px), 600-as 14 px betű, 40 px magas (telefonon az alsó, ragadós fő gomb 48 px) |
| Másodlagos gomb | `--surface-2` háttér vagy 1 px `--line` keret, `--ink` szöveg |
| Chip / szűrő | pill alak, 32 px (telefon szűrősor) vagy 36 px magas; a tapintható zóna 44 px; aktív: `--tint` háttér + `--tint-border` keret + `--tint-ink` szöveg |
| Szegmens (segmented) | `--surface-2` tálca, 3 px belső tér, 40 px magas tálca, a gombok 8 px sugarúak; a kiválasztott elem `--surface` + finom árnyék |
| Kártya | `--surface`, 1 px `--line`, `--r-md` (14 px), `--shadow-card`, 16 px belső tér, a cím 14 px / 600 |
| Állapotcímke | pill, 12–13 px / 600, `--st-*` színpárok (Kész, Folyamatban, Egyeztetendő, Részben kész, Tervezve) |
| Mező | 40 px magas, `--r-sm`, 1 px `--line`, 14 px betű; a címke fölötte 12 px |
| Haladás | 8 szakaszos sáv (5–6 px magas, pill végekkel): kész = `--brand`, aktuális = `--action`, hátra = `--line` |
| Léptető (−/+) | 40 px-es négyzet gombok, a szám 15 px / 600, tabuláris |
| Bottom sheet (telefon) | `--r-2xl` felső sarok, fogantyú, benne a fő művelet legalul |
| Alsó navigáció (telefon) | 4 elem + középre emelt, 44 px-es piros "+" gomb; a sáv 64 px magas |

## 4. Elrendezések eszközönként

| Eszköz | Szélesség | Elrendezés |
|---|---|---|
| Telefon | < 700 px | egy oszlop, alsó navigáció, fő művelet bottom sheetben vagy alsó sávban |
| iPad álló | 700–1023 px | felül szakaszsáv, középen ábra, alatta részletkártya két oszlopban, legalul fő gombok |
| iPad vízszintes | 1024–1279 px | **három oszlop**: szakaszlista (264) / munkaterület (rugalmas) / részletpanel (300–340) |
| Asztali gép | ≥ 1280 px | 76 px-es ikonsáv, projektlista táblázat, jobb oldali részletpanel (380) |

Az **állapotfelmérés iPaden fut elsődlegesen** – ott a vízszintes háromoszlopos nézet az alap. Az iPadnek `viewport-fit=cover` és biztonságos terület (safe-area) kell; az érintési zóna soha nem kisebb 44 px-nél, a látható elem lehet 36–40 px.

## 5. Képernyők a terven (21 tábla a vásznon)

- **Alapok:** Design nyelv (tokenek, komponensek), Betöltési állapotok (skeleton).
- **Asztali gép:** Projektek (világos és sötét), Kanban, Érdeklődők (lista + részletpanel + történet), Szerződéskészítés (űrlap + élő A4 előnézet), Okmány-ellenőrzés (OCR, sötét).
- **Telefon:** Projektlista (világos és sötét), Projektlap, Sérülés rögzítése, Okmány fotózása.
- **iPad vízszintes (az állapotfelmérés ezen fut):** 1. Alapadatok, 4. Biztonsági felszereltség (valódi, 63 tételes lista), 7. Tisztasági és műszaki állapot, 8. Szerviz és gumiabroncsok, 9. Sérülések és rétegvastagság (világos és sötét), 10. Összegzés.
- **iPad álló:** 9. Sérülések és rétegvastagság.

A 2., 3., 5. és 6. lépés (Műszaki, Kényelmi, Multimédia, Egyéb felszereltség) a 4. lépéssel azonos mintát követ: csak a lista és a darabszám más.

Később megtervezve: Készlet, Riportok, Beállítások, Ügyféllap (lásd 10. pont). Még nincs terv: Naptár, Lead, Bevét, Felkészítés-munkalap, Hirdetés-szerkesztő, Lezárás, telefonos Érdeklődők / Készlet / Még; ezek fejlesztés közben készülnek (q15).

**Ikonok:** a terven a navigációs ikonok egyszerű szimbólumok. Az éles appban Lucide, 22 px, 1,75 px vonalvastagság (a terv szerint), `currentColor`.

## 5/a. Az állapotfelmérés valós szerkezete (a pilot alapján, 2026-12)

A terv a pilot 10 lépését követi. A lépések sorrendje és nevei ne változzanak, mert a személyzet ezt ismeri.

| # | Lépés (rövid) | Teljes név a pilotban | Tartalom |
|---|---|---|---|
| 1 | Alap | Alapadatok | Forgalmiból kitöltés (a kép a készüléken marad, nem töltődik fel), rendszám, VIN, gyártmány, modell, felszereltségi szint, évjárat, kivitel, üzemanyag, kW, cm³, szín, km, váltó, tulajdonosok, biztosítás, magyarországi, autópálya-matrica, felmérő. Dokumentumok: forgalmi, érvényesség, műszaki vizsga, törzskönyv, szervizkönyv, rendszeres szerviz, utolsó szervíz km |
| 2 | Műszaki | Műszaki felszereltség | 42 jelölőnégyzet |
| 3 | Kényelmi | Kényelmi felszereltség | 51 jelölőnégyzet |
| 4 | Biztonsági | Biztonsági felszereltség | 63 jelölőnégyzet |
| 5 | Multimédia | HiFi, multimédia és kiegészítők | 60 jelölőnégyzet |
| 6 | Egyéb | Egyéb információk | 24 jelölőnégyzet |
| 7 | Állapot | Tisztasági és műszaki állapot | Külseje, utastér, ülés/kárpit, csomagtér, motortér, egyéb; világítás, hűtés/fűtés, műszerfal hibaüzenet, fékek, futómű (hibaleírással), lengéscsillapító, egyéb |
| 8 | Szerviz | Szerviz és gumiabroncsok | Szervíztörténet; abroncs: évszak, gyártmány, méret, pótkerék, azonos-e, keréktárcsa, második garnitúra, profilmélység, hibás |
| 9 | Sérülések | Sérülések és rétegvastagság | Kiterített ábra (középen felülnézet, oldalt a Bal és Jobb oldal, fent az Eleje, lent a Hátulja), 1× / 1,5× / 2× nagyítás, számozott jelölések (sérülés és rétegvastagság), korábbi sérülések leírása |
| 10 | Összegzés | Összegzés | Hiányzó alapadatok (hivatkozással), jármű adatok, MI-javaslat a felszereltségi szintre, Nyomtatás / PDF, Mentés JSON |

Az extrák összesen **240 tétel** (42 + 51 + 63 + 60 + 24), ábécé sorrendben.

## 5/b. iPad állapotfelmérés: elrendezési szabályok

- **Nincs oldalsó szakaszlista.** A 10 lépés a fejlécben egy kompakt léptető: a kész lépés pipa, a többi szám, csak az aktuális mutatja a nevét. Minden lépés neve `aria-label`. A teljes szélesség a munkaterületé.
- **Fix eszköztársor minden lépésen:** bal oldalt a lépés címe (pl. "4. Biztonsági felszereltség"), jobbra "N / 10", "‹ Előző" és a piros "Következő ›" (az utolsó lépésen "Kész ›"). Az extráknál itt van a keresés, az "N kijelölve" és a "Mind törlése" is.
- **Extra-lépések:** a tétel jelölőgombként folyik a teljes szélességben (38 px magas, 6 px köz, 13 px betű, 10 px sugár). A 63 tételes Biztonsági lista, a valódi címkékkel, kb. 12 sorban, görgetés nélkül elfér az iPad vízszintes nézetén. Ez a legnagyobb lista, tehát a többi (42, 51, 60, 24) is elfér. Ha a lista valaha 70 fölé nőne, a görgetés elfogadható, a gomb ne legyen 38 px-nél alacsonyabb.
- **Szerkesztő-lépések** (Alapadatok, Állapot, Szerviz) két kártyás elrendezésben, szegmentált választókkal (igen/nem, megfelelő/hibás stb.), hogy ne kelljen legördülőt nyitni.
- **Jobb oldali panel csak a Sérülések lépésen** (jelölés szerkesztő).

## 5/c. Betöltés (skeleton)

- Minden lista és kártya skeletonnal tölt, a kész elrendezés pontos mását mutatva (nincs ugrálás).
- 200 ms-nál rövidebb betöltésnél nem jelenik meg. 10 mp után hibaüzenet és "Újra" gomb.
- `.skeleton` osztály a `tokens.css`-ben; `prefers-reduced-motion` esetén nem animál.
- Offline módban a helyben mentett adat azonnal megjelenik, skeleton csak a szinkronra váró részeken.

## 6. Hozzáférhetőség

- Szövegkontraszt ≥ 4,5:1 (a `--action` háttéren a felirat fehér, ezt ne világosítsd).
- Ikon-gomboknak `aria-label`; állapot ne csak színnel jelenjen meg (mindig szöveg is).
- `aria-pressed` a váltógomboknál, `aria-current="step"` az aktív szakasznál.
- `prefers-reduced-motion` tiszteletben tartása.

## 7. A pilot átállítása lépésenként

A pilot CSS-e változókat használ. Cseréld őket a tokenekre, ne írd át a komponenseket egyszerre.

| Régi (pilot) | Új |
|---|---|
| `--navy` `#0a0a45` | `--brand` `#0A0A45` |
| `--red` `#ff2e1f` | `--action` `#E5240B` |
| `--bg` `#f3f5f9` | `--bg` `#F6F7FB` |
| `--card` `#fff` | `--surface` |
| `--line` `#dde2ea` | `--line` `#E6E9F2` |
| `--txt` `#16182b` | `--ink` `#12143A` |
| `--mut` `#6b7285` | `--ink-2` `#626887` |
| `--amber` `#f59e0b` | `--st-part-*` / `--warn-*` |
| `--r` `14px` | `--r-md` (14 px) és a méret szerinti sugarak |

Sorrend:
1. `tokens.css` bevezetése, a változók cseréje (kinézet alig változik).
2. Betűcsere: Plus Jakarta Sans címekhez, Inter szöveghez.
3. Sötét mód: `data-theme` váltó + a kontraszt ellenőrzése minden képernyőn.
4. iPad vízszintes háromoszlopos elrendezés (≥ 1024 px), a karosszéria-képernyővel kezdve.
5. Komponensek kicserélése a 3. pont táblázata szerint (szegmens, léptető, szakaszlista).
6. A többi szakasz (Gumik, Extrák, Összegzés) az iPad-tervek szerint.

## 8. Mielőtt kész, ellenőrizd

- iPad Air/Pro vízszintes és álló, valamint iPhone méreten nincs sortörés vagy levágott szöveg (hosszú szövegnél `text-overflow: ellipsis`).
- Világos és sötét módban is olvasható minden állapotcímke.
- Offline mentés és szinkron-állapotjelzés minden képernyőn látszik.
- A tervtől eltérés csak indoklással: a mintaadatok (autók, rendszámok, számok) kitaláltak, ne vidd át az éles adatba.


## 7. v3 méretrendszer (telefon és iPad)

Cél: letisztult, prémium, de funkcionális. Nem nagy gombok, hanem átgondolt arányok.

| Elem | Méret |
|---|---|
| Alapértelmezett vezérlő (mező, szegmens, másodlagos gomb) | 40 px magas, 10 px sugár |
| Fő gomb iPaden | 40–44 px; telefonon a ragadós alsó fő gomb 48 px |
| Extra-chip | 38 px magas, 6 px köz |
| Szegmens | 40 px tálca, belül 8 px sugarú gombok |
| iPad fejléc | 56 px: vissza (40), cím 15/600 + alcím 12, léptető (24 px-es körök, 40 px tapintható zóna), "Mentve" állapot |
| Kártya | 14 px sugár, 16–18 px belső tér, hajszálvékony keret |
| Szöveg | oldalcím 20–24 px (Plus Jakarta Sans 700), kártyacím 14/600, törzs 14, másodlagos 12–13 (Inter) |
| Szín | a piros csak a fő műveleten és a hibán; a kijelölés halvány `--tint` + sötétkék pipa |
| Telefon alsó sáv | 64 px, középen 44 px-es "+" |

A tervben a gombok szándékosan kisebbek a korábbi változatnál. Az érintési zóna ettől még legalább 44 px, a sorok és chipek közötti 6 px köz miatt nincs véletlen érintés.

## 8. Prémium részletek (a "drága" hatás)

- **Réteges árnyék:** a kártya 1 px belső fehér fény (felül) + két finom, nagy sugarú árnyék; sötét módban nincs fehér fény, helyette halvány belső keret és mély árnyék.
- **Gombok:** a fő (piros) és a sötétkék gomb enyhe függőleges színátmenetű, felül 1 px belső fénnyel, alatta a saját színéből tompított árnyékkal (`0 8px 16px -8px`). A másodlagos gomb lapos marad.
- **Üveghatás:** az iPad fejléc és a telefon alsó sáv félig átlátszó, `backdrop-filter: blur(16px) saturate(1.4)`; alatta a tartalom finoman átderengnek.
- **Szegmens:** a kiválasztott elem 0,5 px kerettel és puha árnyékkal "emelkedik" ki a tálcából.
- **Típus:** cím mínusz 0,2 px betűköz; fölötte kis (10 px) nagybetűs, 1,2 px betűközű szemöldökfelirat ("4. LÉPÉS"); minden szám tabuláris.
- **Folyamatsáv:** a kész szakaszok enyhe sötétkék színátmenetűek, 3 px magasak, kerekített végekkel.
- **Autó-ábra:** színátmenetes karosszéria és üveg, csillanás, küllős kerék, talaj-árnyék; a kijelölt jelölés körül halvány piros glória.
- **Fotós hero:** halvány fény (radial gradient) a bal felső sarokban, lágy alsó árnyék.
- **Mozgás:** 120–180 ms ease-out átmenet hover/nyomás állapotra, a nyomott gomb 0,98-ra kicsinyedik; `prefers-reduced-motion` esetén nincs.
- **Mértéktartás:** egy képernyőn legfeljebb egy színes (piros) elem, a többi semleges; semmi felesleges keret vagy árnyék.

## 9. Ikonok, állapotok, mozgás

- **Ikonkészlet:** egyvonalas, 24 px-es rácson, 1,75 px vonalvastagság, kerekített végek, `currentColor`. A terv ikonjai (lista, érdeklődők, autó, menü, plusz, keresés, szűrő, vissza, lenyíló, szerkesztés, szkennelés, kamera, pipa, felhő, offline, figyelmeztetés, villám, bezár, csere, dokumentum, bejövő, kulcs) az `ui.py` `_IC` szótárában vannak; élesben Lucide ugyanezekkel a nevekkel.
- **Üres állapot:** 56 px-es ikonkör (halvány tint háttér + gyűrű), 17 px cím, egy mondat leírás, egyetlen fő gomb.
- **Hibaállapot:** mondd meg, mi történt és hogy a helyi adat ép; "Újra" (sötétkék) és "Részletek" (körvonalas).
- **Offline sáv:** 40 px, `--warn` színekkel: "Offline vagy. Minden mentve a készüléken."
- **Mentés-jelző:** "Mentés…" (pulzáló pont, 1,2 s), "Mentve" (zöld pont), "Szinkronra vár (N)", "Mentés sikertelen". `prefers-reduced-motion` esetén a pulzálás kikapcsol.
- **Siker-pillanat:** zöld ikonkör, 10 pipás szakaszsor, "PDF letöltése" és "Vissza a listához"; nincs konfetti.
- **Gyorsműveletek (lista, húzás balra):** Jegyzet / Archív / Töröl, 56 px széles felületek, a sor felett árnyékkal.
- **Parancspaletta (asztali):** `⌘K`, 44 px-es kereső 4 px-es fókuszgyűrűvel, 38 px-es találatok billentyűparancs-jelzéssel.
- **Mikro-interakciók:** nyomásra 0,98-ra kicsinyedés (120 ms ease-out); a szegmens kijelölése csúszik; az extra-chip pipája kirajzolódik (160 ms); képernyőváltás 180 ms csúsztatás + halványítás.
- **Sötét mód mélysége:** a felület világosabb a háttérnél (`#17181B` / `#0E0F11`), a kártya tetején 1 px fehér fény (7 %), alatta mély árnyék.
- **Asztali táblák:** ugyanazt a sugár-skálát használják (10 / 12 / 14 / 16 / 18 px), a vezérlők legalább 40 px magasak.

## 10. További asztali képernyők (terv, minta adatokkal)

- **Készlet:** 4 összesítő kártya (készleten, készletérték, átlagos állásidő, foglalt), szűrő-chipek, 56 px-es sorú táblázat (kép, autó + rendszám, évjárat, futás, ár, állapotcímke, napok), jobb oldali részletpanel a kijelölt autóról. A 45 napnál régebbi autó figyelmeztető színt kap.
- **Riportok:** 4 mutató, havi eladások oszlopdiagram (az aktuális hónap sötétkék átmenetes), érdeklődő→szerződés tölcsér, legutóbbi eladások táblázat, CSV export.
- **Beállítások:** bal oldali 200 px-es al-navigáció, kártyák: cég adatai, felhasználók és jogosultságok (Admin / Szerkesztő / Felmérő), értesítések kapcsolókkal (40×24 px).
- **Ügyféllap:** fejléc (monogram, név, állapotcímke, Hívás / E-mail / Szerződés készítése), idővonal az előzményekről, érdekelt autó kártya, következő lépés és jegyzet.
- A négy képernyő az asztali rail + 64 px-es üveg fejléc keretet használja, ugyanazokkal a méretekkel, mint a többi (40 px vezérlők, 14 px kártyasugár).
- **Még nincs megtervezve:** az extrák 2., 3., 5. és 6. lépése (ugyanaz a minta, mint a 4. lépés; a pontos listát a pilotból kell átvenni).

## 11. Sötét mód színei (semleges, nem kék)

A sötét mód **semleges, szénszürke** palettát használ, nem a kék márkaszínt: háttér `#0E0F11`, felület `#17181B`, másodlagos felület `#1F2124`, vonal `#2A2C31`, szöveg `#ECEDEF`, másodlagos szöveg `#9A9EA6`, kijelölés (tint) `#25272C` / `#E7E9ED` szöveggel, ikonsáv `#08090A`. A "sötétkék" elemek (elsődleges gomb, haladássáv, kijelölt jelölő) sötét módban világosszürkére váltanak (`#ECEDEF` → `#B9BDC5` átmenet, sötét felirattal). A piros fő művelet és az állapotszínek (zöld, sárga, piros) ugyanazok maradnak. A világos mód nem változik.

## 12. Ikonok, autó-ábra, extrák (v3.4)

- **Ikonkészlet: Lucide** (`lucide-static`, ISC licenc). Méret 16–22 px, vonalvastagság 1,75 px (ez az érvényes; a q22 „2 px” megjegyzése helyett), `currentColor`. A tervben használt ikonok: `list`, `users`, `car`, `menu`, `plus`, `search`, `sliders-horizontal`, `chevron-left`, `chevron-right`, `pencil`, `scan-line`, `camera`, `check`, `cloud`, `cloud-off`, `triangle-alert`, `zap`, `x`, `refresh-cw`, `file-text`, `inbox`, `wrench`. A pilotban lévő saját ikonok (`app.js` `ICONS`) helyére ezek jönnek.
- **Autó-ábra:** a pilot `car.js` (`window.CAR_ART`: kiterített nézet, 980 × 1270, koppintható panelek, `anchors`) változatlanul marad. A terv ugyanezt az ábrát használja; a jelölések az `anchors` törtrész-koordinátáira kerülnek. Sötét módban az ábra színei: kitöltés `#1B1D21`, üveg `#2A2F37`, gumi `#343841`, vonal `#C9CDD4`, halvány vonal és felirat `#6E737C` (világosban: `#FFFFFF`, `#E6EBF4`, `#D6DAE2`, `#23263A`, `#9AA0B0`). A `car.js` generátor (`tools/gen-car.py`) a színeket tokenekből kaphatja: a `fill`/`stroke` értékeket CSS-változóra kell cserélni.
- **Extrák 2., 3., 5., 6. lépés:** ugyanaz a minta, mint a 4. (38 px-es jelölőgombok, kereső, "N kijelölve"). A valódi lista a pilot `data.js` `SECTIONS` szerint: Műszaki 35 + Klíma (rádiócsoport, 7), Kényelmi 51, Biztonsági 63, Multimédia 53 + Kiegészítő 7, Egyéb 24. A csoportok fejléccel; a rádiócsoport "válassz egyet", kerek jelölővel.
- **Sötét változat minden táblához** megvan (a "…, sötét" táblák vékony burkolók a világos táblára, `theme="dark"`).

## 13. Frissítések (v3.5)

- **Ikonok mindenhol Lucide:** az asztali táblák (Projektek, Kanban, Érdeklődők, Szerződés, Projektek sötét) oldalsávja is Lucide ikonokat használ; karakter-ikon sehol nincs. Oldalsáv sorrend: `list`, `users`, `scan-line`, `file-text`, `car`, `wrench`.
- **Riportok:** a havi diagram 12 oszlopos, kiemelt aktuális hónap (`navy`), a többi oszlop `line` színű; az időszak-választó (6 hó / 12 hó / Mind) rögzített 210 px széles, nem törhet sorba.
- **Ügyféllap:** az előzmények idővonala 6 eseményt mutat (érdeklődés, telefon, próbaút, ajánlat, visszahívás, jegyzet, e-mail); minden esemény ikon + cím + leírás + időpont.
- **iPad 10. Összegzés:** a középső oszlopban "Lépések állapota" kártya (1–9. lépés, kész / hiányos jelölés); a hiányos lépés `ask`, a kész `ok` színt kap.
- **Állapotok tábla:** 1180 × 860 px.
- **Minta adatok:** a terv összes árát, nevét, szolgáltatását, ügyfelét kitalált minta adat; ne kerüljön be az appba.
- **Az irodai szkenneres OCR döntése:** az okmányolvasás az MVP része (3–6. hét); lásd a 14. szakaszt.

## 14. Döntések a projektterv kérdéslistájából (2026. 12. 14.)

Ahol ez eltér a fenti szövegtől vagy a vászontól, ez az érvényes.

- **Kártyasugár 14 px** (`--r-md`), a `tokens.css` az egyetlen forrás (q23). A vásznon a kártyák helyenként 16 px-esek: az átvételnél a tokent kell használni.
- **Oldalsáv (q22):** sötétkék (`--brand`), Lucide ikonok 22 px / 2 px vonal. Sorrend: Projektek (`list`), Érdeklődők (`users`), Készlet (`car`), Okmányok (`scan-line`), Szerződések (`file-text`), Felkészítés (`wrench`), Riportok (`chart-column`); alul Beállítások (`settings`) és az avatar. A 13. szakasz sorrendje helyett ez érvényes.
- **Sötét mód:** szénszürke (#0E0F11 háttér, #17181B felület), nem sötétkék (q21).
- **Okmány-OCR (q01, q18):** személyes adat felhőbe nem megy. Alapból a készüléken futó OCR, kézi kitöltés a tartalék. A felhős (Gemini Flash, EU) modul elkészül, de funkciókapcsoló mögött kikapcsolva marad; az API-kulcsot a jogi egyeztetés után kötjük be. Az okmányolvasás az MVP része (3–6. hét).
- **Natív app:** Capacitorral csomagolt iOS-alkalmazás (q02). **Web:** vanilla JS, közös modulokkal; privát repó; Cloudflare Pages; fotók Cloudflare R2-ben (EU); Supabase egyelőre marad, egyeztetés után (q10, q13, q14).
- **Használtautó.hu (q05):** nincs import-felület; Chrome-bővítmény tölti ki az admin felületet: a felhasználó kiválasztja az autót, a bővítmény bepipálja a telepi appban kijelölt extrákat. A Kocsi.hu nem kell.
- **Billingo** API-val, automatikus számlakiállítás (q06). **VIN-ből gyári felszereltség** bekerül (q07).
- **Munkalap (q09):** a költség típusa listából (végén „Egyéb” + megjegyzés), az összeg kötelező, a számla feltöltése opcionális.
- **Hiányzó képernyők (q15):** fejlesztés közben készülnek a meglévő minták alapján.
- **Sérülés:** kicsi / közepes / nagy (q19); típusok: karc, horpadás, festékhiba, rozsda, repedés / törés, egyéb (q20).
- **Méretezés (q16):** kb. 5 felhasználó, 10–15 eszköz, egyszerre kb. 5.

## 15. Architektúra és üzemeltetés (v3.7)

Réteg-ábra, hosting, adatvédelmi szabályok, integrációk és a nyitott döntések listája: `ARCHITEKTURA.md`. Összefoglalva: Cloudflare Pages + R2 (EU), Supabase egyelőre, fiókok az A26 nevén, az okmánykép a kiolvasás után törlődik, felhős OCR kikapcsolva, az A26-specifikus rész külön a közös magtól. A 14. szakasz döntései továbbra is érvényesek; a 14. szakasz Google Drive-ra vonatkozó pontja: a fotók mindig R2-ben vannak, a szerződés-PDF egyirányú másolata kerül Drive-ba.
