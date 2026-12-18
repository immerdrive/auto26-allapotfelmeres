// A Chrome-bővítmény a repó közös fájljait másolatban használja (a bővítmény mappán kívülről nem tölthet be semmit).
// `node tools/sync-extension.mjs` másol; `--check` csak ellenőriz (a teszt ezt hívja): eltérésnél hibával áll meg.
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILES = [['data.js', 'extension/lib/data.js'], ['leiras.js', 'extension/lib/leiras.js'], ['leiras-sablon.js', 'extension/lib/leiras-sablon.js'],
  ['config.js', 'extension/lib/config.js'], ['docs/design/tokens.css', 'extension/lib/tokens.css'], ['icons/icon-192.png', 'extension/icons/icon-192.png'], ['icons/favicon-32.png', 'extension/icons/icon-32.png']];
const check = process.argv.includes('--check'); let bad = 0;
for (const [a, b] of FILES) {
  const src = join(root, a), dst = join(root, b);
  const same = existsSync(dst) && readFileSync(src).equals(readFileSync(dst));
  if (check) { if (!same) { console.error('ELTÉRÉS (futtasd: node tools/sync-extension.mjs):', b); bad++; } }
  else if (!same) { mkdirSync(dirname(dst), { recursive: true }); copyFileSync(src, dst); console.log('másolva:', b); }
}
if (bad) process.exit(1);
if (check) console.log('A bővítmény másolatai naprakészek.');
