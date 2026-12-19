# Helyi LLM terv (jóváhagyásra)

Állapot: **terv, nincs benne kód.** A cél, hogy az MI-funkciók (szöveg, okmány) **személyes adat kiküldése nélkül** fussanak: egy irodai gépen, a saját hálózaton. Az `ARCHITEKTURA.md` 7. pontjának nyitott döntéseire (főleg q27, adatkezelő/adatfeldolgozó) nem építünk; ez a terv azokat nem dönti el, de a helyi futtatás miatt új adatfeldolgozó nem keletkezik.

**A számok becslések.** A sebességet memóriasávszélességből számoltam (lásd 3. pont), a modellnevek és árak a terv írásakor ismert állapotot tükrözik. A pilot (6. pont) első feladata ezeket mérésre cserélni; addig ne rendeljünk hardvert a táblázat alapján megrendelés nélkül.

## 1. Mit akarunk

| Azonosító | Használati eset | Személyes adat? | Mi kell hozzá |
|---|---|---|---|
| L1 | Hirdetésleírás csiszolása a szabályalapú szövegből (`Leiras.build` után), hasznaltauto.hu-tiltott kifejezések nélkül | nincs | 7–14B szövegmodell |
| L2 | Érdeklődő-levél / válasz piszkozat, megtekintés-visszaigazolás | név, e-mail (a piszkozatban) | 14B+ szövegmodell |
| L3 | Felmérés összefoglaló az eladónak (sérülések, hiányok, magyarul, érthetően) | nincs (rendszám nélkül) | 14B+ |
| L4 | Szerződés-ellenőrzés: hiányzó mező, ellentmondás (ár betűvel ≠ számmal, dátumok) | igen (ügyfél adata) | 14–32B |
| L5 | **Személyi / lakcímkártya mezőkinyerés** képből (ma nincs; Tesseract valódi minta nélkül nem hangolható) | **igen, kiemelt** | látó modell (VLM) 7–32B, vagy OCR + szövegmodell |
| L6 | Szabad szöveges megjegyzések, naplók besorolása / összegzése (kivetítő, riport) | előfordulhat | 7–14B |
| L7 | Felszereltségi szint javaslat (ma Claude + webes keresés) | nincs | **nem váltható ki**: a webes keresés kell hozzá; marad a mostani, csak járműadattal |

Nem cél: az LLM bármit **magától mentsen vagy küldjön**. Minden kimenet javaslat, az ember hagyja jóvá (a felszereltségi szintnél már így van: „MI” jelölés).

## 2. Hardver: Mac mini

Az Apple-chipen a memória közös (unified), így a modell a „videómemóriában” fut; a gyorsaság a **memóriasávszélességen** múlik (szöveggenerálás), a feldolgozás a bemenet hosszán (képnél, hosszú szerződésnél).

| Konfiguráció | Sávszélesség | Mire jó |
|---|---|---|
| M4, 24 GB | 120 GB/s | belépő: L1, L3, L6 egy 7–14B modellel; okmányra gyenge |
| **M4 Pro, 48 GB** | 273 GB/s | **ajánlott**: 27–32B modell + egy kis látó modell egyszerre; L1–L6 |
| M4 Pro, 64 GB | 273 GB/s | + tartalék; 70B modell belefér, de lassú (4 token/s), csak kötegelt munkára |

Ár: a konfigurációtól függően nagyjából 0,8–1,3 M Ft + ÁFA (**becslés, árajánlat kell**). Egyszeri költség, nincs havidíj és nincs tokenköltség. Az irodában 24/7 fut, kis fogyasztással (terhelés alatt nagyjából 40–60 W, üresen néhány W).

## 3. Kalkuláció: sebesség és memória

Szöveggenerálás: `token/s ≈ hatékonyság × sávszélesség / (aktív paraméter × bájt/paraméter)`. 4 bites (Q4_K_M) kvantálásnál ~0,6 bájt/paraméter, hatékonyság ~65% (llama.cpp / MLX tapasztalatok szerint 55–75%).

