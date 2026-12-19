// A `_headers` CSP-jének kipróbálása böngészőben: helyi szerver a repóból, ugyanazokkal a fejlécekkel,
// headless Chrome végigjárja az oldalakat, és jelzi az összes CSP-sértést (konzol + securitypolicyviolation).
// Használat: node tools/test-csp.mjs [--init fake.js[,masik.js]]   (az --init szkriptek a lapok betöltése előtt futnak,
// pl. kamu Supabase kliens az irodai felülethez; a CDP-vel beinjektált szkript nem esik a CSP alá)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..');
const hdr = fs.readFileSync(path.join(ROOT, '_headers'), 'utf8').split('\n');
const start = hdr.findIndex(l => l.trim() === '/*'); const H = {};
for (let i = start + 1; i < hdr.length && /^\s+\S/.test(hdr[i]); i++) { const m = hdr[i].trim().match(/^([^:]+):\s*(.*)$/); H[m[1]] = m[2]; }
if (!H['Content-Security-Policy']) throw new Error('nincs CSP a _headers /* blokkjában');
const initIdx = process.argv.indexOf('--init'); const INIT = initIdx > 0 ? process.argv[initIdx + 1].split(',').map(f => fs.readFileSync(f, 'utf8')).join('\n') : '';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.gz': 'application/gzip', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', ...H }); fs.createReadStream(f).pipe(r);
}).listen(0); const base = 'http://127.0.0.1:' + srv.address().port;
const PORT = 9600 + Math.floor(Math.random() * 300), prof = fs.mkdtempSync(path.join(os.tmpdir(), 'csp-'));
const chrome = spawn(process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`, '--user-data-dir=' + prof, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms)); await sleep(2500);
const tab = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t => t.type === 'page');
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = {}; const bad = new Set();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
  if (m.method === 'Log.entryAdded' && /Content Security Policy|Refused to/i.test(m.params.entry.text)) bad.add(m.params.entry.text.slice(0, 200));
  if (m.method === 'Runtime.consoleAPICalled' && /Content Security Policy|Refused to/i.test(JSON.stringify(m.params.args))) bad.add(JSON.stringify(m.params.args).slice(0, 200));
  if (m.method === 'Runtime.exceptionThrown') { const t = JSON.stringify(m.params.exceptionDetails); if (/Content Security Policy|Refused to/i.test(t)) bad.add(t.slice(0, 200)); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async x => { const r = (await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result; return r.exceptionDetails ? 'ERR ' + r.exceptionDetails.exception?.description : r.result?.value; };
await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `document.addEventListener('securitypolicyviolation',e=>console.error('Content Security Policy: '+e.violatedDirective+' '+e.blockedURI+' '+(e.sourceFile||'')+':'+e.lineNumber));` + INIT });
const visit = async (url, wait = 2200) => { await send('Page.navigate', { url: base + url }); await sleep(wait); };
let fail = 0; const check = (name, ok, extra = '') => { console.log((ok ? 'ok   ' : 'HIBA ') + name + (extra ? ' – ' + extra : '')); if (!ok) fail++; };
await visit('/index.html'); check('pilot: supabase-js betölt', await ev('typeof window.supabase') === 'object');
check('pilot: PDF-könyvtárak', await ev(`(async()=>{await loadScript('vendor/html2canvas-pro.min.js');await loadScript('vendor/jspdf.umd.min.js');return typeof html2canvas+' '+typeof window.jspdf})()`) === 'function object');
check('pilot: helyi OCR (Tesseract worker + wasm + nyelvi adat)', /read ok/.test(await ev(`(async()=>{const c=document.createElement('canvas');c.width=1600;c.height=500;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1600,500);x.fillStyle='#000';x.font='bold 120px sans-serif';x.fillText('ABC-123 Gyartmany',40,250);const b=await new Promise(r=>c.toBlob(r,'image/png'));try{await Promise.race([Forgalmi.read(new File([b],'t.png',{type:'image/png'})),new Promise((_,no)=>setTimeout(()=>no(new Error('időtúllépés')),20000))]);await Forgalmi.done();return 'read ok'}catch(e){return 'ERR '+e.message}})()`)));
for (const u of ['/web/index.html', '/web/index.html#/projects', '/web/index.html#/wall', '/web/index.html#/docs', '/web/index.html#/contracts', '/web/foto.html', '/forgalmi-teszt.html']) await visit(u);
await visit('/web/index.html'); check('web: supabase-js betölt', await ev('typeof window.supabase') === 'object');
check('CSP-sértés nincs', bad.size === 0, [...bad].join(' | '));
chrome.kill(); srv.close(); await sleep(700); try { fs.rmSync(prof, { recursive: true, force: true }); } catch {} process.exit(fail ? 1 : 0);
