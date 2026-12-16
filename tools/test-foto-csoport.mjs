// node tools/test-foto-csoport.mjs – a csoportjavaslat motorja, szintetikus képekkel és kézzel épített EXIF-fel
import { createRequire } from 'node:module';
const FC = createRequire(import.meta.url)('../web/foto-csoport.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('HIBA:', m); } };

// --- EXIF: minimális JPEG + APP1 (little endian), a kért mezőkkel
function exifJpeg(t) {
  const ent = []; // [tag, type, count, value(bytes)]
  const rat = (n, d) => { const b = new DataView(new ArrayBuffer(8)); b.setUint32(0, n, true); b.setUint32(4, d, true); return new Uint8Array(b.buffer); };
  const s16 = n => new Uint8Array([n & 255, n >> 8, 0, 0]);
  const date = new TextEncoder().encode(t.date + '\0');
  const exif = [];
  if (t.focal35) exif.push([0xA405, 3, 1, s16(t.focal35)]);
  if (t.flash != null) exif.push([0x9209, 3, 1, s16(t.flash ? 1 : 0)]);
  if (t.dist != null) exif.push([0x9206, 5, 1, rat(Math.round(t.dist * 100), 100)]);
  if (t.date) exif.push([0x9003, 2, date.length, date]);
  exif.sort((a, b) => a[0] - b[0]);
  const ifd0Len = 2 + 12 + 4, exifOff = 8 + ifd0Len, exifLen = 2 + exif.length * 12 + 4;
  let extra = exifOff + exifLen; const extraBytes = [];
  const buf = new Uint8Array(8 + ifd0Len + exifLen + 200), dv = new DataView(buf.buffer);
  buf.set([0x49, 0x49, 42, 0, 8, 0, 0, 0]);
  dv.setUint16(8, 1, true); dv.setUint16(10, 0x8769, true); dv.setUint16(12, 4, true); dv.setUint32(14, 1, true); dv.setUint32(18, exifOff, true); dv.setUint32(22, 0, true);
  dv.setUint16(exifOff, exif.length, true);
  exif.forEach(([tag, type, cnt, val], i) => {
    const e = exifOff + 2 + i * 12; dv.setUint16(e, tag, true); dv.setUint16(e + 2, type, true); dv.setUint32(e + 4, cnt, true);
    if (val.length <= 4) buf.set(val, e + 8); else { dv.setUint32(e + 8, extra, true); buf.set(val, extra); extra += val.length; }
  });
  const tiff = buf.slice(0, extra), len = 2 + 6 + tiff.length;
  const out = new Uint8Array(2 + 2 + 2 + 6 + tiff.length + 2);
  out.set([0xFF, 0xD8, 0xFF, 0xE1, len >> 8, len & 255, 0x45, 0x78, 0x69, 0x66, 0, 0]); out.set(tiff, 12); out.set([0xFF, 0xD9], 12 + tiff.length);
  return out.buffer;
}
let e = FC.exifInfo(exifJpeg({ focal35: 28, flash: true, dist: 2.5, date: '2026:12:16 10:30:05' }));
ok(e && e.focal35 === 28 && e.flash === true && Math.abs(e.dist - 2.5) < 1e-9 && e.time === Date.UTC(2026, 11, 16, 10, 30, 5), 'EXIF olvasás: ' + JSON.stringify(e));
e = FC.exifInfo(exifJpeg({ focal35: 85, flash: false }));
ok(e && e.focal35 === 85 && e.flash === false && e.time === null, 'EXIF részleges');
ok(FC.exifInfo(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).buffer) === null, 'nem JPEG → null');
ok(FC.exifInfo(new ArrayBuffer(3)) === null, 'túl rövid → null');

