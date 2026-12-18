// A felmérés (rec) → a hasznaltauto.hu űrlap kitöltési terve. Tiszta függvények (node-ban tesztelhető), DOM nélkül.
// A kitöltést a fill.js végzi az oldalon; ez csak azt mondja meg, MIT és hová. Soha nem küld semmit.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.HahuMap = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // ugyanaz, mint az app.js `slug`-ja
  const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

  // régi felmérések jelöléseinek átvitele az új rovatokba (az app.js migrateChecks-ének mása; a rekordot nem módosítja, másolatot ad)
  function migrated(rec, remap) {
    const c = {};
    Object.entries(rec.checks || {}).forEach(([k, v]) => { c[k] = Array.isArray(v) ? v.slice() : v; });
    Object.entries(c).forEach(([sec, ids]) => { if (Array.isArray(ids)) ids.slice().forEach(id => {
      const to = (remap || {})[`${sec}/${id}`]; if (!to) return;
      const [ns, nid] = to.split('/'); c[sec] = c[sec].filter(x => x !== id);
      c[ns] = c[ns] || []; if (!c[ns].includes(nid)) c[ns].push(nid);
    }); });
    return c;
  }

  // a mi értékeink → a hasznaltauto.hu választóértékei (a megrendelő jóváhagyta; ahol nincs pontos megfelelő: a közelítő)
  const FUEL = { 'Benzin': '1', 'Dízel': '2', 'Benzin/Gáz': '3', 'Hibrid (benzin)': '11', 'Hibrid (dízel)': '12', 'Plug-in hibrid': '5', 'Elektromos': '6', 'LPG': '8', 'CNG': '9', 'Hidrogén': '16' };
  const GEAR = { 'Mechanikus': 'M0', 'Automata': 'A0' };
  const COLOR_TEXT = { 'Arany': 'aranysárga' };   // a többi szín felirata egyezik

  const digits = v => String(v == null ? '' : v).replace(/\D/g, '');
  const ym = s => { const m = /(\d{4})\D+(\d{1,2})/.exec(String(s || '')); return m ? { y: m[1], m: String(+m[2]) } : null; };
  const todayYM = d => d.getFullYear() * 12 + d.getMonth();

  // opts: { leiras, price, suggest, place:{megye, telepules, cim}, now }
  function buildPlan(rec, opts) {
    const o = opts || {}, f = (rec && rec.f) || {}, ops = [], skip = [], now = o.now || new Date();
    const sel = (id, by, v, label, flags) => { if (v) ops.push({ id, kind: 'select', by, v: String(v), label, ...(flags || {}) }); };
    const txt = (id, v, label) => { if (v) ops.push({ id, kind: 'text', v: String(v), label }); };

    sel('evjarat1', 'value', digits(f.year), 'Gyártási év');
    sel('evjarat2', 'value', f.year_m ? String(+digits(f.year_m)) : '', 'Gyártási hónap');
    const make = f.make ? { text: f.make } : null, model = f.model ? { text: f.model } : null;
    sel('kivitel', 'text', f.body, 'Kivitel');
    if (f.fuel) { if (FUEL[f.fuel]) sel('motor', 'value', FUEL[f.fuel], 'Üzemanyag'); else skip.push({ label: 'Üzemanyag', why: `„${f.fuel}” nincs megfelelő a hasznaltauto.hu-n` }); }
    if (f.color) { if (f.color === 'Egyéb') skip.push({ label: 'Szín', why: '„Egyéb” – válaszd ki kézzel' }); else sel('szin', 'text', COLOR_TEXT[f.color] || f.color, 'Szín'); }
    sel('sebessegvalto', 'value', GEAR[f.gearbox], 'Sebességváltó');
    txt('futottkm', digits(f.km), 'Km óra állás');
    txt('teljesitmeny', digits(f.kw), 'Teljesítmény (kW)');
    txt('hengerurt', digits(f.ccm), 'Hengerűrtartalom');
    txt('alvazszam', String(f.vin || '').toUpperCase(), 'Alvázszám');
    const mot = ym(f.mot_valid); if (mot) { sel('muszaki1', 'value', mot.y, 'Műszaki érvényes (év)'); sel('muszaki2', 'value', mot.m, 'Műszaki érvényes (hó)'); }
    if (o.price) txt('vetelar', digits(o.price), 'Vételár');

    // gumik: az autón lévő abroncs típusa dönti el, melyik sorba kerül (a hátsó, eltérő méret nincs a felmérésben)
    const t = /(\d{3})\s*\/\s*(\d{2})\s*(?:Z?R|-)\s*(\d{2}(?:[.,]5)?)/i.exec(f.tire_size || '');
    if (t) {
      const suf = f.tire_type === 'téli' ? '_2' : '';
      sel('gumi_szelesseg' + suf, 'text', t[1], 'Gumi szélesség'); sel('gumi_magassag' + suf, 'text', t[2], 'Gumi magasság'); sel('felni_atmero' + suf, 'text', t[3].replace('.', ','), 'Felni átmérő');
      if (f.tire_type === '4 évszakos') skip.push({ label: 'Gumi', why: '4 évszakos: a nyári sorba került, ellenőrizd' });
    }

    // javaslatok (alapból ki): állapot és okmányok szabály szerint származtatva, a felmérő hagyja jóvá
    if (o.suggest) {
      const dmg = (rec.pins || []).filter(p => p.type === 'damage').length;
      sel('allapot', 'value', dmg ? '6' : '1', 'Állapot (javaslat)');
      if (f.hu === 'nem') sel('okmany_jelleg', 'value', '2', 'Okmányok jellege (javaslat)');
      else if (f.doc_reg === 'nincs') sel('okmany_jelleg', 'value', '3', 'Okmányok jellege (javaslat)');
      else if (f.hu === 'igen' && f.doc_reg === 'van') sel('okmany_jelleg', 'value', '1', 'Okmányok jellege (javaslat)');
      if (f.doc_reg === 'nincs') sel('okmany_ervenyes', 'value', '4', 'Okmányok érvényessége (javaslat)');
      else if (f.doc_reg === 'van') {
        const ds = [ym(f.doc_reg_valid), mot].filter(Boolean);
        const lejart = ds.some(d => +d.y * 12 + (+d.m - 1) < todayYM(now));
        sel('okmany_ervenyes', 'value', lejart ? '2' : '1', 'Okmányok érvényessége (javaslat)');
      }
    }

    const checks = migrated(rec, o.remap || (typeof CHECK_REMAP !== 'undefined' ? CHECK_REMAP : {}));
    const extras = {};
    ['muszaki', 'kenyelmi', 'biztonsagi', 'multimedia', 'kiegeszito', 'egyeb'].forEach(k => { if ((checks[k] || []).length) extras[k] = checks[k].slice(); });
    const klima = (checks.klima || [])[0];
    return {
      ops, skip, make, model, trim: f.trim ? { text: f.trim } : null, extras, klima: klima && klima !== 'nincs' ? klima : '',
      leiras: o.leiras || '', place: o.place || null,
      aiPre: ((rec.ai && rec.ai.pre) || []).slice()   // MI-becsléssel jelölt extrák (a jelentésben figyelmeztet)
    };
  }
  return { buildPlan, slug, migrated, FUEL, GEAR };
});
