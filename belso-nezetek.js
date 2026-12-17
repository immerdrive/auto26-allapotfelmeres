// A belső tér képei és koppintható zónái (az „Autó belső” nézetek). A képek (img/belso/*.webp) saját,
// generált illusztrációk (2048×1536 vászon; a zónák ebben a koordinátarendszerben vannak).
// A zónák sorrendje számít: a később felsoroltak vannak felül (az alsó az „alapzóna”, a felsők a részletek).
// Egy zóna: [név, SVG-útvonal, középpont x, y] – a középpontra kerülnek az áttelepített régi jelölések.
(function () {
  const W = 2048, H = 1536;
  const f = n => +n.toFixed(1);
  const R = (x, y, w, h, r = 18) => [`M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`, x + w / 2, y + h / 2];
  const E = (cx, cy, rx, ry = rx) => [`M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`, cx, cy];
  const Pg = pts => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return ['M' + pts.map(p => p.join(' ')).join('L') + 'Z', f((Math.min(...xs) + Math.max(...xs)) / 2), f((Math.min(...ys) + Math.max(...ys)) / 2)]; };
  const Z = (name, shape) => [name, ...shape];
  const mir = (pts, ax) => pts.map(([x, y]) => [ax - x, y]);

  // ---- 1. Műszerfal ----
  const dash = [
    Z('Műszerfal', Pg([[330, 525], [1720, 520], [1905, 770], [1890, 1000], [1830, 1045], [250, 1050], [150, 950], [135, 760], [200, 600]])),
    Z('A-oszlop (bal)', Pg([[170, 195], [330, 522], [230, 600], [105, 650], [48, 672], [48, 265]])),
    Z('A-oszlop (jobb)', Pg([[1880, 195], [1718, 522], [1830, 590], [1950, 650], [2000, 672], [2000, 265]])),
    Z('Szellőző (bal)', R(195, 620, 145, 90, 22)),
    Z('Szellőző (jobb)', R(1715, 665, 160, 90, 22)),
    Z('Szellőzők (középen)', R(868, 600, 335, 85, 18)),
    Z('Lámpakapcsoló', Pg([[175, 730], [310, 730], [310, 835], [175, 835]])),
    Z('Kesztyűtartó', Pg([[1290, 790], [1880, 770], [1890, 1000], [1830, 1040], [1300, 1035]])),
    Z('Kijelző / rádió', R(885, 725, 310, 175, 14)),
    Z('Klímavezérlő', R(895, 915, 285, 110, 14)),
    Z('Középkonzol (tároló)', Pg([[860, 1030], [1215, 1030], [1195, 1255], [885, 1255]])),
    Z('Középső könyöklő', R(880, 1255, 320, 115, 24)),
    Z('Kormány', E(555, 790, 255, 270)),
    Z('Műszeregység', R(395, 575, 370, 165, 30)),
    Z('Kormányoszlop-kapcsoló', R(660, 855, 110, 70, 14))
  ];
  // ---- 2. Középkonzol ----
  const konzol = [
    Z('Középkonzol', Pg([[720, 70], [1330, 70], [1255, 800], [1250, 1250], [800, 1250], [820, 800]])),
    Z('Tároló / telefontartó', R(845, 100, 370, 170, 20)),
    Z('Gombsor', R(855, 280, 335, 80, 14)),
    Z('Váltókeret', R(850, 395, 350, 365, 40)),
    Z('Váltóharang', Pg([[945, 490], [1165, 490], [1180, 740], [940, 740]])),
    Z('Váltó / váltógomb', E(1055, 425, 70, 75)),
    Z('Kézifék', R(850, 815, 120, 460, 30)),
    Z('Pohártartók', R(1005, 830, 215, 420, 90)),
    Z('Középső könyöklő', R(800, 1250, 460, 225, 40)),
    Z('Első ülés (bal oldaltámasz)', Pg([[520, 705], [630, 715], [780, 900], [790, 1470], [520, 1470]])),
    Z('Első ülés (jobb oldaltámasz)', Pg([[1530, 705], [1420, 715], [1270, 900], [1265, 1470], [1530, 1470]]))
  ];
  // ---- 3. Első ülések (elölnézet + oldalnézet; a bal / jobb ülést a jelölésnél választjuk) ----
  const eloUlesek = [
    Z('Háttámla (elölnézet)', Pg([[330, 430], [690, 420], [800, 460], [860, 650], [855, 900], [820, 1045], [255, 1045], [265, 650]])),
    Z('Háttámla bal oldaltámasza (elölnézet)', Pg([[275, 580], [330, 470], [395, 620], [400, 1040], [300, 1040], [262, 860]])),
    Z('Háttámla jobb oldaltámasza (elölnézet)', Pg([[790, 580], [740, 470], [720, 640], [720, 1040], [820, 1040], [858, 860]])),
    Z('Fejtámla (elölnézet)', R(420, 155, 275, 225, 50)),
    Z('Ülőlap (elölnézet)', Pg([[245, 1050], [865, 1050], [885, 1200], [865, 1292], [260, 1292], [235, 1200]])),
    Z('Ülésváz / sín (elölnézet)', Pg([[225, 1290], [880, 1290], [850, 1375], [250, 1375]])),
    Z('Háttámla (oldalnézet)', Pg([[1485, 880], [1600, 520], [1760, 440], [1860, 490], [1840, 740], [1770, 1120], [1560, 1110]])),
    Z('Fejtámla (oldalnézet)', Pg([[1655, 185], [1840, 170], [1840, 390], [1670, 400]])),
    Z('Ülőlap (oldalnézet)', Pg([[1030, 1100], [1060, 1010], [1180, 945], [1330, 940], [1560, 1075], [1590, 1150], [1100, 1180], [1040, 1150]])),
    Z('Ülésállító / burkolat (oldalnézet)', Pg([[1090, 1175], [1730, 1130], [1730, 1290], [1120, 1335], [1090, 1250]])),
    Z('Ülésváz / sín (oldalnézet)', R(1090, 1330, 610, 70, 10))
  ];
  // ---- 4. Hátsó ülések ----
  const hatUlesek = [
    Z('Háttámla (bal)', Pg([[330, 410], [800, 400], [820, 1010], [330, 1020]])),
    Z('Háttámla (jobb)', Pg([[1250, 400], [1710, 410], [1720, 1020], [1230, 1010]])),
    Z('Középső könyöklő', R(880, 400, 285, 680, 24)),
    Z('Fejtámla (bal)', R(525, 200, 255, 190, 50)),
    Z('Fejtámla (közép)', R(900, 262, 250, 120, 40)),
    Z('Fejtámla (jobb)', R(1270, 200, 265, 190, 50)),
    Z('Ülőlap (bal)', Pg([[150, 1110], [300, 1015], [790, 1035], [790, 1370], [215, 1370], [150, 1250]])),
    Z('Ülőlap (közép)', Pg([[790, 1035], [1260, 1035], [1260, 1370], [790, 1370]])),
    Z('Ülőlap (jobb)', Pg([[1900, 1110], [1750, 1015], [1260, 1035], [1260, 1370], [1835, 1370], [1900, 1250]])),
    Z('Biztonsági öv (bal)', Pg([[400, 395], [478, 400], [412, 1050], [340, 1050]])),
    Z('Biztonsági öv (jobb)', Pg([[1572, 400], [1645, 395], [1712, 1050], [1645, 1050]]))
  ];
  // ---- 5. Ajtókárpitok (négy ajtó; a jobb oldaliak a bal oldaliak tükörképei) ----
  const doorZ = (side, pre, d, ax) => {
    const m = pts => ax ? mir(pts, ax) : pts;
    const rect = (x, y, w, h, r = 14) => ax ? R(ax - x - w, y, w, h, r) : R(x, y, w, h, r);
    const ell = (cx, cy, rx) => ax ? E(ax - cx, cy, rx) : E(cx, cy, rx);
    return [
      Z(`${pre} – kárpit`, Pg(m(d.base))),
      Z(`${pre} – díszléc`, rect(...d.trim)),
      Z(`${pre} – karfa`, rect(...d.arm, 40)),
      Z(`${pre} – zseb`, rect(...d.pocket, 30)),
      Z(`${pre} – hangszóró`, ell(...d.spk)),
      Z(`${pre} – kilincs`, rect(...d.handle)),
      Z(`${pre} – ablakkapcsolók`, rect(...d.sw))
    ];
  };
  const front = { base: [[120, 150], [940, 170], [990, 560], [960, 690], [850, 735], [330, 735], [190, 650], [115, 300]], trim: [150, 165, 440, 70], arm: [185, 380, 610, 125], pocket: [440, 530, 330, 110], spk: [845, 600, 95], handle: [590, 175, 215, 110], sw: [555, 355, 235, 60] };
  const rear = { base: [[130, 820], [940, 830], [985, 1330], [930, 1430], [640, 1455], [420, 1450], [340, 1380]], trim: [200, 870, 470, 70], arm: [300, 1065, 540, 140], pocket: [620, 1230, 270, 150], spk: [870, 1315, 95], handle: [680, 890, 230, 95], sw: [655, 1040, 150, 70] };
  const ajtok = [...doorZ('l', 'Bal első ajtó', front), ...doorZ('r', 'Jobb első ajtó', front, 2054), ...doorZ('l', 'Bal hátsó ajtó', rear), ...doorZ('r', 'Jobb hátsó ajtó', rear, 2054)];
  // ---- 6. Tetőkárpit ----
  const teto = [
    Z('Mennyezet', Pg([[245, 100], [1805, 100], [1925, 300], [1900, 1300], [1800, 1445], [455, 1445], [140, 1300], [125, 300]])),
    Z('A-oszlop (bal)', Pg([[125, 185], [330, 250], [425, 600], [445, 800], [250, 870], [125, 920]])),
    Z('A-oszlop (jobb)', Pg([[1923, 185], [1718, 250], [1623, 600], [1603, 800], [1798, 870], [1923, 920]])),
    Z('B-oszlop (bal)', Pg([[150, 1000], [460, 830], [500, 960], [190, 1125]])),
    Z('B-oszlop (jobb)', Pg([[1898, 1000], [1588, 830], [1548, 960], [1858, 1125]])),
    Z('Napfénytető', Pg([[640, 600], [1415, 610], [1400, 885], [690, 885]])),
    Z('Belső tükör', R(845, 100, 355, 165, 30)),
    Z('Napellenző (bal)', R(415, 310, 445, 190, 40)),
    Z('Napellenző (jobb)', R(1190, 310, 445, 190, 40)),
    Z('Olvasólámpák (elöl)', R(900, 310, 230, 240, 24)),
    Z('Kapaszkodó (bal első)', R(440, 545, 115, 230, 30)),
    Z('Kapaszkodó (jobb első)', R(1495, 545, 115, 230, 30)),
    Z('Kapaszkodó (bal hátsó)', R(560, 1065, 85, 170, 24)),
    Z('Kapaszkodó (jobb hátsó)', R(1415, 1065, 85, 170, 24)),
    Z('Hátsó lámpa', R(930, 970, 210, 115, 24))
  ];
  // ---- 7. Padló és csomagtér ----
  const padlo = [
    Z('Utastér padló', Pg([[540, 75], [1480, 75], [1535, 740], [510, 740]])),
    Z('Középalagút / konzol alja', Pg([[945, 100], [1130, 100], [1110, 705], [965, 705]])),
    Z('Pedálok', R(725, 105, 190, 105, 16)),
    Z('Lábtámasz', R(655, 120, 70, 115, 12)),
    Z('Szőnyeg (sofőr)', R(650, 200, 285, 195, 30)),
    Z('Szőnyeg (anyósülés)', R(1135, 130, 300, 270, 30)),
    Z('Szőnyeg (hátul bal)', R(625, 620, 305, 140, 24)),
    Z('Szőnyeg (hátul jobb)', R(1125, 620, 305, 140, 24)),
    Z('Csomagtér padló', Pg([[775, 1045], [1275, 1045], [1330, 1360], [715, 1360]])),
    Z('Csomagtér oldalburkolat (bal)', Pg([[570, 1060], [770, 1045], [715, 1360], [560, 1330], [545, 1200]])),
    Z('Csomagtér oldalburkolat (jobb)', Pg([[1480, 1060], [1280, 1045], [1330, 1360], [1490, 1330], [1500, 1200]])),
    Z('Hátsó ülés háttámlája (csomagtér felől)', Pg([[680, 925], [1370, 925], [1275, 1045], [775, 1045]])),
    Z('Pótkerékfedél', E(1030, 1215, 170, 160)),
    Z('Rögzítőfül (bal)', E(735, 1100, 42)),
    Z('Rögzítőfül (jobb)', E(1325, 1100, 42)),
    Z('Csomagtér küszöb', R(660, 1345, 730, 70, 20))
  ];

  window.INT_VIEWS = [
    { id: 'muszerfal', title: 'Műszerfal', img: 'img/belso/1-muszerfal.webp', zones: dash },
    { id: 'konzol', title: 'Konzol', img: 'img/belso/2-konzol.webp', zones: konzol },
    { id: 'ulesek-elol', title: 'Első ülés', img: 'img/belso/3-ulesek-elol.webp', zones: eloUlesek, sided: true },
    { id: 'ulesek-hatul', title: 'Hátsó ülés', img: 'img/belso/4-ulesek-hatul.webp', zones: hatUlesek },
    { id: 'ajtok', title: 'Ajtók', img: 'img/belso/5-ajtok.webp', zones: ajtok },
    { id: 'tetokarpit', title: 'Tető', img: 'img/belso/6-tetokarpit.webp', zones: teto },
    { id: 'padlo', title: 'Padló, csomagtér', img: 'img/belso/7-padlo-csomagter.webp', zones: padlo }
  ].map(v => ({ ...v, w: W, h: H, hit: v.zones.map(z => z[1]) }));
})();
