/* VehicleBuddy – fotószerkesztő és automatikus korrekció (f-szerk, f-auto). Csak frontend: a képek a böngészőben maradnak (nincs feltöltés, nincs fiók).
   A számítás a foto-motor.js-ben van; itt a felület: több kép betöltése, csoportonkénti hangulat, képenkénti kézi eltolás, kiegyenesítés, letöltés. */
(function () {
  'use strict';
  const FM = window.FotoMotor, FC = window.FotoCsoport, $ = s => document.querySelector(s);
  const GROUPS = [['ext', 'Külső'], ['int', 'Belső'], ['det', 'Részlet']];
  const SLIDERS = [['ev', 'Fényesség', -2, 2, 0.05, v => (v > 0 ? '+' : '') + v.toFixed(2).replace('.', ',') + ' EV'], ['contrast', 'Kontraszt', -1, 1, 0.02, pc],
    ['temp', 'Színhőmérséklet', -1, 1, 0.02, v => v > 0.005 ? 'melegebb ' + Math.round(v * 100) : v < -0.005 ? 'hűvösebb ' + Math.round(-v * 100) : 'semleges'], ['sat', 'Telítettség', -1, 1, 0.02, pc]];
  function pc(v) { return (v > 0 ? '+' : '') + Math.round(v * 100) + ' %'; }
  const LS_LOOK = 'vb-look-v1', SRC_MAX = 1600, SMALL_MAX = 360;
  const S = { photos: [], sel: new Set(), prim: null, anchor: null, looks: loadLooks(), auto: true, view: 'after', tab: 'look', filter: 'all', size: 1600, busy: false, split: 50, loading: null };
  let seq = 0, toastT;

  // ---------- segédek ----------
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [n, v] of Object.entries(attrs || {})) {
      if (n.startsWith('aria-')) e.setAttribute(n, String(v));
      else if (v == null || v === false) continue;
      else if (n === 'class') e.className = v;
      else if (n === 'style') e.style.cssText = v;
      else if (n.startsWith('on')) e.addEventListener(n.slice(2), v);
      else if (n === 'value' || n === 'disabled' || n === 'checked') e[n] = v;
      else e.setAttribute(n, v === true ? '' : String(v));
    }
    for (const k of kids.flat(2)) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
    return e;
  }
  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); };
  const num = v => String(v).replace('.', ',');
  const prim = () => S.photos.find(p => p.id === S.prim) || null;
  const visible = () => S.photos.filter(p => S.filter === 'all' || p.group === S.filter);
  const isManual = p => !!p.angle || Object.values(p.own).some(Boolean);
  function loadLooks() {
    const out = { ext: FM.emptyLook(), int: FM.emptyLook(), det: FM.emptyLook() };
    try { const j = JSON.parse(localStorage.getItem(LS_LOOK) || 'null'); if (j) for (const g in out) out[g] = FM.cleanLook(j[g]); } catch (e) { /* hibás mentés: üres hangulat */ }
    return out;
  }
  const paramsFor = p => FM.compose(S.auto ? p.auto : null, S.looks[p.group], p.own);

  // ---------- betöltés és renderelés ----------
  async function decode(file, maxSide) {
    let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { bmp = await createImageBitmap(file); }
    const fw = bmp.width, fh = bmp.height, s = Math.min(1, maxSide / Math.max(fw, fh)), W = Math.max(1, Math.round(fw * s)), H = Math.max(1, Math.round(fh * s));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, W, H); bmp.close();
    return { canvas: c, W, H, fw, fh };
  }
  const shrink = (src, maxSide) => {
    const s = Math.min(1, maxSide / Math.max(src.width, src.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(src.width * s)); c.height = Math.max(1, Math.round(src.height * s));
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); return c;
  };
  // Egy kép kirajzolása: kiegyenesítés (forgatás + nagyítás), majd a paraméterek a pixelekre. A „before” az érintetlen eredeti.
  function paintTo(target, p, source, W, H, before) {
    if (target.width !== W) target.width = W; if (target.height !== H) target.height = H;
    const x = target.getContext('2d', { willReadFrequently: true });
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); x.imageSmoothingQuality = 'high';
    if (before || !p.angle) x.drawImage(source, 0, 0, W, H);
    else { const z = FM.fitZoom(W, H, p.angle); x.translate(W / 2, H / 2); x.rotate(p.angle * Math.PI / 180); x.scale(z, z); x.drawImage(source, -W / 2, -H / 2, W, H); }
    if (!before) { const id = x.getImageData(0, 0, W, H); FM.apply(id.data, paramsFor(p)); x.putImageData(id, 0, 0); }
  }
  async function addFiles(files) {
    const list = [...files].filter(f => /^image\/(jpeg|png|webp|heic|heif)$/i.test(f.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name));
    if (!list.length) return toast('Nem találtam képfájlt.');
    S.busy = true; let ok = 0, fail = 0; S.loading = { n: list.length, done: 0 }; ui();
    for (const [i, f] of list.entries()) {
      try {
        const d = await decode(f, SRC_MAX), small = shrink(d.canvas, SMALL_MAX), sid = small.getContext('2d').getImageData(0, 0, small.width, small.height), st = FM.stats(sid.data), auto = FM.autoParams(st);
        let ex = null; try { ex = FC.exifInfo(await f.slice(0, 131072).arrayBuffer()); } catch (e2) { /* nincs EXIF */ }
        const sf = FC.features(sid.data, small.width, small.height);
        const p = { id: ++seq, name: f.name, file: f, src: d.canvas, small, tc: document.createElement('canvas'), fw: d.fw, fh: d.fh, st, auto, group: 'ext', own: FM.emptyLook(), angle: 0, sf, ex, order: seq };
        S.photos.push(p); dirty.thumbs.add(p.id); ok++;
        if (S.prim == null) { S.prim = p.id; S.sel = new Set([p.id]); S.anchor = p.id; }
      } catch (e) { fail++; }
      S.loading.done = i + 1; ui(); sched(); await new Promise(r => setTimeout(r));
    }
    S.busy = false; S.loading = null; suggestGroups(); ui(); sched(); dirty.prev = true;
    toast(fail ? `${ok} kép betöltve, ${fail} nem nyitható (pl. HEIC Chrome-ban).` : `${ok} kép betöltve.`);
  }

  // ---------- újrarajzolás ütemezése ----------
  const dirty = { prev: true, thumbs: new Set() };
  let raf = 0;
  function sched() { if (!raf) raf = requestAnimationFrame(tick); }
  function tick() {
    raf = 0; const t0 = performance.now();
    if (dirty.prev) { dirty.prev = false; paintPreview(); }
    for (const id of [...dirty.thumbs]) {
      const p = S.photos.find(x => x.id === id); dirty.thumbs.delete(id); if (!p) continue;
      paintTo(p.tc, p, p.small, p.small.width, p.small.height, S.view === 'before');
      if (performance.now() - t0 > 12) break;
    }
    if (dirty.thumbs.size) sched();
  }
  const touchGroup = g => { S.photos.forEach(p => { if (p.group === g) dirty.thumbs.add(p.id); }); const p = prim(); if (p && p.group === g) dirty.prev = true; sched(); };
  const touchPhoto = p => { dirty.thumbs.add(p.id); if (p.id === S.prim) dirty.prev = true; sched(); };
  const touchAll = () => { S.photos.forEach(p => dirty.thumbs.add(p.id)); dirty.prev = true; sched(); };
  function paintPreview() {
    const p = prim(), c = $('#prev'); if (!p || !c) return;
    paintTo(c, p, p.src, p.src.width, p.src.height, S.view === 'before');
    const cb = $('#prevB'); if (cb) paintTo(cb, p, p.src, p.src.width, p.src.height, true);
    const cap = $('#cap'); if (cap) cap.textContent = captionFor(p);
  }
  const captionFor = p => S.view === 'before' ? 'Eredeti, érintetlen kép' : S.view === 'split' ? 'Bal: eredeti · jobb: szerkesztett (húzd az elválasztót)' : (S.auto ? 'Automatikus: ' + FM.describeAuto(p.auto) : 'Az automatikus javítás ki van kapcsolva');

  // ---------- felület ----------
  function ui() {
    const root = $('#app'), p = prim(), n = S.photos.length;
    const file = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, id: 'file', onchange: e => { addFiles(e.target.files); e.target.value = ''; } });
    const top = h('header', { class: 'fe-top' }, h('a', { class: 'back', href: 'index.html' }, '← Irodai felület'), h('h1', {}, 'Fotószerkesztő'),
      h('span', { class: 'fe-note' }, 'A képek nem hagyják el a böngészőt.'), h('div', { class: 'grow' }),
      n ? h('div', { class: 'seg', role: 'group', 'aria-label': 'Nézet' },
        h('button', { 'aria-pressed': S.view === 'before', onclick: () => setView('before') }, 'Eredeti'), h('button', { 'aria-pressed': S.view === 'after', onclick: () => setView('after') }, 'Szerkesztett'), h('button', { 'aria-pressed': S.view === 'split', onclick: () => setView('split') }, 'Osztott')) : null,
      n ? h('button', { class: 'chip', 'aria-pressed': S.auto, title: 'Képenként: expozíció, fehéregyensúly, fekete pont', onclick: () => { S.auto = !S.auto; ui(); touchAll(); } }, 'Automatikus javítás') : null,
      h('button', { class: 'btn', onclick: () => $('#file').click() }, 'Képek hozzáadása'),
      n ? h('button', { class: 'btn primary', disabled: S.busy, onclick: downloadAll }, 'Mind letöltése') : null, file);
    let main;
    if (!n && S.loading) main = h('main', { class: 'fe-main' }, skeletonCard());
    else if (!n) {
      const dz = h('div', { class: 'card dropzone fe-empty', tabindex: 0, role: 'button', 'aria-label': 'Képek kiválasztása', onclick: () => $('#file').click(), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#file').click(); } } },
        h('span', { class: 'fe-dzico', html: ICON_IMG }).firstChild, h('b', {}, 'Húzd ide a fotókat, vagy kattints a kiválasztáshoz'), h('span', {}, 'Egyszerre akár 30 kép. Az első szerkesztése után a többi automatikusan követi (csoportonként).'), h('span', { class: 'fe-note' }, 'JPEG, PNG, WebP; Safari-ban HEIC is. A képek a böngészőben maradnak.'));
      main = h('main', { class: 'fe-main' }, dz);
    } else main = h('main', { class: 'fe-main' }, sideCol(), stageCol(p), panelCol(p));
    root.replaceChildren(h('div', { class: 'fe' }, top, main));
    const pv = $('#prev'); if (pv) dirty.prev = true;
    S.photos.forEach(q => { if (!q.tc.width) dirty.thumbs.add(q.id); });
    sched();
  }
  const ICON_IMG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>';
  // Betöltés közbeni váz: ugyanolyan rács, mint a kész nézet, a még nem kész képek helyén szürke csempékkel
  function skeletonCard() {
    const L = S.loading;
    return h('div', { class: 'card fe-empty fe-load', 'aria-busy': 'true' }, h('div', { class: 'fe-note', role: 'status' }, `Képek betöltése: ${L.done} / ${L.n}`),
      h('div', { class: 'fe-grid fe-skel', 'aria-hidden': 'true' }, Array.from({ length: L.n }, (_, i) => h('span', { class: 'skeleton sk-th', style: i < L.done ? 'opacity:.35' : '' }))));
  }
  function sideCol() {
    const chips = [['all', 'Mind', S.photos.length], ...GROUPS.map(([k, l]) => [k, l, S.photos.filter(p => p.group === k).length])];
    const list = visible();
    return h('div', { class: 'fe-col' }, h('div', { class: 'card fe-side' }, suggBanner(),
      h('div', { class: 'chips', style: 'margin:0' }, chips.map(([k, l, c]) => h('button', { class: 'chip', 'aria-pressed': S.filter === k, onclick: () => { S.filter = k; ui(); } }, l, ' ', h('span', { class: 'n' }, c)))),
      h('div', { class: 'fe-grid', role: 'group', 'aria-label': 'Képek' }, list.map(p => h('button', { class: 'th', 'aria-pressed': S.sel.has(p.id), 'aria-current': S.prim === p.id, title: p.name, 'aria-label': p.name + ' – ' + GROUPS.find(g => g[0] === p.group)[1], onclick: e => pick(p.id, e) },
        p.tc, h('span', { class: 'g' }, GROUPS.find(g => g[0] === p.group)[1][0]), isManual(p) ? h('span', { class: 'm', title: 'Kézi módosítás' }) : null, differs(p) ? h('span', { class: 's', title: 'Javaslat: ' + gName(p.sugg.group) }, '→' + gName(p.sugg.group)[0]) : null)),
        S.loading ? Array.from({ length: Math.max(0, S.loading.n - S.loading.done) }, () => h('span', { class: 'skeleton sk-th', 'aria-hidden': 'true' })) : null),
      h('small', { class: 'fe-note' }, 'Kattintás: kiválasztás · Shift: sor · Ctrl/Cmd: hozzáadás · ← → léptetés')));
  }
  function stageCol(p) {
    const sp = S.view === 'split', wrap = h('div', { class: 'split', style: `--x:${S.split}%` }, h('canvas', { id: 'prev', role: 'img', 'aria-label': 'Előnézet: ' + p.name }),
      sp ? [h('canvas', { id: 'prevB', class: 'b', 'aria-hidden': 'true' }), h('span', { class: 'line', 'aria-hidden': 'true' }, h('i')), h('span', { class: 'lab l' }, 'Eredeti'), h('span', { class: 'lab r' }, 'Szerkesztett'),
        h('input', { type: 'range', class: 'rng', min: 0, max: 100, step: 0.5, value: S.split, 'aria-label': 'Előtte / utána elválasztó', oninput: e => { S.split = +e.target.value; wrap.style.setProperty('--x', S.split + '%'); } })] : null);
    return h('div', { class: 'fe-col' }, h('div', { class: 'card fe-stage' }, wrap, h('div', { class: 'cap', id: 'cap' }, captionFor(p)),
      h('div', { class: 'fe-note' }, p.name + ' · ' + p.fw + '×' + p.fh + ' px')));
  }
  function panelCol(p) {
    const gl = GROUPS.find(g => g[0] === p.group)[1], gn = S.photos.filter(q => q.group === p.group).length;
    const tabs = h('div', { class: 'seg', role: 'group', 'aria-label': 'Szerkesztés hatóköre' }, h('button', { 'aria-pressed': S.tab === 'look', onclick: () => { S.tab = 'look'; ui(); } }, 'Hangulat'), h('button', { 'aria-pressed': S.tab === 'own', onclick: () => { S.tab = 'own'; ui(); } }, 'Ez a kép'));
    const grp = h('div', { class: 'fe-row' }, h('div', { class: 'top' }, h('b', {}, 'Csoport'), h('span', {}, S.sel.size > 1 ? S.sel.size + ' kijelölt kép' : '')),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Csoport' }, GROUPS.map(([k, l]) => h('button', { 'aria-pressed': p.group === k, onclick: () => setGroup(k) }, l))),
      differs(p) ? h('div', { class: 'fe-hint' }, h('span', {}, `Javaslat: ${gName(p.sugg.group)} (${p.sugg.why.join(', ')})`), h('button', { class: 'btn sm', onclick: () => acceptSugg([p]) }, 'Elfogadom')) : null);
    const isLook = S.tab === 'look', tgt = isLook ? S.looks[p.group] : p.own;
    const rows = SLIDERS.map(([k, label, mn, mx, st, fmt]) => slider(label, mn, mx, st, tgt[k], fmt, v => { tgt[k] = v; isLook ? touchGroup(p.group) : touchPhoto(p); markManual(p); }));
    if (!isLook) rows.push(slider('Kiegyenesítés', -10, 10, 0.1, p.angle, v => (v > 0 ? '+' : '') + num(v.toFixed(1)) + '°', v => { p.angle = v; touchPhoto(p); markManual(p); }));
    const sizeSel = h('select', { 'aria-label': 'Letöltési méret', onchange: e => { S.size = +e.target.value; } }, [[1600, '1600 px (hirdetés)'], [2400, '2400 px'], [0, 'Eredeti (max. 4096 px)']].map(([v, l]) => h('option', { value: v, selected: S.size === v }, l)));
    return h('div', { class: 'fe-col' }, h('div', { class: 'card fe-panel' }, tabs,
      h('div', {}, h('h3', {}, isLook ? `Hangulat: ${gl}` : 'Csak ez a kép'), h('small', { class: 'fe-note' }, isLook ? `Minden ${gl.toLowerCase()} képre érvényes (${gn} db), az automatikus korrekció fölé eltolásként.` : 'A csoport hangulata fölé; a kiegyenesítés mindig képenkénti.')),
      grp, ...rows,
      h('div', { class: 'acts' }, h('button', { class: 'btn sm', onclick: () => resetCurrent() }, 'Visszaállítás'),
        isLook ? h('button', { class: 'btn sm', title: 'Ez lesz a kezdő hangulat a következő megnyitáskor (ezen a gépen)', onclick: saveLooks }, 'Mentés alapértelmezettnek') : null),
      isLook ? h('div', { class: 'acts' }, h('button', { class: 'btn sm', title: 'A három csoport hangulata fájlba (másik gépre, vagy mentésnek)', onclick: exportLooks }, 'Exportálás'),
        h('button', { class: 'btn sm', onclick: () => $('#lookfile').click() }, 'Importálás'), h('input', { type: 'file', accept: 'application/json,.json', hidden: true, id: 'lookfile', onchange: e => { importLooks(e.target.files[0]); e.target.value = ''; } })) : null,
      h('div', { class: 'fe-row' }, h('div', { class: 'top' }, h('b', {}, 'Letöltés')), sizeSel),
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => downloadOne(p) }, 'Ez a kép'), h('button', { class: 'btn', onclick: () => { S.photos = []; S.sel = new Set(); S.prim = null; ui(); } }, 'Új készlet'))));
  }
  function slider(label, mn, mx, st, val, fmt, on) {
    const out = h('span', {}, fmt(val)), inp = h('input', { type: 'range', min: mn, max: mx, step: st, value: val, 'aria-label': label, oninput: e => { const v = +e.target.value; out.textContent = fmt(v); on(v); }, ondblclick: e => { e.target.value = 0; out.textContent = fmt(0); on(0); } });
    return h('div', { class: 'fe-row' }, h('div', { class: 'top' }, h('b', {}, label), out), inp);
  }
  function markManual(p) { const b = document.querySelector('.th[aria-current=true]'); if (b && isManual(p) && !b.querySelector('.m')) b.append(h('span', { class: 'm', title: 'Kézi módosítás' })); }

  // ---------- műveletek ----------
  function setView(v) { S.view = v; ui(); touchAll(); }
  function pick(id, e) {
    const list = visible().map(p => p.id);
    if (e.shiftKey && S.anchor != null && list.includes(S.anchor)) { const a = list.indexOf(S.anchor), b = list.indexOf(id); S.sel = new Set(list.slice(Math.min(a, b), Math.max(a, b) + 1)); }
    else if (e.metaKey || e.ctrlKey) { S.sel.has(id) && S.sel.size > 1 ? S.sel.delete(id) : S.sel.add(id); S.anchor = id; }
    else { S.sel = new Set([id]); S.anchor = id; }
    S.prim = id; ui();
  }
  // ---------- csoportjavaslat (csak felkínálja; az elfogadás a felhasználóé) ----------
  const gName = k => GROUPS.find(g => g[0] === k)[1];
  const differs = p => p.sugg && p.sugg.group && p.sugg.group !== p.group;
  function suggestGroups() {
    const res = FC.suggestAll(S.photos.map(p => ({ f: p.sf, ex: p.ex, p50: p.st.p50, idx: p.order })));
    S.photos.forEach((p, i) => { p.sugg = res[i].group ? res[i] : null; });
  }
  function acceptSugg(list) {
    let n = 0; list.forEach(p => { if (differs(p)) { p.group = p.sugg.group; p.sugg = null; dirty.thumbs.add(p.id); n++; } });
    dirty.prev = true; ui(); toast(n ? `${n} kép átsorolva.` : 'Nincs mit átsorolni.');
  }
  function dismissSugg() { S.photos.forEach(p => { p.sugg = null; }); ui(); }
  function suggBanner() {
    const list = S.photos.filter(differs); if (!list.length) return null;
    const cnt = GROUPS.map(([k, l]) => [l, list.filter(p => p.sugg.group === k).length]).filter(x => x[1]);
    return h('div', { class: 'fe-sugg', role: 'status' }, h('div', {}, h('b', {}, `Csoportjavaslat: ${list.length} kép`), h('small', {}, cnt.map(([l, n]) => `${l} ${n}`).join(' · ') + ' · a bizonytalan képeket nem sorolja át')),
      h('div', { class: 'acts' }, h('button', { class: 'btn sm primary', onclick: () => acceptSugg(list) }, 'Elfogadom'), h('button', { class: 'btn sm', onclick: dismissSugg }, 'Elvetem')));
  }
  function setGroup(g) { const ids = S.sel.size ? S.sel : new Set([S.prim]); S.photos.forEach(p => { if (ids.has(p.id)) { p.group = g; dirty.thumbs.add(p.id); } }); dirty.prev = true; ui(); }
  function resetCurrent() {
    const p = prim(); if (!p) return;
    if (S.tab === 'look') { S.looks[p.group] = FM.emptyLook(); touchGroup(p.group); } else { p.own = FM.emptyLook(); p.angle = 0; touchPhoto(p); }
    ui();
  }
  function exportLooks() { save(new Blob([JSON.stringify({ tipus: 'vehiclebuddy-hangulat', v: 1, looks: S.looks }, null, 2)], { type: 'application/json' }), 'hangulat.json'); }
  async function importLooks(f) {
    if (!f) return;
    try {
      const j = JSON.parse(await f.text()); if (!j || j.tipus !== 'vehiclebuddy-hangulat' || !j.looks) throw new Error('nem hangulat-fájl');
      for (const [g] of GROUPS) S.looks[g] = FM.cleanLook(j.looks[g]);
      touchAll(); ui(); toast('Hangulat betöltve.');
    } catch (e) { toast('A fájl nem olvasható hangulatként: ' + e.message); }
  }
  function saveLooks() { try { localStorage.setItem(LS_LOOK, JSON.stringify(S.looks)); toast('Mentve: ez a hangulat az alapértelmezett ezen a gépen.'); } catch (e) { toast('A mentés nem sikerült.'); } }
  document.addEventListener('keydown', e => {
    if (!S.photos.length || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName) && document.activeElement.type !== 'range') return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const list = visible(), i = list.findIndex(p => p.id === S.prim), n = list[i + (e.key === 'ArrowRight' ? 1 : -1)];
    if (n) { e.preventDefault(); S.prim = n.id; S.sel = new Set([n.id]); S.anchor = n.id; ui(); }
  });
  ['dragover', 'drop'].forEach(t => window.addEventListener(t, e => { e.preventDefault(); if (t === 'drop' && e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); }));

  // ---------- letöltés (az eredeti fájlból, teljes felbontásban, ugyanazzal a feldolgozással) ----------
  async function exportBlob(p) {
    const d = await decode(p.file, S.size || 4096), c = document.createElement('canvas');
    paintTo(c, p, d.canvas, d.W, d.H, false);
    return new Promise(res => c.toBlob(res, 'image/jpeg', 0.9));
  }
  function save(blob, name) { const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  const outName = p => p.name.replace(/\.[^.]+$/, '') + '-szerk.jpg';
  async function downloadOne(p) { toast('Készül…'); try { save(await exportBlob(p), outName(p)); } catch (e) { toast('Nem sikerült: ' + e.message); } }
  async function downloadAll() {
    S.busy = true; ui();
    try { for (const [i, p] of S.photos.entries()) { toast(`Letöltés ${i + 1} / ${S.photos.length}…`); save(await exportBlob(p), outName(p)); await new Promise(r => setTimeout(r, 300)); } toast('Kész. (Ha a böngésző kérdez: engedélyezd a többszörös letöltést.)'); }
    catch (e) { toast('Nem sikerült: ' + e.message); }
    S.busy = false; ui();
  }

  window.__FOTO = { S, addFiles, paintTo, paramsFor, exportBlob, ui }; // tesztekhez
  ui();
})();
