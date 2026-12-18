// A hirdetésleírás-generátor tesztje: `node tools/test-leiras.mjs` (kitalált adatokkal)
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
globalThis.window = {}; require('../data.js'); const SECTIONS = window.SECTIONS;
const L = require('../leiras.js');
let fails = 0;
const t = (n, f) => { try { f(); console.log('ok  ', n); } catch (e) { fails++; console.log('HIBA', n, '\n    ', e.message); } };
const rec = { f: { make: 'Teszt', model: 'Modell', trim: 'Prémium', plate: 'AAA-111', vin: 'TESTVIN0000000001', tire_type: 'nyári', tire_brand: 'Márka', tire_size: '205/55 R16', rim: 'könnyűfém', set2: 'igen', set2_rim: 'igen' },
  checks: { klima: ['digitalis_klima'], muszaki: ['centralzar', 'konnyufem_felni'], kenyelmi: ['bor_belso', 'tolatokamera'], biztonsagi: ['abs_blokkolasgatlo'], multimedia: ['hi_fi', 'usb_csatlakozo'],
    kiegeszito: ['potkerek', 'type2_toltokabel'], egyeb: ['torzskonyv', 'nem_dohanyzo', 'afa_visszaigenyelheto', 'autobeszamitas_lehetseges', 'keveset_futott'] } };
const tpl = { ids: true, tail: 'Készleten lévő autó.' };
t('slug egyezik az app-éval', () => assert.equal(L.slug('Műszaki érvényes'), 'muszaki_ervenyes'));
t('teljes leírás', () => {
  const r = L.build(rec, tpl, SECTIONS), x = r.text.split('\n\n');
  assert.equal(x[0], 'Teszt Modell Prémium eladó.');
  assert.equal(x[1], 'Műszaki felszereltség: digitális klíma, centrálzár, könnyűfém felni.');
  assert.ok(x.includes('Kényelmi felszereltség: bőr belső, tolatókamera.')); assert.ok(x.includes('Biztonsági felszereltség: ABS (blokkolásgátló).'));
  assert.ok(x.includes('HiFi és multimédia: Hi-Fi, USB csatlakozó.')); assert.ok(x.includes('Kiegészítők: pótkerék, Type2 töltőkábel.'));
  assert.ok(x.includes('Autón lévő abroncsok: nyári, Márka, 205/55 R16, könnyűfém felnin. Második garnitúra gumi is van (felnin).'));
  assert.ok(x.includes('Leinformálható előélet: Rendszám: AAA-111. Alvázszám: TESTVIN0000000001.'));
  assert.equal(x[x.length - 1], 'Készleten lévő autó.');
});
t('az ár-jellegű jelölők kimaradnak, a „keveset futott” bekerül', () => {
  const r = L.build(rec, tpl, SECTIONS).text;
  assert.ok(/További információk: keveset futott, nem dohányzó, törzskönyv\./.test(r), r); assert.ok(!/ÁFA|beszámítás/i.test(r));
});
t('a klíma „nincs” nem kerül be', () => { const r = L.build({ f: {}, checks: { klima: ['nincs'] } }, {}, SECTIONS).text; assert.equal(r, ''); });
t('üres felmérés: csak a sablon; ids kikapcsolva', () => {
  assert.equal(L.build({ f: {}, checks: {} }, { tail: 'Záró.' }, SECTIONS).text, 'Záró.');
  assert.ok(!L.build(rec, { ids: false }, SECTIONS).text.includes('Rendszám'));
});
t('a típusnév nem duplázódik a modellben', () => assert.equal(L.build({ f: { make: 'Toyota', model: 'Prius Plug-in', trim: 'plug-in' } }, {}, SECTIONS).text, 'Toyota Prius Plug-in eladó.'));
t('lint: ár / költség kifejezések', () => {
  const w = L.lint('Szép autó.\nAkciós áron, 3 000 000 Ft, hitelre is; költségek nélkül.').map(x => x.word.toLowerCase());
  for (const k of ['akciós', 'áron', 'ft', 'hitelre', 'költségek']) assert.ok(w.includes(k), k + ' ← ' + w);
  assert.deepEqual(L.lint('Szép, gondos autó, garanciával. Fáradt? Nem. Árok nincs.'), []);
});
t('az A26 alap-záróblokk tiszta a tiltott kifejezésektől', () => {
  globalThis.window = {}; require('../leiras-sablon.js');
  assert.deepEqual(L.lint(globalThis.window.LEIRAS_DEFAULT.tail), []);
});
process.exit(fails ? 1 : 0);
