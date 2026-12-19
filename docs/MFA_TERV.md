# MFA terv (kétlépcsős belépés, TOTP) – jóváhagyásra

Állapot: **terv, nincs benne kód, nincs éles változtatás.** A `docs/TODO.md` 1. szakaszának P0 tétele („MFA legalább az admin szerepkörnek; `aal2` ellenőrzés a kliensben **és** az RLS-ben / függvényekben”). A bevezetés lépésekre bontott, és minden éles lépés külön jóváhagyást kér.

## 1. Cél és hatókör

Ha egy jelszó kiszivárog vagy kitalálják, a támadó **ne** jusson hozzá a személyes okmányadathoz, a költségekhez és a felhasználókezeléshez. A védelem a **szerveren** érvényesül (RLS és függvények), nem csak a felületen: egy MFA nélküli munkamenet (aal1) a védett adatot nem kapja meg akkor sem, ha a kliens kódját kikerüli.

**Kinek kötelező:** `admin` és `sales` (ők nyitnak okmányt, látnak ügyféladatot, szerződést). A felmérő (`inspector`) nem kapja meg a védett adatokat, ezért **nem kötelező**, de beállíthatja.

**Mi marad aal1-en** (hogy a pilot app, a Chrome-bővítmény és a Kivetítő ne törjön el): `inspections`, `projects`, `vehicles`, `calendar_events`, `project_events`, fotók, `listings`. Ezeken nincs okmányadat; a kivetítő és a bővítmény az aal1 munkamenetet használja, ahogy ma.

**Védett (aal2 kell az admin / sales szerepkörnek):**

| Objektum | Miért |
|---|---|
| `open_contact_documents`, `save_contact_documents` (függvények) | személyi / lakcímkártya adat |
| `contacts`, `project_contacts`, `contact_events` | név, telefon, e-mail |
| `contracts` | a szerződés kitöltött példánya személyes adatot tartalmaz |
| `costs`, `invoices` | pénzügyi adat (admin) |
| `access_log` olvasás | ki mit nyitott meg |
| `settings`, `templates` írás; `profiles` módosítás | szerepkör-kiosztás, cégadat, szerződéssablon |
| `felhasznalok` Edge Function (admin) | meghívás, tiltás, linkek |

## 2. Hogyan működik (Supabase Auth MFA)

- A belépés után a munkamenet **aal1**; a TOTP-kód (hitelesítő alkalmazás: Microsoft / Google Authenticator, 1Password, Aegis…) beírása után **aal2**. A szint a JWT `aal` mezőjében van, és a token frissítésekor megmarad (a munkamenet egész idejére, a kilépésig).
- A kliens: `mfa.enroll({factorType:'totp'})` (QR-kód + titok), `mfa.challengeAndVerify` (6 jegyű kód), `mfa.getAuthenticatorAssuranceLevel()` (`currentLevel` / `nextLevel`: ebből tudjuk, kell-e kód).
- **SMS / telefon MFA nincs:** gyengébb (SIM-csere), fizetős, és telefonszámot kérne. WebAuthn/passkey később (P2).
- A TOTP bekapcsolva van a `config.toml`-ban (`[auth.mfa.totp]`); a hosztolt projekten valószínűleg alapból él és díjmentes, **de ezt a bevezetés előtt az élő beállításból ellenőrizni kell** (Management API). Ha már be van kapcsolva, **nem kell `config push`** (ami a csapdánk). Ha mégis kell, a szokásos összevetés és külön jóváhagyás előzi meg.

## 3. Szerveroldali kényszer (RLS és függvények)

**Egy központi függvény** dönti el, hogy a kényszer él-e, így az átállás és a visszaállás egy helyen van:

```sql
-- kapcsoló: csak migrációval / SQL-lel állítható, kliensből nem (a settings tábla nem jó erre:
-- egy admin kikapcsolhatná)
create table public.security_flags (key text primary key, on_ boolean not null);
-- mfa_enforce alapból false (puha szakasz), a kemény átálláskor true

create function public.mfa_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    not (select on_ from public.security_flags where key = 'mfa_enforce')   -- kényszer kikapcsolva
    or coalesce(public.auth_role(), '') not in ('admin', 'sales')           -- a felmérőnek nem kell
    or coalesce(auth.jwt() ->> 'aal', '') = 'aal2', false)
$$;
revoke all on function public.mfa_ok() from public, anon;
grant execute on function public.mfa_ok() to authenticated;
```

