/*
 * Booking: a request in four steps. Service, then day and time, then the
 * person's details, then a review, and only then a send.
 *
 * The times offered come from the opening hours and the length of the
 * chosen service (a two-hour groom is not offered at half past four if they
 * close at half past five). They are opening hours, not a diary, and the
 * page says so. The last step sends a REQUEST: on success the page says the
 * business will call to confirm, never that the time is booked.
 *
 * Keyboard: Tab moves between controls, the arrow keys between choices in a
 * group (they are real radio buttons), Enter moves to the next step, and the
 * focus goes to each step's heading as it opens, so a screen reader says
 * where the person is.
 */
(function () {
  'use strict';
  var P = window.DA_PAGE; if (!P) return;
  var form = document.querySelector('form[data-book]'); if (!form) return;
  var cfg = JSON.parse(P.$('bk-config').textContent);
  var root = document.documentElement, lang = root.lang || undefined;
  var steps = P.all('.bk-step', form), marks = P.all('#bk-steps li');
  var DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var state = { service: null, day: null, time: null }, current = 1;

  P.all('[data-js]', form).forEach(function (el) { el.hidden = false; });

  /* ---------- hours ---------- */
  function mins(t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; }
  function span(day) { var v = cfg.hours[day]; return v ? v.split('-').map(mins) : null; }
  function at(date, m) { var d = new Date(date); d.setHours(Math.floor(m / 60), m % 60, 0, 0); return d; }
  // The page's own clock (book.clock), so the picker reads like the hours table.
  function clock(date, m) { return at(date, m).toLocaleTimeString(cfg.clock === '12h' ? 'en-US' : 'en-GB', { hour: 'numeric', minute: '2-digit', hour12: cfg.clock === '12h' }); }
  function longDate(d) { return d.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' }); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  /* The start times that leave room for the whole service before closing. */
  function slots(date, minutes) {
    var s = span(DAYS[date.getDay()]); if (!s) return [];
    var out = [], now = new Date(), soonest = now.getTime() + 60 * 60000;
    for (var m = s[0]; m + minutes <= s[1]; m += cfg.step) {
      if (at(date, m).getTime() < soonest) continue;   // today: not within the hour
      out.push(m);
    }
    return out;
  }

  /* ---------- the header: open now, or when next ---------- */
  (function status() {
    var el = P.$('bk-status'); if (!el) return;
    var now = new Date(), today = DAYS[now.getDay()], s = span(today), m = now.getHours() * 60 + now.getMinutes();
    if (s && m >= s[0] && m < s[1]) { el.textContent = 'Open today until ' + clock(now, s[1]); el.classList.add('is-open'); }
    else {
      for (var k = 0; k < 8; k++) {
        var d = new Date(now); d.setDate(now.getDate() + k);
        var sp = span(DAYS[d.getDay()]);
        if (sp && (k > 0 || m < sp[0])) {
          el.textContent = 'Closed now · opens ' + (k === 0 ? 'today' : k === 1 ? 'tomorrow' : d.toLocaleDateString(lang, { weekday: 'long' })) + ' at ' + clock(d, sp[0]);
          break;
        }
      }
    }
    el.hidden = !el.textContent;
    P.all('.bk-hours tr[data-days]').forEach(function (tr) { tr.classList.toggle('is-today', tr.dataset.days.split(',').indexOf(today) >= 0); });
  })();

  /* ---------- moving between steps ---------- */
  function err(n, text) {
    var p = steps[n - 1].querySelector('.bk-err');
    if (!p) return;
    p.textContent = text || ''; p.hidden = !text;
  }
  function go(n, back) {
    steps.forEach(function (s) { s.hidden = +s.dataset.step !== n; s.classList.remove('is-entering', 'from-back'); });
    var s = steps[n - 1];
    if (!P.reduce) { void s.offsetWidth; s.classList.add('is-entering'); if (back) s.classList.add('from-back'); }
    marks.forEach(function (li, i) {
      li.classList.toggle('is-done', i + 1 < n);
      if (i + 1 === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    current = n;
    var card = P.$('book'), r = card.getBoundingClientRect();
    if (r.top < 0) card.scrollIntoView({ block: 'start', behavior: P.reduce ? 'auto' : 'smooth' });
    var h = s.querySelector('.bk-step-title'); if (h) h.focus({ preventScroll: true });
  }

  function service() { return state.service === null ? null : cfg.services[state.service]; }

  function next() {
    err(current, '');
    if (current === 1) {
      var picked = form.querySelector('input[name="service"]:checked');
      if (!picked) { err(1, 'Choose a service to continue.'); var first = form.querySelector('input[name="service"]'); if (first) first.focus(); return; }
      state.service = +picked.value;
      P.$('bk-choice').value = service().name;
      drawDays();
      go(2);
    } else if (current === 2) {
      if (!state.day) { err(2, 'Pick a day.'); var d = form.querySelector('input[name="day"]:not(:disabled)'); if (d) d.focus(); return; }
      if (state.time === null) { err(2, 'Pick a time on ' + longDate(state.day) + '.'); var t = form.querySelector('input[name="time"]'); if (t) t.focus(); return; }
      go(3);
    } else if (current === 3) {
      P.clearInvalid(form);
      if (!P.val('bk-name')) return P.invalid(P.$('bk-name'), 'Add your name so we know who to ask for.');
      if (P.val('bk-phone').replace(/[^0-9]/g, '').length < 7) return P.invalid(P.$('bk-phone'), 'Add a phone number so we can call to confirm.');
      drawReview();
      go(4);
    }
  }

  form.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-next')) { e.preventDefault(); next(); }
    else if (b.hasAttribute('data-back')) { e.preventDefault(); err(current, ''); go(current - 1, true); }
    else if (b.hasAttribute('data-goto')) { e.preventDefault(); go(+b.dataset.goto, true); }
    else if (b.hasAttribute('data-restart')) { e.preventDefault(); restart(); }
  });
  // Enter moves on a step, and never sends early: only the last step sends.
  form.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'BUTTON' || current >= 4) return;
    e.preventDefault(); next();
  });

  // A field marked wrong is cleared as soon as the person corrects it.
  form.addEventListener('input', function (e) {
    var t = e.target;
    if (t.getAttribute('aria-invalid')) { t.removeAttribute('aria-invalid'); var p = P.$(t.id + '-err'); if (p) p.textContent = ''; }
  });

  /* ---------- step 1: the chosen service, carried forward ---------- */
  form.addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'service') {
      err(1, '');
      if (state.service !== null && +t.value !== state.service) { state.time = null; }
    } else if (t.name === 'day') {
      state.day = new Date(t.value + 'T00:00'); state.time = null; err(2, '');
      drawTimes();
    } else if (t.name === 'time') { state.time = +t.value; err(2, ''); }
  });

  /* ---------- step 2: days and times ---------- */
  function drawDays() {
    var svc = service(), box = P.$('bk-days'), chosen = form.querySelector('[data-chosen]');
    chosen.innerHTML = '';
    var b = document.createElement('b'); b.textContent = svc.name; chosen.appendChild(b);
    chosen.appendChild(document.createTextNode(svc.length + ' · ' + svc.price));
    var change = document.createElement('button'); change.type = 'button'; change.className = 'bk-link'; change.dataset.goto = '1'; change.textContent = 'Change';
    change.setAttribute('aria-label', 'Change the service');
    chosen.appendChild(change);

    box.innerHTML = '';
    var start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() + cfg.from);
    var keep = state.day ? iso(state.day) : null, kept = false;
    for (var k = 0; k < cfg.days; k++) {
      var d = new Date(start); d.setDate(start.getDate() + k);
      var open = !!span(DAYS[d.getDay()]), fits = open && slots(d, svc.minutes).length > 0;
      var label = document.createElement('label'); label.className = 'bk-day';
      var input = document.createElement('input'); input.type = 'radio'; input.name = 'day'; input.value = iso(d); input.disabled = !fits;
      var why = !open ? 'closed' : !fits ? 'too short a day for ' + svc.name : '';
      input.setAttribute('aria-label', longDate(d) + (why ? ', ' + why : ''));
      if (fits && keep === input.value) { input.checked = true; kept = true; }
      label.appendChild(input);
      [['bk-day-w', d.toLocaleDateString(lang, { weekday: 'short' })], ['bk-day-d', String(d.getDate())],
       ['bk-day-m', !open ? 'Closed' : !fits ? 'Too short' : d.toLocaleDateString(lang, { month: 'short' })]].forEach(function (p) {
        var s = document.createElement('span'); s.className = p[0]; s.textContent = p[1]; s.setAttribute('aria-hidden', 'true'); label.appendChild(s);
      });
      box.appendChild(label);
    }
    if (!kept) { state.day = null; state.time = null; }
    drawTimes();
  }

  function drawTimes() {
    var box = P.$('bk-times'), name = P.$('bk-dayname'), svc = service();
    box.innerHTML = '';
    if (!state.day) {
      name.textContent = '';
      var p = document.createElement('p'); p.className = 'bk-empty'; p.textContent = 'Pick a day to see its times.'; box.appendChild(p);
      return;
    }
    name.textContent = 'on ' + longDate(state.day);
    var list = slots(state.day, svc.minutes);
    if (!list.length) {
      var e = document.createElement('p'); e.className = 'bk-empty';
      e.textContent = 'No time that day leaves room for ' + svc.length + ' before closing. Pick another day.';
      box.appendChild(e); return;
    }
    var groups = [['Morning', function (m) { return m < 720; }], ['Afternoon', function (m) { return m >= 720 && m < 1020; }], ['Evening', function (m) { return m >= 1020; }]];
    groups.forEach(function (g) {
      var mine = list.filter(g[1]); if (!mine.length) return;
      var wrap = document.createElement('div'); wrap.className = 'bk-tgroup'; wrap.setAttribute('role', 'group');
      var head = document.createElement('p'); head.id = 'bk-g-' + g[0].toLowerCase(); head.textContent = g[0]; wrap.appendChild(head);
      wrap.setAttribute('aria-labelledby', head.id);
      var row = document.createElement('div'); row.className = 'bk-tlist';
      mine.forEach(function (m) {
        var l = document.createElement('label'); l.className = 'bk-time';
        var i = document.createElement('input'); i.type = 'radio'; i.name = 'time'; i.value = String(m);
        if (state.time === m) i.checked = true;
        l.appendChild(i);
        var s = document.createElement('span'); s.textContent = clock(state.day, m); l.appendChild(s);
        row.appendChild(l);
      });
      wrap.appendChild(row); box.appendChild(wrap);
    });
    if (state.time !== null && list.indexOf(state.time) < 0) state.time = null;
  }

  /* ---------- step 4: what will be sent ---------- */
  function drawReview() {
    var svc = service(), dl = P.$('bk-review');
    var rows = [
      ['Service', svc.name + ' · ' + svc.length + ' · ' + svc.price, 1],
      ['Asking for', longDate(state.day) + ', ' + clock(state.day, state.time), 2],
      ['Name', P.val('bk-name'), 3],
      ['Phone', P.val('bk-phone'), 3]
    ];
    if (P.val('bk-email')) rows.push(['Email', P.val('bk-email'), 3]);
    if (P.$('bk-extra') && P.val('bk-extra')) rows.push([P.$('bk-extra').dataset.short || P.$('bk-extra').parentNode.firstChild.textContent.trim(), P.val('bk-extra'), 3]);
    if (P.val('bk-notes')) rows.push(['Notes', P.val('bk-notes'), 3]);
    dl.innerHTML = '';
    rows.forEach(function (r) {
      var div = document.createElement('div');
      var dt = document.createElement('dt'); dt.textContent = r[0];
      var dd = document.createElement('dd'); dd.textContent = r[1];
      var c = document.createElement('dd');
      var b = document.createElement('button'); b.type = 'button'; b.className = 'bk-link'; b.dataset.goto = String(r[2]); b.textContent = 'Change';
      b.setAttribute('aria-label', 'Change ' + r[0].toLowerCase());
      c.appendChild(b);
      div.appendChild(dt); div.appendChild(dd); div.appendChild(c); dl.appendChild(div);
    });
  }

  /* ---------- sending: a request, never a booking ---------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (current !== 4) { next(); return; }
    var svc = service(), btn = form.querySelector('button[type="submit"]');
    var when = longDate(state.day) + ', ' + clock(state.day, state.time);
    var extra = P.$('bk-extra') && P.val('bk-extra') ? P.$('bk-extra').parentNode.firstChild.textContent.trim() + ': ' + P.val('bk-extra') : '';
    var payload = {
      name: P.val('bk-name'), phone: P.val('bk-phone'), email: P.val('bk-email'),
      requested: svc.name + ' (' + svc.length + ', ' + svc.price + ')', preferred: when,
      message: [extra, P.val('bk-notes')].filter(Boolean).join('\n'), source: 'booking request'
    };
    err(4, ''); btn.disabled = true; btn.textContent = 'Sending…';
    P.sendLead(payload, cfg.note).then(function (r) {
      btn.disabled = false; btn.textContent = 'Send request';
      if (r === 'failed') {
        var p = steps[3].querySelector('.bk-err'); p.hidden = false;
        P.failure(p, cfg.failed, cfg.phone);
        return;
      }
      var msg = P.$('bk-msg'), title = steps[4].querySelector('.bk-step-title');
      msg.innerHTML = '';
      var main = document.createElement('p');
      if (r === 'sent') {
        title.textContent = 'Request sent';
        main.textContent = cfg.short + ' will call ' + payload.phone + ' to confirm ' + svc.name + ' on ' + when + ', or to offer the nearest time free. Nothing is booked until they do.';
      } else {
        title.textContent = 'Not sent: this is a demonstration';
        main.textContent = 'On a live site this request would go to ' + cfg.short + ', who would call ' + payload.phone + ' to confirm ' + svc.name + ' on ' + when + '. Nothing is booked until they do.';
      }
      msg.appendChild(main);
      if (r === 'demo' && cfg.note) { var n = document.createElement('p'); n.className = 'bk-msg-demo'; n.textContent = cfg.note; msg.appendChild(n); }
      go(5);
    });
  });

  function restart() {
    form.reset(); P.clearInvalid(form);
    state = { service: null, day: null, time: null };
    P.$('bk-choice').value = '';
    go(1, true);
  }
})();
