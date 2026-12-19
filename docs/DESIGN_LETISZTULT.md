# Letisztultabb, keret nélküli irány – terv (jóváhagyásra)

Állapot: **1. lépés kész (2026-12-19): tokenek + alap komponensek az egész irodai felületen** (a döntések: egyben az egész irodai felületre; finom mezőháttér; a Kivetítő és a pilot app marad a mai stílusban, ha tetszik az új, utólag igazítjuk). A többi szakasz a 4. pont szerint. Kiindulás: az irodai felület minden szintje doboz és keret (`.card` 1 px vonallal, táblasorok vonalakkal, mezők kerettel, gombok kerettel, chipek kerettel, kártya a kártyában). Ettől unalmas és zsúfolt. Cél: kevesebb vonal és doboz, a rendet a **tónus, a térköz és a tipográfia** adja.

## 1. Alapelvek
1. **Tónus a keret helyett.** Három felületszint: `--bg` (oldal) → `--surface` (kártya, nincs vonala) → `--surface-2` (kitöltések: mező, tonális gomb, hover). Sötétben ugyanez, szénszürke lépcsővel.
2. **Egy doboz-szint.** Oldal → szakasz → tartalom. Szakaszon belül nincs újabb doboz: a tartalom lapos, a csoportokat térköz és kis címke választja el, nem keret.
3. **A vonal kivétel.** Marad: a táblafejléc alatti vékony vonal, az oldalsáv, a dialógus fejléce. Elmarad: sorok közti vonal, kártyakeret, szakaszkeret.
4. **Árnyék csak lebegő elemnek** (dialógus, legördülő, oldalpanel). A `--shadow-card` kártyáról kikerül.
5. **A hierarchiát a betű adja:** méret, vastagság, szín (`--ink` / `--ink-2`), nem a doboz. A számok (statisztika) nagyok és tömörek.
6. **Kevesebb gomb, kevesebb szín.** Egy kitöltött elsődleges (piros) gomb egy képernyőn; a többi tonális vagy szöveges. A piros csak a művelet és a probléma.

## 2. Komponensek (előtte → utána)
| Elem | Ma | Új |
|---|---|---|
| Kártya (`.card`) | fehér, 1 px vonal, árnyék | `--surface`, **nincs vonal és árnyék**, nagyobb belső tér (20–24 px) |
| Harmonika (`.acc`) | keretes doboz, vonal a fejléc alatt | keret nélküli sor; nyitva `--surface` panel, csukva csak szöveg + összefoglaló; a szakaszok közt 8 px tér |
| Tábla | vonal minden sor alatt | nincs sorvonal, 56 px sor, hover `--surface-2`; csak a fejléc alatt hajszálvonal, a fejléc kisbetűs szürke |
| Mező (input, select) | keretes | **kitöltött** `--surface-2`, keret nélkül, fókuszban gyűrű (`--tint-border`) |
| Gomb | másodlagos: keretes | elsődleges: piros kitöltött; másodlagos: **tonális** (`--surface-2`); harmadlagos: szöveg |
| Chip / szűrő | keretes | tonális kitöltés, kijelölve `--tint` |
| Állapotcímke (pill) | már tonális | marad |
| Ikongomb, listaszerkesztő sor | keretes mező | kitöltött mező, az ikonok csak hoverre kapnak hátteret |
| Oldalpanel / dialógus | keret + árnyék | árnyék marad (lebeg), keret megszűnik |

Új tokenek a `docs/design/tokens.css`-be (az egyetlen forrás): `--fill` (= `--surface-2`), `--fill-hover`, `--surface-3` (sötétben a hover-lépcső), `--hair` (a ritka hajszálvonal; a `--line` helyett, halványabb). A `--line` kivezetése fokozatos.

