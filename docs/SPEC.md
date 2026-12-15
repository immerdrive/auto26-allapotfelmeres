# VehicleBuddy – funkciólista (vázlat, azonosítókkal)

A teljes, élő lista a "VehicleBuddy projektterv" artifactban van (státuszokkal és kérdésekkel). Ez a kivonat azt rögzíti, ami a designhoz kell. Ha a két leírás eltér, a projektterv az érvényes.

Folyamat, 8 szakasz: Lead, Bevét, Felmérés, Felkészítés, Hirdetés, Értékesítés, Üzletkötés, Lezárás.

| Azonosító | Funkció | Képernyő a terven |
|---|---|---|
| `a-lap` | Digitális állapotlap iPaden, offline mentéssel | iPad: Alapadatok … Összegzés |
| `a-reteg` | Fényezés rétegvastagság (µm) rögzítése elemenként | iPad: Karosszéria |
| `a-extra` | Extrák / felszereltség, VIN-ből előtöltve | iPad: Extrák |
| `a-vin` | VIN alapú gyári felszereltség | iPad: Extrák (jobb panel) |
| `a-mi` | MI szint-javaslat az extrák alapján (csak járműadat megy ki) | iPad: Extrák |
| `b-forg` | Forgalmi beolvasása telefonról | Telefon: Okmány fotózása |
| `b-ocr` | Okmány-OCR ellenőrzéssel (irodai szkenner is; az MVP-be javasolt, 3–6. hét) | Asztali: Okmány-ellenőrzés |
| `f-lap` | Munkalap: felkészítés költségei típus és összeg szerint, számla opcionálisan | Asztali: Felkészítés |
| `f-szerk` | Alap képszerkesztő a hirdetési fotókhoz | iPhone: képszerkesztő |
| `f-auto` | Automatikus fotókorrekció: kiegyenesítés (szenzor), fény/szín (kis, globális paraméterek); nem romboló, csúszkával állítható | iPhone: irányított fotózás, képszerkesztő (Felkészítés) |
| `h-hahu` | Használtautó.hu kitöltése Chrome-bővítménnyel (extrák bepipálása) | Chrome-bővítmény |
| `d-szaml` | Számlakiállítás Billingo API-val a folyamatból | Asztali: Lezárás |
| `d-drive` | Generált szerződés-PDF egyirányú másolata az autó Drive-mappájába | Háttér |
| – | Projektlista, Kanban (8 oszlop), szűrők | Asztali: Projektek, Kanban |
| – | Érdeklődők, történet | Asztali: Érdeklődők |
| – | Szerződéskészítés élő előnézettel | Asztali: Szerződéskészítés |

Döntve (2026-12-14): az okmányolvasás az MVP része (3–6. hét), készüléken futó OCR-rel; felhős OCR kikapcsolva.

**f-auto (v3.8 kiegészítés):** a fotós nyers képei „kicsit jobban mutassanak”: kiegyenesítés, fényerő, kontraszt, telítettség, fehéregyensúly. **Nem kell:** generatív háttércsere, háttéreltávolítás, rendszámtakarás, 360° nézet. Hely: iOS-app, az `f-szerk` mellett; szakasz: Felkészítés; becsült hely az ütemtervben: 7–10. hét (az 850 órás keretbe belefér). Részletek: `docs/ARCHITEKTURA.md` 8. pont.

Adatvédelem: EU-s tárolás (Supabase Frankfurt, Cloudflare R2 EU). Külső szolgáltatóhoz (pl. MI) csak járműadat mehet, személyes adat nem.

A felmérés 10 lépését és a lépések tartalmát a `DESIGN.md` 5/a pontja rögzíti (a pilot alapján). Az extrák 240 tételét a pilot adatfájlja (`data.js`) tartalmazza, a terv ugyanazokat a címkéket használja.

Tervezett (a pilotban még nincs): VIN alapú gyári felszereltség előtöltés (`a-vin`), átadás az irodának, okmány-OCR ellenőrző képernyő (`b-ocr`).
