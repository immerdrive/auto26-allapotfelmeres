// VehicleBuddy kitöltő – a bővítmény ablaka: belépés (ugyanaz a fiók és jogosultság, mint az appban), autó keresése, kitöltés.
// A munkamenet csak a böngésző-munkamenetig él (chrome.storage.session): bezáráskor újra be kell lépni. Jelszót nem tárolunk.
(() => {
  'use strict';
  const cfg = window.AUTO26_CFG, SB = cfg.supabaseUrl, KEY = cfg.supabaseKey;
  const app = document.getElementById('app');
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [n, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (n === 'class') e.className = v; else if (n === 'value') e.value = v; else if (n.startsWith('on')) e.addEventListener(n.slice(2), v);
      else e.setAttribute(n, v === true ? '' : String(v));
    }
    for (const c of kids.flat(2)) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(c)); }
    return e;
  };
  const MEGYEK = ['Bács-Kiskun vármegye', 'Baranya vármegye', 'Békés vármegye', 'Borsod-Abaúj-Zemplén vármegye', 'Budapest', 'Csongrád-Csanád vármegye', 'Fejér vármegye', 'Győr-Moson-Sopron vármegye', 'Hajdú-Bihar vármegye', 'Heves vármegye', 'Jász-Nagykun-Szolnok vármegye', 'Komárom-Esztergom vármegye', 'Nógrád vármegye', 'Pest vármegye', 'Somogy vármegye', 'Szabolcs-Szatmár-Bereg vármegye', 'Tolna vármegye', 'Vas vármegye', 'Veszprém vármegye', 'Zala vármegye'];
  const S = { sess: null, cars: null, q: '', sel: null, suggest: false, busy: false, msg: null, report: null, place: {} };

  // ---------- munkamenet ----------
  const store = { get: async k => (await chrome.storage.session.get(k))[k], set: (k, v) => chrome.storage.session.set({ [k]: v }), del: k => chrome.storage.session.remove(k) };
  async function authCall(path, body) {
    const r = await fetch(`${SB}/auth/v1/${path}`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error_description || j.msg || 'Sikertelen belépés'); return j;
  }
  const keep = j => { S.sess = { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, email: (j.user && j.user.email) || (S.sess && S.sess.email) || '' }; return store.set('vb', S.sess); };
  async function token() {
    if (!S.sess) throw new Error('Nincs bejelentkezve');
    if (S.sess.exp - Date.now() < 60000) { try { await keep(await authCall('token?grant_type=refresh_token', { refresh_token: S.sess.refresh })); } catch (e) { await logout(true); throw new Error('A munkamenet lejárt, lépj be újra.'); } }
    return S.sess.access;
  }
  async function api(path) {
    const r = await fetch(`${SB}/rest/v1/${path}`, { headers: { apikey: KEY, Authorization: 'Bearer ' + await token() } });
    if (!r.ok) throw new Error('Az adatok lekérdezése nem sikerült (' + r.status + ')'); return r.json();
  }
  async function logout(silent) {
    const a = S.sess && S.sess.access;
    S.sess = null; S.cars = null; S.sel = null; S.report = null; await store.del('vb');
    if (a && !silent) fetch(`${SB}/auth/v1/logout?scope=local`, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + a } }).catch(() => {});
    render();
  }

  // ---------- adatok ----------
  async function loadCars() {
    const rows = await api('inspections?select=id,updated,project_id,f:data->f,checks:data->checks,ai:data->ai,pins:data->pins&deleted=eq.false&order=updated.desc&limit=300');
    S.cars = rows.filter(r => r.f && (r.f.plate || r.f.make));
  }
  const title = r => [r.f.make, r.f.model].filter(Boolean).join(' ') || 'Ismeretlen autó';
  const matches = r => { const q = S.q.trim().toLowerCase().replace(/[\s-]/g, ''); if (!q) return true; return [r.f.plate, r.f.make, r.f.model, r.f.year, r.f.vin].filter(Boolean).join(' ').toLowerCase().replace(/[\s-]/g, '').includes(q); };

  async function doFill() {
    S.busy = true; S.msg = null; S.report = null; render();
    try {
      const rec = S.sel;
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true }), tab = tabs[0];
      if (!tab || !/^https:\/\/admin\.hasznaltauto\.hu\//.test(tab.url || '')) throw new Error('Nyisd meg a hasznaltauto.hu admin hirdetésfeladó oldalát, és ott használd.');
      const ping = await chrome.tabs.sendMessage(tab.id, { vb: 'ping' }).catch(() => null);
      if (!ping || !ping.ok) throw new Error('Ezen az oldalon nincs hirdetésfeladó űrlap (a „Személyautó felvétele” oldalra lépj, vagy töltsd újra az oldalt).');
      // vételár a projektből, záró blokk a beállításokból (mindkettő a felhasználó jogosultságával; ha nem olvasható, kimarad)
      let price = null, tail = null;
      if (rec.project_id) { try { const p = await api(`projects?id=eq.${encodeURIComponent(rec.project_id)}&select=list_price`); price = p[0] && p[0].list_price; } catch (e) {} }
      try { const s = await api('settings?key=eq.listing.description&select=value'); tail = s[0] && s[0].value; } catch (e) {}
      const tpl = tail || window.LEIRAS_DEFAULT || {};
      const L = window.Leiras.build({ f: rec.f, checks: window.HahuMap.migrated(rec, window.CHECK_REMAP) }, tpl, window.SECTIONS);
      const plan = window.HahuMap.buildPlan(rec, { leiras: L.text, price, suggest: S.suggest, place: S.place });
      const rep = await chrome.tabs.sendMessage(tab.id, { vb: 'fill', plan });
      if (!rep || rep.error) throw new Error((rep && rep.error) || 'A kitöltés nem sikerült.');
      rep.price = price; rep.leirasWarn = L.warnings.length; rep.ai = plan.aiPre.length;
      S.report = rep;
    } catch (e) { S.msg = { t: 'err', s: e.message || String(e) }; }
    S.busy = false; render();
  }

  // ---------- felület ----------
  const labelOf = (sec, id) => { const s = window.SECTIONS[sec]; let out = id; if (s) s.groups.forEach(g => g.items.forEach(l => { if (window.HahuMap.slug(l) === id) out = l; })); return out; };
  function reportEl(r) {
    const miss = Object.entries(r.missing || {}).flatMap(([sec, ids]) => ids.map(id => labelOf(sec, id)));
    return h('div', { class: 'rep' },
      h('div', { class: 'ok' }, `Kész: ${r.done.length} mező és ${r.extrasCount || 0} felszereltségi jelölés kitöltve. Nézd át az oldalt, a hirdetést te küldöd be.`),
      r.skipped.length ? h('div', {}, h('h4', {}, 'Kézzel ellenőrizd'), h('ul', {}, r.skipped.map(x => h('li', {}, `${x.label}: ${x.why}`)))) : null,
      miss.length ? h('div', {}, h('h4', {}, 'Nincs a hasznaltauto.hu listáján (nem jelölhető)'), h('ul', {}, miss.map(x => h('li', {}, x)))) : null,
      r.ai ? h('div', { class: 'warn' }, `${r.ai} extra MI-becslésként van jelölve a felmérésben: ellenőrizd az autón.`) : null,
      r.leirasWarn ? h('div', { class: 'warn' }, 'A leírásban ár- vagy költségre utaló szó van, a hasznaltauto.hu ezt tiltja: nézd át a Leírás mezőt.') : null,
      r.price == null ? h('p', { class: 'muted' }, 'Vételár: nincs a projekthez rögzítve (vagy nincs jogosultságod látni), kézzel írd be.') : null,
      (r.notes || []).map(n => h('div', { class: 'warn' }, n)));
  }
  function loginView() {
    const email = h('input', { type: 'email', placeholder: 'E-mail', autocomplete: 'username' }), pw = h('input', { type: 'password', placeholder: 'Jelszó', autocomplete: 'current-password' });
    const err = h('div', { class: 'err', hidden: true });
    const go = async () => { try { err.hidden = true; await keep(await authCall('token?grant_type=password', { email: email.value.trim(), password: pw.value })); render(); } catch (e) { err.textContent = e.message; err.hidden = false; } };
    pw.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    return h('main', {}, h('p', { class: 'muted' }, 'Lépj be ugyanazzal a fiókkal, amellyel a VehicleBuddy-t használod.'), email, pw, err, h('button', { class: 'primary', onclick: go }, 'Belépés'));
  }
  function mainView() {
    if (!S.cars) { loadCars().then(render).catch(e => { S.msg = { t: 'err', s: e.message }; S.cars = []; render(); }); return h('main', {}, h('p', { class: 'muted' }, 'Autók betöltése…')); }
    const q = h('input', { type: 'text', placeholder: 'Keresés: rendszám, márka, modell…', value: S.q });
    const list = h('div', { class: 'list' });
    const fillList = () => {
      const rows = S.cars.filter(matches).slice(0, 60);
      list.replaceChildren(...(rows.length ? rows.map(r => h('button', { class: 'item', 'aria-pressed': S.sel && S.sel.id === r.id ? 'true' : 'false', onclick: () => { S.sel = r; S.report = null; S.msg = null; render(); } },
        h('b', {}, `${r.f.plate || '–'} · ${title(r)}`), h('small', {}, [r.f.year, r.f.km ? Number(r.f.km).toLocaleString('hu-HU') + ' km' : '', r.f.trim].filter(Boolean).join(' · ')))) : [h('p', { class: 'muted', style: 'padding:10px' }, 'Nincs találat.')]));
    };
    q.addEventListener('input', () => { S.q = q.value; fillList(); });
    fillList();
    const sug = h('input', { type: 'checkbox' }); sug.checked = S.suggest; sug.addEventListener('change', () => { S.suggest = sug.checked; });
    const pl = S.place, set = (k, el) => el.addEventListener('change', () => { S.place[k] = el.value.trim(); chrome.storage.local.set({ 'vb-place': S.place }); });
    const mg = h('select', {}, h('option', { value: '' }, 'Vármegye (nem töltöm)'), MEGYEK.map(m => h('option', { value: m, selected: pl.megye === m }, m))), te = h('input', { type: 'text', placeholder: 'Település', value: pl.telepules || '' }), ci = h('input', { type: 'text', placeholder: 'Megtekintési cím (nem kötelező)', value: pl.cim || '' });
    set('megye', mg); set('telepules', te); set('cim', ci);
    return h('main', {}, q, list,
      h('label', { class: 'chk' }, sug, h('span', {}, 'Javaslatokat is (állapot, okmányok jellege és érvényessége) – a felmérésből származtatva, ellenőrizd')),
      h('details', {}, h('summary', {}, 'Telephely (vármegye, település, cím)'), h('div', {}, mg, te, ci)),
      S.msg ? h('div', { class: S.msg.t }, S.msg.s) : null,
      h('button', { class: 'primary', disabled: !S.sel || S.busy, onclick: doFill }, S.busy ? 'Kitöltés…' : S.sel ? `Kitöltés: ${S.sel.f.plate || title(S.sel)}` : 'Válassz egy autót'),
      h('p', { class: 'muted' }, 'A bővítmény csak kitölt és bepipál. A hirdetést te küldöd be. A telefonszámot, a hitelt és az akciós árat nem érinti.'),
      S.report ? reportEl(S.report) : null);
  }
  function render() {
    app.replaceChildren(h('header', {}, h('b', {}, 'VehicleBuddy kitöltő'), S.sess ? h('span', { class: 'muted' }, S.sess.email) : null, S.sess ? h('button', { class: 'link', onclick: () => logout() }, 'Kilépés') : null), S.sess ? mainView() : loginView());
  }
  (async () => {
    S.sess = (await store.get('vb')) || null;
    S.place = (await chrome.storage.local.get('vb-place'))['vb-place'] || {};
    render();
  })();
})();
