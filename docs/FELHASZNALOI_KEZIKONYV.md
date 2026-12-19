# VehicleBuddy – felhasználói kézikönyv

Az Auto26 ügyviteli rendszerének használati útmutatója. Két részből áll: **az állapotfelmérő alkalmazásból** (a telepen, iPaden vagy telefonon) és **az irodai webes felületből** (számítógépen). Ugyanazokkal az adatokkal dolgoznak, ezért amit az egyikben rögzítesz, a másikban is látszik.

> **Állapot (2026. december):** a leírt funkciók élesben kipróbálhatók. A *Szerződések* képernyő egyelőre **minta szöveggel** működik (4.8), a telepíthető iOS-alkalmazás még készül; ezeket a „Mi jön még” fejezet sorolja fel.

## Tartalom
1. [Mire jó a rendszer, és ki mit lát](#1-mire-jó-a-rendszer-és-ki-mit-lát)
2. [Belépés és telepítés](#2-belépés-és-telepítés)
3. [Állapotfelmérés (iPad, telefon)](#3-állapotfelmérés-ipad-telefon)
4. [Irodai felület](#4-irodai-felület)
5. [Adatvédelem: amit érdemes tudni](#5-adatvédelem-amit-érdemes-tudni)
6. [Gyakori kérdések és hibaelhárítás](#6-gyakori-kérdések-és-hibaelhárítás)
7. [Mi jön még](#7-mi-jön-még)
8. [Fogalmak](#8-fogalmak)

---

## 1. Mire jó a rendszer, és ki mit lát

A rendszer az autó egész útját követi, a bevételtől az eladásig. Egy autó **projekt**, amely nyolc **szakaszon** halad végig:

**Lead → Bevét → Felmérés → Felkészítés → Hirdetés → Értékesítés → Üzletkötés → Lezárás**

Háromféle szerepkör van. Ki melyiket kapja, azt az adminisztrátor állítja be.

| | Felmérő | Értékesítő | Adminisztrátor |
|---|---|---|---|
| Állapotfelmérés (app) | ✓ | ✓ | ✓ |
| Projektek, Készlet (megtekintés) | ✓ (csak olvashat) | ✓ | ✓ |
| Érdeklődők, Okmányok, Riportok | – (a menüben sem jelenik meg) | ✓ | ✓ |
| Felkészítés: autólista, szakaszváltás | – | ✓ | ✓ |
| **Felkészítés költségei** | – | – | ✓ |
| **Beállítások** (szerepkörök, listák, cégadatok) | – | – | ✓ |
| Okmányadat megnyitása | – | ✓ (naplózva) | ✓ (naplózva) |

## 2. Belépés és telepítés

- **Belépés:** e-mail-cím és jelszó. Regisztrálni nem lehet: a fiókot az adminisztrátor veszi fel, és **e-mailben kapsz egy meghívó linket**, amelyen beállítod a jelszavadat (legalább 12 karakter, kis- és nagybetű, szám és speciális karakter; a képernyő élőben mutatja, mi teljesült). A link egyszer használható és rövid ideig érvényes; ha lejárt, kérj újat az adminisztrátortól.
- **Elfelejtett jelszó:** a belépő oldalon írd be az e-mail-címedet, és kattints az *Elfelejtettem a jelszavam* gombra; e-mailben kapsz egy linket az új jelszó beállításához.
- **Első belépéskor** az alkalmazás megkérdezi a **teljes nevedet**; ez kerül a felmérők „Felmérő” mezőjébe. Később a jobb felső monogramra koppintva módosíthatod.
- **Telepítés iPadre / iPhone-ra:** nyisd meg az alkalmazás címét Safariban, koppints a *Megosztás* gombra, majd a *Főképernyőhöz adás*-ra. Ezután külön ikonról indul, és internet nélkül is megnyílik.
- **Világos / sötét mód:** a bal alsó monogramra kattintva, a *Profil és súgó* ablak *Megjelenés* pontjában (automatikus, világos vagy sötét); adminisztrátorként a *Beállítások → Megjelenés* szakaszban is.
- Az irodai felület egy másik cím alatt érhető el (az alkalmazás címe után `/web/`). Ugyanazzal a fiókkal lépsz be.

## 3. Állapotfelmérés (iPad, telefon)

Az iPaden érdemes **fekvő** tájolásban dolgozni: itt a legkényelmesebb, a vezérlők nagyok, a sérülések oldalon jobb oldalon külön panel nyílik. Telefonon és álló iPaden is használható.

### 3.1 A lista képernyő
Itt látod az összes felmérést. Egy kártyán: rendszám, típus, dátum, a felmérő neve, és hogy **kész-e** (*Kész ✓*), vagy hány adat hiányzik még. A kártyán a felhő jelzi a mentést: ☁ feltöltve, ⏳ feltöltésre vár.

- **Új felmérés:** az alsó, fix sávon. Előbb csak a **rendszámot** kéri egy kis ablakban (hogy a helyszínen ne kelljen az ügyfél előtt forgalmit olvasni); a többi adat később, az adatlapon tölthető ki. Ha már van ilyen rendszámú felmérés, rákérdez.
- **Megnyitás:** koppints a kártya bármely pontjára.
- **⋯ gomb:** megnyitás, JSON-mentés, törlés.
- A fejléc szinkron-jelzőjére koppintva azonnal elindul a szinkronizálás.

### 3.2 A felmérés 4 lépése
A felmérést fent látható léptető vezeti végig. A **Telepi** és a **Felszereltség** lépés alatt, a részei a lépés mellett „kinyílnak” (a Telepinél: Jelölések, Gumik, Állapot; a Felszereltségnél: Műszaki, Kényelmi, Biztonsági, HiFi, Egyéb). Az Összegzésnél a részek eltűnnek. A részek gombján szám / pipa jelzi, mennyi van már kitöltve. Az *Előző / Következő* gombok a részeken is végigvezetnek (10 állomás), lapozhatsz ujjal elhúzva is (a Jelölések ábráján nem).

| # | Lépés | Mit rögzítesz |
|---|---|---|
| 1 | **Alapadatok** | rendszám, alvázszám, márka, típus, évjárat, üzemanyag, teljesítmény, futás, dokumentumok |
| 2 | **Telepi felmérés** | az autó átvételekor a telepen: rétegvastagság és sérülések jelölése (külső és belső), gumik, állapot, szerviz – lásd 3.5 |
| 3 | **Felszereltség** – Műszaki, Kényelmi, Biztonsági, HiFi | felszereltség: nagy, koppintható jelölőnégyzetek, kereső a lista tetején; a rovatok és a feliratok a hasznaltauto.hu hirdetésfeladó űrlapját követik, így a hirdetésbe egy az egyben átvihetők |
|  | *(Felszereltség, folytatás)* **Egyéb** | két rovat egy oldalon: Kiegészítő felszereltség (pl. pótkerék, töltőkábel) és Egyéb információk (pl. garanciális, törzskönyv, vezetett szervizkönyv) |
| 4 | **Összegzés** | ellenőrzés, hiánylista, nyomtatás/PDF |

A mentés **automatikus**; nem kell külön elmenteni.

### 3.3 Alapadatok kitöltése
- **Rendszám:** a beírás közben formázódik (ABC-123 vagy a régi AA BC-123). Külföldi vagy egyedi rendszámhoz kapcsold be az *egyedi* opciót.
- **Alvázszám (VIN):** 17 karakter, **I, O és Q nem lehet benne**. Az alkalmazás ellenőrzi a formátumot és (ahol kötelező) az ellenőrzőszámot, és jelzi, ha valami gyanús. Európai autónál az ellenőrzőszám eltérése csak figyelmeztetés, hiszen ott nem kötelező.
- **Kitöltés forgalmiból:** az Alapadatok tetején a *Fotózás* vagy *Kép* gombbal a forgalmi engedélyből az alkalmazás kiolvassa a járműadatokat (alvázszám, rendszám, évjárat, márka, típus, hengerűrtartalom, teljesítmény, üzemanyag). **A kép nem hagyja el a készüléket, és nem tárolódik.** Az első használatkor az olvasóprogram letöltődik (kb. 10 MB, utána gyors).
  - A kiolvasás után egy **ellenőrző ablak** mutatja az adatokat; **mindig vesd össze a forgalmival**, főleg az alvázszámot karakterenként. Csak a bepipált mezők kerülnek be. A bizonytalan olvasat alapból nincs bepipálva, a gyanús karakter ki van emelve.
  - A *műszaki érvényességet* kézzel kell beírni (a forgalmin kézírásos), ez kötelező mező.
- **VIN lekérdezés:** ha az alvázszám érvényes (17 karakter, I/O/Q nélkül) és jóváhagytad (az ellenőrző ablakban vagy kézzel beírva), az alvázszám mezője alatt a *VIN lekérdezés* gombbal kérheted a gyári adatokat és a gyári felszereltséget (VINdata.io). **Díjköteles**, ezért a gomb előtt még egyszer rákérdez, és az alvázszámot ellenőrizned kell. Csak az alvázszám megy ki, a név, a rendszám és a fotók nem. Az eredmény a felmérésben marad: ugyanarra az alvázszámra nem kérdez újra (a gomb ilyenkor *Gyári adatok megnyitása*). A felszereltség a gyártói lista angolul; a hiány nem bizonyítja, hogy nincs meg. Bejelentkezés és internet kell hozzá.
- A kötelező adatok hiányáról a mező alatti jegyzet, és az Összegzés *hiánylistája* szól.

### 3.4 Felszereltségi szint javaslata (MI)
Az **Összegzés** oldalon a *Felszereltségi szint* kártyán a *Javaslat kérése* gombbal az alkalmazás 1–3 lehetséges szintet javasol valószínűséggel, indoklással és forrásokkal, megmutatva, mely extrák „széria”, melyek nem.
- Kiszámítása **csak járműadatból** történik (márka, modell, évjárat, kivitel, üzemanyag, teljesítmény, váltó, bejelölt extrák). **Rendszám, alvázszám, név és fotó nem kerül ki.**
- Az *Ezt választom* gombbal a szint bekerül az Alapadatok közé, és a „széria, de nincs bejelölve” extrák közül a kiválasztottak bejelölődnek.
- Az így bejelölt extrák **sárga, szaggatott kerettel és „MI” címkével** látszanak, amíg át nem nézed őket (*Mind ellenőrizve* gomb, vagy az elem megérintése). A nyomtatásban „(MI)” jelöli őket. **A javaslat becslés; az utolsó szó a felmérőé.**

### 3.5 Telepi felmérés
A lépésen három rész van: **Jelölések** (ábra), **Gumik** és **Állapot** (tisztaság, műszaki állapot és szerviz). A gumiknál rögzítsd, milyen abroncs van az autón.

**Jelölések.** A lapfül tetején váltasz **Külső** és **Belső** között. Belül hét nézet közül választasz: **Műszerfal, Konzol, Első ülés, Hátsó ülés, Ajtók, Tető, Padló/csomagtér**. A kiválasztott rajzon arra az alkatrészre koppints (kormány, váltógomb, háttámla, kilincs, karfa…), ahol a sérülés, kopás vagy szakadás van. Az első ülésnél a jelölés ablakában választod ki, hogy a bal vagy a jobb ülésről van szó. A nézet gombján szám jelzi, hány jelölés van rajta.
Külsőn a **Rétegvastagság** az alapértelmezett (ezt mérik először), a **Sérülés** gombbal válthatsz. A sérülések számozása **mindig 1-ről indul**, a rétegvastagság-méréseké külön.
Egy sérülésnél **több típus is kijelölhető** (pl. horpadás és karc ugyanazon a sárvédőn). A rétegvastagságnál a számot **diktálhatod**: koppints a mikrofon gombra, és mondd, pl. „százöt” (105 µm). Hozzá a Safari mikrofon- és diktálás-engedélye kell; a hangfelismerést az Apple végzi (csak a kimondott szám megy át, fotó, rendszám nem). Ha nem érti, a szám beírható.

A külső ábra: egy „kiterített” autót látsz, mint a papír lapon: középen felülnézet, mellette a két oldal, fent az eleje, lent a hátulja. A kép bal fele mindenhol az autó **bal oldala**.
1. **Koppints az autóra** oda, ahol a sérülés vagy a mérés van. Az autón kívülre nem lehet pontot tenni.
2. A felugró ablakban válaszd ki: **Sérülés** (piros számozott pötty) vagy **Rétegvastagság** (sárga X).
3. *Sérülésnél:* típus(ok) (külsőn: karc, horpadás, festékhiba, rozsda, repedés/törés, egyéb; belül: szakadt, kopott, folt, karc, törött, hiányzik, égésnyom, egyéb), méret (kicsi / közepes / nagy), megjegyzés, fotó. Az *Egyéb* típusnál mindenképp írd le megjegyzésben, mi a sérülés (az alkalmazás ezt egyelőre nem kényszeríti ki).
4. *Rétegvastagságnál:* a mért érték mikrométerben (µm), megjegyzés, fotó. Ugyanarra a panelre több mérés is rakható.
5. A fotózáshoz telefonon/táblagépen a **Fotózás** gomb a hátsó kamerát nyitja, a **Feltöltés** a galériából tölt be (több képet is). A kép koppintásra teljes képernyős nézetben nyílik (lapozás, csere, törlés).
6. A **Kész** gombbal zárod az ablakot. A törlés a kis kuka ikonnal van, szándékosan nem a nagy gomb mellett. Ha az ablakon kívülre koppintasz, és még nem írtál be semmit, a pötty **nem mentődik**. Ha már van benne adat, az ablak nem záródik be, hanem jelzi: a **Kész** menti, a kuka törli.
A rajz 1×, 1,5× vagy 2× nagyítással nézhető. A jelölések az ábrán csak a pöttyöt mutatják; az adatok rámutatásra (gépen) vagy a jelölés megnyitásakor látszanak.

### 3.6 Összegzés, nyomtatás, mentés
- **Hiánylista:** felsorolja, mi hiányzik vagy hibás formátumú. A felmérés akkor „Kész ✓”, ha minden kötelező adat megvan.
- **Nyomtatás / PDF:** a papír lap elrendezését adja (A4: azonosítók, felszereltség, állapot, szerviz, gumik, autó-ábra a jelölésekkel és a fotók mellékletben). A telepített alkalmazásban PDF készül, amit megoszthatsz vagy letölthetsz.
- **JSON-mentés:** a felmérés teljes adata fájlba.
- **Átmásolás a hasznaltauto.hu-ra:** a felszereltség-mezők a portál mezőit tükrözik, hogy átmásolhatók legyenek.
- **Hirdetés leírása:** az Összegzésen a *Hirdetés leírása (hasznaltauto.hu-hoz)* gomb összerakja a „Leírás” mező szövegét a felmérésből: az autó neve, a bejelölt felszereltség rovatonként, a kiegészítők, a gumiabroncsok, a leinformálható előélet (rendszám, alvázszám), végül a cég fix záró blokkja (készlet, jogi szöveg, értékelés, nyitvatartás). A szöveget az ablakban átszerkesztheted, majd a *Másolás* gombbal a vágólapra teszed és a hasznaltauto.hu „Leírás” mezőjébe illeszted. **A hasznaltauto.hu nem engedi, hogy a leírásban ár vagy költség szerepeljen** (vételár, ÁFA, akció, hitel, részlet stb.): ha ilyen szó van a szövegben, az ablak sárgán jelzi. Az ár- és beszámítás-jellegű „Egyéb információk” jelölők (pl. ÁFA visszaigényelhető) nem kerülnek bele. A szöveg nem tárolódik, ezért a másolás előtt nézd át. Internet nélkül is működik (az utolsó ismert záró blokkal).

### 3.7 Internet nélkül
Az alkalmazás **offline is működik**: minden a készüléken mentődik, és amint van internet, magától feltöltődik (a lista fejlécében a jelző mutatja az állapotot). Ha két készüléken ugyanazt a felmérést szerkesztik, a *később mentett* változat győz; a másik készüléken megnyitott felmérést a szinkron nem írja felül, amíg szerkeszted.

## 4. Irodai felület

Számítógép böngészőjében (min. 1280 px szélesség ajánlott). Bal oldalon az oldalsáv, felül a keresés és az adott képernyő gombjai, az oldalsáv alján a téma-váltó, a kilépés és a monogram.

**Rendezés.** A Projektek és a Készlet táblázatában a fejléc nevére kattintva rendezhetsz (▲ növekvő, másodszor ▼ csökkenő, harmadszor vissza az alapsorrend). Az üres értékek (pl. nincs ár) mindig a lista végére kerülnek. A rendezést és a kijelölt szűrőt (szakasz-chip, érdeklődő-típus) a program megjegyzi: legközelebb is úgy nyílik meg. Ha szűrő vagy keresés él, a felső sávban megjelenik a **Szűrők törlése** gomb.

**A bal oldali menü** nagy képernyőn alapból nyitva van (ikon + felirat, három csoportban: Munka, Folyamat, Áttekintés). A menü tetején lévő gombbal összecsukhatod ikonokra (ilyenkor az ikonra mutatva azonnal megjelenik a neve); az iPad-en és a kisebb képernyőn is ugyanígy kinyithatod. A választást a program megjegyzi.

**Gyorsbillentyűk** (a `?` gomb vagy a `?` billentyű megnyitja a listát): `/` keresés · `j` / `k` következő / előző sor, `Enter` megnyitás · `n` új projekt / érdeklődő · `g`, majd egy betű a váltáshoz: `p` Projektek, `l` Érdeklődők, `k` Készlet, `o` Okmányok, `s` Szerződések, `f` Felkészítés, `r` Riportok, `b` Beállítások. Beírás közben és megnyitott ablak alatt nem működnek. A súgó (rövid leírással) a `?` gombbal nyílik, és az oldalsáv alján a **monogramodra** kattintva is: ott a neved, a szerepköröd és az e-mail-címed mellett látod a billentyűk listáját.

**Biztonság.** Ha 4 óráig nem használod az irodai felületet, a program magától kilépteti a fiókodat, és újra be kell jelentkezned. **A megnyitott személyes adatot (pl. egy ügyfél okmányát) már 10 perc tétlenség után bezárja** (a fiókod bejelentkezve marad; a „Megnyitás” gombbal újra megnyithatod). Ha elvesztettél egy eszközt, vagy máshol bejelentkezve hagytad magad, kattints az oldalsáv alján a monogramodra, és válaszd a **Kilépés minden eszközről** gombot (megerősítést kér).

**Jelszó.** Az első belépéskor (meghívó linkjével) az oldal jelszót kér; ha ez valamiért kimaradt, vagy később cserélnéd, kattints az oldalsáv alján a monogramodra, és válaszd a **Jelszó beállítása / módosítása** gombot. A jelszó legalább 12 karakter, kisbetű, nagybetű, szám és speciális karakter; az oldal élőben mutatja, mi hiányzik.

### 4.0 Áttekintés (a kezdőképernyő)
Belépés után ez az oldal nyílik (a felmérőknek a Projektek). Azt mutatja, **mi vár rád ma**.
- Az oldal az **egész iroda** képét mutatja; az *Új projekt* gomb a felső sávban van.
- **Számok:** hány aktív autó van, mennyi a beakadt (a szokásosnál tovább áll ugyanabban a szakaszban), hány bizomány jár le 7 napon belül, és mennyi a mai teendő.
- **Szakasz-gombok:** egy szakaszra kattintva a Projektek listán csak az ott lévő autókat látod.
- **Rám vár:** a legsürgősebb elöl: lejárt bizomány, beakadt autó, lejáró bizomány, majd a megadott következő lépések. A sorra kattintva megnyílik az autó részletpanelje.
- **Ma / Holnap:** az átadások, megtekintések és határidők (a részletpanel *Események* szakaszában rögzíted őket), és a ma lejáró bizományok. Személyes adat (eladó neve, telefon) nincs az oldalon.

### 4.1 Projektek
Az autók listája és követése.
- **Lista vagy Kanban:** a *Lista / Kanban* kapcsolóval. A Kanban nyolc oszlopa a nyolc szakasz; **egy kártyát átfogva szakaszt váltasz** (csak értékesítő és admin).
- **Szűrés és keresés:** a szakasz-gombokkal, és a keresővel (rendszám, autó, alvázszám, eladó neve).
- **Határidő:** a bizomány lejáratát színes jelzés mutatja (lejárt / hamarosan / van idő).
- **Szakasz és haladás:** a *Szakasz* oszlopban a szakasz neve mellett látszik, hány napja áll ott az autó, alatta egy 8 szakaszos sáv mutatja, hol tart a folyamatban. Ha egy autó a szokásosnál tovább ugyanabban a szakaszban áll, a sor bal szélén sárga jelzés és ⏱ látszik (a küszöbök szakaszonként mások, pl. Felkészítés 10 nap, Értékesítés 30 nap). A *Következő lépés* oszlop a részletpanelen megadott teendőt mutatja, a *Felelős* mellett monogram van.
- **Részletpanel:** egy sorra vagy kártyára kattintva jobb oldalon nyílik: rendszám, alvázszám, eladó, szakasz, felelős, a bizomány kezdete és lejárata, listaár, következő lépés és a **napló**. A módosítások maguktól mentődnek, és bekerülnek a naplóba; jegyzetet is írhatsz.
- **Új projekt:** az *Új projekt* gomb. Add meg az alvázszámot (a rendszer ellenőrzi; egy autónak egyszerre egy aktív projektje lehet), a rendszámot, a márkát és típust, és az eladót.
- **Lezárás:** a szakaszt *Lezárás*-ra állítva a projekt lezárul. **A lezárás dátumától számít az eladó személyes okmányadatának 90 napos törlési ideje** (lásd az Adatvédelem fejezetet). Az újranyitás ezt visszavonja.

**Események a részletpanelben:** az autó panelén az *Események* szakaszban rögzítheted az átadást, megtekintést, határidőt (típus, időpont, leírás). Ezek jelennek meg a Kivetítőn (lásd 4.10).

### 4.2 Érdeklődők
Az érdeklődők, vevők és eladók ügyféllapja. Bal oldalon a lista (szűrők: *Érdeklődő / Vevő / Eladó*, kereső név, telefon, e-mail szerint), jobb oldalon az ügyféllap.
- **Új érdeklődő:** név és legalább egy elérhetőség (telefon vagy e-mail) kell; megadhatod a forrást (pl. hirdetés) és az érdekelt autót.
- **Ügyféllap:** a név, típus, telefon, e-mail, állapot, forrás és következő lépés szerkeszthető; a *Hívás* és *E-mail* gomb azonnal indít.
- **Autók:** az ügyfélhez kapcsolt autók (érdeklődik, eladóként, vevőként).
- **Előzmények:** a beszélgetések naplója típus szerint (érdeklődés, telefon, megtekintés/próbaút, ajánlat, visszahívás, jegyzet, e-mail). Bejegyzést hozzáadni lehet, **módosítani és törölni nem** (a napló így megbízható).
- **Okmányadatok:** személyes adat (születési név, anyja neve, születési hely és idő, okmányszám, lakcím, lakcímkártya száma). Alapból zárva; a *Megnyitás* gombbal nyílik, és **a megnyitás naplózódik** (ki, mikor). Másik ügyfélre váltáskor az adat újra zárul.

### 4.3 Készlet
Az eladásra váró autók áttekintése. Készleten az az autó van, amelynek a projektje aktív, és a *Felkészítés* és az *Üzletkötés* szakasz között tart.
- **Összesítők:** készleten lévő autók száma, készletérték (a listaárak összege), átlagos állásidő, foglalt autók (üzletkötés alatt).
- **Szűrők:** szakasz szerint, és a **„45 napnál régebbi”** gomb, amellyel az elakadt autók látszanak. A 45 napot meghaladó autó állásideje figyelmeztető színű.
- **Állásidő:** a bizomány kezdetétől számolva (ha az nincs megadva, a projekt létrehozásától). A sorra kattintva a projekt részletei nyílnak.

### 4.4 Okmányok
Okmány képének beolvasása és ellenőrzése. Két fül van.
**Forgalmi (autó):**
1. Válaszd ki az autót, amelyhez a forgalmi tartozik.
2. Húzd be a forgalmi képét (vagy kattints a mezőre).
3. *Kiolvasás*: a program helyben olvassa ki az adatokat (az első alkalommal letölti az olvasóprogramot).
4. Az eredménynél **vesd össze a képpel** (nagyítható): mezőnként látod a kiolvasott és a jelenlegi értéket, az alvázszám ellenőrzését és a bizonytalan olvasatokat. Csak a bepipált mezők mennek az autóhoz.
5. *Mentés az autóhoz*; ezzel a kép törlődik.
**Személyi / lakcímkártya (ügyfél):** itt az adatokat **egyelőre kézzel kell beírni** a kép mellett (az automatikus kiolvasás ennél az okmánynál még nem működik). A *Mentés* naplózódik; csak a kitöltött mezők íródnak, a meglévő adat nem nyílik meg.
**A kép sehová nem töltődik fel**, csak a böngésző memóriájában van, és mentés, mégse, a kép eldobása vagy másik képernyőre váltás után megsemmisül.

### 4.5 Felkészítés
Az eladásra előkészítés követése, a **munkalappal**.
- **Lista:** a *Felkészítésben* és *Hirdetésben* lévő autók, állásidővel; adminnak az eddigi költséggel is.
- **Munkalap (csak adminisztrátornak):** egy autót kiválasztva látod a költségtételeket és az összesítőt (összes költség, ebből a tulajdonosra terhelt). **Új költség:** típus (mosás/takarítás, polírozás/fényezés, karosszéria, szerviz/alkatrész, gumi, diagnosztika, okmány/vizsga, egyéb), összeg (kötelező), dátum, megjegyzés (az *Egyéb*-nél kötelező), és a *Tulajdonosra terhelve* jelölő. A törlés kétlépéses (*Biztosan?*), és a naplóba kerül.
- **„Kész, mehet a hirdetésre”:** a szakaszt Hirdetésre állítja.
- A számla csatolása és a tulajdonosra terhelés automatikus levonása még nincs; a jelölő most csak nyilvántart.

### 4.6 Riportok
Áttekintés az üzletmenetről. A fenti **szűrők az egész oldalt szűrik**: időszak (*30 nap / 90 nap / 1 év / Mind*), *Felelős*, *Márka*, és az *Idősor* bontása (automatikus, hetente, havonta). A *Szűrők törlése* gomb visszaállítja a teljes képet.
- **Kártyák:** aktív projektek, az időszakban eladottak (átlag és medián nap), visszaadottak (és a lezárások hány százaléka), árat csökkentettek, lejárt bizományok.
- **Új, eladott és visszaadott autók:** idősor. A kurzort a diagram fölé víve (vagy a ← / → gombbal) az adott hét/hónap értékei olvashatók le. A diagram alatt az *Adatok táblázatként* nyílik.
- **Hány nap alatt keltek el?:** hisztogram, 15 vagy 30 napos oszlopokkal, a mediánt szaggatott vonal jelzi.
- **Kördiagramok:** a lezárt projektek kimenete (eladva / visszaadva / lemondva), a visszaadás oka, ki döntött a visszaadásról, az érdeklődők forrása.
- **Sávdiagramok:** árcsökkentés mértéke, szakaszok (tölcsér), készlet állásideje, készlet márka szerint, eladási idő márka szerint, érdeklődők állapota, felkészítési költség típus szerint (csak admin).
- **CSV-export:** a *Projektek exportja (CSV)* gomb táblázatba menti az autók és projektek adatait (Excelben megnyitható). **Személyes adat (név, telefon) nincs benne.**

### 4.10 Kivetítő (az iroda falára)
A bal oldali menü *Kivetítő* pontja egy nagy, olvasásra szánt képernyőt nyit, amit a falra vetíthettek (adminisztrátor és értékesítő látja). Kilépés: *Esc* vagy a *Kilépés* gomb; teljes képernyő: *F*. **Külön kijelző-fiók a falra:** a *Beállítások → Felhasználók → Új felhasználó* ablakban válaszd a *Kijelző (kivetítő)* szerepkört. Ez a fiók csak a kivetítőt látja (semmi mást nem tud megnyitni), személyes adatot és pénzügyet nem ér el, ezért biztonságosan bejelentkezve maradhat a falon; a jobb felső gomb ilyenkor *Kijelentkezés*. Így nem kell a falra egy valódi adminisztrátor vagy értékesítő fiókot kitenni.
- **Fent:** aktív projektek, készleten, **beakadt**, a héten lejáró bizományok, mai teendők, visszahívandó érdeklődők, valamint az óra.
- **Kanban:** a szakaszok oszlopai (Lead → Üzletkötés). Minden kártyán az autó, rendszám, felelős, ár, hány napja van az adott szakaszban, és alatta az **értékesítési idő sávja** (zöld: bőven van idő, sárga: több mint fele elment, piros: 80% felett, csíkos piros: lejárt a bizomány).
- **Beakadt:** a ⏱ jelzésű kártyák – ahol egy szakaszban a szokásosnál régebben áll az autó (pl. Felkészítés 10 napnál, Értékesítés 30 napnál tovább).
- **Jobb oldalon:** *Ma* és *Holnap* (átadások, megtekintések, határidők), *Beakadt*, *Bizomány lejárata*, *Következő lépések*.
- A kép percenként maga frissül; a hosszú listák maguktól görögnek. **Személyes adat (eladó neve, telefon) nincs rajta**, így a falon is látható.
- Mivel a kijelző egész nap nyitva marad, itt **nincs automatikus kilépés**: ne hagyd nyitva olyan gépen, amihez idegenek férnek hozzá.

### 4.7 Fotószerkesztő

A fotókat a hirdetéshez itt hozhatod egységes kinézetre. Megnyitás: az oldalsáv *Fotószerkesztő* menüpontja (képikon). **A képek nem hagyják el a számítógépedet**, nincs feltöltés.

1. Húzd az ablakba a fotókat (akár egyszerre 30-at), vagy kattints a *Képek hozzáadása* gombra.
2. A program **képenként automatikusan** kijavítja az expozíciót és a színeket (az *Automatikus javítás* gombbal ki lehet kapcsolni; a kép alatt látod, mit változtatott).
3. A képeket **csoportokba** oszthatod: *Külső*, *Belső*, *Részlet*. Kattints a képre, majd a jobb oldalon válaszd a csoportot; több képet Shift- vagy Ctrl/Cmd-kattintással jelölhetsz ki.
   *Csoportjavaslat:* betöltés után a program megpróbálja kitalálni, melyik kép külső, belső vagy részlet (az égről, a fényről, a fényképezőgép adataiból és a környező képekből). A kép sarkán szaggatott „→B” jelvény mutatja a javaslatot, felül pedig egy sáv az **Elfogadom** / **Elvetem** gombokkal. Magától soha nem rak át semmit, és ahol bizonytalan, ott nem javasol. **Ez a funkció még új, ellenőrizd a javaslatokat.**
4. A **Hangulat** fülön állítsd be az első kép kinézetét (fényesség, kontraszt, színhőmérséklet, telítettség): **a csoport összes többi képe ugyanígy változik**, élőben. Ez nem ugyanazt az értéket másolja mindenre, hanem a képenkénti automatikus javítás fölé tesz egy eltolást, ezért a sötét belső és a napsütötte külső kép is jó marad.
5. Ha egy kép eltér, az **Ez a kép** fülön külön módosíthatod, és itt tudod **kiegyenesíteni** is (a ferde horizontot). A módosított képen piros pont látszik.
6. Az *Eredeti / Szerkesztett / Osztott* váltóval összehasonlíthatod; az *Osztott* nézetben egy húzható elválasztó mutatja a bal oldalon az eredetit, a jobb oldalon a szerkesztettet. A *Mentés alapértelmezettnek* gombbal a hangulat a következő megnyitáskor is megmarad ezen a gépen; az *Exportálás* / *Importálás* fájlba menti, illetve onnan tölti vissza a három csoport hangulatát (másik gépre, vagy biztonsági mentésnek).
7. Letöltés: *Ez a kép* vagy *Mind letöltése* (1600 px a hirdetéshez; az eredeti fájl nem változik). Ha a böngésző rákérdez a több letöltésre, engedélyezd.

### Hirdetésleírás (záró blokk)
A *Beállítások → Hirdetésleírás* kártyán (admin) szerkesztheted a leírás fix záró blokkját, és kapcsolhatod, hogy a rendszám és az alvázszám bekerüljön-e. A mentés után az app minden telefonon/iPaden ezt használja. Az *Alapérték* gomb az eredeti szöveget tölti vissza. Az ár- és költségszavakra a kártya is figyelmeztet.

### hasznaltauto.hu (bővítmény)
A Chrome-bővítmény letöltő és telepítő oldala a *Beállítások → hasznaltauto.hu bővítmény* szakaszban van (adminisztrátor), és mindenkinek (adminisztrátor, értékesítő) elérhető a bal alsó monogram → *Profil és súgó* → *hasznaltauto.hu bővítmény* gombbal. A letöltés mellett a **húzható csempét** a Chrome *chrome://extensions* oldalára (Fejlesztői mód bekapcsolva) húzva a Chrome telepíti a bővítményt; ha ez nem működik, a letöltés és a lépések használhatók. A bővítmény a hirdetésfeladó űrlapot tölti ki a VehicleBuddy adataiból (autó adatai, extrák bepipálása); a hirdetést te nézed át és adod fel. **Béta:** a valódi hasznaltauto.hu oldalon még nem próbáltuk, ezért az első használatkor minden kitöltött mezőt nézz át. A *Bővítmény letöltése* gomb a csomagot tölti le (a verzió és az ellenőrző összeg is látszik), az oldalon lépésről lépésre olvasható a telepítés (kicsomagolás, `chrome://extensions`, Fejlesztői mód, Kicsomagolt bővítmény betöltése). Új verziónál ugyanígy tölts le és csomagolj ki a régi helyére, majd a bővítmények oldalán nyomd meg az újratöltést. Az adminisztrátor a *Beállítások → hasznaltauto.hu bővítmény* kártyán más letöltési hivatkozást (https) is megadhat, az felülírja a beépített csomagot.

### 4.8 Szerződések

> **Fontos:** a képernyőn most **minta szövegek** vannak („MINTA SZÖVEG” vízjellel). Ezek csak az elrendezés és a kitöltés kipróbálására valók, nem jogi szövegek, ügyfélnek nem adhatók át. Az Auto26 jóváhagyott szövegét kell beletenni.

1. Válaszd ki a típust: *Bizományi*, *Adásvételi* vagy *Elszámolás*.
2. Válaszd ki a projektet: az autó és a tulajdonos adatai magukat kitöltik. Adásvételinél add meg a vevőt is.
3. Töltsd ki az árat, a foglalót, a fizetési módot, a jutalékot, a dátumot és a helyszínt. A jobb oldali lap **közben frissül**; az ár betűvel is megjelenik.
4. A sárga **[hiányzó adat]** jelölések azt mutatják, mi nincs még kitöltve (a bal oldalon összesítve is). A cégadatokat (székhely, adószám) a *Beállítások* képernyőn adhatod meg.
5. A **lakcímnél, az okmányszámnál és az aláírásnál pontozott vonal** marad, azokat kézzel kell kitölteni: személyes okmányadatot a szerződés magától nem tölt ki.
6. A *Nyomtatás / PDF* gomb A4-es lapot ad; a böngésző nyomtatási ablakában „Mentés PDF-ként” is választható.

7. **Mentés:** a *Mentés piszkozatként* gomb a rendszerbe menti; a *Mentett* fülön látod az összes szerződést (állapot szerint: *Piszkozat*, *Végleges*, *Aláírva*, *Érvénytelen*), és innen nyithatod meg. A piszkozat szerkeszthető és törölhető.
8. **Véglegesítés:** csak jóváhagyott (nem minta) szövegből, hiánytalan adatokkal lehet. A véglegesített szerződés **nem szerkeszthető**: a mentett példányt látod, akkor is, ha később a szöveget lecserélik. Az *Aláírva* gombbal rögzíted az aláírást (ez után már semmi sem módosítható), tévedés esetén az *Érvénytelenítés* használható. A visszafordíthatatlan lépéseknél a gomb másodszor is megerősítést kér („Biztosan?”).

A mentés és minden állapotváltás bekerül a projekt naplójába.

### 4.9 Beállítások (csak adminisztrátor)
Az oldalsáv alján, a fogaskerék ikonnal. A beállítások **harmonikákban** (lenyíló szakaszokban) vannak: egy szakaszra kattintva nyílik, újra kattintva záródik; a fejlécben látszik egy rövid összefoglaló (pl. *4 felhasználó*). A nyitva hagyott szakaszok megmaradnak. Szakaszok: Felhasználók és szerepkörök, Cégadatok, Listák, Szerződéssablonok, Hirdetésleírás, hasznaltauto.hu bővítmény, Megjelenés, Funkciókapcsolók.
- **Felhasználók és szerepkörök:** a felhasználók listája e-mail-címmel, szerepkörrel és állapottal (*Aktív*, *Meghívva*, *Letiltva*).
  - **Új felhasználó:** az *Új felhasználó* gombbal add meg a nevét, az e-mail-címét és a szerepkörét (felmérő, értékesítő vagy adminisztrátor; a szerepkör mellett látod, mit lát majd). Az új felhasználó **e-mailben kap egy linket**, amelyen maga állítja be a jelszavát (legalább 12 karakter, kis- és nagybetű, szám és speciális karakter), és azonnal be is lép. A link **egyszer használható és rövid ideig érvényes**.
  - **Ha a link lejárt vagy nem érkezett meg:** a *Meghívva* állapotú sorban az *Újraküldés* új levelet küld; a *Link másolása* egy egyszer használható linket másol a vágólapra, amelyet más csatornán (pl. üzenetben) is továbbíthatsz.
  - **Szerepkör módosítása:** a legördülő listából, bármikor. **A saját szerepkörödet nem módosíthatod**, és saját magadat nem tilthatod le (hogy ne zárd ki magad).
  - **Letiltás:** a *Letiltás* gomb megakadályozza a belépést (az adatok megmaradnak); az *Engedélyezés* visszaadja.
- **Cégadatok:** cégnév, adószám, székhely, telefon, e-mail. A szerződések és számlák fejlécéhez használjuk majd.
- **Listák:** a *Felkészítés* költségtípusai és az *Érdeklődők* állapotai külön oszlopban, soronként szerkeszthetők. Új tételt az *Új tétel* gombbal vagy **Enterrel** adsz hozzá (a kitöltött sor alá új sor nyílik; üres sorban az Enter nem csinál újat, a *Backspace* törli), a **↑** gomb feljebb viszi, a **×** törli. Az üres sorok mentéskor eltűnnek. A már rögzített tételek a lista módosítása után is megmaradnak. A költségtípusok végén az *Egyéb* mindig ott marad.
- **Szerződéssablonok:** itt viszed be az Auto26 jóváhagyott szerződés-szövegét típusonként (bizományi, adásvételi, elszámolás). Az *Új verzió* / *Létrehozás* gomb megnyitja a szerkesztőt: balra a szöveg, jobbra az élő előnézet. A szövegben a *Mező beszúrása* listából választhatsz kitöltendő adatot (pl. az eladó neve, az ár), az üres sor új bekezdést kezd, a `# ` címsort, a `- ` felsorolást, a `---aláírás: Bal | Jobb` aláírássort jelent. Ismeretlen mezővel nem lehet menteni. **Minden mentés új verzió**; a korábbi megmarad a *verzió* listában, és onnan újra megnyitható. A már mentett szerződések nem változnak. A *Jóváhagyott szöveg* pipát csak akkor jelöld be, ha az Auto26 elfogadta a szöveget: ebből lehet majd véglegesíteni; pipa nélkül a szöveg MINTA marad.
- **Funkciókapcsolók:** a felhős okmány-OCR állapotát mutatja (**ki van kapcsolva**). Bekapcsolni adatvédelmi okból csak a jogi egyeztetés után, a fejlesztőkkel lehet.

## 5. Adatvédelem: amit érdemes tudni

- **Az adatok az Európai Unióban tárolódnak** (Frankfurt).
- **Személyes adat külső szolgáltatóhoz nem kerül.** A forgalmi és az okmányok kiolvasása a **saját gépeden** történik. A felszereltségi szint javaslatához csak járműadat megy ki (nem a rendszám, az alvázszám, a név vagy a fotó).
- **Okmánykép nem marad meg:** csak a kiolvasott adat. A képet a rendszer a kiolvasás és az ellenőrzés után eldobja.
- **Az okmányadat megnyitása naplózódik** (ki, mikor).
- **Automatikus törlés:** az ügyfél okmányadatát a rendszer **90 nappal azután törli**, hogy az ügyfél minden projektje le lett zárva. Ezért fontos, hogy a lezárt autókat tényleg *Lezárás* szakaszba tedd. Az ügyfél neve és elérhetősége, a szerződés PDF-je megmarad.
- **Jogosultság:** mindenki csak azt látja, ami a munkájához kell (lásd az 1. fejezet táblázatát). A jelszót ne oszd meg; kilépéskor a monogram menü *Kilépés* pontját használd.

## 6. Gyakori kérdések és hibaelhárítás

**Nem látom a felmérést a másik készüléken.** Nyisd meg a listát internetkapcsolattal, és koppints a fejléc szinkron-jelzőjére. A ⏳ jelű felmérés még nem töltődött fel.

**„⏳” sokáig látszik.** Nincs internet, vagy nagy a fotók mérete. Maradj a hálózaton; a feltöltés magától újraindul. Ne töröld az alkalmazást a készülékről, amíg van feltöltetlen felmérés.

**A forgalmi kiolvasása nem talál semmit / rossz adatot ad.** Fotózd egyenesen, jó fényben, vakú nélkül, a teljes oldalt (az eredeti, színes forgalmiról a legjobb). Mindig vesd össze a forgalmival; a bizonytalan mezőket kézzel javítsd. A műszaki érvényességet kézzel kell beírni.

**Az alvázszám „hibás formátumú”.** 17 karakter kell, I, O, Q nélkül. A forgalmiban lévő *0* (nulla) és *1* gyakran összetéveszthető az *O*-val és *I*-vel; a rendszer ezeket automatikusan javítja.

**Egy projekt nem hozható létre: „már van aktív projekt”.** Ez az alvázszám már szerepel egy aktív projektben. Keresd meg a Projektek között (a kereső alvázszámra is keres).

**A Kanbanon nem tudok kártyát áthúzni.** Szakaszt csak értékesítő és adminisztrátor válthat. A részletpanel *Szakasz* listájából is választhatsz.

**Nem látom a költségeket a Felkészítésnél.** A költségeket csak az adminisztrátor látja.

**A „Nincs jogosultság” üzenet jelenik meg.** A fiókod szerepköre nem fér hozzá ehhez a képernyőhöz; kérd az adminisztrátort, ha szükséges.

**A képernyő szokatlanul néz ki / nem frissül.** Töltsd újra az oldalt (a telepített alkalmazásban zárd be és nyisd meg újra). Ha így sem jó, írd le, mit csináltál, és küldd el a fejlesztőknek.

## 7. Mi jön még

- **Szerződések:** a jóváhagyott szövegek beillesztése (addig a minta szövegekből nem lehet véglegesíteni) és a Drive-ba másolás.
- **Telepíthető iOS-alkalmazás** (TestFlight), irányított fotózással; a fotók a fotózás közben feltöltődnek, így az irodában már látszanak. A fotószerkesztő (4.7) ehhez fog csatlakozni.
- **Integrációk:** számlázás (Billingo), Naptár és Gmail, VIN alapú gyári felszereltség, a Használtautó.hu kitöltése.
- **Riportok:** árrés és jutalék, ha az ehhez szükséges adatot (eladási ár, jutalék) is rögzítjük.

## 8. Fogalmak

| Fogalom | Jelentés |
|---|---|
| **Bizomány** | az autót a tulajdonos nálunk hagyja, és mi értékesítjük; a határidő 30–60 nap |
| **Szakértői ár** | az ár, amelyet az Auto26 ajánl; ebből vonódik le a jutalék |
| **Projekt** | egy autó útja a bevételtől a lezárásig |
| **Szakasz** | a projekt egy lépése (Lead … Lezárás) |
| **Készlet** | a Felkészítés és az Üzletkötés között lévő aktív autók |
| **VIN** | alvázszám, 17 karakter |
| **OCR** | a képről szöveget kiolvasó program; itt a saját gépeden fut |
| **Rétegvastagság** | a fényezés mért vastagsága µm-ben; a nagy eltérés javított felületet jelez |

## hasznaltauto.hu kitöltő (Chrome-bővítmény)
A bővítmény a felmérés adataiból kitölti a hasznaltauto.hu hirdetésfeladó űrlapját, így nem kell újra begépelni az autó adatait és a felszereltséget.

**Fontos:** a bővítmény **csak kitölt és bepipál**, a hirdetést **nem küldi be**: azt te ellenőrzöd és te küldöd el. A telefonszámot, a hitelt és az akciós árat nem módosítja.

1. A bővítmény telepítése után kattints az ikonjára, és lépj be ugyanazzal a fiókkal, amellyel a VehicleBuddy-t használod (a böngésző bezárásakor újra be kell lépni).
2. Nyisd meg a hasznaltauto.hu adminban a **Személyautó felvétele** oldalt.
3. A bővítményben keresd meg az autót (rendszám, márka, modell), jelöld ki, és kattints a **Kitöltés** gombra.
4. A kitöltés után a bővítmény felsorolja, mit töltött ki, mit kell **kézzel ellenőrizned** (pl. típus, ha nem egyértelmű; szín „Egyéb”; gumi), és mely felszereltségek **nincsenek a hasznaltauto.hu listáján**.
5. Nézd át az egész oldalt, majd te küldd be a hirdetést.

Amit kitölt: gyártási év, gyártmány, modell, típus (a felszereltségi szint alapján), kivitel, üzemanyag, váltó, szín, km, teljesítmény, hengerűrtartalom, alvázszám, műszaki érvényesség, gumiméret, **vételár** (a projekt listaára), a **felszereltség** és a **hirdetésleírás** (csak üres mezőbe). Opcionálisan (jelölőnégyzet): állapot és okmányok jellege/érvényessége a felmérésből származtatva. A telephelyet (vármegye, település, megtekintési cím) a bővítményben egyszer megadhatod.

### Ár, időtartam és visszaadás (Projektek)
- A projekt részletpaneljén megadható az **induló hirdetési ár** és a **jelenlegi ár**; ha a jelenlegi alacsonyabb, a Kanban-kártyán és a listában **↓ N%** jelzi az árcsökkentést, és az árváltoztatás a naplóba kerül.
- A **vállalt időtartam** 30, 60 vagy 90 nap: kiválasztásakor a lejárat a bizomány kezdetéből kiszámolódik. A határidő jelzése a bizomány előrehaladtával egyre pirosabb (fele, háromnegyede, kilenctizede, lejárt), a kártyán vékony haladássáv is mutatja.
- **Visszaadás az eladónak:** a *Visszaadás az eladónak…* gombbal rögzíthető, ha az autó nem kelt el: ki döntött (az eladó vagy az iroda), miért (lista a *Beállítások → Listák* alatt), és megjegyzés. A projekt lezárul (*Visszaadva*), a *Projektek* szűrőjében a *Visszaadott* chipre kattintva gyűjtve látható; az *Újranyitás* gomb visszaviszi az Értékesítésbe. A Riportok külön diagramokat ad róla.
