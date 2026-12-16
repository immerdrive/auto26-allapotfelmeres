/* VehicleBuddy – fotókorrekciós motor (f-auto, f-szerk). Tiszta függvények, DOM és hálózat nélkül (böngészőben és node-ban is fut).
   Nem romboló: az eredeti kép sosem változik, csak paraméterek vannak; a végső kép a paraméterekből renderelődik.
   Rétegek: automatikus normalizálás (képenként, a képből számolt) + hangulat (csoportonként, kis eltolások) + a kép saját eltolása.
   A hangulat eltolás, nem abszolút érték: így a belső és a napsütötte külső kép is jó marad ugyanazzal a hangulattal. */
(function (root) {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const toLin = x => x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  const toEnc = l => l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055;
  const luma = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

  const TARGET = 0.46;      // a kép mediánjának célfényessége (sRGB-kódolt, 0–1)
  const EV_LIM = 1.5;       // az automatikus expozíció-korrekció korlátja (± EV)
  const WB_LIM = [0.9, 1.12];
  const RANGES = { ev: [-2, 2], contrast: [-1, 1], temp: [-1, 1], sat: [-1, 1] };

  const emptyLook = () => ({ ev: 0, contrast: 0, temp: 0, sat: 0 });
  const cleanLook = l => { const o = emptyLook(); for (const k in o) if (l && isFinite(l[k])) o[k] = clamp(+l[k], RANGES[k][0], RANGES[k][1]); return o; };

  // A kép jellemzői (percentilisek, középtónusok átlagszíne). A data: RGBA, célszerűen kicsinyített (~400 px) kép.
  function stats(data) {
    const hist = new Uint32Array(256); let n = 0, sr = 0, sg = 0, sb = 0, m = 0;
    for (let i = 0; i < data.length; i += 4) {
      const y = luma(data[i], data[i + 1], data[i + 2]);
      hist[Math.min(255, Math.round(y * 255))]++; n++;
      if (y > 0.15 && y < 0.85) { sr += data[i]; sg += data[i + 1]; sb += data[i + 2]; m++; }
    }
    const pct = p => { let c = 0; const t = n * p; for (let i = 0; i < 256; i++) { c += hist[i]; if (c >= t) return i / 255; } return 1; };
    return { n, p1: pct(0.01), p50: pct(0.5), p99: pct(0.99), mid: m ? [sr / m, sg / m, sb / m] : [128, 128, 128], midShare: n ? m / n : 0 };
  }

  // Automatikus normalizálás a kép jellemzőiből: expozíció a célmediánra, óvatos szürke-világ fehéregyensúly, fekete pont.
  function autoParams(st) {
    const medLin = toLin(clamp(st.p50, 0.02, 0.98));
    let ev = Math.log2(toLin(TARGET) / medLin) * 0.8;
    const evMax = Math.max(0, Math.log2(toLin(0.985) / toLin(Math.max(st.p99, 0.05)))) + 0.25; // ne égjen ki a kép
    ev = clamp(Math.min(ev, evMax), -EV_LIM, EV_LIM);
    // Fehéregyensúly: csak gyenge, színtelen jelenetnél bízunk benne (egy piros autó ne legyen kékesre „javítva”).
    const [r, g, b] = st.mid, mx = Math.max(r, g, b, 1), mn = Math.min(r, g, b), chroma = (mx - mn) / mx;
    const strength = 0.5 * (1 - Math.min(1, chroma / 0.35));
    const avg = (r + g + b) / 3;
    const gains = [r, g, b].map(c => clamp(1 + (avg / Math.max(c, 1) - 1) * strength, WB_LIM[0], WB_LIM[1]));
    const bp = clamp(st.p1 - 0.01, 0, 0.1) * 0.8;
    return { ev, gains, bp };
  }

  // Rétegek összeadása: auto + csoport-hangulat + a kép saját eltolása.
  function compose(auto, look, own) {
    const a = auto || { ev: 0, gains: [1, 1, 1], bp: 0 }, l = cleanLook(look), o = cleanLook(own);
    const temp = clamp(l.temp + o.temp, -1.5, 1.5);
    return {
      ev: a.ev + l.ev + o.ev,
      contrast: clamp(l.contrast + o.contrast, -1, 1),
      sat: clamp(l.sat + o.sat, -1, 1),
      bp: a.bp,
      gains: [a.gains[0] * (1 + 0.15 * temp), a.gains[1], a.gains[2] * (1 - 0.15 * temp)],
    };
  }

  // Csatornánkénti 256 elemű keresőtábla (expozíció, fehéregyensúly, fekete pont, kontraszt).
  function buildLuts(p) {
    const luts = [new Uint8ClampedArray(256), new Uint8ClampedArray(256), new Uint8ClampedArray(256)], k = Math.pow(2, p.ev);
    for (let c = 0; c < 3; c++) for (let v = 0; v < 256; v++) {
      let x = toEnc(clamp(toLin(v / 255) * k * p.gains[c], 0, 1));
      x = clamp((x - p.bp) / (1 - p.bp), 0, 1);
      if (p.contrast) { const s = x * x * (3 - 2 * x); x = clamp(x + p.contrast * (s - x), 0, 1); }
      luts[c][v] = Math.round(x * 255);
    }
    return luts;
  }

  // A paraméterek alkalmazása az RGBA-adatra (helyben).
  function apply(data, p) {
    const [lr, lg, lb] = buildLuts(p), sat = 1 + p.sat;
    for (let i = 0; i < data.length; i += 4) {
      let r = lr[data[i]], g = lg[data[i + 1]], b = lb[data[i + 2]];
      if (p.sat) { const y = 0.2126 * r + 0.7152 * g + 0.0722 * b; r = y + (r - y) * sat; g = y + (g - y) * sat; b = y + (b - y) * sat; }
      data[i] = r; data[i + 1] = g; data[i + 2] = b; // a Uint8ClampedArray kerekít és vág
    }
    return data;
  }

  // Kiegyenesítés: a forgatott képet ekkora nagyítással kell kitölteni, hogy ne maradjon üres sarok (a képarány marad).
  function fitZoom(w, h, deg) {
    const t = Math.abs(deg) * Math.PI / 180;
    return Math.cos(t) + Math.sin(t) * Math.max(w / h, h / w);
  }

  // Emberi nyelvű összegzés az automatikus lépésről (átláthatóság: mit változtatott magától).
  function describeAuto(a) {
    const out = [];
    if (Math.abs(a.ev) >= 0.1) out.push((a.ev > 0 ? 'világosítva ' : 'sötétítve ') + Math.abs(a.ev).toFixed(1).replace('.', ',') + ' EV');
    const rb = a.gains[0] / a.gains[2];
    if (Math.abs(rb - 1) >= 0.03) out.push(rb > 1 ? 'melegebb színek' : 'hűvösebb színek');
    if (a.bp >= 0.01) out.push('mélyebb feketék');
    return out.length ? out.join(', ') : 'nem kellett változtatni';
  }

  const api = { stats, autoParams, compose, buildLuts, apply, fitZoom, describeAuto, emptyLook, cleanLook, RANGES, TARGET, luma };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FotoMotor = api;
})(typeof window !== 'undefined' ? window : globalThis);
