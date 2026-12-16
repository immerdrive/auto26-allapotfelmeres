/* VehicleBuddy – szerződés-motor. Tiszta függvények (böngészőben és node-ban is fut): a sablon (adat) + az adatok → kitöltött blokkok.
   A sablon szövegét NEM mi írjuk: az A26 jóváhagyott szövege kerül a `szerzodes-sablonok.js`-be; a motor csak a {{mező}} jelölőket tölti ki.
   Szabályok: a kézzel kitöltendő (személyes) mezők pontozott vonalat kapnak, a hiányzó kötelező mezők jelölve vannak (és összesítve). */
(function (root) {
  'use strict';
  // Személyes adat: a szerződés nem tölti ki magától (okmányadat csak a naplózott megnyitással érhető el); pontozott vonal marad.
  const MANUAL = new Set(['seller.address', 'seller.id_number', 'seller.mother_name', 'seller.birth', 'seller.bank',
    'buyer.address', 'buyer.id_number', 'buyer.mother_name', 'buyer.birth', 'car.engine_no', 'car.docs_no', 'car.keys']);
  // Nem kötelező mezők: üresen az itt megadott szöveg áll.
  const OPTIONAL = { 'deal.deposit': 'nincs', 'deal.note': '–', 'settlement.costs': '0 Ft' };
  const LABELS = { 'company.name': 'Cégnév', 'company.address': 'Cím (cégadat)', 'company.tax_no': 'Adószám (cégadat)', 'seller.name': 'Eladó / tulajdonos neve', 'seller.phone': 'Eladó telefonja', 'seller.email': 'Eladó e-mail-címe',
    'buyer.name': 'Vevő neve', 'buyer.phone': 'Vevő telefonja', 'buyer.email': 'Vevő e-mail-címe', 'car.make': 'Gyártmány', 'car.model': 'Típus', 'car.plate': 'Rendszám', 'car.vin': 'Alvázszám', 'car.year': 'Évjárat', 'car.km': 'Futásteljesítmény',
    'deal.price': 'Ár', 'deal.price_words': 'Ár betűvel', 'deal.deposit': 'Foglaló', 'deal.payment': 'Fizetési mód', 'deal.date': 'Dátum', 'deal.place': 'Helyszín', 'deal.note': 'Megjegyzés',
    'seller.address': 'Eladó lakcíme (kézi)', 'seller.id_number': 'Eladó okmányszáma (kézi)', 'seller.mother_name': 'Eladó anyja neve (kézi)', 'seller.birth': 'Eladó születési adatai (kézi)', 'seller.bank': 'Eladó bankszámlaszáma (kézi)',
    'buyer.address': 'Vevő lakcíme (kézi)', 'buyer.id_number': 'Vevő okmányszáma (kézi)', 'buyer.mother_name': 'Vevő anyja neve (kézi)', 'buyer.birth': 'Vevő születési adatai (kézi)',
    'car.engine_no': 'Motorszám (kézi)', 'car.docs_no': 'Forgalmi száma (kézi)', 'car.keys': 'Kulcsok száma (kézi)',
    'consignment.start': 'Bizomány kezdete', 'consignment.until': 'Bizomány lejárata', 'consignment.commission': 'Jutalék', 'settlement.price': 'Eladási ár', 'settlement.commission': 'Jutalék', 'settlement.costs': 'Levonandó költségek', 'settlement.payout': 'Kifizetendő összeg' };

  // Magyar számnév (0 ≤ n < 1 milliárd). 2000 fölött a tagok kötőjellel (kétezer-ötszáz), alatta egybe (ezerötszáz).
  const ONES = ['', 'egy', 'kettő', 'három', 'négy', 'öt', 'hat', 'hét', 'nyolc', 'kilenc'];
  const TENS = ['', 'tíz', 'húsz', 'harminc', 'negyven', 'ötven', 'hatvan', 'hetven', 'nyolcvan', 'kilencven'];
  const TEN_PRE = ['', 'tizen', 'huszon', 'harminc', 'negyven', 'ötven', 'hatvan', 'hetven', 'nyolcvan', 'kilencven'];
  function under1000(n, tail) {
    const hu = Math.floor(n / 100), r = n % 100, t = Math.floor(r / 10), o = r % 10, one = o === 2 ? (tail ? 'kettő' : 'két') : ONES[o];
    let s = hu ? (hu === 1 ? '' : hu === 2 ? 'két' : ONES[hu]) + 'száz' : '';
    if (t === 0) s += one; else if (o === 0) s += TENS[t]; else s += TEN_PRE[t] + one;
    return s;
  }
  function huNumber(n) {
    n = Math.round(+n);
    if (!isFinite(n) || n < 0 || n >= 1e9) return '';
    if (n === 0) return 'nulla';
    const m = Math.floor(n / 1e6), th = Math.floor(n / 1000) % 1000, r = n % 1000, parts = [];
    if (m) parts.push(under1000(m, false) + 'millió');
    if (th) parts.push(th === 1 ? 'ezer' : under1000(th, false) + 'ezer');
    if (r) parts.push(under1000(r, true));
    return n > 2000 ? parts.join('-') : parts.join('');
  }

  // A sablon blokkjai: {h:'cím'} | {p:'szöveg'} | {li:'pont'} | {sig:['Bal felirat','Jobb felirat']}; a szövegben {{kulcs}}.
  function fill(text, data, missing) {
    const out = [], re = /\{\{\s*([\w.]+)\s*\}\}/g; let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) out.push({ t: 'text', v: text.slice(last, m.index) });
      const k = m[1], v = data[k] == null ? '' : String(data[k]).trim();
      if (MANUAL.has(k)) out.push({ t: 'blank', key: k });
      else if (v) out.push({ t: 'text', v });
      else if (k in OPTIONAL) out.push({ t: 'text', v: OPTIONAL[k] });
      else { const label = LABELS[k] || k; out.push({ t: 'missing', key: k, label }); if (!missing.includes(label)) missing.push(label); }
      last = m.index + m[0].length;
    }
    if (last < text.length) out.push({ t: 'text', v: text.slice(last) });
    return out;
  }
  function render(tpl, data) {
    const missing = [];
    const blocks = tpl.blocks.map(b => b.sig ? { sig: b.sig.map(s => fill(s, data, missing)) } : b.h != null ? { h: fill(b.h, data, missing) } : b.li != null ? { li: fill(b.li, data, missing) } : { p: fill(b.p, data, missing) });
    return { title: tpl.title, sample: !!tpl.sample, blocks, missing };
  }
  // Az adatbázisbeli sablon (`templates.body`) egyszerű szövegformátuma → blokkok. Üres sor választja el a bekezdéseket;
  // `# cím` = címsor, `- pont` = felsorolás, `---aláírás: Bal | Jobb` = aláírássor. Az A26 jóváhagyott szövege így viszi be magát kódváltoztatás nélkül.
  function parseBody(text) {
    const blocks = []; let para = [];
    const flush = () => { if (para.length) { blocks.push({ p: para.join(' ') }); para = []; } };
    for (const raw of String(text || '').split(/\r?\n/)) {
      const l = raw.trim();
      if (!l) flush();
      else if (l.startsWith('# ')) { flush(); blocks.push({ h: l.slice(2).trim() }); }
      else if (l.startsWith('- ')) { flush(); blocks.push({ li: l.slice(2).trim() }); }
      else if (/^---\s*aláírás\s*:/i.test(l)) { flush(); blocks.push({ sig: l.replace(/^---\s*aláírás\s*:/i, '').split('|').map(x => x.trim()).filter(Boolean).slice(0, 2) }); }
      else para.push(l);
    }
    flush(); return blocks;
  }
  // A kitöltött szerződés egyszerű szöveges példánya (a `contracts.body` oszlopba): a hiányzó mező [címke], a kézi mező pontozott.
  function toText(r) {
    const line = parts => parts.map(x => x.t === 'text' ? x.v : x.t === 'blank' ? '………………' : '[' + x.label + ']').join('');
    return [r.title, ''].concat(r.blocks.map(b => b.h ? '\n' + line(b.h) : b.li ? '- ' + line(b.li) : b.sig ? '\n' + b.sig.map(line).join('        ') : line(b.p))).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  // A blokkok vissza szövegformátumba (kiindulás a szerkesztőhöz a MINTA sablonból): a `parseBody` fordítottja.
  function toBody(blocks) {
    return (blocks || []).map(b => b.h != null ? '# ' + b.h : b.li != null ? '- ' + b.li : b.sig ? '---aláírás: ' + b.sig.join(' | ') : b.p).join('\n\n').replace(/\n\n(- )/g, '\n$1').replace(/(- [^\n]*)\n\n(?=- )/g, '$1\n');
  }
  // A szövegben használt {{kulcsok}}; az ismeretlenek (nincs a LABELS-ben) sablonhibák.
  function keysIn(text) { const out = [], re = /\{\{\s*([\w.]+)\s*\}\}/g; let m; while ((m = re.exec(String(text || '')))) if (!out.includes(m[1])) out.push(m[1]); return out; }
  const digits = v => { const n = parseInt(String(v == null ? '' : v).replace(/\D/g, ''), 10); return isNaN(n) ? null : n; };
  const money = n => n == null ? '' : new Intl.NumberFormat('hu-HU').format(n).replace(/ | /g, ' ') + ' Ft';
  const moneyWords = n => n == null ? '' : huNumber(n) + ' forint';

  const api = { toBody, keysIn, parseBody, toText, huNumber, render, fill, digits, money, moneyWords, MANUAL, OPTIONAL, LABELS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Szerzodes = api;
})(typeof window !== 'undefined' ? window : globalThis);
