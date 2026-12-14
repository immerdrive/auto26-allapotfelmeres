#!/usr/bin/env python3
"""Autó-ábra generátor az Auto26 sérülés-jelölőhöz.

Saját, kódból rajzolt szedán-sziluett (nincs licencelt kép). Ugyanabból a
geometriából készül:
  - a vonalas rajz (SVG),
  - a koppintható panel-zónák (pontosan a varratvonalakig érnek),
  - a sziluett (csak az autóra lehet jelölést tenni).

Kimenet: ../car.js  (window.CAR_ART). Futtatás:  python3 tools/gen-car.py
Csak a standard könyvtárat használja.
"""
import json
import math
import os

# ---------------------------------------------------------------- geometria


class C:
    """Köbös Bézier-görbe."""

    def __init__(self, *p):
        self.p = p

    def at(self, t):
        a, b, c, d = self.p
        u = 1 - t
        return (u ** 3 * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t ** 3 * d[0],
                u ** 3 * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t ** 3 * d[1])

    def pts(self, n=28):
        return [self.at(i / n) for i in range(n + 1)]

    def split(self, t):
        a, b, c, d = self.p
        ab, bc, cd = lerp(a, b, t), lerp(b, c, t), lerp(c, d, t)
        abc, bcd = lerp(ab, bc, t), lerp(bc, cd, t)
        m = lerp(abc, bcd, t)
        return C(a, ab, abc, m), C(m, bcd, cd, d)

    def rev(self):
        return C(*self.p[::-1])


class L:
    """Egyenes szakasz."""

    def __init__(self, a, b):
        self.p = (a, b)

    def at(self, t):
        return lerp(self.p[0], self.p[1], t)

    def pts(self, n=1):
        return [self.p[0], self.p[1]]

    def split(self, t):
        m = self.at(t)
        return L(self.p[0], m), L(m, self.p[1])

    def rev(self):
        return L(self.p[1], self.p[0])


def lerp(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def cut(seg, axis, val):
    """A szegmenst ott vágja ketté, ahol a koordináta (0=x, 1=y) = val (monoton szakaszon)."""
    lo, hi = 0.0, 1.0
    s0 = seg.at(0)[axis]
    s1 = seg.at(1)[axis]
    up = s1 > s0
    for _ in range(60):
        m = (lo + hi) / 2
        v = seg.at(m)[axis]
        if (v < val) == up:
            lo = m
        else:
            hi = m
    t = (lo + hi) / 2
    a, b = seg.split(t)
    return a, b, seg.at(t)


def chain(*segs):
    out = []
    for s in segs:
        pts = s.pts() if hasattr(s, 'pts') else list(s)
        if out and pts and math.dist(out[-1], pts[0]) < 0.01:
            pts = pts[1:]
        out.extend(pts)
    if len(out) > 2 and math.dist(out[0], out[-1]) < 0.01:
        out.pop()
    return out


def mirror_join(half):
    """Az x>=0 félből (x=0-tól x=0-ig) szimmetrikus zárt alakzat."""
    m = [(-x, y) for x, y in reversed(half)]
    if math.dist(m[0], half[-1]) < 0.01:
        m = m[1:]
    if math.dist(m[-1], half[0]) < 0.01:
        m = m[:-1]
    return half + m


def mx(pts):
    return [(-x, y) for x, y in pts]


def circle(cx, cy, r, n=56):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def rrect(x0, y0, x1, y1, r, n=6):
    pts = []
    for cx, cy, a0 in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def smooth(pts, closed=True, k=0.22):
    """Pontsorból Catmull–Rom jellegű sima görbe (pontlista)."""
    n = len(pts)
    out = []
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        p0 = pts[(i - 1) % n] if closed or i > 0 else pts[i]
        p1, p2 = pts[i], pts[(i + 1) % n]
        p3 = pts[(i + 2) % n] if closed or i + 2 < n else p2
        c1 = (p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k)
        c2 = (p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k)
        seg = C(p1, c1, c2, p2).pts(10)
        out.extend(seg if not out else seg[1:])
    if closed:
        out.pop()
    return out


def area(poly):
    return sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1]
               for i in range(len(poly))) / 2


