/*
 * Editorial: where the reader is. A hairline under the masthead fills as
 * the article is read, and the contents column marks the chapter on screen.
 * Both follow the scroll position directly: nothing animates on its own, so
 * there is nothing to turn off under reduced motion.
 */
(function () {
  'use strict';
  var P = window.DA_PAGE; if (!P) return;
  var bar = P.$('readBar'), article = document.querySelector('.ed-grid');
  var toc = P.all('.ed-toc a'), box = document.querySelector('.ed-toc-box');
  var wide = window.matchMedia('(min-width: 960px)');

  // The contents are open beside the text on a wide screen, and folded on a
  // phone, where they would push the first paragraph off the screen.
  function fold() { if (box) box.open = wide.matches; }
  fold();
  if (wide.addEventListener) wide.addEventListener('change', fold);
  // On a phone, choosing a chapter folds the list again.
  toc.forEach(function (a) { a.addEventListener('click', function () { if (!wide.matches && box) box.open = false; }); });

  var targets = toc.map(function (a) { return document.querySelector(a.getAttribute('href')); });
  var ticking = false;
  function update() {
    ticking = false;
    if (bar && article) {
      var r = article.getBoundingClientRect(), h = r.height - window.innerHeight * 0.6;
      var read = Math.min(1, Math.max(0, -r.top / Math.max(1, h)));
      bar.style.setProperty('--read', read.toFixed(4));
    }
    // The chapter whose top has passed a third of the way down the screen.
    var line = window.innerHeight * 0.33, here = -1;
    targets.forEach(function (t, i) { if (t && t.getBoundingClientRect().top <= line) here = i; });
    toc.forEach(function (a, i) {
      var on = i === here;
      a.classList.toggle('is-here', on);
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
  }
  function ask() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', ask, { passive: true });
  window.addEventListener('resize', ask);
  update();
})();
