# VehicleBuddy – sématerv

Állapot: **jóváhagyva (2026-12-14, a 6 ajánlással és az alábbi bizományi kiegészítéssel); migráció még nem készült.** A „Ne tedd” szerint minden séma-változtatás migrációban megy, előre jelezve; ez a dokumentum az az előzetes jelzés. A migrációk készülnek a `supabase/migrations/*` fájlok (fázis: F3). Az adatbázis helye (q10) és a megőrzési idő (q11) még egyeztetés alatt van, ezért a terv Postgres-általános, és a törlés/export konfigurálhatóra épül.

## Üzleti modell: bizományi értékesítés
Az Auto26 **kizárólag bizományi értékesítéssel** foglalkozik, nem vásárol autót. A tulaj behozza az autót, felmérik, az Auto26 szakértői árat ajánl, amiből levonják a jutalékot / díjat. Ha a tulaj otthagyja az autót, 30–60 napon belül eladják; a vevő az értékesítésnél lép be. Ennek következményei a sémára:
- Az eladó a **tulajdonos** (`contacts.kind = seller`), a jármű nem az Auto26 tulajdona. Nincs „beszerzési ár”: a pénzügyi alap a **szakértői ár** (amit a tulaj kap, a jutalék levonása előtt), a **jutalék / díj** és az **eladási ár**.
- A projekt **határidős**: a bizomány kezdete és lejárata (30–60 nap) látható a Kanbanon, a lejárat előtt jelzés kell.
- Két szerződés: **bizományi szerződés** (tulaj, a leadáskor) és **adásvételi** (vevő, az eladáskor). Az eladás után **elszámolás** a tulajjal (eladási ár − jutalék − esetleges költségek).
- **Az Auto26 „árrése” a jutalék** (és az esetleg ráterhelt költség), nem eladási ár mínusz beszerzési ár. A riportok ezt mutatják.
- Az átadó dokumentumok (`docs/ARCHITEKTURA.md`, `docs/SPEC.md`) „beszerzési ár / árrés” szavai ennek megfelelően értendők. **Tisztázandó az A26-nál** (lásd lent): fix díj vagy százalék, ki viseli a felkészítés költségét (levonják-e a tulaj kifizetéséből), és mi történik a határidő lejártakor.

## Elvek
1. **A pilot nem törik el.** Az `inspections` tábla és a szinkron változatlan marad. Az új táblák köré épülnek; a felmérés egy projekthez kötődik (nullable `project_id`), a régi felmérések projekt nélkül is működnek.
2. **Személyes adat külön táblában**, szigorúbb szabályokkal, hogy az RLS egyszerű legyen, és a törlés/export egy helyen menjen.
3. **Okmánykép nem tárolódik** a kiolvasás/ellenőrzés után. Ha ideiglenesen kell (irodai szkenner), külön, rövid életű tárban és időzített törléssel.
4. **Puha törlés + `updated`/`created_by`** a pilot mintájára; valódi törlés csak a megőrzési szabály szerinti, szerepkörhöz kötött függvénnyel.
5. **A közös magban nincs A26-név**; az A26-specifikus listák (költségtípusok, hirdetés-panelek, szerződéssablonok) adatként (`settings`, `templates`) élnek, nem kódban.

## Szerepkörök
`profiles(user_id pk → auth.users, name, role)`; `role` ∈ `admin`, `sales` (értékesítő), `inspector` (felmérő). Az első adminokat kézzel vesszük fel.

| Modul | admin | sales | inspector |
|---|---|---|---|
| Felmérés, fotók | ír | olvas | ír |
| Projektek, érdeklődők, ügyfelek | ír | ír | olvas (csak a sajátjai) |
| Személyes adat (eladó/vevő) | ír | ír | – |
| Költség, szakértői ár, jutalék, elszámolás | ír | – | – |
| Szerződések, dokumentumok | ír | ír | – |
| Riportok | olvas | olvas | – |
| Felhasználók, beállítások | ír | – | – |

A pénzügyi adatokat (szakértői ár, jutalék, elszámolás) **külön `project_finance` tábla** védi admin-only sorszintű szabállyal; a `projects` tábla marad olvasható az értékesítőknek (az RLS sorszintű, ezért nem oszlopszintű védelmet használunk).

**A pilot mai felhasználói:** mindenki `inspector` profilt kap, az A26 vezetője és a fejlesztő `admin`. A régi `inspections` szabály addig él, amíg minden meglévő felhasználónak van profilja, csak utána szigorodik (nincs kizáródás az átállásnál).

## Táblák (vázlat)

