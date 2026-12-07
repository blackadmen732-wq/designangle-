/* SONVORA's light, from Design Angle's art.js (DG). One composition for every page so moving
   between them feels like one place: a lit sheet bending down out of the top right, a second
   rising from the bottom left like the edge of a sound wave, a soft spot behind the main panel,
   and one slow band of light. Nothing cycles faster than 24s; reduced motion stops it all (CSS). */
(function () {
  var art = document.getElementById('art');
  if (!art || !window.DG) return;
  DG.streaks(art, [
    { d: 'M1720 120 C 1480 210, 1280 330, 1060 520', from: [1720, 120], to: [1060, 520], hot: .28, width: 2.6, glow: 42,
      sheet: 'M1720 120 C 1480 210, 1280 330, 1060 520 L 1300 520 C 1440 400, 1560 330, 1720 300 Z', sheetFrom: [1700, 200], sheetTo: [1150, 520], sheetOpacity: .14, drift: [-10, 6, -.4], dur: 34 },
    { d: 'M1720 40 C 1560 90, 1420 150, 1290 240', from: [1720, 40], to: [1290, 240], hot: .4, width: 1.2, glow: 16, opacity: .6, drift: [-8, 8, -.3], dur: 28 },
    { d: 'M-40 960 C 220 920, 440 860, 700 760', from: [-40, 960], to: [700, 760], hot: .62, width: 2.4, glow: 40,
      sheet: 'M-40 960 C 220 920, 440 860, 700 760 L 520 760 C 320 830, 140 860, -40 880 Z', sheetFrom: [0, 920], sheetTo: [620, 760], sheetOpacity: .12, drift: [10, -6, .4], dur: 30 },
    { d: 'M200 990 C 380 960, 560 920, 760 850', from: [200, 990], to: [760, 850], hot: .5, width: 1, glow: 14, opacity: .5, drift: [6, -4, .2], dur: 26 }
  ]);
  var spot = document.body.getAttribute('data-light');
  if (spot) { var p = spot.split(' ').map(Number); DG.glow(art, p[0], p[1], p[2] || 900, p[3] || .07); }
  DG.sweep(art, { strength: .045, seconds: 18 });
})();
