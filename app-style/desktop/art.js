/*
 * Dark glass art: the light streaks and the chrome mark, drawn in code.
 *
 *   DG.streaks(el, lines)   draws light streaks into el (a .dg-art layer)
 *   DG.glow(el, x, y, size, strength, colour)   a soft light spot behind glass
 *   DG.sweep(el, {strength, seconds})           a band of light that crosses and rests
 *   DG.mark(size)           the chrome "C" mark as an SVG string
 *   DG.enter(root)          staggers [data-enter] children in, once
 *
 *   DG.background(el, preset)   the whole background from one plain object,
 *                               which a user can save and edit; returns a
 *                               handle: .update(preset) .clear() .preset
 *   DG.clear(el)                removes everything the calls above drew in el
 *
 * A preset is plain data (JSON-safe), so a settings screen can offer it:
 *   { kind: 'streaks' | 'glow' | 'sweep' | 'image' | 'solid',
 *     accent: '232 163 61' or '#e8a33d'   the light's colour (white if left out)
 *     intensity: 0 to 1                   how much light, .5 by default
 *     motion: 'none' | 'calm' | 'lively'  calm by default; reduced motion wins
 *     src: 'img/hero.webp'                kind 'image' only
 *     lines: [...]                        kind 'streaks' only; else a default pair }
 *
 * Every moving background pauses while the tab is hidden (the html element
 * gets .dg-paused) and stops under prefers-reduced-motion (the CSS).
 *
 * What code can and cannot do here. A reference made in a 3D or image tool
 * has streaks with real depth: a lit sheet of glass that bends, catches a
 * hot white edge and falls off into black. This draws the same idea from
 * three layers per streak, a wide soft sheet, a blurred glow and a thin hot
 * core, and gets the composition and the feel, not the photograph. Where a
 * screen needs the photograph, render the art in an image tool, export it
 * as a WebP with a transparent or black ground, and put it in .dg-art as an
 * <img>: the rest of the screen does not change.
 *
 * Every streak drifts slowly (20 to 40 seconds a cycle) and a highlight
 * travels along its core. Both stop under prefers-reduced-motion, which is
 * the right call for a background nobody asked to watch.
 *
 * Lines are given in the reference's own pixels, on a 1672 x 941 canvas;
 * the SVG is scaled to cover the screen, so they keep their place.
 */
