// VehicleBuddy irodai felület – 1. szelet: bejelentkezés, keret, Projektek (lista + Kanban), új projekt, részletpanel.
// Build nélküli, vanilla JS. A hozzáférést az adatbázis RLS-szabályai védik, a felület csak a szerepkörhöz igazodik.
(() => {
  'use strict';
  // a Supabase alapértelmezett meghívó/helyreállító levele a hash-ben (#access_token=…&type=invite) lépteti be a felhasználót, jelszó nélkül; a kliens ezt elfogyasztja, ezért előbb eltesszük
  const HASH_AUTH = (() => { try { const hp = new URLSearchParams(location.hash.replace(/^#/, '')); return hp.get('access_token') && ['invite', 'recovery'].includes(hp.get('type')) ? hp.get('type') : ''; } catch (e) { return ''; } })();
  const cfg = window.AUTO26_CFG || {};
  const brand = window.VB_BRAND || { name: '', logo: '' };
  // a teszthez lecserélhető kliens: CSAK helyi fejlesztésben (localhost / file), élesen nem (a támadó ne tudja a klienst lecserélni)
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === 'file:';
  const sb = (LOCAL && window.__VB_FAKE) || window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } });

  // ---------- segédek ----------
  const $ = (s, r = document) => r.querySelector(s);
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [n, v] of Object.entries(attrs || {})) {
      if (v == null || (v === false && !n.startsWith('aria-'))) continue;
      if (n === 'class') e.className = v;
      else if (n === 'html') e.innerHTML = v;
      else if (n === 'value') e.value = v;
      else if (n.startsWith('on')) e.addEventListener(n.slice(2), v);
      else e.setAttribute(n, v === true && !n.startsWith('aria-') ? '' : String(v));
    }
    for (const c of kids.flat(2)) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(c)); }
    return e;
  };
  // Lucide ikonok (ISC), 1,75 px vonal
  const IC = {
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    alert: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
    panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
    list: '<path d="M3 12h.01M3 18h.01M3 6h.01M8 12h13M8 18h13M8 6h13"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
    scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10"/>',
    file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16M18 17V9M13 17V5M8 17v-3"/>',
    settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    kanban: '<path d="M6 5v11M12 5v6M18 5v14"/>',
    tv: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    up: '<path d="m18 15-6-6-6 6"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>'
  };
  const ico = n => h('span', { class: 'ico-w', html: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>` }).firstChild;
  let toastT;
  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); };
  const ymd = d => d.toISOString().slice(0, 10);
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const money = v => v == null || v === '' ? '–' : new Intl.NumberFormat('hu-HU').format(v) + ' Ft';
  const fmtDT = s => new Date(s).toLocaleString('hu-HU', { dateStyle: 'short', timeStyle: 'short' });

  // 8 szakasz (a Kanban oszlopai); a kulcsok a `projects.stage` megszorításával egyeznek
  const STAGES = [['lead', 'Lead'], ['intake', 'Bevét'], ['inspection', 'Felmérés'], ['prep', 'Felkészítés'], ['listing', 'Hirdetés'], ['sales', 'Értékesítés'], ['deal', 'Üzletkötés'], ['closed', 'Lezárás']];
  const STAGE_NAME = Object.fromEntries(STAGES);
  const STAGE_PILL = { lead: 'plan', intake: 'plan', inspection: 'prog', prep: 'prog', listing: 'part', sales: 'part', deal: 'ok', closed: 'ok' };
  const RAIL_GROUPS = { home: 'Munka', docs: 'Folyamat', reports: 'Áttekintés' };   // a menü csoportjainak kezdő elemei
  const railOpen = () => { const v = localStorage.getItem('vb-rail'); return v ? v === 'open' : innerWidth >= 1280; };   // megjegyzett választás; alapból nagy képernyőn nyitott
  const defaultRoute = () => (role() === 'display' ? 'wall' : role() === 'inspector' ? 'projects' : 'home');   // belépés után: a „Ma” kezdőképernyő (a felmérőnek a projektek)
  const INSPECTOR_NAV = ['projects', 'stock']; // a felmérő csak a projekteket és a készletet látja; a többi képernyő jogosultság nélkül üres
  const NAV = [['home', 'Áttekintés', 'home', true], ['projects', 'Projektek', 'list', true], ['leads', 'Érdeklődők', 'users', true], ['stock', 'Készlet', 'car', true], ['docs', 'Okmányok', 'scan', true], ['contracts', 'Szerződések', 'file', true], ['prep', 'Felkészítés', 'wrench', true], ['foto', 'Fotószerkesztő', 'image', true, 'foto.html'], ['reports', 'Riportok', 'chart', true], ['wall', 'Kivetítő', 'tv', true], ['hahu', 'hasznaltauto.hu', 'download', true, null, true]];   // 6. elem: nincs a bal sávban (Beállítások / Profil menüből érhető el)

  // ---------- állapot ----------
  const loadJ = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  const S = { sort: loadJ('vb-sort', {}), user: null, profile: null, profiles: {}, projects: null, contacts: null, csel: null, cfilter: '', cq: '', cevents: [], clinks: [], cdoc: null, error: '', view: localStorage.getItem('vb-view') || 'list', stage: '', q: '', kstage: '', kq: '', rperiod: 90, rowner: '', rmake: '', rgran: 'auto', rbin: 15, rcosts: null, pstage: 'prep', psel: null, costs: [], costTot: {}, cdel: null, sel: null, events: [], settings: {}, users: null, usersErr: '' };
  const role = () => S.profile && S.profile.role;
  const isAdmin = () => role() === 'admin';
  const isDisplay = () => role() === 'display';   // kijelző-fiók: csak a kivetítő, a `wall_data()` függvényen át (nincs közvetlen táblaolvasás)
  const canWrite = () => ['admin', 'sales'].includes(role());

  // ---------- adat ----------
  const PROJ_SELECT = '*, vehicle:vehicles(*), seller:contacts!projects_seller_fk(id,name,phone)';
  async function loadAll() {
    S.error = '';
    if (isDisplay()) { S.projects = null; return; }   // a kijelző-fiók semmit nem olvas közvetlenül; a kivetítő tölti a `wall_data()`-t
    const [p, pr] = await Promise.all([
      sb.from('projects').select(PROJ_SELECT).eq('deleted', false).order('updated_at', { ascending: false }),
      sb.from('profiles').select('user_id,name,role')]);
    if (p.error) { S.error = p.error.message; S.projects = []; } else S.projects = p.data || [];
    S.profiles = Object.fromEntries((pr.data || []).map(x => [x.user_id, x]));
    if (canWrite()) await loadContacts();
    if (isAdmin()) await loadCostTotals();
    await loadSettings();
  }
  async function loadContacts() {
    const c = await sb.from('contacts').select('*').eq('deleted', false).order('updated_at', { ascending: false });
    if (c.error) { S.error = c.error.message; S.contacts = []; } else S.contacts = c.data || [];
  }
  async function loadEvents(id) {
    const r = await sb.from('project_events').select('*').eq('project_id', id).order('at', { ascending: false });
    S.events = r.data || [];
  }
  async function loadPcal(id) {
    const r = await sb.from('calendar_events').select('*').eq('project_id', id).eq('deleted', false).order('at', { ascending: true });
    S.pcal = (r.data || []).filter(x => x.project_id === id);
  }
  async function logEvent(project_id, type, text) {
    const r = await sb.from('project_events').insert({ project_id, type, text });
    if (r.error) console.warn('napló', r.error.message);
  }
  // az állapotváltás: a lezárásnál a closed_at kitöltése KÖTELEZŐ (a személyes adat törlési ideje ettől számít)
  function stagePatch(stage) {
    return stage === 'closed' ? { stage, status: 'closed', closed_at: new Date().toISOString() } : { stage, status: 'active', closed_at: null };
  }
  async function setStage(p, stage) {
    if (p.stage === stage) return;
    const patch = stagePatch(stage);
    if (p.status === 'returned') Object.assign(patch, { returned_at: null, return_by: null, return_reason: null, return_note: null });   // újranyitás: a visszaadás törlődik (a napló megőrzi)
    const r = await sb.from('projects').update(patch).eq('id', p.id);
    if (r.error) return toast('Nem sikerült: ' + r.error.message);
    await logEvent(p.id, 'stage', `${STAGE_NAME[p.stage]} → ${STAGE_NAME[stage]}`);
    toast('Szakasz: ' + STAGE_NAME[stage]);
    await refresh();
  }
  async function setPrice(p, raw) {
    const v = raw === '' ? null : Math.round(+raw), patch = { list_price: v };
    if (v != null && p.start_price == null) patch.start_price = p.list_price != null ? p.list_price : v;   // az első ár az induló ár
    const r = await sb.from('projects').update(patch).eq('id', p.id);
    if (r.error) return toast('Nem sikerült: ' + r.error.message);
    if (v != null && p.list_price != null && v !== Number(p.list_price)) await logEvent(p.id, 'price', `Ár: ${money(p.list_price)} → ${money(v)}`);
    toast('Mentve'); await refresh(true);
  }
  async function setTerm(p, n) {
    const patch = { consignment_days: n || null };
    if (n && p.consignment_start) patch.consignment_until = ymd(addDays(new Date(p.consignment_start + 'T00:00:00'), n));
    await patchProject(p, patch);
  }
  async function setStart(p, v) {
    const patch = { consignment_start: v || null };
    if (v && p.consignment_days) patch.consignment_until = ymd(addDays(new Date(v + 'T00:00:00'), p.consignment_days));
    await patchProject(p, patch);
  }
  // az autó visszaadása az eladónak (ha nem kelt el a határidőre): lezárás + ok + ki döntött; a Riportok gyűjti
  function returnDialog(p) {
    const by = h('select', { 'aria-label': 'Ki döntött' }, h('option', { value: 'seller' }, 'Az eladó döntött'), h('option', { value: 'auto26' }, `${brand.name || 'Az iroda'} döntött`));
    const reason = h('select', { 'aria-label': 'Ok' }, RETURN_REASONS.map(x => h('option', { value: x }, x)));
    const note = h('textarea', { rows: 3, placeholder: 'Rövid megjegyzés (nem kötelező; személyes adatot ne írj ide)' });
    const err = h('div', { class: 'err', role: 'alert' }), go = h('button', { class: 'btn primary', type: 'button' }, 'Visszaadás rögzítése');
    const dlg = h('dialog', {}, h('form', { class: 'dlg', method: 'dialog', onsubmit: e => e.preventDefault() }, h('h2', {}, 'Autó visszaadása az eladónak'),
      h('p', { style: 'margin:0 0 14px;color:var(--ink-2)' }, `${carName(p)}${p.vehicle && p.vehicle.plate ? ' · ' + p.vehicle.plate : ''}. Az autó a Lezárás szakaszba kerül (visszaadva); az eladó okmányadatának 90 napos törlési ideje ettől számít.`),
      h('div', { style: 'display:grid;gap:12px' }, h('div', { class: 'field' }, h('label', {}, 'Ki döntött?'), by), h('div', { class: 'field' }, h('label', {}, 'Miért?'), reason), h('div', { class: 'field' }, h('label', {}, 'Megjegyzés'), note)),
      err, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => dlg.close() }, 'Mégse'), go)));
    go.onclick = async () => {
      go.disabled = true; const now = new Date().toISOString();
      const r = await sb.from('projects').update({ stage: 'closed', status: 'returned', closed_at: now, returned_at: now, return_by: by.value, return_reason: reason.value, return_note: note.value.trim() || null }).eq('id', p.id);
      if (r.error) { go.disabled = false; err.textContent = 'Nem sikerült: ' + r.error.message; return; }
      await logEvent(p.id, 'return', `Visszaadva az eladónak (${by.value === 'seller' ? 'az eladó döntött' : (brand.name || 'az iroda') + ' döntött'}) – ok: ${reason.value}${note.value.trim() ? ' – ' + note.value.trim() : ''}`);
      dlg.close(); toast('Visszaadás rögzítve'); await refresh();
    };
    dlg.addEventListener('close', () => dlg.remove()); document.body.append(dlg); dlg.showModal(); reason.focus();
  }
  async function patchProject(p, patch) {
    const r = await sb.from('projects').update(patch).eq('id', p.id);
    if (r.error) return toast('Nem sikerült: ' + r.error.message);
    toast('Mentve');
    await refresh(true);
  }
  async function refresh(keepDrawerFocus) {
    await loadAll();
    if (S.sel) { const p = S.projects.find(x => x.id === S.sel); if (!p) S.sel = null; else await Promise.all([loadEvents(p.id), loadPcal(p.id)]); }
    render(keepDrawerFocus);
  }

  // ---------- bejelentkezés ----------
  async function boot() {
    const q = new URLSearchParams(location.search);
    if (q.get('token_hash') && ['invite', 'recovery'].includes(q.get('type'))) return renderSetPassword(q.get('token_hash'), q.get('type'));
    const { data } = await sb.auth.getSession();
    S.user = data && data.session ? data.session.user : null;
    if (!S.user) return renderLogin();
    if (HASH_AUTH) { history.replaceState(null, '', location.pathname + location.search + '#/projects'); return renderSetPassword(null, HASH_AUTH); }
    await enter();
  }
  async function enter() {
    renderLoading();
    const pr = await sb.from('profiles').select('user_id,name,role').eq('user_id', S.user.id).maybeSingle();
    S.profile = pr.data || null;
    if (!S.profile) return renderMessage('Nincs profilod', 'A fiókodhoz még nem tartozik szerepkör. Kérd meg az adminisztrátort.');
    await loadAll();
    startIdleWatch(); try { localStorage.setItem(LS_ACT, String(Date.now())); } catch (e) { /* tárhely tiltva */ }
    render();
  }
  function renderLogin(err) {
    const em = h('input', { type: 'email', autocomplete: 'username', required: true }), pw = h('input', { type: 'password', autocomplete: 'current-password', required: true });
    const msg = h('div', { class: 'err', role: 'alert' }, err || '');
    const go = async e => {
      e.preventDefault(); msg.textContent = '';
      const { data, error } = await sb.auth.signInWithPassword({ email: em.value.trim(), password: pw.value });
      if (error) { msg.textContent = 'Hibás e-mail-cím vagy jelszó.'; return; }
      S.user = data.user; await enter();
    };
    $('#app').replaceChildren(h('div', { class: 'login' }, h('form', { class: 'card', onsubmit: go },
      brand.logo ? h('img', { src: brand.logo, alt: brand.name }) : null, h('h1', { style: 'font-size:20px' }, 'Bejelentkezés'),
      h('div', { class: 'field' }, h('label', {}, 'E-mail'), em), h('div', { class: 'field' }, h('label', {}, 'Jelszó'), pw), msg,
      h('button', { class: 'btn primary', style: 'justify-content:center' }, 'Belépés'),
      h('button', { class: 'btn', type: 'button', style: 'justify-content:center', onclick: async () => {
        msg.textContent = ''; if (!em.value.trim()) return (msg.textContent = 'Írd be az e-mail-címedet, majd kattints újra.');
        await sb.auth.resetPasswordForEmail(em.value.trim(), { redirectTo: location.origin + location.pathname.replace(/index\.html$/, '') });
        msg.textContent = 'Ha ez az e-mail-cím szerepel a rendszerben, elküldtük a jelszó-beállító linket.'; } }, 'Elfelejtettem a jelszavam'))));
    em.focus();
  }
  // Meghívó / jelszó-emlékeztető link: a token csak a gomb megnyomásakor használódik el (a levelezők előnézet-robotja nem tudja elhasználni).
  const PW_MIN = 12, PW_COMMON = ['password', 'jelszo', 'qwerty', 'asdfgh', 'abc123', '123456', '111111', 'letmein', 'welcome', 'admin', 'auto26', 'vehiclebuddy', 'budapest', 'magyar'];
  const PW_RULES = [['len', PW_MIN + ' karakter vagy hosszabb', p => p.length >= PW_MIN], ['low', 'kisbetű', p => /\p{Ll}/u.test(p)], ['up', 'nagybetű', p => /\p{Lu}/u.test(p)],
    ['dig', 'szám', p => /\d/.test(p)], ['sym', 'speciális karakter (pl. ! ? # % -)', p => /[^\p{L}\d]/u.test(p)]];
  // Jelszó-ellenőrzés: szabályok + gyakori jelszavak/ismétlés tiltása; a pontszám csak tájékoztató, a küldést a `ok` engedi.
  function pwCheck(p, ctx) {
    const rules = PW_RULES.map(([k, t, f]) => ({ k, t, ok: f(p) })), norm = p.toLowerCase().replace(/[^a-z0-9]/g, ''), n = rules.filter(r => r.ok).length;
    let bad = '';
    if (p.length >= 8 && (PW_COMMON.some(w => norm.includes(w)) || /^(.{1,4})\1+$/.test(p) || new Set(p).size < 6 || /(0123|1234|2345|3456|4567|5678|6789|abcd|qwer)/i.test(p))) bad = 'Túl könnyen kitalálható minta (gyakori szó vagy sorozat).';
    if (!bad && p && ctx && ctx.some(c => c && c.length > 3 && norm.includes(c))) bad = 'Ne szerepeljen benne a neved vagy az e-mail-címed.';
    const score = !p ? 0 : bad ? Math.min(n, 2) : n <= 2 ? 1 : n < 5 ? 2 : p.length >= 16 ? 4 : 3;
    return { rules, bad, ok: n === rules.length && !bad, score, label: ['', 'Gyenge', 'Közepes', 'Erős', 'Nagyon erős'][score], tone: score <= 1 ? 'ask' : score === 2 ? 'part' : 'ok' };
  }
  function pwMeter(input, ctx) {
    const bar = h('div', { class: 'pw-bar', 'aria-hidden': 'true' }, [0, 1, 2, 3].map(() => h('i'))), lab = h('div', { class: 'pw-label', role: 'status', 'aria-live': 'polite' });
    const list = h('ul', { class: 'pw-rules' }), box = h('div', { class: 'pw-meter' }, bar, lab, list);
    const upd = () => {
      const c = pwCheck(input.value, ctx());
      [...bar.children].forEach((el, i) => { el.className = i < c.score ? 'on ' + c.tone : ''; });
      lab.textContent = input.value ? c.label + (c.bad ? ' – ' + c.bad : '') : '';
      list.replaceChildren(...c.rules.map(r => h('li', { class: r.ok ? 'ok' : '' }, (r.ok ? '✓ ' : '○ ') + r.t)));
      return c;
    };
    input.addEventListener('input', upd); upd();
    return { box, upd };
  }
  // Meghívó / jelszó-emlékeztető link: a token csak a gomb megnyomásakor használódik el (a levelezők előnézet-robotja nem tudja elhasználni).
  function renderSetPassword(tokenHash, type) {
    const p1 = h('input', { type: 'password', autocomplete: 'new-password', required: true, minlength: PW_MIN, 'aria-describedby': 'pwrules' }), p2 = h('input', { type: 'password', autocomplete: 'new-password', required: true });
    const msg = h('div', { class: 'err', role: 'alert' }), btn = h('button', { class: 'btn primary', style: 'justify-content:center' }, 'Jelszó mentése és belépés');
    const meter = pwMeter(p1, () => [(S.user && S.user.email) || '', (S.user && S.user.email || '').split('@')[0]].map(x => x.toLowerCase().replace(/[^a-z0-9]/g, '')));
    meter.box.id = 'pwrules';
    const show = h('button', { type: 'button', class: 'btn', style: 'justify-content:center', 'aria-pressed': 'false', onclick: e => {
      const on = p1.type === 'password'; p1.type = p2.type = on ? 'text' : 'password'; e.currentTarget.setAttribute('aria-pressed', String(on)); e.currentTarget.textContent = on ? 'Jelszó elrejtése' : 'Jelszó mutatása'; } }, 'Jelszó mutatása');
    const go = async e => {
      e.preventDefault(); msg.textContent = '';
      const c = meter.upd();
      if (!c.ok) return (msg.textContent = c.bad || 'A jelszó még nem felel meg minden szabálynak.');
      if (p1.value !== p2.value) return (msg.textContent = 'A két jelszó nem egyezik.');
      btn.disabled = true;
      const v = tokenHash ? await sb.auth.verifyOtp({ token_hash: tokenHash, type }) : { data: { user: S.user } };
      if (v.error) { btn.disabled = false; return (msg.textContent = 'A link lejárt vagy már felhasználták. ' + (type === 'invite' ? 'Kérj új meghívót az adminisztrátortól.' : 'Kérj újat a belépő oldalon az „Elfelejtettem a jelszavam” gombbal.')); }
      const u = await sb.auth.updateUser({ password: p1.value });
      if (u.error) { btn.disabled = false; return (msg.textContent = 'A jelszót nem sikerült beállítani: ' + u.error.message); }
      history.replaceState(null, '', location.pathname + '#/projects'); // a token ne maradjon a címsorban
      S.user = (v.data && (v.data.user || (v.data.session && v.data.session.user))) || u.data.user; toast('Jelszó beállítva'); await enter();
    };
    $('#app').replaceChildren(h('div', { class: 'login' }, h('form', { class: 'card', onsubmit: go },
      brand.logo ? h('img', { src: brand.logo, alt: brand.name }) : null, h('h1', { style: 'font-size:20px' }, type === 'invite' ? 'Üdvözlünk! Állíts be jelszót' : type === 'change' ? 'Jelszó beállítása' : 'Új jelszó'),
      h('p', { style: 'margin:0;color:var(--ink-2)' }, 'Válassz hosszú, egyedi jelszót (akár egy mondatot). A beállítás után azonnal belépsz.'),
      h('div', { class: 'field' }, h('label', {}, 'Új jelszó'), p1), meter.box, h('div', { class: 'field' }, h('label', {}, 'Jelszó újra'), p2), show, msg, btn,
      type === 'change' ? h('button', { type: 'button', class: 'btn', style: 'justify-content:center', onclick: () => render() }, 'Mégse') : null)));
    p1.focus();
  }
  function renderMessage(title, text) {
    $('#app').replaceChildren(h('div', { class: 'login' }, h('div', { class: 'card' }, h('h1', { style: 'font-size:20px' }, title), h('p', {}, text),
      h('button', { class: 'btn', onclick: signOut }, 'Kilépés'))));
  }
  // a kilépés minden megnyitott személyes adatot eldob a memóriából
  function clearSession() { S.user = S.profile = S.projects = S.contacts = null; S.sel = S.csel = null; S.cdoc = null; S.cevents = []; S.clinks = []; S.events = []; $('.drawer') && $('.drawer').remove(); $('.drawer-bg') && $('.drawer-bg').remove(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); }
  async function signOut(msg) { await sb.auth.signOut(); clearSession(); renderLogin(typeof msg === 'string' ? msg : ''); }
  // kilépés MINDEN eszközről (a többi munkamenet frissítő tokenjét is érvényteleníti; a már kiadott hozzáférési token legfeljebb a lejáratáig él)
  async function signOutEverywhere() { await sb.auth.signOut({ scope: 'global' }); clearSession(); renderLogin('Kiléptettünk minden eszközről.'); }
  // inaktivitási kilépés: 4 óra tétlenség után (az utolsó mozdulat ideje közös a lapok közt, ezért több lapnál is az számít, amelyiket használod);
  // a megnyitott személyes adat (okmány) már 10 perc tétlenség után eldobódik, a munkamenet marad
  const IDLE_MS = window.__VB_IDLE_MS || 4 * 60 * 60 * 1000, PII_MS = window.__VB_PII_MS || 10 * 60 * 1000, LS_ACT = 'vb-last-active';
  let idleOn = false, actT = 0;
  function startIdleWatch() {
    if (idleOn) return; idleOn = true;
    const stamp = () => { const t = Date.now(); if (t - actT > Math.min(5000, IDLE_MS / 4)) { actT = t; try { localStorage.setItem(LS_ACT, String(t)); } catch (e) { /* tárhely tiltva */ } } };
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => document.addEventListener(ev, stamp, { passive: true, capture: true }));
    const check = () => { if (!S.profile || location.hash === '#/wall' || isDisplay()) return; const last = +localStorage.getItem(LS_ACT) || actT || Date.now();
      if (Date.now() - last > PII_MS && (S.cdoc || D.url)) { try { S.cdoc = null; if (D.url) docsReset(); render(); toast('A megnyitott személyes adatot bezártuk (tétlenség)'); } catch (e) { /* a kilépés úgyis eldobja */ } }
      if (Date.now() - last > IDLE_MS) signOut('Biztonsági okokból kiléptettünk: ' + (IDLE_MS >= 3600000 ? Math.round(IDLE_MS / 3600000) + ' órája' : Math.round(IDLE_MS / 60000) + ' perce') + ' nem használtad az oldalt.'); };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    setInterval(check, Math.min(15000, Math.max(200, IDLE_MS / 4)));
    actT = 0; stamp();
  }
  // Betöltési vázak: a tényleges elrendezés formáját követik, hogy ne ugráljon a tartalom (aria-busy a segédeszközöknek)
  const skelRows = (n, hgt = 16) => h('div', { class: 'skel-rows', 'aria-busy': 'true' }, Array.from({ length: n }, (_, i) => h('span', { class: 'skeleton', style: `height:${hgt}px;width:${[100, 82, 92][i % 3]}%` })));
  const skelView = () => h('div', { class: 'card', style: 'padding:16px', 'aria-busy': 'true' }, skelRows(6, 36));
  let slowT;
  function renderLoading() {
    clearTimeout(slowT);
    const route = location.hash.slice(2) || defaultRoute(), sk = (w, hh, x = '') => h('span', { class: 'skeleton', style: `height:${hh}px;width:${w};${x}` });
    const top = ['stock', 'reports'].includes(route) ? h('div', { class: 'stats' }, [0, 1, 2, 3].map(() => sk('auto', 84)))
      : h('div', { class: 'chips' }, [0, 1, 2, 3, 4, 5].map(() => sk('90px', 32, 'border-radius:var(--r-pill)')));
    $('#app').replaceChildren(h('div', { class: 'shell' }, h('nav', { class: 'rail', 'aria-hidden': 'true' }, h('div', { class: 'logo-mark' }, 'VB'), [0, 1, 2, 3, 4, 5].map(() => sk('28px', 28, 'margin:8px 0;opacity:.35'))),
      h('div', { class: 'work' }, h('div', { class: 'topbar' }, sk('140px', 24)), h('main', { 'aria-busy': 'true' }, top,
        h('div', { class: 'card', style: 'padding:16px;display:grid;gap:12px' }, [0, 1, 2, 3, 4, 5].map(() => sk('auto', 36))),
        h('p', { id: 'slow', role: 'status', style: 'color:var(--ink-2);margin:12px 0 0' })))));
    slowT = setTimeout(() => { const n = $('#slow'); if (n) n.replaceChildren('Lassan töltődik. ', h('button', { class: 'btn sm', onclick: () => enter() }, 'Újra')); }, 10000);
  }

  // ---------- megjelenítés ----------
  const THEMES = [['auto', 'Automatikus'], ['light', 'Világos'], ['dark', 'Sötét']];
  const themeGet = () => localStorage.getItem('vb-theme') || 'auto';
  const themeSet = n => { localStorage.setItem('vb-theme', n); if (n === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = n; };
  // a téma választója (Profil és súgó + Beállítások → Megjelenés)
  const themeControl = () => { const box = h('div', { class: 'chips', role: 'group', 'aria-label': 'Téma' });
    const draw = () => box.replaceChildren(...THEMES.map(([k, l]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': themeGet() === k ? 'true' : 'false', onclick: () => { themeSet(k); draw(); } }, l))); draw(); return box; };
  const initials = n => (n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const daysLeft = p => p.consignment_until ? Math.ceil((new Date(p.consignment_until + 'T00:00:00') - new Date(new Date().toDateString())) / 864e5) : null;
  const carName = p => p.vehicle ? [p.vehicle.make, p.vehicle.model].filter(Boolean).join(' ') || 'Ismeretlen autó' : 'Ismeretlen autó';
  // Ár és bizomány-időtartam: az induló hirdetési ár (start_price) és a mostani (list_price) különbsége; a vállalt időtartam 30 / 60 / 90 nap
  const TERMS = [30, 60, 90];
  const priceDrop = p => p.start_price != null && p.list_price != null && Number(p.list_price) < Number(p.start_price) ? { abs: Number(p.start_price) - Number(p.list_price), pct: Math.round(100 * (p.start_price - p.list_price) / p.start_price) } : null;
  const termDays = p => p.consignment_start && p.consignment_until ? Math.round((new Date(p.consignment_until + 'T00:00:00') - new Date(p.consignment_start + 'T00:00:00')) / 864e5) : (p.consignment_days || null);
  // az eltelt idő aránya (0–1+) a bizomány kezdete és lejárata közt; ebből a szint: 0 nyugodt, 1 fele eltelt, 2 háromnegyed, 3 kilenctized, 4 lejárt (egyre pirosabb)
  const termLevel = p => { const n = termDays(p), d = daysLeft(p); if (!p.consignment_start || !n || d == null) return null; if (d < 0) return 4; const f = (n - d) / n; return f >= .9 ? 3 : f >= .75 ? 2 : f >= .5 ? 1 : 0; };
  const termFrac = p => { const n = termDays(p), d = daysLeft(p); return !n || d == null ? 0 : Math.min(1, Math.max(0, (n - d) / n)); };
  const stagePill = p => p.status === 'returned' ? h('span', { class: 'pill plan' }, 'Visszaadva') : h('span', { class: 'pill ' + STAGE_PILL[p.stage] }, STAGE_NAME[p.stage]);
  const deadline = p => {
    if (p.status !== 'active' || p.stage === 'closed') return null;
    const d = daysLeft(p); if (d == null) return null;
    const lv = termLevel(p);
    return h('span', { class: 'pill ' + (lv == null ? (d < 0 ? 'ask' : d <= 7 ? 'part' : 'plan') : 't' + lv) }, d < 0 ? `${-d} napja lejárt` : d === 0 ? 'ma jár le' : `${d} nap`);
  };
  const pdrop = p => { const d = priceDrop(p); return d ? h('span', { class: 'pdrop', title: `Induló ár: ${money(p.start_price)} · csökkentés: ${money(d.abs)}` }, `↓ ${d.pct}%`) : null; };
  const termBar = p => { const lv = termLevel(p); return lv == null || p.status !== 'active' ? null : h('div', { class: 'tbar t' + lv, role: 'img', 'aria-label': `Bizomány: ${termDays(p)} napos, ${Math.round(termFrac(p) * 100)}% eltelt` }, h('i', { style: `width:${Math.round(termFrac(p) * 100)}%` })); };
  function visible() {
    const q = S.q.trim().toLowerCase();
    return (S.projects || []).filter(p => (!S.stage || (S.stage === 'returned' ? p.status === 'returned' : p.stage === S.stage)) && (!q || [carName(p), p.vehicle && p.vehicle.plate, p.vehicle && p.vehicle.vin, p.seller && p.seller.name].filter(Boolean).join(' ').toLowerCase().includes(q)));
  }

  // ---------- rendezés, megjegyzett szűrők, gyorsbillentyűk ----------
  const FILTER_KEYS = ['stage', 'kstage', 'cfilter'];
  Object.assign(S, Object.fromEntries(Object.entries(loadJ('vb-filters', {})).filter(([k, v]) => FILTER_KEYS.includes(k) && typeof v === 'string')));
  const saveFilters = () => localStorage.setItem('vb-filters', JSON.stringify(Object.fromEntries(FILTER_KEYS.map(k => [k, S[k]]))));
  const filtersOn = r => r === 'projects' ? !!(S.stage || S.q) : r === 'stock' ? !!(S.kstage || S.kq) : r === 'leads' ? !!(S.cfilter || S.cq) : false;
  function clearFilters(r) { if (r === 'projects') { S.stage = ''; S.q = ''; } else if (r === 'stock') { S.kstage = ''; S.kq = ''; } else if (r === 'leads') { S.cfilter = ''; S.cq = ''; } saveFilters(); render(); }
  // rendezhető fejléc: első koppintás növekvő, második csökkenő, harmadik az alapsorrend
  const sortOf = v => S.sort[v] || null;
  // a bal sáv súgó-buborékja összecsukott állapotban (azonnal jelenik meg; a natív title lassú, érintőn nincs): egy közös elem
  let railTip;
  function railTipShow(el) {
    const sh = el.closest('.shell'); if (!sh || sh.dataset.rail === 'open' || !matchMedia('(hover:hover)').matches) return;
    if (!railTip) railTip = h('div', { class: 'rtip', role: 'presentation' }); const r = el.getBoundingClientRect();
    railTip.textContent = el.dataset.tip; railTip.style.top = r.top + r.height / 2 + 'px'; railTip.style.left = r.right + 8 + 'px'; document.body.append(railTip);
  }
  function railTipHide() { if (railTip) railTip.remove(); }
  function sortTh(v, key, label, cls) {
    const cur = sortOf(v), on = cur && cur.k === key;
    const next = () => { S.sort[v] = !on ? { k: key, d: 1 } : cur.d === 1 ? { k: key, d: -1 } : null; if (!S.sort[v]) delete S.sort[v]; localStorage.setItem('vb-sort', JSON.stringify(S.sort)); renderBody(); };
    return h('th', { class: cls || null, 'aria-sort': on ? (cur.d === 1 ? 'ascending' : 'descending') : 'none' },
      h('button', { class: 'thsort', type: 'button', onclick: next, title: 'Rendezés: ' + label }, label, h('span', { class: 'arr', 'aria-hidden': 'true' }, on ? (cur.d === 1 ? '▲' : '▼') : '')));
  }
  // a hiányzó érték (null) iránytól függetlenül a végére kerül
  function sortRows(v, list, get) {
    const c = sortOf(v); if (!c || !get[c.k]) return list;
    return [...list].sort((a, b) => { const x = get[c.k](a), y = get[c.k](b);
      if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1;
      return (typeof x === 'string' ? x.localeCompare(y, 'hu') : x - y) * c.d; });
  }
  const ownerName = p => (S.profiles[p.owner_id] || {}).name || null;
  const PROJ_SORT = { car: p => carName(p), seller: p => p.seller ? p.seller.name : null, stage: p => STAGES.findIndex(x => x[0] === p.stage), due: p => p.status !== 'active' || p.stage === 'closed' ? null : daysLeft(p), owner: ownerName, price: p => p.list_price == null ? null : Number(p.list_price) };
  const STOCK_SORT = { car: p => carName(p), year: p => p.vehicle && p.vehicle.year ? Number(p.vehicle.year) : null, km: p => p.vehicle && p.vehicle.km != null ? Number(p.vehicle.km) : null, price: p => p.list_price == null ? null : Number(p.list_price), stage: p => STAGES.findIndex(x => x[0] === p.stage), days: p => stockDays(p) };
  const GO = { a: 'home', p: 'projects', l: 'leads', k: 'stock', o: 'docs', s: 'contracts', f: 'prep', r: 'reports', w: 'wall', h: 'hahu', b: 'settings' };
  let goPending = 0;
  function keysHelp() {
    const rows = [['/', 'Keresés'], ['j / k', 'Következő / előző sor a listában'], ['Enter', 'A kijelölt sor megnyitása'], ['Esc', 'Részletpanel bezárása'], ['n', 'Új (projekt / érdeklődő)'], ['g, majd a', 'Áttekintés'], ['g, majd p', 'Projektek'], ['g, majd l', 'Érdeklődők'], ['g, majd k', 'Készlet'], ['g, majd o', 'Okmányok'], ['g, majd s', 'Szerződések'], ['g, majd f', 'Felkészítés'], ['g, majd r', 'Riportok'], ['g, majd w', 'Kivetítő (fal-kijelző; f: teljes képernyő, Esc: kilépés)'], ['g, majd h', 'hasznaltauto.hu'], ['g, majd b', 'Beállítások (admin)'], ['?', 'Ez a súgó']];
    return [h('p', { class: 'keys-intro' }, 'A billentyűkkel egér nélkül is végig lehet menni a listákon. A „g” után másfél másodpercen belül nyomd meg a cél betűjét (pl. „g”, majd „k” = Készlet). A „j” és „k” a kijelölést lépteti a listában, az Enter megnyitja a sort. Beírás közben (keresőmező, űrlap) és megnyitott ablak alatt a billentyűk nem működnek, ott a gépelés megy.'),
      h('dl', { class: 'keys' }, rows.flatMap(([k, t]) => [h('dt', {}, h('kbd', {}, k)), h('dd', {}, t)]))];
  }
  function showDialog(kids) {
    const d = h('dialog', {}, h('form', { class: 'dlg', method: 'dialog' }, ...kids, h('div', { class: 'actions' }, h('button', { class: 'btn primary' }, 'Rendben'))));
    d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal();
  }
  const helpDialog = () => showDialog([h('h2', {}, 'Gyorsbillentyűk'), ...keysHelp()]);
  // a monogramra kattintva: ki vagy, és a használati súgó
  const profileDialog = () => showDialog([h('h2', {}, 'Profil és súgó'),
    h('div', { class: 'prof' }, h('div', { class: 'avatar big', 'aria-hidden': 'true' }, initials(S.profile.name)),
      h('div', { style: 'min-width:0' }, h('b', {}, S.profile.name || 'Névtelen'), h('small', { style: 'display:block;color:var(--ink-2)' }, [ROLE_NAME[S.profile.role] || S.profile.role, S.user && S.user.email].filter(Boolean).join(' · ')))),
    h('h3', { class: 'keys-h' }, 'Megjelenés'), themeControl(),
    canWrite() ? h('h3', { class: 'keys-h', style: 'margin-top:18px' }, 'Bővítmény') : null,
    canWrite() ? h('button', { class: 'btn', type: 'button', onclick: () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); location.hash = '#/hahu'; } }, ico('download'), 'hasznaltauto.hu bővítmény') : null,
    h('h3', { class: 'keys-h', style: 'margin-top:18px' }, 'Biztonság'),
    h('button', { class: 'btn', type: 'button', style: 'margin-bottom:10px', onclick: () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); renderSetPassword(null, 'change'); } }, 'Jelszó beállítása / módosítása'),
    h('p', { class: 'keys-intro' }, 'Ha 4 óráig nem használod az oldalt, magától kilépteti a fiókodat; a megnyitott személyes adatot (okmány) már 10 perc után bezárja. Ha elvesztetted valamelyik eszközödet, vagy másik gépen bejelentkezve hagytad, innen minden eszközről kiléphetsz.'),
    (() => { const b = h('button', { class: 'btn', type: 'button', onclick: () => { if (b.dataset.arm) return signOutEverywhere(); b.dataset.arm = '1'; b.textContent = 'Biztosan? Kilépés minden eszközről'; setTimeout(() => { if (b.isConnected) { delete b.dataset.arm; b.textContent = 'Kilépés minden eszközről'; } }, 4000); } }, 'Kilépés minden eszközről'); return b; })(),
    h('h3', { class: 'keys-h', style: 'margin-top:18px' }, 'Gyorsbillentyűk'), ...keysHelp()]);
  document.addEventListener('keydown', e => {
    if (!S.profile || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target, typing = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    if (typing || document.querySelector('dialog[open]')) return;
    const route = location.hash.slice(2) || defaultRoute();
    if (goPending && Date.now() - goPending < 1500) { goPending = 0; const r = GO[e.key.toLowerCase()]; if (r && (r !== 'settings' || S.profile.role === 'admin')) { e.preventDefault(); location.hash = '#/' + r; } return; }
    goPending = 0;
    if (e.key === 'g') { goPending = Date.now(); return; }
    if (e.key === '?') { e.preventDefault(); return helpDialog(); }
    if (e.key === '/') { const i = $('.search input'); if (i) { e.preventDefault(); i.focus(); i.select(); } return; }
    if (e.key === 'n') { const b = [...document.querySelectorAll('.topbar .btn.primary')][0]; if (b) { e.preventDefault(); b.click(); } return; }
    if (e.key === 'j' || e.key === 'k') {
      const rows = [...document.querySelectorAll('#body tbody tr[tabindex], #body .crow[tabindex], #body .kcard[tabindex]')]; if (!rows.length) return;
      e.preventDefault(); const i = rows.indexOf(document.activeElement);
      rows[Math.max(0, Math.min(rows.length - 1, i < 0 ? 0 : i + (e.key === 'j' ? 1 : -1)))].focus();
    }
  });

  function render(keepDrawerFocus) {
    clearTimeout(slowT);
    if (isDisplay()) { if (location.hash !== '#/wall') history.replaceState(null, '', location.pathname + location.search + '#/wall'); return renderWall(); }   // a kijelző-fiók csak a kivetítőt látja
    if ((location.hash.slice(2) || defaultRoute()) === 'wall') { if (role() === 'inspector') { location.hash = '#/projects'; return; } return renderWall(); }
    wallStop();
    const app = $('#app');
    if (!S.sel) { $('.drawer') && $('.drawer').remove(); $('.drawer-bg') && $('.drawer-bg').remove(); }
    const lab = t => h('span', { class: 'rlab' }, t), cur = location.hash.slice(2) || defaultRoute();
    const toggle = h('button', { class: 'rl rtoggle', 'aria-label': 'Menü kinyitása / összecsukása', 'aria-expanded': railOpen(), 'data-tip': railOpen() ? 'Összecsukás' : 'Kinyitás', onclick: e => {
      const sh = e.currentTarget.closest('.shell'), open = sh.dataset.rail !== 'open'; sh.dataset.rail = open ? 'open' : 'closed'; localStorage.setItem('vb-rail', open ? 'open' : 'closed');
      e.currentTarget.setAttribute('aria-expanded', open); e.currentTarget.dataset.tip = open ? 'Összecsukás' : 'Kinyitás'; railTipHide(); } }, ico('panel'));
    const nav = h('nav', { class: 'rail', 'aria-label': 'Fő menü' },
      h('div', { class: 'rtop' }, h('div', { class: 'logo-mark' }, h('span', { class: 'rvb' }, 'VB'), h('span', { class: 'rlab' }, 'VehicleBuddy')), toggle),
      NAV.filter(n => !n[5] && (role() !== 'inspector' || INSPECTOR_NAV.includes(n[0]))).flatMap(([k, label, ic, live, ext]) => [
        RAIL_GROUPS[k] ? h('div', { class: 'rgrp' }, lab(RAIL_GROUPS[k])) : null,
        h('a', { href: ext || '#/' + k, 'aria-current': cur === k ? 'page' : null, 'data-tip': label, 'aria-label': label }, ico(ic), lab(label))]),
      h('div', { class: 'sp' }),
      isAdmin() ? h('a', { class: 'rl', href: '#/settings', 'aria-current': cur === 'settings' ? 'page' : null, 'data-tip': 'Beállítások', 'aria-label': 'Beállítások' }, ico('settings'), lab('Beállítások')) : null,
      h('button', { class: 'rl', 'data-tip': 'Kilépés', 'aria-label': 'Kilépés', onclick: signOut }, ico('out'), lab('Kilépés')),
      h('button', { class: 'rl rprof', 'data-tip': 'Profil és súgó', 'aria-label': 'Profil és súgó', onclick: profileDialog }, h('span', { class: 'avatar', 'aria-hidden': 'true' }, initials(S.profile.name)), lab(S.profile.name || 'Profil')));
    nav.addEventListener('pointerover', e => { const t = e.target.closest('[data-tip]'); if (t) railTipShow(t); });
    nav.addEventListener('pointerleave', railTipHide); nav.addEventListener('focusin', e => { const t = e.target.closest('[data-tip]'); if (t) railTipShow(t); }); nav.addEventListener('focusout', railTipHide);
    const route = location.hash.slice(2) || defaultRoute();
    if (route !== 'docs' && D.url) docsReset(); // az okmánykép nem marad meg a képernyő elhagyása után
    const live = NAV.find(n => n[0] === route && n[3]);
    const title = route === 'settings' ? 'Beállítások' : (NAV.find(n => n[0] === route) || NAV[0])[1];
    document.title = 'VehicleBuddy';   // a böngészőfül címe mindenhol ugyanaz
    const body = route === 'home' ? homeView() : route === 'leads' ? leadsView() : route === 'stock' ? stockView() : route === 'docs' ? docsView() : route === 'prep' ? prepView() : route === 'reports' ? reportsView() : route === 'settings' ? settingsView() : route === 'contracts' ? contractsView() : route === 'hahu' ? hahuView() : live || route === 'projects' ? projectsView() : placeholder(title);
    const searchBox = (get, set, ph) => h('div', { class: 'search' }, ico('search'), h('input', { type: 'search', placeholder: ph, 'aria-label': 'Keresés', value: get(), oninput: e => { set(e.target.value); const pos = e.target.selectionStart; renderBody(); const i = $('.search input'); i.focus(); i.setSelectionRange(pos, pos); } }));
    const controls = route === 'projects' ? [searchBox(() => S.q, v => { S.q = v; }, 'Keresés: rendszám, autó, eladó…'),
          h('div', { class: 'seg', role: 'group', 'aria-label': 'Nézet' },
            h('button', { 'aria-pressed': S.view === 'list', onclick: () => { S.view = 'list'; localStorage.setItem('vb-view', 'list'); render(); } }, ico('list'), 'Lista'),
            h('button', { 'aria-pressed': S.view === 'kanban', onclick: () => { S.view = 'kanban'; localStorage.setItem('vb-view', 'kanban'); render(); } }, ico('kanban'), 'Kanban')),
          canWrite() ? h('button', { class: 'btn primary', onclick: newProject }, ico('plus'), 'Új projekt') : null]
      : route === 'home' ? [canWrite() ? h('button', { class: 'btn primary', onclick: newProject }, ico('plus'), 'Új projekt') : null]
      : route === 'stock' ? [searchBox(() => S.kq, v => { S.kq = v; }, 'Keresés: rendszám, autó, alvázszám…')]
      : route === 'leads' ? [searchBox(() => S.cq, v => { S.cq = v; }, 'Keresés: név, telefon, e-mail…'), canWrite() ? h('button', { class: 'btn primary', onclick: newContact }, ico('plus'), 'Új érdeklődő') : null] : null;
    const helpBtn = h('button', { class: 'btn iconbtn', 'aria-label': 'Gyorsbillentyűk', title: 'Gyorsbillentyűk (?)', onclick: helpDialog }, '?');
    app.replaceChildren(h('div', { class: 'shell', 'data-rail': railOpen() ? 'open' : 'closed' }, nav, h('div', { class: 'work' },
      h('header', { class: 'topbar' }, h('h1', {}, title), h('div', { class: 'grow' }), controls, h('span', { id: 'clr', style: 'display:contents' }, clearBtn()), helpBtn),
      h('main', { id: 'body' }, body))));
    if (S.sel) drawer();
  }
  // csak a tartalmat frissíti (a kereső fókuszban marad)
  const clearBtn = () => { const r = location.hash.slice(2) || defaultRoute(); return filtersOn(r) ? h('button', { class: 'btn', onclick: () => clearFilters(r), title: 'A keresés és a szűrő törlése' }, 'Szűrők törlése') : null; };
  function renderBody() { saveFilters(); const m = $('#body'); if (m) m.replaceChildren(bodyView()); const c = $('#clr'); if (c) c.replaceChildren(...[clearBtn()].filter(Boolean)); }
  // közös üres / hiba / jogosultság kártyák (egységes ikon + szöveg + teendő)
  const emptyCard = (ic, title, text, action, tone) => h('div', { class: 'card empty', role: tone === 'bad' ? 'alert' : null }, h('div', { class: 'circle' + (tone ? ' ' + tone : '') }, ico(ic)), h('h3', {}, title), text ? h('p', {}, text) : null, action || null);
  const errCard = (retry = () => refresh()) => emptyCard('alert', 'Nem sikerült betölteni', navigator.onLine === false ? 'Nincs internetkapcsolat. Ha visszajött, próbáld újra.' : 'Ellenőrizd a kapcsolatot, majd próbáld újra.',
    h('div', { class: 'ebtns' }, h('button', { class: 'btn', onclick: () => retry() }, 'Újra'), S.error ? h('small', { class: 'errdetail' }, S.error) : null), 'bad');
  const noAccess = text => emptyCard('lock', 'Nincs jogosultság', text);
  const noMatch = () => emptyCard('search', 'Nincs találat', 'Módosítsd a keresést vagy a szűrőt.');
  const placeholder = t => h('div', { class: 'card empty' }, h('div', { class: 'circle' }, ico('inbox')), h('h3', {}, t), h('p', {}, 'Ez a képernyő a következő fázisban készül.'));

  function projectsView() {
    if (S.projects == null) return skelView();
    const all = S.projects, list = visible();
    const count = k => all.filter(p => p.stage === k).length;
    const chips = h('div', { class: 'chips' },
      h('button', { class: 'chip', 'aria-pressed': !S.stage, onclick: () => { S.stage = ''; renderBody(); } }, 'Mind ', h('span', { class: 'n' }, all.length)),
      STAGES.map(([k, l]) => h('button', { class: 'chip', 'aria-pressed': S.stage === k, onclick: () => { S.stage = S.stage === k ? '' : k; renderBody(); } }, l, ' ', h('span', { class: 'n' }, count(k)))),
      all.some(p => p.status === 'returned') ? h('button', { class: 'chip', 'aria-pressed': S.stage === 'returned', onclick: () => { S.stage = S.stage === 'returned' ? '' : 'returned'; renderBody(); } }, 'Visszaadott ', h('span', { class: 'n' }, all.filter(p => p.status === 'returned').length)) : null);
    if (S.error) return errCard();
    if (!all.length) return h('div', { class: 'card empty' }, h('div', { class: 'circle' }, ico('car')), h('h3', {}, 'Még nincs projekt'),
      h('p', {}, canWrite() ? 'Vegyél fel egy autót: a bizomány kezdete és lejárata alapján követjük a határidőt.' : 'Itt azok a projektek jelennek meg, amelyekhez hozzáférsz.'),
      canWrite() ? h('button', { class: 'btn primary', onclick: newProject }, ico('plus'), 'Új projekt') : null);
    return h('div', {}, chips, S.view === 'kanban' ? kanban(list) : table(list));
  }
  // a szakasz-haladás sávja (8 szakasz): elkészült = halvány, aktuális = teli, hátralévő = üres
  function stageBar(p) {
    const at = STAGES.findIndex(([k]) => k === p.stage);
    return h('div', { class: 'pbar', role: 'img', 'aria-label': `${at + 1}. szakasz a ${STAGES.length}-ból: ${STAGE_NAME[p.stage]}` }, STAGES.map((_, i) => h('i', { class: i < at ? 'd' : i === at ? 'c' : '' })));
  }
  // az utolsó szakaszváltás ideje (a „N napja itt” és a beakadás jelzéséhez): egyszer töltjük be, a kivetítővel közös
  async function loadStageAt() {
    if (W.stageLoaded || W.stageLoading) return; W.stageLoading = true;
    try {
      const r = await sb.from('project_events').select('project_id,at').eq('type', 'stage').order('at', { ascending: false }).limit(5000);
      if (r.error) throw new Error(r.error.message);
      W.stageAt = {}; (r.data || []).forEach(e => { if (!W.stageAt[e.project_id]) W.stageAt[e.project_id] = e.at; });
      W.stageLoaded = true; if ((location.hash.slice(2) || defaultRoute()) === 'projects') renderBody();
    } catch (e) { console.warn('szakaszidők', e.message); } finally { W.stageLoading = false; }
  }
  function table(list) {
    if (!list.length) return noMatch();
    loadStageAt();
    return h('div', { class: 'card', style: 'overflow-x:auto' }, h('table', { class: 'ptable' },
      h('thead', {}, h('tr', {}, sortTh('projects', 'car', 'Autó'), sortTh('projects', 'seller', 'Eladó'), sortTh('projects', 'stage', 'Szakasz'), h('th', {}, 'Következő lépés'), sortTh('projects', 'due', 'Határidő'), sortTh('projects', 'owner', 'Felelős'), sortTh('projects', 'price', 'Listaár', 'num'))),
      h('tbody', {}, sortRows('projects', list, PROJ_SORT).map(p => {
        const open = p.status === 'active' && p.stage !== 'closed', stuck = open && W.stageLoaded && isStuck(p), owner = (S.profiles[p.owner_id] || {}).name;
        return h('tr', { class: stuck ? 'stuck' : null, tabindex: 0, 'aria-selected': S.sel === p.id, onclick: () => openDrawer(p.id), onkeydown: e => { if (e.key === 'Enter') openDrawer(p.id); } },
          h('td', {}, h('b', {}, carName(p)), h('small', {}, [p.vehicle && p.vehicle.plate, p.vehicle && p.vehicle.year].filter(Boolean).join(' · ') || 'rendszám nélkül')),
          h('td', {}, p.seller ? p.seller.name : '–'),
          h('td', { class: 'stagecell' }, h('div', { class: 'sc1' }, stagePill(p),
            open && W.stageLoaded ? h('small', { class: stuck ? 'bad' : null, title: stuck ? 'A szokásosnál tovább ugyanebben a szakaszban' : null }, (stuck ? '⏱ ' : '') + stageDays(p) + ' napja') : null), stageBar(p)),
          h('td', { class: 'nextcell', title: p.next_step || null }, p.next_step || h('span', { class: 'none' }, '–')),
          h('td', {}, deadline(p) ? h('div', { class: 'kterm' }, deadline(p), termDays(p) ? h('small', {}, termDays(p) + ' napos') : null) : '–'),
          h('td', {}, owner ? h('span', { class: 'who' }, h('span', { class: 'mono sm', 'aria-hidden': 'true' }, initials(owner)), firstName(p.owner_id)) : '–'),
          h('td', { class: 'num' }, money(p.list_price), pdrop(p) ? h('div', {}, pdrop(p)) : null));
      }))));
  }
  function kanban(list) {
    return h('div', { class: 'kanban' }, STAGES.map(([k, l]) => {
      const items = list.filter(p => p.stage === k);
      const col = h('div', { class: 'col', 'data-stage': k,
        ondragover: e => { if (canWrite()) { e.preventDefault(); col.classList.add('over'); } }, ondragleave: () => col.classList.remove('over'),
        ondrop: e => { e.preventDefault(); col.classList.remove('over'); const p = S.projects.find(x => x.id === e.dataTransfer.getData('text/plain')); if (p && canWrite()) setStage(p, k); } },
        h('h3', {}, l, h('span', {}, items.length)),
        items.map(p => h('div', { class: 'kcard', draggable: canWrite() ? 'true' : null, tabindex: 0, onclick: () => openDrawer(p.id), onkeydown: e => { if (e.key === 'Enter') openDrawer(p.id); },
          ondragstart: e => { e.dataTransfer.setData('text/plain', p.id); e.currentTarget.classList.add('dragging'); }, ondragend: e => e.currentTarget.classList.remove('dragging') },
          h('b', {}, carName(p)), h('small', {}, [p.vehicle && p.vehicle.plate, p.seller && p.seller.name].filter(Boolean).join(' · ') || '–'),
          p.list_price != null ? h('div', { class: 'kprice' }, h('b', {}, money(p.list_price)), pdrop(p)) : null,
          deadline(p) ? h('div', { class: 'kterm' }, deadline(p), termDays(p) ? h('small', {}, termDays(p) + ' napos') : null) : (p.status === 'returned' ? h('div', { class: 'kterm' }, stagePill(p)) : null), termBar(p))));
      return col;
    }));
  }

  // ---------- részletpanel ----------
  async function openDrawer(id) { S.sel = id; S.events = []; S.pcal = []; S.evLoading = true; render(); await Promise.all([loadEvents(id), loadPcal(id)]); if (S.sel !== id) return; S.evLoading = false; render(); const c = $('.drawer .icon-btn'); if (c) c.focus(); }
  function closeDrawer() { S.sel = null; render(); }
  const KIND_LABEL = { handover: 'Átadás', viewing: 'Megtekintés', deadline: 'Határidő', other: 'Egyéb' };
  const fmtEv = s => new Date(s).toLocaleString('hu-HU', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  // események (átadás, megtekintés, határidő): a kivetítő „Ma” listáját ezek töltik
  function calSection(p, w) {
    const kind = h('select', {}, Object.entries(KIND_LABEL).map(([k, l]) => h('option', { value: k }, l)));
    const at = h('input', { type: 'datetime-local' }), title = h('input', { placeholder: 'Rövid leírás (nem kötelező)', maxlength: 120 });
    const add = async () => {
      if (!at.value) return toast('Add meg a napot és az időt');
      const r = await sb.from('calendar_events').insert({ project_id: p.id, kind: kind.value, title: title.value.trim() || null, at: new Date(at.value).toISOString() });
      if (r.error) return toast('Nem sikerült: ' + r.error.message);
      await logEvent(p.id, 'calendar', `${KIND_LABEL[kind.value]}: ${fmtEv(new Date(at.value))}${title.value.trim() ? ' – ' + title.value.trim() : ''}`);
      toast('Esemény hozzáadva'); await refresh(true);
    };
    const del = async ev => { const r = await sb.from('calendar_events').update({ deleted: true }).eq('id', ev.id); if (r.error) return toast('Nem sikerült: ' + r.error.message); await logEvent(p.id, 'calendar', `Esemény törölve: ${KIND_LABEL[ev.kind]} ${fmtEv(ev.at)}`); await refresh(true); };
    const up = (S.pcal || []).filter(x => new Date(x.at) >= addDays(new Date(), -1));
    return h('div', {}, h('h3', { style: 'font-size:14px;margin-bottom:8px' }, 'Események'),
      up.length ? h('ul', { class: 'timeline' }, up.map(ev => h('li', { class: 'ev' }, h('div', {}, `${KIND_LABEL[ev.kind]}: ${fmtEv(ev.at)}${ev.title ? ' – ' + ev.title : ''}`, w ? h('button', { class: 'btn sm', style: 'margin-left:8px', onclick: () => del(ev), 'aria-label': 'Esemény törlése' }, 'Törlés') : null)))) : h('div', { style: 'color:var(--ink-2);margin-bottom:8px' }, 'Nincs közelgő esemény.'),
      w ? h('div', { class: 'grid2', style: 'margin-top:8px' }, h('div', { class: 'field' }, h('label', {}, 'Típus'), kind), h('div', { class: 'field' }, h('label', {}, 'Időpont'), at)) : null,
      w ? h('div', { class: 'field' }, h('label', {}, 'Leírás'), title, h('div', { style: 'display:flex;justify-content:flex-end;margin-top:6px' }, h('button', { class: 'btn sm', onclick: add }, 'Hozzáadás'))) : null);
  }
  function drawer() {
    const p = S.projects.find(x => x.id === S.sel); if (!p) return;
    const w = canWrite();
    const fld = (label, el, hint) => h('div', { class: 'field' }, h('label', {}, label), el, hint ? h('small', {}, hint) : null);
    const bind = (key, type = 'text', conv = v => v || null) => h('input', { type, value: p[key] ?? '', disabled: !w, onchange: e => patchProject(p, { [key]: conv(e.target.value) }) });
    const stageSel = h('select', { disabled: !w, onchange: e => setStage(p, e.target.value) }, STAGES.map(([k, l]) => h('option', { value: k, selected: k === p.stage }, l)));
    const ownerSel = h('select', { disabled: !w, onchange: e => patchProject(p, { owner_id: e.target.value || null }) }, h('option', { value: '' }, '–'),
      Object.values(S.profiles).map(u => h('option', { value: u.user_id, selected: u.user_id === p.owner_id }, u.name || u.role)));
    const note = h('textarea', { rows: 2, placeholder: 'Jegyzet a naplóba…', disabled: !w });
    const dl = daysLeft(p), td = termDays(p);
    const termSel = h('select', { disabled: !w, 'aria-label': 'Vállalt időtartam', onchange: e => setTerm(p, +e.target.value || null) }, h('option', { value: '' }, '–'),
      [...TERMS, ...(td && !TERMS.includes(td) ? [td] : [])].map(n => h('option', { value: n, selected: n === td }, n + ' napos' + (TERMS.includes(n) ? '' : ' (egyéni)'))));
    const el = h('aside', { class: 'drawer', role: 'dialog', 'aria-label': carName(p), onkeydown: e => { if (e.key === 'Escape') closeDrawer(); } },
      h('header', {}, h('h2', {}, carName(p)), stagePill(p), h('button', { class: 'icon-btn', 'aria-label': 'Bezárás', onclick: closeDrawer }, ico('x'))),
      h('div', { class: 'body' },
        h('div', { class: 'grid2' }, fld('Rendszám', h('input', { value: (p.vehicle && p.vehicle.plate) || '', disabled: true })), fld('Alvázszám', h('input', { value: (p.vehicle && p.vehicle.vin) || '', disabled: true }))),
        h('div', { class: 'grid2' }, fld('Eladó (tulajdonos)', h('input', { value: p.seller ? p.seller.name : '', disabled: true })), fld('Telefon', h('input', { value: p.seller ? p.seller.phone || '' : '', disabled: true }))),
        h('div', { class: 'grid2' }, fld('Szakasz', stageSel), fld('Felelős', ownerSel)),
        p.status === 'returned' ? h('div', { class: 'retbox' }, h('b', {}, 'Visszaadva az eladónak'), h('small', {}, [p.returned_at ? fmtDT(p.returned_at) : '', p.return_by === 'seller' ? 'az eladó döntött' : p.return_by === 'auto26' ? (brand.name || 'az iroda') + ' döntött' : '', p.return_reason].filter(Boolean).join(' · ')), p.return_note ? h('small', {}, p.return_note) : null,
          w ? h('div', {}, h('button', { class: 'btn sm', onclick: () => setStage(p, 'sales') }, 'Újranyitás (Értékesítés)')) : null) : null,
        h('div', { class: 'grid2' }, fld('Bizomány kezdete', h('input', { type: 'date', value: p.consignment_start ?? '', disabled: !w, onchange: e => setStart(p, e.target.value) })), fld('Vállalt időtartam', termSel)),
        h('div', { class: 'grid2' }, fld('Bizomány lejárata', bind('consignment_until', 'date'), dl == null ? '' : dl < 0 ? `${-dl} napja lejárt` : `${dl} nap van hátra`), fld('Következő lépés', bind('next_step'))),
        h('div', { class: 'grid2' }, fld('Induló hirdetési ár (Ft)', bind('start_price', 'number', v => v === '' ? null : Math.round(+v))),
          fld('Jelenlegi ár (Ft)', h('input', { type: 'number', value: p.list_price ?? '', disabled: !w, onchange: e => setPrice(p, e.target.value) }), priceDrop(p) ? `↓ ${money(priceDrop(p).abs)} (−${priceDrop(p).pct}%) az induló árhoz képest` : '')),
        w && p.status === 'active' ? h('div', {}, h('button', { class: 'btn', onclick: () => returnDialog(p) }, 'Visszaadás az eladónak…')) : null,
        calSection(p, w),
        h('div', {}, h('h3', { style: 'font-size:14px;margin-bottom:8px' }, 'Napló'),
          w ? h('div', { class: 'field', style: 'margin-bottom:12px' }, note, h('div', { style: 'display:flex;justify-content:flex-end;margin-top:6px' }, h('button', { class: 'btn sm', onclick: async () => { const t = note.value.trim(); if (!t) return; await logEvent(p.id, 'note', t); await loadEvents(p.id); render(); } }, 'Hozzáadás'))) : null,
          S.evLoading ? skelRows(3) : S.events.length ? h('ul', { class: 'timeline' }, S.events.map(ev => h('li', {}, h('div', {}, ev.text, h('small', {}, [fmtDT(ev.at), (S.profiles[ev.by] || {}).name].filter(Boolean).join(' · '))))))
            : h('div', { style: 'color:var(--ink-2)' }, 'Még nincs bejegyzés.'))));
    $('.drawer-bg') && $('.drawer-bg').remove(); $('.drawer') && $('.drawer').remove();
    document.body.append(h('div', { class: 'drawer-bg', onclick: closeDrawer }), el);
  }


  // ---------- Áttekintés („Ma” kezdőképernyő) ----------
  // Egy képernyő, egy következő lépés: mi vár rám ma (lejárt / lejáró bizomány, beakadt autó, következő lépés), mai és holnapi események.
  // Az adat a kivetítővel közös (loadWallData); személyes adat nincs rajta (autó, rendszám, felelős).
  function homeView() {
    if (!canWrite()) return noAccess('Az áttekintés az értékesítők és az adminisztrátorok számára érhető el.');
    if (S.projects == null) return skelView();
    if (S.error) return errCard();
    if (!W.homeAt || Date.now() - W.homeAt > 60000) { W.homeAt = Date.now(); loadWallData().then(() => { if ((location.hash.slice(2) || defaultRoute()) === 'home') renderBody(); }); }
    const now = new Date(), tom = addDays(now, 1), loaded = !!W.at;
    const act = S.projects.filter(p => !p.deleted && p.status === 'active' && p.stage !== 'closed');
    const carL = p => carName(p) + (p.vehicle && p.vehicle.plate ? ' · ' + p.vehicle.plate : '');
    const items = act.map(p => {
      const d = daysLeft(p), r = [];
      if (d != null && d < 0) r.push(['ask', `Bizomány ${-d} napja lejárt`, 0]); else if (d != null && d <= 7) r.push(['part', d === 0 ? 'Ma jár le a bizomány' : `Bizomány: még ${d} nap`, 2]);
      if (loaded && isStuck(p)) r.push(['part', `${stageDays(p)} napja ${STAGE_NAME[p.stage]} szakaszban`, 1]);
      if (p.next_step) r.push(['plan', p.next_step, 3]);
      return { p, r, prio: r.length ? Math.min(...r.map(x => x[2])) : 9 };
    }).filter(x => x.r.length).sort((a, b) => a.prio - b.prio || stageDays(b.p) - stageDays(a.p));
    const evOf = d => W.cal.filter(e => sameDay(new Date(e.at), d));
    const todayEv = evOf(now), tomEv = evOf(tom);
    const todayDue = act.filter(p => { const d = daysLeft(p); return d != null && d <= 0; });
    const stuckN = loaded ? act.filter(isStuck).length : 0, soonN = act.filter(p => { const d = daysLeft(p); return d != null && d <= 7; }).length;
    const open = id => { if (id) openDrawer(id); };
    const stat = (label, value, hint, tone) => h('div', { class: 'card stat' + (tone ? ' ' + tone : '') }, h('small', {}, label), h('b', {}, String(value)), hint ? h('small', {}, hint) : null);
    const stats = h('div', { class: 'stats' }, stat('Aktív projekt', act.length, `${act.filter(p => STOCK_STAGES.includes(p.stage)).length} készleten`),
      stat('Beakadt', loaded ? stuckN : '…', loaded ? (stuckN ? 'a szokásosnál régebben ugyanabban a szakaszban' : 'nincs') : '', stuckN ? 'warn' : ''),
      stat('Bizomány ≤ 7 nap', soonN, todayDue.some(p => daysLeft(p) < 0) ? 'van már lejárt is' : soonN ? 'hamarosan lejár' : 'nincs', todayDue.some(p => daysLeft(p) < 0) ? 'bad' : soonN ? 'warn' : ''),
      stat('Mai teendő', todayEv.length + todayDue.length, loaded ? 'esemény + lejárat' : ''));
    const row = it => h('li', { tabindex: 0, onclick: () => open(it.p.id), onkeydown: e => { if (e.key === 'Enter') open(it.p.id); } },
      h('div', { class: 'hmain' }, h('b', {}, carL(it.p)), h('small', {}, [STAGE_NAME[it.p.stage], firstName(it.p.owner_id)].filter(Boolean).join(' · '))),
      h('div', { class: 'hwhy' }, it.r.slice(0, 2).map(([tone, t]) => h('span', { class: 'pill ' + tone, title: t }, t))));
    const evRow = e => { const p = e.project_id && S.projects.find(x => x.id === e.project_id); return h('li', { tabindex: p ? 0 : null, class: p ? null : 'static', onclick: p ? () => open(p.id) : null, onkeydown: p ? (ev => { if (ev.key === 'Enter') open(p.id); }) : null },
      h('div', { class: 'hmain' }, h('b', {}, hhmm(new Date(e.at)) + ' · ' + KIND_LABEL[e.kind] + (e.title ? ': ' + e.title : '')), p ? h('small', {}, carL(p)) : null)); };
    const card = (title, count, body) => h('section', { class: 'card hcard' }, h('h3', {}, title, count != null ? h('span', {}, count) : null), body);
    const chips = h('div', { class: 'chips' }, STAGES.filter(([k]) => k !== 'closed').map(([k, l]) => h('button', { class: 'chip', onclick: () => { S.stage = k; location.hash = '#/projects'; } }, l, ' ', h('span', { class: 'n' }, act.filter(p => p.stage === k).length))));
    const todo = !loaded && !items.length ? skelRows(4, 22) : items.length ? h('ul', { class: 'hlist' }, items.slice(0, 14).map(row)) : h('p', { class: 'hempty' }, 'Nincs teendő: minden rendben, nincs beakadt vagy lejáró autó.');
    const evBody = (list, t) => !loaded ? skelRows(2, 18) : list.length ? h('ul', { class: 'hlist' }, list.map(evRow)) : h('p', { class: 'hempty' }, t);
    return h('div', { class: 'home' }, stats, chips,
      h('div', { class: 'hgrid' }, card('Rám vár', items.length || null, todo),
        h('div', { class: 'hside' }, card('Ma', todayEv.length + todayDue.length || null, !loaded ? skelRows(2, 18) : (todayEv.length || todayDue.length) ? h('ul', { class: 'hlist' }, todayEv.map(evRow), todayDue.map(p => h('li', { tabindex: 0, onclick: () => open(p.id), onkeydown: e => { if (e.key === 'Enter') open(p.id); } }, h('div', { class: 'hmain' }, h('b', {}, daysLeft(p) < 0 ? `Bizomány ${-daysLeft(p)} napja lejárt` : 'Ma jár le a bizomány'), h('small', {}, carL(p)))))) : h('p', { class: 'hempty' }, 'Ma nincs rögzített esemény.')),
          card('Holnap', tomEv.length || null, evBody(tomEv, 'Holnapra nincs esemény.')))));
  }
  const bodyView = () => { const r = location.hash.slice(2) || defaultRoute(); return r === 'home' ? homeView() : r === 'leads' ? leadsView() : r === 'stock' ? stockView() : r === 'docs' ? docsView() : r === 'prep' ? prepView() : r === 'contracts' ? contractsView() : r === 'reports' ? reportsView() : r === 'settings' ? settingsView() : r === 'hahu' ? hahuView() : projectsView(); };

  // ---------- Készlet ----------
  // Készleten az az autó van, amelyik már a felkészítésnél tart, és a projektje aktív (az eladásig, az üzletkötésig).
  const STOCK_STAGES = ['prep', 'listing', 'sales', 'deal'];
  const STALE_DAYS = 45;
  const dayMs = 864e5;
  const stockDays = p => Math.max(0, Math.floor((Date.now() - new Date(p.consignment_start ? p.consignment_start + 'T00:00:00' : p.created_at)) / dayMs));
  const num = v => v == null || v === '' ? '–' : new Intl.NumberFormat('hu-HU').format(v);
  function stockView() {
    if (S.projects == null) return skelView();
    if (S.error) return errCard();
    const all = S.projects.filter(p => p.status === 'active' && STOCK_STAGES.includes(p.stage));
    const days = all.map(stockDays);
    const priced = all.filter(p => p.list_price != null);
    const avg = days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : null;
    const stat = (label, value, hint, tone) => h('div', { class: 'card stat' + (tone ? ' ' + tone : '') }, h('small', {}, label), h('b', {}, value), hint ? h('small', {}, hint) : null);
    const cards = h('div', { class: 'stats' },
      stat('Készleten', String(all.length), 'felkészítéstől az üzletkötésig'),
      stat('Készletérték', money(priced.reduce((a, p) => a + Number(p.list_price), 0)), priced.length === all.length ? 'listaár alapján' : `listaár alapján, ${all.length - priced.length} autónak nincs ára`),
      stat('Átlagos állásidő', avg == null ? '–' : avg + ' nap', `${days.filter(d => d > STALE_DAYS).length} autó ${STALE_DAYS} napnál régebbi`),
      stat('Foglalt', String(all.filter(p => p.stage === 'deal').length), 'üzletkötés alatt'));
    const count = k => all.filter(p => p.stage === k).length;
    const chips = h('div', { class: 'chips' }, h('button', { class: 'chip', 'aria-pressed': !S.kstage, onclick: () => { S.kstage = ''; renderBody(); } }, 'Mind ', h('span', { class: 'n' }, all.length)),
      STAGES.filter(([k]) => STOCK_STAGES.includes(k)).map(([k, l]) => h('button', { class: 'chip', 'aria-pressed': S.kstage === k, onclick: () => { S.kstage = S.kstage === k ? '' : k; renderBody(); } }, l, ' ', h('span', { class: 'n' }, count(k)))),
      h('button', { class: 'chip', 'aria-pressed': S.kstage === 'stale', onclick: () => { S.kstage = S.kstage === 'stale' ? '' : 'stale'; renderBody(); } }, `${STALE_DAYS} napnál régebbi `, h('span', { class: 'n' }, days.filter(d => d > STALE_DAYS).length)));
    const q = S.kq.trim().toLowerCase();
    const list = all.filter(p => (!S.kstage || (S.kstage === 'stale' ? stockDays(p) > STALE_DAYS : p.stage === S.kstage))
      && (!q || [carName(p), p.vehicle && p.vehicle.plate, p.vehicle && p.vehicle.vin].filter(Boolean).join(' ').toLowerCase().includes(q)))
      .sort((a, b) => stockDays(b) - stockDays(a)); // alapsorrend; a fejléc rendezése ezután érvényes
    if (!all.length) return h('div', {}, cards, h('div', { class: 'card empty' }, h('div', { class: 'circle' }, ico('car')), h('h3', {}, 'Még nincs autó a készleten'), h('p', {}, 'Az autó a Projektek között a Felkészítés szakaszba lépve kerül ide.')));
    return h('div', {}, cards, chips, list.length ? h('div', { class: 'card', style: 'overflow-x:auto' }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', { style: 'width:72px' }, ''), sortTh('stock', 'car', 'Autó'), sortTh('stock', 'year', 'Évjárat'), sortTh('stock', 'km', 'Futás', 'num'), sortTh('stock', 'price', 'Ár', 'num'), sortTh('stock', 'stage', 'Állapot'), sortTh('stock', 'days', 'Állásidő'))),
      h('tbody', {}, sortRows('stock', list, STOCK_SORT).map(p => { const d = stockDays(p), v = p.vehicle || {};
        return h('tr', { tabindex: 0, 'aria-selected': S.sel === p.id, onclick: () => openDrawer(p.id), onkeydown: e => { if (e.key === 'Enter') openDrawer(p.id); } },
          h('td', {}, h('div', { class: 'thumb', 'aria-hidden': 'true' }, ico('car'))),
          h('td', {}, h('b', {}, carName(p)), h('small', {}, v.plate || 'rendszám nélkül')),
          h('td', {}, v.year || '–'), h('td', { class: 'num' }, v.km == null ? '–' : num(v.km) + ' km'), h('td', { class: 'num' }, money(p.list_price)),
          h('td', {}, h('span', { class: 'pill ' + STAGE_PILL[p.stage] }, STAGE_NAME[p.stage])),
          h('td', {}, h('span', { class: 'pill ' + (d > STALE_DAYS ? 'part' : 'plan') }, d + ' nap')));
      })))) : noMatch());
  }

  // ---------- Érdeklődők és ügyféllap ----------
  const KINDS = { lead: 'Érdeklődő', buyer: 'Vevő', seller: 'Eladó' };
  const KIND_PILL = { lead: 'prog', buyer: 'ok', seller: 'plan' };
  const EV_TYPES = { inquiry: 'Érdeklődés', call: 'Telefon', visit: 'Megtekintés / próbaút', offer: 'Ajánlat', callback: 'Visszahívás', note: 'Jegyzet', email: 'E-mail' };
  let RETURN_REASONS = brand.returnReasons || ['Túl magas ár', 'Nincs érdeklődés', 'Műszaki / állapotbeli ok', 'Az eladó meggondolta magát', 'Az eladó máshol adja el', 'Egyéb'];
  let STATUSES = brand.leadStatuses || ['Új', 'Felvettük a kapcsolatot', 'Megtekintés', 'Ajánlat', 'Szerződés', 'Elveszett'];
  const DOC_FIELDS = [['birth_name', 'Születési név'], ['mother_name', 'Anyja neve'], ['birth_place', 'Születési hely'], ['birth_date', 'Születési idő', 'date'], ['id_number', 'Okmányszám'], ['address', 'Lakcím'], ['address_card_no', 'Lakcímkártya száma']];
  const cName = c => c.name || 'Névtelen';
  async function openContact(id) {
    S.csel = id; S.cdoc = null; S.cevents = []; S.clinks = []; S.cLoading = true; renderBody();
    const [ev, ln] = await Promise.all([
      sb.from('contact_events').select('*').eq('contact_id', id).order('at', { ascending: false }),
      sb.from('project_contacts').select('*, project:projects(id,stage,vehicle:vehicles(make,model,plate))').eq('contact_id', id)]);
    if (S.csel !== id) return;
    S.cevents = ev.data || []; S.clinks = ln.data || []; S.cLoading = false;
    renderBody();
  }
  async function patchContact(c, patch) {
    const r = await sb.from('contacts').update(patch).eq('id', c.id);
    if (r.error) return toast('Nem sikerült: ' + r.error.message);
    toast('Mentve'); await loadContacts(); renderBody();
  }
  async function addContactEvent(id, type, text) {
    const r = await sb.from('contact_events').insert({ contact_id: id, type, text });
    if (r.error) { toast('Nem sikerült: ' + r.error.message); return false; }
    return true;
  }
  function leadsView() {
    if (!canWrite()) return noAccess('Az érdeklődők az értékesítők és az adminisztrátorok számára érhetők el.');
    if (S.contacts == null) return skelView();
    if (S.error) return errCard();
    const q = S.cq.trim().toLowerCase();
    const count = k => S.contacts.filter(c => !k || c.kind === k).length;
    const list = S.contacts.filter(c => (!S.cfilter || c.kind === S.cfilter) && (!q || [c.name, c.phone, c.email].filter(Boolean).join(' ').toLowerCase().includes(q)));
    const chips = h('div', { class: 'chips' }, h('button', { class: 'chip', 'aria-pressed': !S.cfilter, onclick: () => { S.cfilter = ''; renderBody(); } }, 'Mind ', h('span', { class: 'n' }, count())),
      Object.entries(KINDS).map(([k, l]) => h('button', { class: 'chip', 'aria-pressed': S.cfilter === k, onclick: () => { S.cfilter = S.cfilter === k ? '' : k; renderBody(); } }, l, ' ', h('span', { class: 'n' }, count(k)))));
    if (!S.contacts.length) return h('div', { class: 'card empty' }, h('div', { class: 'circle' }, ico('users')), h('h3', {}, 'Még nincs érdeklődő'), h('p', {}, 'Rögzítsd az első érdeklődőt, és kövesd a beszélgetéseket egy helyen.'),
      h('button', { class: 'btn primary', onclick: newContact }, ico('plus'), 'Új érdeklődő'));
    const sel = S.contacts.find(c => c.id === S.csel);
    const listEl = h('div', { class: 'card', style: 'overflow:hidden' }, list.length ? list.map(c => h('div', { class: 'crow', tabindex: 0, 'aria-selected': c.id === S.csel, onclick: () => openContact(c.id), onkeydown: e => { if (e.key === 'Enter') openContact(c.id); } },
      h('div', { class: 'mono' }, initials(cName(c))), h('div', { style: 'min-width:0;flex:1' }, h('b', {}, cName(c)), h('small', {}, [c.phone, c.email].filter(Boolean).join(' · ') || 'nincs elérhetőség')),
      h('div', { style: 'display:grid;gap:4px;justify-items:end' }, h('span', { class: 'pill ' + KIND_PILL[c.kind] }, KINDS[c.kind]), c.status ? h('small', { style: 'color:var(--ink-2)' }, c.status) : null)))
      : h('div', { class: 'empty' }, h('h3', {}, 'Nincs találat'), h('p', {}, 'Módosítsd a keresést vagy a szűrőt.')));
    return h('div', {}, chips, h('div', { class: 'split' }, listEl, sel ? contactPanel(sel) : h('div', { class: 'card empty', style: 'align-self:start' }, h('p', { style: 'margin:0' }, 'Válassz ki egy ügyfelet a részletekhez.'))));
  }
  function contactPanel(c) {
    const fld = (label, el) => h('div', { class: 'field' }, h('label', {}, label), el);
    const bind = (key, type = 'text') => h('input', { type, value: c[key] || '', onchange: e => patchContact(c, { [key]: e.target.value.trim() || null }) });
    const statusSel = h('select', { onchange: e => patchContact(c, { status: e.target.value || null }) }, h('option', { value: '' }, '–'), [...new Set([...STATUSES, c.status].filter(Boolean))].map(x => h('option', { value: x, selected: x === c.status }, x)));
    const kindSel = h('select', { onchange: e => patchContact(c, { kind: e.target.value }) }, Object.entries(KINDS).map(([k, l]) => h('option', { value: k, selected: k === c.kind }, l)));
    const evType = h('select', {}, Object.entries(EV_TYPES).map(([k, l]) => h('option', { value: k, selected: k === 'note' }, l)));
    const evText = h('textarea', { rows: 2, placeholder: 'Mi történt? (pl. visszahívást kért pénteken)' });
    // az ügyfélhez kötött autók: érdeklődés (project_contacts) és a saját projektjei (eladóként / vevőként)
    const own = (S.projects || []).filter(p => p.seller_id === c.id || p.buyer_id === c.id).map(p => ({ p, role: p.seller_id === c.id ? 'Eladóként' : 'Vevőként' }));
    const interested = S.clinks.filter(l => l.project).map(l => ({ p: { id: l.project.id, stage: l.project.stage, vehicle: l.project.vehicle }, role: l.interest ? 'Érdeklődik: ' + l.interest : 'Érdeklődik' }));
    const cars = [...own, ...interested];
    const docs = docsCard(c);
    return h('aside', { class: 'card cpanel', 'aria-label': cName(c) },
      h('div', { class: 'chead' }, h('div', { class: 'mono big' }, initials(cName(c))), h('div', { style: 'min-width:0;flex:1' }, h('h2', { style: 'font-size:18px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, cName(c)),
        h('span', { class: 'pill ' + KIND_PILL[c.kind] }, KINDS[c.kind])),
        c.phone ? h('a', { class: 'btn sm', href: 'tel:' + c.phone.replace(/[^+\d]/g, '') }, 'Hívás') : null, c.email ? h('a', { class: 'btn sm', href: 'mailto:' + c.email }, 'E-mail') : null),
      h('div', { class: 'cbody' },
        h('div', { class: 'grid2' }, fld('Név', bind('name')), fld('Típus', kindSel)),
        h('div', { class: 'grid2' }, fld('Telefon', bind('phone', 'tel')), fld('E-mail', bind('email', 'email'))),
        h('div', { class: 'grid2' }, fld('Állapot', statusSel), fld('Forrás', bind('source'))),
        fld('Következő lépés', bind('next_step')),
        h('div', {}, h('h3', { style: 'font-size:14px;margin-bottom:8px' }, 'Autók'),
          cars.length ? cars.map(x => h('a', { class: 'carlink', href: '#/projects', onclick: () => { S.sel = x.p.id; } }, h('b', {}, [x.p.vehicle && x.p.vehicle.make, x.p.vehicle && x.p.vehicle.model].filter(Boolean).join(' ') || 'Ismeretlen autó'), h('small', {}, [x.role, x.p.vehicle && x.p.vehicle.plate, STAGE_NAME[x.p.stage]].filter(Boolean).join(' · '))))
            : S.cLoading ? skelRows(1, 36) : h('div', { style: 'color:var(--ink-2)' }, 'Még nincs kapcsolt autó.')),
        docs,
        h('div', {}, h('h3', { style: 'font-size:14px;margin-bottom:8px' }, 'Előzmények'),
          h('div', { class: 'field', style: 'margin-bottom:12px;gap:6px' }, h('div', { class: 'grid2' }, evType, h('span')), evText,
            h('div', { style: 'display:flex;justify-content:flex-end' }, h('button', { class: 'btn sm', onclick: async () => { const t = evText.value.trim(); if (!t && evType.value === 'note') return; if (await addContactEvent(c.id, evType.value, t || EV_TYPES[evType.value])) openContact(c.id); } }, 'Hozzáadás'))),
          S.cLoading ? skelRows(3) : S.cevents.length ? h('ul', { class: 'timeline' }, S.cevents.map(ev => h('li', {}, h('div', {}, h('b', {}, EV_TYPES[ev.type] || ev.type), ev.text && ev.text !== EV_TYPES[ev.type] ? ' · ' + ev.text : '', h('small', {}, [fmtDT(ev.at), (S.profiles[ev.by] || {}).name].filter(Boolean).join(' · '))))))
            : h('div', { style: 'color:var(--ink-2)' }, 'Még nincs bejegyzés.'))));
  }
  // személyes okmányadat: csak a naplózó függvényeken át (open_/save_contact_documents); alapból zárva
  function docsCard(c) {
    const open = async () => {
      const r = await sb.rpc('open_contact_documents', { p_contact: c.id });
      if (r.error) return toast('Nincs jogosultság, vagy nem sikerült: ' + r.error.message);
      S.cdoc = { id: c.id, v: r.data || {} }; renderBody();
    };
    if (!S.cdoc || S.cdoc.id !== c.id) return h('div', { class: 'docs' }, h('h3', { style: 'font-size:14px;margin-bottom:6px' }, 'Okmányadatok'),
      h('p', { style: 'margin:0 0 10px;color:var(--ink-2)' }, 'Személyes adat. A megnyitás naplózódik (ki, mikor).'), h('button', { class: 'btn sm', onclick: open }, 'Megnyitás'));
    const inputs = {};
    return h('div', { class: 'docs' }, h('h3', { style: 'font-size:14px;margin-bottom:6px' }, 'Okmányadatok'),
      h('div', { style: 'display:grid;gap:10px' }, DOC_FIELDS.map(([k, l, t]) => h('div', { class: 'field' }, h('label', {}, l), inputs[k] = h('input', { type: t || 'text', value: S.cdoc.v[k] || '', autocomplete: 'off' })))),
      h('div', { style: 'display:flex;gap:8px;justify-content:flex-end;margin-top:10px' }, h('button', { class: 'btn sm', onclick: () => { S.cdoc = null; renderBody(); } }, 'Bezárás'),
        h('button', { class: 'btn sm primary', onclick: async () => {
          const f = Object.fromEntries(Object.entries(inputs).map(([k, el]) => [k, el.value.trim()]));
          const r = await sb.rpc('save_contact_documents', { p_contact: c.id, p_fields: f });
          if (r.error) return toast('Nem sikerült: ' + r.error.message);
          S.cdoc.v = f; toast('Mentve (naplózva)');
        } }, 'Mentés')));
  }
  function newContact() {
    const f = { name: h('input', { autocomplete: 'off' }), phone: h('input', { type: 'tel', autocomplete: 'off' }), email: h('input', { type: 'email', autocomplete: 'off' }), source: h('input', { autocomplete: 'off', placeholder: 'pl. hirdetés, ajánlás' }),
      kind: h('select', {}, h('option', { value: 'lead' }, 'Érdeklődő'), h('option', { value: 'buyer' }, 'Vevő')),
      car: h('select', {}, h('option', { value: '' }, '–'), (S.projects || []).filter(p => p.status === 'active').map(p => h('option', { value: p.id }, [carName(p), p.vehicle && p.vehicle.plate].filter(Boolean).join(' · ')))) };
    const err = h('div', { class: 'err', role: 'alert' });
    const dlg = h('dialog', {}, h('form', { class: 'dlg', method: 'dialog', onsubmit: e => e.preventDefault() }, h('h2', {}, 'Új érdeklődő'),
      h('div', { style: 'display:grid;gap:12px' },
        h('div', { class: 'grid2' }, h('div', { class: 'field' }, h('label', {}, 'Név *'), f.name), h('div', { class: 'field' }, h('label', {}, 'Típus'), f.kind)),
        h('div', { class: 'grid2' }, h('div', { class: 'field' }, h('label', {}, 'Telefon'), f.phone), h('div', { class: 'field' }, h('label', {}, 'E-mail'), f.email)),
        h('div', { class: 'grid2' }, h('div', { class: 'field' }, h('label', {}, 'Forrás'), f.source), h('div', { class: 'field' }, h('label', {}, 'Érdekelt autó'), f.car))),
      err, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => dlg.close() }, 'Mégse'),
        h('button', { class: 'btn primary', type: 'button', onclick: async e => {
          err.textContent = ''; const name = f.name.value.trim();
          if (!name) return (err.textContent = 'A név kötelező.');
          if (!f.phone.value.trim() && !f.email.value.trim()) return (err.textContent = 'Adj meg legalább egy elérhetőséget (telefon vagy e-mail).');
          e.target.disabled = true;
          const c = await sb.from('contacts').insert({ kind: f.kind.value, name, phone: f.phone.value.trim() || null, email: f.email.value.trim() || null, source: f.source.value.trim() || null, status: STATUSES[0] }).select('id').single();
          if (c.error) { err.textContent = 'Nem sikerült: ' + c.error.message; e.target.disabled = false; return; }
          if (f.car.value) await sb.from('project_contacts').insert({ project_id: f.car.value, contact_id: c.data.id });
          await addContactEvent(c.data.id, 'inquiry', 'Érdeklődés rögzítve');
          dlg.close(); toast('Érdeklődő rögzítve'); await loadContacts(); S.csel = c.data.id; await openContact(c.data.id);
        } }, 'Mentés'))));
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg); dlg.showModal(); f.name.focus();
  }



  // ---------- Felkészítés: munkalap (f-lap) ----------
  // A költségek csak adminnak láthatók és írhatók (RLS). A típuslista az A26-specifikus brand.js-ben van.
  let COST_TYPES = brand.costTypes || ['Mosás, takarítás', 'Polírozás, fényezés', 'Karosszéria', 'Szerviz, alkatrész', 'Gumi', 'Diagnosztika', 'Okmány, vizsga', 'Egyéb'];
  async function loadCostTotals() {
    const r = await sb.from('costs').select('project_id, amount').eq('deleted', false);
    S.costTot = {};
    (r.data || []).forEach(c => { const t = S.costTot[c.project_id] || (S.costTot[c.project_id] = { sum: 0, n: 0 }); t.sum += Number(c.amount); t.n++; });
  }
  async function openPrep(id) {
    S.psel = id; S.cdel = null; S.costs = []; renderBody();
    if (!isAdmin()) return;
    const r = await sb.from('costs').select('*').eq('project_id', id).eq('deleted', false).order('incurred_on', { ascending: false });
    if (S.psel !== id) return;
    S.costs = r.data || []; renderBody();
  }
  async function addCost(p, f) {
    const amount = Math.round(+f.amount.value), type = f.type.value === 'Egyéb' ? 'Egyéb' : f.type.value;
    if (!f.amount.value || !(amount >= 0)) return (f.err.textContent = 'Az összeg kötelező (0 vagy több Ft).');
    if (type === 'Egyéb' && !f.note.value.trim()) return (f.err.textContent = 'Az „Egyéb” költséghez írj megjegyzést.');
    f.err.textContent = '';
    const r = await sb.from('costs').insert({ project_id: p.id, type, amount, note: f.note.value.trim() || null, incurred_on: f.date.value || undefined, charged_to_owner: f.owner.checked });
    if (r.error) return (f.err.textContent = 'Nem sikerült: ' + r.error.message);
    await logEvent(p.id, 'cost', `Költség: ${type}, ${money(amount)}`);
    toast('Költség rögzítve'); await loadCostTotals(); await openPrep(p.id);
  }
  async function delCost(p, c) {
    const r = await sb.from('costs').update({ deleted: true }).eq('id', c.id);
    if (r.error) return toast('Nem sikerült: ' + r.error.message);
    await logEvent(p.id, 'cost', `Költség törölve: ${c.type}, ${money(c.amount)}`);
    S.cdel = null; await loadCostTotals(); await openPrep(p.id);
  }
  function prepView() {
    if (!canWrite()) return noAccess('A felkészítés az értékesítők és az adminisztrátorok számára érhető el.');
    if (S.projects == null) return skelView();
    if (S.error) return errCard();
    const act = S.projects.filter(p => p.status === 'active' && ['prep', 'listing'].includes(p.stage));
    const list = act.filter(p => p.stage === S.pstage).sort((a, b) => stockDays(b) - stockDays(a));
    const chips = h('div', { class: 'chips' }, [['prep', 'Felkészítésben'], ['listing', 'Hirdetésben']].map(([k, l]) => h('button', { class: 'chip', 'aria-pressed': S.pstage === k, onclick: () => { S.pstage = k; renderBody(); } }, l, ' ', h('span', { class: 'n' }, act.filter(p => p.stage === k).length))));
    if (!act.length) return h('div', { class: 'card empty' }, h('div', { class: 'circle' }, ico('wrench')), h('h3', {}, 'Nincs autó a felkészítésben'), h('p', {}, 'Az autó a Projektek között a Felkészítés szakaszba lépve kerül ide.'));
    const sel = act.find(p => p.id === S.psel);
    const listEl = h('div', { class: 'card', style: 'overflow:hidden' }, list.length ? list.map(p => { const t = S.costTot[p.id];
      return h('div', { class: 'crow', tabindex: 0, 'aria-selected': p.id === S.psel, onclick: () => openPrep(p.id), onkeydown: e => { if (e.key === 'Enter') openPrep(p.id); } },
        h('div', { class: 'thumb', 'aria-hidden': 'true' }, ico('car')),
        h('div', { style: 'min-width:0;flex:1' }, h('b', {}, carName(p)), h('small', {}, [p.vehicle && p.vehicle.plate, stockDays(p) + ' napja'].filter(Boolean).join(' · '))),
        isAdmin() ? h('div', { style: 'text-align:right' }, h('b', {}, t ? money(t.sum) : '–'), h('small', {}, t ? t.n + ' tétel' : 'nincs költség')) : null); })
      : h('div', { class: 'empty' }, h('p', {}, 'Ebben a szakaszban nincs autó.')));
    return h('div', {}, chips, h('div', { class: 'split' }, listEl, sel ? prepPanel(sel) : h('div', { class: 'card empty', style: 'align-self:start' }, h('p', { style: 'margin:0' }, 'Válassz ki egy autót a munkalaphoz.'))));
  }
  function prepPanel(p) {
    const next = p.stage === 'prep' ? ['listing', 'Kész, mehet a hirdetésre'] : null;
    const head = h('div', { class: 'chead' }, h('div', { style: 'min-width:0;flex:1' }, h('h2', { style: 'font-size:18px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, carName(p)), h('span', { class: 'pill ' + STAGE_PILL[p.stage] }, STAGE_NAME[p.stage])),
      next ? h('button', { class: 'btn sm primary', onclick: () => setStage(p, next[0]) }, next[1]) : null);
    if (!isAdmin()) return h('aside', { class: 'card cpanel' }, head, h('div', { class: 'cbody' }, h('p', { style: 'margin:0;color:var(--ink-2)' }, 'A felkészítés költségeit csak az adminisztrátor látja és rögzíti.')));
    const f = { type: h('select', {}, COST_TYPES.map(t => h('option', { value: t }, t))), amount: h('input', { type: 'number', min: 0, step: 1000, inputmode: 'numeric', placeholder: 'Ft' }), date: h('input', { type: 'date', value: new Date().toISOString().slice(0, 10) }),
      note: h('input', { placeholder: 'Megjegyzés (az „Egyéb”-nél kötelező)' }), owner: h('input', { type: 'checkbox' }), err: h('div', { class: 'err', role: 'alert' }) };
    const total = S.costs.reduce((a, c) => a + Number(c.amount), 0), owner = S.costs.filter(c => c.charged_to_owner).reduce((a, c) => a + Number(c.amount), 0);
    const fld = (l, el) => h('div', { class: 'field' }, h('label', {}, l), el);
    return h('aside', { class: 'card cpanel', 'aria-label': 'Munkalap: ' + carName(p) }, head, h('div', { class: 'cbody' },
      h('div', { class: 'grid2' }, h('div', { class: 'card stat', style: 'box-shadow:none' }, h('small', {}, 'Költség összesen'), h('b', {}, money(total))), h('div', { class: 'card stat', style: 'box-shadow:none' }, h('small', {}, 'Ebből a tulajdonosra terhelve'), h('b', {}, money(owner)))),
      S.costs.length ? h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Tétel'), h('th', { class: 'num' }, 'Összeg'), h('th', {}, ''))),
        h('tbody', {}, S.costs.map(c => h('tr', {}, h('td', {}, h('b', {}, c.type), h('small', {}, [c.incurred_on, c.note, c.charged_to_owner ? 'tulajdonosra terhelve' : ''].filter(Boolean).join(' · '))),
          h('td', { class: 'num' }, money(c.amount)),
          h('td', { style: 'width:96px;text-align:right' }, S.cdel === c.id ? h('button', { class: 'btn sm', onclick: () => delCost(p, c) }, 'Biztosan?') : h('button', { class: 'icon-btn', 'aria-label': 'Költség törlése', onclick: () => { S.cdel = c.id; renderBody(); } }, ico('x'))))))) : h('div', { style: 'color:var(--ink-2)' }, 'Még nincs rögzített költség.'),
      h('div', {}, h('h3', { style: 'font-size:14px;margin-bottom:8px' }, 'Új költség'),
        h('div', { style: 'display:grid;gap:10px' }, h('div', { class: 'grid2' }, fld('Típus', f.type), fld('Összeg (Ft) *', f.amount)), h('div', { class: 'grid2' }, fld('Dátum', f.date), fld('Megjegyzés', f.note)),
          h('label', { style: 'display:flex;gap:8px;align-items:center;min-height:44px;cursor:pointer' }, f.owner, 'Tulajdonosra terhelve (levonják a kifizetéséből)'),
          h('small', { style: 'color:var(--ink-2)' }, 'A számla feltöltése a fájltároló (R2) bekötése után jön.'),
          f.err, h('div', { style: 'display:flex;justify-content:flex-end' }, h('button', { class: 'btn primary', onclick: () => addCost(p, f) }, 'Rögzítés'))))));
  }



  // ---------- Beállítások (csak admin) ----------
  // ---------- Szerződések (a szöveg adat: szerzodes-sablonok.js vagy a `templates` tábla; a motor: szerzodes.js) ----------
  // Mentés a `contracts` táblába: piszkozat → végleges → aláírt (vagy érvénytelen). A kitöltött szöveg PÉLDÁNYA tárolódik (`body` szöveg + `fields.snapshot`),
  // így a sablon későbbi módosítása nem írja át. MINTA szövegű sablonból nem lehet véglegesíteni. Személyes okmányadatot a szerződés nem tölt ki (pontozott vonal).
  const CT_KINDS = [['consignment', 'Bizományi'], ['sale', 'Adásvételi'], ['settlement', 'Elszámolás']], CT_KIND = Object.fromEntries(CT_KINDS);
  const CT_STATUS = { draft: ['plan', 'Piszkozat'], final: ['prog', 'Végleges'], signed: ['ok', 'Aláírva'], void: ['ask', 'Érvénytelen'] };
  const CT_EMPTY = () => ({ kind: 'consignment', project: '', buyer: '', price: '', deposit: '', payment: 'Átutalás', date: ymd(new Date()), place: 'Budapest', commission: '', commissionFt: '', costs: '', note: '', id: null, status: 'draft', snapshot: null, sample: false });
  const CT_FORM_KEYS = ['price', 'deposit', 'payment', 'date', 'place', 'commission', 'commissionFt', 'costs', 'note'];
  async function loadContracts() {
    const [c, t] = await Promise.all([sb.from('contracts').select('*').eq('deleted', false).order('updated_at', { ascending: false }), sb.from('templates').select('*').eq('deleted', false).eq('active', true)]);
    S.cts = c.error ? [] : c.data || []; S.ctTpls = t.error ? [] : t.data || [];
    if (c.error) toast('A szerződések nem tölthetők be: ' + c.error.message);
  }
  // az adatbázisbeli aktív sablon az elsőbbségű; ennek hiányában a fájlban lévő MINTA
  function ctTemplate(kind) {
    const db = (S.ctTpls || []).filter(t => t.kind === kind).sort((a, b) => b.version - a.version)[0];
    if (db) return { id: db.id, dbId: db.id, version: db.version, kind, title: db.name, sample: !!(db.fields && db.fields.sample), blocks: window.Szerzodes.parseBody(db.body) };
    return ((window.VB_CONTRACTS || {}).templates || []).find(t => t.kind === kind) || null;
  }
  function contractsView() {
    if (!canWrite()) return noAccess('A szerződések az értékesítők és az adminisztrátorok számára érhetők el.');
    if (S.projects == null || S.contacts == null) return skelView();
    if (S.cts == null) { if (!S.ctLoading) { S.ctLoading = true; loadContracts().then(() => { S.ctLoading = false; renderBody(); }); } return skelView(); }
    const list = S.ctMode === 'list';
    const bar = h('div', { class: 'ct-bar' }, h('div', { class: 'seg', role: 'group', 'aria-label': 'Nézet' },
      h('button', { 'aria-pressed': !list, onclick: () => { S.ctMode = 'edit'; renderBody(); } }, 'Szerkesztő'),
      h('button', { 'aria-pressed': list, onclick: () => { S.ctMode = 'list'; renderBody(); } }, 'Mentett ', h('span', { class: 'n' }, S.cts.length))),
      h('button', { class: 'btn', onclick: () => { S.ct = CT_EMPTY(); S.ctMode = 'edit'; renderBody(); } }, ico('plus'), 'Új szerződés'));
    return h('div', {}, bar, list ? ctList() : ctEditor());
  }
  function ctList() {
    if (!S.cts.length) return h('div', { class: 'card empty' }, h('div', { class: 'circle' }, ico('inbox')), h('h3', {}, 'Még nincs mentett szerződés'), h('p', {}, 'A szerkesztőben piszkozatként menthetsz.'));
    const pr = id => S.projects.find(p => p.id === id);
    return h('div', { class: 'card tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Autó', 'Típus', 'Állapot', 'Módosítva', ''].map(x => h('th', {}, x)))), h('tbody', {}, S.cts.map(c => {
      const p = pr(c.project_id), st = CT_STATUS[c.status] || ['plan', c.status];
      return h('tr', {}, h('td', {}, p ? h('b', {}, carName(p)) : h('b', {}, 'Ismeretlen projekt'), h('small', {}, (p && p.vehicle && p.vehicle.plate) || '')), h('td', {}, CT_KIND[c.kind] || c.kind),
        h('td', {}, h('span', { class: 'pill ' + st[0] }, st[1]), c.fields && c.fields.sample ? h('span', { class: 'pill part', style: 'margin-left:6px' }, 'MINTA') : null), h('td', {}, fmtDT(c.updated_at)),
        h('td', { style: 'text-align:right' }, h('button', { class: 'btn sm', onclick: () => openContract(c) }, 'Megnyitás')));
    }))));
  }
  function openContract(c) {
    const f = c.fields || {}, form = f.form || {};
    S.ct = { ...CT_EMPTY(), ...form, kind: c.kind, project: c.project_id, buyer: c.buyer_id || '', id: c.id, status: c.status, snapshot: f.snapshot || null, sample: !!f.sample };
    S.ctMode = 'edit'; renderBody();
  }
  const ctPartEl = x => x.t === 'text' ? document.createTextNode(x.v) : x.t === 'blank' ? h('span', { class: 'blank', 'aria-label': 'kézzel kitöltendő' }) : h('mark', { class: 'miss', title: 'Hiányzó adat' }, '[' + x.label + ']');
  const ctPaperEl = r => {
    const kids = []; let ul = null;
    for (const b of r.blocks) {
      if (b.li) { if (!ul) { ul = h('ul', {}); kids.push(ul); } ul.append(h('li', {}, b.li.map(ctPartEl))); continue; }
      ul = null;
      kids.push(b.h ? h('h2', {}, b.h.map(ctPartEl)) : b.p ? h('p', {}, b.p.map(ctPartEl)) : h('div', { class: 'sigs' }, b.sig.map(x => h('div', {}, h('span', { class: 'line' }), h('small', {}, x.map(ctPartEl))))));
    }
    const cn = (S.settings.company && S.settings.company.name) || brand.name;
    return h('article', { class: 'paper' + (r.sample ? ' sample' : ''), 'aria-label': 'Szerződés előnézet' }, h('header', {}, brand.logo ? h('img', { src: brand.logo, alt: cn }) : h('b', {}, cn)), h('h1', {}, r.title), kids);
  };
  function ctEditor() {
    const SZ = window.Szerzodes, C = S.ct || (S.ct = CT_EMPTY());
    const ro = !!C.id && C.status !== 'draft'; // véglegesített / aláírt / érvénytelen: csak a mentett példány látszik, nem szerkeszthető
    const tpl = ctTemplate(C.kind);
    const proj = () => S.projects.find(x => x.id === C.project) || null;
    const fmtD = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' }) : '';
    const nf = n => n == null ? '' : new Intl.NumberFormat('hu-HU').format(n).replace(/ | /g, ' ');
    function data() {
      const p = proj(), v = (p && p.vehicle) || {}, co = S.settings.company || {}, byId = id => (id && S.contacts.find(c => c.id === id)) || null;
      const sel = byId(p && p.seller_id) || (p && p.seller) || {}, buy = byId(C.buyer || (p && p.buyer_id)) || {};
      const price = SZ.digits(C.price), dep = SZ.digits(C.deposit), com = SZ.digits(C.commissionFt), cost = SZ.digits(C.costs);
      return {
        'company.name': co.name || brand.name, 'company.address': co.address, 'company.tax_no': co.tax_no,
        'seller.name': sel.name, 'seller.phone': sel.phone, 'seller.email': sel.email, 'buyer.name': buy.name, 'buyer.phone': buy.phone, 'buyer.email': buy.email,
        'car.make': v.make, 'car.model': v.model, 'car.plate': v.plate, 'car.vin': v.vin, 'car.year': v.year, 'car.km': v.km != null ? nf(v.km) + ' km' : '',
        'deal.price': SZ.money(price), 'deal.price_words': SZ.moneyWords(price), 'deal.deposit': dep ? SZ.money(dep) : '', 'deal.payment': C.payment, 'deal.date': fmtD(C.date), 'deal.place': C.place, 'deal.note': C.note,
        'consignment.start': fmtD(p && p.consignment_start), 'consignment.until': fmtD(p && p.consignment_until), 'consignment.commission': C.commission,
        'settlement.price': SZ.money(price), 'settlement.commission': SZ.money(com), 'settlement.costs': cost ? SZ.money(cost) : '', 'settlement.payout': price != null && com != null ? SZ.money(price - com - (cost || 0)) : ''
      };
    }
    const paperBox = h('div', { class: 'paper-wrap' }), status = h('div', { class: 'cstatus', role: 'status' }), acts = h('div', { class: 'cacts' });
    let res = null;
    const upd = () => {
      if (ro) res = C.snapshot; else if (tpl) res = SZ.render(tpl, data()); else res = null;
      if (!res) { paperBox.replaceChildren(h('p', {}, 'Nincs sablon ehhez a típushoz.')); status.replaceChildren(); return; }
      paperBox.replaceChildren(ctPaperEl(res));
      const st = CT_STATUS[C.status] || CT_STATUS.draft;
      status.replaceChildren(...[
        C.id ? h('div', {}, h('span', { class: 'pill ' + st[0] }, st[1]), ro ? h('small', { class: 'cnote', style: 'margin-left:8px' }, 'A mentett példány nem szerkeszthető.') : null) : null,
        !ro && res.missing.length ? h('div', {}, h('span', { class: 'pill ask' }, res.missing.length + ' hiányzó adat'), h('ul', { class: 'cmiss' }, res.missing.map(m => h('li', {}, m)))) : !ro ? h('span', { class: 'pill ok' }, 'Minden adat megvan') : null,
        res.sample ? h('p', { class: 'cwarn' }, 'Ez MINTA szöveg, nem jogi szöveg: az Auto26 jóváhagyott szövegével kell lecserélni. Véglegesíteni és ügyfélnek átadni nem lehet.') : null,
        !ro ? h('p', { class: 'cnote' }, 'A lakcím, az okmányszám és az aláírás kézzel töltendő (pontozott vonal): személyes adatot a szerződés nem tölt ki magától.') : null].filter(Boolean));
      drawActs();
    };
    // ---- mentés és állapotváltás ----
    const row = (p, status) => ({ project_id: p.id, kind: C.kind, template_id: tpl.dbId || null, template_version: tpl.version || null, seller_id: p.seller_id || (p.seller && p.seller.id) || null,
      buyer_id: C.kind === 'sale' ? (C.buyer || p.buyer_id || null) : null, status,
      fields: { form: Object.fromEntries(CT_FORM_KEYS.map(k => [k, C[k]])), snapshot: res, tpl: tpl.id, sample: !!tpl.sample }, body: SZ.toText(res) });
    async function save(status = 'draft') {
      const p = proj(); if (!p) return toast('Előbb válassz projektet.');
      if (status !== 'draft') { if (tpl.sample) return toast('MINTA szövegből nem lehet véglegesíteni.'); if (res.missing.length) return toast('Hiányzó adat van: ' + res.missing.join(', ')); }
      const r = row(p, status);
      if (C.kind === 'sale' && status !== 'draft' && !r.buyer_id) return toast('Az adásvételihez vevő kell.');
      if (C.kind !== 'sale' && status !== 'draft' && !r.seller_id) return toast('A projekthez nincs eladó (tulajdonos) kötve.');
      const q = C.id ? await sb.from('contracts').update(r).eq('id', C.id).select().single() : await sb.from('contracts').insert(r).select().single();
      if (q.error) return toast('Nem sikerült: ' + q.error.message);
      await logEvent(p.id, 'contract', `Szerződés (${CT_KIND[C.kind]}): ${C.id ? (status === 'draft' ? 'piszkozat mentve' : 'véglegesítve') : 'piszkozat létrehozva'}`);
      C.id = q.data.id; C.status = q.data.status; if (status !== 'draft') C.snapshot = res;
      await loadContracts(); toast(status === 'draft' ? 'Piszkozat mentve' : 'Szerződés véglegesítve'); renderBody();
    }
    async function setStatus(status, text) {
      const patch = { status }; if (status === 'signed') patch.signed_at = new Date().toISOString();
      const q = await sb.from('contracts').update(patch).eq('id', C.id).select().single();
      if (q.error) return toast('Nem sikerült: ' + q.error.message);
      const p = proj(); if (p) await logEvent(p.id, 'contract', `Szerződés (${CT_KIND[C.kind]}): ${text}`);
      C.status = q.data.status; await loadContracts(); toast(text[0].toUpperCase() + text.slice(1)); renderBody();
    }
    async function del() {
      const q = await sb.from('contracts').update({ deleted: true }).eq('id', C.id);
      if (q.error) return toast('Nem sikerült: ' + q.error.message);
      const p = proj(); if (p) await logEvent(p.id, 'contract', `Szerződés (${CT_KIND[C.kind]}): piszkozat törölve`);
      S.ct = CT_EMPTY(); await loadContracts(); toast('Piszkozat törölve'); renderBody();
    }
    // kétlépéses megerősítés (a költségtörléshez hasonlóan)
    const two = (label, fn, cls = 'btn') => { const b = h('button', { class: cls, onclick: () => { if (b.dataset.arm) return fn(); b.dataset.arm = '1'; b.textContent = 'Biztosan?'; setTimeout(() => { if (b.isConnected) { delete b.dataset.arm; b.textContent = label; } }, 4000); } }, label); return b; };
    function drawActs() {
      const miss = res && res.missing ? res.missing.length : 0, fin = !ro && !!C.id, blockFinal = !tpl || tpl.sample || miss > 0;
      acts.replaceChildren(...[
        !ro ? h('button', { class: 'btn', disabled: !C.project, onclick: () => save('draft') }, C.id ? 'Piszkozat mentése' : 'Mentés piszkozatként') : null,
        fin ? h('button', { class: 'btn', disabled: blockFinal, title: blockFinal ? (tpl && tpl.sample ? 'MINTA szövegből nem lehet véglegesíteni' : 'Hiányzó adat van') : '', onclick: () => save('final') }, 'Véglegesítés') : null,
        C.status === 'final' ? two('Aláírva', () => setStatus('signed', 'aláírva')) : null,
        (C.status === 'final' || C.status === 'signed') ? two('Érvénytelenítés', () => setStatus('void', 'érvénytelenítve')) : null,
        fin && C.status === 'draft' ? two('Piszkozat törlése', del) : null].filter(Boolean));
    }
    const inp = (key, label, type = 'text', extra = {}) => h('div', { class: 'field' }, h('label', {}, label), h('input', { type, value: C[key] || '', autocomplete: 'off', disabled: ro, ...extra, oninput: e => { C[key] = e.target.value; upd(); } }));
    const projSel = h('select', { 'aria-label': 'Projekt', disabled: ro || !!C.id, onchange: e => { C.project = e.target.value; const p = proj(); C.price = p && p.list_price ? String(p.list_price) : ''; C.buyer = ''; renderBody(); } }, h('option', { value: '' }, 'Válassz projektet…'),
      [...S.projects].sort((a, b) => (a.status === 'closed') - (b.status === 'closed')).map(p => h('option', { value: p.id, selected: p.id === C.project }, `${(p.vehicle && p.vehicle.plate) || '–'} · ${carName(p)}${p.seller ? ' – ' + p.seller.name : ''}`)));
    const buyerSel = h('select', { 'aria-label': 'Vevő', disabled: ro, onchange: e => { C.buyer = e.target.value; upd(); } }, h('option', { value: '' }, 'Válassz vevőt…'),
      [...S.contacts].sort((a, b) => (b.kind === 'buyer') - (a.kind === 'buyer')).map(c => h('option', { value: c.id, selected: c.id === (C.buyer || (proj() && proj().buyer_id)) }, cName(c) + ' (' + KINDS[c.kind] + ')')));
    const paySel = h('select', { 'aria-label': 'Fizetési mód', disabled: ro, onchange: e => { C.payment = e.target.value; upd(); } }, ['Átutalás', 'Készpénz', 'Vegyes'].map(o => h('option', { value: o, selected: C.payment === o }, o)));
    const fld = (l, el) => h('div', { class: 'field' }, h('label', {}, l), el);
    const form = h('aside', { class: 'card cform' },
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Szerződés típusa' }, CT_KINDS.map(([k, l]) => h('button', { 'aria-pressed': C.kind === k, disabled: !!C.id, onclick: () => { C.kind = k; renderBody(); } }, l))),
      fld('Projekt (autó és tulajdonos)', projSel),
      C.kind === 'sale' ? fld('Vevő', buyerSel) : null,
      inp('price', C.kind === 'consignment' ? 'Minimális eladási ár (Ft)' : C.kind === 'sale' ? 'Vételár (Ft)' : 'Eladási ár (Ft)', 'text', { inputmode: 'numeric' }),
      C.kind === 'sale' ? h('div', { class: 'grid2' }, inp('deposit', 'Foglaló (Ft)', 'text', { inputmode: 'numeric' }), fld('Fizetési mód', paySel)) : null,
      C.kind === 'consignment' ? inp('commission', 'Jutalék (szabad szöveg)', 'text', { placeholder: 'pl. a szabály az A26-tól tisztázandó' }) : null,
      C.kind === 'settlement' ? h('div', { class: 'grid2' }, inp('commissionFt', 'Jutalék (Ft)', 'text', { inputmode: 'numeric' }), inp('costs', 'Levonandó költség (Ft)', 'text', { inputmode: 'numeric' })) : null,
      h('div', { class: 'grid2' }, inp('date', 'Dátum', 'date'), inp('place', 'Helyszín')),
      C.kind !== 'settlement' ? inp('note', 'Megjegyzés') : null,
      status, acts, h('button', { class: 'btn primary', style: 'justify-content:center', onclick: () => window.print() }, 'Nyomtatás / PDF'),
      h('small', { class: 'cnote' }, 'A böngésző nyomtatási ablakában „Mentés PDF-ként” is választható. A mentés piszkozatként történik; végleges csak jóváhagyott (nem MINTA) szövegből és hiánytalan adatokkal lehet.'));
    upd();
    return h('div', { class: 'csplit' }, form, paperBox);
  }

  // A `settings` tábla kulcsai: company (cégadatok), list.cost_types, list.lead_statuses. Hiányuknál a brand.js alapértéke él.
  async function loadSettings() {
    const r = await sb.from('settings').select('key, value');
    S.settings = Object.fromEntries((r.data || []).map(x => [x.key, x.value]));
    const ct = S.settings['list.cost_types'], ls = S.settings['list.lead_statuses'], rr = S.settings['list.return_reasons'];
    if (Array.isArray(rr) && rr.length) RETURN_REASONS = rr;
    if (Array.isArray(ct) && ct.length) COST_TYPES = ct;
    if (Array.isArray(ls) && ls.length) STATUSES = ls;
  }
  async function saveSetting(key, value) {
    const r = await sb.from('settings').upsert({ key, value });
    if (r.error) { toast('Nem sikerült: ' + r.error.message); return false; }
    S.settings[key] = value; await loadSettings(); toast('Mentve'); return true;
  }
  // az adminisztrációs függvény hívása (a hibaüzenet a válasz magyar szövege)
  async function callFn(name, body) {
    const r = await sb.functions.invoke(name, { body });
    if (!r.error) return r.data;
    let msg = r.error.message, hint = null;
    try { const j = await r.error.context.json(); if (j && j.error) msg = j.error; hint = j && j.hint; } catch (e) { /* nincs törzs */ }
    throw Object.assign(new Error(msg), { hint });
  }
  async function loadUsers() { S.usersErr = ''; try { S.users = (await callFn('felhasznalok', { action: 'list' })).users; } catch (e) { S.users = []; S.usersErr = /Failed to send|NetworkError|Failed to fetch|not found|404/i.test(e.message || '') ? 'NOFN' : e.message; } renderBody(); }
  const USER_STATUS = { active: ['ok', 'Aktív'], invited: ['part', 'Meghívva'], disabled: ['ask', 'Letiltva'] };
  const copyText = async t => { try { await navigator.clipboard.writeText(t); toast('A link a vágólapon van'); } catch (e) { window.prompt('Másold ki a linket:', t); } };
  async function userAct(u, action, okMsg) {
    try { const r = await callFn('felhasznalok', { action, user_id: u.id }); if (action === 'link') return copyText(r.url); toast(okMsg); await loadUsers(); }
    catch (e) { toast(e.message); }
  }
  function inviteDialog() {
    const f = { name: h('input', { autocomplete: 'off' }), email: h('input', { type: 'email', autocomplete: 'off' }),
      role: h('select', {}, h('option', { value: 'inspector' }, 'Felmérő'), h('option', { value: 'sales' }, 'Értékesítő'), h('option', { value: 'admin' }, 'Adminisztrátor'), h('option', { value: 'display' }, 'Kijelző (kivetítő)')) };
    const err = h('div', { class: 'err', role: 'alert' }), desc = h('small', { style: 'color:var(--ink-2)' });
    const DESC = { inspector: 'Az állapotfelmérő appot használja; az irodai felületen a projekteket és a készletet látja.', sales: 'Projektek, érdeklődők, készlet, okmányok, riportok; költséget és beállítást nem lát.', admin: 'Mindent lát és kezel, a felhasználókat és a beállításokat is.', display: 'Csak a kivetítőt látja (a falra), személyes adat és pénzügy nélkül. Külön, a falon maradó fiókhoz használd.' };
    desc.textContent = DESC.inspector; f.role.onchange = () => { desc.textContent = DESC[f.role.value]; };
    const send = h('button', { class: 'btn primary', type: 'button' }, 'Meghívó küldése');
    const dlg = h('dialog', {}, h('form', { class: 'dlg', method: 'dialog', onsubmit: e => e.preventDefault() }, h('h2', {}, 'Új felhasználó'),
      h('p', { style: 'margin:0 0 12px;color:var(--ink-2)' }, 'E-mailben kap egy linket, amivel maga állítja be a jelszavát. A link egyszer használható.'),
      h('div', { style: 'display:grid;gap:12px' }, h('div', { class: 'field' }, h('label', {}, 'Teljes név *'), f.name), h('div', { class: 'field' }, h('label', {}, 'E-mail-cím *'), f.email), h('div', { class: 'field' }, h('label', {}, 'Szerepkör'), f.role, desc)),
      err, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => dlg.close() }, 'Mégse'), send)));
    send.onclick = async () => {
      err.textContent = ''; if (!f.name.value.trim()) return (err.textContent = 'A név kötelező.'); if (!f.email.value.trim()) return (err.textContent = 'Az e-mail-cím kötelező.');
      send.disabled = true;
      try { await callFn('felhasznalok', { action: 'invite', name: f.name.value, email: f.email.value, role: f.role.value }); dlg.close(); toast('Meghívó elküldve: ' + f.email.value.trim()); await loadUsers(); }
      catch (e) { send.disabled = false; err.textContent = e.message + (e.hint === 'link' ? ' A felhasználó létrejött: a listában a „Link másolása” gombbal kézzel is elküldheted neki a belépést.' : ''); if (e.hint === 'link') loadUsers(); }
    };
    dlg.addEventListener('close', () => dlg.remove()); document.body.append(dlg); dlg.showModal(); f.name.focus();
  }
  // ---------- hasznaltauto.hu kitöltő (a Chrome-bővítmény letöltő / telepítő oldala) ----------
  // A csomag a repóban van (web/letoltes/, a `node tools/pack-extension.mjs` készíti az extension/ mappából; a bovitmeny.json a verziót és az SHA-256-ot adja).
  // A settings['hahu.extension'] = { url, version, note } (https) felülírhatja a letöltési címet (pl. Chrome Web Store, ha egyszer oda kerül).
  const hahuCfg = () => S.settings['hahu.extension'] || {};
  const httpsUrl = v => { try { const u = new URL(v); return u.protocol === 'https:' ? u.href : null; } catch (e) { return null; } };
  function loadHahuInfo() {
    if (S.hahuInfo !== undefined) return; S.hahuInfo = null;
    fetch('letoltes/bovitmeny.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => { S.hahuInfo = j; S.hahuDone = true; if (['hahu', 'settings'].includes(location.hash.slice(2) || defaultRoute())) renderBody(); }).catch(() => { S.hahuDone = true; if (['hahu', 'settings'].includes(location.hash.slice(2) || defaultRoute())) renderBody(); });
  }
  function hahuView() {
    loadHahuInfo();
    const c = hahuCfg(), info = S.hahuInfo, ext = httpsUrl(c.url || ''), url = ext || (info ? 'letoltes/' + info.file + '?v=' + info.version : null), ready = !!url, ver = c.version || (info && info.version) || '';
    const step = (t, d) => h('li', {}, h('b', {}, t), h('small', {}, d));
    return h('div', { class: 'rgrid' },
      h('div', { class: 'card', style: 'padding:20px;display:grid;gap:14px;align-content:start' },
        h('div', { style: 'display:flex;gap:10px;align-items:center;flex-wrap:wrap' }, h('h3', { style: 'margin:0' }, 'Hirdetés kitöltése a hasznaltauto.hu-n'), h('span', { class: 'pill ' + (ready ? 'part' : 'plan') }, ready ? 'Béta' : 'Nem elérhető')),
        h('p', { style: 'margin:0;color:var(--ink-2);line-height:1.5' }, 'A Chrome-bővítmény a VehicleBuddyból kitölti a hasznaltauto.hu hirdetésfeladó űrlapját: az autó adatait, a felszereltséget (az extrák bepipálását), a leírást, a vételárat és a gumikat. Nem küld el semmit magától: a hirdetést te nézed át és adod fel. A telefonszámhoz, a hitelhez és az akciós árhoz nem nyúl.'),
        h('div', { style: 'display:flex;gap:10px;align-items:center;flex-wrap:wrap' },
          ready ? h('a', { class: 'btn primary', href: url, download: ext ? null : info.file, target: ext ? '_blank' : null, rel: 'noopener noreferrer' }, ico('download'), 'Bővítmény letöltése' + (ver ? ' (' + ver + ')' : ''))
            : h('button', { class: 'btn', disabled: true, 'aria-disabled': 'true' }, ico('download'), 'Bővítmény letöltése'),
          !ready ? h('small', { style: 'color:var(--ink-2)' }, S.hahuDone ? 'A letöltési csomag most nem érhető el.' : 'Betöltés…') : null),
        ready && info && !ext ? h('div', { class: 'dragtile', draggable: 'true', title: 'Húzd a Chrome bővítmények oldalára (chrome://extensions)',
          ondragstart: e => { e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('DownloadURL', 'application/zip:' + info.file + ':' + new URL(url, location.href).href); } },
          ico('download'), h('div', {}, h('b', {}, 'Húzd át a Chrome-ba'), h('small', {}, 'A chrome://extensions oldalon (Fejlesztői mód bekapcsolva) ejtsd a csempét az oldalra: a Chrome telepíti. Ha nem megy, használd a letöltést és az alábbi lépéseket.'))) : null,
        ready && info && !ext ? h('small', { style: 'color:var(--ink-2);overflow-wrap:anywhere' }, `${(info.size / 1024).toFixed(0)} kB · SHA-256: ${info.sha256}`) : null,
        h('p', { style: 'margin:0;padding:10px 12px;border-radius:var(--r-sm);background:var(--st-part-bg);color:var(--st-part-fg);line-height:1.45' }, h('b', {}, 'Béta: '), 'a valódi hasznaltauto.hu oldalon még nem próbáltuk. Az első használatkor nézd át az összes kitöltött mezőt, mielőtt feladod a hirdetést, és jelezd, ha valami eltér.'),
        c.note ? h('p', { style: 'margin:0;padding:10px 12px;border-radius:var(--r-sm);background:var(--surface-2)' }, c.note) : null),
      h('div', { class: 'card', style: 'padding:20px;display:grid;gap:12px;align-content:start' },
        h('h3', { style: 'margin:0' }, 'Telepítés (Chrome, számítógépen)'),
        h('ol', { class: 'hahu-steps' },
          step('Töltsd le és csomagold ki', 'A „Bővítmény letöltése” gombbal. Csomagold ki egy állandó mappába (pl. Dokumentumok/VehicleBuddy-bovitmeny): ha a mappát később törlöd vagy áthelyezed, a bővítmény leáll.'),
          step('Nyisd meg a bővítmények oldalát', 'A Chrome címsorába írd: chrome://extensions, majd kapcsold be a „Fejlesztői mód” kapcsolót (jobb felül).'),
          step('Töltsd be', 'Kattints a „Kicsomagolt bővítmény betöltése” gombra, és válaszd ki a kicsomagolt mappát (amiben a manifest.json van). Érdemes kitűzni az eszköztárra (puzzle ikon → tű).'),
          step('Lépj be', 'A bővítmény ikonjára kattintva ugyanazzal az e-mail-címmel és jelszóval jelentkezz be, mint a VehicleBuddyba. A munkamenet csak a böngésző futásáig él.'),
          step('Használat', 'Nyisd meg a hasznaltauto.hu adminban a személyautó felvétele oldalt, a bővítmény ikonjával keresd meg és jelöld ki az autót, majd „Kitöltés”. Ellenőrizd a mezőket, és te add fel a hirdetést.')),
        h('small', { style: 'color:var(--ink-2)' }, 'Új verziónál ugyanígy tölts le és csomagolj ki a régi helyére, majd a bővítmények oldalán nyomd meg az újratöltés gombot. Személyes adat (név, okmány) nem kerül a hirdetésbe.')));
  }

  // ---------- Szerződéssablonok (admin): verziózott szövegek a `templates` táblában ----------
  // Minden mentés ÚJ verzió (a régi sor megmarad, inaktívvá válik); a már mentett szerződések a saját példányukat őrzik, ezért nem változnak.
  async function loadTplAll() {
    S.tplLoading = true;
    const r = await sb.from('templates').select('*').eq('deleted', false).order('version', { ascending: false });
    S.tplAll = r.error ? [] : r.data || []; S.tplLoading = false;
    if (r.error) toast('A sablonok nem tölthetők be: ' + r.error.message);
    if (location.hash.slice(2) === 'settings') renderBody();
  }
  function tplCardEl(card) {
    const kinds = CT_KINDS.map(([k, l]) => {
      const vs = (S.tplAll || []).filter(t => t.kind === k), act = vs.find(t => t.active) || null;
      return h('div', { class: 'tpl-row' },
        h('div', { style: 'min-width:0' }, h('b', {}, l + ' szerződés'), h('small', { style: 'display:block;color:var(--ink-2)' }, act ? `Aktív: ${act.name} · ${act.version}. verzió · ${fmtDT(act.created_at)}` : 'Nincs adatbázisbeli sablon: a MINTA szöveg él, abból nem lehet véglegesíteni.')),
        act ? h('span', { class: 'pill ' + (act.fields && act.fields.sample ? 'part' : 'ok') }, act.fields && act.fields.sample ? 'MINTA' : 'Jóváhagyott') : h('span', { class: 'pill plan' }, 'MINTA (fájl)'),
        h('button', { class: 'btn sm', onclick: () => tplDialog(k, act) }, act ? 'Új verzió' : 'Létrehozás'),
        vs.length > 1 ? h('details', { class: 'tpl-vers' }, h('summary', {}, vs.length + ' verzió'), h('ul', {}, vs.map(v => h('li', {}, `${v.version}. verzió · ${fmtDT(v.created_at)}${v.active ? ' · aktív' : ''}${v.fields && v.fields.sample ? ' · MINTA' : ''} `, h('button', { class: 'btn sm', onclick: () => tplDialog(k, v) }, 'Megnyitás szerkesztőben'))))) : null);
    });
    return card('Szerződéssablonok', 'Az Auto26 jóváhagyott szövege ide kerül. Minden mentés új verzió; a már mentett szerződések nem változnak. Jóváhagyottnak jelölt sablonból lehet véglegesíteni.',
      S.tplAll == null ? skelRows(3, 40) : h('div', { class: 'tpl-list' }, kinds));
  }
  function tplDialog(kind, from) {
    const SZ = window.Szerzodes, fileTpl = ((window.VB_CONTRACTS || {}).templates || []).find(t => t.kind === kind);
    const body0 = from ? from.body : fileTpl ? SZ.toBody(fileTpl.blocks) : '';
    const name = h('input', { value: from ? from.name : (fileTpl ? fileTpl.title : CT_KIND[kind] + ' szerződés'), autocomplete: 'off' });
    const ta = h('textarea', { class: 'tpl-ta', rows: 14, spellcheck: false, 'aria-label': 'Sablon szövege' }); ta.value = body0;
    const approved = h('input', { type: 'checkbox', checked: !!(from && !(from.fields && from.fields.sample)) });
    const ins = h('select', { 'aria-label': 'Mező beszúrása', onchange: e => { const k = e.target.value; if (!k) return; const a = ta.selectionStart, b = ta.selectionEnd; ta.setRangeText('{{' + k + '}}', a, b, 'end'); e.target.value = ''; ta.focus(); upd(); } },
      h('option', { value: '' }, 'Mező beszúrása…'), Object.entries(SZ.LABELS).map(([k, l]) => h('option', { value: k }, l)));
    // az előnézet kitalált adatokkal tölt: ami így is hiányzik, az ismeretlen mező (sablonhiba)
    const demo = Object.fromEntries(Object.keys(SZ.LABELS).filter(k => !SZ.MANUAL.has(k)).map(k => [k, k.startsWith('deal.price') ? 'példa' : '[' + SZ.LABELS[k] + ']']));
    Object.assign(demo, { 'deal.price': '3 450 000 Ft', 'deal.price_words': 'hárommillió-négyszázötvenezer forint', 'deal.date': '2026. december 16.', 'deal.place': 'Budapest', 'seller.name': 'Minta Mária', 'buyer.name': 'Próba Péter', 'car.make': 'Teszt', 'car.model': 'Egy', 'car.plate': 'TST-001' });
    const prev = h('div', { class: 'paper-wrap tpl-prev' }), chk = h('div', { class: 'tpl-chk', role: 'status' }), err = h('div', { class: 'err', role: 'alert' });
    let blocks = [];
    const upd = () => {
      blocks = SZ.parseBody(ta.value);
      const unknown = SZ.keysIn(ta.value).filter(k => !(k in SZ.LABELS));
      prev.replaceChildren(ctPaperEl(SZ.render({ title: name.value || 'Cím', sample: !approved.checked, blocks }, demo)));
      const warn = [];
      if (unknown.length) warn.push('Ismeretlen mező: ' + unknown.map(k => '{{' + k + '}}').join(', '));
      if (!blocks.some(b => b.sig)) warn.push('Nincs aláírássor (`---aláírás: Bal | Jobb`).');
      if (!blocks.length) warn.push('A sablon üres.');
      chk.replaceChildren(...[h('span', { class: 'pill ' + (warn.length ? 'ask' : 'ok') }, warn.length ? warn.length + ' figyelmeztetés' : 'Rendben'), warn.length ? h('ul', { class: 'cmiss' }, warn.map(w => h('li', {}, w))) : null].filter(Boolean));
      return unknown;
    };
    ta.addEventListener('input', upd); name.addEventListener('input', upd); approved.addEventListener('change', upd);
    const save = h('button', { class: 'btn primary', type: 'button' }, 'Mentés új verzióként');
    save.onclick = async () => {
      err.textContent = '';
      if (!name.value.trim()) return (err.textContent = 'A név kötelező.');
      if (!ta.value.trim() || !blocks.length) return (err.textContent = 'A szöveg nem lehet üres.');
      const unknown = upd(); if (unknown.length) return (err.textContent = 'Ismeretlen mező van a szövegben, javítsd: ' + unknown.join(', '));
      save.disabled = true;
      const all = (S.tplAll || []).filter(t => t.kind === kind), ver = all.reduce((m, t) => Math.max(m, t.version), 0) + 1;
      const ins2 = await sb.from('templates').insert({ kind, name: name.value.trim(), body: ta.value, fields: { sample: !approved.checked }, version: ver, active: true }).select().single();
      if (ins2.error) { save.disabled = false; return (err.textContent = 'Nem sikerült: ' + ins2.error.message); }
      for (const t of all.filter(t => t.active)) { const r = await sb.from('templates').update({ active: false }).eq('id', t.id); if (r.error) toast('A régi verzió nem kapcsolódott ki: ' + r.error.message); }
      S.cts = null; await loadTplAll(); dlg.close(); toast(`Mentve: ${ver}. verzió` + (approved.checked ? ' (jóváhagyott)' : ' (MINTA)'));
    };
    const dlg = h('dialog', { class: 'dlg-wide' }, h('form', { class: 'dlg', method: 'dialog', onsubmit: e => e.preventDefault() }, h('h2', {}, CT_KIND[kind] + ' szerződés sablonja'),
      h('p', { style: 'margin:0 0 12px;color:var(--ink-2)' }, 'Üres sor = új bekezdés; „# cím” = címsor; „- pont” = felsorolás; „---aláírás: Bal | Jobb” = aláírássor; {{mező}} = kitöltött adat. A lakcím, okmányszám stb. mezők pontozott vonalat kapnak.'),
      h('div', { class: 'tpl-grid' },
        h('div', { style: 'display:grid;gap:10px;align-content:start;min-width:0' }, h('div', { class: 'field' }, h('label', {}, 'Név'), name), h('div', { class: 'field' }, h('label', {}, 'Szöveg'), ta), h('div', { class: 'field' }, ins),
          h('label', { class: 'tpl-appr' }, approved, h('span', {}, 'Jóváhagyott szöveg: az Auto26 elfogadta, ebből már lehet véglegesíteni. Kikapcsolva MINTA marad.')), chk),
        prev),
      err, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => dlg.close() }, 'Mégse'), save)));
    dlg.addEventListener('close', () => dlg.remove()); document.body.append(dlg); upd(); dlg.showModal(); ta.focus();
  }
  const lines = t => [...new Set(t.split('\n').map(x => x.trim()).filter(Boolean))];
  // Listaszerkesztő: soronként egy mező, Enter = új sor alá, üres sorban Backspace = törlés, ↑ / × gombok, + gomb; a végén opcionális zárolt tétel („Egyéb”)
  function listEditor(items, { label, fixedLast } = {}) {
    const box = h('div', { class: 'le', role: 'group', 'aria-label': label || 'Lista' }), rows = h('div', { class: 'le-rows' });
    const add = (v = '', at = null, focus = false) => {
      const inp = h('input', { value: v, autocomplete: 'off', 'aria-label': (label || 'Tétel') + ' tétele', placeholder: 'Új tétel' });
      const row = h('div', { class: 'le-row' }, inp,
        h('button', { class: 'icon-btn', type: 'button', title: 'Feljebb', 'aria-label': 'Feljebb', onclick: () => { const pr = row.previousElementSibling; if (pr) rows.insertBefore(row, pr); inp.focus(); } }, ico('up')),
        h('button', { class: 'icon-btn', type: 'button', title: 'Törlés', 'aria-label': 'Tétel törlése', onclick: () => { const nx = row.nextElementSibling || row.previousElementSibling; row.remove(); if (nx) nx.querySelector('input').focus(); } }, ico('x')));
      inp.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); if (inp.value.trim()) add('', row, true); }
        else if (e.key === 'Backspace' && !inp.value) { const pr = row.previousElementSibling; if (pr) { e.preventDefault(); row.remove(); pr.querySelector('input').focus(); } }
      });
      if (at) at.after(row); else rows.append(row);
      if (focus) inp.focus();
    };
    items.forEach(v => add(v));
    box.append(rows, h('div', { class: 'le-foot' }, h('button', { class: 'btn sm', type: 'button', onclick: () => add('', rows.lastElementChild, true) }, ico('plus'), 'Új tétel'),
      fixedLast ? h('small', {}, `Az „${fixedLast}” mindig a lista végén marad.`) : null));
    return { el: box, value: () => [...new Set([...rows.querySelectorAll('input')].map(i => i.value.trim()).filter(Boolean))] };
  }
  // Harmonika a Beállításokban: natív <details>, a nyitott szakaszok megmaradnak (localStorage['vb-acc'])
  const accOpen = () => loadJ('vb-acc', ['felhasznalok-es-szerepkorok']);
  const accId = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  function accordion(title, hint, ...kids) {
    const id = accId(title);
    const d = h('details', { class: 'acc', 'data-acc': id }, h('summary', {}, h('span', { class: 'acc-t' }, title), h('span', { class: 'acc-meta' }), ico('chev')),
      h('div', { class: 'acc-b' }, hint ? h('p', { class: 'acc-hint' }, hint) : null, ...kids));
    if (accOpen().includes(id)) d.open = true;
    d.addEventListener('toggle', () => { const cur = accOpen().filter(x => x !== id); if (d.open) cur.push(id); localStorage.setItem('vb-acc', JSON.stringify(cur)); });
    return d;
  }
  const accMeta = (d, t) => { d.querySelector('.acc-meta').textContent = t || ''; return d; };
  const ROLE_NAME = { admin: 'Adminisztrátor', sales: 'Értékesítő', inspector: 'Felmérő', display: 'Kijelző (kivetítő)' };
  async function setRole(u, role) {
    if (u.id === S.user.id) return toast('A saját szerepkörödet nem módosíthatod (nehogy kizárd magad).');
    const r = await sb.from('profiles').update({ role }).eq('user_id', u.id);
    if (r.error) return toast('Nem sikerült: ' + r.error.message);
    u.role = role; toast('Szerepkör mentve: ' + (u.name || u.email) + ' → ' + ROLE_NAME[role]); renderBody();
  }
  function settingsView() {
    if (!isAdmin()) return noAccess('A beállításokat csak az adminisztrátor éri el.');
    const card = accordion;   // a Beállítások szakaszai harmonikák
    const fld = (l, el) => h('div', { class: 'field' }, h('label', {}, l), el);
    // felhasználók
    if (S.users == null && !S.usersErr) loadUsers();
    if (S.tplAll == null && !S.tplLoading) loadTplAll();
    const users = (S.users || []).slice().sort((a, b) => (a.name || a.email || '').localeCompare(b.name || b.email || '', 'hu'));
    const usersCard = card('Felhasználók és szerepkörök', 'Az új felhasználó e-mailben kap linket, amivel maga állítja be a jelszavát. A szerepkört itt bármikor módosíthatod.',
      h('div', { style: 'display:flex;justify-content:flex-end' }, h('button', { class: 'btn primary', onclick: inviteDialog }, ico('plus'), 'Új felhasználó')),
      S.usersErr ? h('div', { class: 'err', role: 'alert', style: 'display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap' },
        h('span', {}, S.usersErr === 'NOFN' ? 'A felhasználókezelő szolgáltatás nem érhető el (még nincs telepítve, vagy nincs hálózat). Addig az új felhasználót a Supabase Dashboardon lehet felvenni.' : 'A felhasználók listája nem tölthető be: ' + S.usersErr),
        h('button', { class: 'btn sm', onclick: () => { S.users = null; S.usersErr = ''; renderBody(); } }, 'Újra')) : S.users == null ? skelRows(4, 40) :
      h('div', { style: 'overflow-x:auto;min-width:0' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Felhasználó'), h('th', {}, 'Szerepkör'), h('th', {}, 'Állapot'), h('th', {}, ''))), h('tbody', {}, users.map(u => { const me = u.id === S.user.id, st = USER_STATUS[u.status] || ['plan', u.status];
        return h('tr', {},
          h('td', {}, h('b', {}, u.name || 'Névtelen'), h('small', {}, u.email + (me ? ' · Én' : ''))),
          h('td', {}, h('select', { 'aria-label': 'Szerepkör: ' + (u.name || u.email), disabled: me, onchange: e => { const v = e.target.value; if (v !== u.role) setRole(u, v); } }, Object.entries(ROLE_NAME).map(([k, l]) => h('option', { value: k, selected: k === u.role }, l)))),
          h('td', {}, h('span', { class: 'pill ' + st[0] }, st[1]), u.last_sign_in_at ? h('small', {}, 'utoljára: ' + fmtDT(u.last_sign_in_at)) : null),
          h('td', { style: 'text-align:right' }, me ? null : h('div', { class: 'row-btns' },
            u.status === 'invited' ? h('button', { class: 'btn sm', onclick: () => userAct(u, 'resend', 'Meghívó újraküldve') }, 'Újraküldés') : null,
            u.status !== 'disabled' ? h('button', { class: 'btn sm', title: 'Egyszer használható belépési link kézi továbbításra', onclick: () => userAct(u, 'link') }, 'Link másolása') : null,
            u.status === 'disabled' ? h('button', { class: 'btn sm', onclick: () => userAct(u, 'enable', 'Felhasználó engedélyezve') }, 'Engedélyezés') : h('button', { class: 'btn sm', onclick: () => userAct(u, 'disable', 'Felhasználó letiltva') }, 'Letiltás'))));
      })))));
    // cégadatok
    const co = S.settings.company || {};
    const cf = Object.fromEntries([['name', 'Cégnév'], ['address', 'Székhely'], ['tax_no', 'Adószám'], ['phone', 'Telefon'], ['email', 'E-mail']].map(([k, l]) => [k, h('input', { value: co[k] || '', autocomplete: 'off', 'aria-label': l })]));
    const coCard = card('Cégadatok', 'A szerződések és a számlák fejlécéhez használjuk majd.',
      h('div', { class: 'grid2' }, fld('Cégnév', cf.name), fld('Adószám', cf.tax_no)), fld('Székhely', cf.address), h('div', { class: 'grid2' }, fld('Telefon', cf.phone), fld('E-mail', cf.email)),
      h('div', { style: 'display:flex;justify-content:flex-end' }, h('button', { class: 'btn primary', onclick: () => saveSetting('company', Object.fromEntries(Object.entries(cf).map(([k, el]) => [k, el.value.trim()]))) }, 'Mentés')));
    // listák
    const ct = listEditor(COST_TYPES.filter(x => x !== 'Egyéb'), { label: 'Költségtípus', fixedLast: 'Egyéb' }), ls = listEditor(STATUSES, { label: 'Érdeklődő állapota' }), rr = listEditor(RETURN_REASONS, { label: 'Visszaadás oka' });
    const saveRow = (txt, fn) => h('div', { style: 'display:flex;justify-content:flex-end' }, h('button', { class: 'btn primary', onclick: fn }, txt));
    const listCard = card('Listák', 'Az új tétel Enterrel vagy a + gombbal adható hozzá, a ↑ gombbal rendezhető, a × törli. A már rögzített költségek és állapotok a lista módosítása után is megmaradnak.',
      h('div', { class: 'grid2', style: 'align-items:start;gap:24px' },
        h('div', { style: 'display:grid;gap:12px' }, h('div', { class: 'field' }, h('label', {}, 'Költségtípusok'), ct.el),
          saveRow('Költségtípusok mentése', () => { const v = ct.value(); if (!v.filter(x => x !== 'Egyéb').length) return toast('Legalább egy költségtípus kell.'); saveSetting('list.cost_types', [...v.filter(x => x !== 'Egyéb'), 'Egyéb']); })),
        h('div', { style: 'display:grid;gap:12px' }, h('div', { class: 'field' }, h('label', {}, 'Érdeklődők állapotai'), ls.el),
          saveRow('Állapotok mentése', () => { const v = ls.value(); if (!v.length) return toast('Legalább egy állapot kell.'); saveSetting('list.lead_statuses', v); })),
        h('div', { style: 'display:grid;gap:12px' }, h('div', { class: 'field' }, h('label', {}, 'Visszaadás okai'), rr.el),
          saveRow('Okok mentése', () => { const v = rr.value(); if (!v.length) return toast('Legalább egy ok kell.'); saveSetting('list.return_reasons', v); }))));
    // funkciókapcsolók
    const ocrOn = S.settings['feature.cloud_ocr'] === true;
    const featCard = card('Funkciókapcsolók', 'Adatvédelmi okból ezt nem itt, hanem a jogi egyeztetés után, a fejlesztőkkel kapcsoljuk.',
      h('div', { style: 'display:flex;align-items:center;gap:12px;justify-content:space-between' }, h('div', {}, h('b', {}, 'Felhős okmány-OCR'), h('small', { style: 'display:block;color:var(--ink-2)' }, 'Személyes adat külső szolgáltatóhoz nem megy, amíg ez ki van kapcsolva.')),
        h('span', { class: 'pill ' + (ocrOn ? 'ask' : 'ok') }, ocrOn ? 'Be' : 'Ki')));
    // hasznaltauto.hu bővítmény: letöltési hivatkozás (https), verzió, megjegyzés
    const hx = hahuCfg(), hu = h('input', { value: hx.url || '', autocomplete: 'off', placeholder: 'https://…', 'aria-label': 'Letöltési hivatkozás' }), hv = h('input', { value: hx.version || '', autocomplete: 'off', placeholder: 'pl. 0.1', 'aria-label': 'Verzió' }), hn = h('textarea', { rows: 2, 'aria-label': 'Megjegyzés' }, hx.note || '');
    const hahuCard = card('hasznaltauto.hu bővítmény', 'Letöltés és telepítés a Chrome-ba. A csomagot az irodai felület szolgálja ki; a lenti haladó beállítással másik hivatkozás is megadható.',
      hahuView(),
      h('details', { class: 'tpl-vers', style: 'margin-top:4px' }, h('summary', {}, 'Haladó: másik letöltési hivatkozás'),
        h('div', { style: 'display:grid;gap:12px;margin-top:10px' }, fld('Letöltési hivatkozás (https; üresen a beépített csomag)', hu), h('div', { class: 'grid2' }, fld('Verzió', hv), fld('Megjegyzés a felhasználóknak', hn)),
          saveRow('Mentés', () => { const raw = hu.value.trim(), ok = !raw || httpsUrl(raw); if (!ok) return toast('A hivatkozásnak https:// címnek kell lennie.');
            saveSetting('hahu.extension', raw ? { url: ok, version: hv.value.trim(), note: hn.value.trim() } : {}); }))));
    const themeCard = card('Megjelenés', 'A téma ezen az eszközön érvényes (a böngészőben tárolódik).', themeControl());
    // hirdetésleírás: az Auto26 záró blokkja (a hasznaltauto.hu „Leírás” mezőjébe kerülő szöveg végére); az app olvassa (settings['listing.description'])
    const ld = S.settings['listing.description'] || window.LEIRAS_DEFAULT || {};
    const lt = h('textarea', { rows: 14, spellcheck: 'false', 'aria-label': 'Záró blokk', style: 'width:100%;min-height:240px' }, ld.tail || ''),
      li = h('input', { type: 'checkbox', checked: ld.ids !== false }), lw = h('div', { class: 'err', role: 'status', hidden: true });
    const lint = () => { const w = [...new Set(window.Leiras.lint(lt.value).map(x => x.word.toLowerCase()))]; lw.hidden = !w.length; lw.textContent = w.length ? 'A hasznaltauto.hu nem engedi az ár / költség jellegű kifejezéseket a leírásban: ' + w.join(', ') : ''; };
    lt.addEventListener('input', lint); lint();
    const descCard = card('Hirdetésleírás', 'A hasznaltauto.hu leírásának záró blokkja (készlet, jogi szöveg, értékelés, nyitvatartás). Az app a felmérés adataiból összerakott rész után fűzi hozzá. A hasznaltauto.hu nem engedi az ár / költség jellegű kifejezéseket.',
      fld('Záró blokk', lt), h('label', { class: 'fcheck', style: 'display:flex;gap:8px;align-items:center' }, li, 'A rendszám és az alvázszám bekerül a leírásba („Leinformálható előélet”)'), lw,
      h('div', { style: 'display:flex;justify-content:flex-end;gap:8px' },
        h('button', { class: 'btn', onclick: () => { const d = window.LEIRAS_DEFAULT || {}; lt.value = d.tail || ''; li.checked = d.ids !== false; lint(); toast('Alapérték betöltve, mentsd el'); } }, 'Alapérték'),
        h('button', { class: 'btn primary', onclick: () => saveSetting('listing.description', { tail: lt.value.trim(), ids: li.checked }) }, 'Mentés')));
    const tplCard = tplCardEl(card);
    accMeta(usersCard, S.users ? S.users.length + ' felhasználó' : ''); accMeta(coCard, co.name || 'nincs kitöltve'); accMeta(listCard, COST_TYPES.length - 1 + ' költségtípus · ' + STATUSES.length + ' állapot');
    accMeta(tplCard, S.tplAll ? CT_KINDS.filter(([k]) => S.tplAll.some(t => t.kind === k && t.active)).length + ' / ' + CT_KINDS.length + ' adatbázisban' : ''); accMeta(hahuCard, S.hahuInfo ? S.hahuInfo.version + ' · béta' : ''); accMeta(themeCard, (THEMES.find(([k]) => k === themeGet()) || THEMES[0])[1]);
    accMeta(featCard, ocrOn ? 'felhős OCR: be' : 'felhős OCR: ki'); accMeta(descCard, '');
    return h('div', { class: 'acc-list' }, usersCard, coCard, listCard, tplCard, descCard, hahuCard, themeCard, featCard);
  }

  // ---------- Riportok ----------
  // Csak a már meglévő adatból számol (projects, contacts, costs); az elutasítási ok és az árrés riportja a megfelelő adatbevitel után jön.
  const PERIODS = [[30, '30 nap'], [90, '90 nap'], [365, '1 év'], [0, 'Mind']];
  async function loadReportCosts() {
    S.rcosts = [];
    if (!isAdmin()) return;
    const r = await sb.from('costs').select('type, amount, incurred_on').eq('deleted', false);
    S.rcosts = r.data || []; renderBody();
  }
  const inPeriod = (iso, days) => !days || (iso && Date.now() - new Date(iso).getTime() <= days * dayMs);
  // CSV-injekció ellen: a képletnek látszó cella (= + - @ tab, CR) elé aposztróf kerül, hogy az Excel/Numbers ne futtassa; a tiszta szám (pl. -5) marad
  const csvCell = v => { v = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(v) && !/^-?\d+([.,]\d+)?$/.test(v)) v = "'" + v; return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  function exportProjectsCsv() {
    // személyes adat (név, telefon) nincs benne: csak az autó és a folyamat adatai
    const rows = [['Autó', 'Rendszám', 'Évjárat', 'Szakasz', 'Állapot', 'Bizomány kezdete', 'Bizomány lejárata', 'Induló ár (Ft)', 'Listaár (Ft)', 'Vállalt idő (nap)', 'Lezárva', 'Visszaadás oka', 'Ki döntött a visszaadásról']].concat((S.projects || []).map(p => [carName(p), p.vehicle && p.vehicle.plate, p.vehicle && p.vehicle.year, STAGE_NAME[p.stage], p.status, p.consignment_start, p.consignment_until, p.start_price, p.list_price, p.consignment_days, p.closed_at ? p.closed_at.slice(0, 10) : '', p.return_reason, p.return_by === 'seller' ? 'eladó' : p.return_by === 'auto26' ? 'iroda' : '']));
    const blob = new Blob(['﻿' + rows.map(r => r.map(csvCell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = h('a', { href: URL.createObjectURL(blob), download: 'projektek-' + new Date().toISOString().slice(0, 10) + '.csv' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function barList(items, fmt = String) {
    const max = Math.max(1, ...items.map(i => i[1]));
    if (!items.length || items.every(i => !i[1])) return h('p', { style: 'margin:0;color:var(--ink-2)' }, 'Nincs adat ebben az időszakban.');
    return h('div', { class: 'bars' }, items.map(([l, v, sub, tone]) => h('div', { class: 'bar' + (tone ? ' ' + tone : '') }, h('span', { class: 'bl' }, l), h('div', { class: 'bt', role: 'img', 'aria-label': `${l}: ${fmt(v)}` }, h('i', { style: `width:${Math.max(v ? 2 : 0, v / max * 100)}%` })), h('b', {}, fmt(v)), sub ? h('small', {}, sub) : null)));
  }
  // ---- Riportok: szűrők (időszak, felelős, márka) az egész oldalt szűrik; a diagramok a `charts.js` (window.VBC) elemei ----
  const lymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const soldEnd = p => p.stage === 'closed' && p.status !== 'returned' && p.status !== 'cancelled' ? (p.sold_at || p.closed_at) : null;
  const soldDays = p => { const e = soldEnd(p); return e ? Math.max(0, Math.round((new Date(e) - new Date(p.consignment_start ? p.consignment_start + 'T00:00:00' : p.created_at)) / dayMs)) : null; };
  const median = a => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const tally = (list, key) => Object.entries(list.reduce((m, x) => { const k = key(x); m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  // a lista felső N eleme + „Egyéb”; a színt a sorrend (a bejegyzés neve) adja, nem a rang: a szín az entitáshoz kötött
  const topN = (pairs, n) => pairs.length <= n ? pairs : [...pairs.slice(0, n - 1), ['Egyéb', pairs.slice(n - 1).reduce((a, b) => a + b[1], 0)]];
  function reportsView() {
    if (!canWrite()) return noAccess('A riportok az értékesítők és az adminisztrátorok számára érhetők el.');
    if (S.projects == null) return skelView();
    if (S.error) return errCard();
    if (S.rcosts == null) loadReportCosts();
    if (!window.VBC) return skelView();
    const d = S.rperiod, V = window.VBC, ALL = S.projects.filter(p => !p.deleted);
    // --- szűrők ---
    const owners = [...new Set(ALL.map(p => p.owner_id).filter(Boolean))].map(id => [id, (S.profiles[id] || {}).name || 'Ismeretlen']).sort((a, b) => a[1].localeCompare(b[1], 'hu'));
    const makes = [...new Set(ALL.map(p => p.vehicle && p.vehicle.make).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'hu'));
    if (S.rowner && !owners.some(o => o[0] === S.rowner)) S.rowner = '';
    if (S.rmake && !makes.includes(S.rmake)) S.rmake = '';
    const P = ALL.filter(p => (!S.rowner || p.owner_id === S.rowner) && (!S.rmake || (p.vehicle && p.vehicle.make) === S.rmake));
    const sel = (label, val, opts, set) => h('label', { class: 'rfilter' }, h('span', {}, label), h('select', { onchange: e => { set(e.target.value); renderBody(); } }, opts.map(([v, l]) => h('option', { value: v, selected: v === val }, l))));
    const filters = h('div', { class: 'rbar' },
      h('div', { class: 'chips' }, PERIODS.map(([v, l]) => h('button', { class: 'chip', 'aria-pressed': S.rperiod === v, onclick: () => { S.rperiod = v; renderBody(); } }, l))),
      sel('Felelős', S.rowner, [['', 'Mindenki'], ...owners], v => { S.rowner = v; }),
      sel('Márka', S.rmake, [['', 'Minden márka'], ...makes.map(m => [m, m])], v => { S.rmake = v; }),
      sel('Idősor', S.rgran, [['auto', 'Automatikus'], ['week', 'Hetente'], ['month', 'Havonta']], v => { S.rgran = v; }),
      S.rowner || S.rmake ? h('button', { class: 'btn sm', onclick: () => { S.rowner = S.rmake = ''; renderBody(); } }, 'Szűrők törlése') : null,
      h('div', { class: 'grow' }), h('button', { class: 'btn sm', onclick: exportProjectsCsv }, 'Projektek exportja (CSV)'));

    // --- alapmennyiségek ---
    const active = P.filter(p => p.status === 'active'), stock = active.filter(p => STOCK_STAGES.includes(p.stage));
    const sold = P.filter(p => soldEnd(p) && inPeriod(soldEnd(p), d));
    const returned = P.filter(p => p.status === 'returned' && inPeriod(p.returned_at || p.closed_at, d));
    const cancelled = P.filter(p => p.status === 'cancelled' && p.closed_at && inPeriod(p.closed_at, d));
    const times = sold.map(soldDays).filter(x => x != null);
    const outcome = sold.length + returned.length + cancelled.length;
    const drops = P.map(priceDrop).filter(Boolean);
    const expired = active.filter(p => { const x = daysLeft(p); return x != null && x < 0; }).length;
    const stat = (label, value, hint, tone) => h('div', { class: 'card stat' + (tone ? ' ' + tone : '') }, h('small', {}, label), h('b', {}, value), hint ? h('small', {}, hint) : null);
    const cards = h('div', { class: 'stats stats5' },
      stat('Aktív projekt', String(active.length), `${stock.length} autó készleten`),
      stat('Eladva az időszakban', String(sold.length), times.length ? `átlag ${Math.round(avg(times))} nap, medián ${Math.round(median(times))} nap` : 'nincs eladott autó'),
      stat('Visszaadott', String(returned.length), outcome ? `a lezárások ${Math.round(100 * returned.length / outcome)}%-a` : 'nincs lezárás', returned.length && outcome && returned.length / outcome > .25 ? 'warn' : ''),
      stat('Árat csökkentett', String(P.filter(priceDrop).length), drops.length ? `átlag −${Math.round(avg(drops.map(x => x.pct)))}% az induló árhoz képest` : 'nincs árcsökkentés'),
      stat('Lejárt bizomány', String(expired), expired ? 'a határidő után még aktív' : 'nincs', expired ? 'bad' : ''));

    // --- idősor: új / eladva / visszaadva ---
    const cr = P.filter(p => inPeriod(p.created_at, d)).map(p => p.created_at);
    const dates = [...cr, ...sold.map(soldEnd), ...returned.map(p => p.returned_at || p.closed_at)].map(x => new Date(x).getTime());
    const t1 = new Date(), t0 = d ? new Date(Date.now() - d * dayMs) : new Date(Math.min(...(dates.length ? dates : [Date.now()])));
    const monthly = S.rgran === 'month' || (S.rgran !== 'week' && (t1 - t0) / dayMs > 150);
    const startOf = x => { const q = new Date(x); q.setHours(0, 0, 0, 0); if (monthly) q.setDate(1); else q.setDate(q.getDate() - ((q.getDay() + 6) % 7)); return q; };
    const keys = [], idx = {};
    for (let q = startOf(t0); q <= t1; monthly ? q.setMonth(q.getMonth() + 1) : q.setDate(q.getDate() + 7)) { idx[lymd(startOf(q))] = keys.length; keys.push(new Date(q)); }
    const series = (list, at) => { const v = keys.map(() => 0); list.forEach(x => { const i = idx[lymd(startOf(at(x)))]; if (i != null) v[i]++; }); return v; };
    const MON = ['jan', 'febr', 'márc', 'ápr', 'máj', 'jún', 'júl', 'aug', 'szept', 'okt', 'nov', 'dec'];
    const lab = q => monthly ? `${q.getFullYear()}. ${MON[q.getMonth()]}` : `${MON[q.getMonth()]}. ${q.getDate()}.`;
    const tl = { labels: keys.map(lab), series: [
      { name: 'Új projekt', color: 'var(--chart-1)', values: series(P.filter(p => inPeriod(p.created_at, d)), p => p.created_at) },
      { name: 'Eladva', color: 'var(--chart-3)', values: series(sold, soldEnd) },
      { name: 'Visszaadva', color: 'var(--chart-2)', values: series(returned, p => p.returned_at || p.closed_at) }] };

    // --- hisztogram: hány nap alatt keltek el ---
    const BW = S.rbin === 30 ? 30 : 15, NB = BW === 30 ? 6 : 8;
    const bins = Array.from({ length: NB }, (_, i) => ({ lo: i * BW, hi: (i + 1) * BW - 1, label: i === NB - 1 ? `${i * BW}+` : `${i * BW}–${(i + 1) * BW - 1}`, n: 0 }));
    times.forEach(t => bins[Math.min(NB - 1, Math.floor(t / BW))].n++);
    const med = median(times), medPos = med == null ? null : Math.min(NB, med / BW);
    const binSel = h('div', { class: 'seg', role: 'group', 'aria-label': 'Oszlopszélesség' }, [15, 30].map(w => h('button', { class: 'chip', 'aria-pressed': BW === w, onclick: () => { S.rbin = w; renderBody(); } }, w + ' nap')));

    // --- tölcsér, készlet állásidő, márkák ---
    const funnel = STAGES.map(([k, l]) => [l, k === 'closed' ? sold.length : active.filter(p => p.stage === k).length, '', k === 'closed' ? 'ok' : '']);
    const stuck = stock.filter(p => stockDays(p) > STALE_DAYS).length;
    const byMake = topN(tally(stock, p => (p.vehicle && p.vehicle.make) || 'Ismeretlen'), 8);
    const soldByMake = Object.entries(sold.reduce((m, p) => { const k = (p.vehicle && p.vehicle.make) || 'Ismeretlen', t = soldDays(p); (m[k] = m[k] || []).push(t); return m; }, {})).filter(([, v]) => v.length).map(([k, v]) => [k, Math.round(avg(v)), `${v.length} db`]).sort((a, b) => a[1] - b[1]).slice(0, 8);
    const dropBins = [[0, 5, '1–5%'], [5, 10, '6–10%'], [10, 20, '11–20%'], [20, 1e9, '20% fölött']].map(([lo, hi, l]) => [l, drops.filter(x => x.pct > lo && x.pct <= hi).length]);

    // --- kördiagramok ---
    const C = i => `var(--chart-${i})`;
    const outcomeD = [{ name: 'Eladva', value: sold.length, color: C(3) }, { name: 'Visszaadva', value: returned.length, color: C(2) }, { name: 'Lemondva', value: cancelled.length, color: C(8) }];
    const reasonD = topN(tally(returned, p => p.return_reason || 'Nincs megadva'), 6).map(([k, v], i) => ({ name: k, value: v, color: C(i + 1) }));
    const whoD = [{ name: 'Az eladó döntött', value: returned.filter(p => p.return_by === 'seller').length, color: C(1) }, { name: `${brand.name || 'Az iroda'} döntött`, value: returned.filter(p => p.return_by === 'auto26').length, color: C(4) }];
    const leads = (S.contacts || []).filter(c => inPeriod(c.created_at, d));
    const sourceD = topN(tally(leads, c => (c.source || '').trim() || 'nincs megadva'), 6).map(([k, v], i) => ({ name: k, value: v, color: C(i + 1) }));
    const byStatus = tally(leads.filter(c => c.kind === 'lead'), c => c.status || 'nincs állapot');

    const card = (title, hint, ...els) => h('div', { class: 'card rcard' }, h('div', {}, h('h3', {}, title), hint ? h('small', {}, hint) : null), ...els);
    const wide = (title, hint, ...els) => { const c = card(title, hint, ...els); c.classList.add('wide'); return c; };
    const grid = [
      wide('Új, eladott és visszaadott autók', `${monthly ? 'Havi' : 'Heti'} bontás; a kurzorral vagy a ←/→ gombbal olvasható le az érték.`,
        V.line({ labels: tl.labels, series: tl.series, ariaLabel: 'Új, eladott és visszaadott projektek az időben' }),
        V.table(['Időszak', ...tl.series.map(x => x.name)], tl.labels.map((l, i) => [l, ...tl.series.map(x => x.values[i])]))),
      card('Hány nap alatt keltek el?', times.length ? `${times.length} eladott autó; ${BW} napos oszlopok` : 'Még nincs eladott autó az időszakban.', h('div', { class: 'rtools' }, binSel),
        V.hist({ bins, median: medPos, medianLabel: med == null ? '' : `medián ${Math.round(med)} nap`, unit: 'nap', ariaLabel: 'Eladási idő hisztogramja' }),
        V.table(['Napok', 'Autó'], bins.map(b => [b.label, b.n]))),
      card('Mi lett a lezárt projektekkel?', `${outcome} lezárás az időszakban`, V.donut({ items: outcomeD, center: { value: String(outcome), label: 'lezárás' }, ariaLabel: 'Lezárások kimenete' })),
      card('Miért adtuk vissza?', returned.length ? `${returned.length} visszaadott autó` : 'Nincs visszaadott autó az időszakban.', V.donut({ items: reasonD, center: { value: String(returned.length), label: 'visszaadva' }, ariaLabel: 'Visszaadás okai' })),
      card('Ki döntött a visszaadásról?', 'Az eladó vagy az iroda.', V.donut({ items: whoD, center: { value: String(returned.length), label: 'visszaadva' }, ariaLabel: 'Ki döntött a visszaadásról' })),
      card('Árcsökkentés mértéke', `${drops.length} autónál csökkent az ár az induló árhoz képest`, barList(dropBins)),
      card('Szakaszok (tölcsér)', 'Az aktív projektek szakasz szerint; a Lezárás az időszakban eladottak.', barList(funnel)),
      card('Készlet állásideje', `${stuck} autó ${STALE_DAYS} napnál régebbi`, barList([['0–15 nap', 15], ['16–30 nap', 30], ['31–45 nap', 45], [`${STALE_DAYS}+ nap`, Infinity]].map(([l, hi], i, a) => [l, stock.filter(p => { const x = stockDays(p), lo = i ? a[i - 1][1] : -1; return x > lo && x <= hi; }).length, '', i === 3 ? 'bad' : i === 2 ? 'warn' : '']))),
      card('Készlet márka szerint', `${stock.length} autó készleten`, barList(byMake)),
      card('Eladási idő márka szerint', 'Átlag nap a bizomány kezdetétől, a leggyorsabb elöl.', barList(soldByMake.map(([k, v, sub]) => [k, v, sub]), v => v + ' nap')),
      card('Érdeklődők forrás szerint', `${leads.length} új ügyfél az időszakban (a felelős / márka szűrőtől független)`, V.donut({ items: sourceD, center: { value: String(leads.length), label: 'ügyfél' }, ariaLabel: 'Érdeklődők forrás szerint' })),
      card('Érdeklődők állapot szerint', 'Csak az érdeklődő típusúak.', barList(byStatus))];
    if (isAdmin()) {
      const costs = (S.rcosts || []).filter(c => !d || inPeriod(c.incurred_on + 'T00:00:00', d)), byType = Object.entries(costs.reduce((m, c) => { m[c.type] = (m[c.type] || 0) + Number(c.amount); return m; }, {})).sort((a, b) => b[1] - a[1]);
      grid.push(card('Felkészítési költség típus szerint', `Összesen ${money(costs.reduce((a, c) => a + Number(c.amount), 0))} (csak admin látja)`, S.rcosts == null ? skelRows(4, 18) : barList(byType, v => money(v))));
    }
    return h('div', {}, filters, cards, h('div', { class: 'rgrid' }, grid),
      h('p', { style: 'color:var(--ink-2);font-size:13px;margin-top:16px' }, 'Az árrés és a jutalék riportja akkor jön, amikor az adatbevitel (eladási ár, jutalék) elkészül.'));
  }

  // ---------- Okmányok (b-ocr): kép → kiolvasás a készüléken → ellenőrzés → mentés → a kép törlődik ----------
  // A kép csak a böngésző memóriájában él (objectURL), sehová nem töltődik fel; mentés, mégse vagy váltás után eldobódik.
  const D = { mode: 'car', file: null, url: '', project: '', contact: '', busy: '', msg: '', rows: null, fields: {}, scale: 1 };
  const loadScript = src => new Promise((ok, no) => { const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = () => no(new Error('Nem sikerült betölteni: ' + src)); document.head.append(el); });
  async function ensureOcr() {
    if (!window.MAKES) await loadScript('../makes.js');
    if (!window.Forgalmi) await loadScript('../ocr.js');
  }
  function docsReset(keepMode) {
    if (D.url) URL.revokeObjectURL(D.url);
    Object.assign(D, { file: null, url: '', busy: '', msg: '', rows: null, fields: {}, scale: 1, project: keepMode ? D.project : '', contact: keepMode ? D.contact : '' });
  }
  function docsPick(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) return toast('Csak képfájl (JPG, PNG) tölthető be.');
    if (D.url) URL.revokeObjectURL(D.url);
    Object.assign(D, { file, url: URL.createObjectURL(file), rows: null, msg: '', scale: 1 });
    renderBody();
  }
  const CAR_ROWS = [['vin', 'Alvázszám', 'vin'], ['plate', 'Rendszám', 'plate'], ['year', 'Évjárat (B mező)', 'year'], ['make', 'Gyártmány', 'make'], ['model', 'Típus', 'model'], ['ccm', 'Hengerűrtartalom', 'cc'], ['kw', 'Teljesítmény', 'kw'], ['fuel', 'Üzemanyag', 'fuel']];
  const carShow = (k, v) => k === 'year' ? String(v.y) : k === 'kw' ? v + ' kW' : k === 'ccm' ? v + ' cm³' : String(v);
  const carNow = (k, veh) => { const v = veh && veh[k === 'ccm' ? 'cc' : k]; return v == null || v === '' ? '' : k === 'kw' ? v + ' kW' : k === 'ccm' ? v + ' cm³' : String(v); };
  async function docsRead() {
    const p = S.projects.find(x => x.id === D.project);
    if (!p) return toast('Előbb válaszd ki az autót.');
    D.busy = 'Olvasóprogram betöltése…'; renderBody();
    try {
      await ensureOcr();
      const res = await Forgalmi.read(D.file, { onProgress: (m, f) => { D.busy = m + (f ? ` (${Math.round(f * 100)}%)` : '') + '…'; const el = $('.docs-busy'); if (el) el.textContent = D.busy; } });
      D.rows = CAR_ROWS.filter(([k]) => res.fields[k]).map(([k, label, col]) => {
        const r = res.fields[k], val = carShow(k, r.v), now = carNow(k, p.vehicle);
        return { k, label, col, r, val, now, same: now === val, on: (!now || now === val) && !r.unsure };
      });
      D.msg = D.rows.length ? '' : 'A képen nem sikerült felismerni a forgalmi mezőit. Próbálj élesebb, egyenesen fotózott képet vagy fénymásolatot.';
    } catch (e) { D.msg = 'Hiba az olvasáskor: ' + e.message; D.rows = null; }
    D.busy = ''; renderBody();
  }
  async function docsApplyCar() {
    const p = S.projects.find(x => x.id === D.project); if (!p || !p.vehicle) return;
    const patch = {};
    D.rows.filter(x => x.on && !x.same).forEach(x => { patch[x.col] = x.k === 'year' ? x.r.v.y : x.k === 'ccm' || x.k === 'kw' ? +x.r.v : x.r.v; });
    if (!Object.keys(patch).length) { toast('Nem változott semmi'); return docsReset(); }
    const r = await sb.from('vehicles').update(patch).eq('id', p.vehicle.id);
    if (r.error) return toast(/vehicles_vin|unique|duplicate/i.test(r.error.message) ? 'Ez az alvázszám már másik járműnél szerepel.' : 'Nem sikerült: ' + r.error.message);
    await logEvent(p.id, 'note', 'Forgalmiból frissítve: ' + Object.keys(patch).join(', '));
    toast(`${Object.keys(patch).length} mező mentve; a kép törölve`);
    docsReset(); await refresh(); 
  }
  async function docsSavePerson() {
    const c = (S.contacts || []).find(x => x.id === D.contact);
    if (!c) return toast('Előbb válaszd ki az ügyfelet.');
    const f = Object.fromEntries(DOC_FIELDS.map(([k]) => [k, (D.fields[k] || '').trim()]).filter(([, v]) => v));
    if (!Object.keys(f).length) return toast('Nincs kitöltött mező.');
    const r = await sb.rpc('save_contact_documents', { p_contact: c.id, p_fields: f });
    if (r.error) return toast('Nem sikerült: ' + r.error.message);
    toast('Okmányadat mentve (naplózva); a kép törölve');
    docsReset(); renderBody();
  }
  function docsView() {
    if (!canWrite()) return noAccess('Az okmányok az értékesítők és az adminisztrátorok számára érhetők el.');
    if (S.projects == null) return skelView();
    const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Okmány típusa', style: 'margin-bottom:16px;display:inline-flex' },
      h('button', { 'aria-pressed': D.mode === 'car', onclick: () => { if (D.mode !== 'car') { docsReset(); D.mode = 'car'; renderBody(); } } }, 'Forgalmi (autó)'),
      h('button', { 'aria-pressed': D.mode === 'person', onclick: () => { if (D.mode !== 'person') { docsReset(); D.mode = 'person'; renderBody(); } } }, 'Személyi / lakcímkártya (ügyfél)'));
    const fileIn = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: e => docsPick(e.target.files[0]) });
    const zone = D.url
      ? h('div', { class: 'docimg' }, h('div', { class: 'docimg-bar' }, h('button', { class: 'btn sm', onclick: () => { D.scale = Math.max(.5, D.scale - .25); renderBody(); } }, '−'), h('span', {}, Math.round(D.scale * 100) + '%'), h('button', { class: 'btn sm', onclick: () => { D.scale = Math.min(3, D.scale + .25); renderBody(); } }, '+'),
          h('div', { class: 'grow' }), h('button', { class: 'btn sm', onclick: () => { docsReset(true); renderBody(); } }, 'Kép eldobása')),
        h('div', { class: 'docimg-view' }, h('img', { src: D.url, alt: 'Az okmány képe', style: `width:${D.scale * 100}%` })))
      : h('div', { class: 'dropzone', tabindex: 0, role: 'button', 'aria-label': 'Kép kiválasztása',
          onclick: () => fileIn.click(), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileIn.click(); } },
          ondragover: e => { e.preventDefault(); e.currentTarget.classList.add('over'); }, ondragleave: e => e.currentTarget.classList.remove('over'),
          ondrop: e => { e.preventDefault(); docsPick(e.dataTransfer.files[0]); } },
        ico('scan'), h('b', {}, 'Húzd ide az okmány képét, vagy kattints'), h('small', {}, 'JPG vagy PNG, szkennelve vagy fotózva. A kép nem töltődik fel sehová.'));
    const left = h('div', { class: 'card', style: 'padding:16px;display:grid;gap:12px;align-content:start' }, h('h3', { style: 'font-size:14px' }, '1. Kép'), fileIn, zone);
    return h('div', {}, seg, h('div', { class: 'split2' }, left, D.mode === 'car' ? docsCar() : docsPerson()));
  }
  function docsCar() {
    const act = (S.projects || []).filter(p => p.status === 'active' && p.vehicle);
    const sel = h('select', { onchange: e => { D.project = e.target.value; D.rows = null; D.msg = ''; renderBody(); } }, h('option', { value: '' }, 'Válassz autót…'),
      act.map(p => h('option', { value: p.id, selected: p.id === D.project }, [carName(p), p.vehicle.plate].filter(Boolean).join(' · '))));
    const body = [h('div', { class: 'field' }, h('label', {}, 'Melyik autóhoz tartozik?'), sel)];
    if (D.busy) body.push(h('div', { class: 'docs-busy', role: 'status' }, D.busy), h('small', { style: 'color:var(--ink-2)' }, 'Első alkalommal letölti az olvasóprogramot (kb. 10 MB). A kép a gépedről nem megy ki.'));
    else if (D.rows) {
      body.push(h('p', { style: 'margin:0;color:var(--ink-2)' }, 'Vesd össze a forgalmival, főleg az alvázszámot karakterenként. Csak a bepipált mezők kerülnek az autóhoz.'));
      body.push(h('div', { class: 'ocr-rows2' }, D.rows.map(x => {
        const vc = x.k === 'vin' && typeof x.r.v === 'string' ? vinCheck(x.r.v) : null;
        const note = x.r.unsure ? ['ask', `Bizonytalan olvasat („${x.r.text || ''}”): csak akkor pipáld be, ha egyezik.`]
          : x.r.alt && x.r.alt !== x.r.v ? ['ask', 'Bizonytalan, másik olvasat: ' + carShow(x.k, x.r.alt)]
          : vc && vc.valid ? (vc.checkOk ? ['ok', 'Az ellenőrzőszám (9. karakter) stimmel.'] : vc.checkRequired ? ['ask', `Az ellenőrzőszám nem stimmel (${vc.expected} lenne): valószínű elolvasási hiba.`] : ['', 'Az ellenőrzőszám Európában nem kötelező: vesd össze a forgalmival.'])
          : vc && !vc.valid ? ['ask', 'Az alvázszám formátuma hibás.'] : null;
        return h('label', { class: 'ocrrow' }, h('input', { type: 'checkbox', checked: x.on, onchange: e => { x.on = e.target.checked; } }),
          h('span', { class: 'l' }, x.label), h('span', { class: 'v' }, x.val),
          x.same ? h('small', { class: 'ok' }, 'Már ez van beírva') : x.now ? h('small', {}, 'Jelenleg: ' + x.now) : null,
          note ? h('small', { class: note[0] }, note[1]) : null);
      })));
      body.push(h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: () => { docsReset(); renderBody(); } }, 'Mégse'), h('button', { class: 'btn primary', onclick: docsApplyCar }, 'Mentés az autóhoz')));
    } else {
      if (D.msg) body.push(h('div', { class: 'err', role: 'alert' }, D.msg));
      body.push(h('div', { class: 'actions' }, h('button', { class: 'btn primary', disabled: !D.url || !D.project, onclick: docsRead }, 'Kiolvasás')));
    }
    return h('div', { class: 'card', style: 'padding:16px;display:grid;gap:12px;align-content:start' }, h('h3', { style: 'font-size:14px' }, '2. Kiolvasás és ellenőrzés'), body);
  }
  function docsPerson() {
    if (S.contacts == null) return skelView();
    const sel = h('select', { onchange: e => { D.contact = e.target.value; D.fields = {}; renderBody(); } }, h('option', { value: '' }, 'Válassz ügyfelet…'),
      S.contacts.map(c => h('option', { value: c.id, selected: c.id === D.contact }, cName(c) + ' (' + KINDS[c.kind] + ')')));
    const inputs = DOC_FIELDS.map(([k, l, t]) => h('div', { class: 'field' }, h('label', {}, l), h('input', { type: t || 'text', value: D.fields[k] || '', autocomplete: 'off', oninput: e => { D.fields[k] = e.target.value; } })));
    return h('div', { class: 'card', style: 'padding:16px;display:grid;gap:12px;align-content:start' }, h('h3', { style: 'font-size:14px' }, '2. Adatok beírása a képről'),
      h('p', { style: 'margin:0;color:var(--ink-2)' }, 'A személyes okmányadat kiolvasása egyelőre kézzel történik: a kép mellett írd be az adatokat. A mentés naplózódik, a kép mentés után törlődik. Csak a kitöltött mezők íródnak; a meglévő adat nem nyílik meg.'),
      h('div', { class: 'field' }, h('label', {}, 'Melyik ügyfélhez tartozik?'), sel), D.contact ? [h('div', { class: 'grid2' }, inputs.slice(0, 2)), h('div', { class: 'grid2' }, inputs.slice(2, 4)), h('div', { class: 'grid2' }, inputs.slice(4, 6)), inputs[6]] : null,
      h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: () => { docsReset(); renderBody(); } }, 'Mégse'), h('button', { class: 'btn primary', disabled: !D.contact, onclick: docsSavePerson }, 'Mentés')));
  }

  // ---------- új projekt ----------
  function newProject() {
    const today = new Date();
    const f = {
      vin: h('input', { maxlength: 17, autocomplete: 'off', style: 'text-transform:uppercase', placeholder: '17 karakter' }), plate: h('input', { autocomplete: 'off', style: 'text-transform:uppercase', placeholder: 'ABC-123' }),
      make: h('input', { autocomplete: 'off' }), model: h('input', { autocomplete: 'off' }), year: h('input', { type: 'number', min: 1950, max: today.getFullYear() + 1 }),
      seller: h('input', { autocomplete: 'off' }), phone: h('input', { type: 'tel', autocomplete: 'off' }),
      start: h('input', { type: 'date', value: ymd(today) }), until: h('input', { type: 'date', value: ymd(addDays(today, 45)) })
    };
    const vinHint = h('small', {}), err = h('div', { class: 'err', role: 'alert' });
    f.vin.addEventListener('input', () => {
      f.vin.value = f.vin.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 17);
      const v = f.vin.value, c = window.vinCheck(v);
      vinHint.className = '';
      if (!v) vinHint.textContent = '';
      else if (/[IOQ]/.test(v)) { vinHint.textContent = 'I, O és Q nem lehet az alvázszámban'; vinHint.className = 'bad'; }
      else if (!c.valid) vinHint.textContent = `${v.length}/17 karakter`;
      else if (c.checkRequired && !c.checkOk) { vinHint.textContent = `Az ellenőrzőszám (9. karakter) nem stimmel, ${c.expected} lenne`; vinHint.className = 'bad'; }
      else vinHint.textContent = c.checkOk ? '17 karakter, az ellenőrzőszám stimmel' : '17 karakter';
    });
    const dlg = h('dialog', {}, h('form', { class: 'dlg', method: 'dialog', onsubmit: e => e.preventDefault() },
      h('h2', {}, 'Új projekt'),
      h('div', { style: 'display:grid;gap:12px' },
        h('div', { class: 'grid2' }, h('div', { class: 'field' }, h('label', {}, 'Alvázszám (VIN)'), f.vin, vinHint), h('div', { class: 'field' }, h('label', {}, 'Rendszám'), f.plate)),
        h('div', { class: 'grid2' }, h('div', { class: 'field' }, h('label', {}, 'Márka'), f.make), h('div', { class: 'field' }, h('label', {}, 'Modell'), f.model)),
        h('div', { class: 'grid2' }, h('div', { class: 'field' }, h('label', {}, 'Évjárat'), f.year), h('div', { class: 'field' }, h('label', {}, 'Eladó (tulajdonos) neve *'), f.seller)),
        h('div', { class: 'grid2' }, h('div', { class: 'field' }, h('label', {}, 'Eladó telefonszáma'), f.phone), h('span')),
        h('div', { class: 'grid2' }, h('div', { class: 'field' }, h('label', {}, 'Bizomány kezdete'), f.start), h('div', { class: 'field' }, h('label', {}, 'Bizomány lejárata'), f.until, h('small', {}, 'Általában 30–60 nap')))),
      err,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => dlg.close() }, 'Mégse'),
        h('button', { class: 'btn primary', type: 'button', onclick: async e => {
          err.textContent = '';
          const vin = f.vin.value.trim(), name = f.seller.value.trim();
          if (!name) return (err.textContent = 'Az eladó neve kötelező.');
          if (vin && !window.vinCheck(vin).valid) return (err.textContent = 'Az alvázszám nem érvényes (17 karakter, I/O/Q nélkül).');
          if (f.until.value && f.start.value && f.until.value < f.start.value) return (err.textContent = 'A lejárat nem lehet a kezdet előtt.');
          e.target.disabled = true;
          const ok = await createProject({ vin, plate: f.plate.value.trim().toUpperCase(), make: f.make.value.trim(), model: f.model.value.trim(), year: f.year.value ? +f.year.value : null,
            name, phone: f.phone.value.trim(), start: f.start.value, until: f.until.value }, m => { err.textContent = m; });
          e.target.disabled = false;
          if (ok) { dlg.close(); toast('Projekt létrehozva'); await refresh(); }
        } }, 'Létrehozás'))));
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg); dlg.showModal(); f.vin.focus();
  }
  // Több lépéses mentés (jármű → eladó → projekt). Hiba esetén a már létrejött sorokat puha törléssel visszavonjuk.
  async function createProject(d, fail) {
    const undo = [];
    try {
      let vid;
      if (d.vin) { const ex = await sb.from('vehicles').select('id').eq('vin', d.vin).eq('deleted', false).maybeSingle(); if (ex.data) vid = ex.data.id; }
      if (!vid) {
        const v = await sb.from('vehicles').insert({ vin: d.vin || null, plate: d.plate || null, make: d.make || null, model: d.model || null, year: d.year }).select('id').single();
        if (v.error) throw new Error(v.error.message); vid = v.data.id; undo.push(['vehicles', vid]);
      } else {
        const act = await sb.from('projects').select('id').eq('vehicle_id', vid).eq('deleted', false).eq('status', 'active').limit(1);
        if (act.data && act.data.length) throw new Error('Ehhez az alvázszámhoz már van aktív projekt.');
      }
      const c = await sb.from('contacts').insert({ kind: 'seller', name: d.name, phone: d.phone || null }).select('id').single();
      if (c.error) throw new Error(c.error.message); undo.push(['contacts', c.data.id]);
      const p = await sb.from('projects').insert({ vehicle_id: vid, seller_id: c.data.id, stage: 'lead', owner_id: S.user.id, consignment_start: d.start || null, consignment_until: d.until || null }).select('id').single();
      if (p.error) throw new Error(p.error.message);
      await logEvent(p.data.id, 'stage', 'Projekt létrehozva');
      return true;
    } catch (e) {
      for (const [t, id] of undo.reverse()) await sb.from(t).update({ deleted: true }).eq('id', id);
      fail('Nem sikerült: ' + e.message); return false;
    }
  }

  // ---------- Kivetítő (#/wall): az irodai fal-kijelző ----------
  // Csak olvas, nem kell hozzá kattintás. Személyes adatot nem mutat (nincs eladó/vevő neve, telefon, okmány): autó, rendszám, felelős keresztneve.
  // Frissítés percenként; az inaktivitási kilépés itt szünetel (lásd docs/TODO.md: külön kijelző-fiók).
  const STUCK_DAYS = { lead: 3, intake: 7, inspection: 7, prep: 10, listing: 14, sales: 30, deal: 7 };   // ennyi napnál tovább ugyanabban a szakaszban: „beakadt”
  const WALL_DEFAULT_DAYS = 60;   // ha nincs bizomány-lejárat, a 30–60 napos értékesítési időből a felső határ
  const W = { cal: [], stageAt: {}, leads: 0, ok: true, at: 0, scroll: {} };
  let wallT, wallClockT, wallScrollT, wallLock, wallKeys;
  const wallDays = iso => iso ? Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / dayMs)) : 0;
  const stageDays = p => wallDays(W.stageAt[p.id] || p.created_at);
  const isStuck = p => stageDays(p) > (STUCK_DAYS[p.stage] || 14);
  // az értékesítési idő „health bar”-ja: a bizomány kezdetétől a lejáratig (vagy 60 napig) eltelt idő aránya
  function saleBar(p) {
    if (!p.consignment_start) return null;
    const start = new Date(p.consignment_start + 'T00:00:00'), end = p.consignment_until ? new Date(p.consignment_until + 'T00:00:00') : null;
    const total = end ? Math.max(1, Math.round((end - start) / dayMs)) : WALL_DEFAULT_DAYS, el = Math.max(0, Math.floor((new Date(new Date().toDateString()) - start) / dayMs)), frac = el / total;
    return { el, total, left: total - el, pct: Math.min(100, Math.round(frac * 100)), level: frac > 1 ? 'over' : frac >= .8 ? 'late' : frac >= .5 ? 'mid' : 'ok' };
  }
  const firstName = id => { const n = ((S.profiles[id] || {}).name || '').trim(); return n ? n.split(/\s+/).slice(-1)[0] : ''; };
  // A kijelző-fiók a `wall_data()` függvényből kapja ugyanezt, csak a kivetítőn látszó mezőkkel (személyes adat nélkül)
  async function loadWallDataRpc() {
    const r = await sb.rpc('wall_data');
    if (r.error) throw new Error(r.error.message);
    const d = r.data || {};
    S.projects = d.projects || [];
    S.profiles = Object.fromEntries(Object.entries(d.owners || {}).map(([id, name]) => [id, { user_id: id, name }]));
    W.cal = d.events || []; W.stageAt = d.stage_at || {}; W.leads = d.leads || 0;
    W.ok = true; W.at = Date.now(); W.stageLoaded = true;
  }
  async function loadWallData() {
    try {
      if (isDisplay()) return await loadWallDataRpc();
      const [p, pr, cal, ev, lead] = await Promise.all([
        sb.from('projects').select(PROJ_SELECT).eq('deleted', false).order('updated_at', { ascending: false }),
        sb.from('profiles').select('user_id,name,role'),
        sb.from('calendar_events').select('*').eq('deleted', false).order('at', { ascending: true }),
        sb.from('project_events').select('project_id,at').eq('type', 'stage').order('at', { ascending: false }).limit(5000),
        sb.from('contacts').select('id,kind,status,next_step').eq('deleted', false)]);
      if (p.error) throw new Error(p.error.message);
      S.projects = p.data || []; S.profiles = Object.fromEntries((pr.data || []).map(x => [x.user_id, x]));
      W.cal = cal.data || [];
      W.stageAt = {}; (ev.data || []).forEach(e => { if (!W.stageAt[e.project_id]) W.stageAt[e.project_id] = e.at; });
      W.leads = (lead.data || []).filter(c => c.kind === 'lead' && c.status !== 'Elveszett' && c.next_step).length;
      W.ok = true; W.at = Date.now(); W.stageLoaded = true;
    } catch (e) { W.ok = false; console.warn('kivetítő', e.message); }
  }
  const hhmm = d => d.toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });
  const sameDay = (a, b) => a.toDateString() === b.toDateString();
  function wallCard(p) {
    const b = saleBar(p), sd = stageDays(p), stuck = isStuck(p), owner = firstName(p.owner_id);
    return h('div', { class: 'wcard' + (stuck ? ' stuck' : '') + (b && b.level === 'over' ? ' over' : '') },
      h('div', { class: 'wl1' }, carName(p)),
      h('div', { class: 'wl2' }, h('span', {}, [p.vehicle && p.vehicle.plate, owner].filter(Boolean).join(' · ') || '–'), p.list_price != null ? h('span', {}, money(p.list_price)) : null),
      h('div', { class: 'wl3' + (stuck ? ' bad' : '') }, (stuck ? '⏱ ' : '') + sd + ' napja itt'),
      b ? h('div', { class: 'hbar ' + b.level, role: 'img', 'aria-label': `Értékesítési idő: ${b.el}. nap a ${b.total}-ból, ${b.left < 0 ? -b.left + ' napja lejárt' : b.left + ' nap van hátra'}` },
        h('div', { class: 'hl' }, h('span', {}, b.el + '. nap'), h('span', {}, b.left < 0 ? `${-b.left} napja lejárt` : b.left === 0 ? 'ma jár le' : `${b.left} nap hátra`)),
        h('div', { class: 'ht' }, h('i', { style: `width:${b.pct}%` }))) : null);
  }
  function wallView() {
    const act = (S.projects || []).filter(p => p.status === 'active' && p.stage !== 'closed'), now = new Date(), tom = addDays(now, 1);
    const stuck = act.filter(isStuck).sort((a, b) => stageDays(b) / (STUCK_DAYS[b.stage] || 14) - stageDays(a) / (STUCK_DAYS[a.stage] || 14));
    const due = act.map(p => [p, daysLeft(p)]).filter(([, d]) => d != null && d <= 7).sort((a, b) => a[1] - b[1]);
    const evOf = d => W.cal.filter(e => sameDay(new Date(e.at), d));
    const car = id => { const p = (S.projects || []).find(x => x.id === id); return p ? carName(p) + (p.vehicle && p.vehicle.plate ? ' · ' + p.vehicle.plate : '') : ''; };
    const todayEv = evOf(now), tomEv = evOf(tom);
    const todayDue = due.filter(([, d]) => d <= 0);
    const steps = act.filter(p => p.next_step).sort((a, b) => (isStuck(b) ? 1 : 0) - (isStuck(a) ? 1 : 0)).slice(0, 12);
    const todayCount = todayEv.length + todayDue.length;
    const kpi = (n, l, cls) => h('div', { class: 'wkpi ' + (cls || '') }, h('b', {}, String(n)), h('span', {}, l));
    const panel = (key, title, count, body, cls) => h('section', { class: 'wpanel ' + (cls || '') }, h('h2', {}, title, count != null ? h('span', {}, count) : null), h('div', { class: 'wscroll', 'data-k': key }, body));
    const empty = t => h('p', { class: 'wempty' }, t);
    const row = (a, b, c, cls) => h('li', { class: cls || '' }, h('b', {}, a), h('span', {}, b), c ? h('small', {}, c) : null);
    const wallTime = h('b', { id: 'wclock' }, hhmm(now));
    return h('div', { class: 'wall', onpointermove: wallPointer },
      h('header', { class: 'whead' },
        h('div', { class: 'wbrand' }, h('b', {}, brand.name || 'VehicleBuddy'), h('span', {}, 'Kivetítő')),
        h('div', { class: 'wkpis' }, kpi(act.length, 'aktív projekt'), kpi(act.filter(p => STOCK_STAGES.includes(p.stage)).length, 'készleten'),
          kpi(stuck.length, 'beakadt', stuck.length ? 'bad' : ''), kpi(due.length, 'lejár ≤ 7 nap', due.some(([, d]) => d < 0) ? 'bad' : due.length ? 'warn' : ''), kpi(todayCount, 'mai teendő'), kpi(W.leads, 'érdeklődő visszahívás')),
        h('div', { class: 'wtime' }, wallTime, h('span', {}, now.toLocaleDateString('hu-HU', { weekday: 'long', month: 'long', day: 'numeric' })),
          !W.ok ? h('small', { class: 'bad' }, 'Nincs kapcsolat · utolsó frissítés ' + hhmm(new Date(W.at || Date.now()))) : null),
        h('button', { class: 'wexit', title: isDisplay() ? 'Kijelentkezés a kijelző-fiókból' : 'Kilépés a kivetítőből (Esc) · F: teljes képernyő', onclick: () => { if (isDisplay()) signOut(); else location.hash = '#/projects'; } }, isDisplay() ? 'Kijelentkezés' : 'Kilépés')),
      h('div', { class: 'wmain' },
        h('div', { class: 'wkan' }, WALL_STAGES_().map(([k, l]) => {
          const items = act.filter(p => p.stage === k).sort((a, b) => (isStuck(b) ? 1 : 0) - (isStuck(a) ? 1 : 0) || stageDays(b) - stageDays(a));
          return h('section', { class: 'wcol' }, h('h2', {}, l, h('span', {}, items.length)), h('div', { class: 'wscroll', 'data-k': 'c' + k }, items.length ? items.map(wallCard) : empty('–')));
        })),
        h('aside', { class: 'wside' },
          panel('today', 'Ma', todayCount, todayCount ? h('ul', {}, todayEv.map(e => row(hhmm(new Date(e.at)), KIND_LABEL[e.kind] + (e.title ? ': ' + e.title : ''), e.project_id ? car(e.project_id) : '')),
            todayDue.map(([p, d]) => row('!', d < 0 ? `Bizomány ${-d} napja lejárt` : 'Bizomány ma jár le', carName(p) + (p.vehicle && p.vehicle.plate ? ' · ' + p.vehicle.plate : ''), 'bad'))) : empty('Ma nincs rögzített esemény.')),
          panel('tom', 'Holnap', tomEv.length, tomEv.length ? h('ul', {}, tomEv.map(e => row(hhmm(new Date(e.at)), KIND_LABEL[e.kind] + (e.title ? ': ' + e.title : ''), e.project_id ? car(e.project_id) : ''))) : empty('Holnapra nincs esemény.')),
          panel('stuck', 'Beakadt', stuck.length, stuck.length ? h('ul', {}, stuck.slice(0, 12).map(p => row(stageDays(p) + ' nap', STAGE_NAME[p.stage], carName(p) + (p.vehicle && p.vehicle.plate ? ' · ' + p.vehicle.plate : ''), 'bad'))) : empty('Nincs beakadt projekt.'), stuck.length ? 'hot' : ''),
          panel('due', 'Bizomány lejárata', due.length, due.length ? h('ul', {}, due.map(([p, d]) => row(d < 0 ? `-${-d}` : String(d), d < 0 ? 'napja lejárt' : d === 0 ? 'ma jár le' : 'nap van hátra', carName(p) + (p.vehicle && p.vehicle.plate ? ' · ' + p.vehicle.plate : ''), d <= 0 ? 'bad' : 'warn'))) : empty('Nincs közelgő lejárat.')),
          panel('steps', 'Következő lépések', steps.length, steps.length ? h('ul', {}, steps.map(p => row(firstName(p.owner_id) || '–', p.next_step, carName(p), isStuck(p) ? 'warn' : ''))) : empty('Nincs rögzített következő lépés.')))));
  }
  const WALL_STAGES_ = () => STAGES.filter(([k]) => k !== 'closed');
  let wallPtr = 0;
  function wallPointer() { const w = $('.wall'); if (!w) return; w.classList.remove('idle'); clearTimeout(wallPtr); wallPtr = setTimeout(() => { const x = $('.wall'); x && x.classList.add('idle'); }, 3000); }
  function wallDraw() {
    const app = $('#app'); if (!app) return;
    const keep = {}; document.querySelectorAll('.wscroll').forEach(el => { keep[el.dataset.k] = el.scrollTop; });
    app.replaceChildren(wallView());
    document.querySelectorAll('.wscroll').forEach(el => { if (keep[el.dataset.k]) el.scrollTop = keep[el.dataset.k]; });
    wallPointer();
  }
  function wallAutoScroll() {
    clearInterval(wallScrollT);
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const st = new WeakMap();   // a túlcsorduló oszlopok lassan le-fel görögnek (a falon nem lehet kézzel görgetni)
    wallScrollT = setInterval(() => document.querySelectorAll('.wscroll').forEach(el => {
      const max = el.scrollHeight - el.clientHeight; if (max <= 2) { el.scrollTop = 0; return; }
      const s = st.get(el) || { d: 1, w: 60 }; st.set(el, s);
      if (s.w > 0) { s.w--; return; }
      el.scrollTop += s.d; if (el.scrollTop <= 0 && s.d < 0) { s.d = 1; s.w = 60; } else if (el.scrollTop >= max - 1 && s.d > 0) { s.d = -1; s.w = 60; }
    }), 50);
  }
  async function renderWall() {
    wallStop(true);
    document.title = 'VehicleBuddy';
    if (S.projects == null) { $('#app').replaceChildren(h('div', { class: 'wall' }, h('p', { class: 'wempty', style: 'margin:auto' }, 'Betöltés…'))); }
    else wallDraw();
    await loadWallData(); if ((location.hash.slice(2) || '') !== 'wall') return;
    wallDraw(); wallAutoScroll();
    wallT = setInterval(async () => { await loadWallData(); if ((location.hash.slice(2) || '') === 'wall') wallDraw(); }, 60000);
    wallClockT = setInterval(() => { const c = $('#wclock'); if (c) c.textContent = hhmm(new Date()); }, 1000);
    try { if (navigator.wakeLock) wallLock = await navigator.wakeLock.request('screen'); } catch (e) { /* a képernyő-ébrentartás nem kötelező */ }
    wallKeys = e => { if (e.key === 'Escape' && isDisplay()) return; if (e.key === 'Escape' && !document.fullscreenElement) location.hash = '#/projects'; else if (e.key === 'f' || e.key === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); } };
    document.addEventListener('keydown', wallKeys);
  }
  function wallStop(restart) {
    clearInterval(wallT); clearInterval(wallClockT); clearInterval(wallScrollT); clearTimeout(wallPtr);
    if (wallKeys) { document.removeEventListener('keydown', wallKeys); wallKeys = null; }
    if (wallLock) { wallLock.release().catch(() => {}); wallLock = null; }
    if (!restart && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }

  window.addEventListener('hashchange', () => { if (S.profile) { S.sel = null; $('.drawer') && $('.drawer').remove(); $('.drawer-bg') && $('.drawer-bg').remove(); render(); } });
  boot();
})();
