// Hirdetésleírás-generátor (hasznaltauto.hu „Leírás” mező): a felmérés adataiból szabályalapúan összerakott szöveg
// + a változatlan záró blokk (sablon). Nincs MI, nincs külső hívás. Tiszta függvények (node-ban tesztelhető);
// a böngészőben `window.Leiras`, a Chrome-bővítmény ugyanezt használja.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.Leiras = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // ugyanaz, mint az app.js `slug`-ja (a jelölések azonosítója a felirat szövegéből készül)
  const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

  // A hasznaltauto.hu nem engedi a vételárra vagy további költségre utaló kifejezést a leírásban (a mezőkbe kell írni).
  // Ezeket a „Egyéb információk” jelölők közül nem is vesszük át.
  const SKIP_EGYEB = new Set(['afa_visszaigenyelheto', 'autobeszamitas_lehetseges', 'motorbeszamitas_lehetseges']);
  const PRICE_RE = /(?<![\p{L}])(ár|árak|árat|áron|árban|vételár\p{L}*|forint\p{L}*|ft|huf|eur|euró\p{L}*|áfa|áfás|akci\p{L}*|kedvezmén\p{L}*|részlet\p{L}*|hitel\p{L}*|lízing\p{L}*|finanszíroz\p{L}*|költség\p{L}*|kauci\p{L}*|előleg\p{L}*)(?![\p{L}])/giu;

  const list = a => a.join(', ');
  const done = s => s.replace(/\s+$/, '') + (/[.!?]$/.test(s.trim()) ? '' : '.');

  // a bejelölt feliratok egy rovatból, a SECTIONS sorrendjében
  function labelsOf(rec, sections, key, skip) {
    const S = sections[key], out = [];
    if (!S) return out;
    S.groups.forEach(g => g.items.forEach(l => {
      const id = slug(l);
      if (g.radio) { if (((rec.checks || {})[g.key] || [])[0] === id && id !== 'nincs') out.push(l); }
      else if (((rec.checks || {})[key] || []).includes(id) && !(skip && skip.has(id))) out.push(l);
    }));
    return out;
  }

  // rec: a felmérés ({f, checks}); tpl: {tail, ids}; sections: a data.js `SECTIONS`-e
  function build(rec, tpl, sections) {
    const f = (rec && rec.f) || {}, t = tpl || {}, parts = [];
    const name = [f.make, f.model, f.trim && !String(f.model || '').toLowerCase().includes(String(f.trim).toLowerCase()) ? f.trim : ''].filter(Boolean).join(' ');
    if (name) parts.push(`${name} eladó.`);
    [['muszaki', 'Műszaki felszereltség'], ['kenyelmi', 'Kényelmi felszereltség'], ['biztonsagi', 'Biztonsági felszereltség'], ['multimedia', 'HiFi és multimédia']].forEach(([k, title]) => {
      const l = labelsOf(rec, sections, k); if (l.length) parts.push(`${title}: ${list(l)}.`);
    });
    const kieg = labelsOf(rec, sections, 'kiegeszito'); if (kieg.length) parts.push(`Kiegészítők: ${list(kieg)}.`);
    const egyeb = labelsOf(rec, sections, 'egyeb', SKIP_EGYEB); if (egyeb.length) parts.push(`További információk: ${list(egyeb)}.`);
    // gumiabroncsok
    const tires = [];
    if (f.tire_type || f.tire_brand || f.tire_size) tires.push(`Autón lévő abroncsok: ${[f.tire_type, f.tire_brand, f.tire_size].filter(Boolean).join(', ')}${f.rim ? `, ${f.rim} felnin` : ''}.`);
    if (f.set2 === 'igen') tires.push(`Második garnitúra gumi is van${f.set2_rim === 'igen' ? ' (felnin)' : ''}.`);
    if (tires.length) parts.push(tires.join(' '));
    // leinformálható előélet (a rendszám és az alvázszám a hirdetésbe kerül; a sablonban kikapcsolható)
    if (t.ids !== false && (f.plate || f.vin)) parts.push(`Leinformálható előélet: ${[f.plate && `Rendszám: ${f.plate}.`, f.vin && `Alvázszám: ${f.vin}.`].filter(Boolean).join(' ')}`);
    if (t.tail && t.tail.trim()) parts.push(t.tail.trim());
    const text = parts.join('\n\n');
    return { text, warnings: lint(text) };
  }

  // a hasznaltauto.hu által tiltott (ár / költség) kifejezések: [{word, line}]
  function lint(text) {
    const out = [];
    String(text || '').split('\n').forEach((ln, i) => {
      let m; PRICE_RE.lastIndex = 0;
      while ((m = PRICE_RE.exec(ln))) out.push({ word: m[0], line: i + 1 });
    });
    return out;
  }
  return { build, lint, slug, done };
});
