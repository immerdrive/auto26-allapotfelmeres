/* VehicleBuddy diagramok (Riportok). Build nélküli, függőség nélkül; a színek csak tokenek (--chart-1…8, docs/design/tokens.css).
   window.VBC: line (idősor, kereszt-szál + közös tooltip), hist (hisztogram, medián-vonallal), donut (kör/gyűrű), table (adattábla).
   A feliratok (kategórianevek) megbízhatatlan adatok: mindenhol textContent, soha innerHTML. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const sv = (tag, attrs = {}, ...kids) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v);
    kids.flat().forEach(c => c != null && e.append(c));
    return e;
  };
  const ht = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const nf = n => Math.round(n).toLocaleString('hu-HU').replace(/\u00a0/g, ' ');
  // „szép” felső határ és lépés a tengelyhez
  const niceMax = m => { if (m <= 40) return Math.max(4, Math.ceil(m / 4) * 4); const p = Math.pow(10, Math.floor(Math.log10(m))), f = m / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };

  // közös tooltip: egy elem a diagram tárolójában, a pozíciót a hívó adja
  function tip(wrap) {
    const t = ht('div', 'vbc-tip'); t.hidden = true; t.setAttribute('role', 'status'); wrap.append(t);
    return {
      show(x, y, title, rows) {
        t.replaceChildren(ht('div', 'vbc-tip-h', title), ...rows.map(([color, name, val]) => {
          const r = ht('div', 'vbc-tip-r'), k = ht('i'); if (color) k.style.background = color;
          r.append(k, ht('b', '', val), ht('span', '', name)); return r;
        }));
        t.hidden = false;
        const w = wrap.clientWidth, tw = t.offsetWidth, th = t.offsetHeight;
        t.style.left = Math.max(0, Math.min(w - tw, x + 14 > w - tw ? x - tw - 14 : x + 14)) + 'px';
        t.style.top = Math.max(0, y - th / 2) + 'px';
      },
      hide() { t.hidden = true; }
    };
  }

  // ---------- idősor ----------
  // opts: { labels:[str], series:[{name, color:'var(--chart-1)', values:[n]}], height, ariaLabel }
  function line(o) {
    const W = 760, H = o.height || 250, m = { l: 38, r: 16, t: 14, b: 26 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    const n = o.labels.length, max = niceMax(Math.max(1, ...o.series.flatMap(s => s.values)));
    const x = i => m.l + (n <= 1 ? iw / 2 : i * iw / (n - 1)), y = v => m.t + ih - v / max * ih;
    const wrap = ht('div', 'vbc'); const T = tip(wrap);
    const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'vbc-svg', role: 'img', 'aria-label': o.ariaLabel || 'Idősor' });
    const ticks = 4;
    for (let i = 0; i <= ticks; i++) {
      const v = max * i / ticks, yy = y(v);
      svg.append(sv('line', { x1: m.l, x2: W - m.r, y1: yy, y2: yy, class: i ? 'vbc-grid' : 'vbc-axis' }));
      const t = sv('text', { x: m.l - 8, y: yy + 4, class: 'vbc-tick', 'text-anchor': 'end' }); t.textContent = nf(v); svg.append(t);
    }
    const every = Math.ceil(n / 8);
    o.labels.forEach((l, i) => { if (i === n - 1 || (i % every === 0 && n - 1 - i >= every)) { const t = sv('text', { x: x(i), y: H - 6, class: 'vbc-tick', 'text-anchor': i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' }); t.textContent = l; svg.append(t); } });
    o.series.forEach(s => {
      const pts = s.values.map((v, i) => [x(i), y(v)]);
      svg.append(sv('path', { d: pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(''), class: 'vbc-line', style: `stroke:${s.color}` }));
      const last = pts[pts.length - 1];
      if (last) svg.append(sv('circle', { cx: last[0], cy: last[1], r: 4, class: 'vbc-dot', style: `fill:${s.color}` }));
    });
    const cross = sv('line', { y1: m.t, y2: m.t + ih, class: 'vbc-cross', visibility: 'hidden' }), dots = o.series.map(s => sv('circle', { r: 4, class: 'vbc-dot', style: `fill:${s.color}`, visibility: 'hidden' }));
    svg.append(cross, ...dots);
    const hit = sv('rect', { x: m.l, y: m.t, width: iw, height: ih, fill: 'transparent', tabindex: 0, 'aria-label': 'Értékek a diagramon (nyilakkal léptethető)' });
    let cur = -1;
    const at = i => {
      i = Math.max(0, Math.min(n - 1, i)); cur = i;
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
      o.series.forEach((s, k) => { dots[k].setAttribute('cx', x(i)); dots[k].setAttribute('cy', y(s.values[i])); dots[k].setAttribute('visibility', 'visible'); });
      const r = svg.getBoundingClientRect(), sc = r.width / W;
      T.show(x(i) * sc, y(Math.max(...o.series.map(s => s.values[i]))) * sc, o.labels[i], o.series.map(s => [s.color, s.name, nf(s.values[i])]));
    };
    const off = () => { cur = -1; cross.setAttribute('visibility', 'hidden'); dots.forEach(d => d.setAttribute('visibility', 'hidden')); T.hide(); };
    hit.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; at(Math.round((px - m.l) / iw * (n - 1))); });
    hit.addEventListener('pointerleave', off); hit.addEventListener('blur', off); hit.addEventListener('focus', () => at(cur < 0 ? n - 1 : cur));
    hit.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); at(cur + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); at(cur - 1); } });
    svg.append(hit); wrap.prepend(svg);
    wrap.append(legend(o.series.map(s => [s.color, s.name, nf(s.values.reduce((a, b) => a + b, 0)) + ' összesen'])));
    return wrap;
  }

  function legend(items) {
    const l = ht('div', 'vbc-legend');
    items.forEach(([color, name, extra]) => { const it = ht('span', 'vbc-lg'), k = ht('i'); k.style.background = color; it.append(k, ht('span', '', name)); if (extra) it.append(ht('small', '', extra)); l.append(it); });
    return l;
  }

  // ---------- hisztogram ----------
  // opts: { bins:[{label, lo, hi, n, names?}], median:number|null (a vízszintes skálán: bin-index törttel), unit, ariaLabel, tone }
  function hist(o) {
    const W = 480, H = o.height || 230, m = { l: 38, r: 16, t: 20, b: 30 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    const n = o.bins.length, max = niceMax(Math.max(1, ...o.bins.map(b => b.n)));
    const bw = iw / n, y = v => m.t + ih - v / max * ih;
    const wrap = ht('div', 'vbc'); const T = tip(wrap);
    const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'vbc-svg', role: 'img', 'aria-label': o.ariaLabel || 'Hisztogram' });
    for (let i = 0; i <= 4; i++) {
      const v = max * i / 4, yy = y(v);
      svg.append(sv('line', { x1: m.l, x2: W - m.r, y1: yy, y2: yy, class: i ? 'vbc-grid' : 'vbc-axis' }));
      const t = sv('text', { x: m.l - 8, y: yy + 4, class: 'vbc-tick', 'text-anchor': 'end' }); t.textContent = nf(v); svg.append(t);
    }
    o.bins.forEach((b, i) => {
      const bwid = Math.min(bw - 2, 56), bx = m.l + i * bw + (bw - bwid) / 2, h = Math.max(b.n ? 2 : 0, ih - (y(b.n) - m.t));
      const g = sv('g', { class: 'vbc-bar' + (b.tone ? ' ' + b.tone : ''), tabindex: 0, role: 'img', 'aria-label': `${b.label}: ${b.n} autó` });
      if (b.n) g.append(sv('path', { d: `M${bx} ${m.t + ih} V${m.t + ih - h + 4} Q${bx} ${m.t + ih - h} ${bx + 4} ${m.t + ih - h} H${bx + bwid - 4} Q${bx + bwid} ${m.t + ih - h} ${bx + bwid} ${m.t + ih - h + 4} V${m.t + ih} Z`, class: 'vbc-fill' }));
      g.append(sv('rect', { x: m.l + i * bw, y: m.t, width: bw, height: ih, fill: 'transparent' }));   // nagy találati felület
      const show = () => T.show(m.l + (i + .5) * bw, y(b.n), b.label + (o.unit ? ' ' + o.unit : ''), [[b.tone ? null : 'var(--chart-1)', 'autó', String(b.n)]]);
      g.addEventListener('pointermove', show); g.addEventListener('focus', show); g.addEventListener('pointerleave', () => T.hide()); g.addEventListener('blur', () => T.hide());
      svg.append(g);
      if (b.n) { const t = sv('text', { x: bx + bwid / 2, y: m.t + ih - h - 5, class: 'vbc-val', 'text-anchor': 'middle' }); t.textContent = b.n; svg.append(t); }
      const lt = sv('text', { x: m.l + (i + .5) * bw, y: H - 10, class: 'vbc-tick', 'text-anchor': 'middle' }); lt.textContent = b.label; svg.append(lt);
    });
    if (o.median != null) {   // vonatkoztatási vonal: szaggatott, a nevét és értékét kiírja
      const mx = m.l + o.median * bw;
      svg.append(sv('line', { x1: mx, x2: mx, y1: m.t - 6, y2: m.t + ih, class: 'vbc-ref' }));
      const t = sv('text', { x: Math.min(mx + 6, W - m.r), y: m.t - 8, class: 'vbc-reflab', 'text-anchor': mx > W - 150 ? 'end' : 'start' }); if (mx > W - 150) t.setAttribute('x', mx - 6); t.textContent = o.medianLabel || 'medián'; svg.append(t);
    }
    wrap.prepend(svg); return wrap;
  }

  // ---------- kör- / gyűrűdiagram ----------
  // opts: { items:[{name, value, color}], center:{value, label}, ariaLabel }
  function donut(o) {
    const S = 168, c = S / 2, R = 78, r = 50, items = o.items.filter(i => i.value > 0), total = items.reduce((a, b) => a + b.value, 0);
    const wrap = ht('div', 'vbc vbc-donut'); const T = tip(wrap);
    if (!total) { wrap.append(ht('p', 'vbc-empty', 'Nincs adat ebben az időszakban.')); return wrap; }
    const svg = sv('svg', { viewBox: `0 0 ${S} ${S}`, class: 'vbc-dsvg', role: 'img', 'aria-label': o.ariaLabel || 'Megoszlás' });
    let a0 = -Math.PI / 2;
    const arc = (a, b) => { const big = b - a > Math.PI ? 1 : 0, p = (rad, t) => [c + rad * Math.cos(t), c + rad * Math.sin(t)].map(v => v.toFixed(2)).join(' ');
      return `M${p(R, a)} A${R} ${R} 0 ${big} 1 ${p(R, b)} L${p(r, b)} A${r} ${r} 0 ${big} 0 ${p(r, a)} Z`; };
    items.forEach(it => {
      const a1 = a0 + (items.length === 1 ? 2 * Math.PI - .0001 : it.value / total * 2 * Math.PI), pct = Math.round(it.value / total * 100);
      const seg = sv('path', { d: arc(a0, a1), class: 'vbc-seg', style: `fill:${it.color}`, tabindex: 0, role: 'img', 'aria-label': `${it.name}: ${it.value} (${pct}%)` });
      const show = e => { const rc = svg.getBoundingClientRect(), sc = rc.width / S, mid = (a0 + a1) / 2; T.show((c + (R + 6) * Math.cos(mid)) * sc, (c + (R + 6) * Math.sin(mid)) * sc, it.name, [[it.color, `${pct}%`, String(it.value)]]); };
      seg.addEventListener('pointermove', show); seg.addEventListener('focus', show); seg.addEventListener('pointerleave', () => T.hide()); seg.addEventListener('blur', () => T.hide());
      svg.append(seg); a0 = a1;
    });
    if (o.center) {
      const t1 = sv('text', { x: c, y: c + 2, class: 'vbc-cv', 'text-anchor': 'middle' }); t1.textContent = o.center.value; const t2 = sv('text', { x: c, y: c + 18, class: 'vbc-cl', 'text-anchor': 'middle' }); t2.textContent = o.center.label; svg.append(t1, t2);
    }
    wrap.append(svg);
    const lg = ht('div', 'vbc-dlegend');
    items.forEach(it => { const row = ht('div', 'vbc-drow'), k = ht('i'); k.style.background = it.color; row.append(k, ht('span', 'n', it.name), ht('b', '', String(it.value)), ht('small', '', Math.round(it.value / total * 100) + '%')); lg.append(row); });
    wrap.append(lg); return wrap;
  }

  // adattábla (a hover nélküli elérés): <details>
  function table(headers, rows, summary) {
    const d = ht('details', 'vbc-table'); d.append(ht('summary', '', summary || 'Adatok táblázatként'));
    const t = ht('table'), th = ht('thead'), tr = ht('tr'); headers.forEach(x => tr.append(ht('th', '', x))); th.append(tr); t.append(th);
    const tb = ht('tbody'); rows.forEach(r => { const q = ht('tr'); r.forEach((v, i) => q.append(ht(i ? 'td' : 'th', i ? 'num' : '', v == null ? '' : String(v)))); tb.append(q); }); t.append(tb); d.append(t); return d;
  }

  window.VBC = { line, hist, donut, table, legend, nf };
})();