def inset(poly, d):
    """Zárt sokszög befelé tolása d-vel (díszítéshez: üvegek)."""
    s = 1 if area(poly) > 0 else -1
    n = len(poly)
    out = []
    for i in range(n):
        a, b, c = poly[i - 1], poly[i], poly[(i + 1) % n]
        def nrm(p, q):
            dx, dy = q[0] - p[0], q[1] - p[1]
            ln = math.hypot(dx, dy) or 1
            return (-dy / ln * s, dx / ln * s)
        n1, n2 = nrm(a, b), nrm(b, c)
        nx, ny = n1[0] + n2[0], n1[1] + n2[1]
        ln = math.hypot(nx, ny) or 1
        nx, ny = nx / ln, ny / ln
        cosh = max(0.35, nx * n1[0] + ny * n1[1])
        out.append((b[0] + nx * d / cosh, b[1] + ny * d / cosh))
    return out


# ---------------------------------------------------------------- nézetek
# Minden nézet saját koordinátarendszerben készül, a végén kerül a helyére.
# Egység: kb. 1 px = 5,8 mm (840 px hosszú, 317 px széles, 245 px magas szedán).

class View:
    def __init__(self):
        self.zones = []   # (név, [sokszög, ...])  – több sokszög = evenodd lyuk
        self.draw = []    # (osztály, pontok, zárt?)
        self.hit = []     # sziluett-sokszögek (ide lehet jelölést tenni)
        self.labels = []

    def z(self, name, *polys):
        self.zones.append((name, list(polys)))

    def d(self, cls, pts, closed=True):
        self.draw.append((cls, pts, closed))

    def mapped(self, f, swap=None):
        v = View()
        sw = (lambda n: n) if swap is None else swap
        v.zones = [(sw(n), [[f(p) for p in poly] for poly in polys]) for n, polys in self.zones]
        v.draw = [(c, [f(p) for p in pts], cl) for c, pts, cl in self.draw]
        v.hit = [[f(p) for p in poly] for poly in self.hit]
        return v


def wheel(v, cx, cy, name):
    tire = circle(cx, cy, 62)
    v.d('tire', tire)
    v.d('rim', circle(cx, cy, 43))
    v.d('d', circle(cx, cy, 36))
    v.d('d', circle(cx, cy, 10))
    for i in range(5):
        a = math.radians(-90 + 72 * i)
        for da in (-0.13, 0.13):
            v.d('d', [(cx + 12 * math.cos(a + da * 2.2), cy + 12 * math.sin(a + da * 2.2)),
                      (cx + 35 * math.cos(a + da), cy + 35 * math.sin(a + da))], False)
    v.hit.append(tire)
    v.z(name, tire)


