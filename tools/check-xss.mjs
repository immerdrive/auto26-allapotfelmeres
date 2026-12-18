// XSS-őr: új, nem engedélyezett innerHTML / html: / insertAdjacentHTML / document.write használatra hibával áll meg.
// A meglévő (átvizsgált: statikus SVG-sablon, felhasználói szöveg nincs bennük) helyek a tools/xss-engedelyezett.json-ban vannak,
// sor-szöveg szerint (a sorszám változhat). Új engedélyezés: átvizsgálás után `node tools/check-xss.mjs --update`, a változást a PR-ben indokold.
// Futtatás: node tools/check-xss.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['car.js', 'makes.js', 'belso-nezetek.js']);   // generált / adat
const files = [
  ...readdirSync(root).filter(f => f.endsWith('.js') && !SKIP.has(f)),
  ...readdirSync(join(root, 'web')).filter(f => f.endsWith('.js')).map(f => 'web/' + f),
  ...readdirSync(join(root, 'extension')).filter(f => f.endsWith('.js')).map(f => 'extension/' + f),   // lib/ a közös fájlok másolata, ott az eredeti számít
];
const RE = /\.innerHTML\s*(\+?=)(?!\s*''|\s*""|\s*``)|\bouterHTML\s*=|\binsertAdjacentHTML\b|\bdocument\.write(ln)?\b|\bhtml\s*:|\beval\s*\(|\bnew Function\s*\(/;
const found = {};
for (const f of files) {
  readFileSync(join(root, f), 'utf8').split('\n').forEach(line => {
    if (RE.test(line) && !/^\s*\/\//.test(line)) (found[f] ||= []).push(line.trim());
  });
}
const listPath = join(root, 'tools/xss-engedelyezett.json');
if (process.argv.includes('--update')) { writeFileSync(listPath, JSON.stringify(found, null, 1) + '\n'); console.log('Frissítve:', listPath); process.exit(0); }
const ok = JSON.parse(readFileSync(listPath, 'utf8'));
let bad = 0;
for (const [f, lines] of Object.entries(found)) for (const l of lines) if (!(ok[f] || []).includes(l)) { bad++; console.error(`ÚJ nem engedélyezett használat: ${f}: ${l.slice(0, 140)}`); }
if (bad) { console.error(`\n${bad} hely. Felhasználói szöveget SOHA ne tegyél innerHTML-be / html:-be (textContent / h() gyerek). Ha statikus és átvizsgált: --update.`); process.exit(1); }
console.log('XSS-őr: rendben (' + Object.values(found).flat().length + ' engedélyezett, átvizsgált hely).');
