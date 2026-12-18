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
// saját megerősítő ablak a böngésző confirm() helyett; Promise<boolean>
function ask(title, text, okText = 'OK', danger = false) {
  return new Promise(res => {
    let d = $('#ask');
    if (!d) { d = h('dialog', { id: 'ask', class: 'ask' }); document.body.append(d); d.addEventListener('click', e => { if (e.target === d) d.fin(false); }); }
    // az eredményt közvetlenül adjuk vissza (nem a „close” eseményből); Esc / háttérre koppintás = Mégse
    let done = false;
    d.fin = v => { if (done) return; done = true; if (d.open) d.close(); res(v); };
    d.oncancel = e => { e.preventDefault(); d.fin(false); };
    d.onclose = () => { if (!d.open) d.fin(false); };   // egy előző ablak késve érkező „close” eseménye ne zárja le az újat
    d.replaceChildren(h('div', { class: 'sheet ask-box', tabindex: -1, autofocus: true },
      h('h3', {}, title), text ? h('p', {}, text) : null,
      h('div', { class: 'row-actions' },
        h('button', { class: 'ghost-btn ask-no', onclick: () => d.fin(false) }, 'Mégse'),
        h('button', { class: 'ask-ok' + (danger ? ' danger' : ''), onclick: () => d.fin(true) }, okText))));
    d.showModal();
  });
}
// egyszerű, egységes vonalas ikonok (emoji helyett: minden telefonon ugyanúgy néznek ki, a szöveg színét veszik fel)
const ICONS = {
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  sync: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3Z"/><circle cx="12" cy="13" r="3.5"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  swap: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  open: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M16 13H8M16 17H8"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  zoom: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/>',
  print: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9Z"/>',
  cloudok: '<path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9Z"/><path d="m9 13.5 2 2 4-4"/>',
  cloudoff: '<path d="m2 2 20 20"/><path d="M5.8 5.8A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.3-.2"/><path d="M21.5 15.6A4.5 4.5 0 0 0 17.5 10h-1.8A7 7 0 0 0 10 5.2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z"/>'
};
// keresőmező ikonnal
const searchBox = inp => h('div', { class: 'search-wrap' }, ico('search'), inp);
// „✓ …” / „⚠ …” szöveg megjelenítése ikonnal (a jelölő karakter belül marad, ez alapján dől el, hibás-e)
function noteContent(el, t) {
  const m = /^([✓⚠])\s*/.exec(t || '');
  el.replaceChildren(...(m ? [ico(m[1] === '⚠' ? 'alert' : 'check'), h('span', {}, t.slice(m[0].length))] : [t || '']));
}
const ico = n => h('span', { class: 'ic', 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>` });
// van-e kamera közvetlen indítására lehetőség (telefon, tablet); asztali gépen csak feltöltés
function canCapture() { return !!(window.matchMedia && matchMedia('(pointer: coarse)').matches); }
// fotó gomb: capture = kamera közvetlenül, különben galéria / fájl
function photoBtn(cls, icon, text, capture, multiple, onFiles) {
  return h('label', { class: cls }, ico(icon), h('span', {}, text),
    h('input', { type: 'file', accept: 'image/*', capture: capture ? 'environment' : null, multiple: multiple || null, style: 'display:none',
      onchange: async e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) await onFiles(fs); } }));
}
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
let dmgType = 'paint';     // a telepi felmérés először rétegvastagságot mér
let dmgArea = 'ext';       // 'ext' = külső ábra, 'int' = belső tér
let dmgView = 'muszerfal'; // a belső tér aktív képe (INT_VIEWS)
let telepiTab = 'jelol';   // a telepi felmérés aktív része (TELEPI_TABS)
let equipTab = 'muszaki';  // a felszereltség aktív része (EQUIP_TABS)
let lastGroup = null;      // melyik almenü volt kint (a kicsúszó animáció csak váltáskor fusson)
const subKey = pid => pid === 'telepi' ? telepiTab : pid === 'felszereltseg' ? equipTab : null;
const setSub = (pid, k) => { if (pid === 'telepi') telepiTab = k; else if (pid === 'felszereltseg') equipTab = k; };
// a teljes lépéssor almenükkel együtt: az Előző / Következő ezen megy végig
const FLOW = () => PAGES.flatMap((P, i) => SUBS[P.id] ? SUBS[P.id].map(([k]) => ({ page: i, sub: k })) : [{ page: i, sub: null }]);
const flowIdx = () => FLOW().findIndex(s => s.page === page && s.sub === subKey(PAGES[page].id));
const goFlow = s => go(`#/e/${cur.id}/${s.page}${s.sub ? '/' + s.sub : ''}`);
const subLabel = (pid, k) => (SUBS[pid].find(x => x[0] === k) || [])[1] || '';
// az almenü gombjának jelzése: hány jelölés / kész-e (az oldalra lépéskor frissül)
function subStat(pid, k) {
  if (pid === 'felszereltseg') {
    const n = pageSecs(k).reduce((a, s) => a + (cur.checks[s] || []).length, 0) + (k === 'muszaki' ? (cur.checks.klima || []).length : 0);
    return n ? String(n) : '';
  }
  if (k === 'jelol') return cur.pins.length ? String(cur.pins.length) : '';
  const ids = { gumi: ['gumi'], allapot: ['tisztasag', 'muszakiallapot', 'szerviz'] }[k] || [];
  return ids.some(id => FORMS[id].some(d => { const x = cur.f[d.k]; return x || x === 0; })) ? '✓' : '';
}
let dmgSel = null;   // iPad vízszintesen a jobb panelben szerkesztett jelölés azonosítója
const wideDmg = () => matchMedia('(min-width:1024px)').matches;
const dmgOpen = { damage: false, paint: false };   // jelöléslista-csoportok nyitott állapota
let saveT;

// a felmérő neve a belépett felhasználóból (név, ha meg van adva a Supabase-ben, különben e-mail)
// a belépett felmérő neve (a fiókban tárolva; offline mentés esetén az eszközön is)
const userName = () => (typeof Sync !== 'undefined' && Sync.user) ? (Sync.user.user_metadata?.name || localStorage.getItem('auto26_name_' + Sync.user.id) || '') : '';
const inspectorName = () => userName() || ((typeof Sync !== 'undefined' && Sync.user?.email) || '');
const newRec = () => ({ id: uid(), created: Date.now(), updated: Date.now(), f: { inspector: inspectorName() || undefined }, checks: {}, pins: [], prior: '' });
let focusField = null;    // az összegzés hiánylistájáról ide ugrunk
let listQ = '';           // a lista keresőmezőjének tartalma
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
// v5: „kiterített” elrendezés, mint a papír lapon (v4: öt külön nézet)
const LAYOUT = 'v5', layoutOf = () => LAYOUT;
// panelenként a legnagyobb azonos nevű zóna egy biztosan belső pontja (gen-car.py: anchors)
const ZONE_C = Object.fromEntries(Object.entries(CAR_ART.anchors || {}).map(([n, [x, y]]) => [n, { x, y }]));
// régi felszereltség-azonosítók átvétele (kiegészítő felszereltség külön rovat, átnevezett feliratok); true, ha változott
function migrateChecks(r) {
  let changed = false; const c = r.checks || (r.checks = {});
  Object.entries(c).forEach(([sec, ids]) => { if (Array.isArray(ids)) ids.slice().forEach(id => {
    const to = CHECK_REMAP[`${sec}/${id}`]; if (!to) return;
    const [ns, nid] = to.split('/'); c[sec] = c[sec].filter(x => x !== id);
    c[ns] = c[ns] || []; if (!c[ns].includes(nid)) c[ns].push(nid); changed = true;
  }); });
  const map = x => CHECK_REMAP[x] || x, ai = r.ai;
  if (ai) {
    if (ai.pre && ai.pre.some(x => CHECK_REMAP[x])) { ai.pre = [...new Set(ai.pre.map(map))]; changed = true; }
    ((ai.trim && ai.trim.candidates) || []).forEach(k => ['matching', 'optional', 'typical_missing'].forEach(f => {
      if (k[f] && k[f].some(x => CHECK_REMAP[x])) { k[f] = k[f].map(map); changed = true; } }));
  }
  return changed;
}
// régi elrendezésű jelölések: a panel neve alapján az új rajz azonos nevű elemének közepére kerülnek
// (azonos panelen több jelölés kicsit eltolva, hogy ne takarják egymást). true, ha változott valami.
function migratePins(r) {
  const seen = {}; let changed = false;
  r.pins.forEach(p => {
    // régi sérüléstípus-nevek átvétele (a pilot adatai nem vesznek el)
    if (!p.subs) {
      if (p.sub && DAMAGE_SUB_MAP[p.sub]) p.sub = DAMAGE_SUB_MAP[p.sub];
      else if (p.sub === 'Hiányzik') { p.sub = 'Egyéb'; p.note = ['Hiányzik', p.note].filter(Boolean).join(' – '); }
      p.subs = p.sub ? [p.sub] : []; changed = true;   // több típus is jelölhető (p.sub = a régi, összefűzött alak)
    }
    if (!p.area) { p.area = 'ext'; changed = true; }
    if (p.area === 'int' && !p.iview) { migrateIntPin(p); changed = true; }
    if (p.area === 'int' || p.layout === LAYOUT) return;
    const c = p.panel && ZONE_C[p.panel];
    if (c) { const k = seen[p.panel] = (seen[p.panel] || 0) + 1; p.x = +(c.x + (k - 1) * 0.02).toFixed(4); p.y = +(c.y + (k - 1) * 0.012).toFixed(4); }
    p.layout = LAYOUT; changed = true;
  });
  return changed;
}
// a korábbi, kiterített belső rajz zónái → az új képes nézetek zónái (a jelölés a zóna közepére kerül)
const INT_OLD = { 'Mennyezet': ['tetokarpit', 'Mennyezet'], 'Padló / szőnyeg': ['padlo', 'Utastér padló'], 'Műszerfal': ['muszerfal', 'Műszerfal'], 'Kijelző / rádió': ['muszerfal', 'Kijelző / rádió'],
  'Kesztyűtartó': ['muszerfal', 'Kesztyűtartó'], 'Kormány': ['muszerfal', 'Kormány'], 'Középkonzol': ['konzol', 'Középkonzol'], 'Váltó / váltógomb': ['konzol', 'Váltó / váltógomb'],
  'Bal első ülés (ülőlap)': ['ulesek-elol', 'Ülőlap (elölnézet)', 'Bal'], 'Bal első ülés (háttámla)': ['ulesek-elol', 'Háttámla (elölnézet)', 'Bal'],
  'Jobb első ülés (ülőlap)': ['ulesek-elol', 'Ülőlap (elölnézet)', 'Jobb'], 'Jobb első ülés (háttámla)': ['ulesek-elol', 'Háttámla (elölnézet)', 'Jobb'],
  'Hátsó ülés (ülőlap)': ['ulesek-hatul', 'Ülőlap (közép)'], 'Hátsó ülés (háttámla)': ['ulesek-hatul', 'Háttámla (bal)'],
  'Bal első ajtókárpit': ['ajtok', 'Bal első ajtó – kárpit'], 'Bal hátsó ajtókárpit': ['ajtok', 'Bal hátsó ajtó – kárpit'],
  'Jobb első ajtókárpit': ['ajtok', 'Jobb első ajtó – kárpit'], 'Jobb hátsó ajtókárpit': ['ajtok', 'Jobb hátsó ajtó – kárpit'], 'Csomagtér': ['padlo', 'Csomagtér padló'] };
function migrateIntPin(p) {
  const [vid, zone, side] = INT_OLD[p.panel] || ['muszerfal', ''];
  const v = INT_VIEWS.find(x => x.id === vid), z = v.zones.find(x => x[0] === zone);
  p.iview = vid; p.panel = zone; if (side) p.side = side;
  p.x = z ? +(z[2] / v.w).toFixed(4) : .5; p.y = z ? +(z[3] / v.h).toFixed(4) : .5; p.layout = LAYOUT;
}
// csak az autó sziluettjére lehet jelölést tenni (± pár egység tűréssel)
const hitOf = art => { try { return { ctx: document.createElement('canvas').getContext('2d'), paths: art.hit.map(d => new Path2D(d)) }; } catch { return null; } };
const HITS = new Map();
const onArt = (art, fx, fy) => {
  if (!HITS.has(art)) HITS.set(art, hitOf(art));
  const HIT = HITS.get(art); if (!HIT) return true;
  const X = fx * art.w, Y = fy * art.h;
  for (const [dx, dy] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]])
    if (HIT.paths.some(p => HIT.ctx.isPointInPath(p, X + dx, Y + dy))) return true;
  return false;
};
// a belső tér képes nézetei (belso-nezetek.js): a kép + a koppintható zónák, ugyanolyan szerkezetben, mint a CAR
const INTS = {};
const intArt = id => INTS[id] || (INTS[id] = (v => ({ w: v.w, h: v.h, hit: v.hit, id: v.id, img: v.img,
  svg: `<image href="${v.img}" width="${v.w}" height="${v.h}" pointer-events="none"/><g>${v.zones.map(([n, d]) => P(n, d)).join('')}</g>` }))(INT_VIEWS.find(x => x.id === id) || INT_VIEWS[0]));
const artOf = (area, view) => area === 'int' ? intArt(view || dmgView) : CAR;
CAR.hit = CAR_ART.hit;
// a jelölés sorszáma típusonként 1-től (a külső jelölések előbb, aztán a belsők); 0-alapú
const pidx = (pins, p) => pins.filter(x => x.type === p.type).sort((a, b) => (a.area === 'int') - (b.area === 'int')).indexOf(p);
const subsOf = p => p.subs || (p.sub ? [p.sub] : []);
const subsText = p => subsOf(p).join(' + ');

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

// ---------- betöltés (skeleton) ----------
// 200 ms-nál rövidebb betöltésnél nem jelenik meg; 10 mp után hibaüzenet és „Újra” gomb (DESIGN 5/c)
const sk = (w, hgt, extra = '') => h('span', { class: 'skeleton', style: `width:${w};height:${hgt}px;${extra}` });
function skeletonView(kind) {
  const top = h('header', { class: 'top', 'aria-hidden': 'true' }, h('div', { class: 'top-row', style: 'padding-bottom:10px' }, h('img', { class: 'logo', src: 'logo.png', alt: '' }), sk('90px', 28)));
  if (kind === 'list') return [top, h('main', { 'aria-busy': 'true' }, h('div', { class: 'list' }, [0, 1, 2, 3].map(() =>
    h('div', { class: 'item', style: 'cursor:default;flex-direction:column;align-items:stretch;gap:8px' }, sk('38%', 18), sk('62%', 13), sk('30%', 12)))))];
  return [top, h('main', { 'aria-busy': 'true' }, sk('40%', 28, 'margin:6px 0 16px'),
    h('div', { class: 'card' }, sk('30%', 18, 'margin-bottom:14px'), h('div', { class: 'fields' }, [0, 1, 2, 3, 4, 5].map(() => h('div', {}, sk('40%', 12, 'margin-bottom:8px'), sk('100%', 44))))))];
}
// futtat egy betöltést; ha lassú, skeletont mutat, ha nagyon lassú, hibát
async function withSkeleton(kind, job) {
  const app = $('#app');
  const t1 = setTimeout(() => app.replaceChildren(...skeletonView(kind)), 200);
  const t2 = setTimeout(() => app.replaceChildren(h('main', {}, h('div', { class: 'card missing' }, h('h2', { style: 'margin-top:0' }, 'A betöltés nem sikerült'),
    h('p', {}, 'Az adatok túl sokáig töltenek.'), h('button', { class: 'primary-btn', onclick: () => route() }, 'Újra')))), 10000);
  try { return await job(); } finally { clearTimeout(t1); clearTimeout(t2); }
}

// ---------- útvonalak ----------
function go(hash) { location.hash = hash; }
async function route() {
  const m = location.hash.match(/^#\/e\/([^/]+)\/(\d+)(?:\/([a-z]+))?/);
  if (!m) { cur = null; return renderList(); }
  if (!cur || cur.id !== m[1]) { cur = await withSkeleton('editor', () => DB.get(m[1])); if (!cur) return go('#/'); if (migrateChecks(cur)) touch(); }
  page = Math.min(+m[2], PAGES.length - 1);
  if (m[3] && (SUBS[PAGES[page].id] || []).some(([k]) => k === m[3])) setSub(PAGES[page].id, m[3]);
  renderEditor();
  window.scrollTo(0, 0);
  if (focusField) {
    const el = $(`.field[data-k="${focusField}"]`); focusField = null;
    if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); }
  }
}
window.addEventListener('hashchange', route);

