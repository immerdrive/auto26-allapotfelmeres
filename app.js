'use strict';
/* Auto26 – Gépjármű állapotfelmérő lap (statikus PWA, helyi mentés IndexedDB-ben) */

// ---------- segédek ----------
const $ = (s, el = document) => el.querySelector(s);
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || (v === false && !k.startsWith('aria-'))) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, k.startsWith('aria-') ? String(v) : v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 1800); }

// ---------- IndexedDB ----------
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('auto26', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('insp', { keyPath: 'id' });
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  tx(mode, fn) { return new Promise((res, rej) => { const t = this.db.transaction('insp', mode); const rq = fn(t.objectStore('insp')); t.oncomplete = () => res(rq && rq.result); t.onerror = () => rej(t.error); }); },
  all() { return this.tx('readonly', s => s.getAll()); },
  get(id) { return this.tx('readonly', s => s.get(id)); },
  put(r) { return this.tx('readwrite', s => s.put(r)); },
  del(id) { return this.tx('readwrite', s => s.delete(id)); }
};

// ---------- állapot ----------
let cur = null;           // aktuális felmérés
let page = 0;
let dmgZoom = 1;
let dmgType = 'damage';
const dmgOpen = { damage: false, paint: false };   // jelöléslista-csoportok nyitott állapota
let saveT;

const newRec = () => ({ id: uid(), created: Date.now(), updated: Date.now(), f: {}, checks: {}, pins: [], prior: '' });
function touch() {
  cur.updated = Date.now();
  $('.saved') && ($('.saved').textContent = 'Mentés…');
  clearTimeout(saveT);
  saveT = setTimeout(async () => { await DB.put(cur); $('.saved') && ($('.saved').textContent = 'Mentve ✓'); Sync.queue(); }, 350);
}
const pinsOfView = v => cur.pins.filter(p => p.view === v);

const P = (name, d, cls = '') => `<path class="pn ${cls}" data-p="${name}" d="${d}"/>`;
// ---------- autó-ábra: saját, generált rajz (car.js – tools/gen-car.py) ----------
// CAR_ART: alap kitöltés (fill), koppintható panelek (zones), vonalak (lines), sziluett (hit).
// A zónák ugyanabból a geometriából készülnek, mint a vonalak, így pontosan illeszkednek.
const CAR = {
  w: CAR_ART.w, h: CAR_ART.h,
  svg: CAR_ART.fill + '<g>' + CAR_ART.zones.map(([n, d]) => P(n, d)).join('') + '</g>' + CAR_ART.lines
};
const layoutOf = () => 'v4';
// csak az autó sziluettjére lehet jelölést tenni (± pár egység tűréssel)
const HIT = (() => { try { const ctx = document.createElement('canvas').getContext('2d'); return { ctx, paths: CAR_ART.hit.map(d => new Path2D(d)) }; } catch { return null; } })();
const onCar = (fx, fy) => {
  if (!HIT) return true;
  const X = fx * CAR.w, Y = fy * CAR.h;
  for (const [dx, dy] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]])
    if (HIT.paths.some(p => HIT.ctx.isPointInPath(p, X + dx, Y + dy))) return true;
  return false;
};

// ---------- fotó tömörítés ----------
async function compress(file, max = 1280, q = .78) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); }); }
  const w = bmp.width || bmp.naturalWidth, hh = bmp.height || bmp.naturalHeight, k = Math.min(1, max / Math.max(w, hh));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(hh * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}

