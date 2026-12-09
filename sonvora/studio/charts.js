/* Small charts for the founder dashboard and the recap: plain HTML/SVG, one ink, no library.
   Thin columns (<= 24px, 4px rounded top, square at the baseline), a hairline baseline, a 2px
   sparkline, ranked bars with the figure at the tip. Every mark has a hover/focus tooltip, and
   every chart can be read as a table. A zero draws nothing. */
(function () {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const fmt = (n) => Number(n || 0).toLocaleString();
  const compact = (n) => (n >= 10000 ? new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(n) : fmt(n));

  function tip(fig) {
    let t = fig.querySelector('.chart-tip');
    if (!t) { t = el('div', 'chart-tip'); t.setAttribute('role', 'tooltip'); t.hidden = true; fig.append(t); }
    return t;
  }
  function hover(fig, node, text) {
    const t = tip(fig);
    const on = () => {
      t.textContent = text; t.hidden = false;
      const f = fig.getBoundingClientRect(), r = node.getBoundingClientRect();
      const x = Math.min(Math.max(r.left + r.width / 2 - f.left, 40), f.width - 40);
      t.style.left = x + 'px'; t.style.top = Math.max(0, r.top - f.top - 6) + 'px';
      node.classList.add('is-hot');
    };
    const off = () => { t.hidden = true; node.classList.remove('is-hot'); };
    node.addEventListener('pointerenter', on); node.addEventListener('pointerleave', off);
    node.addEventListener('focus', on); node.addEventListener('blur', off);
  }

  // columns over time. points: [{ label, long, value }]
  function columns(points, { title, total, unit = '' } = {}) {
    const fig = el('figure', 'chart');
    const cap = el('figcaption', 'chart-cap');
    cap.append(el('span', 'chart-t', title));
    if (total != null) cap.append(el('span', 'chart-v', fmt(total)));
    fig.append(cap);
    const max = Math.max(0, ...points.map((p) => p.value));
    const plot = el('div', 'chart-plot'); plot.setAttribute('role', 'list'); plot.setAttribute('aria-label', title);
    if (!max) plot.append(el('p', 'chart-empty', 'Nothing yet'));
    for (const p of points) {
      const band = el('div', 'chart-band'); band.setAttribute('role', 'listitem'); band.tabIndex = 0;
      band.setAttribute('aria-label', `${p.long || p.label}: ${fmt(p.value)}${unit}`);
      if (p.value > 0) { const b = el('span', 'chart-bar'); b.style.height = `${Math.max(2, (p.value / max) * 100)}%`; band.append(b); }
      if (max) hover(fig, band, `${p.long || p.label}: ${fmt(p.value)}${unit}`);
      plot.append(band);
    }
    fig.append(plot);
    if (points.length) {
      const ax = el('div', 'chart-axis');
      ax.append(el('span', null, points[0].label), el('span', null, points.length > 1 ? points[points.length - 1].label : ''));
      fig.append(ax);
    }
    return fig;
  }

  // a 2px trend line with the current point marked; decoration for a stat tile, so hidden from readers
  function spark(values) {
    const W = 120, H = 32, n = values.length, max = Math.max(1, ...values);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'spark'); svg.setAttribute('aria-hidden', 'true');
    if (n < 2) return svg;
    const pt = (v, i) => [4 + (i * (W - 8)) / (n - 1), H - 4 - (v / max) * (H - 8)];
    const line = document.createElementNS(svg.namespaceURI, 'polyline');
    line.setAttribute('points', values.map((v, i) => pt(v, i).join(',')).join(' '));
    const [cx, cy] = pt(values[n - 1], n - 1), dot = document.createElementNS(svg.namespaceURI, 'circle');
    dot.setAttribute('cx', cx); dot.setAttribute('cy', cy); dot.setAttribute('r', 4);
    svg.append(line, dot);
    return svg;
  }

  // a stat tile: label, value, optional sparkline and note
  function tile(label, value, { trend, note } = {}) {
    const d = el('div', 'kpi');
    d.append(el('p', 'kpi-l', label), el('p', 'kpi-v', value == null ? '—' : compact(value)));
    if (trend && trend.length > 1) d.append(spark(trend));
    if (note) d.append(el('p', 'kpi-n', note));
    return d;
  }

  // ranked bars, one per row, the figure at the tip. rows: [{ name, value, note }]; of = the whole, if any
  function bars(rows, { title, of, unit = '' } = {}) {
    const fig = el('figure', 'chart chart-bars');
    if (title) { const cap = el('figcaption', 'chart-cap'); cap.append(el('span', 'chart-t', title)); fig.append(cap); }
    const max = of || Math.max(1, ...rows.map((r) => r.value));
    const list = el('div', 'hbars'); list.setAttribute('role', 'list');
    for (const r of rows) {
      const row = el('div', 'hbar'); row.setAttribute('role', 'listitem'); row.tabIndex = 0;
      const name = el('span', 'hbar-n', r.name); if (r.note) name.append(el('span', 'hbar-note', r.note));
      const track = el('span', 'hbar-t'), fill = el('span', 'hbar-f');
      fill.style.width = r.value > 0 ? `${Math.max(1.5, (r.value / max) * 100)}%` : '0';
      track.append(fill);
      row.append(name, track, el('span', 'hbar-v', fmt(r.value) + unit));
      row.setAttribute('aria-label', `${r.name}: ${fmt(r.value)}${unit}${r.note ? ', ' + r.note : ''}`);
      list.append(row);
    }
    fig.append(list);
    return fig;
  }

  // the same numbers as a table, for anyone who would rather read than look
  function table(head, rows) {
    const d = el('details', 'chart-table'); d.append(el('summary', null, 'Show as a table'));
    const t = el('table', 'fd-table'), thead = el('thead'), tr = el('tr');
    head.forEach((h) => { const th = el('th', null, h); th.scope = 'col'; tr.append(th); });
    thead.append(tr); t.append(thead);
    const tb = el('tbody');
    for (const r of rows) { const x = el('tr'); r.forEach((v, i) => { const c = el(i ? 'td' : 'th', i ? 'num' : null, i ? fmt(v) : v); if (!i) c.scope = 'row'; x.append(c); }); tb.append(x); }
    t.append(tb); d.append(t);
    return d;
  }

  window.SVCharts = { columns, spark, tile, bars, table, fmt, compact };
})();
