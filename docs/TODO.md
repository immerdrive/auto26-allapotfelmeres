# Teendők (biztonság és élesítés)

Nyitott tételek; amit elvégeztünk, törölni kell innen. A „nyitott döntések” az `ARCHITEKTURA.md` 7. pontjában vannak.

## Élesítés (a felhasználók meghívásához; mind külön jóváhagyás)
- [ ] **VIN-lekérdezés (VINdata)**: a VINdata API-kulcs beírása a `supabase/functions/.env` fájlba (gitignore-olt), majd `supabase secrets set --env-file supabase/functions/.env` és `supabase functions deploy vindata --no-verify-jwt --use-api` (külön jóváhagyás). Addig a függvény nincs telepítve, a gomb érthető hibát ad. **Adatvédelem:** az alvázszám a VINdata.io-hoz (Párizs) kerül; a jogi egyeztetés (Art. 28 DPA) a kulcs bekötése előtt. A válasz valódi szerkezetét (`equipment_features`, `options`) az első valódi hívás után ellenőrizni, majd a felszereltség-leképezés (VINdata → a felmérő checkboxai, `MI`-jelöléssel) következik.
- [ ] **Resend SMTP** bekötése (Auth → SMTP); **a felhasználó kérése: 2026-12-17-re emlékeztetni.** Kell hozzá az Auto26 küldő domainje, SPF/DKIM/DMARC DNS-bejegyzésekkel; a beépített levélküldő csak a csapattagoknak küld. Addig a meghívó linkjét kézzel továbbítjuk (a `link` művelet, Beállítások → Felhasználók).
- [ ] `config.toml` auth-részének élesítése `config push`-sal: sablonok, `additional_redirect_urls`, jelszószabály (`minimum_password_length = 12`, `lower_upper_letters_digits_symbols`). **Előtte vesd össze az élő beállításokkal** (a `config push` az „n” válasz ellenére is élesít).
- [ ] `otp_expiry = 3600` (1 óra, döntés: 2026-12-16) élesítése ugyanitt.
- [ ] A `link` (recovery) művelet kipróbálása valódi Auth-szerveren; meghívó és „Elfelejtettem a jelszavam” végigpróbálása valódi levéllel. (A `felhasznalok` függvény 2026-12-16 óta él az éles projektben, `list` névtelenül 401-et ad; a bejelentkezett admin általi hívás és a `link` még végigpróbálandó.)

## Biztonsági terv (folyamatosan bővítjük; cél: bombabiztos app)
Jelölés: **[P0]** éles használat előtt kötelező · **[P1]** az első hónapban · **[P2]** folyamatos / később. Amit elvégeztünk, innen töröljük (és a `docs/FEJLESZTOI.md` rögzíti). A „külön jóváhagyás” tételek éles beállítást érintenek.

**Már megvan (nem kell újra):** RLS minden táblán, `anon` jog elvétele az új függvényeken, a személyes okmányadat csak naplózott függvényeken át nyílik (`access_log`), 90 napos törlés a lezárástól, nyilvános regisztráció tiltva, 12 karakteres jelszóerősség a kliensben, 30 perces inaktivitási kilépés és „kilépés minden eszközről” (irodai felület), az API-kulcsok csak a szerveren (Edge Function), a titkok gitignore-oltak, az okmánykép csak a böngésző memóriájában él, a fotók EXIF nélkül kódolódnak újra (feltöltési sor), `rel="noopener noreferrer"`, https-only hivatkozás-beállítás, szerepkör-ellenőrzés a függvényekben.