// ---------- útvonalak ----------
function go(hash) { location.hash = hash; }
async function route() {
  const m = location.hash.match(/^#\/e\/([^/]+)\/(\d+)/);
  if (!m) { cur = null; return renderList(); }
  if (!cur || cur.id !== m[1]) { cur = await DB.get(m[1]); if (!cur) return go('#/'); }
  page = Math.min(+m[2], PAGES.length - 1);
  renderEditor();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

// ---------- lista ----------
async function renderList() {
  const recs = (await DB.all()).sort((a, b) => b.updated - a.updated);
  const app = $('#app'); app.innerHTML = '';
  app.append(
    h('header', { class: 'top' }, h('div', { class: 'top-row', style: 'padding-bottom:10px' },
      h('img', { class: 'logo', src: 'logo.png', alt: 'AUTO26.HU' }),
      syncChip(),
      Sync.user ? h('div', { class: 'user-box' }, h('span', { class: 'user-mail' }, Sync.user.email),
        h('button', { class: 'ghost-btn small', onclick: logout }, 'Kilépés')) : null)),
    h('main', {},
      h('h1', {}, 'Gépjármű állapotfelmérő lap'),
      h('div', { class: 'list-actions' },
        h('button', { class: 'primary-btn', onclick: async () => { const r = newRec(); await DB.put(r); cur = r; Sync.queue(); go(`#/e/${r.id}/0`); } }, '+ Új állapotfelmérés'),
        Sync.user ? h('button', { class: 'ghost-btn', onclick: async () => { if (await Sync.sync()) renderList(); } }, '↻ Frissítés') : null),
      recs.length ? h('div', { class: 'list' }, recs.map(r => {
        const extras = Object.entries(r.checks).filter(([k]) => k !== 'klima').reduce((n, [, v]) => n + v.length, 0);
        return h('div', { class: 'item' },
          h('div', { class: 'main', onclick: () => { cur = null; go(`#/e/${r.id}/0`); } },
            h('div', { class: 'pl' }, r.f.plate || 'Rendszám nélkül'),
            h('div', { class: 'sub' }, [r.f.make, r.f.model].filter(Boolean).join(' ') || 'Nincs megadva típus', ' · ', new Date(r.updated).toLocaleString('hu-HU', { dateStyle: 'short', timeStyle: 'short' })),
            h('div', { style: 'margin-top:6px' }, h('span', { class: 'pill' }, `${extras} extra`), h('span', { class: 'pill red' }, `${r.pins.length} jelölés`),
              Sync.user ? (Sync.isDirty(r) ? h('span', { class: 'pill amber' }, '⏳ feltöltésre vár') : h('span', { class: 'pill green' }, '☁ felhőben')) : null)),
          h('button', { class: 'ghost-btn', title: 'Exportálás', onclick: () => download(r) }, '⬇ JSON'),
          h('button', { class: 'ghost-btn danger', title: 'Törlés', onclick: async () => { if (confirm(`Biztosan törlöd? (${r.f.plate || 'rendszám nélkül'})${Sync.user ? '\nA felhőből is törlődik, minden eszközön.' : ''}`)) { await DB.del(r.id); Sync.remove(r.id); renderList(); } } }, 'Törlés'));
      })) : h('div', { class: 'empty-list' }, 'Még nincs felmérés. Indíts egy újat a fenti gombbal.')
    ));
}
function download(r) {
  const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(r, null, 1)], { type: 'application/json' })), download: `felmeres-${(r.f.plate || r.id).replace(/\W+/g, '')}.json` });
  document.body.append(a); a.click(); a.remove();
}

// ---------- szerkesztő keret ----------
function renderEditor() {
  const app = $('#app'); app.innerHTML = '';
  const P = PAGES[page];
  const plate = cur.f.plate;
  const top = h('header', { class: 'top' },
    h('div', { class: 'top-row' },
      h('img', { class: 'logo', src: 'logo.png', alt: 'AUTO26.HU', onclick: () => go('#/'), style: 'cursor:pointer' }),
      h('div', { class: 'saved-box' }, h('div', { class: 'saved' }, 'Mentve ✓'), syncChip()),
      h('div', { class: 'plate-chip' + (plate ? '' : ' empty'), id: 'platechip' }, plate || 'RENDSZÁM')),
    h('nav', { class: 'stepper' }, PAGES.map((p, i) => h('button', { class: 'step' + (i === page ? ' cur' : '') + (i < page ? ' done' : ''), onclick: () => go(`#/e/${cur.id}/${i}`), 'aria-current': i === page ? 'step' : null }, h('span', { class: 'n' }, i + 1), p.short))));
  const main = h('main', {}, h('h1', {}, `${page + 1}. ${P.title}`));
  PAGE_RENDER[P.id](main);
  const nav = h('div', { class: 'nav' },
    h('button', { disabled: page === 0, onclick: () => go(`#/e/${cur.id}/${page - 1}`) }, '‹ Előző'),
    h('div', { class: 'pg' }, `${page + 1} / ${PAGES.length}`),
    page < PAGES.length - 1 ? h('button', { class: 'primary', onclick: () => go(`#/e/${cur.id}/${page + 1}`) }, 'Következő ›')
      : h('button', { class: 'primary', onclick: () => go('#/') }, 'Kész ✓'));
  app.append(top, main, nav);
  // aktív lépés a látótérbe
  const st = $('.step.cur'); st && st.scrollIntoView({ inline: 'center', block: 'nearest' });
}
function refreshPlate() { const c = $('#platechip'); if (!c) return; c.textContent = cur.f.plate || 'RENDSZÁM'; c.classList.toggle('empty', !cur.f.plate); }

