// A fotókorrekciós motor tesztje: `node tools/test-foto-motor.mjs` (kitalált, szintetikus képekkel; nincs függőség)
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const M = createRequire(import.meta.url)('../web/foto-motor.js');
let fails = 0;
const t = (n, f) => { try { f(); console.log('ok  ', n); } catch (e) { fails++; console.log('HIBA', n, '\n    ', e.message); } };
// szintetikus kép: sötét-világos színátmenet, a megadott csatornaszorzókkal
const grad = (n, scale, tint = [1, 1, 1]) => { const d = new Uint8ClampedArray(n * 4); for (let i = 0; i < n; i++) { const v = (i / n) * 255 * scale; d.set([v * tint[0], v * tint[1], v * tint[2], 255], i * 4); } return d; };
const solid = (n, rgb) => { const d = new Uint8ClampedArray(n * 4); for (let i = 0; i < n; i++) d.set([...rgb, 255], i * 4); return d; };
const med = d => { const a = []; for (let i = 0; i < d.length; i += 4) a.push(M.luma(d[i], d[i + 1], d[i + 2])); a.sort((x, y) => x - y); return a[a.length >> 1]; };
const mean = (d, c) => { let s = 0; for (let i = c; i < d.length; i += 4) s += d[i]; return s / (d.length / 4); };
const run = (d, look, own) => { const st = M.stats(d), a = M.autoParams(st), out = new Uint8ClampedArray(d); M.apply(out, M.compose(a, look, own)); return { out, a, st }; };

t('azonos paraméterekkel a kép nem változik (±1)', () => {
  const d = grad(1000, 1), o = new Uint8ClampedArray(d); M.apply(o, M.compose(null, null, null));
  for (let i = 0; i < d.length; i++) assert.ok(Math.abs(d[i] - o[i]) <= 1, 'i=' + i);
});
t('alulexponált kép mediánja a célhoz közelít', () => {
  const { out } = run(grad(4000, 0.55), null, null); const m = med(out);
  assert.ok(m > 0.30 && m < 0.52, 'medián ' + m);
});
t('túlexponált kép sötétedik', () => {
  const d = grad(4000, 1); for (let i = 0; i < d.length; i += 4) { d[i] = Math.min(255, d[i] * 0.4 + 150); d[i + 1] = d[i]; d[i + 2] = d[i]; }
  const before = med(d), { out } = run(d, null, null); assert.ok(med(out) < before, `${before} -> ${med(out)}`);
});
t('az automatikus korrekció korlátos (±1,5 EV)', () => {
  assert.ok(Math.abs(M.autoParams(M.stats(solid(100, [3, 3, 3]))).ev) <= 1.5);
  assert.ok(Math.abs(M.autoParams(M.stats(solid(100, [250, 250, 250]))).ev) <= 1.5);
});
t('kék beütésű, színtelen jelenetnél a fehéregyensúly javít', () => {
  const d = grad(4000, 0.9, [0.9, 1, 1.12]); const r0 = mean(d, 0) / mean(d, 2), { out } = run(d, null, null), r1 = mean(out, 0) / mean(out, 2);
  assert.ok(Math.abs(r1 - 1) < Math.abs(r0 - 1), `${r0} -> ${r1}`);
});
t('erősen színes (piros autó) jelenetnél a fehéregyensúly alig nyúl bele', () => {
  const a = M.autoParams(M.stats(solid(2000, [190, 40, 35])));
  for (const g of a.gains) assert.ok(Math.abs(g - 1) < 0.04, 'gain ' + g);
});
t('a hangulat eltolás: a fényesség és a hőmérséklet a várt irányba mozdul', () => {
  const d = grad(2000, 0.6), base = run(d, null, null).out, bright = run(d, { ev: 0.5 }, null).out, warm = run(d, { temp: 0.6 }, null).out;
  assert.ok(med(bright) > med(base)); assert.ok(mean(warm, 0) > mean(base, 0) && mean(warm, 2) < mean(base, 2));
});
t('a telítettség 0 alatt szürkébb, fölötte színesebb', () => {
  const d = solid(500, [180, 90, 60]), sp = o => { const x = run(d, { sat: o }, null).out; return Math.max(x[0], x[1], x[2]) - Math.min(x[0], x[1], x[2]); };
  assert.ok(sp(-0.6) < sp(0) && sp(0) < sp(0.6));
});
t('a hangulat és a saját eltolás összeadódik; a értékek korlátosak', () => {
  const p = M.compose({ ev: 0.2, gains: [1, 1, 1], bp: 0 }, { ev: 0.3, contrast: 0.2 }, { ev: 0.1, contrast: 0.2 });
  assert.ok(Math.abs(p.ev - 0.6) < 1e-9); assert.ok(Math.abs(p.contrast - 0.4) < 1e-9);
  assert.equal(M.cleanLook({ ev: 99, temp: -99 }).ev, 2); assert.equal(M.cleanLook({ ev: 99, temp: -99 }).temp, -1);
  assert.deepEqual(M.cleanLook({ ev: 'x' }), M.emptyLook());
});
t('kiegyenesítés: a nagyítás után nem marad üres sarok', () => {
  for (const [w, h] of [[1600, 1067], [1067, 1600], [1000, 1000]]) for (const deg of [-10, -3.5, 0, 2, 7.5, 10]) {
    const s = M.fitZoom(w, h, deg), th = deg * Math.PI / 180, c = Math.cos(th), si = Math.sin(th);
    for (const [x, y] of [[w / 2, h / 2], [-w / 2, h / 2], [w / 2, -h / 2], [-w / 2, -h / 2]]) { // a kimeneti sarok forrás-koordinátája
      const sx = (x * c + y * si) / s, sy = (-x * si + y * c) / s;
      assert.ok(Math.abs(sx) <= w / 2 + 1e-6 && Math.abs(sy) <= h / 2 + 1e-6, `${w}x${h} ${deg}°`);
    }
  }
  assert.ok(Math.abs(M.fitZoom(1600, 1067, 0) - 1) < 1e-9);
});
t('describeAuto érthető szöveget ad', () => {
  assert.match(M.describeAuto({ ev: 0.8, gains: [1, 1, 1], bp: 0 }), /világosítva 0,8 EV/);
  assert.match(M.describeAuto({ ev: 0, gains: [1, 1, 1], bp: 0 }), /nem kellett/);
});
console.log(fails ? `\n${fails} hiba` : '\nminden teszt rendben'); process.exit(fails ? 1 : 0);
