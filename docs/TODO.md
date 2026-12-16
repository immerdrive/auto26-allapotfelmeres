# Teendők (biztonság és élesítés)

Nyitott tételek; amit elvégeztünk, törölni kell innen. A „nyitott döntések” az `ARCHITEKTURA.md` 7. pontjában vannak.

## Élesítés (a felhasználók meghívásához; mind külön jóváhagyás)
- [ ] `felhasznalok` Edge Function telepítése: `supabase functions deploy felhasznalok --no-verify-jwt --use-api`. **Ellenőrizve 2026-12-16: az éles projektben csak a `felszereltseg` fut, a `felhasznalok` 404-et ad; ezért a Beállítások felhasználólistája nem tölt be** (a felület most érthető üzenetet és „Újra” gombot ad).
- [ ] **Resend SMTP** bekötése (Auth → SMTP). Kell hozzá az Auto26 küldő domainje, SPF/DKIM/DMARC DNS-bejegyzésekkel; a beépített levélküldő csak a csapattagoknak küld.
- [ ] `config.toml` auth-részének élesítése `config push`-sal: sablonok, `additional_redirect_urls`, jelszószabály (`minimum_password_length = 12`, `lower_upper_letters_digits_symbols`). **Előtte vesd össze az élő beállításokkal** (a `config push` az „n” válasz ellenére is élesít).
- [ ] `otp_expiry = 3600` (1 óra, döntés: 2026-12-16) élesítése ugyanitt.
- [ ] A `link` (recovery) művelet kipróbálása valódi Auth-szerveren; meghívó és „Elfelejtettem a jelszavam” végigpróbálása valódi levéllel.

## Biztonsági javaslatok
- [ ] **MFA (TOTP)** legalább az admin szerepkörnek (Supabase Auth MFA, authenticator-app); a Beállításokban kényszeríthető, hogy az admin csak MFA-val léphessen be (`aal2` ellenőrzés a kliensben és az RLS-ben / függvényekben a személyes okmányadatnál).
- [ ] **Belépési korlátozás:** az Auth rate limit-jeinek (bejelentkezés, e-mail küldés, OTP) ellenőrzése és szigorítása; sikertelen belépések naplózása.
- [ ] **Szivárgott jelszavak elleni védelem (HIBP)**: Supabase Pro csomagban érhető el; a csomagváltáskor bekapcsolni.
- [ ] **Letiltott felhasználó** munkamenetének azonnali megszüntetése (a `ban_duration` a meglévő tokent a lejáratáig nem érvényteleníti): `signOut` a függvényben a letiltáskor, vagy rövid JWT-lejárat. Megjegyzés (2026-12-16): a letiltott felhasználó frissítő tokenje nem újítható (a `ban_duration` ezt megakadályozza), a már kiadott hozzáférési token a lejáratáig (jelenleg 1 óra) érvényes; ennek rövidítése `config push`-t igényel (külön jóváhagyás).
- [ ] **Naplózás:** a felhasználó-kezelő műveletek (meghívás, szerepkörváltás, letiltás) bekerüljenek egy auditnaplóba (ki, mikor, kit); az `access_log` rendszeres átnézése.
- [ ] **Tartalombiztonsági fejléc (CSP)** és a külső szkriptek (supabase-js, Tesseract) integritás-ellenőrzése (SRI) – Cloudflare Pages-re költözéskor egyszerű.
- [ ] **Titkok:** a service role kulcs és az `ANTHROPIC_API_KEY` forgatása (rotálása) rendszeresen, és ha valaki kilép a csapatból; a kulcsok sehol ne kerüljenek logba.
- [ ] **Mentések:** Supabase adatbázis-mentés és visszaállítási próba (a Free csomagban nincs automatikus; Pro-ban van, PITR külön).
- [ ] **Repó:** privátra állítás és Cloudflare Pages költözés (halasztva); addig nincs titok a történetben ellenőrzése (`git log -p` titokkeresés).
- [ ] **Jelszó-visszaállítás:** a „Elfelejtettem” válasza ne áruljon el semmit arról, hogy létezik-e a fiók (jelenleg nem árul el; megtartandó).