// ---------- lista ----------
const initials = n => n.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
// hány kötelező adat hiányzik / hány mező hibás formátumú
const probCount = f => REQUIRED.filter(k => !f[k] && f[k] !== 0).length + badFields(f).length;
async function renderList() {
  const recs = (await withSkeleton('list', () => DB.all())).sort((a, b) => b.updated - a.updated);
  const app = $('#app'); app.innerHTML = '';
  const nm = userName();
  const open = r => { cur = null; go(`#/e/${r.id}/0`); };
  app.append(
    h('header', { class: 'top' }, h('div', { class: 'top-row', style: 'padding-bottom:10px' },
      h('img', { class: 'logo', src: 'logo.png', alt: 'AUTO26.HU' }),
      Sync.user ? h('div', { class: 'hdr-right' }, syncChip(),
        h('button', { class: 'avatar', 'aria-label': 'Fiók: ' + (nm || Sync.user.email), onclick: userMenu }, initials(nm || Sync.user.email))) : null)),
    h('main', {},
      h('h1', {}, 'Gépjármű állapotfelmérő lap'),
      recs.length ? listWithSearch(recs, r => {
        const miss = probCount(r.f), dirty = Sync.user && Sync.isDirty(r);
        return h('div', { class: 'item', role: 'button', tabindex: 0, onclick: () => open(r), onkeydown: e => { if (e.key === 'Enter') open(r); } },
          h('div', { class: 'main' },
            h('div', { class: 'pl' }, r.f.plate || 'Rendszám nélkül'),
            h('div', { class: 'sub' }, [r.f.make, r.f.model].filter(Boolean).join(' ') || 'Nincs megadva típus'),
            h('div', { class: 'sub' }, [new Date(r.updated).toLocaleString('hu-HU', { dateStyle: 'short', timeStyle: 'short' }), r.f.inspector].filter(Boolean).join(' · ')),
            h('div', { class: 'pills' },
              miss ? h('span', { class: 'pill amber' }, `${miss} hiányzó adat`) : h('span', { class: 'pill green' }, 'Kész ✓'),
              h('span', { class: 'pill' + (r.pins.length ? ' red' : '') }, `${r.pins.length} jelölés`),
              Sync.user ? h('span', { class: 'cloud' + (dirty ? ' wait' : ''), title: dirty ? 'Feltöltésre vár' : 'Felhőben' }, ico(dirty ? 'clock' : 'cloudok')) : null)),
          h('button', { class: 'more-btn', 'aria-label': 'Műveletek', onclick: e => { e.stopPropagation(); itemMenu(r); } }, '⋯'));
      }) : h('div', { class: 'empty-list' }, 'Még nincs felmérés. Indíts egy újat a lenti gombbal.')),
    h('div', { class: 'bottom-bar' },
      h('button', { class: 'primary-btn', onclick: newInspection }, '+ Új állapotfelmérés')));
}
// új felmérés: csak a rendszámot kérjük (a forgalmi nem az ügyfél előtt kerül sorra), a többi később, az adatlapon
function newInspection() {
  const dlg = $('#dlg'); delete dlg.dataset.lock; dlg.onclose = null; dlg.oncancel = null; dlg.innerHTML = '';
  let custom = false;
  const err = h('div', { class: 'login-err' });
  const inp = h('input', { type: 'text', class: 'plate-big', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', placeholder: 'ABC-123', 'aria-label': 'Rendszám', maxlength: 14,
    oninput: e => { err.textContent = ''; if (custom) e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9 -]/g, '').replace(/ {2,}/g, ' ').slice(0, 12); else remask(e.target, MASKS.plate, {}, ''); } });
  const valid = v => custom ? v.trim().length >= 2 : PLATE_RE.test(v);
  const customBox = h('input', { type: 'checkbox', onchange: e => { custom = e.target.checked; inp.value = custom ? inp.value : MASKS.plate.fmt(inp.value).v; inp.placeholder = custom ? 'Egyedi / külföldi' : 'ABC-123'; inp.focus(); } });
  dlg.append(h('form', { class: 'sheet', style: 'display:grid;gap:12px', onsubmit: async e => {
    e.preventDefault();
    const v = inp.value.trim();
    if (!valid(v)) { err.textContent = custom ? 'Add meg a rendszámot.' : 'Hiányos rendszám (ABC-123 vagy AA BC-123).'; inp.focus(); return; }
    const key = x => String(x || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if ((await DB.all()).some(r => key(r.f.plate) === key(v)) && !(await ask('Van már ilyen rendszámú felmérés', `${v}: biztosan újat indítasz?`, 'Új felmérés'))) return;
    const r = newRec(); r.f.plate = v; if (custom) r.f.plate_custom = true;
    await DB.put(r); cur = r; Sync.queue(); dlg.close(); go(`#/e/${r.id}/0`);
  } },
    h('h3', { style: 'margin:0' }, 'Új állapotfelmérés'),
    h('p', { style: 'margin:0;color:var(--ink-2)' }, 'Elég a rendszám, a többi adat később, az adatlapon kitölthető.'),
    inp, err,
    h('label', { class: 'fcheck' }, customBox, 'Egyedi / külföldi rendszám'),
    h('div', { class: 'row-actions', style: 'margin-top:4px' },
      h('button', { class: 'ghost-btn', type: 'button', onclick: () => dlg.close() }, 'Mégse'),
      h('button', { class: 'primary-btn', type: 'submit' }, 'Indítás'))));
  dlg.showModal(); inp.focus();
}
// alsó menü (lap) a #dlg-ben: cím, alcím, gombok [felirat, művelet, osztály]
function sheetMenu(title, sub, items) {
  const dlg = $('#dlg'); delete dlg.dataset.lock; dlg.onclose = null; dlg.innerHTML = '';
  dlg.append(h('div', { class: 'sheet menu-sheet', tabindex: -1, autofocus: true }, h('h3', {}, title), sub ? h('div', { class: 'menu-sub' }, sub) : null,
    items.map(([ic, t, fn, cls]) => h('button', { class: 'menu-item' + (cls ? ' ' + cls : ''), onclick: fn }, ico(ic), h('span', {}, t))),
    h('button', { class: 'menu-item cancel', onclick: () => dlg.close() }, 'Mégse')));
  dlg.showModal();
}
function itemMenu(r) {
  const dlg = $('#dlg');
  sheetMenu(r.f.plate || 'Rendszám nélkül', [r.f.make, r.f.model].filter(Boolean).join(' '), [
    ['open', 'Megnyitás', () => { dlg.close(); cur = null; go(`#/e/${r.id}/0`); }],
    ['download', 'Exportálás (JSON)', () => { dlg.close(); download(r); }],
    ['trash', 'Felmérés törlése', async () => {
      dlg.close();
      if (!(await ask(`Törlöd a felmérést? (${r.f.plate || 'rendszám nélkül'})`, Sync.user ? 'A felhőből is törlődik, minden eszközön. Nem vonható vissza.' : 'Nem vonható vissza.', 'Törlés', true))) return; await DB.del(r.id); Sync.remove(r.id); renderList(); toast('Felmérés törölve');
    }, 'danger']]);
}
// téma: automatikus (rendszer) / világos / sötét; a korai beállítás az index.html-ben van
const THEMES = [['auto', 'Automatikus'], ['light', 'Világos'], ['dark', 'Sötét']];
const themePref = () => { try { return localStorage.getItem('vb-theme') || 'auto'; } catch (e) { return 'auto'; } };
function setTheme(v) {
  try { localStorage.setItem('vb-theme', v); } catch (e) { }
  const de = document.documentElement;
  if (v === 'auto') de.removeAttribute('data-theme'); else de.dataset.theme = v;
  const dark = v === 'dark' || (v === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0E0F11' : '#ffffff');
}
function userMenu() {
  const dlg = $('#dlg');
  const th = themePref(), next = THEMES[(THEMES.findIndex(x => x[0] === th) + 1) % THEMES.length];
  sheetMenu(userName() || 'Fiók', Sync.user.email, [
    ['edit', 'Név módosítása', () => { dlg.close(); askName(false); }],
    ['moon', `Téma: ${THEMES.find(x => x[0] === th)[1]} (váltás: ${next[1]})`, () => { setTheme(next[0]); dlg.close(); }],
    ['sync', 'Szinkronizálás most', () => { dlg.close(); syncNow(); }],
    ['search', 'Forgalmi-olvasó teszt', () => { location.href = 'forgalmi-teszt.html'; }],
    ['x', 'Kilépés', () => { dlg.close(); logout(); }, 'danger']]);
}
async function syncNow() { if (!Sync.user) return; toast('Szinkronizálás…'); if (await Sync.sync() && !cur) renderList(); }
// lista kereséssel (rendszám kötőjel/szóköz nélkül is, gyártmány, modell, alvázszám, felmérő)
function listWithSearch(recs, mk) {
  const rows = recs.map(r => [norm([r.f.plate, (r.f.plate || '').replace(/[^A-Za-z0-9]/g, ''), r.f.make, r.f.model, r.f.vin, r.f.inspector].filter(Boolean).join(' ')), mk(r)]);
  const list = h('div', { class: 'list' }, rows.map(x => x[1]));
  const empty = h('div', { class: 'empty-list', hidden: true }, 'Nincs találat.');
  const apply = () => {
    const ws = norm(listQ).split(/\s+/).filter(Boolean); let n = 0;
    rows.forEach(([t, el]) => { const ok = ws.every(w => t.includes(w) || t.includes(w.replace(/[^a-z0-9]/g, ''))); el.hidden = !ok; n += ok; });
    empty.hidden = n > 0;
  };
  apply();
  return h('div', {}, searchBox(h('input', { type: 'search', class: 'search', placeholder: 'Rendszám, típus, VIN, felmérő…', value: listQ, oninput: e => { listQ = e.target.value; apply(); } })), list, empty);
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
    // a részek közvetlenül az aktív lépés mellett „nyílnak ki” (más színnel); az Összegzésnél eltűnnek
    h('nav', { class: 'stepper' }, PAGES.flatMap((p, i) => [
      h('button', { class: 'step' + (i === page ? ' cur' : '') + (i < page ? ' done' : '') + (SUBS[p.id] ? ' has-sub' : ''), onclick: () => go(`#/e/${cur.id}/${i}`), 'aria-current': i === page ? 'step' : null, 'aria-expanded': SUBS[p.id] ? String(i === page) : null }, h('span', { class: 'n' }, i + 1), p.short),
      i === page && SUBS[p.id] ? h('div', { class: 'subgroup' + (lastGroup !== p.id ? ' in' : ''), role: 'group', 'aria-label': p.title + ' részei' }, SUBS[p.id].map(([k, l]) => {
        const st = subStat(p.id, k);
        return h('button', { class: 'sub' + (k === subKey(p.id) ? ' cur' : ''), onclick: () => goFlow({ page, sub: k }), 'aria-current': k === subKey(p.id) ? 'step' : null }, l, st ? h('span', { class: 'b' }, st) : null);
      })) : null])));
  lastGroup = SUBS[P.id] ? P.id : null;
  const subName = SUBS[P.id] ? subLabel(P.id, subKey(P.id)) : '';
  const title = `${page + 1}. ${P.title}${subName ? ' · ' + subName : ''}`;
  const main = h('main', {}, h('h1', {}, title));
  PAGE_RENDER[P.id](main);
  const fl = FLOW(), fi = flowIdx(), prev = fl[fi - 1], next = fl[fi + 1];
  const nav = h('div', { class: 'nav' },
    h('div', { class: 'nav-title' }, h('b', {}, title), h('small', {}, plate || 'rendszám nélkül')),
    h('button', { disabled: !prev, onclick: () => prev && goFlow(prev) }, '‹ Előző'),
    h('div', { class: 'pg' }, `${fi + 1} / ${fl.length}`),
    next ? h('button', { class: 'primary', onclick: () => goFlow(next) }, 'Következő ›')
      : h('button', { class: 'primary', onclick: () => go('#/') }, 'Kész ✓'));
  app.append(top, main, nav);
  // aktív lépés a látótérbe
  // (nem scrollIntoView: az a body-t is elgörgette oldalra, ettől „csúszott el” az oldal telefonon)
  const st = $('.step.cur'), sp = $('.stepper');
  if (st && sp) sp.scrollLeft = st.offsetLeft - sp.offsetLeft - (sp.clientWidth - st.offsetWidth) / 2;
}
function refreshPlate() { const c = $('#platechip'); if (!c) return; c.textContent = cur.f.plate || 'RENDSZÁM'; c.classList.toggle('empty', !cur.f.plate); }