- A védett táblák szabályai **kiegészülnek** `and public.mfa_ok()`-val (a meglévő szerepkör-feltétel mellé), a védett függvények elejére `if not public.mfa_ok() then raise exception 'Kétlépcsős azonosítás szükséges' using errcode = '42501'`.
- A `security_flags` táblán a kliensnek nincs joga (se `anon`, se `authenticated`); a kapcsolót a migráció / jóváhagyott SQL állítja.
- A hiányzó vagy érvénytelen `aal` claim = nincs aal2 (`coalesce`), a névtelen (`anon`) eleve nem fér a táblákhoz (az `anon` jogot elvettük).
- **Az `felhasznalok` Edge Function:** a JWT-t az Auth szerver ellenőrzi (`/auth/v1/user`), ezután a már hitelesített token `aal` mezőjét olvassa (a payload dekódolása biztonságos, mert az aláírást az Auth szerver már elfogadta); admin műveletekhez aal2 kell, ha a kapcsoló él. Ugyanezt a logikát a `logic.ts` függőségmentesen teszteli.
- **Jelszócsere / helyreállítás:** a meghívó és a helyreállító link aal1 munkamenetet ad. Ellenőrizni kell, hogy a jelszó módosításához az Auth aal2-t kér-e a TOTP-s felhasználónál (ha igen, jó: a levél önmagában nem elég; a felületen a kódbeírás után kell folytatni).

## 4. Felület (`web/web.js`)

1. **Belépés után** (`renderLogin` → siker): `getAuthenticatorAssuranceLevel()`:
   - `nextLevel = aal2`, `currentLevel = aal1` → **kód bekérése** (egy mező, 6 jegy, automatikus beküldés, „Mégse” = kilépés), a hiba „Hibás kód, próbáld újra”; túl sok próbálkozásnál a szerver korlátoz (a visszajelzés ezt is mondja);
   - nincs faktor, de a szerepkör (admin / sales) megköveteli → **kötelező beállítás** (a felület többi része nem nyílik meg).
2. **Beállítás képernyő:** magyarázat (miért), QR-kód (az Auth SVG-t ad `data:` URL-ben; a CSP `img-src data:` engedi) + a titok szövegesen (ha nem tud szkennelni), kód a megerősítéshez. **Ugyanitt a második eszköz / tartalék hitelesítő hozzáadása** javasolt (a `max_enrolled_factors` megengedi).
3. **Profil és súgó ablak:** „Kétlépcsős belépés”: állapot, eszközök listája (név, mikor adtad hozzá), új hozzáadása, törlés (csak aal2-ből, és az utolsó faktort a kötelező szerepkörnél nem engedjük törölni).
4. **Beállítások → Felhasználók (admin):** minden sorban az MFA állapota (be van állítva / nincs), és „MFA alaphelyzetbe” (lásd 5. pont).
5. **Kivetítő:** az aal2 munkamenet a tokenfrissítéssel megmarad, az inaktivitási kilépés nála ma is szünetel; **a kijelzőhöz külön, nem kötelező szerepkör kell** (TODO „kijelző-szerepkör”), hogy ne egy valódi admin / sales fiók lógjon egész nap a falon.
6. **30 perces inaktivitási kilépés után az újabb belépés mindig kódot kér.** Ez szándékos; az „eszköz megjegyzése” funkciót nem építjük (az Auth nem kínálja, és gyengítené a védelmet).

A pilot app (felmérő) és a Chrome-bővítmény belépése **nem változik**: aal1-et kapnak, és csak aal1-es adathoz nyúlnak. (Ha a bővítmény később védett adatot kérne, a TOTP-kihívást a REST végponton kell megvalósítani; most nem kell.)

## 5. Elveszett telefon, helyreállítás

Az Auth nem ad tartalék kódokat, ezért a **kizáródás ellen** kell védekezni:

- **Legalább két admin** legyen, mindkettő beállított MFA-val. Az egyik a másiknak alaphelyzetbe állíthatja (törli a faktorát): új `felhasznalok` művelet, `mfa_reset` (csak admin, csak aal2-ből, **magadat nem**, naplózva: ki, kinek, mikor). Az érintett a következő belépésnél újra beállítja.
- Mindenki **két eszközt** állít be (telefon + egy másik / jelszókezelő), ez a felület is javasolja.
- **Vészút, ha minden admin kizárta magát:** a Supabase Dashboardon / `service_role`-lal, a fejlesztő (Boti) törli a faktort (`auth.admin.mfa.deleteFactor`), vagy átmenetileg `mfa_enforce = false`-ra állítja a kapcsolót (SQL, naplózva). Ezt a `docs/FEJLESZTOI.md`-ben lépésenként leírjuk, és a bevezetés előtt **kipróbáljuk** teszt-felhasználóval.
- **Új felhasználó** (meghívó): jelszó beállítása → belépés → kötelező MFA-beállítás, mielőtt bármit lát.
- **Letiltás / szerepkör-csökkentés:** a letiltott felhasználó faktora marad, de nem tud belépni; a szerepkörváltás (pl. sales → inspector) után a kényszer nem vonatkozik rá.

## 6. Tesztek (a jogosultsági csomag bővítése, kötelező)

A `supabase/tests/100_matrix.sql` a JWT-claimeket szerepkörönként állítja (`set_config('request.jwt.claims', …)`), ezért az `aal` claimmel bővíthető:

- minden védett objektumon: **admin / sales × aal1 / aal2 × kapcsoló ki / be** (tehát aal1 + kapcsoló be = tiltva, minden más a mai szabály szerint);
- a **felmérő** aal1-gyel mindent úgy kap, ahogy ma (nem romlik);
- az aal1-es objektumok (projects, inspections…) aal1-gyel továbbra is működnek admin / sales számára;
- a `mfa_ok()` és a `security_flags` nem hívható / nem olvasható `anon`-ként; a `security_flags` kliensből nem írható;
- a `000_audit.sql` új ellenőrzése: a védett táblák szabályai tartalmazzák az `mfa_ok()` hívást (hogy egy későbbi migráció ne felejtse el);
- Edge Function logika (`logic.ts`): aal1 + admin → 403 kényszernél; aal2 → engedi;
- böngészős próba (headless Chrome, `__VB_FAKE`): belépési kihívás, kötelező beállítás, hibás kód, kilépés a „Mégse”-re. **Valódi TOTP-t csak a staging / teszt-felhasználós próba ad**; a kamu kliens a kihívás UI-ját teszteli.
- Élesítés előtt és után a két csomag futtatása (mint mindig).

## 7. Bevezetés lépésekben

| Lépés | Mi | Éles hatás | Jóváhagyás |
|---|---|---|---|
| 1 | Élő auth-beállítás ellenőrzése (TOTP be van-e, rate limitek), eredmény a TODO-ba | nincs (olvasás) | – |
| 2 | **Felület** (kihívás, beállítás, Profil, admin lista), `mfa_ok()`-t még nem használja | csak a GitHub Pages-re kerülő kód; **a kényszer még nem él** | merge |
| 3 | **Migráció:** `security_flags` (`mfa_enforce = false`), `mfa_ok()`, szabályok és függvények kiegészítése; mátrix + audit bővítés; élesítés után anon-ellenőrzés | séma, de a kapcsoló ki: **semmi nem változik a felhasználóknak** | migráció élesítése |
| 4 | `felhasznalok` Edge Function: `mfa_reset`, `list` MFA-állapottal, aal ellenőrzés; deploy | függvény | deploy |
| 5 | **Mindenki beállítja** (admin és sales; kb. 1–2 hét türelmi idő, a felület nyomon követi, kinek hiányzik). Közben kipróbáljuk a helyreállítást teszt-felhasználóval | – | – |
| 6 | **Kapcsoló be** (`mfa_enforce = true`, SQL) – csak ha mindenkinek van faktora, és a vészút ki van próbálva; azonnal mátrix + audit futtatás | **a kényszer él** | külön jóváhagyás |
| 7 | Dokumentáció (FEJLESZTOI, FELHASZNALOI_KEZIKONYV: telefon beállítása, mit tegyek, ha elvesztettem), TODO frissítése | – | – |

A 2–4. lépés a puha szakaszban kockázatmentes, mert a kapcsoló ki van. A visszaállás mindig egy SQL-sor (`mfa_enforce = false`).

## 8. Kockázatok

| Kockázat | Kezelés |
|---|---|
| Kizáródás (elveszett telefon, egyetlen admin) | két admin, két eszköz, `mfa_reset`, kipróbált vészút, kapcsoló csak mindenki beállítása után |
| A felület kódja kihagyható | a kényszer az RLS-ben van, nem a kliensben |
| Új migráció elfelejti az `mfa_ok()`-t | az audit ellenőrzi a védett táblák szabályait |
| TOTP kód találgatása | az Auth korlátozza a próbálkozást; a rate limitek ellenőrzése a 1. lépésben |
| Fáradtság a gyakori kódbeírástól | a 30 perces kilépés szándékos; a kivetítő külön, nem kötelező fiókot kap |
| iPad PWA: a kódmező / QR megjelenítése | iPaden kell kipróbálni (a headless Chrome ezt nem mutatja hitelesen) |
| A jelszó-helyreállítás megkerüli az MFA-t | a jelszócsere után a munkamenet csak aal1, a védett adat így is zárt; az Auth aal2-követelménye a 3. pontban ellenőrzendő |

## 9. Amit a felhasználónak el kell döntenie

1. **Kinek kötelező:** admin + sales (javaslat), vagy csak az admin? (A sales nyit okmányt, ezért javaslom.)
2. **Hány admin lesz** a bevezetéskor, és ki a második? (Legalább kettő kell.)
3. **Türelmi idő** az 5. lépésben (javaslat: 1–2 hét), és ki szólítja meg a kollégákat?
4. A felmérőknek **ajánlott, de nem kötelező** legyen-e az MFA? (Javaslat: igen.)
5. **Mikor kapcsoljuk be a kényszert** (6. lépés): a belépési korlát, a `jwt_expiry` és a szerveroldali jelszószabály (`config push`) ugyanazt a beállítási csomagot érinti, érdemes együtt, egy összevetéssel intézni.
