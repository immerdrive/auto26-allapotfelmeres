const $ = s => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v == null) continue; if (k.startsWith('on')) e[k] = v; else if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v); } e.append(...kids.flat().filter(x => x != null)); return e; };
const SHOW = { year: v => `${v.y}/${v.m}`, mot_valid: v => `${v.y}.${v.m}.${v.d}` };
const show = (k, v) => v == null ? '' : (SHOW[k] || String)(v);
const N = s => String(s || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s\-.\/]/g, '');
const COLORS = { vin: '#d92d20', plate: '#0a64d8', year: '#7a3fd1', make: '#1d7a3a', model: '#1d7a3a', ccm: '#a15c00', kw: '#a15c00', fuel: '#0b7a8a', color: '#c2185b', mot_valid: '#7a3fd1' };
const samples = [];
let drawing = null;   // { s, k }

function renderTpl() {
  const t = Forgalmi.tplGet(), ks = Object.keys(t);
  $('#tpl').textContent = ks.length ? 'Bejelölt mezők: ' + ks.map(k => Forgalmi.FIELDS.find(f => f.k === k)?.label + (t[k].rel ? ' (felirathoz kötve)' : ' (képarány szerint)')).join(', ') : 'Még nincs bejelölt mező.';
}
function renderSum() {
  if (!samples.length) return;
  $('#sumbox').style.display = '';
  const rows = Forgalmi.FIELDS.map(f => {
    let ok = 0, n = 0, wrong = 0, todo = 0;
    samples.forEach(s => { const r = s.rows[f.k]; if (!r.judged) { todo++; return; } if (!r.inp.value && !r.ocr) return; n++; if (same(f.k, r.inp.value, r.ocr, s)) ok++; else if (r.ocr) wrong++; });
    return el('tr', {}, el('td', { text: f.label }), el('td', { text: n ? `${ok} / ${n}` : '–' }), el('td', { class: wrong ? 'bad' : '', text: n ? String(wrong) : '' }), el('td', { class: n && ok === n ? 'ok' : n ? 'bad' : '', text: n ? Math.round(ok / n * 100) + '%' : '' }), el('td', { class: 'todo', text: todo ? String(todo) : '' }));
  });
  $('#sum').replaceChildren(el('tr', {}, el('th', { text: 'Mező' }), el('th', { text: 'Helyes' }), el('th', { text: 'Téves' }), el('th', { text: 'Arány' }), el('th', { text: 'Ellenőrizetlen' })), ...rows);
}
function paint(s) {
  const c = s.cv, g = c.getContext('2d');
  g.drawImage(s.res.canvas, 0, 0);
  const lw = Math.max(2, c.width / 500);
  // a megtalált kódmezők (A, B, D.1 …) halványan, hogy látsszon, mit ismert fel
  g.lineWidth = lw / 2; g.font = `${Math.round(lw * 7)}px sans-serif`;
  for (const b of s.res.boxes || []) { if (!b.code) continue; g.strokeStyle = g.fillStyle = 'rgba(40,40,160,.7)'; g.strokeRect(b.x, b.y, b.w, b.h); g.fillText(b.code, b.x, b.y - lw); }
  for (const f of Forgalmi.FIELDS) {
    const r = s.res.fields[f.k], b = r && r.box;
    if (b) { g.strokeStyle = COLORS[f.k]; g.lineWidth = lw; g.strokeRect(b.left, b.top, b.width, b.height); g.fillStyle = COLORS[f.k]; g.font = `${Math.round(lw * 9)}px sans-serif`; g.fillText(f.label, b.left, b.top + b.height + lw * 10); }
  }
  if (s.drag) { g.strokeStyle = '#ffb300'; g.lineWidth = lw * 1.5; g.setLineDash([lw * 4, lw * 3]); g.strokeRect(s.drag.x, s.drag.y, s.drag.w, s.drag.h); g.setLineDash([]); }
}
function setDraw(s, k) {
  samples.forEach(o => { o.cv.classList.remove('draw'); o.hint.classList.remove('show'); Object.values(o.rows).forEach(r => r.mb.classList.remove('on')); });
  drawing = k ? { s, k } : null;
  if (!k) return;
  s.cv.classList.add('draw'); s.rows[k].mb.classList.add('on');
  s.hint.textContent = `Húzz egy téglalapot a(z) „${Forgalmi.FIELDS.find(f => f.k === k).label}” ÉRTÉKÉRE a képen (a felirat nélkül). Mégse: koppints újra a gombra.`;
  s.hint.classList.add('show');
}
function bindCanvas(s) {
  const pt = e => { const b = s.cv.getBoundingClientRect(), k = s.cv.width / b.width; return { x: (e.clientX - b.left) * k, y: (e.clientY - b.top) * k }; };
  let p0 = null;
  s.cv.onpointerdown = e => { if (!drawing || drawing.s !== s) return; e.preventDefault(); s.cv.setPointerCapture(e.pointerId); p0 = pt(e); };
  s.cv.onpointermove = e => { if (!p0) return; const p = pt(e); s.drag = { x: Math.min(p0.x, p.x), y: Math.min(p0.y, p.y), w: Math.abs(p.x - p0.x), h: Math.abs(p.y - p0.y) }; paint(s); };
  s.cv.onpointerup = async () => {
    if (!p0) return; p0 = null;
    const box = s.drag, k = drawing.k; s.drag = null; setDraw(s, null);
    if (!box || box.w < 10 || box.h < 6) { paint(s); return; }
    Forgalmi.learnZone(s.res, k, box); renderTpl();
    s.rows[k].src.textContent = 'olvasás…';
    const r = await Forgalmi.readOne(s.res, k);
    if (r && r.hit) s.res.fields[k] = r.hit; else if (s.res.fields[k]) s.res.fields[k] = { ...s.res.fields[k], box: r && r.box };
    else if (r) s.res.fields[k] = { v: null, src: 'sablon – nem értelmezhető', text: r.text, box: r.box };
    updRow(s, k, r ? r.text : ''); paint(s); renderSum();
  };
}
function updRow(s, k, readText) {
  const r = s.rows[k], f = s.res.fields[k];
  r.ocr = f && f.v != null ? show(k, f.v) : '';
  r.out.textContent = r.ocr || '—';
  r.src.textContent = f ? f.src + (f.unsure ? ' · BIZONYTALAN' : '') + (f.refined ? ' + újraolvasva' : '') + (readText != null && readText !== '' ? ` · nyers: „${readText}”` : '') : 'nem találta';
  r.alt.textContent = f && f.alt ? 'másik olvasat: ' + show(k, f.alt) : '';
  if (r.judged && !r.touched) r.inp.value = r.ocr;   // „✓ Jó” után újraolvasás: az új kiolvasottat kell újra megerősíteni
  if (r.judged && !r.touched && f && f.v != null && r.okv !== r.ocr) { r.judged = false; r.inp.value = ''; }
  r.ok.classList.toggle('on', !!r.judged && !r.touched);
  r.mb.classList.toggle('has', !!Forgalmi.tplGet()[k]);
  st(r);
}
// a helyes értéket is az app listája szerint vetjük össze (a forgalmin „Gázolaj”, az appban „Dízel”; „07 ZÖLD” = „Zöld”)
const canon = (k, v) => { if (!v || !['fuel', 'color', 'make', 'model'].includes(k)) return v; const kind = Forgalmi.FIELDS.find(f => f.k === k).kind, r = Forgalmi.extract[kind](v, k === 'model' ? { make: curMake } : {}); return r ? r.v : v; };
let curMake = '';
const same = (k, a, b, s) => { curMake = s ? (s.rows.make.inp.value || s.rows.make.ocr) : ''; return N(canon(k, a)) === N(b); };
const st = r => {
  const a = r.inp.value, b = r.ocr;
  if (!r.judged) { r.st.className = 'todo'; r.st.textContent = '?'; r.st.title = 'még nincs ellenőrizve'; return; }
  r.st.title = '';
  const eq = same(r.k, a, b, r.s);
  r.st.className = !a && !b ? '' : eq ? 'ok' : 'bad'; r.st.textContent = !a && !b ? '–' : eq ? '✓' : '✗';
};