// swipe lapozás (nem a sérülés-oldalon)
let sx = 0, sy = 0;
document.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
document.addEventListener('touchend', e => {
  if (!cur || (PAGES[page].id === 'telepi' && telepiTab === 'jelol') || $('dialog[open]') || e.target.closest('input,textarea,.stepper')) return;
  const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
  if (Math.abs(dx) > 110 && Math.abs(dx) > Math.abs(dy) * 2.2) {
    const fl = FLOW(), t = fl[flowIdx() + (dx < 0 ? 1 : -1)]; if (t) goFlow(t);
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
// ékezet- és kisbetű-független összehasonlításhoz
const norm = v => String(v ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
// ---------- beviteli maszkok: a rossz formátumot be sem lehet írni ----------
// fmt(nyers szöveg, mezőleírás, előző tárolt érték) → { v: megjelenített érték, bad: üzenet, ha karaktert dobtunk el }
const dig = v => String(v ?? '').replace(/\D/g, '');
const group3 = d => d.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const PLATE_RE = /^([A-Z]{3}-\d{3}|[A-Z]{2} [A-Z]{2}-\d{3})$/;   // régi: ABC-123, új (2022-től): AA BC-123
const TIRE_RE = /^\d{3}\/\d{2} R\d{2}$/;                           // 205/55 R16
const MASKS = {
  plate: {
    sig: /[A-Z0-9]/i,
    fmt(raw) {
      const up = raw.toUpperCase();
      if (cur && cur.f.plate_custom) {   // egyedi / külföldi rendszám: betű, szám, szóköz, kötőjel, max. 12
        const v = up.replace(/[^A-Z0-9 -]/g, '').replace(/ {2,}/g, ' ').replace(/^[ -]+/, '').slice(0, 12);
        return { v, bad: /[^A-Z0-9 -]/.test(up) ? 'Csak betű, szám, szóköz és kötőjel írható' : '' };
      }
      // előbb 3 vagy 4 betű, utána legfeljebb 3 szám; a kötőjelet és a szóközt magunk tesszük be
      const c = up.replace(/[^A-Z0-9]/g, '');
      const L = c.match(/^[A-Z]{0,4}/)[0], D = L.length >= 3 ? c.slice(L.length).match(/^\d{0,3}/)[0] : '';
      const v = (L.length === 4 ? L.slice(0, 2) + ' ' + L.slice(2) : L) + (D ? '-' + D : '');
      return { v, bad: L.length + D.length < c.length || /[^A-Z0-9 -]/.test(up) ? 'Rendszám: ABC-123 vagy AA BC-123 (egyedi / külföldi rendszámnál kapcsold be lent)' : '' };
    }
  },
  vin: {
    sig: /[A-Z0-9]/i,
    fmt(raw) {
      const up = raw.toUpperCase().replace(/[\s-]/g, ''), ok = up.replace(/[^A-HJ-NPR-Z0-9]/g, '');
      const v = ok.slice(0, 17);
      return { v, bad: /[IOQ]/.test(up) ? 'Az alvázszámban nem lehet I, O vagy Q betű' : ok.length < up.length ? 'Az alvázszámban csak betű és szám lehet' : ok.length > 17 ? 'Az alvázszám 17 karakter' : '' };
    }
  },
  tire: {
    sig: /\d/,
    fmt(raw) {
      const d = dig(raw);
      const v = d.slice(0, 3) + (d.length > 3 ? '/' + d.slice(3, 5) : '') + (d.length > 5 ? ' R' + d.slice(5, 7) : '');
      return { v, bad: /[^0-9\/\sRrZz]/.test(raw) || d.length > 7 ? 'Gumiméret formátuma: 205/55 R16 (csak a számokat kell beírni)' : '' };
    }
  },
  number: {
    sig: /\d/,
    show: (v, d) => d.group ? group3(dig(v)) : dig(v),
    store: v => dig(v),
    fmt(raw, d, prev) {
      const s = dig(raw).replace(/^0+(?=\d)/, '');
      if (d.max && +s > d.max) return { v: MASKS.number.show(prev, d), bad: `Legfeljebb ${group3(String(d.max))}${d.unit ? ' ' + d.unit : ''}` };
      return { v: d.group ? group3(s) : s, bad: /[^\d\s]/.test(raw) ? 'Ide csak számjegy írható' : '' };
    }
  }
};
// maszk alkalmazása gépelés közben; a kurzor a helyén marad. Visszaadja a tárolandó értéket.
function remask(inp, m, d = {}, prev) {
  const raw = inp.value, pos = inp.selectionStart ?? raw.length;
  const before = [...raw.slice(0, pos)].filter(c => m.sig.test(c)).length;
  const { v, bad } = m.fmt(raw, d, prev);
  if (bad) toast(bad);
  if (v !== raw) {
    inp.value = v;
    let i = 0, n = 0; while (i < v.length && n < before) { if (m.sig.test(v[i])) n++; i++; }
    try { inp.setSelectionRange(i, i); } catch {}
  }
  return m.store ? m.store(v) : v;
}
const comboOpts = (d, f) => (typeof d.opts === 'function' ? d.opts(f) : d.opts) || [];
// mező alatti megjegyzés; „⚠”-tel kezdődik, ha az érték hibás vagy hiányos
function fieldNote(d, f) {
  const v = f[d.k];
  if (d.type === 'plate') return !v ? '' : f.plate_custom ? 'Egyedi / külföldi rendszám – szabad formátum' : PLATE_RE.test(v) ? (v.includes(' ') ? '✓ Új formátum (AA BC-123)' : '✓ Régi formátum (ABC-123)') : '⚠ Hiányos rendszám (ABC-123 vagy AA BC-123)';
  if (d.type === 'vin') {
    if (!v) return '';
    const c = vinCheck(v);
    if (!c.valid) return `⚠ ${v.length}/17 karakter`;
    // Észak-Amerikában a 9. karakter ellenőrzőszám kötelező: ha nem stimmel, biztosan elírás
    if (c.checkRequired && !c.checkOk) return `⚠ Az ellenőrzőszám (9. karakter) nem stimmel, a(z) ${c.expected} lenne – ellenőrizd`;
    return '✓ 17 karakter' + (c.checkOk ? ', az ellenőrzőszám stimmel' : '') + (c.last4Num ? '' : ' · a 14–17. karakter szabvány szerint szám, ellenőrizd');
  }
  if (d.type === 'tire') return v && !TIRE_RE.test(v) ? '⚠ Hiányos méret (pl. 205/55 R16)' : '';
  if (d.type === 'combo' && d.strict && v) { const o = comboOpts(d, f); if (o.length && !o.includes(v)) return '⚠ Nem listaelem – válassz a listából'; }
  return d.note ? d.note(f) : '';
}
const ALL_FIELDS = () => Object.values(FORMS).flat();
const badFields = f => ALL_FIELDS().filter(d => f[d.k] && (!d.showIf || d.showIf(f)) && fieldNote(d, f).startsWith('⚠')).map(d => d.k);
// kereshető lenyíló lista (szabad szöveg is megengedett)
function combo(d, id, onSet) {
  const opts = () => comboOpts(d, cur.f);
  const strict = () => d.strict && opts().length > 0;   // csak listaelem fogadható el (a listákban van „Egyéb”)
  const inp = h('input', { id, type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: d.ph || '', value: cur.f[d.k] ?? '', role: 'combobox', 'aria-expanded': 'false' });
  const list = h('div', { class: 'combo-list', role: 'listbox' });
  const wrap = h('div', { class: 'combo' }, inp, h('span', { class: 'combo-arrow', 'aria-hidden': 'true' }, '▾'), list);
  const set = val => { cur.f[d.k] = val || undefined; touch(); onSet && onSet(); };
  // véglegesítéskor (választás / mező elhagyása): más gyártmánynál a nem odaillő modellt töröljük
  const settle = () => {
    if (d.k !== 'make' || !cur.f.model) return;
    const ml = (MAKES.find(m => m[0] === cur.f.make) || [0, 0, []])[2];
    if (ml.length && !ml.includes(cur.f.model)) { cur.f.model = undefined; touch(); const mi = $('#f_model'); if (mi) mi.value = ''; }
  };
  const close = () => { list.classList.remove('open'); inp.setAttribute('aria-expanded', 'false'); };
  const show = () => {
    const all = opts(), q = inp.dataset.typed ? norm(inp.value) : '';   // fókuszkor a teljes lista, gépeléskor szűrt
    let m = q ? all.filter(x => norm(x).includes(q)) : all;
    if (q) m = [...m.filter(x => norm(x).startsWith(q)), ...m.filter(x => !norm(x).startsWith(q))];
    list.innerHTML = '';
    m.slice(0, 100).forEach(x => list.append(h('button', { type: 'button', class: 'combo-opt' + (x === cur.f[d.k] ? ' on' : ''), role: 'option',
      onpointerdown: e => e.preventDefault(), onclick: () => { inp.value = x; set(x); settle(); close(); inp.blur(); } }, x)));
    if (!m.length) list.append(h('div', { class: 'combo-empty' }, all.length ? (strict() ? 'Nincs találat – válassz a listából (vagy „Egyéb”)' : 'Nincs találat – a beírt érték marad') : (d.k === 'model' && !cur.f.make ? 'Előbb válaszd ki a gyártmányt' : 'Írd be az értéket')));
    list.classList.add('open'); inp.setAttribute('aria-expanded', 'true');
  };
  inp.addEventListener('focus', () => {
    delete inp.dataset.typed; show(); inp.select();
    // ha a mező a képernyő alsó felén van, feljebb görgetjük, hogy a lista (és iPadon a billentyűzet) elférjen
    const top = wrap.getBoundingClientRect().top;
    if (top > innerHeight * 0.4) window.scrollBy({ top: top - 130, behavior: 'smooth' });
  });
  inp.addEventListener('input', () => {
    inp.dataset.typed = '1';
    const v = inp.value.trim(), hit = opts().find(x => norm(x) === norm(v));
    // szigorú listánál gépelés közben csak pontos egyezést (vagy törlést) mentünk
    if (!strict() || !v || hit) set(hit || v);
    show();
  });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const f = list.querySelector('.combo-opt'); if (f && inp.dataset.typed) f.click(); else { close(); inp.blur(); } } if (e.key === 'Escape') { close(); inp.blur(); } });
  inp.addEventListener('blur', () => {
    setTimeout(close, 120);
    // ha a beírt szöveg egy listaelemmel egyezik, a lista szerinti alakot mentjük
    const hit = opts().find(x => norm(x) === norm(inp.value));
    if (hit && hit !== inp.value) { inp.value = hit; set(hit); }
    else if (!hit && inp.value.trim() && strict()) {   // nem listaelem: visszaáll az előző érvényes értékre
      toast('Csak a listából választhatsz (ha nincs benne: „Egyéb”)');
      const prev = cur.f[d.k]; inp.value = prev && opts().includes(prev) ? prev : '';
      if (inp.value !== (prev || '')) set(inp.value);
    }
    settle();
  });
  return wrap;
}
// évjárat: év + (nem kötelező) hónap, natív választóval
function yearMonth(d, id) {
  const now = new Date().getFullYear();
  const ys = h('select', { id, onchange: e => { cur.f[d.k] = e.target.value || undefined; touch(); } },
    h('option', { value: '' }, 'Év'), Array.from({ length: now - 1949 }, (_, i) => String(now - i)).map(y => h('option', { value: y, selected: cur.f[d.k] === y }, y)));
  const ms = h('select', { 'aria-label': d.label + ' – hónap', onchange: e => { cur.f[d.k + '_m'] = e.target.value || undefined; touch(); } },
    h('option', { value: '' }, 'Hónap'), Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map(m => h('option', { value: m, selected: cur.f[d.k + '_m'] === m }, m)));
  return h('div', { class: 'ym' }, ys, ms);
}
const ymText = f => f.year ? f.year + (f.year_m ? '/' + f.year_m : '') : '';
function fieldsBlock(defs, host) {
  const box = h('div', { class: 'fields' });
  let vinRef = null;   // a VIN-lekérdező doboz frissítője (a VIN gépelésekor)
  const draw = () => {
    box.innerHTML = '';
    defs.forEach(d => {
      if (d.showIf && !d.showIf(cur.f)) return;
      const id = 'f_' + d.k; let inp;
      const note = h('div', { class: 'fnote' });
      const upd = () => { const t = fieldNote(d, cur.f); noteContent(note, t); note.classList.toggle('warn', t.startsWith('⚠')); };
      let extra = null;
      if (d.type === 'seg') inp = seg(d, () => { const y = scrollY; draw(); scrollTo(0, y); });
      else if (d.type === 'area') inp = h('textarea', { id, rows: d.rows || 3, oninput: e => { cur.f[d.k] = e.target.value; touch(); } }, cur.f[d.k] || '');
      else if (d.type === 'combo') inp = combo(d, id, upd);
      else if (d.type === 'yearmonth') inp = yearMonth(d, id);
      else if (d.type === 'pick') inp = h('select', { id, onchange: e => { cur.f[d.k] = e.target.value || undefined; touch(); } },
        h('option', { value: '' }, d.ph || 'Válassz'), d.opts.map(o => h('option', { value: o, selected: String(cur.f[d.k] ?? '') === o }, o)));
      else if (d.type === 'date') {
        // natív dátumválasztó; tárolás a korábbi ÉÉÉÉ.HH.NN formában
        const v = /^\d{4}\.\d{2}\.\d{2}$/.test(cur.f[d.k] || '') ? cur.f[d.k].replace(/\./g, '-') : '';
        inp = h('input', { id, type: 'date', value: v, onchange: e => { cur.f[d.k] = e.target.value ? e.target.value.replace(/-/g, '.') : undefined; touch(); } });
      } else {
        const m = MASKS[d.type], up = d.type === 'plate' || d.type === 'vin';
        inp = h('input', { id, type: 'text', inputmode: d.type === 'number' || d.type === 'tire' ? 'numeric' : null,
          autocapitalize: up ? 'characters' : null, spellcheck: m ? 'false' : null, autocomplete: 'off', placeholder: d.ph || '',
          value: m && m.show ? m.show(cur.f[d.k], d) : cur.f[d.k] ?? '',
          oninput: e => {
            const v = m ? remask(e.target, m, d, cur.f[d.k]) : e.target.value;
            cur.f[d.k] = m ? (v || undefined) : v; if (d.k === 'plate') refreshPlate(); if (d.k === 'vin' && vinRef) vinRef(); upd(); touch();
          } });
        if (d.type === 'plate') extra = h('label', { class: 'fcheck' }, h('input', { type: 'checkbox', checked: !!cur.f.plate_custom, onchange: e => {
          cur.f.plate_custom = e.target.checked || undefined;
          // visszakapcsoláskor a meglévő értéket a szabványos formára igazítjuk
          if (!e.target.checked && cur.f.plate) { const v = MASKS.plate.fmt(cur.f.plate).v; cur.f.plate = v || undefined; inp.value = v; refreshPlate(); }
          upd(); touch();
        } }), 'Egyedi / külföldi rendszám');
        if (d.type === 'vin') { const vb = vinBox(); extra = vb; vinRef = vb.refresh; }
        if (d.unit) inp = h('div', { class: 'unit' }, inp, h('span', {}, d.unit));
      }
      upd();
      box.append(h('div', { class: 'field' + (d.type === 'area' ? ' wide' : ''), 'data-k': d.k }, h('label', { class: 'lbl', for: id }, d.label), inp, note, extra));
    });
  };
  draw(); host.append(box);
}
const card = (...k) => h('div', { class: 'card' }, ...k);

// ---------- checkbox oldalak ----------
function checkPage(host, pageKey) {
  const keys = [].concat(pageKey), multi = keys.length > 1, key0 = keys[0];
  const sels = {};
  keys.forEach(k => { cur.checks[k] = cur.checks[k] || []; sels[k] = new Set(cur.checks[k]); });
  const countEl = h('span', { class: 'count' });
  // az MI által előjelölt, még nem ellenőrzött extrák ezen az oldalon
  const pageRefs = new Set(keys.flatMap(k => SECTIONS[k].groups.flatMap(g => g.items.map(l => `${g.radio ? g.key : k}/${slug(l)}`))));
  const aiHere = () => aiPre().filter(r => pageRefs.has(r));
  const total = () => keys.reduce((n, k) => n + sels[k].size, 0) + (key0 === 'muszaki' ? (cur.checks.klima?.length || 0) : 0);
  const upd = () => { countEl.textContent = `${total()} kijelölve`; };
  const filter = () => {
    const q = search.value.trim().toLowerCase();
    host.querySelectorAll('.opt').forEach(o => o.classList.toggle('hide', q && !o.textContent.toLowerCase().includes(q)));
    clr.hidden = !search.value;
  };
  const search = h('input', { class: 'search', type: 'text', placeholder: 'Keresés…', 'aria-label': 'Keresés',
    autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done', oninput: filter,
    onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); search.blur(); } } });
  // a kereső koppintásra az egész szöveget kijelöli (gépelés felülírja), nem a szó elejére ugrik a kurzor
  let fresh = false;
  search.addEventListener('focus', () => { fresh = true; });
  search.addEventListener('click', () => { if (fresh && search.value) search.select(); fresh = false; });
  const searchOn = () => document.activeElement === search;
  // koppintás úgy, hogy a kereső fókuszban (és a billentyűzet nyitva) maradjon
  const keepKb = (el, act) => {
    let t0 = null;
    el.addEventListener('touchstart', e => { t0 = searchOn() ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
    el.addEventListener('touchend', e => {
      const t = e.changedTouches[0];
      if (!t0 || Math.hypot(t.clientX - t0[0], t.clientY - t0[1]) > 10) return;
      e.preventDefault(); act();   // nincs „click”, így a fókusz nem kerül át
    });
    el.addEventListener('mousedown', e => { if (searchOn()) e.preventDefault(); });
  };
  const clr = h('button', { type: 'button', class: 'search-x', 'aria-label': 'Keresés törlése', hidden: true,
    onclick: () => { search.value = ''; filter(); search.focus(); } }, ico('x'));
  keepKb(clr, () => clr.click());
  host.append(h('div', { class: 'toolbar' }, h('div', { class: 'search-wrap' }, ico('search'), search, clr), countEl,
    h('button', { class: 'btn-sm', onclick: async () => { if (!total() || await ask('Mind törlése?', 'Az oldal összes kijelölése törlődik.', 'Törlés', true)) { keys.forEach(k => { sels[k].clear(); cur.checks[k] = []; }); if (key0 === 'muszaki') cur.checks.klima = []; aiUnmark(...aiHere()); touch(); renderEditor(); } } }, 'Mind törlése')));
  if (aiHere().length) host.append(h('div', { class: 'ai-bar' }, ico('spark'),
    h('span', {}, `${aiHere().length} extrát az MI jelölt be (a felszereltségi szint alapján). Nézd meg az autón: ami nincs meg, koppintással vedd ki.`),
    h('button', { class: 'btn-sm', onclick: () => { aiUnmark(...aiHere()); touch(); renderEditor(); toast('MI-jelölések ellenőrizve'); } }, 'Mind ellenőrizve')));
  keys.forEach(key => { const S = SECTIONS[key], sel = sels[key];
  if (multi) host.append(h('h2', { class: 'sec-h' }, S.title));
  S.groups.forEach(g => {
    if (g.name) host.append(h('h2', {}, g.name));
    const grid = h('div', { class: 'grid' });
    g.items.forEach(label => {
      const id = slug(label);
      const isOn = () => g.radio ? (cur.checks[g.key] || [])[0] === id : sel.has(id);
      const ref = `${g.radio ? g.key : key}/${id}`, ai = isOn() && aiPre().includes(ref);
      const el = h('label', { class: 'opt' + (g.radio ? ' radio' : '') + (isOn() ? ' on' : '') + (ai ? ' ai' : '') },
        h('input', { type: 'checkbox', checked: isOn() }), h('span', { class: 'box', html: CHECK }), h('span', { class: 't' }, label),
        ai ? h('span', { class: 'ai-tag', title: 'Az MI jelölte be – ellenőrizd' }, 'MI') : null);
      const inp = el.firstChild;
      inp.addEventListener('change', () => {
        // érintés után már a felmérő döntése (az MI-jelölés megszűnik)
        if (g.radio) { aiUnmark(...g.items.map(x => `${g.key}/${slug(x)}`)); grid.querySelectorAll('.ai-tag').forEach(t => t.remove()); grid.querySelectorAll('.ai').forEach(o => o.classList.remove('ai')); }
        else if (aiPre().includes(ref)) { aiUnmark(ref); el.classList.remove('ai'); el.querySelector('.ai-tag')?.remove(); }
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
      // keresés közben: a billentyűzet nyitva marad, a keresett szó kijelölve (a következő gépelés felülírja)
      keepKb(el, () => { inp.click(); if (searchOn()) search.select(); });
      grid.append(el);
    });
    host.append(grid);
  });
  });
  upd();
}

// ---------- oldalak ----------
const PAGE_RENDER = {
  alap(m) {
    m.append(card(h('h2', { style: 'margin-top:0' }, 'Gépjármű azonosító paraméterek'), ocrBar()));
    fieldsBlock(FORMS.azonosito, m.lastChild);
    m.append(card(h('h2', { style: 'margin-top:0' }, 'Dokumentumok')));
    fieldsBlock(FORMS.dokumentumok, m.lastChild);
  },
  // felszereltség: a hasznaltauto.hu rovatai, az almenü a fejlécben
  felszereltseg(m) {
    const k = equipTab;
    checkPage(m, pageSecs(k));
  },
  // telepi felmérés: jelölések (ábra), gumik, állapot, szerviz (az almenü a fejlécben)
  telepi(m) {
    if (telepiTab === 'jelol') return renderDamage(m);
    // iPad vízszintesen a két kártya egymás mellett (.cols2), különben egymás alatt
    const blocks = { gumi: [['Gumiabroncsok és felnik', 'gumi']], allapot: [['Tisztasági állapot', 'tisztasag'], ['Műszaki állapot', 'muszakiallapot'], ['Szerviz', 'szerviz']] }[telepiTab];
    const w = blocks.length > 1 ? h('div', { class: 'cols2' }) : m;   // egy kártya (Gumik): teljes szélesség, mint az Alapnál
    if (w !== m) m.append(w);
    blocks.forEach(([t, k]) => { w.append(card(h('h2', { style: 'margin-top:0' }, t))); fieldsBlock(FORMS[k], w.lastChild); });
  },
  osszegzes: renderSummary
};

// ---------- sérülés / rétegvastagság ----------
function renderDamage(m) {
  cur.pins = cur.pins.filter(p => p.view === 'all'); // régi, nézetenkénti jelölések eldobása
  if (migratePins(cur)) touch();
  if (!INT_VIEWS.some(v => v.id === dmgView)) dmgView = INT_VIEWS[0].id;
  const area = dmgArea, V = artOf(area), L = layoutOf(cur);
  const type = area === 'int' ? 'damage' : dmgType;   // belül csak sérülés / kopás jelölhető
  const areaSeg = h('div', { class: 'seg', style: 'margin-bottom:12px' },
    h('button', { 'aria-pressed': area === 'ext', onclick: () => { dmgArea = 'ext'; dmgSel = null; renderEditor(); } }, 'Külső'),
    h('button', { 'aria-pressed': area === 'int', onclick: () => { dmgArea = 'int'; dmgSel = null; renderEditor(); } }, 'Belső'));
  const typeSeg = area === 'int' ? null : h('div', { class: 'seg', style: 'margin-bottom:12px' },
    h('button', { 'aria-pressed': dmgType === 'paint', onclick: () => { dmgType = 'paint'; renderEditor(); } }, '■ Rétegvastagság'),
    h('button', { 'aria-pressed': dmgType === 'damage', onclick: () => { dmgType = 'damage'; renderEditor(); } }, '● Sérülés'));
  const viewSeg = area !== 'int' ? null : h('div', { class: 'viewtabs int-views', role: 'tablist' }, INT_VIEWS.map(v => {
    const n = cur.pins.filter(p => p.area === 'int' && p.iview === v.id).length;
    return h('button', { role: 'tab', 'aria-pressed': dmgView === v.id, onclick: () => { dmgView = v.id; dmgSel = null; renderEditor(); } }, v.title, n ? h('span', { class: 'b' }, n) : null);
  }));
  const zoom = h('div', { class: 'viewtabs' }, [['1×', 1], ['1,5×', 1.5], ['2×', 2]].map(([l, z]) =>
    h('button', { 'aria-pressed': dmgZoom === z, onclick: () => { dmgZoom = z; renderEditor(); } }, ico('zoom'), h('span', {}, l))));
  const canvas = h('div', { class: 'canvas' + (dmgZoom === 1 ? ' fit' : ''), style: `aspect-ratio:${V.w}/${V.h};--ar:${V.w / V.h};width:${dmgZoom * 100}%` });
  canvas.innerHTML = `<svg viewBox="0 0 ${V.w} ${V.h}" role="img" aria-label="${area === 'int' ? 'Az autó belseje: ' + (INT_VIEWS.find(v => v.id === dmgView) || {}).title : 'Autó kihajtott nézete'}">${V.svg}</svg>`;
  const drawPins = () => {
    canvas.querySelectorAll('.pin').forEach(p => p.remove());
    cur.pins.filter(p => p.area === area && (area !== 'int' || p.iview === dmgView)).forEach(p => {
      const i = pidx(cur.pins, p);
      canvas.append(pinMark('button', p, i, { style: `left:${p.x * 100}%;top:${p.y * 100}%`, 'aria-label': `Jelölés ${i + 1}`,
        onclick: e => { e.stopPropagation(); openPin(p); } }));
    });
  };
  canvas.addEventListener('click', e => {
    const r = canvas.getBoundingClientRect();
    const pn = e.target.closest && e.target.closest('[data-p]');
    if (!onArt(V, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)) { toast(area === 'int' ? 'Koppints az autó egy részére' : 'Csak az autóra tehetsz jelölést'); return; }
    const p = { id: uid(), panel: pn ? pn.dataset.p : '', view: 'all', area, iview: area === 'int' ? dmgView : undefined, side: '', layout: L, x: +((e.clientX - r.left) / r.width).toFixed(4), y: +((e.clientY - r.top) / r.height).toFixed(4), type, sub: '', subs: [], size: '', thick: '', note: '', photos: [] };
    cur.pins.push(p); touch(); drawPins(); openPin(p, true);
  });
  drawPins();
  // jelölések listája az ábra alatt, típus szerint lenyitható csoportokban (a nyitott állapot megmarad)
  const group = (type, title) => {
    const items = cur.pins.filter(p => p.type === type).sort((a, b) => (a.area === 'int') - (b.area === 'int'));
    return h('details', { class: 'acc', open: dmgOpen[type], ontoggle: e => { dmgOpen[type] = e.target.open; } },
      h('summary', {}, h('span', { class: 'pin' + (type === 'paint' ? ' paint' : '') }, items.length), h('b', {}, title), h('span', { class: 'chev', 'aria-hidden': 'true' }, '›')),
      h('div', { class: 'acc-body' }, items.length ? items.map(p => h('div', { class: 'pinrow', onclick: () => { dmgArea = p.area; if (p.iview) dmgView = p.iview; openPin(p); } },
        pinEl('span', p, pidx(cur.pins, p)),
        h('div', { class: 'info' }, h('b', {}, pinTitle(p)), h('span', {}, [pinPlace(p), p.note].filter(Boolean).join(' · '))),
        p.photos[0] ? h('button', { class: 'pr-thumb', 'aria-label': 'Fotók megnyitása', onclick: e => { e.stopPropagation(); openViewer(p, 0, renderEditor); } },
          h('img', { src: p.photos[0], alt: '' }), p.photos.length > 1 ? h('span', {}, p.photos.length) : null) : null))
        : h('div', { class: 'acc-empty' }, 'Nincs ilyen jelölés.')));
  };
  const sel = dmgSel && cur.pins.find(p => p.id === dmgSel);
  if (!sel) dmgSel = null;
  let panel = null;
  if (sel && wideDmg()) {
    panel = h('div', { class: 'pin-panel', id: 'pinpanel' });
    const close = () => { dmgSel = null; renderEditor(); };
    pinForm(sel, panel, close, close);
  }
  m.append(h('div', { class: 'dmg-wrap' + (wideDmg() ? ' wide' : '') },
    h('div', { class: 'dmg-tools' }, areaSeg, typeSeg, zoom, viewSeg),
    h('div', { class: 'canvas-card zoomwrap' + (area === 'int' ? ' photo' : '') }, canvas),
    h('div', { class: 'hint' }, area === 'int' ? 'Válassz nézetet fent (műszerfal, konzol, ülések, ajtók…), és koppints arra az alkatrészre, ahol a hiba van · koppints egy jelölésre a szerkesztéséhez'
      : dmgType === 'paint' ? 'Rétegvastagság-mérés: koppints oda, ahol mérsz · a „Sérülés” gombbal sérülést jelölhetsz' : 'Sérülés: koppints az ábrára · a „Rétegvastagság” gombbal mérést jelölhetsz'),
    h('div', { class: 'dmg-side' }, panel,
      h('h2', { style: 'margin-top:0' }, `Jelölések (${cur.pins.length})`),
      cur.pins.length ? null : h('div', { class: 'acc-empty' }, 'Még nincs jelölés. Koppints az autó ábrájára oda, ahol rétegvastagságot mértél vagy sérülés van.'),
      group('paint', 'Rétegvastagság-mérések'),
      group('damage', 'Sérülések'),
      h('h2', {}, 'Korábbi sérülések / javítások leírása'),
      h('textarea', { rows: 5, placeholder: 'Pl. 2022-ben első lökhárító javítva…', oninput: e => { cur.prior = e.target.value; touch(); } }, cur.prior || ''))));
}
// a jelölés pöttye: sérülésnél a sorszám, rétegvastagságnál a mért érték (ha van), különben a sorszám
// (i = a jelölés 0-alapú sorszáma a saját típusán belül: a sérülés és a rétegvastagság külön számozódik)
const pinEl = (tag, p, i, attrs = {}) => p.type === 'paint' && p.thick
  ? h(tag, { ...attrs, class: 'pin paint val' }, dig(p.thick), h('small', {}, 'µm'))
  : h(tag, { ...attrs, class: 'pin' + (p.type === 'paint' ? ' paint' : '') }, i + 1);
// a rajzon a rétegvastagság-mérés vékony sárga X (egymás mellett több mérés is elfér), mellette kicsiben
// a mért érték (ha nincs, a sorszám); a sérülés marad kerek, számozott pötty
const X_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3 3 13" fill="none" stroke="#3d2a00" stroke-width="2.9" stroke-linecap="round"/><path d="M3 3l10 10M13 3 3 13" fill="none" stroke="#ffb300" stroke-width="1.6" stroke-linecap="round"/></svg>';
// A rajzon (gomb) az adatok csak rámutatáskor látszanak buborékban (koppintásra a jelölés ablaka nyílik);
// nyomtatásban (span) az X mellett ott az érték.
const pinMark = (tag, p, i, attrs = {}) => {
  const el = p.type === 'paint' ? h(tag, { ...attrs, class: 'pin mark', html: X_SVG }) : pinEl(tag, p, i, attrs);
  if (p.type === 'paint' && tag !== 'button') el.append(h('span', { class: 'mk-v' }, p.thick ? dig(p.thick) : String(i + 1)));
  if (tag === 'button') el.append(h('span', { class: 'pin-tip', 'aria-hidden': 'true' }, `${i + 1}. ${pinTitle(p)}`, h('small', {}, [pinPlace(p), p.note].filter(Boolean).join(' · '))));
  return el;
};
const pinTitle = p => p.type === 'paint' ? `Rétegvastagság${p.thick ? ' · ' + p.thick + ' µm' : ''}` : `Sérülés${[subsText(p), p.size].filter(Boolean).map(x => ' · ' + x).join('')}`;
// a jelölés megnevezése a táblázatban / nyomtatásban
const pinDesc = p => p.type === 'paint' ? `Rétegvastagság${p.thick ? ': ' + p.thick + ' µm' : ''}` : `Sérülés${[subsText(p), p.size && p.size.toLowerCase()].filter(Boolean).length ? ': ' + [subsText(p), p.size && p.size.toLowerCase()].filter(Boolean).join(', ') : ''}`;
const pinPlace = p => {
  if (p.area !== 'int') return p.panel || 'Karosszéria';
  const v = INT_VIEWS.find(x => x.id === p.iview);
  return 'Belső – ' + [v && v.sided && p.side ? p.side + ' első ülés' : '', p.panel || (v && v.title) || 'belső tér'].filter(Boolean).join(' – ');
};

function openPin(p, isNew) {
  // iPad vízszintesen (≥ 1024 px) a jobb oldali panelben szerkeszthető, ablak helyett
  if (wideDmg() && PAGES[page].id === 'telepi' && telepiTab === 'jelol') {
    // az előzőleg kijelölt, üresen hagyott jelölés nem mentődik
    const prev = dmgSel && dmgSel !== p.id && cur.pins.find(x => x.id === dmgSel);
    if (prev && !pinHasData(prev)) { cur.pins = cur.pins.filter(x => x !== prev); touch(); }
    dmgSel = p.id; renderEditor(); return;
  }
  const dlg = $('#dlg');
  pinForm(p, dlg, () => dlg.close(), () => { dlg.close(); renderEditor(); });
  // kívülre koppintás / Esc: üres jelölést eldob (nem mentődik a pötty), kitöltöttnél nem zár, hanem jelzi a teendőt
  dlg.dataset.pinGuard = '1';
  const guard = () => {
    if (!pinHasData(p)) { cur.pins = cur.pins.filter(x => x !== p); touch(); dlg.close(); return; }
    toast('Nyomd meg a „Kész” gombot a mentéshez, vagy a kukát a törléshez');
  };
  dlg._guard = guard; dlg.oncancel = e => { e.preventDefault(); guard(); };
  dlg.onclose = () => { dlg.onclose = null; dlg.oncancel = null; dlg._guard = null; delete dlg.dataset.pinGuard; if (cur) renderEditor(); };
  dlg.showModal();
}
const pinHasData = p => !!(p.photos.length || p.note || subsOf(p).length || p.size || p.thick);
// diktálás: „százöt” → 105 (Web Speech API; iPad Safari támogatja, a hangot az Apple szervere ismeri fel: csak egy szám hangzik el)
const SPEECH = window.SpeechRecognition || window.webkitSpeechRecognition;
function micBtn(apply) {
  if (!SPEECH) return null;
  const b = h('button', { type: 'button', class: 'mic-btn', 'aria-pressed': 'false', 'aria-label': 'Mondd be a számot', title: 'Mondd be a számot (pl. „százöt”)' }, ico('mic'));
  b.onclick = () => {
    if (b._rec) { b._rec.stop(); return; }
    const rec = new SPEECH(); b._rec = rec;
    rec.lang = 'hu-HU'; rec.maxAlternatives = 5; rec.interimResults = false; rec.continuous = false;
    rec.onresult = e => {
      const alts = [...e.results[0]].map(a => a.transcript); let n = null;
      for (const t of alts) { n = huNumber(t); if (n != null) break; }
      if (n == null) toast(`Nem értettem: „${alts[0]}”`); else apply(n);
    };
    rec.onerror = e => toast(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'A mikrofon nincs engedélyezve (Beállítások → Safari / Diktálás)' : e.error === 'no-speech' ? 'Nem hallottam semmit' : 'A hangfelismerés most nem elérhető');
    rec.onend = () => { b._rec = null; b.setAttribute('aria-pressed', 'false'); };
    b.setAttribute('aria-pressed', 'true'); toast('Mondd a számot…');
    try { rec.start(); } catch { b._rec = null; b.setAttribute('aria-pressed', 'false'); }
  };
  return b;
}
// a jelölés űrlapja: host = ablak vagy oldalpanel; done / del = „Kész” és törlés után
function pinForm(p, host, done, del) {
  const dlg = host;
  const draw = () => {
    dlg.innerHTML = '';
    const typeSeg = p.area === 'int' ? null : h('div', { class: 'seg' },
      h('button', { 'aria-pressed': p.type === 'paint', onclick: () => { p.type = 'paint'; touch(); draw(); } }, '■ Rétegvastagság'),
      h('button', { 'aria-pressed': p.type === 'damage', onclick: () => { p.type = 'damage'; touch(); draw(); } }, '● Sérülés'));
    const iv = p.area === 'int' && INT_VIEWS.find(x => x.id === p.iview);
    const sideSeg = iv && iv.sided ? h('div', { style: 'margin-top:14px' }, h('label', { class: 'lbl', style: 'display:block;margin-bottom:6px;font-size:13px;font-weight:600;color:var(--ink-2)' }, 'Melyik ülés?'),
      h('div', { class: 'seg' }, ['Bal', 'Jobb'].map(sd => h('button', { type: 'button', 'aria-pressed': p.side === sd, onclick: () => { p.side = p.side === sd ? '' : sd; touch(); draw(); } }, sd + ' első')))) : null;
    const subs = p.type === 'damage'
      ? h('div', {}, h('label', { class: 'lbl', style: 'display:block;margin:14px 0 6px;font-size:13px;font-weight:600;color:var(--ink-2)' }, 'Sérülés típusa (több is választható)'),
          h('div', { class: 'chips' }, (p.area === 'int' ? DAMAGE_SUBS_INT : DAMAGE_SUBS).map(s => h('button', { 'aria-pressed': subsOf(p).includes(s), onclick: () => {
            const on = subsOf(p).includes(s); p.subs = on ? subsOf(p).filter(x => x !== s) : [...subsOf(p), s]; p.sub = p.subs.join(', '); touch(); draw(); } }, s))),
          h('label', { class: 'lbl', style: 'display:block;margin:14px 0 6px;font-size:13px;font-weight:600;color:var(--ink-2)' }, 'Méret'),
          h('div', { class: 'seg' }, DAMAGE_SIZES.map(s => h('button', { type: 'button', 'aria-pressed': p.size === s, onclick: () => { p.size = p.size === s ? '' : s; touch(); draw(); } }, s))))
      : h('div', { class: 'field', style: 'margin-top:14px' }, h('label', { class: 'lbl', style: 'display:block;margin-bottom:6px;font-size:13px;font-weight:600;color:var(--ink-2)' }, 'Mért rétegvastagság'),
          h('div', { class: 'thick-row' },
            h('div', { class: 'unit' }, h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', value: dig(p.thick), oninput: e => { p.thick = remask(e.target, MASKS.number, { max: 9999, unit: 'µm' }, p.thick); touch(); } }), h('span', {}, 'µm')),
            micBtn(n => { p.thick = String(Math.min(n, 9999)); touch(); draw(); toast(`${p.thick} µm`); })));
    const addFiles = async fs => {
      let n = 0;
      for (const f of fs) { try { p.photos.push(await compress(f)); n++; } catch { toast('Nem sikerült a képet beolvasni'); } }
      if (n) { touch(); draw(); toast(n > 1 ? `${n} fotó hozzáadva` : 'Fotó hozzáadva'); }
    };
    // fotók: nagy csempék; koppintásra teljes képernyős nézegető (lapozás, csere, törlés)
    const photos = h('div', {},
      h('div', { class: 'ph-actions' },
        canCapture() ? photoBtn('ph-btn cam', 'camera', 'Fotózás', true, false, addFiles) : null,
        photoBtn('ph-btn', 'upload', canCapture() ? 'Feltöltés' : 'Fotó feltöltése', false, true, addFiles)),
      h('div', { class: 'gallery' },
        p.photos.map((src, i) => h('button', { class: 'gl-item', 'aria-label': `${i + 1}. fotó megnyitása`, onclick: () => openViewer(p, i, draw) },
          h('img', { src, alt: '' }), h('span', { class: 'gl-n' }, `${i + 1}/${p.photos.length}`))),
),
      p.photos.length ? h('div', { class: 'gl-hint' }, 'Koppints a fotóra a nagyításhoz, cseréhez vagy törléshez.') : null);
    dlg.append(h('div', { class: 'sheet' },
      h('h3', {}, `${p.type === 'paint' ? 'Rétegvastagság' : 'Sérülés'} #${pidx(cur.pins, p) + 1} · ${pinPlace(p)}`),
      typeSeg, sideSeg, subs,
      h('div', { class: 'field', style: 'margin-top:14px' }, h('label', { class: 'lbl', style: 'display:block;margin-bottom:6px;font-size:13px;font-weight:600;color:var(--ink-2)' }, 'Megjegyzés'),
        h('textarea', { rows: 3, oninput: e => { p.note = e.target.value; touch(); } }, p.note)),
      h('div', { style: 'margin-top:14px' }, h('label', { class: 'lbl', style: 'display:block;margin-bottom:6px;font-size:13px;font-weight:600;color:var(--ink-2)' }, `Fotók (${p.photos.length})`), photos),
      h('div', { class: 'row-actions' },
        h('button', { class: 'ghost-btn danger icon-btn', 'aria-label': 'Jelölés törlése', title: 'Jelölés törlése', onclick: async () => {
          if (pinHasData(p) && !(await ask('Törlöd a jelölést?', `A jelölés${p.photos.length ? ` és a ${p.photos.length} fotója` : ''} törlődik.`, 'Törlés', true))) return;
          cur.pins = cur.pins.filter(x => x !== p); touch(); del();
        } }, ico('trash')),
        h('button', { class: 'primary-btn', onclick: () => done() }, 'Kész'))));
  };
  draw();
}
$('#dlg').addEventListener('click', e => { if (e.target.id !== 'dlg' || e.target.dataset.lock) return; if (e.target.dataset.pinGuard && e.target._guard) e.target._guard(); else e.target.close(); });

// ---------- teljes képernyős fotónézegető (jelölés fotói) ----------
// p: a jelölés (a p.photos tömböt módosítja); after: módosítás után hívódik (pl. az alatta lévő nézet frissítése)
function openViewer(p, i, after) {
  let v = $('#viewer');
  if (!v) { v = h('dialog', { id: 'viewer', class: 'viewer', 'aria-label': 'Fotó' }); document.body.append(v); }
  const n = () => p.photos.length;
  const changed = () => { touch(); after && after(); };
  const step = d => { if (n() > 1) { i = (i + d + n()) % n(); draw(); } };
  const replace = async ([f]) => { try { p.photos[i] = await compress(f); changed(); draw(); toast('Fotó lecserélve'); } catch { toast('Nem sikerült a képet beolvasni'); } };
  const draw = () => {
    if (!n()) { v.close(); return; }
    i = Math.max(0, Math.min(i, n() - 1));
    v.replaceChildren(
      h('div', { class: 'vw-top' },
        h('div', { class: 'vw-t' }, h('b', {}, `${p.type === 'paint' ? 'Rétegvastagság' : 'Sérülés'} #${pidx(cur.pins, p) + 1}`), ' · ', pinPlace(p)),
        h('span', { class: 'vw-n' }, `${i + 1} / ${n()}`),
        h('button', { class: 'vw-x', 'aria-label': 'Bezárás', onclick: () => v.close() }, '✕')),
      h('div', { class: 'vw-stage' },
        h('img', { src: p.photos[i], alt: `${i + 1}. fotó` }),
        n() > 1 ? h('button', { class: 'vw-nav prev', 'aria-label': 'Előző fotó', onclick: () => step(-1) }, '‹') : null,
        n() > 1 ? h('button', { class: 'vw-nav next', 'aria-label': 'Következő fotó', onclick: () => step(1) }, '›') : null),
      h('div', { class: 'vw-bar' },
        canCapture() ? photoBtn('vw-btn', 'camera', 'Újrafotózás', true, false, replace) : null,
        photoBtn('vw-btn', 'swap', 'Csere', false, false, replace),
        h('button', { class: 'vw-btn danger', onclick: async () => {
          if (!(await ask('Törlöd a fotót?', `${i + 1}. fotó a ${n()} közül. Nem vonható vissza.`, 'Törlés', true))) return;
          p.photos.splice(i, 1); changed(); toast('Fotó törölve'); draw();
        } }, ico('trash'), h('span', {}, 'Törlés'))));
  };
  // lapozás húzással
  let tx = 0, ty = 0;
  v.ontouchstart = e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; };
  v.ontouchend = e => {
    if (e.touches.length) return;
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
  };
  v.onkeydown = e => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); };
  draw();
  if (!v.open) v.showModal();
}

// ---------- összegzés ----------
function renderSummary(m) {
  setTimeout(() => cur && preparePrint(cur), 0);
  const f = cur.f, v = k => f[k] || '–';
  const dl = rows => h('dl', {}, rows.filter(r => r[1] || r[1] === 0).flatMap(([k, val]) => [h('dt', {}, k), h('dd', {}, String(val))]));
  const extrasText = [];
  m.append(h('div', { class: 'toolbar no-print' },
    h('button', { class: 'ghost-btn', onclick: () => { if (isStandalone()) return exportPdf(cur); preparePrint(cur); setTimeout(() => print(), 150); } }, ico('print'), 'Nyomtatás / PDF'),
    h('button', { class: 'ghost-btn', onclick: () => download(cur) }, ico('download'), 'Mentés JSON-ként')));
  // hiányzó kötelező alapadatok – koppintásra odaugrik
  const FORM_PAGE = { azonosito: 'alap', dokumentumok: 'alap', tisztasag: 'telepi', muszakiallapot: 'telepi', szerviz: 'telepi', gumi: 'telepi' };
  const FORM_TAB = { tisztasag: 'allapot', muszakiallapot: 'allapot', szerviz: 'allapot', gumi: 'gumi' };
  const where = k => { const [fk, defs] = Object.entries(FORMS).find(([, ds]) => ds.some(d => d.k === k)) || []; return { label: (defs || []).find(d => d.k === k)?.label || k, tab: FORM_TAB[fk], page: Math.max(0, PAGES.findIndex(p => p.id === FORM_PAGE[fk])) }; };
  const missing = REQUIRED.filter(k => !f[k] && f[k] !== 0), bad = badFields(f);
  const probs = [...missing.map(k => [k, '']), ...bad.map(k => [k, ' (hibás)'])];
  m.append(probs.length
    ? h('div', { class: 'card missing no-print' }, h('h2', { class: 'ic-h', style: 'margin-top:0' }, ico('alert'), `${bad.length ? (missing.length ? 'Hiányzó vagy hibás adatok' : 'Hibás adatok') : 'Hiányzó alapadatok'} (${probs.length})`),
        h('div', { class: 'miss-list' }, probs.map(([k, t]) => { const w = where(k); return h('button', { class: 'miss-btn', onclick: () => { focusField = k; if (w.tab) telepiTab = w.tab; go(`#/e/${cur.id}/${w.page}`); } }, w.label + t + ' ›'); })))
    : h('div', { class: 'card complete no-print' }, ico('check'), ' Minden kötelező alapadat ki van töltve, a formátumok rendben.'));
  // lépések állapota: kész / hiányos / még üres (koppintásra odaugrik)
  const probPage = {}; probs.forEach(([k]) => { const pg = where(k).page; probPage[pg] = (probPage[pg] || 0) + 1; });
  const formFilled = ids => ids.some(id => FORMS[id].some(d => { const x = f[d.k]; return x || x === 0; }));
  const stepInfo = PAGES.slice(0, -1).map((P, i) => {
    if (probPage[i]) return { st: 'miss', t: `${probPage[i]} hiányzó` };
    if (P.id === 'felszereltseg') {
      const n = EQUIP_TABS.reduce((a, [k]) => a + (+subStat('felszereltseg', k) || 0), 0);
      return n ? { st: 'ok', t: `${n} kijelölve` } : { st: 'none', t: 'nincs jelölve' };
    }
    if (P.id === 'telepi') return cur.pins.length || formFilled(['tisztasag', 'muszakiallapot', 'szerviz', 'gumi']) ? { st: 'ok', t: `${cur.pins.length} jelölés` } : { st: 'none', t: 'nincs jelölés' };
    const ids = { alap: ['azonosito', 'dokumentumok'] }[P.id] || [];
    return formFilled(ids) ? { st: 'ok', t: 'kitöltve' } : { st: 'none', t: 'üres' };
  });
  m.append(h('div', { class: 'card steps-card no-print' }, h('h2', { style: 'margin-top:0' }, 'Lépések állapota'),
    h('div', { class: 'steps-list' }, stepInfo.map((s, i) => h('button', { class: 'st-row ' + s.st, onclick: () => go(`#/e/${cur.id}/${i}`) },
      h('span', { class: 'st-n' }, s.st === 'ok' ? ico('check') : s.st === 'miss' ? ico('alert') : String(i + 1)),
      h('span', { class: 'st-name' }, PAGES[i].short), h('span', { class: 'st-t' }, s.t))))));
  m.append(h('div', { class: 'card sum' }, h('h2', { style: 'margin-top:0' }, 'Gépjármű'),
    dl([['Rendszám', f.plate], ['Alvázszám', f.vin], ['Gyártmány / modell', [f.make, f.model].filter(Boolean).join(' ')], ['Évjárat', ymText(f)], ['Kivitel', f.body], ['Üzemanyag', f.fuel],
      ['Teljesítmény', f.kw && `${f.kw} kW (${Math.round(f.kw * 1.35962)} LE)`], ['Hengerűrtartalom', f.ccm && f.ccm + ' cm³'], ['Szín', f.color], ['Km állás', f.km && group3(dig(f.km)) + ' km'], ['Váltó', f.gearbox],
      ['Tulajdonosok száma', f.owners], ['Biztosítás', f.insurance], ['Magyarországi', f.hu], ['Autópálya-matrica', f.vignette],
      ['Forgalmi engedély', [f.doc_reg, f.doc_reg_valid && 'érvényes: ' + f.doc_reg_valid].filter(Boolean).join(', ')],
      ['Műszaki vizsga érvényes', f.mot_valid],
      ['Törzskönyv', [f.doc_title, f.doc_title_why].filter(Boolean).join(' – ')],
      ['Szervizkönyv', [f.doc_service, f.doc_service_until && 'vezetve: ' + f.doc_service_until].filter(Boolean).join(', ')],
      ['Rendszeresen szervizelt', f.serviced], ['Utolsó szervíz', f.last_service_km && group3(dig(f.last_service_km)) + ' km'],
      ['Felszereltségi szint', f.trim && f.trim + (trimIsAi(cur) ? ' (MI-becslés)' : '')],
      ['Felmérő', f.inspector], ['Felmérés kezdete', new Date(cur.created).toLocaleString('hu-HU', { dateStyle: 'short', timeStyle: 'short' })]])));
  m.append(trimCard());
  Object.entries(SECTIONS).forEach(([key, S]) => {
    const labels = [], aiL = new Set();
    S.groups.forEach(g => g.items.forEach(l => {
      const id = slug(l);
      if (g.radio ? (cur.checks[g.key] || [])[0] === id : (cur.checks[key] || []).includes(id)) {
        labels.push(g.radio ? `${g.name}: ${l}` : l);
        if (aiPre().includes(`${g.radio ? g.key : key}/${id}`)) aiL.add(labels[labels.length - 1]);
      }
    }));
    extrasText.push(`${S.title}: ${labels.join(', ') || '–'}`);
    m.append(h('div', { class: 'card sum' }, h('h2', { style: 'margin-top:0' }, `${S.title} (${labels.length})`),
      labels.length ? h('div', { class: 'tags' }, labels.map(l => aiL.has(l) ? h('span', { class: 'ai', title: 'Az MI jelölte be, még nincs ellenőrizve' }, l, h('small', {}, ' MI')) : h('span', {}, l))) : h('span', { style: 'color:var(--ink-2)' }, 'Nincs kijelölve')));
  });
  m.append(h('div', { class: 'toolbar no-print' }, h('button', { class: 'ghost-btn', onclick: async () => {
    const txt = extrasText.join('\n\n');
    try { await navigator.clipboard.writeText(txt); toast('Extrák a vágólapon'); } catch { prompt('Másold ki:', txt); }
  } }, ico('copy'), 'Extrák másolása (hasznaltauto.hu-hoz)'),
    h('button', { class: 'ghost-btn', onclick: descSheet }, ico('copy'), 'Hirdetés leírása (hasznaltauto.hu-hoz)')));
  const cond = FORMS.tisztasag.concat(FORMS.muszakiallapot, FORMS.gumi, FORMS.szerviz).map(d => [d.label, f[d.k]]);
  m.append(h('div', { class: 'card sum' }, h('h2', { style: 'margin-top:0' }, 'Állapot, szerviz, gumiabroncsok'), dl(cond)));
  m.append(h('div', { class: 'card sum' }, h('h2', { style: 'margin-top:0' }, `Sérülések és rétegvastagság (${cur.pins.length})`),
    cur.prior ? h('p', {}, h('b', {}, 'Korábbi sérülések/javítások: '), cur.prior) : null,
    cur.pins.length ? cur.pins.slice().sort((a, b) => (a.type === 'paint' ? 0 : 1) - (b.type === 'paint' ? 0 : 1)).map(p => h('div', { style: 'margin:10px 0' },
      h('b', {}, `${pidx(cur.pins, p) + 1}. ${pinTitle(p)}`), ` · ${pinPlace(p)}`, p.note ? h('div', {}, p.note) : null,
      p.photos.length ? h('div', { class: 'sum-photos' }, p.photos.map((s, j) => h('button', { class: 'gl-item', 'aria-label': `${j + 1}. fotó megnyitása`, onclick: () => openViewer(p, j, renderEditor) }, h('img', { src: s, alt: '' })))) : null)) : h('span', { style: 'color:var(--ink-2)' }, 'Nincs jelölés')));
}

// ---------- nyomtatás: a papír „Gépjármű állapotfelmérő lap” elrendezésében ----------
// A #printdoc csak nyomtatáskor látszik (style.css: @media print). Az összegzés oldal előre elkészíti
// (így a logó és a fotók betöltődnek), a „beforeprint” pedig frissíti, ha közben változott a felmérés.
function buildPrint(r) {
  migrateChecks(r);
  const f = r.f, D = k => ALL_FIELDS().find(d => d.k === k) || { k, label: k, opts: [] };
  const val = (k, unit) => f[k] ? (D(k).type === 'number' ? group3(dig(f[k])) : String(f[k])) + (unit ? ' ' + unit : '') : '';
  // választható értékek; a kiválasztott „bekarikázva”, mint kézzel kitöltve
  const opts = k => h('span', { class: 'pp-opts' }, (D(k).opts || []).flatMap((o, i) => [i ? ' / ' : '', h('span', { class: 'pp-o' + (f[k] === o ? ' on' : '') }, o)]));
  const head = () => h('div', { class: 'pp-head' }, h('img', { class: 'pp-logo', src: 'logo.png', alt: 'AUTO26.HU' }),
    h('div', { class: 'pp-plate' }, h('span', {}, 'RENDSZÁM'), h('b', {}, f.plate || '')));
  const page = (...k) => h('section', { class: 'pp-page' }, head(), ...k);
  const tight = (...k) => { const s = page(...k); s.classList.add('pp-tight'); return s; };
  const t4 = rows => h('table', { class: 'pp-t4' }, h('tbody', {}, rows.map(([a, b, c, d]) =>
    h('tr', {}, h('th', {}, a), h('td', {}, b), h('th', {}, c || ''), h('td', {}, d || '')))));
  const t2 = rows => h('table', { class: 'pp-t2' }, h('tbody', {}, rows.map(cells => h('tr', {}, cells.map(c => h('td', {}, c))))));
  const cell = (k, extra) => [h('span', { class: 'pp-l' }, D(k).label + ': '), extra || opts(k)];
  const note = (label, k) => [h('span', { class: 'pp-l' }, label + ': '), h('span', { class: 'pp-v' }, f[k] || '')];
  const lines = (label, text, n = 2) => h('div', { class: 'pp-lines-wrap' }, label ? h('div', { class: 'pp-l' }, label) : null,
    h('div', { class: 'pp-lines', style: `min-height:${n * 1.9}em` }, text || ''));
  const egyeb = k => h('div', { class: 'pp-egyeb' }, h('span', { class: 'pp-l' }, 'Egyéb:'), h('span', { class: 'pp-dots' }, f[k] || ''));
  const bar = t => h('div', { class: 'pp-bar' }, t + ':');
  // felszereltségi lista: a papírhoz hasonlóan 3 oszlopban, ☒ = megvan
  const checklist = (key, groups) => h('div', { class: 'pp-checks' }, groups.flatMap(g => [
    g.radio ? h('div', { class: 'pp-chk-h' }, g.name) : null,
    ...g.items.map(l => {
      const id = slug(l), on = g.radio ? (r.checks[g.key] || [])[0] === id : (r.checks[key] || []).includes(id);
      const ai = on && aiPre(r).includes(`${g.radio ? g.key : key}/${id}`);
      return h('div', { class: 'pp-chk' + (on ? ' on' : '') }, h('span', { class: 'pp-cb' }, on ? '✕' : ''), h('span', {}, l, ai ? h('i', { class: 'pp-ai' }, ' (MI)') : null));
    })]));
  const secPage = key => { const S = SECTIONS[key], named = S.groups.filter(g => g.name && !g.radio);
    return named.length ? named.map(g => [bar(g.name), checklist(key, [g])]) : [bar(S.title), checklist(key, S.groups)]; };

  const doc = h('div', { id: 'printdoc', 'data-u': r.updated });
  // 1. alapadatok
  doc.append(page(
    h('h1', { class: 'pp-title' }, 'Gépjármű állapotfelmérő lap'),
    h('h2', {}, 'Gépjármű azonosító paraméterek'),
    t4([['Gyártmány:', val('make'), 'Típus:', val('model')],
      ['Felszereltségi szint:', f.trim ? f.trim + (trimIsAi(r) ? ' (MI-becslés)' : '') : '', '', ''],
      ['Kivitel:', val('body'), 'Szín:', val('color')],
      ['Km számláló állása:', val('km', 'km'), 'Váltó típusa:', opts('gearbox')],
      ['Tulajdonosok száma:', val('owners'), 'Biztosítás:', opts('insurance')],
      ['Magyarországi:', opts('hu'), 'Autópálya-matrica:', opts('vignette')],
      ['Alvázszám (VIN):', val('vin'), 'Évjárat:', ymText(f)],
      ['Üzemanyag:', val('fuel'), 'Teljesítmény:', f.kw ? `${val('kw')} kW (${Math.round(f.kw * 1.35962)} LE)` : ''],
      ['Hengerűrtartalom:', val('ccm', 'cm³'), 'Műszaki vizsga érvényes:', val('mot_valid')]]),
    h('h2', {}, 'Dokumentumok'),
    t4([['Forgalmi engedély:', opts('doc_reg'), 'Érvényesség dátuma:', val('doc_reg_valid')],
      ['Törzskönyv:', opts('doc_title'), 'Ha nincs, miért nincs:', val('doc_title_why')],
      ['Szervizkönyv:', opts('doc_service'), 'Meddig van vezetve:', val('doc_service_until')],
      ['Rendszeresen szervizelt:', opts('serviced'), 'Utolsó szervíz:', val('last_service_km', 'km')]]),
    h('div', { class: 'pp-sign' },
      h('div', {}, h('span', { class: 'pp-l' }, 'Felmérő: '), h('b', {}, f.inspector || '')),
      h('div', {}, h('span', { class: 'pp-l' }, 'Felmérés kezdete: '), h('b', {}, new Date(r.created).toLocaleString('hu-HU', { dateStyle: 'short', timeStyle: 'short' }))))));
  // 2–6. felszereltség (a papír sorrendjében)
  const aiFoot = () => aiPre(r).length ? h('p', { class: 'pp-foot' }, '(MI) = a felszereltségi szint alapján az MI jelölte be, a felmérő még nem ellenőrizte.') : null;
  EQUIP_TABS.forEach(([id]) => { const ks = pageSecs(id); if (ks.length) doc.append(page(...ks.flatMap(secPage), aiFoot())); });
  // 7. állapot, szerviztörténet, gumiabroncsok
  doc.append(tight(
    h('h2', {}, 'Tisztasági állapot'),
    t2([[cell('cl_exterior'), cell('cl_cabin')], [cell('cl_seats'), cell('cl_trunk')], [cell('cl_engine'), '']]),
    egyeb('cl_other'),
    h('h2', {}, 'Műszaki állapot'),
    t2([[cell('tc_lights'), note('Egyéb', 'tc_lights_note')], [cell('tc_hvac'), note('Egyéb', 'tc_hvac_note')],
      [cell('tc_dash'), note('Ha igen, micsoda', 'tc_dash_note')], [cell('tc_brakes'), ''],
      [cell('tc_chassis'), note('Hiba leírása', 'tc_chassis_note')], [cell('tc_shocks'), note('Hiba leírása', 'tc_shocks_note')]]),
    egyeb('tc_other'),
    h('h2', {}, 'Szerviztörténet'),
    lines('', f.service_history, 2),
    h('h2', {}, 'Gumiabroncsok és felnik'),
    t2([[cell('tire_type'), [h('span', { class: 'pp-l' }, 'Gyártmány: '), h('span', { class: 'pp-v' }, f.tire_brand || ''), h('span', { class: 'pp-l', style: 'margin-left:6mm' }, 'Méret: '), h('span', { class: 'pp-v' }, f.tire_size || '')]],
      [cell('spare'), cell('spare_match')], [cell('rim'), cell('set2')], [cell('set2_rim'), ''], [cell('tread'), cell('tire_bad')]]),
    egyeb('tire_other')));
  // 8. sérülések: az ábra a jelölésekkel + lista
  migratePins(r);
  const artEl = (area, view) => {
    const V = artOf(area, view), el = h('div', { class: 'canvas pp-car' + (area === 'int' ? ' pp-photo' : ''), style: `aspect-ratio:${V.w}/${V.h}` });
    if (area === 'int') el.append(h('img', { src: V.img, alt: '' })); else el.innerHTML = `<svg viewBox="0 0 ${V.w} ${V.h}">${V.svg}</svg>`;   // a képet nem SVG-ben, hogy a PDF-ben is betöltsön
    r.pins.filter(p => p.area === area && (area !== 'int' || p.iview === view)).forEach(p => el.append(pinMark('span', p, pidx(r.pins, p), { style: `left:${p.x * 100}%;top:${p.y * 100}%` })));
    return el;
  };
  const sortedPins = r.pins.slice().sort((a, b) => (a.type === 'paint' ? 0 : 1) - (b.type === 'paint' ? 0 : 1));
  doc.append(page(artEl('ext'),
    lines('Korábbi sérülések / javítások leírása', r.prior, 2),
    h('div', { class: 'pp-dmg-h' }, h('b', {}, 'Szemrevételezéssel megállapítható sérülések, karcolások, hiányok (X jelölés + szöveges megjegyzés)'),
      h('div', {}, 'Festékvastagság ha eltér a normáltól a kép mellett feltüntetendő.')),
    r.pins.length ? h('table', { class: 'pp-pins' },
      h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Hely'), h('th', {}, 'Megállapítás'), h('th', {}, 'Megjegyzés'), h('th', {}, 'Fotó'))),
      h('tbody', {}, sortedPins.map(p => h('tr', {},
        h('td', {}, pinEl('span', p, pidx(r.pins, p))), h('td', {}, pinPlace(p)),
        h('td', {}, pinDesc(p)),
        h('td', {}, p.note || ''), h('td', {}, p.photos.length ? p.photos.length + ' db' : '–')))))
      : h('div', { class: 'pp-l', style: 'margin-top:3mm' }, 'Nincs jelölés.')));
  // a belső tér ábrája, ha van belső jelölés
  const intViews = INT_VIEWS.filter(v => r.pins.some(p => p.area === 'int' && p.iview === v.id));
  for (let k = 0; k < intViews.length; k += 2) doc.append(page(h('h2', {}, 'Belső tér – sérülések, kopások'),
    ...intViews.slice(k, k + 2).flatMap(v => [h('div', { class: 'pp-l', style: 'margin:3mm 0 1mm' }, v.title), artEl('int', v.id)])));
  // melléklet: fotók jelölésenként, lapokra bontva (laponként legfeljebb 4 képsor), hogy a képek ne vágódjanak el
  const withPh = sortedPins.map(p => [p, pidx(r.pins, p)]).filter(([p]) => p.photos.length), phPages = [];
  let pg = null, left = 0;
  withPh.forEach(([p, i]) => {
    const rest = p.photos.slice(); let cont = false;
    while (rest.length) {
      if (left < 1) { pg = []; phPages.push(pg); left = 4; }
      const take = rest.splice(0, left * 3); left -= Math.ceil(take.length / 3);
      pg.push(h('div', { class: 'pp-ph-block' },
        h('div', { class: 'pp-ph-cap' }, pinEl('span', p, i), h('b', {}, pinTitle(p)), ` · ${pinPlace(p)}`, p.note ? ` – ${p.note}` : '', cont ? ' (folytatás)' : ''),
        h('div', { class: 'pp-ph-grid' }, take.map(src => h('img', { src, alt: '' })))));
      cont = true;
    }
  });
  phPages.forEach((bl, n) => doc.append(page(h('h2', {}, 'Melléklet – fotók' + (phPages.length > 1 ? ` (${n + 1}/${phPages.length})` : '')), bl)));
  return doc;
}
function preparePrint(r) {
  const old = $('#printdoc');
  if (old && old.dataset.u === String(r.updated) && old.dataset.id === r.id) return;
  const doc = buildPrint(r); doc.dataset.id = r.id;
  old ? old.replaceWith(doc) : document.body.append(doc);
}
window.addEventListener('beforeprint', () => { if (cur) preparePrint(cur); });

// ---------- PDF (telepített appban) ----------
// iOS-en a főképernyőről indított (standalone) PWA-ban a window.print() nem csinál semmit, ezért ott
// ---------- felszereltségi szint javaslat (MI-becslés, Supabase Edge Function → Claude) ----------
// Csak járműadat megy ki (gyártmány, modell, évjárat, motor, kivitel, bejelölt extrák) – rendszám, alvázszám, név, fotó nem.
// Tárolás: r.ai = { trim: { at, model, candidates, note, sources, n, pick }, pre: [MI által előjelölt, még nem ellenőrzött extrák] }
// Extra-hivatkozás: „<rovat>/<slug>” (rádiócsoportnál a csoport kulcsa, pl. „klima/automata_klima”).
const aiPre = (r = cur) => (r && r.ai && r.ai.pre) || [];
function aiUnmark(...refs) { if (!cur.ai || !cur.ai.pre) return; const x = new Set(refs); cur.ai.pre = cur.ai.pre.filter(r => !x.has(r)); }
const trimIsAi = r => !!(r.f.trim && r.ai && r.ai.trim && r.ai.trim.pick === r.f.trim);
function trimNote(f) {
  if (cur && f === cur.f && trimIsAi(cur)) return 'MI-becslés – ha lehet, ellenőrizd (szervizkönyv, feliratok, felszereltség)';
  return f.trim ? '' : 'Ha nem tudod: az extrák bejelölése után az Összegzés oldalon MI-javaslatot kérhetsz';
}
function extrasCatalogue() {
  const out = [];
  Object.entries(SECTIONS).forEach(([key, S]) => S.groups.forEach(g => g.items.forEach(l => {
    const id = slug(l);
    if (!(g.radio && id === 'nincs')) out.push([`${g.radio ? g.key : key}/${id}`, g.radio ? `${g.name}: ${l}` : l, S.title]);
  })));
  return out;
}
const refOn = (r, ref) => { const [k, id] = ref.split('/'); return (r.checks[k] || []).includes(id); };
const RADIO_KEYS = () => new Set(Object.values(SECTIONS).flatMap(S => S.groups.filter(g => g.radio).map(g => g.key)));
function trimCard() {
  const t = cur.ai && cur.ai.trim, n = extrasCatalogue().filter(c => refOn(cur, c[0])).length;
  return h('div', { class: 'card trim-card no-print' },
    h('h2', { class: 'ic-h', style: 'margin-top:0' }, ico('spark'), 'Felszereltségi szint'),
    h('p', { class: 'trim-now' }, cur.f.trim ? h('b', {}, cur.f.trim) : h('span', { class: 'mut' }, 'Nincs megadva'), trimIsAi(cur) ? h('span', { class: 'ai-tag' }, 'MI-becslés') : null),
    h('p', { class: 'mut' }, `A bejelölt extrák (${n}) alapján az MI 1–3 lehetséges gyári felszereltségi szintet javasol, forrásokkal, és megmutatja, mi lenne még széria az adott szintben. Ez becslés: az autón ellenőrizd. Csak járműadatok mennek ki (rendszám és alvázszám nem).`),
    h('div', { class: 'row-actions', style: 'justify-content:flex-start;flex-wrap:wrap' },
      h('button', { class: 'primary-btn', onclick: requestTrim }, ico('spark'), t ? 'Új javaslat kérése' : 'Javaslat kérése'),
      t ? h('button', { class: 'ghost-btn', onclick: () => trimSheet() }, `Legutóbbi javaslat (${new Date(t.at).toLocaleString('hu-HU', { dateStyle: 'short', timeStyle: 'short' })})`) : null));
}
async function requestTrim() {
  const rec = cur, f = rec.f;
  if (!f.make || !f.model) return ask('Hiányzó adat', 'Előbb add meg a gyártmányt és a modellt (Alap oldal).', 'Rendben');
  if (!Sync.user) return ask('Bejelentkezés szükséges', 'A javaslathoz be kell jelentkezni.', 'Rendben');
  if (!navigator.onLine) return ask('Nincs internet', 'A javaslathoz internetkapcsolat kell.', 'Rendben');
  const cat = extrasCatalogue(), checked = cat.filter(c => refOn(rec, c[0])).map(c => c[0]);
  if (checked.length < 5 && !(await ask('Kevés bejelölt extra', `Csak ${checked.length} extra van bejelölve, így a javaslat bizonytalan lesz. Előbb érdemes végigmenni a felszereltség oldalain. Így is kéred?`, 'Kérem'))) return;
  const dlg = $('#dlg'), bar = h('div', { class: 'ocr-prog busy' }, h('i'));
  if (dlg.open) dlg.close();
  dlg.dataset.lock = '1'; dlg.onclose = null; dlg.innerHTML = '';
  dlg.append(h('div', { class: 'sheet menu-sheet' }, h('h3', {}, 'Felszereltségi szint keresése…'), bar,
    h('div', { class: 'menu-sub' }, 'Az MI megkeresi a modell felszereltségi szintjeit és azok szériafelszereltségét. Általában fél–másfél perc.')));
  dlg.oncancel = e => e.preventDefault();
  dlg.showModal();
  let res;
  try {
    res = await Sync.invoke('felszereltseg', {
      car: { make: f.make, model: f.model, year: f.year, year_m: f.year_m, body: f.body, fuel: f.fuel, kw: f.kw, ccm: f.ccm, gearbox: f.gearbox },
      checked, catalogue: cat });
  } catch (e) {
    console.error(e); delete dlg.dataset.lock; dlg.oncancel = null; dlg.close();
    return ask('Nem sikerült a javaslat', String(e.message || e), 'Rendben');
  }
  delete dlg.dataset.lock; dlg.oncancel = null; dlg.close();
  if (!res || !res.candidates || !res.candidates.length) return ask('Nincs javaslat', (res && res.note) || 'Az MI nem talált megfelelő felszereltségi szintet.', 'Rendben');
  rec.ai = { ...(rec.ai || {}), trim: { at: Date.now(), model: res.model, candidates: res.candidates, note: res.note, sources: res.sources || [], n: checked.length, pick: rec.ai && rec.ai.trim ? rec.ai.trim.pick : null } };
  if (cur !== rec) return;
  touch(); trimSheet();
}
function trimSheet() {
  const t = cur.ai && cur.ai.trim; if (!t) return;
  const lab = new Map(extrasCatalogue().map(c => [c[0], c[1]]));
  const names = refs => refs.map(r => lab.get(r)).filter(Boolean).join(', ');
  const dlg = $('#dlg'); delete dlg.dataset.lock; dlg.onclose = null; dlg.innerHTML = '';
  const cands = t.candidates.map((c, i) => {
    const miss = c.typical_missing.filter(r => lab.has(r) && !refOn(cur, r));
    const cbs = miss.map(r => ({ r, cb: h('input', { type: 'checkbox', checked: true }) }));
    return h('div', { class: 'trim-cand' + (i ? '' : ' first') + (cur.f.trim === c.name ? ' picked' : '') },
      h('div', { class: 'trim-head' }, h('b', {}, c.name), h('span', { class: 'trim-pct' }, c.likelihood + '%')),
      h('div', { class: 'trim-meter' }, h('i', { style: `width:${c.likelihood}%` })),
      c.reason ? h('p', {}, c.reason) : null,
      c.matching.length ? h('p', { class: 'trim-l ok' }, h('b', {}, `Széria ebben a szintben (${c.matching.length}): `), names(c.matching)) : null,
      c.optional.length ? h('p', { class: 'trim-l' }, h('b', {}, `Nem széria, felár / csomag lehet (${c.optional.length}): `), names(c.optional)) : null,
      cbs.length ? h('div', { class: 'trim-miss' },
        h('b', {}, `Ebben a szintben széria, de nincs bejelölve (${cbs.length})`),
        h('small', {}, 'A kiválasztottakat „MI” jelöléssel bejelöli; a felszereltség oldalain ellenőrizd őket.'),
        cbs.map(x => h('label', {}, x.cb, h('span', {}, lab.get(x.r))))) : null,
      h('button', { class: cur.f.trim === c.name ? 'ghost-btn' : 'primary-btn', onclick: () => {
        const pick = cbs.filter(x => x.cb.checked).map(x => x.r), radios = RADIO_KEYS();
        cur.f.trim = c.name; cur.ai.trim.pick = c.name;
        const pre = new Set(aiPre());
        pick.forEach(ref => {
          const [k, id] = ref.split('/');
          if (radios.has(k)) { if ((cur.checks[k] || []).length) return; cur.checks[k] = [id]; }
          else cur.checks[k] = [...new Set([...(cur.checks[k] || []), id])];
          pre.add(ref);
        });
        cur.ai.pre = [...pre];
        touch(); dlg.close(); renderEditor();
        toast(`Felszereltségi szint: ${c.name}` + (pick.length ? ` · ${pick.length} extra MI-jelöléssel` : ''));
      } }, cur.f.trim === c.name ? 'Ez van kiválasztva – frissítés' : 'Ezt választom'));
  });
  dlg.append(h('div', { class: 'sheet trim-sheet' },
    h('h3', {}, 'Felszereltségi szint – MI-javaslat'),
    h('p', { class: 'menu-sub' }, `${[cur.f.make, cur.f.model, cur.f.year].filter(Boolean).join(' ')} · ${t.n} bejelölt extra alapján · ${new Date(t.at).toLocaleString('hu-HU', { dateStyle: 'short', timeStyle: 'short' })}. Becslés, tévedhet: a forrásokkal és az autón ellenőrizd.`),
    h('div', { class: 'trim-list' }, cands,
      t.note ? h('p', { class: 'trim-note' }, t.note) : null,
      t.sources.length ? h('div', { class: 'trim-src' }, h('b', {}, 'Források'), t.sources.map(s => h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title || s.url))) : null),
    h('div', { class: 'row-actions' }, h('button', { class: 'ghost-btn', onclick: () => dlg.close() }, 'Bezárás'))));
  dlg.showModal();
}

