// Forgalmi engedély kiolvasása a készüléken (Tesseract.js, WebAssembly): a kép NEM hagyja el az eszközt,
// semmilyen külső szolgáltatóhoz nem kerül. Csak a jármű adatait keressük ki; az üzembentartó nevét,
// címét (C.1.x) nem olvassuk ki és nem tároljuk.
// Menet: előfeldolgozás (szürkeárnyalat, kontraszt, méretezés) → teljes OCR szódobozokkal → mezőnként
// a felirat (EU-kód, pl. „E”, „P.2”, vagy a magyar felirat) mellett / alatt keressük az értéket, és
// formai szabályokkal ellenőrizzük (VIN 17 karakter, rendszám-minta, dátum…) → ha van sablon (a
// forgalmi-teszt.html-ben a mezők helyét bejelölve), a sablon szerinti kis területeket külön, szűkített
// karakterkészlettel is kiolvassuk, és az nyer.
(() => {
  const LIB = 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js';
  const TPL_KEY = 'auto26-ocr-tpl';
  // az oldalt a magyar modell olvassa (feliratok); a kódszerű értékeket (VIN, rendszám, dátum, sablon-területek)
  // az angol: a teszteken a magyar modell a VIN-ben a 8-ast S-nek olvasta, az angol hibátlan volt
  let LANG = 'hun'; const ZLANG = 'eng';
  // ékezet nélküli nagybetűs alak az összehasonlításhoz
  const nrm = s => String(s ?? '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const clean = s => nrm(s).replace(/[^A-Z0-9.]/g, '');

  const FIELDS = [
    { k: 'vin', label: 'Alvázszám', codes: ['E'], cap: ['ALVAZSZAM', 'ALVAZ'], kind: 'vin' },
    { k: 'plate', label: 'Rendszám', codes: ['A'], cap: ['RENDSZAM', 'FORGALMI RENDSZAM'], kind: 'plate' },
    { k: 'year', label: 'Első forgalomba helyezés', codes: ['B'], cap: ['FORGALOMBA', 'HELYEZES', 'ELSO'], kind: 'date' },
    { k: 'make', label: 'Gyártmány', codes: ['D.1'], cap: ['GYARTMANY'], kind: 'make' },
    { k: 'model', label: 'Típus / kereskedelmi név', codes: ['D.3', 'D.2'], cap: ['KERESKEDELMI', 'TIPUS'], kind: 'model' },
    { k: 'ccm', label: 'Hengerűrtartalom', codes: ['P.1'], cap: ['HENGERURTARTALOM', 'HENGERUR'], kind: 'ccm' },
    { k: 'kw', label: 'Teljesítmény', codes: ['P.2'], cap: ['TELJESITMENY'], kind: 'kw' },
    { k: 'fuel', label: 'Üzemanyag', codes: ['P.3'], cap: ['HAJTOANYAG', 'UZEMANYAG'], kind: 'fuel' },
    { k: 'color', label: 'Szín', codes: ['R'], cap: ['SZIN', 'SZINE'], kind: 'color', noScan: true },
    { k: 'mot_valid', label: 'Műszaki érvényesség', codes: [], cap: ['ERVENYESSEG', 'MUSZAKI'], kind: 'date', noScan: true }
  ];
  const WL = {   // szűkített karakterkészlet a sablon szerinti területek olvasásához
    vin: 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789',
    plate: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789- ',
    date: '0123456789.-/ ',
    kw: '0123456789,. kKW', ccm: '0123456789 cm3'
  };

  // ---------- értékfelismerők: szövegből → { v, raw } vagy null ----------
  const DIG = { O: '0', Q: '0', D: '0', I: '1', L: '1', S: '5', B: '8', Z: '2', G: '6' };
  const LET = { 0: 'O', 1: 'I', 5: 'S', 8: 'B', 2: 'Z', 6: 'G' };
  const X = {
    vin(s) {
      // az OCR a VIN-t szétvághatja: egymás melletti darabokat is összefűzünk
      const parts = nrm(s).split(/[\s|]+/).map(p => p.replace(/[^A-Z0-9]/g, '')).filter(Boolean);
      for (let i = 0; i < parts.length; i++) {
        let acc = '';
        for (let j = i; j < parts.length && acc.length < 17; j++) {
          acc += parts[j];
          if (acc.length === 17) {
            const v = acc.replace(/[OQ]/g, '0').replace(/I/g, '1');
            if (/^[A-HJ-NPR-Z0-9]{17}$/.test(v) && /\d/.test(v) && /[A-Z]/.test(v) && (v.match(/\d/g) || []).length >= 4) return { v, raw: acc };
          }
        }
      }
      return null;
    },
    plate(s) {
      const t = ' ' + nrm(s).replace(/[^A-Z0-9 \-–]/g, ' ') + ' ';
      // új (2022-től): AA BC-123; régi: ABC-123
      const fixL = x => x.replace(/[0-9]/g, c => LET[c] || c), fixD = x => x.replace(/[A-Z]/g, c => DIG[c] || c);
      let m = t.match(/[^A-Z0-9]([A-Z0-9]{2})\s?([A-Z0-9]{2})\s?[-–]?\s?([0-9OQDILSBZG]{3})(?![A-Z0-9])/);
      if (m && /^[A-Z]{4}$/.test(fixL(m[1] + m[2])) && (m[1] + m[2]).replace(/[^A-Z]/g, '').length >= 3 && /^\d{3}$/.test(fixD(m[3]))) {
        return { v: `${fixL(m[1])} ${fixL(m[2])}-${fixD(m[3])}`, raw: m[0].trim() };
      }
      m = t.match(/[^A-Z0-9]([A-Z0-9]{3})\s?[-–]?\s?([0-9OQDILSBZG]{3})(?![A-Z0-9])/);
      if (m && m[1].replace(/[^A-Z]/g, '').length >= 2 && /^[A-Z]{3}$/.test(fixL(m[1])) && /^\d{3}$/.test(fixD(m[2]))) return { v: `${fixL(m[1])}-${fixD(m[2])}`, raw: m[0].trim() };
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
      return null;
    },
    color(s) {
      const t = ' ' + nrm(s).replace(/[^A-Z]/g, ' ') + ' ';
      const R = [['FEHER', 'Fehér'], ['FEKETE', 'Fekete'], ['SZURKE', 'Szürke'], ['EZUST', 'Ezüst'], ['KEK', 'Kék'], ['PIROS', 'Piros'], ['VOROS', 'Piros'], ['BORDO', 'Bordó'],
        ['ZOLD', 'Zöld'], ['BARNA', 'Barna'], ['BEZS', 'Bézs'], ['SARGA', 'Sárga'], ['NARANCS', 'Narancs'], ['LILA', 'Lila'], ['ARANY', 'Arany']];
      for (const [w, v] of R) if (new RegExp(' ' + w).test(t)) return { v, raw: w };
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
    model(s, f) {
      const mk = (window.MAKES || []).find(m => m[0] === f.make);
      if (!mk) return null;
      const t = ' ' + nrm(s).replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ') + ' ';
      let best = null;
      for (const name of mk[2]) {
        const n = nrm(name).replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
        if (n === 'EGYEB' || n.length < 2) continue;
        if (t.includes(' ' + n + ' ') && (!best || n.length > best.n.length)) best = { v: name, n };
      }
      if (best) return { v: best.v, raw: best.n };
      // BMW: 320D → 3-AS SOROZAT; Mercedes: C 220 → C-OSZTÁLY
      let m;
      if (/^BMW/.test(f.make) && (m = t.match(/ ([1-8])\d\d[A-Z]{0,2} /))) { const v = mk[2].find(x => x.startsWith(m[1] + '-')); if (v) return { v, raw: m[0].trim() }; }
      if (/^MERCEDES/.test(f.make) && (m = t.match(/ ([A-Z]{1,3}) ?\d{3}/))) { const v = mk[2].find(x => nrm(x) === m[1] + '-OSZTALY' || nrm(x) === m[1]); if (v) return { v, raw: m[0].trim() }; }
      return null;
    }
  };

  // ---------- kép előkészítése ----------
  async function toCanvas(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch { bmp = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('A képet nem sikerült megnyitni')); i.src = URL.createObjectURL(file); }); }
    const w0 = bmp.width || bmp.naturalWidth, h0 = bmp.height || bmp.naturalHeight, L = Math.max(w0, h0);
    const k = L > 3200 ? 3200 / L : L < 1800 ? 1800 / L : 1;
    const c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, c.width, c.height);
    // szürkeárnyalat + kontraszt-nyújtás (1–99. percentilis)
    const im = g.getImageData(0, 0, c.width, c.height), d = im.data, hist = new Uint32Array(256), n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) { const y = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0; d[i] = y; hist[y]++; }
    let lo = 0, hi = 255, acc = 0;
    for (; lo < 255 && (acc += hist[lo]) < n * .01; lo++);
    acc = 0; for (; hi > 0 && (acc += hist[hi]) < n * .01; hi--);
    const span = Math.max(1, hi - lo);
    for (let i = 0; i < d.length; i += 4) { const y = Math.max(0, Math.min(255, (d[i] - lo) * 255 / span)); d[i] = d[i + 1] = d[i + 2] = y; }
    g.putImageData(im, 0, 0);
    return c;
  }

  // ---------- Tesseract ----------
  const workers = {};
  const loadLib = () => window.Tesseract ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = LIB; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('Az olvasóprogramot nem sikerült letölteni (nincs internet?)')); }; document.head.append(s);
  });
  const STAT = { 'loading tesseract core': 'Olvasóprogram betöltése', 'loading language traineddata': 'Nyelvi adatok betöltése', 'initializing api': 'Indítás', 'recognizing text': 'Szöveg felismerése' };
  let onProg = null;
  async function getWorker(lang = LANG) {
    if (!workers[lang]) workers[lang] = (async () => { await loadLib(); return Tesseract.createWorker(lang, 1, { logger: m => onProg && onProg(STAT[m.status] || m.status, m.progress) }); })();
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
    for (const w of P.words) {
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
  async function readZone(W, canvas, f, rect, size) {
    const r = clampR(rect, size), k = Math.max(1, Math.min(4, 110 / r.height)), pad = 16;
    const c = document.createElement('canvas'); c.width = Math.round(r.width * k) + pad * 2; c.height = Math.round(r.height * k) + pad * 2;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high';
    g.drawImage(canvas, r.left, r.top, r.width, r.height, pad, pad, c.width - pad * 2, c.height - pad * 2);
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

  // a fő függvény: kép → mezők
  async function read(file, opt = {}) {
    onProg = opt.onProgress || null;
    try {
      onProg && onProg('Kép előkészítése', 0);
      const canvas = file instanceof HTMLCanvasElement ? file : await toCanvas(file);
      const size = { w: canvas.width, h: canvas.height };
      const W = await getWorker(), Z = await getWorker(ZLANG);
      await W.setParameters({ tessedit_pageseg_mode: '3', user_defined_dpi: '300', preserve_interword_spaces: '0' });
      const { data } = await W.recognize(canvas, {}, { text: true, tsv: true });
      const P = parseTsv(data.tsv || '');
      const fields = {}, ctx = {}, tpl = opt.template || tplGet();
      for (const f of FIELDS) {
        const ex = (s, scan) => X[f.kind === 'date' ? 'date' : f.kind](s, ctx, scan);
        let hit = null;
        // 1. sablon szerinti terület
        if (tpl[f.k]) {
          const rect = zoneRect(tpl[f.k], f, P, size);
          if (rect) { const txt = await readZone(Z, canvas, f, rect, size); const r = ex(txt); if (r) hit = { ...r, src: 'sablon (' + rect.by + ')', text: txt, box: clampR(rect, size) }; }
        }
        // 2. a felirat mellől
        if (!hit) for (const a of anchors(f, P)) {
          for (const g of regionTexts(a, P, size)) { const r = ex(g.text); if (r) { hit = { ...r, src: 'felirat', text: g.text, ws: g.ws, anchor: a.w }; break; } }
          if (hit) break;
        }
        // 3. az egész szövegben (csak az egyértelmű formájú mezőknél)
        if (!hit && !f.noScan) {
          if (f.k === 'year') {
            const ds = P.lines.map(l => ({ r: X.date(l.text), l })).filter(x => x.r).sort((p, q) => (p.r.v.y + p.r.v.m + p.r.v.d).localeCompare(q.r.v.y + q.r.v.m + q.r.v.d));
            if (ds.length) hit = { ...ds[0].r, src: 'keresés (legkorábbi dátum)', text: ds[0].l.text, ws: ds[0].l.words };
          } else for (const l of P.lines) {
            const r = ex(l.text, true);
            if (r && !(f.k === 'plate' && ctx.vin && nrm(l.text).replace(/[^A-Z0-9]/g, '').includes(ctx.vin.slice(0, 8)))) { hit = { ...r, src: 'keresés', text: l.text, ws: l.words }; break; }
          }
        }
        // 4. alvázszám, rendszám, dátum: még egyszer, felnagyítva, csak a megengedett karakterekkel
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
      return { fields, P, size, canvas, text: data.text || '' };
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

  window.Forgalmi = { setLang: l => { LANG = l; }, FIELDS, read, done, learnZone, readOne, tplGet, tplSet, TPL_KEY, LIB, extract: X };
})();