(function () {
  var NS = 'http://www.w3.org/2000/svg';
  var uid = 0;

  function streaks(el, lines) {
    var id = 'dg' + (++uid);
    var defs = '<filter id="' + id + 'b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>'
      + '<filter id="' + id + 'bb" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="26"/></filter>';
    var body = '';
    lines.forEach(function (l, i) {
      var g = id + 'g' + i, s = id + 's' + i;
      var a = l.from || [0, 0], b = l.to || [1672, 941];
      // the core is hottest at l.hot (0..1 along the line) and fades out to both ends
      var hot = l.hot == null ? 0.55 : l.hot;
      // c: the brand colour the light carries; the hottest point stays white
      var c = l.color || '#fff';
      defs += '<linearGradient id="' + g + '" gradientUnits="userSpaceOnUse" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '">'
        + '<stop offset="0" stop-color="' + c + '" stop-opacity="0"/>'
        + '<stop offset="' + Math.max(0, hot - 0.3) + '" stop-color="' + c + '" stop-opacity=".35"/>'
        + '<stop offset="' + hot + '" stop-color="#fff" stop-opacity="1"/>'
        + '<stop offset="' + Math.min(1, hot + 0.25) + '" stop-color="' + c + '" stop-opacity=".45"/>'
        + '<stop offset="1" stop-color="' + c + '" stop-opacity="0"/></linearGradient>';
      if (l.sheet) {
        defs += '<linearGradient id="' + s + '" gradientUnits="userSpaceOnUse" x1="' + (l.sheetFrom || a)[0] + '" y1="' + (l.sheetFrom || a)[1] + '" x2="' + (l.sheetTo || b)[0] + '" y2="' + (l.sheetTo || b)[1] + '">'
          + '<stop offset="0" stop-color="#fff" stop-opacity="0"/>'
          + '<stop offset=".55" stop-color="#d8d8e0" stop-opacity="' + (l.sheetOpacity || 0.14) + '"/>'
          + '<stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>';
      }
      var o = l.opacity == null ? 1 : l.opacity;
      body += '<g class="dg-streak" style="--dx:' + (l.drift ? l.drift[0] : 14) + 'px;--dy:' + (l.drift ? l.drift[1] : -8) + 'px;--rot:' + (l.drift ? l.drift[2] : 0.6) + 'deg;--dur:' + (l.dur || 28) + 's;--delay:' + (-i * 3.1) + 's;opacity:' + o + '">'
        + (l.sheet ? '<path d="' + l.sheet + '" fill="url(#' + s + ')"/>' : '')
        + '<path d="' + l.d + '" fill="none" stroke="url(#' + g + ')" stroke-width="' + (l.glow || 26) + '" stroke-linecap="round" opacity=".34" filter="url(#' + id + 'bb)"/>'
        + '<path d="' + l.d + '" fill="none" stroke="url(#' + g + ')" stroke-width="' + ((l.width || 2) * 3) + '" stroke-linecap="round" opacity=".8" filter="url(#' + id + 'b)"/>'
        + '<path d="' + l.d + '" fill="none" stroke="url(#' + g + ')" stroke-width="' + (l.width || 2) + '" stroke-linecap="round"/>'
        + '<path class="dg-sheen" pathLength="100" d="' + l.d + '" fill="none" stroke="#fff" stroke-width="' + ((l.width || 2) + 0.6) + '" stroke-linecap="round" filter="url(#' + id + 'b)"/>'
        + '</g>';
    });
    // Calling it again replaces the streaks it drew before, and nothing else
    // in el (it used to replace all of el; every page called it first).
    var old = el.querySelector(':scope > svg.dg-streaks');
    if (old) old.remove();
    el.insertAdjacentHTML('afterbegin', '<svg class="dg-streaks" xmlns="' + NS + '" viewBox="0 0 1672 941" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="mix-blend-mode:screen"><defs>' + defs + '</defs>' + body + '</svg>');
  }

  /* The mark: a C cut at an angle, an inner blade, and three slanted bars,
     in brushed chrome. Drawn on a 120 x 100 box. */
  function mark(size, opts) {
    opts = opts || {};
    var id = 'dgm' + (++uid), w = size || 64, h = Math.round(w * 100 / 120);
    var glow = opts.glow === false ? '' : ' filter="url(#' + id + 'f)"';
    return '<svg class="dg-mark" width="' + w + '" height="' + h + '" viewBox="0 0 120 100" aria-hidden="true">'
      + '<defs><linearGradient id="' + id + 'c" x1="0" y1="0" x2="1" y2="1">'
      + '<stop offset="0" stop-color="#ffffff"/><stop offset=".38" stop-color="#e9e9ee"/>'
      + '<stop offset=".52" stop-color="#9c9da6"/><stop offset=".6" stop-color="#d9dae0"/>'
      + '<stop offset="1" stop-color="#f7f7fa"/></linearGradient>'
      + '<linearGradient id="' + id + 'd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f4f7"/><stop offset="1" stop-color="#8d8e97"/></linearGradient>'
      + '<filter id="' + id + 'f" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="3.2" result="b"/>'
      + '<feFlood flood-color="#fff" flood-opacity=".45"/><feComposite in2="b" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'
      + '<g' + glow + '>'
      // the C: angled cut top right, a beak bottom right
      + '<path fill="url(#' + id + 'c)" d="M104 6H58C30 6 10 25 10 50s20 44 48 44h34L78 79H59C40 79 27 66 27 50s13-29 32-29h31Z"/>'
      // the blade inside the C
      + '<path fill="url(#' + id + 'd)" opacity=".85" d="M46 26C36 31 31 40 31 50s5 19 15 24c-8-1-16-11-16-24s8-23 16-24Z"/>'
      // three slanted bars
      + '<path fill="url(#' + id + 'd)" d="M58 30h9l-6 11h-9ZM71 30h9l-6 11h-9ZM84 30h9l-6 11h-9Z"/>'
      + '</g></svg>';
  }

  function enter(root) {
    var items = (root || document).querySelectorAll('[data-enter]');
    items.forEach(function (el, i) { el.style.setProperty('--i', i); });
    document.documentElement.classList.add('dg-js');
    requestAnimationFrame(function () { requestAnimationFrame(function () { document.documentElement.classList.add('dg-in'); }); });
  }

  /* A soft light spot behind something, so the glass over it has light to
     blur: DG.glow(el, x, y, size, strength, colour) in the reference's pixels;
     colour is three numbers, '232 163 61', and white when left out. */
  function glow(el, x, y, size, a, color) {
    var g = document.createElement('div');
    g.className = 'dg-glow';
    // in % of el, not of the window: the same on a full-screen layer, and
    // right inside a small one (a preview tile, a panel)
    g.style.cssText = 'left:' + (x - size / 2) / 16.72 + '%;top:' + (y - size / 2) / 9.41 + '%;width:' + size / 16.72 + '%;height:' + size * .7 / 9.41 + '%;--a:' + (a || .1) + (color ? ';--c:' + color : '');
    el.appendChild(g);
  }

  /* A broad band of light that crosses the screen slowly and rests:
     DG.sweep(el, {strength, seconds}). Stops half way under reduced motion. */
  function sweep(el, o) {
    o = o || {};
    var s = document.createElement('div');
    s.className = 'dg-sweep';
    s.style.cssText = '--a:' + (o.strength || .06) + ';--dur:' + (o.seconds || 14) + 's';
    el.appendChild(s);
  }

  /* ---------------------------------------------- teardown and presets */

  function clear(el) {
    if (!el) return;
    el.querySelectorAll(':scope > .dg-streaks, :scope > .dg-glow, :scope > .dg-sweep, :scope > .dg-bg-image, :scope > .dg-bg-solid').forEach(function (n) { n.remove(); });
    el.classList.remove('dg-still', 'dg-lively');
    el.style.removeProperty('--dg-tempo');
  }

  // '232 163 61', '#e8a33d' or '#e8a' as three numbers; null if not a colour
  function rgb(c) {
    if (!c) return null;
    c = String(c).trim();
    if (/^\d{1,3}\s+\d{1,3}\s+\d{1,3}$/.test(c)) return c;
    var m = c.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return null;
    var h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
    return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }).join(' ');
  }
  var hex = function (t) { return '#' + t.split(' ').map(function (n) { return ('0' + (+n).toString(16)).slice(-2); }).join(''); };

  var DEFAULT_LINES = [
    { d: 'M-40 760 C 300 640, 620 600, 980 360 S 1500 80, 1720 -20', hot: .62, width: 2.4, glow: 30, dur: 30 },
    { d: 'M1720 700 C 1420 760, 1180 820, 900 960', hot: .3, width: 1.8, glow: 24, dur: 34, opacity: .7 }
  ];

  function background(el, preset) {
    var handle = { el: el, preset: null };
    handle.update = function (p) {
      p = p || {};
      clear(el);
      var kind = p.kind || 'streaks';
      var a = rgb(p.accent);                      // null: white light
      var k = p.intensity == null ? .5 : Math.max(0, Math.min(1, +p.intensity));
      var motion = p.motion || 'calm';
      if (motion === 'none' || motion === false) el.classList.add('dg-still');
      if (motion === 'lively') el.classList.add('dg-lively');
      if (kind === 'streaks') {
        streaks(el, (p.lines || DEFAULT_LINES).map(function (l) {
          var o = {}; for (var key in l) o[key] = l[key];
          if (a && !o.color) o.color = hex(a);
          o.opacity = (o.opacity == null ? 1 : o.opacity) * (.4 + k * 1.2);
          return o;
        }));
        glow(el, 1180, 380, 900, .02 + k * .06, a);
      } else if (kind === 'glow') {
        glow(el, 1250, 300, 900, .03 + k * .1, a);
        glow(el, 420, 760, 1100, .02 + k * .06, a);
      } else if (kind === 'sweep') {
        glow(el, 836, 300, 1200, .02 + k * .05, a);
        sweep(el, { strength: .02 + k * .08, seconds: motion === 'lively' ? 12 : 18 });
      } else if (kind === 'image' && p.src) {
        var img = document.createElement('img');
        img.className = 'dg-bg-image'; img.src = p.src; img.alt = ''; img.decoding = 'async';
        img.style.opacity = String(.25 + k * .6);
        el.appendChild(img);
      } else if (kind === 'solid') {
        var d = document.createElement('div');
        d.className = 'dg-bg-solid';
        d.style.background = p.color || (a ? 'rgb(' + a + ' / ' + (.04 + k * .12) + ')' : 'transparent');
        el.appendChild(d);
      }
      handle.preset = JSON.parse(JSON.stringify(p));
      return handle;
    };
    handle.clear = function () { clear(el); handle.preset = null; };
    return handle.update(preset);
  }

  // Nothing animates in a tab nobody can see: pause every background loop.
  function hidden() { document.documentElement.classList.toggle('dg-paused', document.hidden); }
  document.addEventListener('visibilitychange', hidden);
  hidden();

  window.DG = { streaks: streaks, mark: mark, enter: enter, glow: glow, sweep: sweep, background: background, clear: clear };
})();
