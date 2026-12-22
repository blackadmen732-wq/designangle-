/*
 * Design Angle site kit: behaviour and motion.
 * The HTML is already complete (build.js writes all content). This file only adds
 * the hero slider, tabs, form message and the GSAP/Lenis motion layer.
 * Motion rules live in DESIGN.md. Keep to them: one tempo, expo easing, transform/opacity only.
 */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var G = window.gsap, ST = window.ScrollTrigger, SPLIT = window.SplitText;
  var motion = !!(G && ST) && !reduce;
  if (G && ST) G.registerPlugin(ST);
  if (G && SPLIT) G.registerPlugin(SPLIT);
  function $(id) { return document.getElementById(id); }
  function all(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  /* ---------- Hero slider ---------- */
  var stage = $('stage'), frame = $('frame'), dots = $('dots');
  /* Layouts other than the default ship no slider. Every lookup below must
     survive that: before this guard, `thumbs.forEach` threw on a null element
     and took the whole motion layer down with it — no Lenis, no reveals, no
     counters — on every page that is not a carousel. */
  var slides = all('.slide', frame), infos = all('#dishInfo > div');
  var thumbs = [$('thumb1'), $('thumb2')].filter(Boolean);
  var hasSlider = !!(stage && frame && dots && slides.length);
  var n = slides.length, active = 0, timer = null, DUR = 5200, paused = true, dotBtns = [];
  var names = infos.map(function (b) { return b.querySelector('h2').textContent; });

  slides.forEach(function (s, i) {
    var dot = document.createElement('button'); dot.type = 'button'; dot.setAttribute('aria-label', names[i]); dot.innerHTML = '<span></span>';
    dot.addEventListener('click', function () { go(i, i > active ? 1 : -1); });
    dots.appendChild(dot); dotBtns.push(dot);
  });
  thumbs.forEach(function (t, k) { t.addEventListener('click', function () { go(active + k + 1, 1); }); });

  var FULL = 'inset(0% 0% 0% 0%)';
  function slideTo(prev, dir) {
    var inn = slides[active], out = slides[prev];
    if (!motion) { slides.forEach(function (s, k) { s.classList.toggle('on', k === active); }); return; }
    G.killTweensOf(slides.concat(slides.map(function (s) { return s.firstElementChild; })));
    slides.forEach(function (s) { if (s !== inn && s !== out) { s.classList.remove('on'); G.set([s, s.firstElementChild], { clearProps: 'all' }); } });
    inn.classList.add('on'); out.classList.add('on');
    G.set(out, { zIndex: 1, clipPath: FULL }); G.set(inn, { zIndex: 2 });
    G.fromTo(inn, { clipPath: dir > 0 ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)' }, {
      clipPath: FULL, duration: 1.15, ease: 'expo.inOut',
      onComplete: function () { out.classList.remove('on'); G.set([inn, out, out.firstElementChild], { clearProps: 'all' }); }
    });
    G.fromTo(inn.firstElementChild, { xPercent: dir * 24, scale: 1.28 }, { xPercent: 0, scale: 1, duration: 1.15, ease: 'expo.inOut' });
    G.to(out.firstElementChild, { xPercent: -dir * 18, duration: 1.15, ease: 'expo.inOut' });
  }
  function render(prev, dir) {
    if (prev >= 0 && prev !== active) slideTo(prev, dir);
    infos.forEach(function (b, i) {
      b.classList.toggle('on', i === active); b.classList.toggle('out', i === prev && i !== active);
      b.setAttribute('aria-hidden', i === active ? 'false' : 'true');
    });
    dotBtns.forEach(function (b, i) { b.classList.remove('run'); b.classList.toggle('on', i === active); b.setAttribute('aria-current', i === active ? 'true' : 'false'); });
    thumbs.forEach(function (t, k) {
      var show = (active + k + 1) % n;
      all('img', t).forEach(function (im, i) { im.classList.toggle('on', i === show); });
      t.setAttribute('aria-label', 'Show ' + names[show]);
    });
    stage.style.setProperty('--tint', slides[active].dataset.tint);
    schedule();
  }
  function schedule() {
    clearTimeout(timer);
    if (reduce || paused || document.hidden || n < 2) return;
    var b = dotBtns[active]; b.style.setProperty('--dur', DUR + 'ms'); void b.offsetWidth; b.classList.add('run');
    timer = setTimeout(function () { go(active + 1, 1); }, DUR);
  }
  function go(i, dir) { var prev = active; active = (i + n) % n; if (prev === active) return; render(prev, dir || 1); }
  var hovering = false;
  function hold(v) { paused = v; if (v) { clearTimeout(timer); dotBtns[active].classList.remove('run'); } else { schedule(); } }

  if (hasSlider) {
    $('next').addEventListener('click', function () { go(active + 1, 1); });
    $('prev').addEventListener('click', function () { go(active - 1, -1); });
    var hero = document.querySelector('.hero');
    hero.addEventListener('mouseenter', function () { hovering = true; hold(true); });
    hero.addEventListener('mouseleave', function () { hovering = false; hold(false); });
    hero.addEventListener('focusin', function () { hold(true); });
    hero.addEventListener('focusout', function () { if (!hovering) hold(false); });
    document.addEventListener('visibilitychange', schedule);
    var sx = null;
    stage.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (sx === null) return; var dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 40) go(active + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    }, { passive: true });
    render(-1, 1);
  }

  /* ---------- Tabs ---------- */
  var tabBtns = all('#tabs button'), panels = all('.menu-list');
  tabBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      tabBtns.forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
      panels.forEach(function (p) { p.hidden = p.dataset.panel !== b.dataset.panel; });
      if (ST) ST.refresh();
    });
  });

  /* ---------- Header ---------- */
  var top = $('top');
  function onScroll() { top.classList.toggle('scrolled', window.scrollY > 8); }
  // The header's button fills only once the hero's own has left the screen.
  var heroBtn = document.querySelector('.hero-cta .btn');
  if (heroBtn && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { top.classList.toggle('cta-on', !es[0].isIntersecting); }).observe(heroBtn);
  } else top.classList.add('cta-on');
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- Motion (GSAP + Lenis). Without them the page is complete and static. ---------- */
  function startAuto() { paused = hovering; schedule(); }
  if (!motion) { root.classList.remove('gs-wait'); startAuto(); }
  else {
    var EASE = 'expo.out';
    var track = $('hsTrack');
    if (window.Lenis) {
      var lenis = new window.Lenis({ autoRaf: false });
      lenis.on('scroll', ST.update);
      G.ticker.add(function (t) { lenis.raf(t * 1000); });
      G.ticker.lagSmoothing(0);
      all('a[href^="#"]').forEach(function (a) {
        a.addEventListener('click', function (e) {
          var t = document.querySelector(a.getAttribute('href')); if (!t) return;
          e.preventDefault(); lenis.scrollTo(t, { offset: t.id === 'top' ? 0 : -70, duration: 1.4 });
        });
      });
    }

    var fonts = (document.fonts && document.fonts.ready) || Promise.resolve();
    Promise.race([fonts, new Promise(function (r) { setTimeout(r, 1200); })]).then(function () {
      /* Intro: one orchestrated load sequence */
      var tl = G.timeline({ defaults: { ease: EASE }, onComplete: startAuto });
      var lines = SPLIT ? SPLIT.create('#headline', { type: 'lines', mask: 'lines' }).lines : ['#headline'];
      tl.from('.hero .eyebrow', { y: 18, opacity: 0, duration: .8 }, 0)
        .from(lines, { yPercent: 110, duration: 1.1, stagger: .09 }, .05);

      if (hasSlider) {
        tl.from(frame, { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut' }, 0)
          .from(slides[0].firstElementChild, { scale: 1.4, duration: 1.9 }, 0)
          .from('.blob', { opacity: 0, duration: 1.2 }, .5)
          .from(['#dishInfo', '.hero-cta'], { y: 28, opacity: 0, duration: .9, stagger: .1 }, .65)
          // fromTo, not from: a from() reads its end value from the page, and
          // a CSS transition on the same property once handed it 0.6, so the
          // thumbs stayed at 60% for good. The end is explicit, and cleared.
          .fromTo('.thumb', { scale: .6, opacity: 0 }, { scale: 1, opacity: 1, duration: .8, stagger: .12, ease: 'back.out(1.6)', clearProps: 'transform,opacity' }, 1);
      } else if (document.body.classList.contains('layout-atelier')) {
        /* The photograph is the page. It settles out of an over-scale rather
           than wiping in, so the first thing that moves is the picture itself. */
        tl.from('.shot-img', { scale: 1.16, duration: 2.2, ease: 'expo.out' }, 0)
          .from('.hero-scrim', { opacity: 0, duration: 1.4 }, 0)
          .from('.hero-cta > *', { y: 24, opacity: 0, duration: .9, stagger: .08 }, .75)
          .from('.hero-foot', { opacity: 0, duration: .9 }, .95);
      } else if (document.body.classList.contains('layout-counter')) {
        /* The photo wipes up, then what a caller needs arrives in the order
           they need it: the number, the hours, the services. */
        tl.from('.counter-shot', { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.3, ease: 'expo.inOut' }, .1)
          .from('.counter-shot > img', { scale: 1.2, duration: 1.8 }, .1)
          .from('.counter-card', { y: 20, opacity: 0, duration: .9 }, .7)
          .from(['.counter-lead', '.counter-actions', '.counter-hours'], { y: 24, opacity: 0, duration: .9, stagger: .1 }, .55)
          .from('.counter-services li', { y: 16, opacity: 0, duration: .7, stagger: .05 }, .8);
      } else {
        tl.from('.still-shot', { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut' }, .1)
          .from('.still-shot img', { scale: 1.25, duration: 1.9 }, .1)
          .from(['.still-lead', '.hero-cta'], { y: 24, opacity: 0, duration: .9, stagger: .1 }, .6);
      }
      root.classList.remove('gs-wait');

      /* Masked heading reveals */
      all('[data-split]').forEach(function (h) {
        var parts = SPLIT ? SPLIT.create(h, { type: 'lines', mask: 'lines' }).lines : [h];
        G.from(parts, { yPercent: 110, duration: .9, stagger: .08, ease: EASE, scrollTrigger: { trigger: h, start: 'top 88%', once: true } });
      });
      ST.refresh();
    });

    /* Quiet reveals for supporting blocks */
    all('[data-reveal]').forEach(function (e) {
      G.from(e, { y: 34, opacity: 0, duration: .9, ease: EASE, scrollTrigger: { trigger: e, start: 'top 90%', once: true } });
    });

    /* Belt speeds up with scroll velocity */
    var beltAnim = null, boost = 0;
    try { beltAnim = $('belt').getAnimations()[0]; } catch (e) {}
    ST.create({ onUpdate: function (self) { boost = Math.min(Math.abs(self.getVelocity()) / 350, 5); } });
    if (beltAnim) G.ticker.add(function () { boost *= .93; beltAnim.playbackRate = 1 + boost; });

    /* Signature moment: pinned horizontal showcase on wide screens.
       Only the default layout has one — the others show their work another way. */
    var mm = G.matchMedia();
    if (track) mm.add('(min-width: 861px)', function () {
      var sec = track.parentNode; sec.classList.add('is-pinned');
      var dist = function () { return Math.max(0, track.scrollWidth - window.innerWidth); };
      var tween = G.to(track, {
        x: function () { return -dist(); }, ease: 'none',
        scrollTrigger: { trigger: sec, pin: true, scrub: .6, start: 'top top', end: function () { return '+=' + dist(); }, invalidateOnRefresh: true }
      });
      G.to('#hsBar', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: sec, start: 'top top', end: function () { return '+=' + dist(); }, scrub: .6 } });
      all('.card', track).forEach(function (c) {
        G.fromTo(c.querySelector('img'), { xPercent: -7 }, { xPercent: 7, ease: 'none', scrollTrigger: { trigger: c, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
      });
      return function () { sec.classList.remove('is-pinned'); G.set(track, { clearProps: 'all' }); };
    });

    /* Atelier hero: the photograph drifts slower than the page it sits behind,
       and the text block lifts away a little faster. Both are transforms, so
       neither costs a layout. */
    if (document.querySelector('.hero-atelier')) {
      G.to('.shot-img', {
        yPercent: 14, ease: 'none',
        scrollTrigger: { trigger: '.hero-atelier', start: 'top top', end: 'bottom top', scrub: true }
      });
      G.to('.atelier-text', {
        yPercent: -22, opacity: .25, ease: 'none',
        scrollTrigger: { trigger: '.hero-atelier', start: 'top top', end: 'bottom top', scrub: true }
      });
    }

    /* Gallery: each figure uncovers upward while its photograph settles out of
       an over-scale, so the picture arrives already in motion. */
    all('.plate').forEach(function (p, i) {
      var im = p.querySelector('img');
      var tl = G.timeline({ scrollTrigger: { trigger: p, start: 'top 85%', once: true } });
      tl.from(p, { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.25, ease: 'expo.inOut' }, 0);
      if (im) tl.from(im, { scale: 1.28, duration: 1.7, ease: EASE }, 0);
      if (im) G.fromTo(im, { yPercent: -7 }, { yPercent: 7, ease: 'none',
        scrollTrigger: { trigger: p, start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    /* Price rows: the line rises and the rule draws in under it.
       One tween, not two. Two `from()`s on the same element read the element's
       current state as their end value, so the second one captured the
       opacity:0 the first had just set — and the whole price list stayed
       invisible. */
    /* One trigger per list, not one per row. Two earlier shapes both failed:
       tweening the --rule custom property directly left every row stuck at its
       from-state, and giving each row its own ScrollTrigger put triggers on
       rows inside [hidden] tab panels, which blew up ScrollTrigger's refresh
       and took the rest of the motion layer with it. */
    all('.ledger').forEach(function (listEl) {
      var rows = all('li', listEl);
      if (!rows.length) return;
      G.from(rows, {
        y: 18, opacity: 0, duration: .8, stagger: .06, ease: EASE,
        scrollTrigger: { trigger: listEl, start: 'top 88%', once: true }
      });
      rows.forEach(function (li, i) {
        var o = { v: 0 };
        G.to(o, {
          v: 1, duration: .9, delay: i * .06, ease: EASE,
          scrollTrigger: { trigger: listEl, start: 'top 88%', once: true },
          onUpdate: function () { li.style.setProperty('--rule', o.v); }
        });
      });
    });

    /* Story photo: clip reveal + slow parallax */
    G.from('#storyPic', { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut', scrollTrigger: { trigger: '#storyPic', start: 'top 80%', once: true } });
    G.fromTo('#storyPic img', { yPercent: -13 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '#storyPic', start: 'top bottom', end: 'bottom top', scrub: true } });
    G.fromTo('#bandImg', { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.band', start: 'top bottom', end: 'bottom top', scrub: true } });

    /* Counters (whole numbers only; anything else stays as written) */
    all('[data-count]').forEach(function (b) {
      var end = Number(b.dataset.count), suf = b.dataset.suffix || '';
      if (!isFinite(end) || Math.round(end) !== end) return;
      var o = { v: 0 };
      G.to(o, { v: end, duration: 1.6, ease: 'power3.out', snap: { v: 1 }, scrollTrigger: { trigger: b, start: 'top 92%', once: true }, onUpdate: function () { b.textContent = o.v + suf; } });
    });

    /* Footer wordmark */
    var chars = SPLIT ? SPLIT.create('#mark', { type: 'chars', mask: 'chars' }).chars : ['#mark'];
    G.from(chars, { yPercent: 105, duration: 1, stagger: .05, ease: EASE, scrollTrigger: { trigger: '#mark', start: 'top 96%', once: true } });

    window.addEventListener('load', function () { ST.refresh(); });
  }

  /* ---------- "Do you come out to me?" ----------
     Answered as soon as the ZIP is five digits, before the visitor fills in
     anything else. The distance travels with the enquiry so the owner sees
     how far the job is without looking it up. */
  var area = null;
  (function serviceArea() {
    var zipEl = $('bk-zip'), out = $('areaMsg'), cfg = window.DA_TRACK;
    if (!zipEl || !out || !cfg || !cfg.endpoint || !cfg.siteId) return;
    var base = cfg.endpoint.replace(/\/collect$/, '/service-area');
    var timer = null, last = '';

    function ask(zip) {
      out.className = 'area-msg on thinking';
      out.textContent = 'Checking\u2026';
      fetch(base + '?siteId=' + encodeURIComponent(cfg.siteId) + '&zip=' + encodeURIComponent(zip))
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || zipEl.value.trim() !== zip) return;   // they kept typing
          area = (d.status === 'in_area' || d.status === 'outside_area') ? d : null;
          if (d.status === 'not_configured') { out.className = 'area-msg'; out.textContent = ''; return; }
          out.className = 'area-msg on ' + (d.status === 'in_area' ? 'yes' : 'no');
          out.textContent = d.message || '';
        })
        .catch(function () { out.className = 'area-msg'; out.textContent = ''; area = null; });
    }

    zipEl.addEventListener('input', function () {
      var zip = zipEl.value.replace(/[^0-9]/g, '').slice(0, 5);
      if (zipEl.value !== zip) zipEl.value = zip;
      clearTimeout(timer);
      area = null;
      if (zip.length < 5) { out.className = 'area-msg'; out.textContent = ''; last = ''; return; }
      if (zip === last) return;
      last = zip;
      timer = setTimeout(function () { ask(zip); }, 250);
    });

    /* "Use my current location". On a phone this is one tap instead of
       typing a ZIP. The browser asks permission; nothing happens without it.
       The coordinates only go to our own endpoint, which matches them to the
       nearest ZIP we already hold and returns the ZIP, never a street
       address. The visitor still types their address themselves. */
    var btn = $('bk-locate');
    if (!btn) return;
    if (!navigator.geolocation) { btn.hidden = true; return; }

    btn.addEventListener('click', function () {
      btn.disabled = true;
      var original = btn.lastChild.textContent;
      btn.lastChild.textContent = ' Finding you\u2026';
      out.className = 'area-msg on thinking';
      out.textContent = 'Checking your area\u2026';

      function done(cls, text) {
        btn.disabled = false;
        btn.lastChild.textContent = original;
        out.className = 'area-msg on ' + cls;
        out.textContent = text;
      }

      navigator.geolocation.getCurrentPosition(function (pos) {
        var lat = pos.coords.latitude.toFixed(5), lon = pos.coords.longitude.toFixed(5);
        fetch(base + '?siteId=' + encodeURIComponent(cfg.siteId) + '&lat=' + lat + '&lon=' + lon)
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            if (!d || !d.zip) { done('', d && d.message ? d.message : 'Type your ZIP code instead.'); return; }
            zipEl.value = d.zip;
            last = d.zip;
            area = (d.status === 'in_area' || d.status === 'outside_area') ? d : null;
            done(d.status === 'in_area' ? 'yes' : 'no', d.message || '');
            var addrEl = $('bk-address');
            if (addrEl && !addrEl.value) addrEl.focus();
          })
          .catch(function () { done('', 'Type your ZIP code instead.'); });
      }, function () {
        // Refused, or the device could not get a fix. Not an error worth
        // alarming anyone about: the ZIP field is right there.
        done('', 'No problem, type your ZIP code instead.');
      }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
    });
  })();

  /* ---------- A preview's banner and a pinned header ----------
     The atelier header is pinned to the top of the screen over the photo,
     and a preview's banner is part of the page: the header sat on the
     banner and "Preview" ran into the shop's name. Keep the header just
     under the banner, rising with it as the page scrolls, then pinned. */
  (function underBanner() {
    var bar = document.querySelector('.preview-bar'), top = $('top');
    if (!bar || !top || getComputedStyle(top).position !== 'fixed') return;
    function place() {
      top.style.top = Math.max(0, bar.getBoundingClientRect().bottom) + 'px';
      // The photo gives up the banner's height, so the first screen still
      // ends where the photo does, "Scroll" and all.
      root.style.setProperty('--preview-h', bar.offsetHeight + 'px');
    }
    place();
    window.addEventListener('scroll', place, { passive: true });
    // The banner changes height when its font arrives and when the screen
    // turns; the header follows it.
    if (window.ResizeObserver) new ResizeObserver(place).observe(bar);
    else window.addEventListener('resize', place);
  })();

  /* ---------- The footer wordmark fits its name ----------
     site.css sets it as large as the screen allows, which is too large for a
     long name in a wide face: "Comb & Coat." ran 41px off a phone and was
     cut. Measure what is actually drawn (split into letters for the reveal,
     which loses the kerning and widens it) and shrink it until it fits, with
     the page's gutter either side. Again once the font has loaded. */
  (function fitMark() {
    var m = $('mark'); if (!m) return;
    function width() { var r = document.createRange(); r.selectNodeContents(m); return r.getBoundingClientRect().width; }
    function fit() {
      var before = m.style.fontSize, room = m.clientWidth - 40;
      m.style.fontSize = '';
      // Twice: split letters do not scale quite in proportion, so the first
      // step lands a few pixels wide and the second corrects it.
      for (var i = 0; i < 2; i++) {
        var w = width();
        if (w <= room) break;
        m.style.fontSize = (parseFloat(getComputedStyle(m).fontSize) * room / w).toFixed(1) + 'px';
      }
      if (m.style.fontSize !== before && window.ScrollTrigger) window.ScrollTrigger.refresh();
    }
    fit();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(fit, 150); });
  })();

  /* ---------- Details the owner changes in their panel ----------
     The page already contains the hours and phone built into it, so if this
     fetch fails or is slow the visitor still sees correct information. This
     only overwrites them when newer values actually arrive. */
  (function liveDetails() {
    var cfg = window.DA_TRACK;
    if (!cfg || !cfg.endpoint || !cfg.siteId) return;
    var url = cfg.endpoint.replace(/\/collect$/, '/settings') + '?siteId=' + encodeURIComponent(cfg.siteId);
    fetch(url).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d) return;

      if (d.phone) {
        all('[data-live="phone"]').forEach(function (a) {
          a.textContent = d.phone;
          a.setAttribute('href', 'tel:' + d.phone.replace(/[^0-9+]/g, ''));
        });
      }

      if (d.hours && d.hours.length) {
        all('[data-live="hours"]').forEach(function (t) {
          var body = t.tBodies[0] || t;
          body.textContent = '';
          d.hours.forEach(function (row) {
            var tr = body.insertRow();
            tr.insertCell().textContent = row[0];
            tr.insertCell().textContent = row[1];
          });
        });
      }

      if (d.notice) {
        var bar = $('noticeBar');
        bar.querySelector('span').textContent = d.notice;
        bar.hidden = false;
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();
      }
    }).catch(function () { /* the built-in details stand */ });
  })();

  /* ---------- The request form ----------
     This is where the money comes from, so it asks for the few things that
     make a lead usable: who you are, how to reach you, where the work is,
     and what you need. A name with no phone number is not a lead.

     The confirmation is only shown once the collector has accepted the lead.
     If it has not, the person is told so and given the phone number. */
  var form = $('reqForm'), msg = $('bk-msg'), date = $('bk-date');
  // A page that is not a business (kind in content.js) has no form, and
  // everything from here to the end is the form's.
  if (!form) return;
  var submitBtn = form.querySelector('button[type="submit"], button:not([type])');
  var now = new Date(), iso = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  date.min = iso; if (!date.value) date.value = iso;

  function val(id) { var el = $(id); return el ? el.value.trim() : ''; }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    msg.hidden = false; msg.textContent = '';

    var name = val('bk-name'), phone = val('bk-phone'), addr = val('bk-address');

    // Check in the order the fields appear, so the message always points at
    // the first thing that needs fixing rather than the last.
    var problem = null;
    if (!name) problem = ['bk-name', form.dataset.nameError];
    else if (!phone) problem = ['bk-phone', form.dataset.phoneError];
    else if ($('bk-address') && !addr) problem = ['bk-address', form.dataset.addressError];
    else if (!date.value) problem = ['bk-date', form.dataset.dateError];

    if (problem) {
      msg.className = 'msg err';
      msg.textContent = problem[1];
      var bad = $(problem[0]); if (bad) bad.focus();
      return;
    }

    // Connected to the business's calendar (booking.js): book the free time
    // they picked. Otherwise it is a request, sent to the owner below.
    if (window.DA_BOOKING && window.DA_BOOKING.live()) {
      window.DA_BOOKING.book({ name: name, phone: phone, email: val('bk-email'), address: addr, city: val('bk-city'), zip: val('bk-zip'), notes: val('bk-notes') });
      return;
    }

    var nice = new Date(date.value + 'T12:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    var cfg = window.DA_TRACK;
    var canSend = !!(cfg && cfg.endpoint && cfg.siteId);

    /* ---------------------------------------------------------------------
       Never tell someone their request is in when it is not.

       This used to paint the confirmation first and then fire the POST with
       an empty .catch(). If the network was down, the browser was offline, a
       blocker ate the request, or the site simply had no endpoint configured,
       the visitor read "thanks, see you Tuesday" and the owner never heard.
       On a trades site that is a lost job and a customer who believes they
       booked one.

       Now: the confirmation waits for the server to accept it. If it does not,
       the person is told plainly and given the phone number, because a visitor
       who calls is still a customer and a visitor who walks away is not.
       --------------------------------------------------------------------- */

    function confirmed() {
      var text = form.dataset.confirm
        .replace('{choice}', val('bk-choice')).replace('{date}', nice)
        .replace('{time}', val('bk-time')).replace('{name}', name);
      msg.className = 'msg';
      msg.textContent = '';
      var b = document.createElement('b'); b.textContent = text; msg.appendChild(b);
      if (form.dataset.note) msg.appendChild(document.createTextNode(' ' + form.dataset.note));
      if (submitBtn) submitBtn.disabled = false;
      form.reset();
    }

    function failed() {
      msg.className = 'msg err';
      msg.textContent = form.dataset.failed || 'That did not send. Please call us instead.';
      var tel = form.dataset.callfallback;
      if (tel) {
        msg.appendChild(document.createTextNode(' '));
        var a = document.createElement('a');
        a.href = 'tel:' + tel.replace(/[^0-9+]/g, '');
        a.className = 'sel';
        a.setAttribute('data-live', 'phone');
        a.textContent = tel;
        msg.appendChild(a);
      }
      if (submitBtn) submitBtn.disabled = false;   // they must be able to try again
    }

    if (!canSend) {
      /* No collector wired up. There are two reasons for that and they need
         different answers.

         A DEMO says so in its own note — form.dataset.note — because it is a
         layout being shown to a prospect, and ending every demo in a red
         error makes the kit look broken at exactly the wrong moment.

         A LIVE SITE with no endpoint is a miswiring, and the visitor must be
         told plainly and given the phone number rather than thanked for a
         message nobody received. */
      var demoNote = form.dataset.note || '';
      if (/demonstration|preview|example/i.test(demoNote)) {
        confirmed();
      } else {
        failed();
      }
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    msg.className = 'msg';
    msg.textContent = form.dataset.sending || 'Sending your request…';

    var payload = {
      siteId: cfg.siteId, kind: 'lead',
      name: name, phone: phone, email: val('bk-email'),
      address: addr, city: val('bk-city'), zip: val('bk-zip'),
      requested: val('bk-choice'),
      preferred: nice + ', ' + val('bk-time'),
      message: val('bk-notes'),
      // The owner should see how far the job is without looking it up.
      distance: area ? {
        miles: area.road_miles, minutes: area.drive_minutes,
        in_area: area.status === 'in_area', estimate: true
      } : null
    };

    // A request that never resolves is the same as a failure to the person
    // waiting, so give it a deadline and tell them either way.
    var settled = false;
    var deadline = setTimeout(function () {
      if (!settled) { settled = true; failed(); }
    }, 12000);

    try {
      fetch(cfg.endpoint, {
        method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify(payload)
      }).then(function (r) {
        if (settled) return;
        settled = true; clearTimeout(deadline);
        if (r && r.ok) confirmed(); else failed();
      }).catch(function () {
        if (settled) return;
        settled = true; clearTimeout(deadline);
        failed();
      });
    } catch (e) {
      settled = true; clearTimeout(deadline);
      failed();
    }
  });

  /* counter layout: the hours card works out "open now" and the today bar
     from the hours the page already lists (contact.hours). It reads only
     what it can be sure of: "Monday to Friday" or "Saturday", and
     "07:00 – 19:00" or anything else as closed. If any day of the week is
     not covered, it changes nothing, and the list stays as written. A row
     that is not a day and says "24 hours" (an emergency line) is added to
     the status when the business is shut. Times are the visitor's clock,
     which for a local business is the business's own. */
  (function () {
    var card = document.getElementById('hoursCard'); if (!card) return;
    var DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    var week = {}, extra = null;
    function daysOf(label) {
      var l = label.toLowerCase().trim(), m = l.match(/^([a-z]+day)\s+(?:to|through|–|-)\s+([a-z]+day)$/);
      if (m) {
        var a = DAYS.indexOf(m[1]), b = DAYS.indexOf(m[2]), out = [];
        if (a < 0 || b < 0) return null;
        for (var i = a; ; i = (i + 1) % 7) { out.push(i); if (i === b) break; }
        return out;
      }
      return DAYS.indexOf(l) >= 0 ? [DAYS.indexOf(l)] : null;
    }
    all('.counter-hours > div', card).forEach(function (el) {
      var label = el.querySelector('dt').textContent, value = el.querySelector('dd').textContent.trim();
      var days = daysOf(label);
      if (!days) { if (/24\s*hours?/i.test(value)) extra = label.trim().toLowerCase() + ' ' + value; return; }
      var t = value.match(/^(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})$/);
      days.forEach(function (d) { week[d] = t ? { open: +t[1] * 60 + +t[2], close: +t[3] * 60 + +t[4], el: el } : { closed: true, el: el }; });
    });
    for (var d = 0; d < 7; d++) if (!week[d]) return;
    var now = new Date(), today = now.getDay(), mins = now.getHours() * 60 + now.getMinutes(), t = week[today];
    var hhmm = function (m) { return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
    var status = card.querySelector('.counter-status b'), detail = card.querySelector('.counter-status span');
    t.el.classList.add('today');
    if (!t.closed && mins >= t.open && mins < t.close) {
      card.classList.add('open'); status.textContent = 'Open now'; detail.textContent = 'until ' + hhmm(t.close);
    } else if (!t.closed && mins < t.open) {
      status.textContent = 'Opens at ' + hhmm(t.open); detail.textContent = extra ? extra : '';
    } else {
      for (var k = 1; k <= 7; k++) {
        var n = week[(today + k) % 7];
        if (n.closed) continue;
        var day = k === 1 ? 'tomorrow' : DAYS[(today + k) % 7].charAt(0).toUpperCase() + DAYS[(today + k) % 7].slice(1);
        status.textContent = 'Closed now'; detail.textContent = 'opens ' + day + ' ' + hhmm(n.open) + (extra ? ' · ' + extra : '');
        break;
      }
    }
    /* On a phone the card is below the fold: the same status sits by the
       call button. */
    var near = document.querySelector('.counter-now');
    if (near) {
      near.querySelector('b').textContent = status.textContent;
      near.querySelector('span').textContent = detail.textContent;
      near.classList.toggle('open', card.classList.contains('open'));
      near.hidden = false;
    }
    var band = card.querySelector('.thermal .span'), mark = card.querySelector('.thermal .now');
    if (!t.closed) { band.style.left = (t.open / 14.4) + '%'; band.style.width = ((t.close - t.open) / 14.4) + '%'; }
    else band.style.display = 'none';
    mark.style.left = (mins / 14.4) + '%';
    card.classList.add('read');
  })();

  /* counter layout: on a phone the call bar waits until the hero's own
     buttons have scrolled away, so the same two buttons are never on screen
     twice. With no observer, or no script at all, the bar simply stays. */
  (function () {
    var bar = document.querySelector('.call-bar'), own = document.querySelector('.counter-actions');
    if (!bar || !own || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (es) { bar.classList.toggle('away', es[0].isIntersecting); }).observe(own);
  })();
})();