def side_view():
    """Jobb oldal, eleje jobbra. x: 0 (hátul) … 840 (elöl), y: 0 (tető) … 260 (talaj)."""
    v = View()
    deck = C((30, 100), (70, 94), (120, 90), (160, 89))
    cout = C((160, 89), (212, 76), (252, 34), (305, 22))
    roof = C((305, 22), (365, 13), (425, 13), (470, 19))
    aout = C((470, 19), (520, 32), (560, 66), (592, 88))
    hood = C((592, 88), (680, 96), (760, 104), (800, 116))
    nose = C((800, 116), (818, 121), (832, 134), (837, 150))
    fface = C((837, 150), (843, 178), (838, 206), (826, 221))
    flow = L((826, 221), (768, 224))

    def arch(cx):
        return (C((cx + 78, 224), (cx + 80, 172), (cx + 48, 130), (cx, 130)),
                C((cx, 130), (cx - 48, 130), (cx - 80, 172), (cx - 78, 224)))
    fa_r, fa_l = arch(690)
    ra_r, ra_l = arch(190)
    sillb = L((612, 224), (268, 224))
    rlow = L((112, 224), (24, 214))
    rf2 = C((24, 214), (12, 200), (4, 176), (6, 150))
    rf1 = C((6, 150), (8, 128), (14, 108), (30, 100))
    outline = chain(deck, cout, roof, aout, hood, nose, fface, flow, fa_r, fa_l, sillb, ra_r, ra_l, rlow, rf2, rf1)

    # ablak felső vonala (tetősín alatt) és övvonal
    wt1 = C((200, 95), (240, 72), (268, 42), (314, 33))
    wt2 = C((314, 33), (368, 25), (425, 25), (464, 30))
    wt3 = C((464, 30), (510, 43), (552, 70), (584, 92))
    WA = (584, 92)
    wt1a, wt1b, SR = cut(wt1, 0, 270)
    wt2a, wt2b, SB = cut(wt2, 0, 430)
    couta, coutb, CS = cut(cout, 0, 256)

    # varratok
    rds = [C(SR, (266, 62), (258, 92), (262, 122)), C((262, 122), (266, 150), (278, 180), (282, 210))]
    bseam = L(SB, (434, 210))
    fseam = C(WA, (596, 120), (602, 170), (598, 210))
    hshut = C(WA, (660, 108), (745, 116), (800, 116))
    _, _, A210r = cut(ra_r, 1, 210)
    ra_r1, ra_r2 = cut(ra_r, 1, 210)[:2]       # (268,224)->A210r, A210r->tető
    fa_l1, fa_l2 = cut(fa_l, 1, 210)[:2]       # tető->A210f, A210f->(612,224)
    A210f = fa_l1.p[-1]
    fa_r1, fa_r2, FB = cut(fa_r, 1, 176)       # (768,224)->FB, FB->tető
    ra_l1, ra_l2, BR = cut(ra_l, 1, 186)       # tető->BR, BR->(112,224)
    rf1a, rf1b, K = cut(rf1, 1, 113)           # (6,150)->K, K->(30,100)
    bseam_f = C((837, 150), (808, 150), (782, 158), FB)
    bseam_r = [L((6, 150), (98, 152)), L((98, 152), BR)]

    v.hit.append(outline)
    v.d('body', outline)

    # zónák
    v.z('Csomagtér fedél', chain(deck, L((160, 89), K), rf1b.rev()))
    v.z('Jobb hátsó sárvédő', chain(L(K, (160, 89)), couta, L(CS, SR), *rds, L((282, 210), A210r),
                                    ra_r2, ra_l1, bseam_r[1].rev(), bseam_r[0].rev(), rf1a))
    v.z('Tető', chain(coutb, roof, aout, L((592, 88), WA), wt3.rev(), wt2.rev(), wt1b.rev(), L(SR, CS)))
    v.z('Jobb hátsó ajtó', chain(wt1b, wt2a, bseam, L((434, 210), (282, 210)), rds[1].rev(), rds[0].rev()))
    v.z('Jobb első ajtó', chain(wt2b, wt3, fseam, L((598, 210), (434, 210)), bseam.rev()))
    v.z('Motorháztető', chain(hood, hshut.rev(), L(WA, (592, 88))))
    v.z('Jobb első sárvédő', chain(hshut, nose, bseam_f, fa_r2, fa_l1, L(A210f, (598, 210)), fseam.rev()))
    v.z('Első lökhárító', chain(fface, flow, fa_r1, bseam_f.rev()))
    v.z('Hátsó lökhárító', chain(bseam_r[0], bseam_r[1], ra_l2, rlow, rf2))
    v.z('Jobb küszöb', chain(L(A210r, A210f), fa_l2, sillb, ra_r1))

    # üvegek
    belt_y = lambda x: 95 + (92 - 95) * (x - 200) / (584 - 200)
    gq = inset(chain(wt1a, L(SR, (SR[0], belt_y(SR[0]))), L((SR[0], belt_y(SR[0])), (200, 95))), 5)
    gr = inset(chain(wt1b, wt2a, L(SB, (SB[0], belt_y(SB[0]))), L((SB[0], belt_y(SB[0])), (SR[0], belt_y(SR[0])))), 5)
    gf = inset(chain(wt2b, wt3, L(WA, (SB[0], belt_y(SB[0])))), 5)
    for g in (gq, gr, gf):
        v.d('glass', g)

    # vonalak
    v.d('o', outline)
    for s in (*rds, bseam, fseam, hshut, bseam_f, *bseam_r, L(A210r, A210f), L((200, 95), WA)):
        v.d('s', s.pts(), False)
    v.d('s', chain(wt1, wt2, wt3), False)
    v.d('d', C((12, 117), (250, 111), (560, 113), (812, 124)).pts(), False)          # élvonal
    v.d('d', smooth([(780, 125), (806, 125), (823, 134), (829, 144), (802, 145), (787, 137)]))   # fényszóró
    v.d('d', smooth([(16, 112), (36, 106), (62, 107), (58, 122), (18, 125)]))                    # hátsó lámpa
    v.d('d', rrect(796, 186, 834, 202, 5))                                                        # légbeömlő
    v.d('d', L((14, 196), (52, 200)).pts(), False)
    v.d('d', rrect(452, 112, 482, 119, 3.5))                                                      # kilincsek
    v.d('d', rrect(296, 112, 326, 119, 3.5))
    # tükör
    mir = smooth([(570, 88), (578, 77), (598, 77), (604, 89), (592, 99), (573, 98)])
    v.d('mirror', mir)
    v.hit.append(mir)
    v.z('Jobb külső tükör', mir)

    wheel(v, 190, 198, 'Jobb hátsó kerék')
    wheel(v, 690, 198, 'Jobb első kerék')
    return v