| Tábla | Fő mezők | Megjegyzés |
|---|---|---|
| `vehicles` | `id`, `vin`, `plate`, `make`, `model`, `year`, `fuel`, `kw`, `cc`, `km`, `data jsonb` | a jármű adatlap. A projekthez kötéskor **egyszer** másolódik a felmérésből; utána a `vehicles` az irányadó a fejlécadatokra (rendszám, VIN, márka, modell), a felmérés az állapotadatokat viszi |
| `projects` | `id`, `vehicle_id`, `seller_id` (→ contacts), `buyer_id` nullable, `stage` (8 szakasz), `status`, `owner_id`, `consignment_start`, `consignment_until` (30–60 nap), `next_step`, `list_price`, `sold_at`, `closed_at` | a Projektek/Kanban alapja; a lejárat figyelmeztetéshez kell |
| `project_finance` | `project_id` pk, `expert_price`, `fee_kind` (fix / százalék), `fee_value`, `sale_price`, `settlement` jsonb (elszámolás), `settled_at` | **csak admin**; a jutalék és az elszámolás; a mezők pontosítása az A26 válaszától függ |
| `project_events` | `project_id`, `at`, `by`, `type`, `text` | tevékenységnapló / történet |
| `inspections` | (meglévő) + `project_id` nullable | változatlan szinkron |
| `contacts` | `id`, `kind` (seller/buyer/lead), `name`, `phone`, `email`, `source`, `status`, `next_step`, `data jsonb` | érdeklődők és ügyfelek; személyes adat |
| `contact_documents` | `contact_id`, `birth_name`, `mother_name`, `birth_place`, `birth_date`, `id_number`, `address`, `address_card_no` | az okmányokból kiolvasott adat. **Közvetlenül senki nem olvashatja**: csak az `open_contact_documents(id)` függvényen át, ami naplóz az `access_log`-ba (a Postgres a SELECT-et nem tudja triggerrel naplózni). Oszlopszintű titkosítás induláskor nincs; a q27 jogi egyeztetése dönt |
| `project_contacts` | `contact_id`, `project_id`, `interest` | az érdeklődő melyik autó iránt érdeklődik |
| `costs` | `project_id`, `type` (lista + „egyéb”), `amount`, `note`, `invoice_path` nullable, `charged_to_owner` bool | munkalap (q09); csak admin ír/olvas; a `charged_to_owner` az elszámoláshoz kell (A26-tól tisztázandó, levonják-e) |
| `contracts` | `project_id`, `kind` (`consignment` / `sale` / `settlement`), `template_id`, `seller_id`, `buyer_id` nullable, `fields jsonb`, `pdf_path`, `status`, `signed_at` | bizományi szerződés a leadáskor (nincs vevő), adásvételi az eladáskor, elszámolás az eladás után |
| `templates` | `kind`, `name`, `body`, `fields` | az A26 jóváhagyott szövegei (q17); adatként |
| `listings` | `project_id`, `portal`, `text`, `extras jsonb`, `published_at` | hirdetés; a Chrome-bővítmény ebből dolgozik |
| `invoices` | `project_id`, `provider`, `external_id`, `status`, `amount` | Billingo (q06) |
| `calendar_events` | `project_id`, `kind`, `at`, `google_event_id` | Naptár-szinkron |
| `vin_lookups` | `vin`, `at`, `raw jsonb`, `mapped jsonb` | VINdata eredmény gyorsítótára (csak járműadat) |
| `access_log` | `at`, `user_id`, `table`, `row_id`, `action` | ki nyitott meg okmányt/személyes adatot |
| `settings` | `key`, `value jsonb` | cég adatai, költségtípusok, hirdetés-panelek, funkciókapcsolók (felhős OCR: **ki**) |
| `profiles` | lásd fent | szerepkörök |

## Projektfotók (`project_photos`, f-auto, v3.8) – előzetes jelzés, migráció még nincs
A hirdetési és értékesítési fotók táblája (a pilot felmérési fotói továbbra is a felmérés JSON-jában és a `photos` bucketben vannak, ezt nem érinti). Tervezett oszlopok: `id`, `project_id`, `kind` (`listing` / `sale`), `position`, `original_path` (nyers, külön R2 útvonal), `edited_path`, `tilt_deg` (mért szög), `correction` jsonb (`exposure`, `contrast`, `saturation`, `temperature`, `tint`, opcionálisan `shadows`, `highlights`), `correction_strength` (0–1, alap 1), `correction_source` (`auto` / `manual`), `created_at`, `created_by`. RLS: admin és sales ír/olvas, a felmérő a saját projektjeit olvassa (mint a `projects`). Az `original_path` törlése a megőrzési döntés (q11) szerint. Az állapotfelmérési fotókra a korrekció nem fut. Az iOS-app ezt a Felkészítés szakaszban használja; a migráció az `f-auto` fejlesztésének indításakor készül, jóváhagyásra.

