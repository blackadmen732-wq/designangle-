/*
 * Design Angle: real booking, through the business's Mercelo account.
 *
 * Ships only when content.js has a `booking` block. It swaps the form's
 * "What do you need?" and time lists for the business's real services and the
 * times that are really free, and books the one the visitor picks.
 *
 * Two promises:
 *  - It never says "booked" unless Mercelo saved the booking and said so.
 *  - If Mercelo can't be reached, the form goes back to being the request
 *    form it was built as, and the page still works.
 */
(function () {
  'use strict';
  var cfg = window.DA_BOOK, form = document.getElementById('reqForm');
  if (!cfg || !cfg.endpoint || !cfg.key || !form || !window.fetch) return;
  var $ = function (id) { return document.getElementById(id); };
  var choice = $('bk-choice'), date = $('bk-date'), time = $('bk-time'), msg = $('bk-msg');
  var button = form.querySelector('button[type="submit"]');
  if (!choice || !date || !time || !button) return;

  var base = cfg.endpoint.replace(/\/+$/, '') + '/api/site/' + encodeURIComponent(cfg.key) + '/';
  var original = { choice: choice.innerHTML, time: time.innerHTML, button: button.textContent };
  // A request has a "preferred date" and a "window"; a booking has a date and a start time.
  var words = [[form.querySelector('h3'), cfg.title || 'Book a visit'], [form.querySelector('label[for="bk-date"]'), 'Date'], [form.querySelector('label[for="bk-time"]'), 'Start time']]
    .filter(function (w) { return w[0] && w[0].firstChild; })
    .map(function (w) { return { node: w[0].firstChild, live: w[1], built: w[0].firstChild.nodeValue }; });
  function wording(which) { words.forEach(function (w) { w.node.nodeValue = w[which]; }); }
  var live = false, zone = 'UTC', asked = 0, sending = false;
  var attempt = null;   // { what, id }: the same details keep the same id, so pressing again never books twice

  /* Resolves to { status, body }; rejects when there is no answer in time. */
  function ask(path, body, ms) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error('timeout')); }, ms || 10000);
      fetch(base + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {})
        .then(function (r) { return r.json().then(function (b) { return { status: r.status, body: b || {} }; }); })
        .then(function (x) { clearTimeout(t); resolve(x); }, function (e) { clearTimeout(t); reject(e); });
    });
  }

  function option(text, value, id) {
    var o = document.createElement('option');
    o.textContent = text; o.value = value; if (id) o.dataset.id = id;
    return o;
  }
  function only(text) { time.textContent = ''; time.appendChild(option(text, '')); time.disabled = true; }
  function service() { var o = choice.options[choice.selectedIndex]; return o ? o.dataset.id : ''; }
  function clock(iso) { return new Date(iso).toLocaleTimeString(undefined, { timeZone: zone, hour: 'numeric', minute: '2-digit' }); }
  function day(iso) { return new Date(iso).toLocaleDateString(undefined, { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long' }); }
  function next(d) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); }

  function say(text, bad, call) {
    msg.hidden = false; msg.className = bad ? 'msg err' : 'msg'; msg.textContent = text;
    var tel = form.dataset.callfallback;
    if (!call || !tel) return;
    msg.appendChild(document.createTextNode(' '));
    var a = document.createElement('a');
    a.href = 'tel:' + tel.replace(/[^0-9+]/g, ''); a.className = 'sel'; a.setAttribute('data-live', 'phone'); a.textContent = tel;
    msg.appendChild(a);
  }

  /* Back to the request form, exactly as built. */
  function off() {
    live = false; asked++;
    choice.innerHTML = original.choice; time.innerHTML = original.time; time.disabled = false; button.textContent = original.button; wording('built');
  }

  var NONE = { closed: 'Closed that day', past: 'That day has passed', too_far: 'Too far ahead to book', full: 'Nothing free that day' };

  /* The free times on the chosen day. `look` > 0 also tries the days after it, so the form opens on a day that has some. */
  function load(look) {
    var mine = ++asked, d = date.value;
    if (!d) { only('Pick a date first'); return Promise.resolve(); }
    only('Checking free times\u2026');
    return ask('times?service=' + encodeURIComponent(service()) + '&date=' + encodeURIComponent(d)).then(function (r) {
      if (mine !== asked) return;                    // they have changed the day or the service since
      if (r.status !== 200 || !Array.isArray(r.body.times)) return off();
      if (!r.body.times.length) {
        if (look > 0) { date.value = next(d); return load(look - 1); }
        only(NONE[r.body.reason] || NONE.full);
        return;
      }
      time.textContent = ''; time.disabled = false;
      r.body.times.forEach(function (t) { time.appendChild(option(clock(t.start), clock(t.start), t.start)); });
    }).catch(function () { if (mine === asked) off(); });
  }

  function newId() {
    var a = new Uint8Array(16); crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }

  function book(who) {
    if (sending) return;
    var picked = time.options[time.selectedIndex], start = picked && picked.dataset.id;
    if (!start) { say('Pick a day with a free time.', true); date.focus(); return; }
    var body = { service: service(), start: start, name: who.name, phone: who.phone, email: who.email, address: who.address, city: who.city, zip: who.zip, notes: who.notes };
    var what = JSON.stringify(body);
    if (!attempt || attempt.what !== what) attempt = { what: what, id: newId() };
    body.requestId = attempt.id;

    sending = true; button.disabled = true; say('Booking your time\u2026');
    ask('book', body, 20000).then(function (r) {
      if (r.status === 200 && r.body.booked === true && r.body.startsAt) {
        attempt = null;
        msg.className = 'msg'; msg.textContent = '';
        var b = document.createElement('b');
        // What Mercelo saved, not what the form says.
        b.textContent = 'Booked: ' + r.body.service + ', ' + day(r.body.startsAt) + ' at ' + clock(r.body.startsAt) + '.';
        msg.appendChild(b);
        if (form.dataset.note) msg.appendChild(document.createTextNode(' ' + form.dataset.note));
        // The customer's own ticket page. Only ever a link to Mercelo itself.
        if (typeof r.body.ticket === 'string' && r.body.ticket.indexOf(new URL(cfg.endpoint).origin + '/ticket/') === 0) {
          msg.appendChild(document.createTextNode(' '));
          var link = document.createElement('a');
          link.href = r.body.ticket; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = 'See your ticket';
          msg.appendChild(link);
        }
        var kept = date.value;
        form.reset(); date.value = kept;
        load(0);
        return;
      }
      var why = r.body.reason;
      if (why === 'taken' || why === 'used') { attempt = null; say('That time was just taken. Pick another free time.', true); return load(0); }
      if (why === 'details') return say('Check your details: name, phone number and email.', true);
      // Anything else is a clear "not booked" from Mercelo, or a fault it can't be sure about.
      if (r.status >= 500 && why !== 'calendar') return unsure();
      say('You are not booked yet. Please call us and we will find you a time.', true, true);
    }, unsure).then(function () { sending = false; button.disabled = false; });
  }
  /* No clear answer: it may or may not be saved. Pressing again sends the same id, so it is safe. */
  function unsure() { say('We could not confirm that booking. Press the button again (you will not be booked twice), or call us.', true, true); }

  window.DA_BOOKING = { live: function () { return live; }, book: book };

  ask('services', null, 8000).then(function (r) {
    var list = r.status === 200 && r.body.services;
    if (!list || !list.length) return;               // not connected: the request form stays
    zone = r.body.timezone || zone;
    choice.textContent = '';
    list.forEach(function (s) { choice.appendChild(option(s.name, s.name, s.id)); });
    live = true; wording('live'); button.textContent = cfg.button || 'Book this time';
    choice.addEventListener('change', function () { if (live) load(0); });
    date.addEventListener('change', function () { if (live) load(0); });
    return load(6);
  }).catch(function () { /* the request form stays */ });
})();