// ---------- Hirdetés leírása (hasznaltauto.hu „Leírás” mező; leiras.js) ----------
// A felmérés adataiból szabályalapúan összerakott szöveg + az Auto26 záró blokkja (Beállítások → Hirdetésleírás; offline az utolsó ismert).
// Csak vágólapra másolható, szerkeszthető; nem tárolódik. A hasznaltauto.hu tiltja az ár / költség kifejezéseket: a lint jelzi.
async function descSheet() {
  const dlg = $('#dlg'); if (dlg.open) dlg.close(); delete dlg.dataset.lock; dlg.onclose = null; dlg.innerHTML = '';
  const tpl = (await Sync.setting('listing.description')) || window.LEIRAS_DEFAULT || {};
  const ta = h('textarea', { class: 'desc-ta', rows: 16, spellcheck: 'false', 'aria-label': 'Hirdetés leírása' }), warn = h('div', { class: 'desc-warn', role: 'status' });
  const check = () => {
    const w = Leiras.lint(ta.value), words = [...new Set(w.map(x => x.word.toLowerCase()))];
    warn.replaceChildren(...(words.length ? [ico('alert'), h('span', {}, `A hasznaltauto.hu nem engedi az ár / költség jellegű kifejezéseket a leírásban: ${words.join(', ')}. Írd át, vagy töröld.`)] : []));
    warn.hidden = !words.length;
  };
  const gen = () => { ta.value = Leiras.build(cur, tpl, SECTIONS).text; check(); };
  ta.addEventListener('input', check); gen();
  dlg.append(h('div', { class: 'sheet trim-sheet desc-sheet' },
    h('h3', {}, 'Hirdetés leírása'),
    h('p', { class: 'menu-sub' }, 'A felmérés adataiból összerakva, a záró blokk a sablonból. Szerkesztheted; a másolt szöveget a hasznaltauto.hu „Leírás” mezőjébe illeszd. A szöveg nem tárolódik.'),
    ta, warn,
    h('div', { class: 'row-actions' },
      h('button', { class: 'ghost-btn', onclick: () => { gen(); toast('Újragenerálva'); } }, 'Újragenerálás'),
      h('button', { class: 'ghost-btn', onclick: () => dlg.close() }, 'Bezárás'),
      h('button', { class: 'primary-btn', onclick: async () => { try { await navigator.clipboard.writeText(ta.value); toast('A leírás a vágólapon'); } catch { ta.select(); toast('Jelöld ki és másold ki'); } } }, ico('copy'), 'Másolás'))));
  dlg.showModal();
}

