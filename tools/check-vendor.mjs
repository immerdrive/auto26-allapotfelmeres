// A vendor/ könyvtárak épségének ellenőrzése (SHA-384, vendor/SHA384SUMS) + külső CDN-hivatkozás tiltása a kódban.
// Használat: node tools/check-vendor.mjs          (ellenőrzés)
//            node tools/check-vendor.mjs --update (az összegek újraírása – könyvtár-frissítés után, a változás átnézésével)
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const ROOT = path.resolve(import.meta.dirname, '..'), V = path.join(ROOT, 'vendor'), SUMS = path.join(V, 'SHA384SUMS');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(V).filter(f => f !== SUMS).map(f => path.relative(V, f)).sort();
const sum = f => crypto.createHash('sha384').update(fs.readFileSync(path.join(V, f))).digest('base64');
if (process.argv.includes('--update')) { fs.writeFileSync(SUMS, files.map(f => `sha384-${sum(f)}  ${f}`).join('\n') + '\n'); console.log('vendor/SHA384SUMS frissítve:', files.length, 'fájl'); process.exit(0); }
let bad = 0; const want = Object.fromEntries(fs.readFileSync(SUMS, 'utf8').trim().split('\n').map(l => { const [h, ...f] = l.split(/\s+/); return [f.join(' '), h]; }));
for (const f of files) if (want[f] !== 'sha384-' + sum(f)) { console.log('ELTÉRŐ / új fájl:', f); bad++; }
for (const f of Object.keys(want)) if (!files.includes(f)) { console.log('HIÁNYZIK:', f); bad++; }
// külső szkript/stílus/betű a kódban (a docs/, a vendor/ és a bővítmény lib/ kimarad)
const SKIP = /^(vendor|docs|node_modules|\.git|extension\/lib|supabase\/functions|tools|VehicleBuddy)/;
const CDN = /https?:\/\/(cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|ajax\.googleapis\.com|code\.jquery\.com)/;
for (const f of walk(ROOT)) { const r = path.relative(ROOT, f); if (SKIP.test(r) || !/\.(html|js|css|webmanifest)$/.test(r)) continue;
  fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (CDN.test(l)) { console.log('KÜLSŐ CDN:', r + ':' + (i + 1)); bad++; } }); }
console.log(bad ? `HIBA: ${bad} eltérés` : `vendor: rendben (${files.length} fájl, külső CDN nincs)`); process.exit(bad ? 1 : 0);