## 3. Hozzáférhetőség (nem engedünk belőle)
- A keret nélküli mezőnek is látszania kell: a WCAG 1.4.11 (nem szöveges kontraszt, 3:1) miatt a kitöltött mezőnél **erősebb tónuslépcső** kell, vagy alsó vonal. Világosban a `--surface-2` és a `--surface` közti különbség ehhez kevés: a mezők háttere sötétebb (kb. `#E7EAF3`), és **a mezőcímke mindig látszik** (nem csak placeholder). Ezt kontrasztméréssel ellenőrizzük, nem szemre.
- A fókusz-gyűrű marad, 2 px, mindig látható (billentyűzet és iPad külső billentyűzet).
- A „kijelölt” állapot nem csak színnel jelenik meg (`aria-pressed`, pipa, vastagabb betű).
- 44 px-es érintési zónák nem változnak.

## 4. Bevezetés (egy ág = egy szakasz, kis commitok)
1. **Tokenek + alap** (`web.css`: `.card`, mező, gomb, chip, tábla). Egy PR, a kinézet az egész irodai felületen egyszerre változik, de a szerkezet nem.
2. **Beállítások mint mintalap:** harmonikák, listaszerkesztő, felhasználói tábla. Itt döntjük el a végleges hangot, előtte/utána képernyőképpel.
3. **Projektek, Készlet, Érdeklődők** (táblák, szűrők, részletpanel).
4. **Áttekintés, Riportok** (statisztikakártyák, sávok: itt dől el, kell-e egyáltalán kártya, vagy elég a nagy szám és a térköz).
5. **Dialógusok, részletpanel, Okmányok, Szerződések** (az A4 előnézet és a nyomtatás **mindig világos és változatlan**, külön szkóp).
6. **Kivetítő:** külön döntés, ott a falon nagy távolságról olvasnak, a kártyák elválasztása hasznos.
7. **A pilot állapotfelmérő app (iPad) utoljára, külön jóváhagyással.** Terepen, napfényben használják, ott a kontraszt és a nagy, jól látható vezérlő fontosabb a minimalizmusnál; ezt nem bolygatjuk, amíg az irodai oldalon nem látjuk, mi válik be.

## 5. Ellenőrzés minden szakasznál
- Világos és sötét mód, 1366×900 és iPad (1180×820, 820×1180); képernyőkép előtte/utána.
- Túlcsordulás, levágott szöveg, 44 px alatti elem: a meglévő audit.
- Kontrasztmérés a mezőkre és a kijelölt állapotokra (szkript, nem szem).
- A doksik (`docs/DESIGN.md`, `FEJLESZTOI.md`, `CLAUDE.md`) frissítése.

## 6. Nyitott kérdések (a felhasználónak)
1. Az 1. lépés (tokenek + alap) egyben menjen az egész irodai felületre, vagy előbb csak a Beállítások (mintalap), és a döntés után terjesztjük?
2. Mekkora legyen a kitöltött mezők tónuslépcsője: finom (modern, de a kontraszt határán) vagy érezhetően sötétebb (biztosan látható)?
3. A Kivetítő és a pilot app maradjon-e a mai, kártyás stílusban?

## 7. Megvalósult (1. lépés) és mért értékek
- Új tokenek: `--fill`, `--fill-hover`, `--hair` (világos, sötét, automatikus sötét). A `--line` változatlan, mert a pilot app és a Kivetítő használja.
- `web/web.css`: kártya, harmonika, mező, gomb, chip, tábla, kanban-kártya, lista-sor, részletpanel keret nélkül; a Kivetítő (`.w*`) és a nyomtatás/A4 előnézet érintetlen.
- **Kontraszt (mért):** a kitöltött mező és a kártya közt világosban 1,17:1, sötétben 1,19:1; ez a WCAG 1.4.11 3:1-je alatt van, **ezt a döntés tudatosan vállalja** (finom opció). A mezők azonosítását a mindig látható címke, a kitöltött háttér és a 2 px-es fókuszgyűrű adja. Ha a használatban nem elég (iPad, napfény), a második opció jön: sötétebb mezőháttér (`--fill` ≈ `#DDE2EF` világosban), csak a tokent kell átírni.
