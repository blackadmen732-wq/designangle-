/* The SONVORA wave: contour lines of one signal, like ink drawn around a sound. Lines bunch where
   the signal pinches and fan out where it opens; the lower lines are drawn heavier, as if the ink
   pooled. It breathes on a 24 second cycle, pauses when off screen or in a hidden tab, and holds
   still for anyone who asked for reduced motion.
     SVWave.mount(el, { lines, seed, amp, spread, cycle })   a living wave filling el
     SVWave.cover(seed, size)                                 a still wave as an SVG string: a song's
                                                              cover until it has real artwork */
(function () {
  var NS = 'http://www.w3.org/2000/svg';
  var still = matchMedia('(prefers-reduced-motion: reduce)');

  function rng(seed) { // small deterministic generator, so a song's cover never changes
    var h = 2166136261;
    for (var i = 0; i < String(seed).length; i++) { h ^= String(seed).charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
  }
  function shape(seed) {
    var r = rng(seed);
    return { f1: 2.2 + r() * 1.2, f2: 5 + r() * 2.5, f3: 1.6 + r() * 1.4, p1: r() * 6.28, p2: r() * 6.28, p3: r() * 6.28, tilt: (r() - .5) * .5 };
  }
  // y of line t (0 top .. 1 bottom) at x (0..1), at phase ph
  function y(s, x, t, ph, amp, spread) {
    var sig = Math.sin(x * 6.283 * s.f1 * .5 + s.p1 + ph) * .62 + Math.sin(x * 6.283 * s.f2 * .5 + s.p2 - ph * 1.3) * .3;
    var open = .14 + .86 * (.5 + .5 * Math.sin(x * 6.283 * s.f3 * .5 + s.p3 + ph * .7));
    return .5 + s.tilt * (x - .5) + sig * amp + (t - .5) * spread * open;
  }
  function paths(s, w, h, n, ph, amp, spread, steps) {
    var out = [];
    for (var k = 0; k < n; k++) {
      var t = n === 1 ? .5 : k / (n - 1), d = '';
      for (var i = 0; i <= steps; i++) {
        var x = i / steps, py = y(s, x, t, ph, amp, spread) * h;
        d += (i ? 'L' : 'M') + (x * w).toFixed(1) + ' ' + py.toFixed(1);
      }
      out.push({ d: d, w: .7 + Math.pow(t, 2.2) * 4.2 });
    }
    return out;
  }

  function mount(el, o) {
    o = o || {};
    var n = o.lines || 26, s = shape(o.seed || 'sonvora'), amp = o.amp == null ? .17 : o.amp, spread = o.spread == null ? .46 : o.spread;
    var cycle = (o.cycle || 24) * 1000, svg = document.createElementNS(NS, 'svg'), els = [], W = 0, H = 0, run = false, seen = true, t0 = performance.now(), last = 0;
    svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    for (var k = 0; k < n; k++) { var p = document.createElementNS(NS, 'path'); svg.appendChild(p); els.push(p); }
    el.appendChild(svg);
    function draw(now) {
      var ph = still.matches ? .9 : ((now - t0) % cycle) / cycle * 6.283;
      var ps = paths(s, W, H, n, ph, amp, spread, Math.max(40, Math.round(W / 14)));
      ps.forEach(function (p, i) { els[i].setAttribute('d', p.d); els[i].setAttribute('stroke-width', p.w); });
    }
    function size() {
      W = el.clientWidth; H = el.clientHeight;
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      draw(performance.now());
    }
    function tick(now) {
      if (!run) return;
      if (now - last > 33) { last = now; draw(now); } // 30 frames a second is plenty for a 24s breath
      requestAnimationFrame(tick);
    }
    function sync() {
      var go = seen && !document.hidden && !still.matches;
      if (go && !run) { run = true; requestAnimationFrame(tick); }
      if (!go) run = false;
    }
    size();
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(el); else addEventListener('resize', size);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { seen = e[0].isIntersecting; sync(); }).observe(el);
    document.addEventListener('visibilitychange', sync);
    if (still.addEventListener) still.addEventListener('change', function () { sync(); draw(performance.now()); });
    sync();
  }

  function cover(seed, size) {
    var z = size || 120, s = shape(seed);
    var body = paths(s, z, z, 14, 0, .16, .7, 36).map(function (p) { return '<path d="' + p.d + '" stroke-width="' + (p.w * .6).toFixed(2) + '"/>'; }).join('');
    return '<svg viewBox="0 0 ' + z + ' ' + z + '" aria-hidden="true" focusable="false">' + body + '</svg>';
  }

  window.SVWave = { mount: mount, cover: cover };
  document.querySelectorAll('[data-wave]').forEach(function (el) {
    var o = {}; (el.getAttribute('data-wave') || '').split(';').forEach(function (kv) { var p = kv.split(':'); if (p[1]) o[p[0].trim()] = isNaN(+p[1]) ? p[1].trim() : +p[1]; });
    mount(el, o);
  });
})();
