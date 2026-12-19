// Forgalmi engedély kiolvasása a készüléken (Tesseract.js, WebAssembly): a kép NEM hagyja el az eszközt,
// semmilyen külső szolgáltatóhoz nem kerül. Csak a jármű adatait keressük ki; az üzembentartó nevét,
// címét (C.1.x) nem olvassuk ki és nem tároljuk.
// Menet: előfeldolgozás (szürkeárnyalat, kontraszt, méretezés) → teljes OCR szódobozokkal → mezőnként
// a felirat (EU-kód, pl. „E”, „P.2”, vagy a magyar felirat) mellett / alatt keressük az értéket, és
// formai szabályokkal ellenőrizzük (VIN 17 karakter, rendszám-minta, dátum…) → ha van sablon (a
// forgalmi-teszt.html-ben a mezők helyét bejelölve), a sablon szerinti kis területeket külön, szűkített
// karakterkészlettel is kiolvassuk, és az nyer.
(() => {
  // a könyvtárak saját tárhelyről jönnek (vendor/, rögzített verzió; nincs külső CDN: CSP, GDPR)
  const VENDOR = new URL('vendor/tesseract/', (document.currentScript && document.currentScript.src) || location.href).href;
  const LIB = VENDOR + 'tesseract.min.js';
  const TPL_KEY = 'auto26-ocr-tpl2';   // (az első verzió sablonja – a kódmezők felismerése előtt – érvényét vesztette)
  const DBG = {};   // fejlesztéshez: DBG.zones = [] → a kiolvasott kivágások
  // az oldalt a magyar modell olvassa (feliratok); a kódszerű értékeket (VIN, rendszám, dátum, sablon-területek)
  // az angol: a teszteken a magyar modell a VIN-ben a 8-ast S-nek olvasta, az angol hibátlan volt
  let LANG = 'hun'; const ZLANG = 'eng';
  // ékezet nélküli nagybetűs alak az összehasonlításhoz
  const nrm = s => String(s ?? '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const clean = s => nrm(s).replace(/[^A-Z0-9.]/g, '');

  const FIELDS = [
    { k: 'vin', label: 'Alvázszám', codes: ['E'], cap: ['ALVAZSZAM', 'ALVAZ'], kind: 'vin' },
    { k: 'plate', label: 'Rendszám', codes: ['A'], cap: ['RENDSZAM', 'FORGALMI RENDSZAM'], kind: 'plate' },
    { k: 'year', label: 'Évjárat (B: első nyilvántartásba vétel)', codes: ['B'], cap: ['FORGALOMBA', 'HELYEZES', 'ELSO'], kind: 'date' },
    { k: 'make', label: 'Gyártmány', codes: ['D.1'], cap: ['GYARTMANY'], kind: 'make' },
    { k: 'model', label: 'Típus / kereskedelmi név', codes: ['D.3', 'D.2'], cap: ['KERESKEDELMI', 'TIPUS'], kind: 'model' },
    { k: 'ccm', label: 'Hengerűrtartalom', codes: ['P.1'], cap: ['HENGERURTARTALOM', 'HENGERUR'], kind: 'ccm' },
    { k: 'kw', label: 'Teljesítmény', codes: ['P.2'], cap: ['TELJESITMENY'], kind: 'kw' },
    { k: 'fuel', label: 'Üzemanyag', codes: ['P.3'], cap: ['HAJTOANYAG', 'UZEMANYAG'], kind: 'fuel' },
    { k: 'color', label: 'Szín', codes: ['R'], cap: ['SZIN', 'SZINE'], kind: 'color', noScan: true }
    // a műszaki érvényesség a forgalmin kézzel írt / bélyegzett: nem olvassuk, kézzel kell beírni (az app jelzi, ha üres)
  ];
  const WL = {   // szűkített karakterkészlet a sablon szerinti területek olvasásához
    vin: 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789',
    plate: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789- ',
    date: '0123456789.-/ ',
    kw: '0123456789,. kKW', ccm: '0123456789 cm3'
  };

  // ---------- értékfelismerők: szövegből → { v, raw } vagy null ----------
  const DIG = { O: '0', Q: '0', D: '0', I: '1', L: '1', S: '5', B: '8', Z: '2', G: '6' };
  const LET = { 0: 'O', 1: 'I', 5: 'S', 8: 'B', 2: 'Z', 6: 'G', 4: 'A' };
  const cmp = s => nrm(s).replace(/[^A-Z0-9]/g, '');   // tömör alak: CEE'D → CEED, C5 AIRCROSS → C5AIRCROSS
  // szerkesztési távolság (OCR-tévesztés tűréséhez); a tipikus felismerési tévesztés (S↔5, G↔C …) olcsóbb
  const CONF = new Set(['S5', 'B8', 'Z2', 'G6', 'O0', 'I1', 'GC', 'A4', 'D0', 'L1', 'Q0', 'EF', 'MN', 'UV'].flatMap(p => [p, p[1] + p[0]]));
  function lev(a, b) {
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const q = [i];
      for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : CONF.has(a[i - 1] + b[j - 1]) ? .4 : 1));
      p = q;
    }
    return p[b.length];
  }
  // hány elírás fér bele egy adott hosszú szóba
  const tol = x => { const n = typeof x === "number" ? x : x.length; return n >= 8 ? 2 : n >= 4 ? 1 : 0; };
  // a gyártó azonosítója (WMI) az alvázszám első 3 karakterében → gyártmány (a MAKES nevei)
  const WMI = {
    VOLKSWAGEN: 'WVW WV1 WV2 WVG WV3 3VW 1VW', AUDI: 'WAU WA1 WUA TRU', BMW: 'WBA WBS WBY WBX', MINI: 'WMW',
    'MERCEDES-BENZ': 'WDD WDB WDC WDF W1K W1N W1V VSA', SKODA: 'TMB', OPEL: 'W0L W0V VXK', FORD: 'WF0 WF1 NM0',
    RENAULT: 'VF1 VF6', DACIA: 'UU1', PEUGEOT: 'VF3 VR3', CITROEN: 'VF7 VR7', DS: 'VR1', SEAT: 'VSS', FIAT: 'ZFA',
    'ALFA ROMEO': 'ZAR', TOYOTA: 'JTD JTE JTN JTM JTK SB1 NMT VNK', LEXUS: 'JTH JTJ', MAZDA: 'JMZ JM1',
    NISSAN: 'JN1 SJN VSK 5N1', HONDA: 'JHM SHH SHS', HYUNDAI: 'KMH TMA NLH', KIA: 'KNA KNE U5Y U6Y', SUZUKI: 'TSM JSA',
    VOLVO: 'YV1 YV4 LVY', 'LAND ROVER': 'SAL', JAGUAR: 'SAJ SAD', PORSCHE: 'WP0 WP1', SUBARU: 'JF1', MITSUBISHI: 'JMB JMY',
    JEEP: '1C4 ZAC', TESLA: '5YJ LRW XP7', SSANGYONG: 'KPT', SMART: 'WME', MG: 'SDP LSJ'
  };
  const WMI_MAKE = {};
  for (const [mk, cs] of Object.entries(WMI)) for (const c of cs.split(' ')) WMI_MAKE[c] = mk;
  const SWAP = { S: '5', 5: 'S', B: '8', 8: 'B', Z: '2', 2: 'Z', G: '6', 6: 'G', O: '0', 0: 'O', I: '1', 1: 'I', A: '4', 4: 'A' };
  const X = {
    vin(s) {
      // az OCR a VIN-t szétvághatja: egymás melletti darabokat is összefűzünk
      const parts = nrm(s).split(/[\s|]+/).map(p => p.replace(/[^A-Z0-9]/g, '')).filter(Boolean);
      for (let i = 0; i < parts.length; i++) {
        let acc = '';
        for (let j = i; j < parts.length && acc.length < 17; j++) {
          acc += parts[j];
          if (acc.length === 17) {
            let v = acc.replace(/[OQ]/g, '0').replace(/I/g, '1');
            if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(v) || !/\d/.test(v) || !/[A-Z]/.test(v) || (v.match(/\d/g) || []).length < 4) continue;
            // ismeretlen gyártókód: egy tipikus tévesztés (S↔5, B↔8 …) javításával ismertté tehető-e
            if (!WMI_MAKE[v.slice(0, 3)]) {
              const fix = [];
              for (let k = 0; k < 3; k++) { const c = SWAP[v[k]]; if (c && WMI_MAKE[v.slice(0, k) + c + v.slice(k + 1, 3)]) fix.push(v.slice(0, k) + c + v.slice(k + 1)); }
              if (fix.length === 1) v = fix[0];
            }
            // ISO 3779: a sorszám utolsó négy karaktere (14–17.) szám; ha egyetlen betű van köztük, OCR-tévesztés (a 12–13. helyen
            // gyártótól függően betű is lehet, pl. BMW, ezért azt nem javítjuk)
            const tail = v.slice(13);
            if ((tail.match(/[A-Z]/g) || []).length === 1) v = v.slice(0, 13) + tail.replace(/[A-Z]/g, c => DIG[c] || c);
            return { v, raw: acc };
          }
        }
      }
      return null;
    },
    plate(s, _, scan) {
      const t = ' ' + nrm(s).replace(/[^A-Z0-9 \-–]/g, ' ') + ' ';
      // új (2022-től): AA BC-123; régi: ABC-123
      const fixL = x => x.replace(/[0-9]/g, c => LET[c] || c), fixD = x => x.replace(/[A-Z]/g, c => DIG[c] || c);
      let m = t.match(/[^A-Z0-9]([A-Z0-9]{2})\s?([A-Z0-9]{2})\s?[-–]?\s?([0-9OQDILSBZG]{3})(?![A-Z0-9])/);
      // keresésnél (nem a rendszám mellől) legalább két valódi számjegy kell, különben pl. a motorkódból is „rendszám” lenne
      const dOk = x => /^\d{3}$/.test(fixD(x)) && (!scan || x.replace(/\D/g, '').length >= 2);
      if (m && /^[A-Z]{4}$/.test(fixL(m[1] + m[2])) && (m[1] + m[2]).replace(/[^A-Z]/g, '').length >= 3 && dOk(m[3])) {
        return { v: `${fixL(m[1])} ${fixL(m[2])}-${fixD(m[3])}`, raw: m[0].trim() };
      }
      m = t.match(/[^A-Z0-9]([A-Z0-9]{3})\s?[-–]?\s?([0-9OQDILSBZG]{3})(?![A-Z0-9])/);
      if (m && m[1].replace(/[^A-Z]/g, '').length >= 2 && /^[A-Z]{3}$/.test(fixL(m[1])) && dOk(m[2])) return { v: `${fixL(m[1])}-${fixD(m[2])}`, raw: m[0].trim() };
      return null;
    },
    date(s) {
      const t = nrm(s).replace(/[OQD]/g, '0').replace(/[IL]/g, '1');
      const ok = (y, mo, d) => y >= 1950 && y <= new Date().getFullYear() + 3 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31;
      let m = t.match(/((?:19|20)\d\d)\s?[.\-/,]\s?(\d{1,2})\s?[.\-/,]\s?(\d{1,2})/);
      if (!m) m = t.match(/(?<!\d)((?:19|20)\d\d)(\d\d)(\d\d)(?!\d)/);
      if (m && ok(+m[1], +m[2], +m[3])) return { v: { y: m[1], m: m[2].padStart(2, '0'), d: m[3].padStart(2, '0') }, raw: m[0] };
      return null;
    },
    kw(s, _, scan) {
      const t = nrm(s);
      const m = t.match(/(?<![\d.,])(\d{1,3})(?:[.,]\d{1,2})?\s*KW/) || !scan && t.match(/(?<![\d.,P])(\d{1,3})(?:[.,]\d{1,2})?(?![\d.])/);
      if (m && +m[1] >= 4 && +m[1] <= 999) return { v: String(+m[1]), raw: m[0] };
      return null;
    },
    ccm(s, _, scan) {
      const t = nrm(s);
      const m = t.match(/(?<![\d.,])(\d{3,4})\s*(?:CM3|CM³|CCM|CM)/) || !scan && t.match(/(?<![\d.,P])(\d{3,4})(?![\d.,])/);
      if (m && +m[1] >= 50 && +m[1] <= 9999) return { v: String(+m[1]), raw: m[0] };
      return null;
    },
    fuel(s) {
      const t = nrm(s).replace(/\s+/g, ' ');
      const R = [[/(BENZIN|BENZ)\s?[\/\-+]\s?(ELEKTR|VILLAMOS)|HIBRID|HYBRID/, 'Hibrid (benzin)'], [/(GAZOLAJ|DIZEL|DIESEL)\s?[\/\-+]\s?(ELEKTR|VILLAMOS)/, 'Hibrid (dízel)'],
        [/BENZIN\s?[\/\-+]\s?(GAZ|LPG|PB)/, 'Benzin/Gáz'], [/BENZIN/, 'Benzin'], [/GAZOLAJ|DIZEL|DIESEL/, 'Dízel'], [/ELEKTROMOS|ELEKTR|VILLAMOS/, 'Elektromos'],
        [/\bLPG\b|AUTOGAZ/, 'LPG'], [/\bCNG\b|FOLDGAZ/, 'CNG'], [/HIDROGEN/, 'Hidrogén']];
      for (const [re, v] of R) { const m = t.match(re); if (m) return { v, raw: m[0] }; }
      // elírással (Gézolaj, G4zolaj, Benzln …)
      const W = [['BENZIN', 'Benzin'], ['GAZOLAJ', 'Dízel'], ['DIZEL', 'Dízel'], ['DIESEL', 'Dízel'], ['ELEKTROMOS', 'Elektromos']];
      for (const w of t.split(' ').map(cmp).filter(w => w.length >= 4)) for (const [k, v] of W) if (lev(w, k) <= tol(k)) return { v, raw: w };
      return null;
    },
    color(s) {
      const R = [['FEHER', 'Fehér'], ['FEKETE', 'Fekete'], ['SZURKE', 'Szürke'], ['EZUST', 'Ezüst'], ['KEK', 'Kék'], ['PIROS', 'Piros'], ['VOROS', 'Piros'], ['BORDO', 'Bordó'],
        ['ZOLD', 'Zöld'], ['BARNA', 'Barna'], ['BEZS', 'Bézs'], ['SARGA', 'Sárga'], ['NARANCS', 'Narancs'], ['LILA', 'Lila'], ['ARANY', 'Arany']];
      // a szín előtt kétjegyű kód áll (07 ZÖLD); a szóban a számjegy betű-tévesztés (Z0LD → ZOLD)
      const ws = nrm(s).split(/\s+/).map(w => w.replace(/^\d{1,2}$/, '')).map(w => w.replace(/[0-9]/g, c => LET[c] || c).replace(/[^A-Z]/g, '')).filter(w => w.length >= 3);
      for (const w of ws) for (const [k, v] of R) if (w.startsWith(k)) return { v, raw: k };
      for (const w of ws) for (const [k, v] of R) if (lev(w, k) <= tol(k)) return { v, raw: w };
      return null;
    },
    make(s, _, scan) {
      const t = ' ' + nrm(s).replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ') + ' ';
      const alias = [['VW', 'VOLKSWAGEN'], ['MERCEDES', 'MERCEDES-BENZ'], ['MB', 'MERCEDES-BENZ'], ['LAND ROVER', 'LAND ROVER']];
      let best = null;
      for (const [name] of window.MAKES || []) {
        const n = nrm(name).replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
        if (scan && n.length < 4) continue;   // rövid nevek (MG, DS) csak a felirat mellől
        if (t.includes(' ' + n + ' ') && (!best || n.length > best.n.length)) best = { v: name, n, raw: n };
      }
      if (!best) for (const [a, name] of alias) if (t.includes(' ' + a + ' ') && (!scan || a.length >= 4)) return { v: name, raw: a };
      return best && { v: best.v, raw: best.raw };
    },
    model(s, f, scan) {
      const mk = (window.MAKES || []).find(m => m[0] === f.make);
      if (!mk) return null;
      const sp = x => ' ' + nrm(x).replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
      const t = sp(s), T = cmp(s), M = cmp(mk[0]);
      // a gyártmány neve az érték elején (MAZDA6 → 6)
      const strip = T.length > M.length && lev(T.slice(0, M.length), M) <= 1, cands = [T]; if (strip) cands.push(T.slice(M.length));
      let best = null;
      for (const name of mk[2]) {
        const n = cmp(name);
        if (n === 'EGYEB' || !n) continue;
        // a név csak önálló szóként számít (a „GYÁRTÁSI ÉV: 2018”-ban nincs „EV2”)
        const inText = n.length >= 2 && t.includes(sp(name));
        for (const c of cands) {
          // pontos egyezés, ill. a név önálló szóként a szövegben; elírással csak a hosszabb neveknél, és nem a szabad keresésnél
          let d = c === n ? 0 : inText ? .5 : !scan && lev(c, n) <= tol(n) ? lev(c, n) : 99, unsure = false;
          // rövid név a gyártmány után (MAZDAG → 6): egyetlen összetéveszthető karakter – bizonytalanként jelölve
          if (d === 99 && !scan && strip && c !== T && c.length <= 3 && n.length === c.length && lev(c, n) <= .4) { d = .9; unsure = true; }
          if (d < 99 && (!best || d < best.d || (d === best.d && n.length > best.n.length))) best = { v: name, n, d, unsure };
        }
      }
      if (best) return best.unsure ? { v: best.v, raw: best.n, unsure: true } : { v: best.v, raw: best.n };
      // BMW: 320D → 3-AS SOROZAT; Mercedes: C 220 → C-OSZTÁLY
      let m;
      if (/^BMW/.test(f.make) && (m = t.match(/ ([1-8])\d\d[A-Z]{0,2} /))) { const v = mk[2].find(x => x.startsWith(m[1] + '-')); if (v) return { v, raw: m[0].trim() }; }
      if (/^MERCEDES/.test(f.make) && (m = t.match(/ ([A-Z]{1,3}) ?\d{3}/))) { const v = mk[2].find(x => nrm(x) === m[1] + '-OSZTALY' || nrm(x) === m[1]); if (v) return { v, raw: m[0].trim() }; }
      return null;
    }
  };
  // a VIN 10. karaktere a modellév (30 évente ismétlődik: K = 1989 vagy 2019); nem minden gyártó tölti ki
  const VY = 'ABCDEFGHJKLMNPRSTVWXY123456789';
  const vinYear = vin => { const i = vin ? VY.indexOf(vin[9]) : -1; return i < 0 ? null : [1980 + i, 2010 + i]; };
  // gyártmány az alvázszámból (ha a D.1 nem olvasható)
  const makeFromVin = vin => vin && WMI_MAKE[vin.slice(0, 3)] && (window.MAKES || []).some(m => m[0] === WMI_MAKE[vin.slice(0, 3)]) ? WMI_MAKE[vin.slice(0, 3)] : null;

  // ---------- kép előkészítése ----------

  // a kép előkészítése: méretezés, a legvilágosabb színcsatorna (a színes – zöld-sárga – biztonsági háttér így
  // kifehéredik, a fekete betű fekete marad), kontraszt-nyújtás. Közben megkeressük a kódmezőket (lásd findBoxes).
  async function toCanvas(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch { bmp = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('A képet nem sikerült megnyitni')); i.src = URL.createObjectURL(file); }); }
    const w0 = bmp.width || bmp.naturalWidth, h0 = bmp.height || bmp.naturalHeight, L = Math.max(w0, h0);
    const k = L > 3200 ? 3200 / L : L < 1800 ? 1800 / L : 1;
    const c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, c.width, c.height);
    const W = c.width, H = c.height, im = g.getImageData(0, 0, W, H), d = im.data, n = W * H;
    const v = new Float32Array(n);
    for (let i = 0, j = 0; j < n; i += 4, j++) v[j] = Math.max(d[i], d[i + 1], d[i + 2]);
    const hist = new Uint32Array(256);
    for (let j = 0; j < n; j++) hist[v[j] | 0]++;
    let lo = 0, hi = 255, acc = 0;
    for (; lo < 255 && (acc += hist[lo]) < n * .01; lo++);
    acc = 0; for (; hi > 0 && (acc += hist[hi]) < n * .01; hi--);
    const span = Math.max(1, hi - lo);
    for (let j = 0; j < n; j++) v[j] = Math.max(0, Math.min(255, (v[j] - lo) * 255 / span));
    c.boxes = findBoxes(d, v, W, H);
    for (let i = 0, j = 0; j < n; i += 4, j++) d[i] = d[i + 1] = d[i + 2] = v[j];
    g.putImageData(im, 0, 0);
    return c;
  }

  // A forgalmi kódmezői (A, B, D.1, E, P.1 …): világos betű tömör, sötét téglalapban. Keresés sablonillesztéssel
  // (fél felbontáson, integrálképpel): a téglalap belseje nagyrészt sötét (a betű mellett is), körülötte vékony
  // világos keret van. A pontszám a belső és a keret sötét arányának különbsége – a vastag betűs szövegnél és a
  // vonalkódnál a keret is sötét, ott alacsony. A doboz belső pereme körben szinte végig sötét, a betű közepe
  // világos (ez szűri ki a nagy betűkből kivágott ablakot). Több méretben, háromféle szélességgel (A; D.1; P.5).
  function findBoxes(d, v, W, H) {
    const w2 = W >> 1, h2 = H >> 1, I = new Int32Array((w2 + 1) * (h2 + 1));
    for (let y = 0; y < h2; y++) {
      let s = 0;
      for (let x = 0; x < w2; x++) {
        const j = 2 * y * W + 2 * x, m = (v[j] + v[j + 1] + v[j + W] + v[j + W + 1]) / 4;
        s += m < 140 ? 1 : 0; I[(y + 1) * (w2 + 1) + x + 1] = I[y * (w2 + 1) + x + 1] + s;
      }
    }
    const sum = (x0, y0, x1, y1) => I[y1 * (w2 + 1) + x1] - I[y0 * (w2 + 1) + x1] - I[y1 * (w2 + 1) + x0] + I[y0 * (w2 + 1) + x0];
    const L = Math.max(w2, h2);
    const scan = (hs, step) => {
      const out = [];
      for (const h of hs) {
        const g = Math.max(2, Math.round(h * .12)), e = Math.max(1, Math.round(h * .1));
        for (const ar of [.85, 1.5, 1.72]) {
          const w = Math.round(h * ar);
          for (let y = g; y + h + g < h2; y += step) for (let x = g; x + w + g < w2; x += step) {
            const si = sum(x, y, x + w, y + h), inn = si / (w * h);
            if (inn < .55 || inn > .95) continue;
            // a doboz pereme (belül, körben) szinte végig sötét; egy betűből kivágott ablaké nem
            const rim = (si - sum(x + e, y + e, x + w - e, y + h - e)) / (w * h - (w - 2 * e) * (h - 2 * e));
            if (rim < .75) continue;
            const out2 = (sum(x - g, y - g, x + w + g, y + h + g) - si) / ((w + 2 * g) * (h + 2 * g) - w * h);
            if (inn - out2 > .35) out.push({ x, y, w, h, sc: inn - out2 });
          }
        }
      }
      return out.sort((p, q) => q.sc - p.sc);
    };
    // 1. durván (minden méret, 2 képpontos lépés): a jellemző dobozmagasság a legjobb jelöltekből – csak az ehhez
    // közeli méretek versenyeznek (különben egy betű részletéből kivágott kisebb ablak elnyomhatja a valódi dobozt)
    const hAll = []; for (let h = Math.round(L / 140); h <= L / 30; h++) hAll.push(h);
    const c0 = scan(hAll, 2); if (!c0.length) return [];
    const hs0 = c0.slice(0, 30).map(c => c.h).sort((p, q) => p - q), mh = hs0[hs0.length >> 1];
    // 2. finoman, csak e méret körül
    const hNear = hAll.filter(h => Math.abs(h - mh) <= Math.max(2, mh * .12));
    let cand = scan(hNear, 1);
    const at = new Map();
    for (const c of cand) { const k = `${c.x},${c.y}`; if (!at.has(k)) at.set(k, []); at.get(k).push(c); }
    const keep = [], ovl = (k, c) => Math.min(k.x + k.w, c.x + c.w) - Math.max(k.x, c.x) > 0 && Math.min(k.y + k.h, c.y + c.h) - Math.max(k.y, c.y) > 0;
    for (let c of cand) {
      if (keep.some(k => ovl(k, c))) continue;
      // ha egy szélesebb jelölt (pl. „D.1” a „.1” helyett) lefedi, és alig rosszabb, az a doboz
      for (let dy = -2; dy <= 2; dy++) for (let dx = -Math.round(c.h * .95); dx <= 2; dx++) for (const o of at.get(`${c.x + dx},${c.y + dy}`) || [])
        if (o.w > c.w && o.sc > c.sc - .15 && Math.abs(o.h - c.h) <= 2 && o.x + o.w >= c.x + c.w - 2 && !keep.some(k => ovl(k, o))) c = o;
      keep.push(c);
      if (keep.length > 120) break;
    }
    // a jellemző dobozmagasság (medián) körüli méretek maradnak
    return keep.map(k => ({ x: k.x * 2, y: k.y * 2, w: k.w * 2, h: k.h * 2, sc: k.sc }));
  }

  // ---------- Tesseract ----------
  const workers = {};
  const loadLib = () => window.Tesseract ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = LIB; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('Az olvasóprogramot nem sikerült letölteni (nincs internet?)')); }; document.head.append(s);
  });
  const STAT = { 'loading tesseract core': 'Olvasóprogram betöltése', 'loading language traineddata': 'Nyelvi adatok betöltése', 'initializing api': 'Indítás', 'recognizing text': 'Szöveg felismerése' };
  let onProg = null;
  async function getWorker(lang = LANG) {
    if (!workers[lang]) workers[lang] = (async () => { await loadLib(); return Tesseract.createWorker(lang, 1, { workerPath: VENDOR + 'worker.min.js', corePath: VENDOR, langPath: VENDOR.replace('tesseract/', 'tessdata/'), logger: m => onProg && onProg(STAT[m.status] || m.status, m.progress) }); })();
    return workers[lang];
  }
  async function done() { for (const k of Object.keys(workers)) { const w = await workers[k]; delete workers[k]; await w.terminate(); } }

  function parseTsv(tsv) {
    const words = [];
    for (const row of tsv.split('\n')) {
      const c = row.split('\t');
      if (c[0] !== '5' || c.length < 12) continue;
      const t = c.slice(11).join('\t').trim();
      if (!t) continue;
      words.push({ t, x: +c[6], y: +c[7], w: +c[8], h: +c[9], conf: +c[10], line: `${c[2]}-${c[3]}-${c[4]}` });
    }
    const map = new Map();
    words.forEach(w => { if (!map.has(w.line)) map.set(w.line, []); map.get(w.line).push(w); });
    const lines = [...map.values()].map(ws => { ws.sort((a, b) => a.x - b.x); return { words: ws, text: ws.map(w => w.t).join(' ') }; });
    lines.forEach(l => l.words.forEach((w, i) => { w.ln = l; w.i = i; }));
    return { words, lines };
  }

  // a mező feliratai (kód vagy magyar felirat) a szövegben
  const codeRe = code => { const [L, ...n] = code.split('.'); return new RegExp('^\\(?' + L + n.map(d => '[.,]?' + d).join('') + '[.,:]?\\)?$'); };
  const isCap = (w, f) => !!w && f.cap.some(c => { const t = clean(w.t).replace(/\./g, ''); return t.length >= 3 && (t.startsWith(c.split(' ')[0]) || (c.length >= 6 && c.startsWith(t) && t.length >= 6)); });
  function anchors(f, P) {
    const out = [];
    // a hátoldali „Kódmagyarázat” (E: alvázszám …) nem felirat: az alatta / jobbra lévő szöveg kimarad
    const lg = P.words.find(w => /KODMAGYARAZAT/.test(nrm(w.t)));
    for (const w of P.words) {
      if (lg && w.y > lg.y - lg.h && w.x > lg.x - lg.h * 2) continue;
      const c = nrm(w.t).replace(/\s/g, '');
      const code = f.codes.some(cd => codeRe(cd).test(c));
      // az egybetűs kód (A, B, E, R) csak a sor elején vagy felirat előtt számít
      const codeOk = code && (/\./.test(f.codes.find(cd => codeRe(cd).test(c)) || '') || w.i === 0 || isCap(w.ln.words[w.i + 1], f));
      if (codeOk || isCap(w, f)) out.push({ w, code: codeOk });
    }
    return out.sort((a, b) => b.code - a.code);
  }
  // az érték a felirattól jobbra, ugyanabban a sorban, vagy közvetlenül alatta
  function regionTexts(a, P, size) {
    const aw = a.w, cy = aw.y + aw.h / 2, lh = Math.max(aw.h, 12);
    const right = P.words.filter(w => w !== aw && w.x >= aw.x + aw.w * .5 && w.x < aw.x + aw.w + size.w * .5 && Math.abs(w.y + w.h / 2 - cy) < Math.max(aw.h, w.h) * .7).sort((p, q) => p.x - q.x);
    const below = P.words.filter(w => w.y > aw.y + aw.h * .6 && w.y < aw.y + lh * 3.4 && w.x > aw.x - lh * 1.5 && w.x < aw.x + size.w * .45);
    const rows = [];
    below.sort((p, q) => p.y - q.y || p.x - q.x).forEach(w => { const r = rows.find(r => Math.abs(r.cy - (w.y + w.h / 2)) < w.h * .6); if (r) r.ws.push(w); else rows.push({ cy: w.y + w.h / 2, ws: [w] }); });
    return [right, ...rows.map(r => r.ws.sort((p, q) => p.x - q.x))].filter(ws => ws.length).map(ws => ({ text: ws.map(w => w.t).join(' '), ws }));
  }

  const tplGet = () => { try { return JSON.parse(localStorage.getItem(TPL_KEY) || '{}'); } catch { return {}; } };
  const tplSet = t => localStorage.setItem(TPL_KEY, JSON.stringify(t));

  // sablon-terület képpontokban: a felirathoz viszonyítva (ha megvan), különben a kép arányában
  function zoneRect(z, f, P, size) {
    if (z.rel) {
      const a = anchors(f, P).find(a => clean(a.w.t).replace(/[^A-Z0-9]/g, '') === z.rel.a);
      if (a) { const u = a.w.h; return { left: a.w.x + z.rel.dx * u, top: a.w.y + z.rel.dy * u, width: z.rel.w * u, height: z.rel.h * u, by: 'felirat' }; }
    }
    if (z.page) return { left: z.page[0] * size.w, top: z.page[1] * size.h, width: z.page[2] * size.w, height: z.page[3] * size.h, by: 'hely' };
    return null;
  }
  const clampR = (r, size) => {
    const left = Math.max(0, Math.round(r.left)), top = Math.max(0, Math.round(r.top));
    return { left, top, width: Math.max(8, Math.min(size.w - left, Math.round(r.width))), height: Math.max(8, Math.min(size.h - top, Math.round(r.height))) };
  };
  // a terület kivágva, felnagyítva (kb. 110 px magas sor), fehér kerettel, egysoros módban
  // bin: a kivágás fekete-fehér (Otsu-küszöb) – a halványabb biztonsági minta így eltűnik a betűk mögül
  async function readZone(W, canvas, f, rect, size, bin = false, zh = 110) {
    const r = clampR(rect, size), k = Math.max(.5, Math.min(4, zh / r.height)), pad = 16;
    const c = document.createElement('canvas'); c.width = Math.round(r.width * k) + pad * 2; c.height = Math.round(r.height * k) + pad * 2;
    const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high';
    g.drawImage(canvas, r.left, r.top, r.width, r.height, pad, pad, c.width - pad * 2, c.height - pad * 2);
    if (bin) {
      const im = g.getImageData(pad, pad, c.width - pad * 2, c.height - pad * 2), d = im.data, n = d.length / 4, hist = new Float64Array(256);
      for (let j = 0; j < n; j++) hist[d[j * 4]]++;
      const th = otsu(hist, n);
      for (let j = 0; j < n; j++) d[j * 4] = d[j * 4 + 1] = d[j * 4 + 2] = d[j * 4] <= th ? 0 : 255;
      g.putImageData(im, pad, pad);
    }
    if (DBG.zones) DBG.zones.push(c.toDataURL('image/png'));
    await W.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: WL[f.kind] || '' });
    try { const { data } = await W.recognize(c); return (data.text || '').trim(); }
    finally { await W.setParameters({ tessedit_pageseg_mode: '3', tessedit_char_whitelist: '' }); }
  }
  // az érték szavainak befoglaló téglalapja (a felirat nélkül), kicsit kibővítve
  function valueBox(ws, raw) {
    const R = clean(raw).replace(/[^A-Z0-9]/g, '');
    const vs = ws.filter(w => { const t = clean(w.t).replace(/[^A-Z0-9]/g, ''); return t.length >= 2 && R.includes(t); });
    if (!vs.length) return null;
    const x0 = Math.min(...vs.map(w => w.x)), y0 = Math.min(...vs.map(w => w.y)), x1 = Math.max(...vs.map(w => w.x + w.w)), y1 = Math.max(...vs.map(w => w.y + w.h)), hh = y1 - y0;
    return { left: x0 - hh * .5, top: y0 - hh * .3, width: x1 - x0 + hh, height: hh * 1.6 };
  }

  // ---------- kódmezők ----------
  // A dobozok feliratai egy menetben: mindegyik kivágva, „kifordítva” (a dobozon kívüli világos háttér fehér, a
  // doboz fehér, a benne lévő világos betű fekete), egymás alá rakva, egy képként olvasva.
  async function labelBoxes(Z, canvas, boxes) {
    if (!boxes || !boxes.length) return [];
    const SH = 56, GAP = 44, M = 30, src = canvas.getContext('2d', { willReadFrequently: true });
    const items = boxes.map(b => ({ b, w: Math.max(20, Math.round(b.w * SH / b.h)) }));
    const c = document.createElement('canvas'); c.width = Math.max(...items.map(i => i.w)) + M * 2; c.height = items.length * (SH + GAP) + GAP;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    const t = document.createElement('canvas'), tg = t.getContext('2d', { willReadFrequently: true });
    items.forEach((it, i) => {
      const { b } = it, x0 = Math.max(0, b.x), y0 = Math.max(0, b.y), w = Math.min(canvas.width - x0, b.w), h = Math.min(canvas.height - y0, b.h);
      const im = src.getImageData(x0, y0, w, h), d = im.data, n = w * h, light = new Uint8Array(n);
      for (let j = 0; j < n; j++) light[j] = d[j * 4] > 150 ? 1 : 0;
      // a kivágás széléről elérhető világos képpont: háttér (a dobozon kívül)
      const st = [];
      for (let x = 0; x < w; x++) { st.push(x, (h - 1) * w + x); }
      for (let y = 0; y < h; y++) { st.push(y * w, y * w + w - 1); }
      while (st.length) { const j = st.pop(); if (light[j] !== 1) continue; light[j] = 2; const x = j % w; if (x > 0) st.push(j - 1); if (x < w - 1) st.push(j + 1); if (j >= w) st.push(j - w); if (j < n - w) st.push(j + w); }
      for (let j = 0; j < n; j++) { const o = light[j] === 1 ? 0 : 255; d[j * 4] = d[j * 4 + 1] = d[j * 4 + 2] = o; }
      t.width = w; t.height = h; tg.putImageData(im, 0, 0);
      g.drawImage(t, 0, 0, w, h, M, GAP + i * (SH + GAP), it.w, SH);
    });
    await Z.setParameters({ tessedit_pageseg_mode: '6', tessedit_char_whitelist: 'ABDEFGHIJKPQRSV0123456789.,()' });
    let words;
    try { const { data } = await Z.recognize(c, {}, { tsv: true }); words = parseTsv(data.tsv || '').words; }
    finally { await Z.setParameters({ tessedit_pageseg_mode: '3', tessedit_char_whitelist: '' }); }
    const lab = items.map(() => []);
    for (const w of words) { const i = Math.floor((w.y + w.h / 2 - GAP / 2) / (SH + GAP)); if (lab[i]) lab[i].push(w); }
    return items.map((it, i) => ({ ...it.b, label: lab[i].sort((p, q) => p.x - q.x).map(w => w.t).join('').toUpperCase().replace(/[()\s]/g, '').replace(/,/g, '.'), conf: lab[i].length ? Math.min(...lab[i].map(w => w.conf)) : 0 }));
  }
  // felirat → kód; a D és a 0 (D.1 / 0.1) összetéveszthető: D-nek csak a valódi D számít, a többit a hely adja (codeBoxes)
  const CODE_RE = [[/^A$/, 'A'], [/^B$/, 'B'], [/^E$/, 'E'], [/^R$/, 'R'], [/^D\.?([123])$/, 'D.'], [/^P\.?([1235])$/, 'P.'], [/^C\.?1?(\.?\d)?$/, 'C']];
  const COL = ['A', 'B', 'D.1', 'D.2', 'D.3', 'P.1'];
  function codeBoxes(lb) {
    for (const b of lb) for (const [re, c] of CODE_RE) { const m = b.label.match(re); if (m) { b.code = c.endsWith('.') ? c + m[1] : c; break; } }
    // az első oszlop (A, B, D.1, D.2, D.3, P.1 – mindkét forgalmi-változaton így): a felismert feliratú dobozhoz
    // képest a sortávolság alapján a többi is megkapja a kódját (a felirat-olvasás itt gyakran téved: D.1 → „DA”)
    const ref = lb.filter(b => COL.includes(b.code) && b.conf > 50).sort((p, q) => q.conf - p.conf)[0];
    // (a referencia magassága is legyen a szokásos – egy összeolvadt dupla doboz nem jó kiindulópont)
    if (ref) {
      const hs = lb.map(b => b.h).sort((p, q) => p - q), mh = hs[hs.length >> 1];
      const col = lb.filter(b => Math.abs(b.x - ref.x) < mh * .6 && b.h > mh * .7 && b.h < mh * 1.4).sort((p, q) => p.y - q.y);
      const gaps = col.slice(1).map((b, i) => b.y - col[i].y).filter(g => g > mh * .9 && g < mh * 1.7).sort((p, q) => p - q);
      const pitch = gaps.length ? gaps[gaps.length >> 1] : mh * 1.2, k0 = COL.indexOf(ref.code);
      for (const b of col) {
        const k = k0 + Math.round((b.y - ref.y) / pitch);
        if (k >= 0 && k < COL.length && Math.abs(b.y - ref.y - (k - k0) * pitch) < pitch * .3) { b.code = COL[k]; b.conf = Math.max(b.conf, 1); }
        else if (COL.includes(b.code)) b.code = null;
      }
      // az oszlopon kívül nincs A, B, D.x, P.1 (a lenti 0.1, 0.2 dobozt a D-vel lehet összetéveszteni)
      for (const b of lb) if (!col.includes(b) && COL.includes(b.code)) b.code = null;
    }
    const out = {}, pick = c => lb.filter(b => b.code === c).sort((p, q) => q.conf - p.conf || p.y - q.y)[0];
    for (const k of [...COL, 'P.2', 'P.3', 'E', 'R']) out[k] = pick(k);
    return out;
  }
  const BOX_FIELD = { plate: ['A', 6.5], year: ['B', 6.2], make: ['D.1', 12], model: ['D.3', 12], ccm: ['P.1', 6], kw: ['P.2', 5.5], fuel: ['P.3', 7], vin: ['E', 15], color: ['R', 8] };
  // az érték helye: a doboztól jobbra, a sor következő (felismert) dobozáig. Az érték nincs mindig a doboz
  // közepénél (a nyomtató dokumentumonként máshová illeszt), ezért a doboz körüli sávban megkeressük a hozzá
  // legközelebbi szövegsort (a sötét képpontok soronkénti száma alapján).
  function boxValueRect(canvas, b, lb, maxW) {
    const cy = b.y + b.h / 2, left = b.x + b.w + b.h * .12;
    let right = Math.min(canvas.width, left + b.h * maxW);
    for (const o of lb) if (o !== b && o.code && o.x > b.x + b.w * .5 && Math.abs(o.y + o.h / 2 - cy) < b.h * .6) right = Math.min(right, o.x - b.h * .1);
    const others = lb.filter(o => o !== b && o.code);
    const width = Math.max(b.h, right - left), def = { left, top: cy - b.h * .6, width, height: b.h * 1.2 };
    const y0 = Math.max(0, Math.round(cy - b.h * 1.15)), y1 = Math.min(canvas.height, Math.round(cy + b.h * 1.15)), x0 = Math.round(left), w = Math.round(Math.min(width, canvas.width - x0));
    if (w < 4 || y1 - y0 < 4) return def;
    const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(x0, y0, w, y1 - y0).data, hist = new Float64Array(256), n = d.length / 4;
    for (let j = 0; j < n; j++) hist[d[j * 4]]++;
    const th = otsu(hist, n), cnt = [];
    // a sávba eső többi doboz nem szöveg
    const skip = new Uint8Array(w * (y1 - y0));
    for (const o of others) for (let y = Math.max(0, o.y - 2 - y0); y < Math.min(y1 - y0, o.y + o.h + 2 - y0); y++) for (let x = Math.max(0, o.x - 2 - x0); x < Math.min(w, o.x + o.w + 2 - x0); x++) skip[y * w + x] = 1;
    for (let y = 0; y < y1 - y0; y++) { let c = 0; for (let x = 0; x < w; x++) if (!skip[y * w + x] && d[(y * w + x) * 4] <= th) c++; cnt.push(c); }
    const mx = Math.max(...cnt); if (mx < 3) return def;
    const runs = []; let st = -1;
    cnt.forEach((c, y) => { const on = c > mx * .2; if (on && st < 0) st = y; if ((!on || y === cnt.length - 1) && st >= 0) { runs.push([st, on ? y : y - 1]); st = -1; } });
    // az ékezet (rövid darab közvetlenül a sor fölött) a sorhoz tartozik; két teljes sor, ill. a sáv szélén elvágott
    // sordarab nem vonható össze
    for (let i = runs.length - 1; i > 0; i--) {
      const a = runs[i - 1], c = runs[i];
      if (c[0] - a[1] < b.h * .15 && Math.min(a[1] - a[0], c[1] - c[0]) < b.h * .3 && a[0] > 1 && c[1] < cnt.length - 2) { a[1] = c[1]; runs.splice(i, 1); }
    }
    const c0 = cy - y0, best = runs.filter(r => r[1] - r[0] >= b.h * .25).sort((p, q) => Math.abs((p[0] + p[1]) / 2 - c0) - Math.abs((q[0] + q[1]) / 2 - c0))[0];
    if (!best) return def;
    const rh = best[1] - best[0] + 1;
    return { left, top: y0 + best[0] - rh * .3, width, height: rh * 1.6 };
  }
  function otsu(hist, n) {
    let sum = 0; for (let t = 0; t < 256; t++) sum += t * hist[t];
    let wB = 0, sB = 0, best = 0, th = 128;
    for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, bv = wB * wF * (mB - mF) ** 2; if (bv > best) { best = bv; th = t; } }
    return th;
  }

  // a fő függvény: kép → mezők
  async function read(file, opt = {}) {
    onProg = opt.onProgress || null;
    try {
      onProg && onProg('Kép előkészítése', 0);
      const canvas = file instanceof HTMLCanvasElement ? file : await toCanvas(file);
      const size = { w: canvas.width, h: canvas.height };
      const W = await getWorker(), Z = await getWorker(ZLANG);
      await W.setParameters({ tessedit_pageseg_mode: opt.psm || '3', user_defined_dpi: '300', preserve_interword_spaces: '0' });
      const { data } = await W.recognize(canvas, {}, { text: true, tsv: true });
      const P = parseTsv(data.tsv || '');
      onProg && onProg('Kódmezők keresése', 0);
      const lb = await labelBoxes(Z, canvas, canvas.boxes), CB = codeBoxes(lb);
      const fields = {}, ctx = {}, tpl = opt.template || tplGet();
      for (const f of FIELDS) {
        const ex = (s, scan) => X[f.kind === 'date' ? 'date' : f.kind](s, ctx, scan);
        let hit = null;
        // 1. a kódmező (pl. „E”) melletti terület, felnagyítva, egysoros módban
        const bf = BOX_FIELD[f.k], cb = bf && CB[bf[0]];
        if (cb) {
          // több változatban olvassuk (fekete-fehér / szürke, kétféle nagyítás), és a gyakoribb érték nyer; ha az
          // első kettő egyezik, a többi elmarad
          const rect = boxValueRect(canvas, cb, lb, bf[1]), votes = new Map();
          // a szöveges mezőket (ZÖLD, Gázolaj …) a magyar modell olvassa jobban, a kódszerűeket az angol
          const txtKind = ['make', 'model', 'fuel', 'color'].includes(f.kind), A = txtKind ? W : Z, B = txtKind ? Z : W;
          for (const [M, bin, zh] of [[A, true, 60], [A, false, 60], [B, true, 60], [A, true, 90], [A, false, 40], [B, false, 60]]) {
            const txt = await readZone(M, canvas, f, rect, size, bin, zh), r = ex(txt);
            if (opt.debug) opt.debug.push([f.k + (M === W ? '/hun' : '/eng') + (bin ? '/bin' : '/gray') + zh + ' ' + bf[0], txt, r && r.v]);
            if (r) { const key = JSON.stringify(r.v), e = votes.get(key) || { r, txt, n: 0, a: 0 }; e.n++; if (M === A) e.a++; votes.set(key, e); }
            if (votes.size === 1 && [...votes.values()][0].n >= 2 && !r?.unsure) break;
          }
          // a több szavazat nyer; döntetlennél a mezőhöz illő modell olvasata, az évjáratnál a VIN modellévével
          // összeférő (a 10. karakter: pl. K = 2019)
          const vy = f.k === 'year' ? vinYear(ctx.vin) : null, fits = r => !vy ? 0 : vy.includes(+r.v.y) ? 2 : vy.includes(+r.v.y + 1) || vy.includes(+r.v.y - 1) ? 1 : 0;
          const vs = [...votes.values()].sort((p, q) => (p.r.unsure ? 1 : 0) - (q.r.unsure ? 1 : 0) || fits(q.r) - fits(p.r) || q.n - p.n || q.a - p.a);
          // számnál a csonka olvasat (9 a 96 helyett) nem nyerhet: ha az egyik a másik eleje, a hosszabb
          if ((f.kind === 'kw' || f.kind === 'ccm') && vs.length > 1) vs.sort((p, q) => (q.r.v.startsWith(p.r.v) ? 1 : 0) - (p.r.v.startsWith(q.r.v) ? 1 : 0) || q.n - p.n);
          if (vs.length) {
            hit = { ...vs[0].r, src: 'kódmező (' + bf[0] + ')', text: vs[0].txt, box: clampR(rect, size) };
            if (vs.length > 1 && (f.kind === 'vin' || f.kind === 'plate' || f.kind === 'date')) hit.alt = vs[1].r.v;
          }
        }
        // 2. sablon szerinti terület
        if (!hit && tpl[f.k]) {
          const rect = zoneRect(tpl[f.k], f, P, size);
          if (rect) { const txt = await readZone(Z, canvas, f, rect, size); const r = ex(txt); if (r) hit = { ...r, src: 'sablon (' + rect.by + ')', text: txt, box: clampR(rect, size) }; }
        }
        // 3. a felirat mellől
        if (!hit) for (const a of anchors(f, P)) {
          for (const g of regionTexts(a, P, size)) { const r = ex(g.text); if (r) { hit = { ...r, src: 'felirat', text: g.text, ws: g.ws, anchor: a.w }; break; } }
          if (hit) break;
        }
        // 4. az egész szövegben (csak az egyértelmű formájú mezőknél)
        if (!hit && !f.noScan) {
          if (f.k === 'year') {
            const ds = P.lines.map(l => ({ r: X.date(l.text), l })).filter(x => x.r).sort((p, q) => (p.r.v.y + p.r.v.m + p.r.v.d).localeCompare(q.r.v.y + q.r.v.m + q.r.v.d));
            if (ds.length) hit = { ...ds[0].r, src: 'keresés (legkorábbi dátum)', text: ds[0].l.text, ws: ds[0].l.words };
          } else for (const l of P.lines) {
            const r = ex(l.text, true);
            if (r && !(f.k === 'plate' && ctx.vin && nrm(l.text).replace(/[^A-Z0-9]/g, '').includes(ctx.vin.slice(0, 8)))) { hit = { ...r, src: 'keresés', text: l.text, ws: l.words }; break; }
          }
        }
        // a gyártmány az alvázszám gyártókódjából, ha a D.1 sehogy sem olvasható
        if (!hit && f.k === 'make' && makeFromVin(ctx.vin)) hit = { v: makeFromVin(ctx.vin), raw: ctx.vin.slice(0, 3), src: 'alvázszámból (' + ctx.vin.slice(0, 3) + ')', text: ctx.vin };
        // 5. alvázszám, rendszám, dátum: még egyszer, felnagyítva, csak a megengedett karakterekkel
        if (hit && hit.ws && WL[f.kind] && (f.kind === 'vin' || f.kind === 'plate' || f.kind === 'date')) {
          const box = valueBox(hit.ws, hit.raw);
          if (box) {
            const txt = await readZone(Z, canvas, f, box, size), r = ex(txt);
            if (r) { if (JSON.stringify(r.v) !== JSON.stringify(hit.v)) hit.alt = hit.v; hit = { ...hit, ...r, text: txt, box: clampR(box, size), refined: true }; }
          }
        }
        if (hit && !hit.box && hit.ws) { const b = valueBox(hit.ws, hit.raw); if (b) hit.box = clampR(b, size); }
        if (hit) { delete hit.ws; fields[f.k] = hit; ctx[f.k] = hit.v; }
      }
      return { fields, P, size, canvas, boxes: lb, text: data.text || '' };
    } finally { onProg = null; }
  }

  // sablon-terület mentése a forgalmi-teszt oldalról: box = {x,y,w,h} képpontban
  function learnZone(res, k, box) {
    const f = FIELDS.find(f => f.k === k), z = { page: [box.x / res.size.w, box.y / res.size.h, box.w / res.size.w, box.h / res.size.h].map(v => +v.toFixed(4)) };
    // a legközelebbi felirat (a terület bal-felső sarkához) – ehhez viszonyítva a hely másik másolaton is megtalálható
    const as = anchors(f, res.P).map(a => ({ a, d: Math.hypot(box.x - a.w.x, box.y - a.w.y) })).sort((p, q) => p.d - q.d);
    if (as.length && as[0].d < res.size.w * .4) {
      const w = as[0].a.w, u = w.h;
      z.rel = { a: clean(w.t).replace(/[^A-Z0-9]/g, ''), dx: +((box.x - w.x) / u).toFixed(3), dy: +((box.y - w.y) / u).toFixed(3), w: +(box.w / u).toFixed(3), h: +(box.h / u).toFixed(3) };
    }
    const t = tplGet(); t[k] = z; tplSet(t);
    return z;
  }
  async function readOne(res, k) {
    const f = FIELDS.find(f => f.k === k), z = tplGet()[k]; if (!z) return null;
    const rect = zoneRect(z, f, res.P, res.size); if (!rect) return null;
    const ctx = Object.fromEntries(Object.entries(res.fields).map(([kk, v]) => [kk, v.v]));
    const txt = await readZone(await getWorker(ZLANG), res.canvas, f, rect, res.size);
    const r = X[f.kind === 'date' ? 'date' : f.kind](txt, ctx);
    return { text: txt, box: clampR(rect, res.size), hit: r ? { ...r, src: 'sablon (' + rect.by + ')', text: txt, box: clampR(rect, res.size) } : null };
  }

  window.Forgalmi = { DBG, prep: toCanvas, setLang: l => { LANG = l; }, FIELDS, read, done, learnZone, readOne, tplGet, tplSet, TPL_KEY, LIB, extract: X };
})();