// ---------- VIN-lekérdezés (VINdata.io, Edge Function `vindata`): gyári adatok és felszereltség ----------
// Csak érvényes, formailag ellenőrzött alvázszámra, külön jóváhagyás után megy ki a kérés (díjköteles); a választ a felmérés
// tárolja (`cur.vd`), ugyanarra a VIN-re nem kérdezünk újra. Személyes adat nem megy ki, csak az alvázszám.
const vinOk = v => { const c = vinCheck(v); return c.valid && (!c.checkRequired || c.checkOk); };
function vinBox() {
  const btn = h('button', { type: 'button', class: 'ghost-btn vin-btn', onclick: () => vinLookup() }), note = h('div', { class: 'fnote' });
  const refresh = () => {
    const v = cur.f.vin || '', ok = vinOk(v), have = cur.vd && cur.vd.vin === v;
    btn.replaceChildren(ico('search'), have ? 'Gyári adatok megnyitása' : 'VIN lekérdezés');
    btn.disabled = !ok;
    note.textContent = !ok ? 'A lekérdezéshez érvényes, 17 karakteres alvázszám kell.'
      : have ? 'Lekérdezve: ' + new Date(cur.vd.at).toLocaleString('hu-HU', { dateStyle: 'short', timeStyle: 'short' })
      : 'Gyári adatok és felszereltség a VINdata.io-ból. Díjköteles, a kérés előtt még egyszer jóváhagyatjuk.';
  };
  refresh();
  return Object.assign(h('div', { class: 'vin-box' }, btn, note), { refresh });
}
async function vinLookup() {
  const rec = cur, vin = rec.f.vin || '';
  if (!vinOk(vin)) return ask('Alvázszám', 'A lekérdezéshez érvényes, 17 karakteres alvázszám kell.', 'Rendben');
  if (rec.vd && rec.vd.vin === vin) return vinSheet();
  if (!Sync.user) return ask('Bejelentkezés szükséges', 'A VIN-lekérdezéshez be kell jelentkezni.', 'Rendben');
  if (!navigator.onLine) return ask('Nincs internet', 'A VIN-lekérdezéshez internetkapcsolat kell.', 'Rendben');
  if (!(await ask('VIN lekérdezése', `Az alvázszám (${vin}) a VINdata.io szolgáltatóhoz kerül, hogy megkapjuk a gyári adatokat és felszereltséget. Díjköteles lekérdezés. Helyes az alvázszám?`, 'Lekérdezem'))) return;
  const dlg = $('#dlg'), bar = h('div', { class: 'ocr-prog busy' }, h('i'));
  if (dlg.open) dlg.close();
  dlg.dataset.lock = '1'; dlg.onclose = null; dlg.innerHTML = '';
  dlg.append(h('div', { class: 'sheet menu-sheet' }, h('h3', {}, 'Gyári adatok lekérdezése…'), bar, h('div', { class: 'menu-sub' }, vin)));
  dlg.oncancel = e => e.preventDefault(); dlg.showModal();
  let res;
  try { res = await Sync.invoke('vindata', { vin }, 70000); }
  catch (e) { console.error(e); delete dlg.dataset.lock; dlg.oncancel = null; dlg.close(); return ask('Nem sikerült a lekérdezés', String(e.message || e), 'Rendben'); }
  delete dlg.dataset.lock; dlg.oncancel = null; dlg.close();
  rec.vd = { ...res, vin, at: Date.now() }; touch();
  if (cur !== rec) return;
  renderEditor(); vinSheet();
}
const VIN_CATS = { safety: 'Biztonság', driver_assistance: 'Vezetést segítő', comfort: 'Kényelem', multimedia: 'Multimédia', lighting: 'Világítás', exterior: 'Külső', interior: 'Belső' };
const VIN_SPEC = [['variant', 'Változat'], ['series', 'Széria'], ['generation', 'Generáció'], ['body_type', 'Kivitel'], ['fuel_type', 'Üzemanyag'], ['engine_description', 'Motor'],
  ['displacement', 'Lökettérfogat (l)'], ['system_power_kw', 'Teljesítmény (kW)'], ['transmission_type', 'Váltó'], ['drive_type', 'Hajtás'], ['exterior_color', 'Külső szín'],
  ['interior_color', 'Belső'], ['production_date', 'Gyártás'], ['steering_side', 'Kormány']];