| Modellosztály | Méret (Q4) | M4 120 GB/s | M4 Pro 273 GB/s |
|---|---|---|---|
| 7–8B sűrű | ~5 GB | ~16 tok/s | ~37 tok/s |
| 12–14B sűrű | ~8–9 GB | ~9 tok/s | ~21 tok/s |
| 24B sűrű | ~14 GB | ~5 tok/s | ~12 tok/s |
| 27–32B sűrű | ~19 GB | ~4 tok/s | ~9 tok/s |
| 30B MoE (3B aktív) | ~18 GB | ~39 tok/s | ~90 tok/s |
| 70B sűrű | ~42 GB | ~2 tok/s | ~4 tok/s |

Olvasás: egy ~150 szavas (~250 tokenes magyar) hirdetésleírás 14B modellel M4 Pro-n ~12 s, 32B-vel ~28 s, a MoE modellel ~3 s. Magyar szövegnél a tokenszám magasabb (kb. 1,5–2 token / szó), ezt a számolás tartalmazza. A **MoE** (kevés aktív paraméter, nagy tudás) a legjobb ár/érték a szöveges feladatokra, és több felhasználónál is gyorsan válaszol.

**Feldolgozási idő (prefill)** a bemenetre: a képnél a fő költség. Egy okmányfotó ~1000–1500 képtoken; becslés szerint 7–8B látó modellel M4 Pro-n néhány–10 s, 32B-vel 30–60 s. Ezért L5-nél egy iPaden várakozni kell, és a kinyerést **háttérben, a Mac mini sorából** érdemes futtatni (a felhasználó közben mást csinál, értesítést kap).

**Memória** (48 GB-os gép): macOS + átjáró ~6–8 GB, 32B modell ~19 GB + KV-cache (8k kontextus ~2–3 GB), mellé egy 7–8B látó modell ~5–6 GB: kb. 36 GB, marad ~12 GB tartalék. 24 GB-on egyszerre csak egy ~14B modell fér el kényelmesen.

**Egyidejűség:** a gép egyszerre egy hosszabb generálást végez jól; 3–5 irodai felhasználónál a rövid kérések sorban futnak (a sorbanállás az átjáró dolga, a felhasználó látja, hogy „sorban vagy”). A MoE modellnél ez alig érezhető.

## 4. Modellválasztás (a pilotban mérendő jelöltek)

A magyar nyelvi minőség a döntő. Ezeket mérjük egymás mellett (az aktuális kiadásokat a pilot idején ellenőrizni kell, a lista gyorsan avul):

- **Szöveg (L1–L4, L6):** egy ~30B MoE (Qwen3-30B-A3B osztály), egy ~27B sűrű (Gemma 3 27B), egy ~24B (Mistral Small osztály), egy ~14B (Qwen3-14B).
- **Látó (L5):** Qwen2.5-VL 7B / 32B osztály, Gemma 3 (képértő változat). Emellett az **OCR + szövegmodell** kombináció: a Tesseract (már megvan) olvassa a szöveget, az LLM csak a mezőkbe rendezi és javítja; kisebb a kockázat, de a kártya elrendezése (guilloche háttér) a Tesseract gyenge pontja.
- **Licenc:** Apache-2.0 / MIT modelleket (Qwen, Mistral Small főleg) előnyben, mert a kereskedelmi használat egyértelmű. A Gemma és a Llama saját feltételekkel jön: a választás előtt el kell olvasni (használati korlátok), és a kódátadásnál (q29) a modell verzióját és licencét dokumentálni.
- **Futtató:** Ollama vagy llama.cpp szerver (OpenAI-kompatibilis API); Apple-chipen az MLX is gyors. Egy futtató, rögzített verzió, a modellek ellenőrző összeggel (mint a `vendor/`).

## 5. Architektúra és adatvédelem

