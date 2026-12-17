// A kiterített autó BELSEJE (saját, kódból rajzolt séma; nincs licencelt kép). Felülnézet középen
// (eleje fent, bal oldali kormány), az ajtókárpitok kihajtva oldalt, a mennyezet fent, a csomagtér lent.
// Ugyanazt a szerkezetet adja, mint a car.js: fill (látható rajz), zones (koppintható elemek), hit (sziluett).
// A színek CSS-változók (világos / sötét: .car-body, .car-rubber, .car-line, .car-label).
(function () {
  const W = 980, H = 1190;
  const rr = (x, y, w, h, r = 16) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
  const circ = (cx, cy, r) => `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;
  // [név, útvonal, kitöltés-osztály, felirat [x, y, szöveg]]
  const Z = [
    ['Mennyezet', rr(330, 40, 320, 110, 30), 'car-body', [490, 102, 'Mennyezet']],
    ['Padló / szőnyeg', rr(270, 180, 440, 760, 44), 'car-body', null],
    ['Műszerfal', rr(290, 200, 400, 84, 26), 'car-rubber', [490, 252, 'Műszerfal']],
    ['Kesztyűtartó', rr(536, 218, 140, 52, 10), 'car-body', [606, 252, 'Kesztyűtartó']],
    ['Kormány', circ(365, 338, 46), 'car-body', [365, 344, 'Kormány']],
    ['Középkonzol', rr(445, 310, 110, 340, 22), 'car-rubber', [500, 600, 'Konzol']],
    ['Váltó / váltógomb', circ(500, 420, 36), 'car-body', [500, 426, 'Váltó']],
    ['Bal első ülés', rr(300, 400, 130, 240, 22), 'car-rubber', [365, 525, 'Bal első']],
    ['Jobb első ülés', rr(570, 400, 120, 240, 22), 'car-rubber', [630, 525, 'Jobb első']],
    ['Hátsó ülés', rr(300, 720, 380, 150, 24), 'car-rubber', [490, 802, 'Hátsó ülés']],
    ['Bal első ajtókárpit', rr(50, 340, 190, 250, 28), 'car-body', [145, 470, 'Bal első ajtó']],
    ['Bal hátsó ajtókárpit', rr(50, 620, 190, 250, 28), 'car-body', [145, 750, 'Bal hátsó ajtó']],
    ['Jobb első ajtókárpit', rr(740, 340, 190, 250, 28), 'car-body', [835, 470, 'Jobb első ajtó']],
    ['Jobb hátsó ajtókárpit', rr(740, 620, 190, 250, 28), 'car-body', [835, 750, 'Jobb hátsó ajtó']],
    ['Csomagtér', rr(300, 990, 380, 170, 28), 'car-body', [490, 1082, 'Csomagtér']]
  ];
  const shape = ([, d, cls]) => `<path class="${cls} car-line" d="${d}" stroke-width="2"/>`;
  const label = ([, , , l]) => l ? `<text x="${l[0]}" y="${l[1]}" text-anchor="middle">${l[2]}</text>` : '';
  window.INT_ART = {
    w: W, h: H,
    fill: `<g pointer-events="none">${Z.map(shape).join('')}</g>`,
    zones: Z.map(([n, d]) => [n, d]),
    lines: `<g class="car-label" pointer-events="none" font-size="25" font-family="system-ui,sans-serif" font-weight="600">${Z.map(label).join('')}<text x="490" y="168" text-anchor="middle" font-size="20">▲ eleje</text></g>`,
    hit: Z.map(z => z[1])
  };
})();