function vinSheet() {
  const d = cur.vd; if (!d) return;
  const dlg = $('#dlg'); delete dlg.dataset.lock; dlg.onclose = null; dlg.innerHTML = '';
  const v = d.vehicle || {}, specs = VIN_SPEC.filter(([k]) => v[k] != null && v[k] !== '');
  const feats = d.features ? Object.entries(d.features).filter(([, a]) => a.length) : [];
  dlg.append(h('div', { class: 'sheet trim-sheet vin-sheet' },
    h('h3', {}, 'Gyári adatok (VIN)'),
    h('p', { class: 'menu-sub' }, `${[v.make, v.model, v.year].filter(Boolean).join(' ') || d.vin} · ${d.vin} · ${new Date(d.at).toLocaleString('hu-HU', { dateStyle: 'short', timeStyle: 'short' })}. A felszereltség a gyártói lista, angolul; a hiány nem bizonyítja, hogy nincs meg.`),
    h('div', { class: 'trim-list' },
      specs.length ? h('div', { class: 'trim-cand' }, h('dl', { class: 'vin-dl' }, specs.flatMap(([k, l]) => [h('dt', {}, l), h('dd', {}, String(v[k]))]))) : null,
      feats.map(([c, a]) => h('div', { class: 'trim-cand' }, h('b', {}, `${VIN_CATS[c] || c} (${a.length})`), h('p', {}, a.map(x => x.name).join(' · ')))),
      d.options && d.options.length ? h('details', { class: 'trim-cand vin-raw' }, h('summary', {}, `Teljes gyári lista (${d.options.length} tétel)`),
        h('ul', {}, d.options.map(o => h('li', {}, o.code ? h('code', {}, o.code) : null, ' ', o.description || '')))) : null,
      !specs.length && !feats.length && !(d.options && d.options.length) ? h('p', { class: 'trim-note' }, 'A szolgáltató ehhez az alvázszámhoz nem adott adatot. A felszereltséget kézzel töltsd ki.') : null),
    h('div', { class: 'row-actions' }, h('button', { class: 'ghost-btn', onclick: () => dlg.close() }, 'Bezárás'))));
  dlg.showModal();
}