```
iPad / böngésző (irodai felület, felmérő app)
   │  HTTPS, Supabase JWT (Authorization)
   ▼
Átjáró (kicsi szolgáltatás a Mac minin, csak a belső hálózaton / Tailscale-en)
   │  • JWT ellenőrzés, szerepkör (admin/sales; felmérő csak L1/L3)
   │  • kérésenkénti és napi keret, sor, időkorlát
   │  • tartalom NEM naplózódik; metaadat igen (ki, mikor, melyik funkció, hány token)
   ▼
Ollama / llama.cpp (csak localhost:…)
```

- **Hálózat:** a hozzáférés **helyi hálózat vagy Tailscale** (WireGuard, a forgalom végpontig titkosított). **Cloudflare Tunnel-t személyes adatra NEM használunk**: a TLS-t a Cloudflare élén bontja, tehát a tartalom átmegy egy külső szolgáltatón, ami pont az, amit kerülünk. (Tartalom nélküli funkcióra, pl. L1, elfogadható lehet, de egy kapcsolattal két szabályt nem tartunk.)
- **HTTPS kell:** a böngésző `https` oldalról nem hív sima `http` címet. A Tailscale a gépnek érvényes tanúsítványt ad (`tailscale serve`); a `_headers` `connect-src` listájába az átjáró címe kerül, **konkrét hosztnév, nem helyettesítő karakter**.
- **Az átjáró a JWT-t a Supabase Auth szerverrel ellenőrzi** (csak a token megy ki, tartalom nem), a szerepkört a `profiles` mondja meg. Ugyanaz a minta, mint a `felhasznalok` Edge Function-nél. Új Edge Function-t **nem** kell írni; az átjáró helyi.
- **Napló:** az `access_log` mintájára csak metaadat (felhasználó, funkció, időpont, tokenszám, időtartam). **Prompt és válasz soha nem kerül naplóba**, az Ollama kérésnaplózását kikapcsoljuk, a futtató nem ír lemezre kérés-tartalmat.
- **Okmánykép (L5):** a kép a böngészőből közvetlenül az átjáróba megy, a memóriában él, a kinyerés után törlődik (ma is így van az OCR-nél); a Mac mini nem tárolja. A kinyert mezők a mostani `save_contact_documents`-en át mennek az adatbázisba, ugyanazzal a naplózással és 90 napos szabállyal.
- **A gép védelme:** FileVault, automatikus frissítés, külön felhasználó a szolgáltatásnak, a tűzfal csak az átjáró portját engedi, fizikailag zárt helyen. A modellfájlok és a szolgáltatás beállításai mentésben vannak, az adat nincs rajta, így a mentés sem tartalmaz személyes adatot.
- **Kimaradás:** ha a Mac mini nem érhető el, az MI-funkciók „most nem elérhető” üzenetet adnak, minden más működik; a szabályalapú leírás (`Leiras.build`) nem függ tőle. Offline a felmérő app így is megy.
- **Jog / GDPR:** helyi futtatásnál nincs új adatfeldolgozó, de az okmányadat feldolgozása új adatkezelési cél lehet: bekerül az adatkezelési tájékoztatóba és a tevékenységek nyilvántartásába, az L5-re a hatásvizsgálatba (`docs/TODO.md` 3. szakasz). Automatizált döntés nincs (javaslat, emberi jóváhagyás), ezt a tájékoztatóban kimondjuk.
- **Prompt-injekció:** a feldolgozott szöveg (levél, szerződés, okmányszöveg) **adat, nem utasítás**. Az LLM kimenete csak mezőértékként / szövegjavaslatként jelenik meg (nincs eszközhívás, nincs hálózati elérés, nincs írás az adatbázisba), és a mezők formai ellenőrzésen mennek át (VIN, rendszám, dátum: mint most az OCR-nél).

## 6. Pilot: próbapad kitalált adattal (először ez, hardver nélkül is indulhat)

A cél a modellek **mérése**, mielőtt hardvert vennénk. Éles adat nincs a próbapadban.