def front_rear_common(v, glass, name_mirror_r, name_mirror_l, tire_r, tire_l):
    """Közös szemből/hátulról látott alak. x>0 = kép jobb fele."""
    r1 = C((0, 15), (55, 15), (88, 17), (100, 24))
    r2 = C((100, 24), (114, 44), (126, 72), (136, 92))
    r3 = C((136, 92), (146, 94), (154, 100), (156, 116))
    r4 = L((156, 116), (158, 196))
    r5 = C((158, 196), (158, 212), (154, 222), (140, 222))
    r6 = L((140, 222), (0, 222))
    outline = mirror_join(chain(r1, r2, r3, r4, r5, r6))
    for sx, name in ((1, tire_r), (-1, tire_l)):
        t = [(sx * x, y) for x, y in rrect(104, 200, 150, 258, 9)]
        t = [(x, max(y, 222)) for x, y in t]
        v.d('tire', t)
        v.hit.append(t)
        v.z(name, t)
    v.hit.append(outline)
    v.d('body', outline)
    v.d('o', outline)
    g1, g2, g3 = glass
    v.z('Tető', mirror_join(chain(r1, L((100, 24), g1.p[-1]), g1.rev())))
    for sx, name in ((1, name_mirror_r), (-1, name_mirror_l)):
        m = [(sx * x, y) for x, y in smooth([(132, 80), (150, 72), (172, 74), (180, 86), (174, 98), (140, 98)])]
        v.d('mirror', m)
        v.hit.append(m)
        v.z(name, m)
    return dict(r1=r1, r2=r2, r3=r3, r4=r4, r5=r5, r6=r6)


def front_view():
    v = View()
    w1 = C((0, 28), (52, 28), (84, 30), (94, 34))
    w2 = C((94, 34), (106, 52), (116, 72), (124, 88))
    w3 = C((124, 88), (84, 90), (40, 91), (0, 91))
    r = front_rear_common(v, (w1, w2, w3), 'Bal külső tükör', 'Jobb külső tükör', 'Bal első kerék', 'Jobb első kerék')
    glass = mirror_join(chain(w1, w2, w3))
    v.d('glass', glass)
    v.z('Szélvédő', glass)
    hf = C((156, 116), (120, 122), (60, 124), (0, 124))
    v.z('Motorháztető', mirror_join(chain(w3.rev(), L((124, 88), (136, 92)), r['r3'], hf)))
    hl = smooth([(84, 129), (146, 121), (153, 132), (149, 148), (97, 149), (85, 140)])
    v.z('Első lökhárító', mirror_join(chain(hf.rev(), r['r4'], r['r5'], r['r6'])), hl, mx(hl))
    v.z('Bal fényszóró', hl)
    v.z('Jobb fényszóró', mx(hl))
    for s in (hf, L((124, 88), (136, 92))):
        v.d('s', s.pts(), False)
        v.d('s', mx(s.pts()), False)
    v.d('d', hl)
    v.d('d', mx(hl))
    grille = smooth([(-58, 131), (58, 131), (54, 168), (-54, 168)], k=0.08)
    v.d('d', grille)
    for y in (142, 154):
        v.d('d', [(-54, y), (54, y)], False)
    v.d('d', rrect(-74, 184, 74, 204, 8))
    for sx in (1, -1):
        v.d('d', circle(sx * 120, 192, 8, 24))
    v.d('d', rrect(-34, 174, 34, 182, 2))   # rendszámtábla helye
    return v


