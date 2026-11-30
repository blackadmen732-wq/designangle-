/*
 * Product: the views, the finishes, and the bar that rises on a phone.
 *
 * A view button shows its picture in the large frame. A finish shows that
 * finish in the frame, names it, and is carried into the enquiry form, so
 * nobody types again what they already chose. Changing a picture is
 * occasional, so it is a short fade (the --t-quick token); under reduced
 * motion it is a swap.
 */
(function () {
  'use strict';
  var P = window.DA_PAGE; if (!P) return;
  var stage = P.$('stageImg'); if (!stage) return;
  var thumbs = P.all('.pd-thumb'), finishes = P.all('.pd-finish input');

  function show(src, alt) {
    if (stage.getAttribute('src') === src) return;
    if (P.reduce) { stage.src = src; stage.alt = alt; return; }
    stage.classList.add('is-swapping');
    var next = new Image();
    next.onload = next.onerror = function () { stage.src = src; stage.alt = alt; stage.classList.remove('is-swapping'); };
    next.src = src;
  }
  function press(btn) { thumbs.forEach(function (t) { t.setAttribute('aria-pressed', t === btn ? 'true' : 'false'); }); }

  thumbs.forEach(function (t) {
    t.addEventListener('click', function () { press(t); show(t.dataset.src, t.dataset.alt); });
  });

  finishes.forEach(function (f) {
    f.addEventListener('change', function () {
      var name = P.$('finishName'); if (name) name.textContent = f.value;
      // The first view is the finish view: it follows the choice.
      var fv = document.querySelector('.pd-thumb[data-finish-view]');
      if (fv) {
        fv.dataset.src = f.dataset.src; fv.dataset.alt = f.dataset.alt;
        var im = fv.querySelector('img'); if (im) im.src = f.dataset.thumb || f.dataset.src;
        fv.setAttribute('aria-label', 'Front, in ' + f.value);
        press(fv);
      }
      show(f.dataset.src, f.dataset.alt);
      var pick = P.$('bk-choice'); if (pick) pick.value = f.value;
    });
  });

  /* The bar on a phone: up once the panel's own button has scrolled off the
     top, down again while the form itself is on screen. It never covers the
     first screen, where the panel's button is in reach anyway. */
  var bar = P.$('buyBar'), btn = P.$('buyBtn'), form = document.querySelector('.pd-enquire');
  if (bar && btn && 'IntersectionObserver' in window) {
    var past = false, atForm = false, top = document.querySelector('.pd-top');
    // One action on screen at a time: while the bar is up, the header's own
    // button steps aside (on a phone; the bar never shows on a wide screen).
    function place() { var up = past && !atForm; bar.classList.toggle('is-down', !up); if (top) top.classList.toggle('bar-up', up); }
    bar.classList.add('is-down'); bar.hidden = false;
    new IntersectionObserver(function (es) { var e = es[0]; past = !e.isIntersecting && e.boundingClientRect.top < 0; place(); }).observe(btn);
    if (form) new IntersectionObserver(function (es) { atForm = es[0].isIntersecting; place(); }, { rootMargin: '0px 0px -30% 0px' }).observe(form);
  }
})();