async function addSample(file, i, n) {
  $('#prog').textContent = `${i + 1}/${n}: ${file.name} olvasása…`;
  const res = await Forgalmi.read(file, { onProgress: (t, p) => { $('#prog').textContent = `${i + 1}/${n}: ${t}${p > 0 && p < 1 ? ' ' + Math.round(p * 100) + '%' : '…'}`; } });
  const s = { name: file.name, res, rows: {} };
  s.cv = el('canvas', { class: 'cv' }); s.cv.width = res.size.w; s.cv.height = res.size.h;
  s.hint = el('div', { class: 'hint' });
  const tb = el('table', {}, el('tr', {}, el('th', { text: 'Mező' }), el('th', { text: 'Kiolvasott' }), el('th', { text: 'Helyes érték' }), el('th', { text: '' }), el('th', { text: '' })));
  for (const f of Forgalmi.FIELDS) {
    const r = { k: f.k, s, inp: el('input', { type: 'text', autocomplete: 'off', spellcheck: 'false' }), out: el('b'), src: el('div', { class: 'src' }), alt: el('div', { class: 'alt' }), st: el('span') };
    r.inp.oninput = () => { r.touched = !!r.inp.value; r.judged = !!r.inp.value; r.ok.classList.remove('on'); st(r); renderSum(); };
    r.ok = el('button', { class: 'ok-btn', title: 'A kiolvasott érték pontosan egyezik a forgalmival', onclick: () => {
      r.touched = false; r.judged = true; r.okv = r.ocr; r.inp.value = r.ocr; r.ok.classList.add('on'); st(r); renderSum();
    } }, '✓ Jó');
    r.mb = el('button', { class: 'mark-btn', onclick: () => setDraw(s, drawing && drawing.s === s && drawing.k === f.k ? null : f.k) }, 'Hely jelölése');
    s.rows[f.k] = r;
    tb.append(el('tr', {}, el('td', { text: f.label }), el('td', {}, r.out, r.src, r.alt), el('td', {}, el('div', { class: 'cell' }, r.ok, r.inp)), el('td', {}, r.st), el('td', {}, r.mb)));
  }
  const raw = el('details', {}, el('summary', { class: 'mut', text: 'Teljes felismert szöveg (személyes adatot is tartalmazhat – csak itt látszik)' }), el('pre', { text: res.text }));
  const card = el('div', { class: 'box' }, el('h2', { text: file.name }), el('div', { class: 'sample' }, el('div', {}, s.hint, s.cv), el('div', { class: 'tw' }, tb, raw)));
  $('#samples').append(card);
  samples.push(s); bindCanvas(s);
  Forgalmi.FIELDS.forEach(f => updRow(s, f.k, res.fields[f.k] && res.fields[f.k].refined ? res.fields[f.k].text : null));
  paint(s); renderSum();
}

