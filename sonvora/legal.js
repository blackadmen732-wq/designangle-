// The legal pages: a contents list that folds away on phones and stays beside the text on wide screens,
// the section you are reading marked in it, and the privacy contact taken from config.js. If the owner
// has not published a contact address yet, the page says so instead of inventing one.
(function () {
  var mail = (window.SONVORA && window.SONVORA.privacyEmail || '').trim();
  var ok = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail);
  document.querySelectorAll('[data-contact]').forEach(function (el) {
    if (ok) {
      var a = document.createElement('a'); a.href = 'mailto:' + mail; a.textContent = mail;
      el.replaceChildren(a);
    } else {
      el.textContent = 'No contact address has been published yet. One will be added here before SONVORA opens to the public.';
      el.classList.add('is-missing');
    }
  });

  var toc = document.querySelector('.doc-toc');
  if (!toc) return;
  var wide = window.matchMedia('(min-width: 1000px)');
  var fit = function () { if (wide.matches) toc.open = true; };
  fit(); wide.addEventListener ? wide.addEventListener('change', fit) : wide.addListener(fit);
  // on a phone, choosing a section folds the list away again
  toc.addEventListener('click', function (e) { if (e.target.closest('a') && !wide.matches) toc.open = false; });

  var links = {};
  toc.querySelectorAll('a[href^="#"]').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
  if (!('IntersectionObserver' in window)) return;
  var seen = new Map();
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { seen.set(en.target.id, en.isIntersecting ? en.boundingClientRect.top : null); });
    var best = null, top = Infinity;
    seen.forEach(function (t, id) { if (t !== null && t < top) { top = t; best = id; } });
    if (!best) return;
    Object.keys(links).forEach(function (id) { if (id === best) links[id].setAttribute('aria-current', 'location'); else links[id].removeAttribute('aria-current'); });
  }, { rootMargin: '-10% 0px -60% 0px' });
  document.querySelectorAll('.doc h2[id]').forEach(function (h) { io.observe(h); });
})();
