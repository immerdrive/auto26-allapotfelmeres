// A hasznaltauto.hu hirdetésfeladó űrlap kitöltője (content script). A popup küldi a tervet (mapping.js), ez beírja az értékeket.
// ALAPELV: csak kitölt és bepipál. SOHA nem kattint a „Hirdetésfeladás folytatása” gombra, nem küld űrlapot, nem töröl pipát,
// nem érinti a telefonszámot, a hitelt, a bérlést és az akciós árat. A kitöltés után a felhasználó ellenőriz és ő küldi be.
(() => {
  if (window.__vbFillLoaded) return; window.__vbFillLoaded = true;
  const ALIAS = { keveset_futtott: 'keveset_futott' };   // a hasznaltauto.hu-n „futtott” (a mi helyes írásunk: „futott”)
  const PREFIX = { muszaki: 'm_e', kenyelmi: 'k_e', biztonsagi: 'b_e', multimedia: 'a_e', kiegeszito: 'ki_e', egyeb: 'e_e' };
  const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const norm = s => String(s == null ? '' : s).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const $ = id => document.getElementById(id);
  const fire = (el, types) => types.forEach(t => el.dispatchEvent(t === 'keyup' ? new KeyboardEvent('keyup', { bubbles: true, key: '0' }) : new Event(t, { bubbles: true })));

  async function waitFor(fn, ms = 10000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(120); } return !!fn(); }
  const ready = el => el && !el.disabled && el.options.length > 1;

  function pick(el, by, v) {
    const opts = Array.from(el.options);
    let o = by === 'value' ? opts.find(x => x.value === String(v)) : opts.find(x => norm(x.textContent) === norm(v));
    if (!o && by === 'text') { const c = opts.filter(x => norm(x.textContent).includes(norm(v)) && x.value !== '0'); if (c.length === 1) o = c[0]; }
    if (!o) return false;
    el.value = o.value; fire(el, ['change']); return true;
  }
  function type(el, v) { el.focus(); el.value = v; fire(el, ['input', 'keyup', 'change']); el.blur && el.blur(); }

  async function fill(plan) {
    const rep = { done: [], skipped: (plan.skip || []).slice(), missing: {}, notes: [] };
    const ok = l => rep.done.push(l), no = (l, why) => rep.skipped.push({ label: l, why });
    const form = $('adInsertion'); if (!form) return { error: 'Ez nem a hirdetésfeladó űrlap.' };
    const op = id => (plan.ops || []).filter(x => x.id === id)[0];
    const run = o => { const el = $(o.id); if (!el) return no(o.label, 'nincs ilyen mező az oldalon'); if (el.disabled) return no(o.label, 'a mező le van tiltva');
      if (o.kind === 'select') (pick(el, o.by, o.v) ? ok(o.label) : no(o.label, `„${o.v}” nincs a listában`)); else { type(el, o.v); ok(o.label); } };

    // 1) gyártási év, majd gyártmány → modell → típus (a lista AJAX-szal töltődik)
    ['evjarat1', 'evjarat2'].forEach(id => { const o = op(id); if (o) run(o); });
    if (plan.make) {
      const g = $('gyartmany');
      if (g && pick(g, 'text', plan.make.text)) {
        ok('Gyártmány');
        if (plan.model) {
          const m = $('modell');
          if (await waitFor(() => ready($('modell')))) { if (pick($('modell'), 'text', plan.model.text)) ok('Modell'); else no('Modell', `„${plan.model.text}” nincs a listában`); }
          else no('Modell', 'a lista nem töltődött be');
          if (plan.trim && $('tipus')) {
            await waitFor(() => ready($('tipus')), 5000);
            if (ready($('tipus')) && pick($('tipus'), 'text', plan.trim.text)) ok('Típus'); else no('Típus', `válaszd ki kézzel (felszereltségi szint: „${plan.trim.text}”)`);
          } else if (!plan.trim) no('Típus', 'nincs felszereltségi szint megadva – válaszd ki kézzel');
        }
      } else no('Gyártmány', `„${plan.make.text}” nincs a listában`);
    }
    // 2) a többi mező
    (plan.ops || []).filter(x => !['evjarat1', 'evjarat2'].includes(x.id)).forEach(run);

    // 3) leírás (csak üres mezőbe)
    if (plan.leiras) { const ta = $('leiras'); if (!ta) no('Leírás', 'nincs ilyen mező'); else if (ta.value.trim()) no('Leírás', 'a mező nem üres, nem írtam felül'); else { type(ta, plan.leiras); ok('Leírás'); } }

    // 4) hely
    if (plan.place && plan.place.megye) {
      const mg = $('megye');
      if (mg && pick(mg, 'text', plan.place.megye)) {
        ok('Megye');
        if (plan.place.telepules) { if (await waitFor(() => ready($('telepules')), 6000) && pick($('telepules'), 'text', plan.place.telepules)) ok('Település'); else no('Település', `„${plan.place.telepules}” nincs a listában`); }
      } else no('Megye', `„${plan.place.megye}” nincs a listában`);
    }
    if (plan.place && plan.place.cim) { const mt = $('megtekintheto'); if (mt && !mt.value.trim()) { type(mt, plan.place.cim.slice(0, 100)); ok('Megtekintési cím'); } }

    // 5) felszereltség: csak bepipál (a már bepipáltakat nem bántjuk)
    const apply = () => {
      let n = 0; rep.missing = {};
      for (const [sec, ids] of Object.entries(plan.extras || {})) {
        const pre = PREFIX[sec], found = new Map();
        document.querySelectorAll(`input[type=checkbox][name^="${pre}["]`).forEach(cb => {
          const lb = document.querySelector(`label[for="${cb.id}"]`); if (!lb) return;
          let s = slug(lb.textContent); s = ALIAS[s] || s; found.set(s, cb);
        });
        ids.forEach(id => { const cb = found.get(id); if (!cb) (rep.missing[sec] ||= []).push(id); else { if (!cb.checked) cb.click(); n++; } });
      }
      if (plan.klima) {
        const r = Array.from(document.querySelectorAll('input[type=radio][name=klima]')).find(x => { const lb = document.querySelector(`label[for="${x.id}"]`); return lb && slug(lb.textContent) === plan.klima; });
        if (r) { if (!r.checked) r.click(); n++; } else (rep.missing.klima ||= []).push(plan.klima);
      }
      return n;
    };
    rep.extrasCount = apply();
    // az oldal „automatikus extra lista” funkciója átírhat: egyszer újra ellenőrizzük
    await sleep(1200); const again = apply(); if (again) rep.extrasCount = again;
    if (document.getElementById('enableExtraAutocomplete') && document.getElementById('enableExtraAutocomplete').checked) rep.notes.push('Az „Automatikus extra lista kitöltése” be van kapcsolva: az oldal maga is módosíthatja a felszereltséget, ellenőrizd.');
    return rep;
  }

  chrome.runtime.onMessage.addListener((msg, _s, send) => {
    if (!msg || !msg.vb) return;
    if (msg.vb === 'ping') { send({ ok: !!$('adInsertion') }); return; }
    if (msg.vb === 'fill') { fill(msg.plan).then(send, e => send({ error: String(e && e.message || e) })); return true; }
  });
})();
