/* VehicleBuddy – fotócsoport-javaslat (f-auto). Tiszta függvények, DOM és hálózat nélkül (böngészőben és node-ban is fut).
   Külső / Belső / Részlet JAVASLAT három olcsó jelből: (1) EXIF (gyújtótávolság, vaku, tárgytávolság, idő), (2) a kép tartalma
   (ég a kép tetején, fényesség), (3) a környező képek (a fotós blokkokban dolgozik).
   FIGYELEM: a küszöbök szintetikus képeken és józan ésszel készültek, VALÓDI telepi fotókon még nincsenek hangolva.
   A javaslat sosem rak át magától: a felület csak felkínálja, a felhasználó fogadja el. */
(function (root) {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lum = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

  // ---------- EXIF (csak JPEG APP1), a fájl első ~128 KB-jából ----------
  function exifInfo(buf) {
    try {
      const v = new DataView(buf); if (v.byteLength < 12 || v.getUint16(0) !== 0xFFD8) return null;
      let o = 2;
      while (o + 4 < v.byteLength) {
        if (v.getUint8(o) !== 0xFF) return null;
        const m = v.getUint8(o + 1), len = v.getUint16(o + 2);
        if (m === 0xE1 && v.getUint32(o + 4) === 0x45786966) return readTiff(v, o + 10);
        if (m === 0xDA) return null;
        o += 2 + len;
      }
    } catch (e) { /* hibás EXIF: nincs adat */ }
    return null;
  }
  function readTiff(v, t) {
    const le = v.getUint16(t) === 0x4949, u16 = p => v.getUint16(p, le), u32 = p => v.getUint32(p, le);
    if (u16(t + 2) !== 42) return null;
    const out = { focal: null, focal35: null, flash: null, dist: null, time: null, fnum: null, exp: null };
    const rat = p => { const d = u32(p + 4); return d ? u32(p) / d : null; };
    const str = (p, n) => { let s = ''; for (let i = 0; i < n - 1; i++) s += String.fromCharCode(v.getUint8(p + i)); return s; };
    function ifd(off, fn) {
      const n = u16(t + off);
      for (let i = 0; i < n; i++) {
        const e = t + off + 2 + i * 12, tag = u16(e), type = u16(e + 2), cnt = u32(e + 4);
        const size = ({ 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1 })[type] || 1, vp = size * cnt > 4 ? t + u32(e + 8) : e + 8;
        fn(tag, type, cnt, vp);
      }
    }
    let exifOff = 0;
    ifd(u32(t + 4), (tag, type, cnt, vp) => { if (tag === 0x8769) exifOff = u32(vp); });
    if (exifOff) ifd(exifOff, (tag, type, cnt, vp) => {
      if (tag === 0x920A) out.focal = rat(vp);
      else if (tag === 0xA405) out.focal35 = u16(vp) || null;
      else if (tag === 0x9209) out.flash = !!(u16(vp) & 1);
      else if (tag === 0x9206) { const d = rat(vp); out.dist = d != null && isFinite(d) && d > 0 && d < 1e4 ? d : null; }
      else if (tag === 0x829D) out.fnum = rat(vp);
      else if (tag === 0x829A) out.exp = rat(vp);
      else if (tag === 0x9003 && type === 2) {
        const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(str(vp, cnt));
        if (m) out.time = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
      }
    });
    return out;
  }

  // ---------- a kép tartalma (RGBA, kicsinyített kép) ----------
  function features(data, w, h) {
    const bandEnd = Math.floor(h * 0.4); let sky = 0, bandN = 0, sat = 0, n = 0, topY = 0, botY = 0, topN = 0, botN = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2], l = lum(r, g, b), mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      sat += mx ? (mx - mn) / mx : 0; n++;
      if (y < bandEnd) { bandN++; topY += l; topN++;
        // kék ég, vagy fényes, színtelen (borult) ég
        if ((b > r + 12 && b >= g - 4 && l > 0.42) || (l > 0.78 && mx - mn < 26)) sky++; }
      else if (y > h * 0.6) { botY += l; botN++; }
    }
    return { sky: bandN ? sky / bandN : 0, sat: n ? sat / n : 0, top: topN ? topY / topN : 0, bot: botN ? botY / botN : 0 };
  }

  // ---------- egy kép javaslata ----------
  const NAMES = { ext: 'Külső', int: 'Belső', det: 'Részlet' };
  function suggestOne(f, ex, p50) {
    const sc = { ext: 0, int: 0, det: 0 }, why = { ext: [], int: [], det: [] };
    const add = (g, v, t) => { sc[g] += v; why[g].push(t); };
    const fl = ex && (ex.focal35 || null);
    if (f.sky >= 0.12) add('ext', 0.5, 'ég a kép tetején'); else if (f.sky >= 0.05) add('ext', 0.25, 'egy kis ég látszik');
    if (f.sky < 0.02) add('int', 0.3, 'nincs ég a képen');
    if (p50 != null && p50 < 0.33) add('int', 0.2, 'sötét kép');
    if (ex && ex.flash === true) add('int', 0.2, 'vakuval készült');
    if (fl && fl <= 30 && f.sky < 0.02) add('int', 0.1, 'nagylátószög, ég nélkül');
    if (fl && fl >= 20 && fl <= 45 && f.sky >= 0.05) add('ext', 0.1, 'normál látószög');
    if (fl && fl >= 70) add('det', 0.5, 'hosszú gyújtótávolság (' + Math.round(fl) + ' mm)'); else if (fl && fl >= 52) add('det', 0.3, 'hosszabb gyújtótávolság (' + Math.round(fl) + ' mm)');
    if (ex && ex.dist != null && ex.dist < 0.8) add('det', 0.4, 'közeli tárgy (' + ex.dist.toFixed(1).replace('.', ',') + ' m)');
    const order = Object.keys(sc).sort((a, b) => sc[b] - sc[a]), best = order[0], second = order[1];
    const margin = sc[best] - sc[second];
    // csak akkor javasol, ha van elég jel, és az első kellő előnnyel nyer
    if (sc[best] < 0.35 || margin < 0.15) return { group: null, conf: 0, why: [], scores: sc };
    // gyenge jel (pl. csak „nincs ég”) önmagában nem elég biztos: a környező képek felülírhatják
    const conf = clamp(margin + 0.3 * sc[best] + 0.2, 0, 1);
    return { group: best, conf: sc[best] < 0.5 ? Math.min(conf, 0.55) : conf, why: why[best], scores: sc };
  }

  // ---------- az egész sorozat: a környező képek simítják a bizonytalanokat ----------
  // items: [{ f, ex, p50, idx }]; a sorrend a készítési idő (ha van mindenhol), különben a betöltés sorrendje
  function suggestAll(items, opts) {
    const gap = (opts && opts.gapMs) || 90000, sure = (opts && opts.sure) || 0.6;
    const useTime = items.length > 1 && items.every(i => i.ex && i.ex.time != null);
    const ord = items.map((it, k) => k).sort((a, b) => useTime ? (items[a].ex.time - items[b].ex.time) || (items[a].idx - items[b].idx) : items[a].idx - items[b].idx);
    const res = items.map(it => suggestOne(it.f, it.ex, it.p50));
    const near = (a, b) => !useTime || Math.abs(items[a].ex.time - items[b].ex.time) <= gap;
    const out = res.map(r => ({ ...r, group: r.group, from: r.group ? 'kép' : null }));
    for (let pos = 0; pos < ord.length; pos++) {
      const k = ord[pos]; if (res[k].group && res[k].conf >= sure) continue;
      const pv = pos > 0 ? ord[pos - 1] : null, nx = pos < ord.length - 1 ? ord[pos + 1] : null;
      const pg = pv != null && near(pv, k) && res[pv].group && res[pv].conf >= sure ? res[pv].group : null;
      const ng = nx != null && near(k, nx) && res[nx].group && res[nx].conf >= sure ? res[nx].group : null;
      if (pg && pg === ng) out[k] = { group: pg, conf: 0.55, why: ['a környező képek ' + NAMES[pg].toLowerCase() + 'k'], scores: res[k].scores, from: 'környezet' };
    }
    return out;
  }

  const api = { exifInfo, features, suggestOne, suggestAll, NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FotoCsoport = api;
})(typeof window !== 'undefined' ? window : globalThis);