## Fájlok
Képek és PDF-ek **Cloudflare R2-ben (EU)**, útvonal: `<project_id>/<típus>/<sha1>.jpg` (típus: pl. `listing`, `sale`; a nyers eredetik külön `raw/` alatt, hogy a törlési szabály külön kezelhető legyen). A kliens a feltöltés előtt méretez (hosszabb oldal ~2000 px, JPEG ~80%). Feltöltés aláírt URL-lel, amit egy szerveroldali függvény ad ki a szerepkör ellenőrzése után. A pilot `photos` bucketje (Supabase Storage) az átköltöztetésig megmarad; az átköltöztetés külön, visszafordítható migrációs lépés.

## Sérülés-adat (a felmérés JSON-jában, nem tábla)
`pin.size`: „Kicsi” | „Közepes” | „Nagy” (szövegként tárolva, cm-határok nélkül; q19), a régi jelöléseknél üres. `pin.sub`: Karc, Horpadás, Festékhiba, Rozsda, Repedés / törés, Egyéb (q20). Átírás (megvalósítva az F2-ben, `migratePins`): Lepattogzás → Festékhiba; Törés / repedés → Repedés / törés; Hiányzik → Egyéb („Hiányzik” a megjegyzés elején). `thick` (µm) változatlan. Az „Egyéb” megjegyzésének kötelezővé tétele még **nincs kész**. Séma-változtatás nem kell hozzá.

## Migrációs sorrend (javasolt)
0. **Tesztprojekt:** `auto26-dev` (második ingyenes Supabase-projekt az immerdrive-fiókban), minden migráció előbb ott fut le, csak kitalált mintaadattal; utána megy az élesre.
1. `profiles` + szerepkör-segédfüggvény (`auth_role()`); a meglévő `inspections` szabályok szerepkörösítése, **előtte a pilot felhasználóinak profilt kell adni** (mind `inspector`, vezető + fejlesztő `admin`), különben kizárjuk őket.
2. `vehicles`, `projects`, `project_finance`, `project_events`, `inspections.project_id`.
3. `contacts`, `project_contacts`, `contact_documents` (+ `open_contact_documents`), `access_log`.
4. `costs`, `contracts`, `templates`, `listings`.
5. `invoices`, `calendar_events`, `vin_lookups`, `settings`.
Minden lépés után: szerepkörönkénti jogosultsági teszt, és a pilot-app szinkronjának ellenőrzése.

## Nyitott, a séma végleges alakját érinti
- **q10** (marad-e a Supabase) – a kód ne kössön Supabase-specifikus megoldáshoz, ahol egyszerűen elkerülhető.
- **q11** (megőrzési idő) – a törlés/export autó- és ügyfélszintű, konfigurálható.
- **q27** (adatkezelő/adatfeldolgozó) – a `contact_documents` és az `access_log` ettől függően bővülhet.
- **Bizományi részletek (A26-tól):** fix díj vagy százalék; a felkészítés költségét levonják-e a tulajtól; mi történik a 30–60 napos határidő lejártakor (hosszabbítás, árcsökkentés, visszaadás); mi a pontos elszámolási folyamat. Ezek a `project_finance`, `costs`, `contracts` mezőit érintik.
- A meglévő ~80 autó készlet táblázatának oszlopai (adatátvétel) – a `vehicles`/`projects` mezők pontosításához.

## Személyes adat: döntések (2026-12-15)
- **Titkosítás:** a `contact_documents` mezői egyszerű szövegként tárolódnak; a védelem a kliensből zárt tábla (RLS, nincs közvetlen jog) és a naplózó `open_contact_documents` / `save_contact_documents` függvények. Oszlopszintű titkosítás csak akkor, ha a q27 jogi egyeztetése kéri (a kulcs az adatbázisban lenne, ezért önmagában keveset ad).
- **Megőrzés:** a lezárt projekt ügyfelének okmányadata a lezárás (`projects.closed_at`) után 90 nappal automatikusan törlődik (`purge_contact_documents`, naponta pg_cron-nal). Az ügyfél rekord, a napló (`action = 'purge'`) és a szerződés PDF marad. A szerződés PDF számviteli megőrzési ideje a jogi egyeztetés (q11) tárgya. A projekt lezárásakor a `closed_at` kitöltése az alkalmazás dolga.
- **Dashboard-hozzáférés:** az SQL szerkesztőn át az adatbázis közvetlenül olvasható, ez nem naplózódik. Szervezési védelem: Dashboard-hozzáférése csak két embernek van (fejlesztő, az A26 vezetője), mindkettőnek 2FA; a többi admin csak az appot használja. Ha a jogi egyeztetés szigorúbbat kér: pgaudit bekapcsolható utólag, átépítés nélkül.
