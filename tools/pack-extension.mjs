// A Chrome-bővítmény letölthető csomagja az irodai oldalhoz (web/letoltes/).
// Használat: node tools/pack-extension.mjs           (csomag + bovitmeny.json írása)
//            node tools/pack-extension.mjs --check   (hibával áll meg, ha a csomag nem a mostani forrásból készült)
// A csomag a `extension/` mappa tartalma (a közös fájlok másolatai a lib/ és icons/ alatt: előbb `node tools/sync-extension.mjs`).
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { execFileSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), SRC = path.join(ROOT, 'extension'), OUT = path.join(ROOT, 'web', 'letoltes');
const FILE = 'vehiclebuddy-hasznaltauto.zip', INFO = path.join(OUT, 'bovitmeny.json');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name.startsWith('.') ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(SRC).map(f => path.relative(SRC, f)).sort();
const srcHash = crypto.createHash('sha256').update(files.map(f => f + '\0' + crypto.createHash('sha256').update(fs.readFileSync(path.join(SRC, f))).digest('hex')).join('\n')).digest('hex');
const version = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8')).version;
if (process.argv.includes('--check')) {
  let cur = {}; try { cur = JSON.parse(fs.readFileSync(INFO, 'utf8')); } catch { /* nincs */ }
  const ok = cur.srcHash === srcHash && fs.existsSync(path.join(OUT, FILE));
  console.log(ok ? `bővítmény-csomag: naprakész (${version})` : 'HIBA: a web/letoltes/ csomag nem a mostani extension/ forrásból készült: node tools/pack-extension.mjs'); process.exit(ok ? 0 : 1);
}
fs.mkdirSync(OUT, { recursive: true }); const zip = path.join(OUT, FILE); fs.rmSync(zip, { force: true });
execFileSync('zip', ['-X', '-q', '-r', zip, ...files], { cwd: SRC });   // a mappa tartalma a zip gyökerében (kicsomagolva közvetlenül betölthető)
const buf = fs.readFileSync(zip);
fs.writeFileSync(INFO, JSON.stringify({ file: FILE, version, size: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'), srcHash, files: files.length }, null, 2) + '\n');
console.log(`kész: ${FILE} (${version}, ${(buf.length / 1024).toFixed(0)} kB, ${files.length} fájl)`);
