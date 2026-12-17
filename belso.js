// A kiterített autó BELSEJE (saját, kódból rajzolt séma; nincs licencelt kép). Felülnézet középen
// (eleje fent, bal oldali kormány), az ajtókárpitok kihajtva oldalt, a mennyezet fent, a csomagtér lent.
// Ugyanazt a szerkezetet adja, mint a car.js: fill (látható rajz), zones (koppintható elemek), lines (feliratok),
// hit (sziluett). Az apró részletek (szellőző, gombok, varrás) csak díszek: nem koppinthatók (pointer-events:none).
// A színek CSS-változók (világos / sötét): .car-body, .car-rubber, .car-line, .car-guide, .car-label.
(function () {
  const W = 980, H = 1190;
  const rr = (x, y, w, h, r = 16) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
  const circ = (cx, cy, r) => `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;
  const L = (d, cls = 'car-guide', w = 1.5) => `<path class="${cls}" d="${d}" fill="none" stroke-width="${w}" stroke-linecap="round"/>`;
  const F = (d, cls, w = 1.5) => `<path class="${cls} car-line" d="${d}" stroke-width="${w}"/>`;
  const G = (d, cls = 'car-rubber', w = 1.5) => `<path class="${cls} car-guide" d="${d}" stroke-width="${w}"/>`;

  // fejtámla + háttámla (a háttámla alsó széle felé) és ülőlap: kiemelt oldaltámaszokkal
  const seatCushion = (x, y, w, h) => rr(x, y, w, h, 30);
  const seatBack = (x, y, w, h) => rr(x, y, w, h, 26) + rr(x + w * 0.27, y + h - 4, w * 0.46, 28, 12);   // + fejtámla
  // ajtókárpit: lejtős felső él (ablakpárkány), karfa, kilincs, kapcsoló-blokk, hangszóró, zseb
  const doorPath = (x, y, w, h, side) => {   // side: 'l' = a bal oldalon (a kabinhoz a jobb éle), 'r' = tükrözve
    const a = side === 'l' ? x : x + w, b = side === 'l' ? x + w : x, s = side === 'l' ? 1 : -1;
    return `M${a + s * 34} ${y}L${b - s * 4} ${y + 26}L${b} ${y + h - 30}Q${b} ${y + h} ${b - s * 30} ${y + h}L${a + s * 30} ${y + h}Q${a} ${y + h} ${a} ${y + h - 30}L${a} ${y + 34}Q${a} ${y} ${a + s * 34} ${y}Z`;
  };
  const doorDecor = (x, y, w, h, side) => {
    const s = side === 'l' ? 1 : -1, ox = side === 'l' ? x : x + w;   // ox: a külső él
    const px = (dx, ww = 0) => side === 'l' ? ox + dx : ox - dx - ww;
    return [
      G(rr(px(18, w - 70), y + 60, w - 70, 34, 14), 'car-body'),              // ablakkapcsoló-sor
      G(rr(px(22, 26), y + 66, 26, 22, 6)) + G(rr(px(56, 26), y + 66, 26, 22, 6)),
      G(rr(px(14, w - 40), y + h * 0.5 - 14, w - 40, 44, 18), 'car-body'),     // karfa
      L(`M${px(20)} ${y + h * 0.5 + 8}H${px(w - 36)}`),
      G(rr(px(24, 70), y + 104, 70, 16, 8), 'car-body'),                       // kilincs
      G(circ(px(w * 0.5), y + h - 40, 20)) + L(`M${px(w * 0.5)} ${y + h - 40}m-9 0h18M${px(w * 0.5)} ${y + h - 49}v18`, 'car-guide', 1)   // hangszóró
    ].join('');
  };

  // [név, útvonal, kitöltés-osztály, felirat [x, y, szöveg] | null]
  const Z = [
    ['Mennyezet', rr(320, 30, 340, 120, 44), 'car-body', [490, 140, 'Mennyezet']],
    ['Padló / szőnyeg', 'M340 176Q490 156 640 176C694 182 714 240 714 330L714 800C714 892 692 940 650 946L330 946C288 940 266 892 266 800L266 330C266 240 286 182 340 176Z', 'car-body', null],
    ['Műszerfal', 'M290 200Q490 170 690 200L704 294Q490 264 276 294Z', 'car-rubber', null],
    ['Kijelző / rádió', rr(440, 206, 100, 52, 8), 'car-body', [490, 238, 'Kijelző']],
    ['Kesztyűtartó', rr(554, 222, 126, 54, 12), 'car-body', [617, 257, 'Kesztyű']],
    ['Kormány', circ(365, 350, 54), 'car-body', null],
    ['Középkonzol', rr(436, 300, 108, 360, 28), 'car-rubber', [490, 640, 'Konzol']],
    ['Váltó / váltógomb', circ(490, 432, 24), 'car-body', null],
    ['Bal első ülés (ülőlap)', seatCushion(298, 450, 124, 130), 'car-rubber', [360, 520, 'Bal első']],
    ['Bal első ülés (háttámla)', seatBack(298, 588, 124, 100), 'car-rubber', null],
    ['Jobb első ülés (ülőlap)', seatCushion(558, 450, 124, 130), 'car-rubber', [620, 520, 'Jobb első']],
    ['Jobb első ülés (háttámla)', seatBack(558, 588, 124, 100), 'car-rubber', null],
    ['Hátsó ülés (ülőlap)', seatCushion(298, 738, 384, 84), 'car-rubber', [490, 790, 'Hátsó ülés']],
    ['Hátsó ülés (háttámla)', rr(298, 828, 384, 84, 26) + rr(344, 908, 64, 26, 12) + rr(458, 908, 64, 26, 12) + rr(572, 908, 64, 26, 12), 'car-rubber', null],
    ['Bal első ajtókárpit', doorPath(40, 330, 206, 262, 'l'), 'car-body', [143, 528, 'Bal első ajtó']],
    ['Bal hátsó ajtókárpit', doorPath(40, 620, 206, 262, 'l'), 'car-body', [143, 818, 'Bal hátsó ajtó']],
    ['Jobb első ajtókárpit', doorPath(734, 330, 206, 262, 'r'), 'car-body', [837, 528, 'Jobb első ajtó']],
    ['Jobb hátsó ajtókárpit', doorPath(734, 620, 206, 262, 'r'), 'car-body', [837, 818, 'Jobb hátsó ajtó']],
    ['Csomagtér', rr(296, 984, 388, 176, 34), 'car-body', [490, 1146, 'Csomagtér']]
  ];
  // díszek: nem koppinthatók, csak segítik a tájékozódást
  const decor = [
    // mennyezet: napfénytető + olvasólámpák
    G(rr(372, 50, 236, 64, 22), 'car-glass'), L('M490 50V114', 'car-guide', 1), G(circ(352, 132, 7)) + G(circ(628, 132, 7)),
    // műszerfal: műszeregység, szellőzők, légzsák-fedél
    G(rr(310, 212, 112, 46, 16), 'car-body') + G(circ(344, 235, 15), 'car-glass') + G(circ(388, 235, 15), 'car-glass'),
    ...[[418, 214], [548, 214], [300, 266], [660, 266]].map(([x, y]) => L(`M${x} ${y}h14M${x} ${y + 6}h14M${x} ${y + 12}h14`)),
    // középkonzol: váltó-harang, kézifék, pohártartók, gombsor
    G(circ(490, 432, 42)),
    G(rr(480, 506, 20, 82, 9), 'car-body'), L('M490 512V582', 'car-guide', 1),
    G(circ(462, 616, 15), 'car-body') + G(circ(518, 616, 15), 'car-body'),
    L('M452 300h12M474 300h12M496 300h12M518 300h12', 'car-guide', 3),
    // kormány: gyűrű, küllők, agy (a zóna a teljes korong)
    G(circ(365, 350, 54), 'car-rubber', 1.5) + G(circ(365, 350, 38), 'car-body', 1.5),
    G(rr(317, 344, 96, 14, 6), 'car-rubber') + G(rr(358, 350, 14, 48, 6), 'car-rubber'),
    G(circ(365, 350, 17), 'car-body', 1.5),
    // ülések: oldaltámaszok, varrás
    ...[[298, 450], [558, 450]].map(([x, y]) => L(`M${x + 24} ${y + 14}V${y + 116}M${x + 100} ${y + 14}V${y + 116}`) + L(`M${x + 24} ${y + 138}V${y + 232}M${x + 100} ${y + 138}V${y + 232}`)),
    L('M322 746V814M410 746V814M498 746V814M586 746V814M660 746V814', 'car-guide', 1),
    L('M322 836V904M410 836V904M498 836V904M586 836V904M660 836V904', 'car-guide', 1),
    // ajtók
    doorDecor(40, 330, 206, 262, 'l'), doorDecor(40, 620, 206, 262, 'l'), doorDecor(734, 330, 206, 262, 'r'), doorDecor(734, 620, 206, 262, 'r'),
    // csomagtér: pótkerék-mélyedés, rögzítők
    G(circ(490, 1062, 64), 'car-rubber') + G(circ(490, 1062, 36), 'car-body') + G(circ(490, 1062, 8), 'car-rubber'),
    G(rr(316, 1004, 40, 20, 6), 'car-body') + G(rr(624, 1004, 40, 20, 6), 'car-body')
  ];
  const shape = ([, d, cls]) => F(d, cls, 2);
  const label = ([, , , l]) => l ? `<text x="${l[0]}" y="${l[1]}" text-anchor="middle">${l[2]}</text>` : '';
  window.INT_ART = {
    w: W, h: H,
    fill: `<g pointer-events="none">${Z.map(shape).join('')}${decor.join('')}</g>`,
    zones: Z.map(([n, d]) => [n, d]),
    lines: `<g class="car-label" pointer-events="none" font-size="27" font-family="system-ui,sans-serif" font-weight="600">${Z.map(label).join('')}<text x="490" y="22" text-anchor="middle" font-size="20">▲ eleje</text></g>`,
    hit: Z.map(z => z[1])
  };
})();
