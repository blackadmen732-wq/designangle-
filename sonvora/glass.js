/* SONVORA liquid glass: the refraction filter (Chromium only, where backdrop-filter takes an SVG
   filter), and sections that rise in once as they arrive. Everything works without this file. */
(function () {
  var html = document.documentElement;
  var ua = navigator.userAgent;
  // Chromium renders url() in backdrop-filter; Safari and Firefox would drop the whole effect
  var chromium = /\bChrome\/\d+/.test(ua) && !/\b(CriOS|FxiOS|EdgiOS)\b/.test(ua);
  var quiet = matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more)').matches;
  if (chromium && !quiet) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">'
      + '<filter id="sv-refract" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">'
      + '<feTurbulence type="fractalNoise" baseFrequency="0.0035 0.006" numOctaves="1" seed="11" result="n"/>'
      + '<feGaussianBlur in="n" stdDeviation="6" result="s"/>'
      + '<feDisplacementMap in="SourceGraphic" in2="s" scale="70" xChannelSelector="R" yChannelSelector="G"/>'
      + '</filter></svg>';
    document.body.insertAdjacentHTML('afterbegin', svg);
    html.classList.add('refract');
  }

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = document.querySelectorAll('[data-reveal]');
  if (reduce || !('IntersectionObserver' in window)) { items.forEach(function (e) { e.classList.add('is-in'); }); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px' });
  items.forEach(function (e) { io.observe(e); });
})();
