/* =========================================================================
   App charts: the charts for app-style, drawn thin on the same grounds.
   No library and no build step:
     <link rel="stylesheet" href="app-charts.css">
     <script src="app-charts.js"></script>        then AppCharts.*

   Every function takes plain numbers and gives back HTML, so a page can put
   it in a template and redraw it whenever it likes. Lines are drawn in a
   stretched SVG whose strokes keep their width; dots, labels and bars are
   ordinary elements placed in per cent, so nothing has to be measured, every
   mark can be a real button, and text never stretches.

   line(o)     one total growing over a day or a month, with a dot per event
   bars(o)     money per day or month; a finger slides across them (scrub)
   week(days)  seven capsules, each as full as that day is
   rank(rows)  what brings the most, longest bar first (it sorts them)
   split(p)    one whole in up to six parts; the shares always add up to 100
   heat(o)     a grid of days and hours, darker to brighter
   ring(o)     one share of one whole
   day(o)      a day from top to bottom, people (or boats, or chairs) side by
               side: what is on, what is free (a button), where now is
   scrub(el, pick)   finger, mouse and arrow keys over a bars() chart
   near(plot, event) the dot of a line() chart nearest to a tap

   The rules they keep: one scale, never two; the longest mark is 24px wide
   at most; 2px of ground between marks that touch; colour carries a meaning
   (got, owe, come, no), and the word is always written beside it.

   Which one: a total growing today is a line, money or visits per day are
   bars, "what sells" is a rank, "who brought it" is a split, "when are we
   busy" is a heat grid, one share of one whole is a ring. One number with
   nothing to compare it to is not a chart: write the number.
   Every one of them, on both grounds: app-style/charts/index.html
   Check: node tools/test-charts.js (add --browser to press them)
   ========================================================================= */