1. **Adatkészlet** (`tools/llm-proba/`, kitalált): 30 szintetikus okmány (személyi, lakcímkártya, forgalmi) PIL-lel renderelve valós elrendezésben, zajjal (fotó, szögből, árnyék); 20 hirdetés-bemenet; 10 szerződés hibákkal (ellentmondó ár, hiányzó dátum); 15 érdeklődő-levél.
2. **Mérések:** mezőpontosság (pontos egyezés, ékezettel; VIN, szám külön), magyar nyelvi minőség (vak értékelés 1–5, két ember), a `Leiras.lint` találata, **sebesség** (első token ideje, tok/s, teljes idő), memóriahasználat.
3. **Átmenési küszöb (javaslat):** L5-nél a személyes mezők ≥ 98% pontosak **és** a hibák kiszűrhetők a formai ellenőrzéssel / emberi jóváhagyással; L1–L3-nál az értékelés ≥ 4/5 és a lint-hiba 0. Ha egy modell nem éri el, az adott funkciót nem építjük be.
4. **Hol fut a próbapad:** a fejlesztői gépen (ha 32 GB+ memóriája van) vagy kölcsönkért / bérelt Mac mini M4 Pro-n; az eredmény a `docs/LLM_MERES.md`-be kerül (modell, kvantálás, idők, pontosság).

Sorrend, ha a mérés jó: **L1** (nincs személyes adat, a leggyorsabb haszon) → átjáró + napló + JWT → **L3, L6** → **L5** (valódi mintán, az A26 kitalált/saját engedélyezett mintáival) → **L2, L4**.

## 7. Amit előre el kell dönteni (a felhasználónak)

1. Hardver: M4 Pro 48 GB (ajánlott) vagy kisebb belépő? Az iroda kapja, vagy a fejlesztő gépe hosztol először?
2. Hozzáférés: csak irodai hálózat, vagy Tailscale (iPad a telephelyen is eléri)? A telepen és az irodában van-e stabil net / ki kezeli a Tailscale-t?
3. Az L5 (okmány) indulhat-e a próbapad sikere után **valódi** minta nélkül, kitalált okmányokkal? (Valódi mintát csak az A26 hozzájárulásával, törlési vállalással használunk.)
4. Az MI-funkciók feltűnő jelölése (a mostani „MI” címke mintájára): kell-e a felhasználónak megjelennie, hogy a szöveg a helyi modellből jön?

## 8. Kockázatok

| Kockázat | Kezelés |
|---|---|
| A magyar minőség gyenge a helyi modellnél | a próbapad dönt; ha kevés, a funkció marad szabályalapú (L1) vagy kézi |
| Okmányra a látó modell téveszt (összetévesztett karakter, rossz mező) | formai ellenőrzés + kötelező emberi jóváhagyás, bizonytalan mező alapból nincs bepipálva (mint az OCR-nél) |
| A Mac mini kiesik (áram, hálózat, frissítés) | az MI nem kritikus útvonal; üzemidő-figyelés; a frissítés szabályozott idősávban |
| Lassú válasz több felhasználónál | MoE modell, sor + visszajelzés, háttérfeldolgozás |
| Modell/licenc változik | rögzített verzió + ellenőrző összeg + licenc a dokumentációban (q29 kódátadás) |
| Személyes adat a naplóba / lemezre kerül | az átjáró nem naplóz tartalmat; a futtató beállítása és a mappák auditja a bevezetéskor; a `000_audit` mintájára ellenőrző szkript |
| A modell a bemenetben lévő utasítást követi | a kimenet csak adat, nincs eszköz / hálózat; a feldolgozott szöveg elkülönítve megy be |

## 9. Következő lépések

1. A terv jóváhagyása (a 7. pont válaszaival).
2. `tools/llm-proba/` kitalált adatkészlet-generátor + mérőszkript (`docs/LLM_MERES.md` az eredménnyel).
3. Döntés a hardverről a mérés alapján; árajánlat.
4. Átjáró (kis szolgáltatás), JWT-ellenőrzés, napló, keretek; biztonsági teszt (`curl` anon / más szerepkör / túl nagy kérés / tartalom nincs a naplóban).
5. L1 bekötése a Beállítások mellé kapcsolóval (alapból ki), a `docs/FEJLESZTOI.md` és a felhasználói kézikönyv frissítésével.
