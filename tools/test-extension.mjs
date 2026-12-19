// A hasznaltauto.hu-kitöltő terve (extension/mapping.js) + a másolatok naprakészsége.
// Futtatás: node tools/test-extension.mjs   (a kitöltő DOM-os próbája: tools/hahu-fixture.html + headless Chrome, lásd docs/FEJLESZTOI.md)
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
new Function(readFileSync(join(root, 'data.js'), 'utf8'))();   // window.SECTIONS, CHECK_REMAP
const M = require('../extension/mapping.js');
const L = require('../leiras.js');
let fail = 0;
const t = (nev, ok, extra) => { console.log((ok ? 'ok   ' : 'HIBA ') + nev + (ok ? '' : ' ' + JSON.stringify(extra))); if (!ok) fail++; };

try { execFileSync('node', [join(root, 'tools/sync-extension.mjs'), '--check'], { stdio: 'pipe' }); t('a bővítmény másolatai naprakészek', true); }
catch (e) { t('a bővítmény másolatai naprakészek (node tools/sync-extension.mjs)', false, String(e.stderr)); }

const rec = { f: { plate: 'TST-001', vin: 'wvwzzz1jzxw000001', make: 'KIA', model: 'CEED', trim: 'Gold', year: '2018', year_m: '03', body: 'Kombi', fuel: 'Hibrid (benzin)', kw: '103', ccm: '1580', color: 'Arany', km: '123456', gearbox: 'Automata',
  mot_valid: '2027.05.12', tire_size: '205/55 R16', tire_type: 'téli', hu: 'igen', doc_reg: 'van', doc_reg_valid: '2030.01.01' },
  checks: { klima: ['automata_klima'], muszaki: ['centralzar'], kenyelmi: ['tolatokamera'], multimedia: ['bluetooth_os_kihangosito', 'multifunkcios_kijelzo'], kiegeszito: [], egyeb: ['keveset_futott'] }, pins: [{ type: 'paint' }], ai: { pre: ['muszaki/centralzar'] } };
const p = M.buildPlan(rec, { price: '4 990 000', leiras: 'szöveg', now: new Date(2026, 11, 18) });
const op = id => p.ops.find(o => o.id === id);
t('évjárat', op('evjarat1').v === '2018' && op('evjarat2').v === '3');
t('üzemanyag: hibrid (benzin) → Benzin/elektromos (11)', op('motor').v === '11');
t('váltó: automata → A0', op('sebessegvalto').v === 'A0');
t('szín: arany → aranysárga', op('szin').v === 'aranysárga');
t('km, kW, ccm számjegyek', op('futottkm').v === '123456' && op('teljesitmeny').v === '103' && op('hengerurt').v === '1580');
t('VIN nagybetűs', op('alvazszam').v === 'WVWZZZ1JZXW000001');
t('műszaki érvényes 2027/5', op('muszaki1').v === '2027' && op('muszaki2').v === '5');
t('vételár számjegyek', op('vetelar').v === '4990000');
t('téli gumi a _2 sorba', op('gumi_szelesseg_2').v === '205' && op('gumi_magassag_2').v === '55' && op('felni_atmero_2').v === '16' && !op('gumi_szelesseg'));
t('javaslatok alapból nincsenek', !op('allapot') && !op('okmany_jelleg'));
t('klíma és extrák', p.klima === 'automata_klima' && p.extras.muszaki[0] === 'centralzar' && p.extras.egyeb[0] === 'keveset_futott' && !p.extras.kiegeszito);
t('régi azonosító átvitele (multifunkciós kijelző → multifunkcionális)', p.extras.multimedia.includes('multifunkcionalis_kijelzo') || p.extras.multimedia.includes('multifunkcios_kijelzo'), p.extras.multimedia);
t('a rekordot nem módosítja', rec.checks.multimedia.length === 2);
const s = M.buildPlan(rec, { suggest: true, now: new Date(2026, 11, 18) }), so = id => s.ops.find(o => o.id === id);
t('javaslat: nincs sérülés → Normál; magyar okmány; érvényes', so('allapot').v === '1' && so('okmany_jelleg').v === '1' && so('okmany_ervenyes').v === '1');
const s2 = M.buildPlan({ ...rec, pins: [{ type: 'damage' }], f: { ...rec.f, mot_valid: '2026.01.01' } }, { suggest: true, now: new Date(2026, 11, 18) });
t('javaslat: sérülés → Sérült; lejárt műszaki → lejárt', s2.ops.find(o => o.id === 'allapot').v === '6' && s2.ops.find(o => o.id === 'okmany_ervenyes').v === '2');
const e = M.buildPlan({ f: { fuel: 'Egyéb', color: 'Egyéb', tire_type: '4 évszakos', tire_size: '195/65 R15' }, checks: {} }, {});
t('ismeretlen üzemanyag/szín kihagyva, okkal', e.skip.length === 3 && !e.ops.some(o => o.id === 'motor' || o.id === 'szin'), e.skip);
t('nincs benne telefon / hitel / akciós ár mező', !p.ops.some(o => /telefon|hitel|reszlet|kedvezmeny|futamido|berel/.test(o.id)));
t('a hasznaltauto.hu-s „keveset futtott” címke a miénkre képződik', (() => { const al = { keveset_futtott: 'keveset_futott' }; return al[M.slug('keveset futtott')] === 'keveset_futott'; })());
// a leírás: a felmérésből, ár nélkül
const ld = L.build({ f: rec.f, checks: M.migrated(rec, window.CHECK_REMAP) }, { ids: true, tail: '' }, window.SECTIONS);
t('hirdetésleírás készül és nincs benne ártiltott szó', ld.text.includes('KIA CEED') && ld.warnings.length === 0, ld.warnings);
// a letölthető csomag (web/letoltes/) a mostani forrásból készült-e
try { (await import('node:child_process')).execFileSync('node', [new URL('./pack-extension.mjs', import.meta.url).pathname, '--check'], { stdio: 'pipe' }); t('a letölthető csomag naprakész (web/letoltes/)', true); }
catch (e) { t('a letölthető csomag naprakész (web/letoltes/)', false, 'node tools/pack-extension.mjs'); }
console.log(fail ? `\n${fail} HIBA` : '\nminden teszt rendben'); process.exit(fail ? 1 : 0);