// ---------- kitöltés a forgalmi engedély fotójáról (ocr.js; a kép a készüléken marad) ----------
const OCR_SHOW = {
  year: v => `${v.y}/${v.m}`,
  mot_valid: v => `${v.y}.${v.m}.${v.d}`,
  kw: v => v + ' kW', ccm: v => v + ' cm³'
};
const ocrCur = (k, f) => k === 'year' ? ymText(f) : k === 'kw' && f.kw ? f.kw + ' kW' : k === 'ccm' && f.ccm ? f.ccm + ' cm³' : f[k] || '';
const ocrStore = (k, v) => k === 'mot_valid' ? `${v.y}.${v.m}.${v.d}` : v;
function ocrBar() {
  const run = async ([file]) => {
    const dlg = $('#dlg'), msg = h('div', { class: 'menu-sub' }, 'Kép előkészítése…'), bar = h('div', { class: 'ocr-prog' }, h('i'));
    if (dlg.open) dlg.close();
    dlg.dataset.lock = '1'; dlg.onclose = null; dlg.innerHTML = '';
    dlg.append(h('div', { class: 'sheet menu-sheet' }, h('h3', {}, 'Forgalmi olvasása…'), msg, bar,
      h('div', { class: 'menu-sub' }, 'Első alkalommal letölti az olvasóprogramot (kb. 10 MB). A kép nem töltődik fel sehová.')));
    dlg.oncancel = e => e.preventDefault();
    dlg.showModal();
    let res;
    try {
      res = await Forgalmi.read(file, { onProgress: (t, p) => { msg.textContent = t + (p > 0 && p < 1 ? ` – ${Math.round(p * 100)}%` : '…'); bar.firstChild.style.width = Math.round((p || 0) * 100) + '%'; } });
    } catch (e) {
      console.error(e); delete dlg.dataset.lock; dlg.oncancel = null; dlg.close();
      return ask('Nem sikerült kiolvasni', String(e.message || e), 'Rendben');
    } finally { Forgalmi.done(); }
    delete dlg.dataset.lock; dlg.oncancel = null; dlg.close();
    ocrReview(res);
  };
  return h('div', { class: 'ocr-bar' },
    h('div', { class: 'ocr-t' }, h('b', {}, 'Kitöltés forgalmiból'), h('small', {}, 'Fotó vagy fénymásolat a forgalmi engedélyről. A kép a készüléken marad, nem töltődik fel.')),
    h('div', { class: 'ocr-btns' },
      canCapture() ? photoBtn('ghost-btn', 'camera', 'Fotózás', true, false, run) : null,
      photoBtn('ghost-btn', 'image', canCapture() ? 'Kép' : 'Kép feltöltése', false, false, run)));
}
// a két olvasat között eltérő karakterek kiemelve
function ocrDiff(x) {
  if (!x.r.alt || typeof x.r.v !== 'string' || typeof x.r.alt !== 'string' || x.r.alt.length !== x.r.v.length) return x.val;
  return h('span', {}, [...x.r.v].map((c, i) => c === x.r.alt[i] ? c : h('mark', {}, c)));
}
function ocrReview(res) {
  const f = cur.f, found = Forgalmi.FIELDS.filter(d => res.fields[d.k]);
  if (!found.length) return ask('Nem találtam adatot', 'A képen nem sikerült felismerni a forgalmi mezőit. Próbáld élesebb, egyenesen fotózott képpel vagy a fénymásolatról.', 'Rendben');
  const label = k => (Object.values(FORMS).flat().find(d => d.k === k) || Forgalmi.FIELDS.find(d => d.k === k)).label;
  const rows = found.map(d => {
    const r = res.fields[d.k], val = (OCR_SHOW[d.k] || String)(r.v), now = ocrCur(d.k, f), same = now === val;
    return { k: d.k, r, cb: h('input', { type: 'checkbox', checked: (!now || same) && !r.unsure }), val, now, same };
  });
  const dlg = $('#dlg'); delete dlg.dataset.lock; dlg.onclose = null; dlg.innerHTML = '';
  dlg.append(h('div', { class: 'sheet ocr-review' },
    h('h3', {}, 'Kiolvasott adatok'),
    h('p', { class: 'menu-sub' }, 'Vesd össze a forgalmival, főleg az alvázszámot karakterenként. Csak a bepipált mezők kerülnek be.'),
    h('div', { class: 'ocr-rows' }, rows.map(x => h('label', { class: 'ocr-row' + (x.k === 'vin' ? ' vin' : '') }, x.cb,
      h('span', { class: 'ocr-l' }, label(x.k)),
      h('span', { class: 'ocr-v' }, ocrDiff(x)),
      x.r.unsure ? h('small', { class: 'ocr-alt' }, `Bizonytalan olvasat („${x.r.text || ''}”) – csak akkor pipáld be, ha egyezik a forgalmival`) : null,
      /^alvázszámból/.test(x.r.src || '') ? h('small', { class: 'ocr-now' }, 'A felirat nem volt olvasható, az alvázszám gyártókódjából') : null,
      x.k === 'vin' && typeof x.r.v === 'string' ? (c => !c.valid ? null : c.checkOk ? h('small', { class: 'ocr-now ok' }, 'Az ellenőrzőszám (9. karakter) stimmel – nagy valószínűséggel pontos')
        : c.checkRequired ? h('small', { class: 'ocr-alt' }, `Az ellenőrzőszám nem stimmel (${c.expected} lenne) – valószínű elolvasási hiba, ellenőrizd karakterenként`)
        : h('small', { class: 'ocr-now' }, 'Az ellenőrzőszám nem ellenőrizhető Európában (nem kötelező) – vesd össze a forgalmival'))(vinCheck(x.r.v)) : null,
      x.r.alt ? h('small', { class: 'ocr-alt' }, 'Bizonytalan: a kiemelt karaktereket ellenőrizd (másik olvasat: ' + (OCR_SHOW[x.k] || String)(x.r.alt) + ')') : null,
      x.now && !x.same ? h('small', { class: 'ocr-now' }, 'Jelenleg: ' + x.now) : x.same ? h('small', { class: 'ocr-now ok' }, 'Már ez van beírva') : null))),
    h('div', { class: 'row-actions' },
      h('button', { class: 'ghost-btn', onclick: () => dlg.close() }, 'Mégse'),
      h('button', { class: 'primary-btn', onclick: () => {
        let n = 0;
        rows.forEach(x => {
          if (!x.cb.checked || x.same) return;
          if (x.k === 'year') { f.year = x.r.v.y; f.year_m = x.r.v.m; }
          else if (x.k === 'model') { if (f.make !== res.fields.make?.v && f.make) return; f.model = x.r.v; }
          else f[x.k] = ocrStore(x.k, x.r.v);
          if (x.k === 'make' && f.model && !(MAKES.find(m => m[0] === f.make) || [0, 0, []])[2].includes(f.model)) f.model = undefined;
          n++;
        });
        dlg.close(); touch(); renderEditor(); toast(n ? `${n} mező kitöltve` : 'Nem változott semmi');
      } }, 'Kitöltés'))));
  dlg.showModal();
}

