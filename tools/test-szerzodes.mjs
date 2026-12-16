// A szerződés-motor tesztje: `node tools/test-szerzodes.mjs` (kitalált adatokkal)
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const M = createRequire(import.meta.url)('../web/szerzodes.js');
let fails = 0;
const t = (n, f) => { try { f(); console.log('ok  ', n); } catch (e) { fails++; console.log('HIBA', n, '\n    ', e.message); } };
t('számnevek', () => {
  const c = { 0: 'nulla', 1: 'egy', 2: 'kettő', 12: 'tizenkettő', 21: 'huszonegy', 22: 'huszonkettő', 100: 'száz', 200: 'kétszáz', 1000: 'ezer', 1001: 'ezeregy', 1500: 'ezerötszáz', 2000: 'kétezer',
    2500: 'kétezer-ötszáz', 12000: 'tizenkétezer', 22000: 'huszonkétezer', 2000000: 'kétmillió', 1990000: 'egymillió-kilencszázkilencvenezer', 3450000: 'hárommillió-négyszázötvenezer',
    5890000: 'ötmillió-nyolcszázkilencvenezer', 2790000: 'kétmillió-hétszázkilencvenezer', 150000: 'százötvenezer', 999999999: 'kilencszázkilencvenkilencmillió-kilencszázkilencvenkilencezer-kilencszázkilencvenkilenc' };
  for (const [n, w] of Object.entries(c)) assert.equal(M.huNumber(+n), w, n);
  assert.equal(M.huNumber(-1), ''); assert.equal(M.huNumber(1e9), ''); assert.equal(M.huNumber('x'), '');
});
t('pénz és betűvel', () => { assert.equal(M.money(3450000), '3 450 000 Ft'); assert.equal(M.moneyWords(1500000), 'egymillió-ötszázezer forint'); assert.equal(M.money(null), ''); });
t('digits', () => { assert.equal(M.digits('3 450 000 Ft'), 3450000); assert.equal(M.digits(''), null); assert.equal(M.digits(null), null); });
const tpl = { title: 'Minta', sample: true, blocks: [{ h: '1. Felek' }, { p: 'Eladó: {{seller.name}}, lakcím: {{seller.address}}, ár: {{deal.price}}, foglaló: {{deal.deposit}}.' }, { li: 'Rendszám {{car.plate}}, {{car.plate}}' }, { sig: ['{{seller.name}}', 'Vevő'] }] };
t('kitöltés: szöveg, kézi vonal, hiányzó, opcionális', () => {
  const r = M.render(tpl, { 'seller.name': 'Teszt Eladó', 'deal.price': '1 000 Ft' });
  const p = r.blocks[1].p;
  assert.deepEqual(p.map(x => x.t), ['text', 'text', 'text', 'blank', 'text', 'text', 'text', 'text', 'text']);
  assert.equal(p[1].v, 'Teszt Eladó'); assert.equal(p[3].key, 'seller.address'); assert.equal(p[7].v, 'nincs'); // az opcionális foglaló
  assert.deepEqual(r.missing, ['Rendszám']); // a kézi és az opcionális mező nem hiányzó; a duplikált hiány egyszer szerepel
  assert.equal(r.sample, true); assert.equal(r.blocks[3].sig[0][0].v, 'Teszt Eladó');
});
t('ismeretlen kulcs hiányzóként jelenik meg (sablonhiba látszik)', () => { const r = M.render({ title: 'x', blocks: [{ p: '{{nincs.ilyen}}' }] }, {}); assert.deepEqual(r.missing, ['nincs.ilyen']); });
t('szóközös jelölő is működik; HTML nem értelmeződik (csak szöveg)', () => { const r = M.render({ title: 'x', blocks: [{ p: '{{ seller.name }}' }] }, { 'seller.name': '<b>x</b>' }); assert.equal(r.blocks[0].p[0].v, '<b>x</b>'); });
t('sablon-szöveg (adatbázis) → blokkok', () => {
  const b = M.parseBody('# 1. Felek\nEladó: {{seller.name}},\nlakcím: {{seller.address}}\n\n- első pont\n- második pont\n\n---aláírás: Eladó | Vevő\n');
  assert.deepEqual(b, [{ h: '1. Felek' }, { p: 'Eladó: {{seller.name}}, lakcím: {{seller.address}}' }, { li: 'első pont' }, { li: 'második pont' }, { sig: ['Eladó', 'Vevő'] }]);
  assert.deepEqual(M.parseBody(''), []); assert.deepEqual(M.parseBody(null), []);
});
t('szöveges példány: hiányzó [címke], kézi mező pontozott', () => {
  const r = M.render({ title: 'Cím', blocks: [{ h: 'Felek' }, { p: 'A: {{seller.name}} {{seller.address}} {{car.plate}}' }, { li: 'pont' }, { sig: ['Bal', 'Jobb'] }] }, { 'seller.name': 'Teszt Eladó' });
  const x = M.toText(r);
  assert.match(x, /^Cím/); assert.match(x, /A: Teszt Eladó ……………… \[Rendszám\]/); assert.match(x, /- pont/); assert.match(x, /Bal +Jobb/);
});
t('toBody ↔ parseBody körbejárás; keysIn', () => {
  const blocks = [{ h: '1. Felek' }, { p: 'Eladó: {{seller.name}}.' }, { li: 'első' }, { li: 'második' }, { p: 'Záró.' }, { sig: ['Bal', 'Jobb'] }];
  assert.deepEqual(M.parseBody(M.toBody(blocks)), blocks);
  assert.deepEqual(M.keysIn('{{a.b}} és {{ c.d }} és {{a.b}}'), ['a.b', 'c.d']); assert.deepEqual(M.keysIn(null), []);
});
console.log(fails ? `\n${fails} hiba` : '\nminden teszt rendben'); process.exit(fails ? 1 : 0);