def rear_view():
    v = View()
    g1 = C((0, 30), (50, 30), (82, 32), (92, 36))
    g2 = C((92, 36), (104, 52), (114, 70), (120, 84))
    g3 = C((120, 84), (80, 86), (40, 87), (0, 87))
    r = front_rear_common(v, (g1, g2, g3), 'Jobb külső tükör', 'Bal külső tükör', 'Jobb hátsó kerék', 'Bal hátsó kerék')
    glass = mirror_join(chain(g1, g2, g3))
    v.d('glass', glass)
    v.z('Hátsó szélvédő', glass)
    lid = mirror_join(chain(g3.rev(), L((120, 84), (136, 92)), L((136, 92), (146, 98)), L((146, 98), (108, 102)),
                            L((108, 102), (106, 152)), L((106, 152), (0, 152))))
    v.z('Csomagtér fedél', lid)
    tl = [(108, 102), (146, 98), (154, 108), (156, 133), (110, 136)]
    v.z('Jobb hátsó lámpa', tl)
    v.z('Bal hátsó lámpa', mx(tl))
    r4a, r4b, P136 = cut(r['r4'], 1, 136)
    v.z('Hátsó lökhárító', mirror_join(chain(L((0, 152), (106, 152)), L((106, 152), (110, 136)), L((110, 136), P136),
                                             r4b, r['r5'], r['r6'])))
    for pts in (tl, mx(tl)):
        v.d('d', pts)
    for half in (chain(L((136, 92), (146, 98)), L((146, 98), (108, 102)), L((108, 102), (106, 152)), L((106, 152), (0, 152))),
                 chain(L((110, 136), P136))):
        v.d('s', half, False)
        v.d('s', mx(half), False)
    v.d('d', rrect(-44, 112, 44, 140, 4))       # rendszámtábla
    for sx in (1, -1):
        v.d('d', smooth([(sx * 70, 210), (sx * 98, 210), (sx * 100, 218), (sx * 68, 218)], k=0.15))
    v.d('d', [(-120, 196), (120, 196)], False)
    return v