// az app maga készít PDF-et a #printdoc oldalaiból (html2canvas-pro + jsPDF, első használatkor töltődnek
// be, utána a service worker offline is adja), és a megosztás-lapot kínálja (Nyomtatás, Fájlokba mentés…).
const PDF_LIBS = ['https://cdn.jsdelivr.net/npm/html2canvas-pro@2.6.6/dist/html2canvas-pro.min.js', 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js'];
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const loadScript = src => new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('betöltés: ' + src)); }; document.head.append(s);
});
// az SVG-t a html2canvas a stíluslapok nélkül rajzolná ki (a zónák feketék lennének): a számított
// stílusokat beírjuk az elemekre, és képpé alakítjuk; a nem skálázódó vonalvastagságot átszámoljuk
function svgToImg(svg) {
  const P = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'opacity', 'display', 'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'text-anchor', 'dominant-baseline'];
  const vb = svg.viewBox.baseVal, k = vb.width / svg.getBoundingClientRect().width;
  svg.querySelectorAll('*').forEach(el => {
    const cs = getComputedStyle(el), sw = parseFloat(cs.strokeWidth) || 0;
    el.setAttribute('style', P.map(p => `${p}:${cs.getPropertyValue(p)}`).join(';') + `;stroke-width:${cs.vectorEffect === 'non-scaling-stroke' ? sw * k : sw}`);
    el.removeAttribute('class');
  });
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', vb.width * 2); svg.setAttribute('height', vb.height * 2);
  const img = h('img', { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg)), alt: '', style: 'display:block;width:100%;height:auto' });
  svg.replaceWith(img);
  return img.decode().catch(() => {});
}
async function makePdf(r, progress) {
  for (const src of PDF_LIBS) if (!(src.includes('jspdf') ? window.jspdf : window.html2canvas)) await loadScript(src);
  const h2c = window.html2canvas.default || window.html2canvas, { jsPDF } = window.jspdf;
  const doc = buildPrint(r); doc.removeAttribute('id'); doc.className = 'pdf-render';
  document.body.append(doc);
  try {
    await Promise.all([...doc.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
    await Promise.all([...doc.querySelectorAll('svg')].map(svgToImg));
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    const W = 186, H = 275, X = 12, Y = 11, secs = [...doc.querySelectorAll('.pp-page')];
    let first = true;
    for (const [n, sec] of secs.entries()) {
      progress && progress(n + 1, secs.length);
      const c = await h2c(sec, { scale: 2, backgroundColor: '#ffffff', logging: false });
      const pxPerPage = Math.floor(c.width * H / W);   // ha egy lap mégis hosszabb, darabokra vágjuk
      for (let y = 0; y < c.height; y += pxPerPage) {
        const hh = Math.min(pxPerPage, c.height - y), part = document.createElement('canvas');
        part.width = c.width; part.height = hh;
        const g = part.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, part.width, hh); g.drawImage(c, 0, y, c.width, hh, 0, 0, c.width, hh);
        if (!first) pdf.addPage(); first = false;
        pdf.addImage(part.toDataURL('image/jpeg', 0.86), 'JPEG', X, Y, W, hh * W / c.width, undefined, 'FAST');
      }
    }
    return pdf.output('blob');
  } finally { doc.remove(); }
}
async function exportPdf(r) {
  const dlg = $('#dlg'), msg = h('div', { class: 'menu-sub' }, 'Előkészítés…');
  if (dlg.open) dlg.close();
  delete dlg.dataset.lock; dlg.onclose = null; dlg.innerHTML = '';
  dlg.append(h('div', { class: 'sheet menu-sheet' }, h('h3', {}, 'PDF készül…'), msg));
  dlg.showModal();
  let blob;
  try { blob = await makePdf(r, (i, n) => { msg.textContent = `${i}. oldal / ${n}`; }); }
  catch (e) { console.error(e); dlg.close(); ask('Nem sikerült a PDF', navigator.onLine ? 'Próbáld újra.' : 'Az első PDF-hez internetkapcsolat kell (a PDF-készítő ekkor töltődik le).', 'Rendben'); return; }
  const name = `allapotfelmeres-${(r.f.plate || 'auto').replace(/[^0-9A-Za-z]+/g, '')}.pdf`;
  const file = new File([blob], name, { type: 'application/pdf' });
  const save = () => { const u = URL.createObjectURL(blob), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
  dlg.close();
  // a megosztás friss koppintást kér (a PDF-készítés alatt lejár), ezért külön gomb indítja
  sheetMenu('A PDF elkészült', name, [
    navigator.canShare && navigator.canShare({ files: [file] }) ? ['print', 'Nyomtatás / megosztás', () => { dlg.close(); navigator.share({ files: [file], title: name }).catch(() => {}); }] : null,
    ['download', 'Letöltés', () => { dlg.close(); save(); }]].filter(Boolean));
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
  if (Sync.user && !userName()) askName(true);   // első belépéskor megkérdezzük a nevét
  Sync.sync().then(changed => { if (changed && !location.hash.startsWith('#/e/')) renderList(); });
}

// ---------- bejelentkezés / szinkron állapot ----------
const SYNC_TXT = { busy: 'Szinkronizálás…', pending: 'Feltöltésre vár…', ok: 'Szinkronizálva', offline: 'Offline – helyben mentve', error: 'Szinkron hiba' };
const SYNC_SHORT = { busy: '', pending: '', ok: '', offline: 'Offline', error: 'Hiba' };   // telefonon: ikon + (ha kell) rövid szó
const SYNC_ICON = { busy: 'sync', pending: 'cloud', ok: 'cloudok', offline: 'cloudoff', error: 'alert' };
function syncChip() { const el = h('button', { class: 'sync-chip', type: 'button', onclick: syncNow }); paintChip(el, Sync.status); return el; }
function paintChip(el, s) {
  el.replaceChildren(...(SYNC_ICON[s] ? [ico(SYNC_ICON[s])] : []), h('span', { class: 'l' }, SYNC_TXT[s] || ''), h('span', { class: 's' }, SYNC_SHORT[s] || ''));
  el.title = (SYNC_TXT[s] || '') + ' – koppints a szinkronizáláshoz'; el.dataset.s = s; el.hidden = !SYNC_TXT[s];
}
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
// név megadása / módosítása; force: első belépéskor nem lehet kihagyni
function askName(force) {
  const dlg = $('#dlg');
  const inp = h('input', { type: 'text', autocomplete: 'name', autocapitalize: 'words', placeholder: 'pl. Kiss Gyula', value: userName(), maxlength: 60 });
  const err = h('div', { class: 'login-err' });
  const btn = h('button', { class: 'primary-btn', type: 'submit' }, 'Mentés');
  dlg.innerHTML = '';
  dlg.append(h('form', { class: 'sheet', style: 'display:grid;gap:12px', onsubmit: async e => {
    e.preventDefault();
    const name = inp.value.trim().replace(/\s+/g, ' ');
    if (name.length < 3 || !/\s/.test(name)) { err.textContent = 'Add meg a teljes neved (vezeték- és keresztnév).'; return; }
    btn.disabled = true; btn.textContent = 'Mentés…';
    const email = Sync.user.email, key = 'auto26_name_' + Sync.user.id;
    try { await Sync.setName(name); localStorage.removeItem(key); }
    catch { localStorage.setItem(key, name); toast('Offline: a név ezen az eszközön mentve'); }
    // a korábbi felmérésein az e-mail-cím helyett a neve szerepeljen
    for (const r of await DB.all()) if (r.f.inspector === email) { r.f.inspector = name; r.updated = Date.now(); await DB.put(r); }
    Sync.queue();
    delete dlg.dataset.lock; dlg.close();
    if (!cur) renderList();
  } },
    h('h3', { style: 'margin:0' }, force ? 'Üdv! Hogy hívnak?' : 'A neved'),
    h('p', { style: 'margin:0;color:var(--ink-2)' }, 'Ez a név kerül a felméréseidre felmérőként.'),
    inp, err,
    h('div', { class: 'row-actions', style: 'margin-top:4px' },
      force ? null : h('button', { class: 'ghost-btn', type: 'button', onclick: () => dlg.close() }, 'Mégse'), btn)));
  if (force) dlg.dataset.lock = '1'; else delete dlg.dataset.lock;
  dlg.oncancel = e => { if (dlg.dataset.lock) e.preventDefault(); };
  dlg.onclose = null;
  dlg.showModal(); inp.focus();
}
async function logout() {
  const n = await Sync.unsyncedCount();
  if (n && !(await ask('Kilépsz?', `${n} felmérés még nincs feltöltve a felhőbe. Ha most kilépsz, ezek csak ezen az eszközön maradnak meg.`, 'Kilépés', true))) return;
  await Sync.signOut(); renderLogin();
}