### 1. Hitelesítés és munkamenetek
- [ ] **[P0] MFA (TOTP)** legalább az admin szerepkörnek (Supabase Auth MFA); `aal2` ellenőrzés a kliensben **és** az RLS-ben / függvényekben a személyes okmányadatnál, a felhasználókezelésnél és a költségeknél.
- [ ] **[P0] Belépési korlát:** az Auth rate limit-jeinek (bejelentkezés, e-mail, OTP, token-frissítés) ellenőrzése és szigorítása; sikertelen belépések naplózása és riasztás; Cloudflare Turnstile a belépő és az „Elfelejtettem” űrlapon (Cloudflare Pagesre költözéskor).
- [ ] **[P0] Szerveroldali jelszószabály** élesítése (`config push`, **külön jóváhagyás, előtte összevetés az élő beállításokkal**): `minimum_password_length = 12`, `lower_upper_letters_digits_symbols`; `otp_expiry = 3600`.
- [ ] **[P0] Rövid JWT-lejárat** (`jwt_expiry` 900–1800 s) és frissítő token rotáció (`refresh_token_rotation`, reuse interval): a letiltott felhasználó hozzáférési tokenje ma még a lejáratáig (1 óra) él. Letiltáskor a függvény hívja az összes munkamenet megszüntetését.
- [ ] **[P1] Szivárgott jelszavak elleni védelem (HIBP)**: Supabase Pro csomag; a váltáskor bekapcsolni.
- [ ] **[P1] A pilot (felmérő) appban is legyen inaktivitási zár** (offline-first miatt nem kijelentkeztetés, hanem képernyőzár / PIN), és a megosztott/elveszett eszköz kezelése (távoli kijelentkeztetés, helyi adat törlése).
- [ ] **[P1] Belépési értesítő e-mail** új eszközről, aktív munkamenetek listája és egyenkénti megszüntetése a Profil ablakban.
- [ ] **[P1] A „Elfelejtettem” és a meghívó válasza ne áruljon el semmit** a fiók létezéséről (ma nem árul el; automata teszt legyen rá).
- [ ] **[P2] Passkey / WebAuthn** a jelszó mellett, amint a Supabase támogatja.

### 2. Jogosultság és adatbázis
- [x] **[P0] Jogosultsági tesztcsomag** (kész: `supabase/tests/100_matrix.sql`, 5 szerep × ~70 eset, éles projekten rollback-kel lefuttatva; a CI-be kötés és a staging hátra van): minden táblára és függvényre `anon` / `inspector` / `sales` / `admin` negatív és pozitív próba (a `supabase/tests` bővítése), köztük: `profiles.role` saját módosítása tilos, `costs` csak admin, okmányadat csak naplózott függvényen, soft-delete sor nem látszik.
- [x] **[P0] Automatikus RLS-ellenőrzés** (kész: `supabase/tests/000_audit.sql`, olvasó, éles projekten is fut; minden új migráció után futtasd): lekérdezés, hogy a `public` séma minden táblájának van-e `rowsecurity = true`, és minden `security definer` függvénynek fix `search_path`-ja és `revoke … from anon` van; új migrációnál a lista fusson.
- [ ] **[P0] Felmérők láthatósága:** ma minden profillal rendelkező felhasználó (a `sales` is) minden felmérést olvas, írni az `admin` és az `inspector` írhat, de bárkiét (`inspections` RLS, 6. migráció). Döntés kell: a felmérő csak a sajátját (és az általa felvett projektet) lássa-e; az `inspector` szerepkör szűkítése. (Az `ARCHITEKTURA.md` nyitott döntéseit ne építsük be előre.)
- [ ] **[P0] Staging környezet:** külön Supabase projekt a migrációk és a `config push` kipróbálására (ma nincs, minden közvetlenül az élesen fut). A tesztelt migráció és config megy át az élesre.
- [ ] **[P1] Adat-validáció az adatbázisban:** `CHECK` kényszerek (hossz, formátum, értéktartomány), a `jsonb` mezők (inspections.data, settings) méretkorlátja és sémája, a fotók számának/méretének korlátja; rendszám/VIN formátum szerveroldalon is.
- [ ] **[P1] A `felszereltseg` és a `vindata` függvényt bárki hívhatja, aki bejelentkezett** (inspector is): szerepkör- és napi/felhasználónkénti keretkorlát (tábla + ellenőrzés), költségplafon riasztás (Anthropic, VINdata), a hívások naplózása (ki, mikor, melyik autóra; a VIN nélkül vagy hash-elve).
- [x] **[P1] CORS szűkítése:** a három Edge Function ma `Access-Control-Allow-Origin: *`; csak a saját origin(ek) (Pages-domain) kapjanak engedélyt.
- [ ] **[P1] Tartalom-integritás:** a véglegesített szerződés szövegének SHA-256 ujjlenyomata (és a változtathatatlanság adatbázis-triggerrel is, ne csak a kliensben); ugyanez a számlákra.
- [ ] **[P1] Optimista zárolás** a `projects` és `contacts` szerkesztésénél (verziószám), hogy két felhasználó ne írja felül egymást észrevétlenül.
- [ ] **[P2] Adatbázis-hozzáférés szűkítése:** a Supabase hálózati korlátozás (IP-lista), SSL kényszerítése, a nem használt funkciók (pg_graphql, Realtime) kikapcsolása, a PostgREST `max_rows`.