def top_view():
    """Felülnézet, eleje felül. u: kereszt (−158…158, jobbra = autó jobb oldala), v: 0 (elöl) … 840."""
    v = View()
    o1 = C((0, 3), (80, 3), (138, 8), (150, 32))
    o2 = C((150, 32), (157, 58), (158, 100), (158, 150))
    o3 = L((158, 150), (158, 700))
    o4 = C((158, 700), (158, 760), (156, 800), (146, 822))
    o5 = C((146, 822), (128, 836), (70, 838), (0, 838))
    outline = mirror_join(chain(o1, o2, o3, o4, o5))
    v.hit.append(outline)
    v.d('body', outline)

    o2a, o2b, P = cut(o2, 1, 74)
    bsf = C(P, (140, 46), (80, 42), (0, 42))
    bsf_b, bsf_a, Q = cut(bsf.rev(), 0, 128)     # bsf_b: (0,42)->Q, bsf_a: Q->P
    ws = C((0, 242), (60, 242), (110, 244), (128, 248))
    ge1 = L((128, 248), (114, 368))
    ge2 = C((114, 368), (114, 420), (114, 500), (116, 535))
    ge3 = L((116, 535), (126, 680))
    wst = C((0, 362), (50, 362), (96, 364), (114, 368))
    rre = C((0, 540), (50, 540), (96, 538), (116, 535))
    rwb = C((0, 684), (60, 684), (110, 682), (126, 680))
    o4a, o4b, R = cut(o4, 1, 736)
    bsr = C(R, (150, 792), (90, 808), (0, 808))
    bsr_a, bsr_b, T = cut(bsr, 0, 130)          # R->T, T->(0,808)
    ge2a, ge2b, Bp = cut(ge2, 1, 408)
    ge3a, ge3b, Cp = cut(ge3, 1, 562)
    o3_244 = (158, 244)

    v.z('Első lökhárító', mirror_join(chain(o1, o2a, bsf)))
    v.z('Motorháztető', mirror_join(chain(bsf_b, L(Q, (128, 248)), ws.rev())))
    v.z('Szélvédő', mirror_join(chain(ws, ge1, wst.rev())))
    v.z('Tető', mirror_join(chain(wst, ge2, rre.rev())))
    v.z('Hátsó szélvédő', mirror_join(chain(rre, ge3, rwb.rev())))
    v.z('Csomagtér fedél', mirror_join(chain(rwb, L((126, 680), T), bsr_b)))
    v.z('Hátsó lökhárító', mirror_join(chain(bsr.rev(), o4b, o5)))
    sides = {
        'első sárvédő': chain(bsf_a, L(Q, (128, 248)), L((128, 248), o3_244), L(o3_244, (158, 150)), o2b.rev()),
        'első ajtó': chain(L(o3_244, (128, 248)), ge1, ge2a, L(Bp, (158, 408)), L((158, 408), o3_244)),
        'hátsó ajtó': chain(L((158, 408), Bp), ge2b, ge3a, L(Cp, (158, 562)), L((158, 562), (158, 408))),
        'hátsó sárvédő': chain(L((158, 562), Cp), ge3b, L((126, 680), T), bsr_a.rev(), o4a.rev(), L((158, 700), (158, 562))),
    }
    for k, poly in sides.items():
        v.z('Jobb ' + k, poly)
        v.z('Bal ' + k, mx(poly))

    v.d('glass', mirror_join(chain(ws, ge1, wst.rev())))
    v.d('glass', mirror_join(chain(rre, ge3, rwb.rev())))
    v.d('o', outline)
    for half in (bsf.pts(), chain(L(Q, (128, 248))), chain(ge2), chain(L((126, 680), T)), bsr.pts(),
                 chain(L(o3_244, (128, 248))), chain(L(Bp, (158, 408))), chain(L(Cp, (158, 562)))):
        v.d('s', half, False)
        v.d('s', mx(half), False)
    for c in (ws, wst, rre, rwb):
        v.d('s', mirror_join(c.pts())[:len(c.pts()) * 2 - 1], False)
    # díszítés: tetősín
    for sx in (1, -1):
        v.d('d', [(sx * 104, 374), (sx * 106, 528)], False)
    for sx, name in ((1, 'Jobb külső tükör'), (-1, 'Bal külső tükör')):
        m = [(sx * x, y) for x, y in smooth([(150, 250), (178, 250), (188, 260), (184, 272), (156, 270)])]
        v.d('mirror', m)
        v.hit.append(m)
        v.z(name, m)
    return v


# ---------------------------------------------------------------- vágás
# Az eleje/hátulja nézetből csak az alsó rész kell (lökhárító, lámpák, kerekek): a szélvédő,
# a tető és a motorháztető felülről látszik. Vágás vízszintes egyenessel (y >= c marad).


def clip_poly(poly, c):
    """Sutherland–Hodgman: a zárt sokszög y >= c része."""
    out = []
    n = len(poly)
    for i in range(n):
        a, b = poly[i - 1], poly[i]
        ina, inb = a[1] >= c, b[1] >= c
        if inb:
            if not ina:
                out.append(lerp(a, b, (c - a[1]) / (b[1] - a[1])))
            out.append(b)
        elif ina:
            out.append(lerp(a, b, (c - a[1]) / (b[1] - a[1])))
    return out if len(out) >= 3 and abs(area(out)) > 40 else None  # a levágott tükör-maradékok kiesnek