// swipe lapozás (nem a sérülés-oldalon)
let sx = 0, sy = 0;
document.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
document.addEventListener('touchend', e => {
  if (!cur || PAGES[page].id === 'serules' || $('dialog[open]') || e.target.closest('input,textarea,.stepper')) return;
  const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
  if (Math.abs(dx) > 110 && Math.abs(dx) > Math.abs(dy) * 2.2) {
    const n = page + (dx < 0 ? 1 : -1); if (n >= 0 && n < PAGES.length) go(`#/e/${cur.id}/${n}`);
  }
}, { passive: true });

// ---------- űrlap mezők ----------
function seg(def, rerender) {
  const wrap = h('div', { class: 'seg', role: 'group', 'aria-label': def.label });
  def.opts.forEach(o => {
    const bad = /hibás|cserére|sérült|erősen|nincs$/i.test(o) && !/^nincs$/.test(o) ? ' bad' : '';
    wrap.append(h('button', { type: 'button', class: bad.trim(), 'aria-pressed': cur.f[def.k] === o, onclick: () => {
      cur.f[def.k] = cur.f[def.k] === o ? undefined : o; touch(); rerender();
    } }, o));
  });
  return wrap;
}
function fieldsBlock(defs, host) {
  const box = h('div', { class: 'fields' });
  const draw = () => {
    box.innerHTML = '';
    defs.forEach(d => {
      if (d.showIf && !d.showIf(cur.f)) return;
      const id = 'f_' + d.k; let inp;
      if (d.type === 'seg') inp = seg(d, () => { const y = scrollY; draw(); scrollTo(0, y); });
      else if (d.type === 'area') inp = h('textarea', { id, rows: d.rows || 3, oninput: e => { cur.f[d.k] = e.target.value; touch(); } }, cur.f[d.k] || '');
      else {
        const isDate = d.type === 'date';
        inp = h('input', { id, type: d.type === 'number' ? 'number' : 'text', inputmode: d.type === 'number' || isDate ? 'numeric' : null, maxlength: isDate ? 10 : null, autocapitalize: d.upper ? 'characters' : null, autocomplete: 'off', placeholder: isDate ? 'ÉÉÉÉ.HH.NN' : d.ph || '', value: cur.f[d.k] ?? '',
          oninput: e => { if (isDate) { const g = e.target.value.replace(/\D/g, '').slice(0, 8); e.target.value = g.slice(0, 4) + (g.length > 4 ? '.' + g.slice(4, 6) : '') + (g.length > 6 ? '.' + g.slice(6, 8) : ''); } if (d.upper) { e.target.value = e.target.value.toUpperCase(); } cur.f[d.k] = e.target.value; if (d.k === 'plate') refreshPlate(); touch(); } });
        if (d.unit) inp = h('div', { class: 'unit' }, inp, h('span', {}, d.unit));
      }
      box.append(h('div', { class: 'field' + (d.type === 'area' ? ' wide' : '') }, h('label', { class: 'lbl', for: id }, d.label), inp));
    });
  };
  draw(); host.append(box);
}
const card = (...k) => h('div', { class: 'card' }, ...k);