(function (root) {
  "use strict";
  var ids = 0;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var pct = function (v) { return +(v * 100).toFixed(2) + "%"; };
  var sum = function (l) { return l.reduce(function (t, v) { return t + v; }, 0); };
  var attrs = function (d) { return Object.keys(d || {}).map(function (k) { return " data-" + k + '="' + esc(d[k]) + '"'; }).join(""); };

  /* A smooth line through the points that never rises above or dips below
     them (Fritsch and Carlson, 1980): a total that only grows must not be
     drawn as if it fell. */
  function smooth(p) {
    if (p.length < 2) return p.length ? "M" + p[0] : "";
    var n = p.length, d = [], m = [], i, h, a, b, s;
    for (i = 0; i < n - 1; i++) d[i] = (p[i + 1][1] - p[i][1]) / ((p[i + 1][0] - p[i][0]) || 1e-6);
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (i = 0; i < n - 1; i++) {
      if (!d[i]) { m[i] = m[i + 1] = 0; continue; }
      a = m[i] / d[i]; b = m[i + 1] / d[i]; s = a * a + b * b;
      if (s > 9) { s = 3 / Math.sqrt(s); m[i] = s * a * d[i]; m[i + 1] = s * b * d[i]; }
    }
    var out = "M" + p[0].map(r2);
    for (i = 0; i < n - 1; i++) { h = (p[i + 1][0] - p[i][0]) / 3; out += "C" + [p[i][0] + h, p[i][1] + m[i] * h, p[i + 1][0] - h, p[i + 1][1] - m[i + 1] * h, p[i + 1][0], p[i + 1][1]].map(r2); }
    return out;
  }
  function r2(v) { return Math.round(v * 100) / 100; }

  /* o: { from, to, now, points: [{ x, y, tone, say, data }], ticks: [[x, "8"]], label }
     x runs from..to; y is the total so far. What is behind `now` is drawn
     solid, what is ahead is drawn faint. tone: got | owe | come | no. */
  function line(o) {
    var id = "ch" + ++ids, w = o.to - o.from, last = o.points.length ? o.points[o.points.length - 1].y : 0, max = Math.max(o.max || 0, last, 1);
    var X = function (x) { return Math.max(0, Math.min(1, (x - o.from) / w)); }, Y = function (y) { return .94 - (y / max) * .84; };
    var pts = [[0, Y(0) * 100]].concat(o.points.filter(function (p) { return p.tone !== "no"; }).map(function (p) { return [X(p.x) * 1000, Y(p.y) * 100]; }));
    pts.push([1000, Y(last) * 100]);
    var home = Math.max(0, o.points.findIndex(function (p) { return p.on; }));
    var d = smooth(pts), now = o.now == null ? 1 : X(o.now), area = d + "L1000,100L0,100Z";
    return '<div class="ch-line' + (pts.length > 11 ? " many" : "") + '"' + (o.label ? ' role="group" aria-label="' + esc(o.label) + '"' : "") + '><div class="ch-plot">' +
      '<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="ch-top"/><stop offset="1" class="ch-end"/></linearGradient>' +
      '<linearGradient id="' + id + 'h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="ch-top2"/><stop offset="1" class="ch-end"/></linearGradient><clipPath id="' + id + 'c"><rect x="0" y="-20" width="' + now * 1000 + '" height="140"/></clipPath></defs>' +
      '<g class="ch-ahead"><path d="' + area + '" fill="url(#' + id + 'h)"/><path class="ch-stroke" d="' + d + '"/></g>' +
      (now > 0 ? '<g class="ch-done" clip-path="url(#' + id + 'c)"><path d="' + area + '" fill="url(#' + id + 'g)"/><path class="ch-stroke" d="' + d + '"/></g>' : "") + "</svg>" +
      (o.now != null && now > 0 && now < 1 ? '<i class="ch-now" style="left:' + pct(now) + '"></i>' : "") +
      o.points.map(function (p, i) { return "<" + (p.data ? 'button type="button"' : "span") + ' class="ch-dot ' + esc(p.tone || "") + '"' + attrs(p.data) + ' style="left:' + pct(X(p.x)) + ";top:" + pct(Y(p.y)) + ";--i:" + i + '"' + (p.data ? ' tabindex="' + (i === home ? 0 : -1) + '"' : "") + (p.on ? ' aria-pressed="true"' : "") + (p.say ? ' aria-label="' + esc(p.say) + '"' : "") + "></" + (p.data ? "button" : "span") + ">"; }).join("") +
      "</div>" + (o.ticks ? '<div class="ch-ticks" aria-hidden="true">' + o.ticks.map(function (t) { return '<span style="left:' + pct(X(t[0])) + '">' + esc(t[1]) + "</span>"; }).join("") + "</div>" : "") + "</div>";
  }

  /* o: { cols: [{ parts: { got, owe, come }, tick, say, now }], top: money, label, still }
     Buttons, so a screen reader and the arrow keys get every column; `still`
     makes it a picture with one label, for a small chart inside a card. */
  function bars(o) {
    var total = function (c) { return sum(Object.keys(c.parts).map(function (k) { return c.parts[k]; })); }, max = Math.max.apply(null, o.cols.map(total).concat(1)), n = o.cols.length, home = Math.max(0, o.cols.findIndex(function (c) { return c.now; }));
    return '<div class="ch-bars' + (n > 14 ? " thin" : "") + (o.still ? " still" : "") + '" role="' + (o.still ? "img" : "group") + '" aria-label="' + esc(o.label) + '" style="--n:' + n + '">' + (o.top && max > 1 ? '<span class="ch-top-label" aria-hidden="true">' + esc(o.top(max)) + "</span>" : "") +
      o.cols.map(function (c, i) {
        var k = Object.keys(c.parts).filter(function (x) { return c.parts[x] > 0; }), inner = '<span class="ch-stack" style="--v:' + (total(c) / max).toFixed(4) + '">' + k.map(function (x) { return '<i class="' + x + '" style="flex:' + c.parts[x] + '"></i>'; }).join("") + '</span><small aria-hidden="true">' + esc(c.tick) + "</small>";
        return o.still ? '<span class="ch-bar" style="--i:' + i + '">' + inner + "</span>" : '<button type="button" class="ch-bar' + (c.now ? " now" : "") + '" data-i="' + i + '" tabindex="' + (i === home ? 0 : -1) + '" aria-pressed="false" aria-label="' + esc(c.say) + '" style="--i:' + i + '">' + inner + "</button>";
      }).join("") + "</div>";
  }

  /* days: [{ day: "M", num: 22, full: 0..1, say, on, past, data }] */
  function week(days) {
    return '<div class="ch-week">' + days.map(function (d, i) {
      return '<button type="button" class="ch-cap' + (d.past ? " past" : "") + (d.now ? " today" : "") + '"' + attrs(d.data) + ' aria-pressed="' + !!d.on + '" aria-label="' + esc(d.say) + '" style="--v:' + Math.max(0, Math.min(1, d.full)) + ";--i:" + i + '"><small>' + esc(d.day) + "</small><i><u></u></i><b>" + esc(d.num) + "</b></button>";
    }).join("") + "</div>";
  }

  /* rows: [{ name, icon: html, v, text }] */
  function rank(rows) {
    var max = Math.max.apply(null, rows.map(function (r) { return r.v; }).concat(1));
    return '<ol class="ch-rank">' + rows.slice().sort(function (a, b) { return b.v - a.v; }).map(function (r, i) { return "<li>" + (r.icon || "") + "<span>" + esc(r.name) + "</span><b>" + esc(r.text) + '</b><i style="--v:' + r2(r.v / max) + ";--i:" + i + '"><u></u></i></li>'; }).join("") + "</ol>";
  }

  /* Whole per cents that add up to exactly 100: three equal parts are 34, 33
     and 33, never three times 33. The point left over goes to the part that
     lost the most to rounding. */
  function shares(v) {
    var t = sum(v) || 1, raw = v.map(function (x) { return (x / t) * 100; }), out = raw.map(Math.floor), left = Math.round(sum(raw)) - sum(out);
    raw.map(function (x, i) { return [x - out[i], i]; }).sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; }).slice(0, left).forEach(function (r) { out[r[1]]++; });
    return out;
  }

  /* parts: [{ name, v, tone }]; tone: got | owe | come | mine | alt. A part
     too narrow to hold its share leaves it to the legend. */
  function split(parts, o) {
    var live = parts.filter(function (p) { return p.v > 0; }), whole = sum(live.map(function (p) { return p.v; })) || 1, part = shares(live.map(function (p) { return p.v; }));
    var share = function (p) { return part[live.indexOf(p)] + "%"; }, wide = function (p) { return p.v / whole > .13; };
    return '<div class="ch-split' + (o && o.thin ? " thin" : "") + '" role="img" aria-label="' + esc(live.map(function (p) { return p.name + " " + share(p); }).join(", ")) + '">' + live.map(function (p) { return '<i class="' + esc(p.tone) + '" style="flex:' + p.v + '">' + (!(o && o.thin) && wide(p) ? "<b>" + share(p) + "</b>" : "") + "</i>"; }).join("") + "</div>" +
      (o && o.thin ? "" : '<ul class="ch-key">' + live.map(function (p) { return '<li><i class="' + esc(p.tone) + '"></i>' + esc(p.name) + (wide(p) ? "" : " " + share(p)) + "</li>"; }).join("") + "</ul>");
  }

  /* o: { rows: ["8", "10"], cols: ["M", "T"], v: [[...]], label, low, high } */
  function heat(o) {
    var all = [].concat.apply([], o.v).filter(Boolean), max = Math.max.apply(null, all.concat(1)), min = Math.min.apply(null, all.concat(max));
    return '<div class="ch-heat" role="img" aria-label="' + esc(o.label) + '" style="--n:' + o.cols.length + '"><span></span>' + o.cols.map(function (c) { return "<small>" + esc(c) + "</small>"; }).join("") +
      o.rows.map(function (r, y) { return '<small class="r">' + esc(r) + "</small>" + o.cols.map(function (c, x) { var v = o.v[y][x], l = v ? 1 + Math.round(((v - min) / (max - min || 1)) * 4) : 0; return '<i data-l="' + l + '" style="--i:' + (x + y) + '"></i>'; }).join(""); }).join("") + "</div>" +
      '<p class="ch-scale" aria-hidden="true">' + esc(o.low) + '<i data-l="0"></i><i data-l="1"></i><i data-l="2"></i><i data-l="3"></i><i data-l="4"></i><i data-l="5"></i>' + esc(o.high) + "</p>";
  }

  /* o: { v: 0..1, big, small, tone } */
  function ring(o) {
    return '<div class="ch-ring ' + esc(o.tone || "got") + '" role="img" aria-label="' + esc(o.big + " " + o.small) + '"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="53"/><circle class="v" cx="60" cy="60" r="53" pathLength="100" stroke-dasharray="' + r2(Math.max(0, Math.min(1, o.v)) * 100) + ' 100"/></svg><span aria-hidden="true"><b>' + esc(o.big) + "</b><small>" + esc(o.small) + "</small></span></div>";
  }

  /* o: { from: 8, to: 18, now, hour: 64, label, free: 1, clock,
          lanes: [{ name, face: html, jobs: [{ at, to, name, small, say, tone, icon: html, pic, over, data }] }],
          open: function (lane, at, to) { return { data, say }; } }
     Times are hours: 9.5 is half past nine. `hour` is its height in pixels:
     64, or taller by itself when something is shorter than three quarters of
     an hour, so that the shortest booking, or free gap, is still 44 to press. A gap of `free` hours or
     more becomes a button when `open` answers for it; what is already past is
     never offered. The day stretches to hold what starts before `from` or
     ends after `to`: nothing falls off the page. Two at once in one lane are
     both drawn, the second set in and ringed: a double booking must be seen,
     not hidden. */
  function day(o) {
    var jobs = [].concat.apply([], o.lanes.map(function (l) { return l.jobs; }));
    var from = Math.min.apply(null, jobs.map(function (j) { return Math.floor(j.at); }).concat(o.from)), to = Math.max.apply(null, jobs.map(function (j) { return Math.ceil(j.to); }).concat(o.to));
    var want = o.free || 1, least = Math.min.apply(null, jobs.map(function (j) { return j.to - j.at; }).concat(1, o.open ? want : 1));
    var h = o.hour || Math.max(64, Math.ceil(47 / Math.max(.25, least)));
    var y = function (t) { return r2((t - from) * h); }, live = o.now != null && o.now > from && o.now < to;
    var clock = o.clock || function (t) { var m = Math.round((t % 1) * 60); return (Math.floor(t) % 12 || 12) + (m ? ":" + (m < 10 ? "0" : "") + m : ""); };
    var box = function (a, z) { return "top:" + y(a) + "px;height:" + r2((z - a) * h - 3) + "px"; };
    var block = function (j, clash) {
      var tall = (j.to - j.at) * h, pic = j.pic && tall > 60;
      return '<button type="button" class="' + ["day-block", esc(j.tone), pic && "pic", j.over && "over", tall < 46 && "slim", clash && "clash"].filter(Boolean).join(" ") + '"' + attrs(j.data) + ' style="' + box(j.at, j.to) + '" aria-label="' + esc((j.say || j.name + ", " + clock(j.at)) + (clash ? ", at the same time as another" : "")) + '">' +
        (pic ? '<img src="' + esc(j.pic) + '" alt="" loading="lazy">' : "") + (j.icon ? '<span class="day-mark">' + j.icon + "</span>" : "") + (live && j.at < o.now && o.now < j.to ? '<i class="day-notch" style="top:' + r2((o.now - j.at) * h) + 'px"></i>' : "") + "<b>" + esc(j.name) + "</b>" + (j.small ? "<small>" + esc(j.small) + "</small>" : "") + "</button>";
    };
    var lane = function (l, k) {
      var out = "", at = o.now == null ? o.from : Math.max(o.from, Math.ceil(o.now * 2) / 2), busy = o.from;
      l.jobs.slice().sort(function (a, b) { return a.at - b.at; }).concat([{ at: o.to, to: o.to, end: true }]).forEach(function (j) {
        if (o.open && Math.min(j.at, o.to) - at >= want) { var d = o.open(k, at, j.at); if (d) out += '<button type="button" class="day-open"' + attrs(d.data) + ' style="' + box(at, j.at) + '" aria-label="' + esc(d.say) + '"></button>'; }
        if (!j.end) out += block(j, j.at < busy);
        busy = Math.max(busy, j.to); at = Math.max(at, j.to);
      });
      return '<div class="day-lane">' + out + "</div>";
    };
    var hours = []; for (var t = Math.ceil(from); t <= to; t++) hours.push('<span style="top:' + y(t) + 'px">' + (Math.floor(t) % 12 || 12) + "</span>");
    return '<div class="day-lanes" role="group" aria-label="' + esc(o.label) + '" style="--n:' + o.lanes.length + ";--h:" + y(to) + "px;--hour:" + h + 'px"><div class="day-heads"><i></i>' + o.lanes.map(function (l) { return "<span>" + (l.face || "") + esc(l.name) + "</span>"; }).join("") + '</div><div class="day-body"><div class="day-hours" aria-hidden="true">' + hours.join("") + "</div>" +
      o.lanes.map(lane).join("") + (live ? '<span class="day-now" style="top:' + y(o.now) + 'px"><i>' + clock(o.now) + "</i></span>" : "") + "</div></div>";
  }

  /* Slide a finger across the bars and read each one; `pick(i)` is told which
     column is under it, and `pick(-1)` when the reading is over. Letting go
     after a slide ends it, the way a stock chart does; a plain tap stays, so
     nobody has to hold still to read, and a second tap ends it. */
  function scrub(el, pick) {
    var cols = [].slice.call(el.querySelectorAll(".ch-bar")), held = false, moved = false, was = -1, on = -1;
    function set(i, focus) {
      if (i === on || i >= cols.length) return;
      cols.forEach(function (c, k) { c.setAttribute("aria-pressed", k === i); if (i >= 0) c.tabIndex = k === i ? 0 : -1; });
      el.classList.toggle("picked", i >= 0); on = i; pick(i);
      if (focus && i >= 0) cols[i].focus({ preventScroll: true });
    }
    function at(e) { var a = cols[0].getBoundingClientRect(), z = cols[cols.length - 1].getBoundingClientRect(); return Math.max(0, Math.min(cols.length - 1, Math.floor(((e.clientX - a.left) / (z.right - a.left)) * cols.length))); }
    el.addEventListener("pointerdown", function (e) { held = true; moved = false; was = on; set(at(e)); });
    el.addEventListener("pointermove", function (e) { if (!held && e.pointerType !== "mouse") return; var i = at(e); if (i !== on) moved = true; set(i); });
    el.addEventListener("pointerup", function (e) { held = false; if (e.pointerType !== "mouse" && (moved || was === on)) set(-1); });
    ["pointercancel", "pointerleave"].forEach(function (n) { el.addEventListener(n, function (e) { if (held || e.pointerType === "mouse") set(-1); held = false; }); });
    el.addEventListener("focusin", function (e) { var c = e.target.closest(".ch-bar"); if (c && !held && c.matches(":focus-visible")) set(cols.indexOf(c)); });
    el.addEventListener("focusout", function (e) { if (!el.contains(e.relatedTarget) && !held) set(-1); });
    el.addEventListener("keydown", function (e) { var step = { ArrowRight: 1, ArrowLeft: -1 }[e.key], i = step ? Math.max(0, Math.min(cols.length - 1, (on < 0 ? cols.indexOf(document.activeElement) : on) + step)) : e.key === "Home" ? 0 : e.key === "End" ? cols.length - 1 : null; if (i !== null) { e.preventDefault(); set(i, true); } });
  }

  /* Dots can sit close together on a busy day: a tap on the plot takes the one
     nearest to the finger, so nobody has to hit an 8px mark. */
  function near(plot, e) {
    var best = null, d = Infinity; [].forEach.call(plot.querySelectorAll("button.ch-dot"), function (b) { var r = b.getBoundingClientRect(), q = Math.hypot(r.left + r.width / 2 - e.clientX, (r.top + r.height / 2 - e.clientY) / 3); if (q < d) { d = q; best = b; } });
    return best;
  }

  /* The dots of one line are one stop for the Tab key; the arrows walk along them. */
  if (root.document) root.document.addEventListener("keydown", function (e) {
    var c = e.target.closest && e.target.closest("button.ch-dot"), l, i; if (!c) return;
    l = [].slice.call(c.parentNode.querySelectorAll("button.ch-dot")); i = { ArrowRight: l.indexOf(c) + 1, ArrowLeft: l.indexOf(c) - 1, Home: 0, End: l.length - 1 }[e.key];
    if (i == null) return; e.preventDefault(); if (!l[i]) return; l.forEach(function (b) { b.tabIndex = b === l[i] ? 0 : -1; }); l[i].focus({ preventScroll: true });
  });

  root.AppCharts = { near: near, line: line, bars: bars, week: week, rank: rank, split: split, shares: shares, heat: heat, ring: ring, day: day, scrub: scrub, smooth: smooth };
  if (typeof module === "object" && module.exports) module.exports = root.AppCharts;
})(typeof window === "undefined" ? globalThis : window);