// --- képjellemzők: szintetikus 80×60 képek
function img(fn, w = 80, h = 60) { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b] = fn(x, y); const i = (y * w + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; } return { d, w, h }; }
const p50 = im => { const a = []; for (let i = 0; i < im.d.length; i += 4) a.push((0.2126 * im.d[i] + 0.7152 * im.d[i + 1] + 0.0722 * im.d[i + 2]) / 255); a.sort((x, y) => x - y); return a[a.length >> 1]; };
const outdoor = img((x, y) => y < 24 ? [120, 170, 230] : y < 40 ? [150, 150, 150] : [90, 90, 85]);      // kék ég, épület, aszfalt
const overcast = img((x, y) => y < 24 ? [225, 225, 228] : [110, 108, 100]);                              // borult ég
const indoor = img((x, y) => [60 + (x % 9), 55, 50 + (y % 7)]);                                           // sötét, ég nélkül
const dim = img((x, y) => [40, 38, 36]);
const feat = im => FC.features(im.d, im.w, im.h);
ok(feat(outdoor).sky > 0.8, 'kék ég: ' + feat(outdoor).sky);
ok(feat(overcast).sky > 0.8, 'borult ég: ' + feat(overcast).sky);
ok(feat(indoor).sky < 0.02, 'belső: nincs ég');

const one = (im, ex) => FC.suggestOne(feat(im), ex, p50(im));
ok(one(outdoor, null).group === 'ext', 'külső EXIF nélkül');
ok(one(overcast, null).group === 'ext', 'borult külső');
ok(one(indoor, null).group === 'int', 'belső EXIF nélkül');
ok(one(dim, { flash: true, focal35: 24 }).group === 'int', 'sötét + vaku + nagylátószög');
ok(one(indoor, { focal35: 90, dist: 0.4 }).group === 'det', 'hosszú gyújtótáv + közeli → részlet: ' + one(indoor, { focal35: 90, dist: 0.4 }).group);
ok(one(outdoor, { focal35: 90 }).group === null, 'ég + tele: bizonytalan, nem találgat');
const un = FC.suggestOne({ sky: 0.03, sat: .2, top: .5, bot: .5 }, null, 0.5);
ok(un.group === null, 'kevés jel → nincs javaslat');
ok(one(outdoor, null).why.length > 0, 'indoklás van');

// --- sorozat: a bizonytalan kép a szomszédoktól kapja a csoportot (idő szerint)
const T = s => ({ time: Date.UTC(2026, 11, 16, 10, 0, s), focal35: null, flash: null, dist: null });
const mk = (im, ex, idx) => ({ f: feat(im), ex, p50: p50(im), idx });
const mid = img((x, y) => [100, 100, 100]); // se ég, se sötét: önmagában bizonytalan (ég nélkül: belső 0,3 < 0,35)
ok(FC.suggestOne(feat(mid), null, p50(mid)).group === null, 'középszürke önmagában bizonytalan');
let r = FC.suggestAll([mk(indoor, T(0), 0), mk(mid, T(10), 1), mk(indoor, T(20), 2)]);
ok(r[1].group === 'int' && r[1].from === 'környezet', 'szomszédok simítják: ' + JSON.stringify(r[1]));
r = FC.suggestAll([mk(indoor, T(0), 0), mk(mid, T(500), 1), mk(indoor, T(520), 2)]);
ok(r[1].group === null, 'nagy időrés: nem simít');
r = FC.suggestAll([mk(outdoor, T(0), 0), mk(mid, T(10), 1), mk(indoor, T(20), 2)]);
ok(r[1].group === null, 'a két szomszéd eltérő: nem simít');
// időrendbe rakás: a betöltési sorrend más, mint az idő szerinti
r = FC.suggestAll([mk(indoor, T(20), 0), mk(mid, T(10), 1), mk(indoor, T(0), 2)]);
ok(r[1].group === 'int', 'idő szerint rendez, nem betöltési sorrendben');
// idő nélkül a betöltési sorrend számít
r = FC.suggestAll([mk(outdoor, null, 0), mk(mid, null, 1), mk(outdoor, null, 2)]);
ok(r[1].group === 'ext', 'idő nélkül a sorrend alapján');
// gyenge jel + nagylátószög: ég nélküli külső kép (pl. falhoz közeli) a szomszédoktól külsőt kap
const wall = img((x, y) => [100, 100, 100]);
const W = { time: 0, focal35: 26, flash: false, dist: null };
r = FC.suggestAll([mk(outdoor, T(0), 0), mk(wall, { ...W, time: T(10).time }, 1), mk(outdoor, T(20), 2)]);
ok(r[1].group === 'ext', 'ég nélküli, de külső blokkban: ' + JSON.stringify(r[1]));
ok(FC.suggestAll([]).length === 0, 'üres lista');
console.log(bad ? bad + ' hiba' : 'minden teszt rendben'); process.exit(bad ? 1 : 0);