- [x] **[P0] Az `anon` táblajogának visszavonása** az `inspections` és `profiles` táblán: élesítve 2026-12-18 (`20261218100000`), utána az audit és a mátrix is rendben.
- [ ] **[P1] A 000_audit és a 100_matrix futtatása a CI-ben** (staging projekten, PR-enként), és a mátrix bővítése a Storage-szabályokkal (törlés, más bucket) és az Edge Function-ök szerepkör-ellenőrzésével (`felhasznalok` nem admin → 403).

### 3. Adattárolás, titkosítás, adatvédelem (GDPR)
- [ ] **[P0] Adatkezelési dokumentumok:** adatkezelési tájékoztató (ügyfeleknek, eladóknak), nyilvántartás az adatkezelési tevékenységekről, adatvédelmi hatásvizsgálat a személyes okmányadatra (a személyi/lakcímkártya adata kiemelt kockázat), **adatfeldolgozói szerződések (Art. 28 DPA)**: Supabase, Cloudflare, Resend, **VINdata** (a kulcs bekötése előtt), és tárolási idők.
- [ ] **[P0] Személyes okmányadat mező-szintű titkosítása** (a Supabase tárolási titkosítása mellett): alkalmazás-szintű vagy `pgsodium`/Vault alapú boríték-titkosítás, a kulcs külön, forgatható; csak a naplózott `open_contact_documents` fejti vissza. Terv előbb (jóváhagyásra), mert a séma és a kulcskezelés is változik.
- [ ] **[P0] A 90 napos törlés tényleges ellenőrzése** (`purge_contact_documents`): a migráció a pg_cron-ba ütemezi (03:15 UTC), de ha a bővítmény nem érhető el, csendben kihagyja: az éles projektben ellenőrizni, hogy az ütemezés létezik és fut; a törlés naplózása; próba kitalált adattal.
- [ ] **[P0] Törlési és hozzáférési kérelmek (érintetti jogok):** admin művelet, ami egy ügyfél minden adatát kiadja / törli / anonimizálja (kapcsolt autók, szerződések, naplók kezelésével), és annak naplója.
- [ ] **[P1] Mentések és a törlés összhangja:** a mentésekben a törölt adat a megőrzési időig megmarad; ezt az adatkezelési tájékoztató mondja ki, a megőrzési idő legyen rövid.
- [ ] **[P1] Adattakarékosság:** minden mezőnél kérdés, hogy kell-e (okmányszám, lakcím); ami nem kell, nem gyűjtjük. A VINdata-nak csak a VIN megy, a logokban sincs személyes adat.
- [ ] **[P1] Fotók (R2):** privát bucket EU jurisdictionnel, szerveroldali titkosítás, rövid lejáratú aláírt URL, életciklus-szabály (lezárt projekt fotói), EXIF/GPS eltávolítása a pilot fotóin is (a feltöltési sor már teszi), a Worker csak Supabase JWT-vel és a projekthez jogosultaknak adjon.
- [ ] **[P1] Helyi (eszközön tárolt) adat:** az IndexedDB-ben a felmérések (rendszám, VIN, fotók) titkosítatlanok. Elvesztett iPad ellen: kötelező eszköz-jelkód (MDM / szabály), szinkron után a régi felmérések törlése opció, kijelentkezéskor a helyi adat törlése (megerősítéssel, a nem szinkronizált adat védelmével).
- [ ] **[P2] Adatmegőrzési szabályok** (érdeklődő, vevő, eladó, szerződés, számla: mennyi ideig) és az automatikus anonimizálás.
- [ ] **[P2] Adatvédelmi incidens-eljárás** (72 órás bejelentés, felelős, sablon) és próba-gyakorlat.