def clip_line(pts, c):
    """Nyitott vonal y >= c darabjai."""
    parts, curp = [], []
    for i in range(len(pts)):
        b = pts[i]
        if i and (pts[i - 1][1] >= c) != (b[1] >= c):
            a = pts[i - 1]
            m = lerp(a, b, (c - a[1]) / (b[1] - a[1]))
            curp.append(m)
            if b[1] < c:
                parts.append(curp)
                curp = []
        if b[1] >= c:
            curp.append(b)
    if curp:
        parts.append(curp)
    return [p for p in parts if len(p) >= 2]


def cropped(v, c):
    o = View()
    for n, polys in v.zones:
        ps = [q for q in (clip_poly(p, c) for p in polys) if q]
        if ps:
            o.zones.append((n, ps))
    for cls, pts, closed in v.draw:
        if closed:
            q = clip_poly(pts, c)
            if q:
                o.draw.append((cls, q, True))
        else:
            o.draw.extend((cls, q, False) for q in clip_line(pts, c))
    o.hit = [q for q in (clip_poly(p, c) for p in v.hit) if q]
    return o


# ---------------------------------------------------------------- összerakás
# „Kiterített” elrendezés, mint a papír lapon: középen felülnézet (eleje fent), két oldalt
# a kihajtott bal és jobb oldal (eleje fent, a kerekek kifelé), fent az eleje fejjel lefelé
# (a motorháztető széle csatlakozik), lent a hátulja (a csomagtartó széle csatlakozik).
# A kép bal fele mindenhol az autó BAL oldala.

W, H = 980, 1270
CX = W / 2
YT = 216            # felülnézet: v=0 (eleje)
FCUT, RCUT = 100, 100  # eleje / hátulja nézet vágása (a szélvédő és a tükrök alatt)
side = side_view()
views = [
    # jobb oldal: x (hátul 0 … elöl 840) → lefelé hátrafelé, y (tető 0 … talaj 260) → kifelé jobbra
    side.mapped(lambda p: (CX + 198 + p[1], YT + 840 - p[0])),
    # bal oldal: tükörkép, kifelé balra
    side.mapped(lambda p: (CX - 198 - p[1], YT + 840 - p[0]), swap=lambda n: n.replace('Jobb', 'Bal')),
    # eleje: 180°-kal elforgatva (a kerekek felfelé), a szemből nézet jobb fele = az autó bal oldala → balra kerül
    cropped(front_view(), FCUT).mapped(lambda p: (CX - p[0], YT - 18 - (p[1] - FCUT))),
    # hátulja: álló helyzetben, a csomagtartó széle csatlakozik
    cropped(rear_view(), RCUT).mapped(lambda p: (CX + p[0], YT + 856 + (p[1] - RCUT))),
    top_view().mapped(lambda p: (CX + p[0], YT + p[1])),
]
GL = 16              # „talajvonal” a két oldal mellett, mint a papíron
labels = [(CX - 182, YT - 90, 'end', 'Eleje'), (CX - 182, YT + 945, 'end', 'Hátulja'),
          (24, YT - 24, 'start', 'Bal oldal'), (W - 24, YT - 24, 'end', 'Jobb oldal')]
guides = [[(GL, YT - 6), (GL, YT + 846)], [(W - GL, YT - 6), (W - GL, YT + 846)]]


def d_of(pts, closed=True):
    s = 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in pts)
    return s + ('Z' if closed else '')


STYLE = {
    'o': 'stroke-width="2.2"', 's': 'stroke-width="1.4"', 'd': 'stroke-width="1"',
}
fills, strokes = [], []
for v in views:
    for cls, pts, closed in v.draw:
        if cls == 'tire':
            fills.append(f'<path class="car-rubber" d="{d_of(pts)}" fill="#d6dae2"/>')
            strokes.append(f'<path d="{d_of(pts)}" stroke-width="2"/>')
        elif cls == 'rim':
            fills.append(f'<path class="car-body" d="{d_of(pts)}" fill="#fff"/>')
            strokes.append(f'<path d="{d_of(pts)}" stroke-width="1.4"/>')
        elif cls == 'body':
            fills.insert(0, f'<path class="car-body" d="{d_of(pts)}" fill="#fff"/>')
        elif cls == 'glass':
            fills.append(f'<path class="car-glass" d="{d_of(pts)}" fill="#e6ebf4"/>')
            strokes.append(f'<path d="{d_of(pts)}" stroke-width="1.3"/>')
        elif cls == 'mirror':
            fills.append(f'<path class="car-body" d="{d_of(pts)}" fill="#fff"/>')
            strokes.append(f'<path d="{d_of(pts)}" stroke-width="2"/>')
        else:
            strokes.append(f'<path d="{d_of(pts, closed)}" {STYLE[cls]}/>')
