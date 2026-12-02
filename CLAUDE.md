# Auto26 – Gépjármű állapotfelmérő lap (digitális változat)

## Cél
Az Auto26 (auto26.hu, budapesti használtautó-kereskedő) papír alapú „Gépjármű állapotfelmérő lap"-jának mobilra/tabletre optimalizált, többoldalas webapp (PWA) változata. **Pilot / ügyfélbemutató.** Az értékesítésre átvett autókat a felmérők ezen dokumentálják. A felszereltség-mezők a hasznaltauto.hu mezőit tükrözik, hogy át lehessen másolni (API-integráció egyelőre NEM cél).

Megrendelő/fejlesztő: Boti (ImmerDrive). Nyelv: **magyar** (UI, kommentek, commit üzenetek is).

## Követelmények (a felhasználó kérései)
- Több oldalas app, látható lapozó/stepper, lapozás (gombok + swipe).
- Nagy, kattintható checkboxok; a label is kattintható. Dizájn a papír lapra hasonlít, világos téma.
- Auto26 logó minden oldal tetején (`logo.png`).
- Utolsó előtti oldal: **sérülés / rétegvastagság jelölő** (lásd lent). Bárhova (az autóra) tehető pont, mindegyikhez megjegyzés és fotó.
- Később: Supabase (ingyenes) DB – a felhasználó hozza létre, **még nincs bekötve**.
- Publikus GitHub repo + GitHub Pages a demóhoz.

## Stack
Build nélküli, vanilla HTML/CSS/JS. Nincs npm, nincs framework.
- `index.html` – váz (`#app`, `#toast`, `<dialog id="dlg">`), betölti: `data.js`, `car.js`, `app.js`.
- `data.js` – `SECTIONS` (műszaki, kényelmi, biztonsági, egyéb – checkbox listák, a „Klíma" rádiócsoport), `FORMS` (azonosító, dokumentumok, tisztaság, műszaki állapot, szerviz, gumi; `showIf` feltételekkel), `DAMAGE_SUBS`, `PAGES` (9 oldal).
- `app.js` – minden logika: DOM helper `h(tag, attrs, ...kids)`, IndexedDB (`DB`, store `insp`, db `auto26`), hash-routing `#/e/<id>/<oldal>`, lista képernyő, szerkesztő keret, oldal-renderelők (`PAGE_RENDER`), sérülés oldal (`renderDamage`, `openPin`), összegzés (nyomtatás, JSON export, hasznaltauto-másolás).
- `style.css` – téma (`--navy:#0a0a45`, `--red:#ff2e1f`), `.opt` kártyás checkbox, `.seg` gombok, sérülés-ábra stílusok.
- `sw.js` (network-first cache `auto26-v2`), `manifest.webmanifest`, `icons/`.
- `car.js` – **generált** autó-ábra (`window.CAR_ART`: `w`, `h`, `fill`, `zones`, `lines`, `hit`). Kézzel ne szerkeszd!
- `tools/gen-car.py` – a `car.js` generátora (Python, csak standard könyvtár): `python3 tools/gen-car.py`.

## Mentés
Automatikus, 350 ms debounce, IndexedDB-be (`touch()`). Egy felmérés rekord: `{id, created, updated, f:{}, checks:{}, pins:[], prior:'', layout}`.

## A sérülés-jelölő (a legérzékenyebb rész)
- Az ábra **saját, kódból rajzolt** szedán (nincs licencelt kép). A `tools/gen-car.py` ugyanabból a geometriából készíti a vonalakat, a koppintható panel-zónákat és a sziluettet, így a zónák pontosan a varratvonalakig érnek. Módosítás: a generátorban (Bézier-görbék, `cut()` a görbék kettévágására), utána újragenerálás, majd ellenőrzés headless Chrome-mal (renderelés, a zónák külön színezve).
- Vászon: 1276×1090. Rétegek: `fill` (fehér karosszéria, üveg-, gumi-kitöltés) → zónák (`<path class="pn" data-p="<panel neve>">`, átlátszó, `fill-rule:evenodd`, így a lyukak, pl. a fényszóró, kimaradnak) → `lines` + feliratok (`pointer-events:none`).
- Nézetek: elölről (bal felül; a kép bal oldala = az autó JOBB oldala), hátulról (középen felül; a kép bal oldala = az autó BAL oldala), jobb oldal (középen, eleje jobbra), bal oldal (alul, eleje balra), felülről (jobbra, eleje fent, a kép jobb oldala = az autó jobb oldala).
- Azonos nevű panel (pl. „Első lökhárító") minden nézeten ugyanaz, és mindenhol kiszíneződik.
- Pont tétele: kattintás a vásznon → `onCar(fx,fy)` `Path2D` + `isPointInPath` segítségével ellenőrzi a `CAR_ART.hit` sziluetteken, hogy az autón van-e (±5 egység tűrés). Pin: `{id, panel, view:'all', layout:'v4', x, y (a vászon törtrésze), type:'damage'|'paint', sub, thick (µm), note, photos[] (JPEG data URL, ≤1280 px, q .78)}`.
- Régi elrendezésű pinek (`layout !== 'v4'`) a panel neve alapján a legnagyobb azonos nevű zóna közepére kerülnek (`remap`, a zóna `getBBox()`-a alapján).
- Nagyítás 1× / 1,7× / 2,5× görgethető tárolóban (`.zoomwrap`). A vonalak `vector-effect:non-scaling-stroke`-kal minden nagyításnál azonos vastagságúak.
- CSS: a `.canvas svg` alatt **ne** legyen általános `*{fill/stroke}` szabály, mert felülírja a generált rajz saját színeit.

## Futtatás helyben
`python3 -m http.server 8000` a projekt mappájában, majd `http://localhost:8000` (a service worker csak http(s)-en fut; az app maga `file://`-ről is működik).

## Fontos tudnivalók / csapdák
- A `h()` helper az `aria-*` attribútumokat stringgé alakítja (`aria-pressed="false"` is kell a stílushoz).
- A `color-scheme` direkt `light` (sötét módú ablakban a dialog különben fehér-fehér lett).
- Dátummező: maszkolt szöveges input (a natív date picker sandboxban nem nyílt meg).
- Az előnézeti (Claude artifact) másolatban `window.confirm` kiiktatva, és nincs `sw.js`; ez csak a sandbox miatt kellett, a repóban nem releváns.
- Vízszintes túlcsordulás elkerülése: `.dmg-wrap{grid-template-columns:minmax(0,1fr)}`, `min-width:0`.

## Jogosultság
Az autó-ábra saját, generált rajz (`tools/gen-car.py`), licencgond nincs. A korábbi stock kép (`car.jpg`) és a `mask.png` törölve; soha nem került fel a GitHubra.

## Nyitott feladatok
1. GitHub: a repo `immerdrive/auto26-allapotfelmeres` (a GitHub szervezet neve valószínűleg `immer-drive`); a Claude GitHub App telepítése jóváhagyásra vár, addig kézi push. Utána GitHub Pages: Settings → Pages → `main` / root.
2. Supabase bekötése: kell a project URL + anon key. Tervezett tábla: felmérések (JSON mezők), pinek, fotók a Storage-ba (ne data URL).
3. Az ábra igény szerinti finomítása a generátorban (pl. kombi/SUV változat).
4. Telefonos használat próba (a rajz kicsi, a nagyítás segít); igény esetén a nézetek külön lapfülekre bonthatók.
5. A hasznaltauto.hu-mezők pontos megfeleltetése, ha az ügyfél kéri.
