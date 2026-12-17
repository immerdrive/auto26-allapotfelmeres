// A VIN-lekérdező függvény logikájának tesztje: `node --experimental-strip-types tools/test-vindata.mjs` (kitalált adatokkal)
import assert from 'node:assert/strict';
import { VIN_RE, normalise, errorFor } from '../supabase/functions/vindata/logic.ts';
let fails = 0;
const t = (n, f) => { try { f(); console.log('ok  ', n); } catch (e) { fails++; console.log('HIBA', n, '\n    ', e.message); } };
t('VIN formátum', () => {
  assert.ok(VIN_RE.test('WVGZZZE2ZNP021791'));
  for (const v of ['', 'WVGZZZE2ZNP02179', 'WVGZZZE2ZNP0217911', 'WVGZZZE2ZNP02179I', 'wvgzzze2znp021791', 'WVGZZZE2ZNP02179 ']) assert.ok(!VIN_RE.test(v), v);
});
t('alap válasz', () => {
  const n = normalise({ vin: 'WVGZZZE2ZNP021791', source: 'cache', vehicle: { make: 'Volkswagen', model: 'ID.4', year: 2022, system_power_kw: 150, fuel_type: 'Electric', exterior_color: null,
    options: [{ code: 'A1', description: 'Alufelni' }, { code: null, description: null }], all_options: [{ code: 'A1', description: 'Alufelni' }, { code: 'B2', description: 'Tolatókamera' }] } });
  assert.equal(n.vehicle.make, 'Volkswagen'); assert.equal(n.vehicle.year, 2022); assert.equal(n.vehicle.system_power_kw, 150);
  assert.equal(n.vehicle.exterior_color, null); assert.equal(n.options.length, 2); assert.equal(n.features, null);
});
t('options, ha nincs all_options; üres elemek kiesnek', () => {
  const n = normalise({ vehicle: { options: [{ code: 'X', description: 'Y' }, {}, { code: null, description: null }] } });
  assert.deepEqual(n.options, [{ code: 'X', description: 'Y' }]);
});
t('features: objektum- és szövegelemek, forrásokkal', () => {
  const n = normalise({ vehicle: {}, equipment_features: { safety: [{ name: 'ABS', source: [{ code: 'C1', text: 'Anti-lock' }] }, 'ISOFIX'], comfort: 'rossz', x: [{}] } });
  assert.equal(n.features.safety.length, 2); assert.equal(n.features.safety[0].source[0].code, 'C1'); assert.equal(n.features.safety[1].name, 'ISOFIX');
  assert.equal(n.features.comfort, undefined); assert.equal(n.features.x.length, 0);
});
t('features a bővített szerkezetben (enriched)', () => {
  const n = normalise({ normalized: { make: 'Audi' }, enriched: { equipment_features: { lighting: [{ name: 'LED' }] } } });
  assert.equal(n.vehicle.make, 'Audi'); assert.equal(n.features.lighting[0].name, 'LED');
});
t('méretkorlát és vezérlőkarakterek', () => {
  const n = normalise({ vehicle: { make: 'A\u0000B', options: Array.from({ length: 900 }, (_, i) => ({ code: 'c' + i, description: 'x'.repeat(1000) })) } });
  assert.equal(n.vehicle.make, 'A B'); assert.equal(n.options.length, 600); assert.equal(n.options[0].description.length, 300);
});
t('üres / hibás válasz nem dob', () => { assert.doesNotThrow(() => normalise(null)); assert.doesNotThrow(() => normalise({})); });
t('hibakódok', () => {
  assert.equal(errorFor(429).status, 429); assert.equal(errorFor(404).status, 404); assert.equal(errorFor(400).status, 400);
  assert.equal(errorFor(401).status, 502); assert.equal(errorFor(500).status, 502); assert.ok(/kulcs/.test(errorFor(403).error));
});
process.exit(fails ? 1 : 0);