$('#files').onchange = async e => {
  const fs = [...e.target.files]; e.target.value = '';
  try { for (let i = 0; i < fs.length; i++) await addSample(fs[i], i, fs.length); $('#prog').textContent = `Kész: ${fs.length} kép.`; }
  catch (err) { console.error(err); $('#prog').textContent = 'Hiba: ' + (err.message || err); }
};
const download = (name, obj) => { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' })), download: name }); document.body.append(a); a.click(); a.remove(); };
$('#exp').onclick = () => {
  if (!samples.length) return alert('Még nincs feldolgozott kép.');
  const todo = samples.reduce((n, s) => n + Object.values(s.rows).filter(r => !r.judged).length, 0);
  if (todo && !confirm(`${todo} mező még nincs ellenőrizve (✓ Jó vagy a helyes érték beírása). Így is exportálod? (Az ellenőrizetlenek „ok: null”-lal kerülnek bele.)`)) return;
  // csak a járműadatok: a kiolvasott és a helyes érték, a forrás és a mező nyers szövege; a teljes szöveg és a kép nem kerül bele
  download(`forgalmi-teszt-${new Date().toISOString().slice(0, 10)}.json`, {
    created: new Date().toISOString(), v: 2, ua: navigator.userAgent, template: Forgalmi.tplGet(),
    samples: samples.map((s, i) => ({ n: i + 1, size: s.res.size, fields: Object.fromEntries(Forgalmi.FIELDS.map(f => { const r = s.rows[f.k], x = s.res.fields[f.k]; return [f.k, { ocr: r.ocr, correct: r.judged ? r.inp.value : null, ok: r.judged ? same(f.k, r.inp.value, r.ocr, s) : null, unsure: x ? !!x.unsure : false, src: x ? x.src : null, alt: x && x.alt ? show(f.k, x.alt) : null, text: x ? x.text : null }]; })) }))
  });
};
$('#tplExp').onclick = () => download('forgalmi-sablon.json', Forgalmi.tplGet());
$('#tplImp').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const t = JSON.parse(await f.text()); Forgalmi.tplSet(t.template || t); renderTpl(); alert('Sablon betöltve.'); } catch { alert('Ez nem sablonfájl.'); } };
$('#tplDel').onclick = () => { if (confirm('Törlöd a bejelölt mezőhelyeket?')) { Forgalmi.tplSet({}); renderTpl(); samples.forEach(s => Object.values(s.rows).forEach(r => r.mb.classList.remove('has'))); } };
renderTpl();