// ---------- checkbox oldalak ----------
function checkPage(host, key) {
  const S = SECTIONS[key];
  cur.checks[key] = cur.checks[key] || [];
  const sel = new Set(cur.checks[key]);
  const countEl = h('span', { class: 'count' });
  const upd = () => { countEl.textContent = `${key === 'muszaki' ? sel.size + (cur.checks.klima?.length || 0) : sel.size} kijelölve`; };
  const search = h('input', { class: 'search', type: 'text', placeholder: 'Keresés…', 'aria-label': 'Keresés', oninput: e => {
    const q = e.target.value.trim().toLowerCase();
    host.querySelectorAll('.opt').forEach(o => o.classList.toggle('hide', q && !o.textContent.toLowerCase().includes(q)));
  } });
  host.append(h('div', { class: 'toolbar' }, search, countEl,
    h('button', { class: 'btn-sm', onclick: () => { if (!sel.size || confirm('Töröljük az oldal összes jelölését?')) { sel.clear(); cur.checks[key] = []; if (key === 'muszaki') cur.checks.klima = []; touch(); renderEditor(); } } }, 'Mind törlése')));
  S.groups.forEach(g => {
    if (g.name) host.append(h('h2', {}, g.name));
    const grid = h('div', { class: 'grid' });
    g.items.forEach(label => {
      const id = slug(label);
      const isOn = () => g.radio ? (cur.checks[g.key] || [])[0] === id : sel.has(id);
      const el = h('label', { class: 'opt' + (g.radio ? ' radio' : '') + (isOn() ? ' on' : '') },
        h('input', { type: 'checkbox', checked: isOn() }), h('span', { class: 'box', html: CHECK }), h('span', { class: 't' }, label));
      const inp = el.firstChild;
      inp.addEventListener('change', () => {
        if (g.radio) {
          const was = (cur.checks[g.key] || [])[0] === id;
          cur.checks[g.key] = was ? [] : [id];
          grid.querySelectorAll('.opt').forEach(o => { o.classList.remove('on'); o.firstChild.checked = false; });
          if (!was) { el.classList.add('on'); inp.checked = true; }
        } else {
          inp.checked ? sel.add(id) : sel.delete(id);
          el.classList.toggle('on', inp.checked); cur.checks[key] = [...sel];
        }
        upd(); touch();
      });
      grid.append(el);
    });
    host.append(grid);
  });
  upd();
}

// ---------- oldalak ----------
const PAGE_RENDER = {
  alap(m) {
    m.append(card(h('h2', { style: 'margin-top:0' }, 'Gépjármű azonosító paraméterek')));
    fieldsBlock(FORMS.azonosito, m.lastChild);
    m.append(card(h('h2', { style: 'margin-top:0' }, 'Dokumentumok')));
    fieldsBlock(FORMS.dokumentumok, m.lastChild);
  },
  muszaki: m => checkPage(m, 'muszaki'),
  kenyelmi: m => checkPage(m, 'kenyelmi'),
  biztonsagi: m => checkPage(m, 'biztonsagi'),
  egyeb: m => checkPage(m, 'egyeb'),
  allapot(m) {
    m.append(card(h('h2', { style: 'margin-top:0' }, 'Tisztasági állapot')));
    fieldsBlock(FORMS.tisztasag, m.lastChild);
    m.append(card(h('h2', { style: 'margin-top:0' }, 'Műszaki állapot')));
    fieldsBlock(FORMS.muszakiallapot, m.lastChild);
  },
  szerviz(m) {
    m.append(card()); fieldsBlock(FORMS.szerviz, m.lastChild);
    m.append(card(h('h2', { style: 'margin-top:0' }, 'Gumiabroncsok és felnik')));
    fieldsBlock(FORMS.gumi, m.lastChild);
  },
  serules: renderDamage,
  osszegzes: renderSummary
};