### 4. Webes védelem (XSS, CSRF, befecskendezés, böngészőfejlécek)
- [~] **[P0] XSS-audit** (az őr kész: `tools/check-xss.mjs`; a CI-be kötés és a nyomtatás/szerződés kézi átnézése hátra van): a `h()` `html:` / `innerHTML` használatai (ma ~24 hely, főleg statikus SVG): minden helyen igazolni, hogy felhasználói szöveg nem kerül bele; automatikus ellenőrzés (CI-ben futtatható szkript), ami tiltja a nem engedélyezett `innerHTML`/`html:` új használatot. A nyomtatás/PDF és a szerződés-előnézet is (felhasználói szöveg → mindig `textContent`).
- [ ] **[P0] CSP + fejlécek (Cloudflare Pages `_headers`):** `default-src 'self'`, szigorú `script-src` (az `index.html` korai téma-szkriptje hash-sel vagy külső fájlba), `connect-src` csak a Supabase projekt, `img-src 'self' data: blob:`, `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`, `form-action 'self'`; `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, `Permissions-Policy` (kamera/mikrofon csak saját, a többi tiltva), `Cross-Origin-Opener-Policy`, HSTS (preload). Először report-only módban.
- [ ] **[P0] Külső szkriptek önhosztolása vagy SRI:** supabase-js, Tesseract.js (+ wasm és nyelvi adat), html2canvas-pro, jsPDF ma a jsDelivr-ről tölt (CSP-t és a GDPR-t is gyengíti). Saját tárhelyre másolni, rögzített verzióval és ellenőrző összeggel; a service worker onnan cache-eljen.
- [x] **[P0] CSV-export formulabefecskendezés:** a Riportok CSV-jében a `=`, `+`, `-`, `@`, tab kezdetű cella elé aposztróf (az Excel ne értelmezze képletként); a `csvCell` javítása és teszt.
- [x] **[P0] A `window.__VB_FAKE` tesztkampó tiltása élesben** (a kliens lecserélhető vele): csak explicit tesztkapcsolóval (pl. külön teszt-build / localhost) legyen elérhető.
- [ ] **[P1] Trusted Types** és a `style`-attribútumok / inline eseménykezelők kiváltása, hogy a CSP `unsafe-inline` nélkül menjen.
- [ ] **[P1] Importált fájlok validálása:** hangulat.json, felmérés-JSON, szerződéssablon `body`: séma-ellenőrzés, méretkorlát, tiltott kulcsok (`__proto__`), hibás adatnál érthető elutasítás.
- [ ] **[P1] Feltöltések:** típus + méret + tényleges tartalom ellenőrzése (képnél újrakódolás, az SVG feltöltés tiltva), az okmánykép továbbra is csak memóriában.
- [ ] **[P1] Átirányítási és link-szabályok:** `additional_redirect_urls` szűk lista; minden kimenő link `https`, `noopener`; a meghívó/helyreállító link a mi oldalunkra mutat (megvan).
- [ ] **[P1] Clickjacking és beágyazás tiltása** (`frame-ancestors 'none'`), `X-Frame-Options` tartalékként.
- [ ] **[P2] Service worker:** soha ne cache-eljen hitelesített API-választ (megvan: csak saját fájlok); verziókezelés és a régi cache törlése; a böngésző-bővítmény (hasznaltauto) saját, szűk jogosultsági modellje (csak a hahu domain, minimális `permissions`).

### 4/b. Chrome-bővítmény (hasznaltauto.hu kitöltő)
- [ ] **[P0] Első próba a valódi hasznaltauto.hu oldalon** egy tesztautóval (mezőnként: gyártmány → modell → típus AJAX, árformátum-maszk, extra-lista automatika); eltérésnél a `fill.js` és a fixture javítása.
- [ ] **[P0] MFA a bővítmény belépésében** (az Auth MFA bekapcsolása után a `popup.js` belépése kérje a kódot).
- [ ] **[P1] Minimális jogosultság fenntartása:** a `host_permissions` csak a hasznaltauto.hu admin és a Supabase projekt; új host csak indoklással. A munkamenet maradjon `chrome.storage.session`-ben (ne `local`/`sync`).
- [ ] **[P1] Terjesztés:** Chrome Web Store (nem listázott) vagy céges házirenddel (`ExtensionInstallForcelist`) a fejlesztői módú telepítés helyett; verziózás és frissítés.
- [ ] **[P2] Hajtás, ajtók, tömeg, kárpit, tető:** a felmérés kiegészítése (vagy a VINdata válaszából), hogy a bővítmény ezeket is töltse.

### 5. Titkok, függőségek, ellátási lánc
- [ ] **[P0] Titokkeresés a teljes git-történeten** (`gitleaks detect`), és a GitHub secret scanning + push protection bekapcsolása; pre-commit horog a `.env*` és kulcs-minták ellen.
- [ ] **[P0] Kulcsok forgatása és leltára:** `ANTHROPIC_API_KEY`, `VINDATA_API_KEY`, Supabase service role, DB-jelszó, Resend: lista (hol van, ki éri el, mikor forgattuk), forgatási ütemterv (negyedévente, és ha valaki kilép), költségkeretek és riasztás a szolgáltatóknál.
- [ ] **[P0] Fiókok védelme:** kötelező 2FA a GitHubon, Supabase-en, Cloudflare-en, Resend-en, VINdata-n és a domainnél; jelszókezelő; ne legyen megosztott jelszó.
- [ ] **[P1] Repó:** privátra állítás és Cloudflare Pagesre költözés (halasztva), `main` védelme (PR kötelező, kötelező ellenőrzések), aláírt commitok, CODEOWNERS.
- [ ] **[P1] Függőségek:** a rögzített CDN-verziók (és a saját másolatok) rendszeres frissítésfigyelése, ismert sérülékenységek ellenőrzése; minden új függőség indoklással.
- [ ] **[P2] Szoftver-leltár (SBOM)** és a Supabase CLI / Edge Function futtató verzióinak követése.

### 6. Naplózás, megfigyelés, incidenskezelés
- [ ] **[P0] Auditnapló:** egy közös, csak hozzáfűzhető napló: felhasználókezelés (meghívás, szerepkörváltás, letiltás), szerződés véglegesítése, CSV-export, VIN-lekérdezés, okmány megnyitása (megvan külön), belépések és sikertelen belépések, beállítások módosítása. A napló maga is RLS-védett, és senki nem törölheti.
- [ ] **[P1] Riasztások:** tömeges export, ismételt sikertelen belépés, szerepkörváltás, szokatlan időpont/helyszín; értesítés az adminnak (e-mail), az Auth-naplók és az Edge Function-naplók átnézése (a naplókban nincs személyes adat).
- [ ] **[P1] Hibakövetés (pl. Sentry) személyes adat nélkül** (szűrőkkel), hogy a hibák és a visszaélési kísérletek látszanak.
- [ ] **[P1] Incidens-forgatókönyv:** kulcs kiszivárgása (mindent forgat, minden munkamenet megszüntetése), fiók-feltörés, adatvédelmi incidens, elveszett eszköz; felelősök és elérhetőségek.
- [ ] **[P1] Kilépő munkatárs ellenőrzőlista:** letiltás, minden munkamenet megszüntetése, megosztott titkok forgatása, eszköz törlése.

### 7. Mentés és katasztrófa-helyreállítás
- [ ] **[P0] Adatbázis-mentés:** Pro csomag napi mentéssel / PITR-rel; **visszaállítási próba** (nem mentés, amíg nem próbáltuk). A Storage / R2 külön mentése.
- [ ] **[P1] Külső, titkosított másolat** egy másik EU-s tárhelyre (rendszeres export), a kulcs külön helyen.
- [ ] **[P1] Cél-értékek:** megengedett adatvesztés (RPO) és helyreállítási idő (RTO), írásban; a futtatókönyv a `docs/`-ban (hogyan áll vissza a rendszer a nulláról: migrációk, függvények, titkok, DNS).
- [ ] **[P2] Hibatűrés:** mi történik, ha a Supabase vagy a VINdata / Anthropic nem elérhető (az offline-first kezeli a felmérést; a függvények hibaüzenete érthető).

### 8. Hosting, hálózat, e-mail
- [ ] **[P0] Resend SMTP és e-mail-hitelesítés:** SPF, DKIM, DMARC (`p=quarantine`, majd `reject`) az Auto26 küldő domainjén; a Supabase beépített levélküldője csak a csapattagoknak küld. (**a felhasználó kérése: emlékeztetni**)
- [ ] **[P1] Cloudflare Pages + WAF:** bot-védelem, rate limit szabályok a belépésre, DNSSEC, egyedi domain HSTS-sel.
- [ ] **[P1] Supabase Auth: e-mail-megerősítés kötelező, a meghívó-link egyszer használatos és 1 órás** (megvan a kód; a `config push` után él).
- [ ] **[P2] Biztonsági állapotfelmérés a Supabase tanácsadójával** (Security Advisor) hetente, és a `supabase db lint`.

### 9. Mobil / PWA
- [ ] **[P1] iOS tárolás-kitelepítés:** a telepítetlen weboldal adatait a Safari 7 nap után törölheti; a telepített PWA-ra is vigyázni (szinkron minél előbb, figyelmeztetés a nem szinkronizált felmérésekre).
- [ ] **[P1] Engedélyek:** a kamera és a mikrofon (diktálás) csak használatkor, magyarázattal; a vágólap csak felhasználói művelet után (a hirdetésleírás másolásánál így van).
- [ ] **[P2] Képernyőkép / megosztás:** a személyes adatot mutató képernyők (okmányok) fedése váltáskor (app switcher előnézet).

### 10. Átvilágítás és folyamatos ellenőrzés
- [ ] **[P0] Éles használat előtti belső penetrációs ellenőrzőlista** (OWASP ASVS 2. szint és a mobil/PWA kiegészítés alapján): hitelesítés, jogosultság (IDOR), bemenet-kezelés, munkamenet, adatvédelem, naplózás; eredmény a `docs/`-ban.
- [ ] **[P1] Külső biztonsági átvilágítás** (pentest) az első éles hónap után, különösen a személyes okmányadat útvonalára.
- [ ] **[P1] Automatikus biztonsági tesztek a CI-ben:** a fenti jogosultsági csomag, az `innerHTML`-ellenőrzés, titokkeresés, a CSP-sértések figyelése (report-only), a függőségek ellenőrzése.
- [ ] **[P2] Negyedéves biztonsági áttekintés:** ez a lista, a fiókok és jogosultságok, a kulcsok kora, a naplók.

## Kivetítő (`#/wall`)
- **[P1] Külön kijelző-fiók / csak olvasó szerepkör.** A kivetítő egész nap nyitva marad, ezért nincs rajta az inaktivitási kilépés; mérlegelni: külön `display` szerepkör (csak a kivetítő által olvasott oszlopok, RLS-ben), rövid lejáratú, eszközhöz kötött belépés. Addig: csak az irodai géppel, zárolt képernyővel.
- **[P2] Adatminimalizálás:** a kivetítő ma a teljes `projects` sort lekéri; szűkíteni a szükséges oszlopokra.

## Fotók (R2)
- [ ] Cloudflare R2 bucket (privát, EU jurisdiction), Worker (Supabase JWT ellenőrzés, aláírt URL), `project_photos` migráció (előtte SQL-jóváhagyás), majd a `transport` megírása és a `foto-feltoltes.js` bekötése. A kliens oldala kész: lásd `docs/FEJLESZTOI.md`.