strokes += [f'<path class="car-guide" d="{d_of(g, False)}" stroke-width="1" stroke="#9aa0b0"/>' for g in guides]

text = ''.join(f'<text x="{x}" y="{y}" text-anchor="{a}">{t}</text>' for x, y, a, t in labels)
fill_svg = '<g pointer-events="none">' + ''.join(fills) + '</g>'
line_svg = ('<g class="car-line" pointer-events="none" fill="none" stroke="#23263a" stroke-linejoin="round" stroke-linecap="round">'
            + ''.join(strokes) + '</g>'
            + '<g class="car-label" pointer-events="none" fill="#8a90a2" font-size="27" font-family="system-ui,sans-serif" font-weight="600">'
            + text + '</g>')
zones = [[n, ''.join(d_of(p) for p in polys)] for v in views for n, polys in v.zones]


def inside(pt, polys):
    """evenodd: páratlan számú sokszögben van-e a pont."""
    x, y = pt
    c = False
    for poly in polys:
        n = len(poly)
        for i in range(n):
            (x1, y1), (x2, y2) = poly[i - 1], poly[i]
            if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
                c = not c
    return c


def seg_dist(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / ((dx * dx + dy * dy) or 1)))
    return math.dist(p, (a[0] + t * dx, a[1] + t * dy))


def anchor(polys):
    """A zóna „legbelső” pontja (rácson keresve a szélektől legtávolabbi belső pont)."""
    xs = [x for p in polys for x, _ in p]
    ys = [y for p in polys for _, y in p]
    best, bd = None, -1
    step = max(2.0, min(max(xs) - min(xs), max(ys) - min(ys)) / 24)
    y = min(ys) + step / 2
    while y < max(ys):
        x = min(xs) + step / 2
        while x < max(xs):
            if inside((x, y), polys):
                d = min(seg_dist((x, y), q[i - 1], q[i]) for q in polys for i in range(len(q)))
                if d > bd:
                    best, bd = (x, y), d
            x += step
        y += step
    return best


# panelenként a legnagyobb területű zóna belső pontja: ide kerülnek a régi elrendezésű jelölések
anchors = {}
for v in views:
    for n, polys in v.zones:
        a_ = abs(area(polys[0])) - sum(abs(area(q)) for q in polys[1:])
        if n not in anchors or anchors[n][0] < a_:
            pt = anchor(polys)
            if pt:
                anchors[n] = (a_, pt)
anchors = {n: [round(pt[0] / W, 4), round(pt[1] / H, 4)] for n, (_, pt) in anchors.items()}
hit = [d_of(p) for v in views for p in v.hit]

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'car.js')
with open(out, 'w', encoding='utf-8') as f:
    f.write('// GENERÁLT FÁJL – a tools/gen-car.py készíti, kézzel ne szerkeszd.\n')
    f.write('// Saját rajz: vonalak (lines), alap kitöltés (fill), koppintható panelek (zones), sziluett (hit),\n// panelenként egy belső pont (anchors, a vászon törtrészében).\n')
    f.write('window.CAR_ART = ' + json.dumps({'w': W, 'h': H, 'fill': fill_svg, 'lines': line_svg,
                                             'zones': zones, 'hit': hit, 'anchors': anchors}, ensure_ascii=False) + ';\n')
print(f'car.js kész: {len(zones)} zóna, {len(hit)} sziluett-elem, {os.path.getsize(out) // 1024} KB')