// ---------- sérülés / rétegvastagság ----------
function renderDamage(m) {
  cur.pins = cur.pins.filter(p => p.view === 'all'); // régi, nézetenkénti jelölések eldobása
  const L = layoutOf(cur), V = CAR;
  const typeSeg = h('div', { class: 'seg', style: 'margin-bottom:12px' },
    h('button', { 'aria-pressed': dmgType === 'damage', onclick: () => { dmgType = 'damage'; renderEditor(); } }, '● Sérülés'),
    h('button', { 'aria-pressed': dmgType === 'paint', onclick: () => { dmgType = 'paint'; renderEditor(); } }, '■ Rétegvastagság eltérés'));
  const zoom = h('div', { class: 'viewtabs' }, [['1×', 1], ['1,7×', 1.7], ['2,5×', 2.5]].map(([l, z]) =>
    h('button', { 'aria-pressed': dmgZoom === z, onclick: () => { dmgZoom = z; renderEditor(); } }, '🔍 ' + l)));
  const canvas = h('div', { class: 'canvas' + (dmgZoom === 1 ? ' fit' : ''), style: `aspect-ratio:${V.w}/${V.h};width:${dmgZoom * 100}%` });
  canvas.innerHTML = `<svg viewBox="0 0 ${V.w} ${V.h}" role="img" aria-label="Autó kihajtott nézete"><defs><filter id="bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter></defs>${V.svg}</svg>`;
  const remap = () => {
    const svg = canvas.querySelector('svg');
    cur.pins.forEach(p => {
      if (p.layout === L) return;
      if (p.layout && p.panel) {
        const el = [...canvas.querySelectorAll('[data-p="' + p.panel + '"]')].sort((a, b) => { const A = a.getBBox(), B = b.getBBox(); return B.width * B.height - A.width * A.height; })[0];
        // a zónák rajz-koordinátában vannak (nincs transform), így a bbox közepe közvetlenül használható
        if (el) { const b = el.getBBox(); p.x = +((b.x + b.width / 2) / V.w).toFixed(4); p.y = +((b.y + b.height / 2) / V.h).toFixed(4); }
      }
      p.layout = L;
    });
  };
  const drawPins = () => {
    canvas.querySelectorAll('.pin').forEach(p => p.remove());
    canvas.querySelectorAll('.pn').forEach(n => n.classList.remove('hit-d', 'hit-p'));
    cur.pins.forEach(p => { if (p.panel) canvas.querySelectorAll('[data-p="' + p.panel + '"]').forEach(n => n.classList.add(p.type === 'paint' ? 'hit-p' : 'hit-d')); });
    cur.pins.forEach(p => {
      const n = cur.pins.indexOf(p) + 1;
      canvas.append(h('button', { class: 'pin' + (p.type === 'paint' ? ' paint' : ''), style: `left:${p.x * 100}%;top:${p.y * 100}%`, 'aria-label': `Jelölés ${n}`,
        onclick: e => { e.stopPropagation(); openPin(p); } }, n));
    });
  };
  canvas.addEventListener('click', e => {
    const r = canvas.getBoundingClientRect();
    const pn = e.target.closest && e.target.closest('[data-p]');
    if (!onCar((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)) { toast('Csak az autóra tehetsz jelölést'); return; }
    const p = { id: uid(), panel: pn ? pn.dataset.p : '', view: 'all', layout: L, x: +((e.clientX - r.left) / r.width).toFixed(4), y: +((e.clientY - r.top) / r.height).toFixed(4), type: dmgType, sub: '', thick: '', note: '', photos: [] };
    cur.pins.push(p); touch(); drawPins(); openPin(p, true);
  });
  drawPins();
  setTimeout(() => { if (cur.pins.some(p => p.layout !== L)) { remap(); drawPins(); touch(); } }, 0);
  // jelölések listája az ábra alatt, típus szerint lenyitható csoportokban (a nyitott állapot megmarad)
  const group = (type, title) => {
    const items = cur.pins.map((p, i) => [p, i]).filter(([p]) => p.type === type);
    return h('details', { class: 'acc', open: dmgOpen[type], ontoggle: e => { dmgOpen[type] = e.target.open; } },
      h('summary', {}, h('span', { class: 'pin' + (type === 'paint' ? ' paint' : '') }, items.length), h('b', {}, title), h('span', { class: 'chev', 'aria-hidden': 'true' }, '›')),
      h('div', { class: 'acc-body' }, items.length ? items.map(([p, i]) => h('div', { class: 'pinrow', onclick: () => openPin(p) },
        h('span', { class: 'pin' + (p.type === 'paint' ? ' paint' : '') }, i + 1),
        h('div', { class: 'info' }, h('b', {}, pinTitle(p)), h('span', {}, [p.panel || 'Karosszéria', p.note].filter(Boolean).join(' · '))),
        p.photos[0] ? h('img', { src: p.photos[0], alt: '' }) : null))
        : h('div', { class: 'acc-empty' }, 'Nincs ilyen jelölés.')));
  };
  m.append(h('div', { class: 'dmg-wrap' },
    h('div', { class: 'dmg-tools' }, typeSeg, zoom),
    h('div', { class: 'canvas-card zoomwrap' }, canvas),
    h('div', { class: 'hint' }, 'Koppints az ábrára a jelöléshez · koppints egy jelölésre a szerkesztéséhez'),
    h('div', {},
      h('h2', { style: 'margin-top:0' }, `Jelölések (${cur.pins.length})`),
      cur.pins.length ? null : h('div', { class: 'acc-empty' }, 'Még nincs jelölés. Koppints az autó ábrájára oda, ahol sérülés vagy rétegvastagság-eltérés van.'),
      group('damage', 'Sérülések'),
      group('paint', 'Rétegvastagság eltérések'),
      h('h2', {}, 'Korábbi sérülések / javítások leírása'),
      h('textarea', { rows: 5, placeholder: 'Pl. 2022-ben első lökhárító javítva…', oninput: e => { cur.prior = e.target.value; touch(); } }, cur.prior || ''))));
}
const pinTitle = p => p.type === 'paint' ? `Rétegvastagság eltérés${p.thick ? ' · ' + p.thick + ' µm' : ''}` : `Sérülés${p.sub ? ' · ' + p.sub : ''}`;

function openPin(p, isNew) {
  const dlg = $('#dlg');
  const draw = () => {
    dlg.innerHTML = '';
    const typeSeg = h('div', { class: 'seg' },
      h('button', { 'aria-pressed': p.type === 'damage', onclick: () => { p.type = 'damage'; touch(); draw(); } }, '● Sérülés'),
      h('button', { 'aria-pressed': p.type === 'paint', onclick: () => { p.type = 'paint'; touch(); draw(); } }, '■ Rétegvastagság'));
    const subs = p.type === 'damage'
      ? h('div', {}, h('label', { class: 'lbl', style: 'display:block;margin:14px 0 6px;font-size:13px;font-weight:600;color:var(--mut)' }, 'Sérülés típusa'),
          h('div', { class: 'chips' }, DAMAGE_SUBS.map(s => h('button', { 'aria-pressed': p.sub === s, onclick: () => { p.sub = p.sub === s ? '' : s; touch(); draw(); } }, s))))
      : h('div', { class: 'field', style: 'margin-top:14px' }, h('label', { class: 'lbl', style: 'display:block;margin-bottom:6px;font-size:13px;font-weight:600;color:var(--mut)' }, 'Mért rétegvastagság'),
          h('div', { class: 'unit' }, h('input', { type: 'number', inputmode: 'numeric', value: p.thick, oninput: e => { p.thick = e.target.value; touch(); } }), h('span', {}, 'µm')));
    const photos = h('div', { class: 'photos' },
      p.photos.map((src, i) => h('div', { class: 'ph' }, h('img', { src, alt: 'Csatolt fotó' }), h('button', { 'aria-label': 'Fotó törlése', onclick: () => { p.photos.splice(i, 1); touch(); draw(); } }, '×'))),
      h('label', { class: 'addph' }, '📷 Fotó hozzáadása', h('input', { type: 'file', accept: 'image/*', multiple: true, style: 'display:none', onchange: async e => {
        for (const f of e.target.files) { try { p.photos.push(await compress(f)); } catch { toast('Nem sikerült a képet beolvasni'); } }
        touch(); draw();
      } })));
    dlg.append(h('div', { class: 'sheet' },
      h('h3', {}, `Jelölés #${cur.pins.indexOf(p) + 1} · ${p.panel || 'Karosszéria'}`),
      typeSeg, subs,
      h('div', { class: 'field', style: 'margin-top:14px' }, h('label', { class: 'lbl', style: 'display:block;margin-bottom:6px;font-size:13px;font-weight:600;color:var(--mut)' }, 'Megjegyzés'),
        h('textarea', { rows: 3, oninput: e => { p.note = e.target.value; touch(); } }, p.note)),
      h('div', { style: 'margin-top:14px' }, photos),
      h('div', { class: 'row-actions' },
        h('button', { class: 'ghost-btn danger', onclick: () => { cur.pins = cur.pins.filter(x => x !== p); touch(); dlg.close(); renderEditor(); } }, 'Jelölés törlése'),
        h('button', { class: 'primary-btn', onclick: () => dlg.close() }, 'Kész'))));
  };
  draw();
  dlg.onclose = () => { dlg.onclose = null; if (cur) renderEditor(); };
  dlg.showModal();
}
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg') e.target.close(); });

// ---------- összegzés ----------
function renderSummary(m) {
  const f = cur.f, v = k => f[k] || '–';
  const dl = rows => h('dl', {}, rows.filter(r => r[1] || r[1] === 0).flatMap(([k, val]) => [h('dt', {}, k), h('dd', {}, String(val))]));
  const extrasText = [];
  m.append(h('div', { class: 'toolbar no-print' },
    h('button', { class: 'ghost-btn', onclick: () => print() }, '🖨 Nyomtatás / PDF'),
    h('button', { class: 'ghost-btn', onclick: () => download(cur) }, '⬇ Mentés JSON-ként')));
  m.append(h('div', { class: 'card sum' }, h('h2', { style: 'margin-top:0' }, 'Gépjármű'),
    dl([['Rendszám', f.plate], ['Gyártmány / típus', [f.make, f.model].filter(Boolean).join(' ')], ['Kivitel', f.body], ['Szín', f.color], ['Km állás', f.km && f.km + ' km'], ['Váltó', f.gearbox],
      ['Tulajdonosok száma', f.owners], ['Biztosítás', f.insurance], ['Magyarországi', f.hu], ['Matrica', f.vignette],
      ['Forgalmi engedély', [f.doc_reg, f.doc_reg_valid && 'érvényes: ' + f.doc_reg_valid].filter(Boolean).join(', ')],
      ['Törzskönyv', [f.doc_title, f.doc_title_why].filter(Boolean).join(' – ')],
      ['Szervizkönyv', [f.doc_service, f.doc_service_until && 'vezetve: ' + f.doc_service_until].filter(Boolean).join(', ')],
      ['Rendszeresen szervizelt', f.serviced], ['Utolsó szervíz', f.last_service_km && f.last_service_km + ' km']])));
  Object.entries(SECTIONS).forEach(([key, S]) => {
    const labels = [];
    S.groups.forEach(g => g.items.forEach(l => {
      const id = slug(l);
      if (g.radio ? (cur.checks[g.key] || [])[0] === id : (cur.checks[key] || []).includes(id)) labels.push(g.radio ? `${g.name}: ${l}` : l);
    }));
    extrasText.push(`${S.title}: ${labels.join(', ') || '–'}`);
    m.append(h('div', { class: 'card sum' }, h('h2', { style: 'margin-top:0' }, `${S.title} (${labels.length})`),
      labels.length ? h('div', { class: 'tags' }, labels.map(l => h('span', {}, l))) : h('span', { style: 'color:var(--mut)' }, 'Nincs kijelölve')));
  });
  m.append(h('div', { class: 'toolbar no-print' }, h('button', { class: 'ghost-btn', onclick: async () => {
    const txt = extrasText.join('\n\n');
    try { await navigator.clipboard.writeText(txt); toast('Extrák a vágólapon'); } catch { prompt('Másold ki:', txt); }
  } }, '📋 Extrák másolása (hasznaltauto.hu-hoz)')));
  const cond = FORMS.tisztasag.concat(FORMS.muszakiallapot, FORMS.gumi, FORMS.szerviz).map(d => [d.label, f[d.k]]);
  m.append(h('div', { class: 'card sum' }, h('h2', { style: 'margin-top:0' }, 'Állapot, szerviz, gumiabroncsok'), dl(cond)));
  m.append(h('div', { class: 'card sum' }, h('h2', { style: 'margin-top:0' }, `Sérülések és rétegvastagság (${cur.pins.length})`),
    cur.prior ? h('p', {}, h('b', {}, 'Korábbi sérülések/javítások: '), cur.prior) : null,
    cur.pins.length ? cur.pins.map((p, i) => h('div', { style: 'margin:10px 0' },
      h('b', {}, `${i + 1}. ${pinTitle(p)}`), ` · ${p.panel || 'Karosszéria'}`, p.note ? h('div', {}, p.note) : null,
      p.photos.length ? h('div', { class: 'sum-photos' }, p.photos.map(s => h('img', { src: s, alt: '' }))) : null)) : h('span', { style: 'color:var(--mut)' }, 'Nincs jelölés')));
}

// ---------- indulás ----------
(async () => {
  await DB.open();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  Sync.onStatus(updateSyncChips);
  if (Sync.enabled && !(await Sync.init())) return renderLogin();
  start();
})();
function start() {
  route();
  Sync.sync().then(changed => { if (changed && !location.hash.startsWith('#/e/')) renderList(); });
}

// ---------- bejelentkezés / szinkron állapot ----------
const SYNC_TXT = { busy: '☁ Szinkronizálás…', pending: '☁ Feltöltésre vár…', ok: '☁ Szinkronizálva', offline: '⚠ Offline – helyben mentve', error: '⚠ Szinkron hiba' };
function syncChip() { const el = h('div', { class: 'sync-chip' }); paintChip(el, Sync.status); return el; }
function paintChip(el, s) { el.textContent = SYNC_TXT[s] || ''; el.dataset.s = s; el.hidden = !SYNC_TXT[s]; }
function updateSyncChips(s) { document.querySelectorAll('.sync-chip').forEach(el => paintChip(el, s)); }
function renderLogin(msg) {
  const app = $('#app'); app.innerHTML = '';
  const err = h('div', { class: 'login-err' }, msg || '');
  const email = h('input', { type: 'email', autocomplete: 'username', placeholder: 'nev@auto26.hu', required: true });
  const pw = h('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Jelszó', required: true });
  const btn = h('button', { class: 'primary-btn', type: 'submit' }, 'Belépés');
  const form = h('form', { class: 'card login', onsubmit: async e => {
    e.preventDefault(); err.textContent = ''; btn.disabled = true; btn.textContent = 'Belépés…';
    try { await Sync.signIn(email.value.trim(), pw.value); start(); }
    catch (x) { err.textContent = /invalid/i.test(x.message || '') ? 'Hibás e-mail cím vagy jelszó.' : 'Nem sikerült belépni: ' + (navigator.onLine ? x.message : 'nincs internetkapcsolat.'); btn.disabled = false; btn.textContent = 'Belépés'; }
  } },
    h('h1', {}, 'Bejelentkezés'),
    h('p', { class: 'login-sub' }, 'Gépjármű állapotfelmérő lap – csak az Auto26 felmérőinek.'),
    h('label', { class: 'fl' }, h('span', {}, 'E-mail cím'), email),
    h('label', { class: 'fl' }, h('span', {}, 'Jelszó'), pw),
    err, btn);
  app.append(h('header', { class: 'top' }, h('div', { class: 'top-row', style: 'padding-bottom:10px' }, h('img', { class: 'logo', src: 'logo.png', alt: 'AUTO26.HU' }))),
    h('main', {}, form));
  email.focus();
}
async function logout() {
  const n = await Sync.unsyncedCount();
  if (n && !confirm(`${n} felmérés még nincs feltöltve a felhőbe. Ha most kilépsz, ezek csak ezen az eszközön maradnak meg. Kilépsz?`)) return;
  await Sync.signOut(); renderLogin();
}
