/*
 * The opt-in layouts' shared behaviour: sending a lead, the lead form, and
 * the details the owner changes in their panel. Each layout's own file
 * follows this one in the site's site.js and uses window.DA_PAGE.
 *
 * The page is complete without any of this: every word is in the HTML.
 */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(id) { return document.getElementById(id); }
  function all(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  /* ---------- Sending a lead ----------
     Never tell someone their request is in when it is not. The confirmation
     waits for the collector to accept the lead; anything else is a failure,
     said plainly, with the phone number. A demo with no collector says so in
     its own note ("demonstration"), and only then is it shown as sent, with
     that note beside it. The same rules as template/site.js. */
  function sendLead(payload, note) {
    var cfg = window.DA_TRACK;
    if (!(cfg && cfg.endpoint && cfg.siteId)) {
      return Promise.resolve(/demonstration|preview|example/i.test(note || '') ? 'demo' : 'failed');
    }
    payload.siteId = cfg.siteId; payload.kind = 'lead';
    return new Promise(function (resolve) {
      var settled = false;
      var deadline = setTimeout(function () { if (!settled) { settled = true; resolve('failed'); } }, 12000);
      function done(v) { if (settled) return; settled = true; clearTimeout(deadline); resolve(v); }
      try {
        fetch(cfg.endpoint, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(payload) })
          .then(function (r) { done(r && r.ok ? 'sent' : 'failed'); })
          .catch(function () { done('failed'); });
      } catch (e) { done('failed'); }
    });
  }

  /* A failure gives the phone number as a link, so the person can still reach a human. */
  function failure(el, text, tel) {
    el.className = el.className.replace(/\s*err\b/, '') + ' err';
    el.textContent = text + ' ';
    if (tel) {
      var a = document.createElement('a');
      a.href = 'tel:' + tel.replace(/[^0-9+]/g, ''); a.setAttribute('data-live', 'phone'); a.textContent = tel;
      el.appendChild(a);
    }
  }

  /* Mark a field wrong, say why next to it, and put the cursor there. */
  function invalid(input, text) {
    input.setAttribute('aria-invalid', 'true');
    var id = input.id + '-err', p = $(id);
    if (!p) {
      p = document.createElement('span'); p.id = id; p.className = 'field-err';
      input.parentNode.appendChild(p);
      input.setAttribute('aria-describedby', id);
    }
    p.textContent = text;
    input.focus();
  }
  function clearInvalid(scope) {
    all('[aria-invalid="true"]', scope).forEach(function (i) { i.removeAttribute('aria-invalid'); });
    all('.field-err', scope).forEach(function (p) { p.textContent = ''; });
  }
  function val(id) { var el = $(id); return el ? el.value.trim() : ''; }

  window.DA_PAGE = { $: $, all: all, reduce: reduce, sendLead: sendLead, failure: failure, invalid: invalid, clearInvalid: clearInvalid, val: val };

  /* ---------- The lead form (editorial, product) ----------
     A name and a phone number, always: a lead with no phone number is not a
     lead (DESIGN.md 9). Checked in the order the fields appear, so the
     message points at the first thing to fix. */
  var form = document.querySelector('form[data-lead]');
  if (form) {
    var msg = $('bk-msg'), btn = form.querySelector('button[type="submit"]');
    var dateEl = $('bk-date');
    if (dateEl) { var now = new Date(); dateEl.min = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
    form.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid')) { e.target.removeAttribute('aria-invalid'); var p = $(e.target.id + '-err'); if (p) p.textContent = ''; } });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearInvalid(form);
      msg.hidden = true;
      var name = val('bk-name'), phone = val('bk-phone');
      if (!name) return invalid($('bk-name'), form.dataset.nameError);
      if (!phone || phone.replace(/[^0-9]/g, '').length < 7) return invalid($('bk-phone'), form.dataset.phoneError);
      if ($('bk-address') && !val('bk-address')) return invalid($('bk-address'), form.dataset.addressError);

      var date = dateEl && dateEl.value ? new Date(dateEl.value + 'T12:00').toLocaleDateString(root.lang || undefined, { weekday: 'long', day: 'numeric', month: 'long' }) : '';
      var payload = {
        name: name, phone: phone, email: val('bk-email'),
        address: val('bk-address'), city: val('bk-city'), zip: val('bk-zip'),
        requested: val('bk-choice'), preferred: [date, val('bk-time')].filter(Boolean).join(', '),
        message: val('bk-notes')
      };
      if (btn) btn.disabled = true;
      msg.hidden = false; msg.className = 'msg'; msg.textContent = form.dataset.sending;
      sendLead(payload, form.dataset.note).then(function (r) {
        if (btn) btn.disabled = false;
        if (r === 'failed') { failure(msg, form.dataset.failed, form.dataset.callfallback); return; }
        msg.className = 'msg'; msg.textContent = '';
        var said = form.dataset.confirm.replace('{name}', name).replace('{choice}', payload.requested).replace('{date}', date || 'a day that suits you');
        var b = document.createElement('b');
        if (r === 'demo') {
          // A demo sent nothing, so it does not open with "we have your request".
          b.textContent = 'Not sent: this is a demonstration.';
          msg.appendChild(b);
          msg.appendChild(document.createTextNode(' A live site would answer: \u201c' + said + '\u201d ' + (form.dataset.note || '')));
        } else {
          b.textContent = said; msg.appendChild(b);
        }
        form.reset();
      });
    });
  }

  /* ---------- Details the owner changes in their panel ----------
     The page already holds the hours and the phone number, so a slow or
     failed fetch leaves correct details in place. Only newer values replace
     them. (The same contract as template/site.js.) */
  (function liveDetails() {
    var cfg = window.DA_TRACK;
    if (!cfg || !cfg.endpoint || !cfg.siteId) return;
    var url = cfg.endpoint.replace(/\/collect$/, '/settings') + '?siteId=' + encodeURIComponent(cfg.siteId);
    fetch(url).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d) return;
      if (d.phone) all('[data-live="phone"]').forEach(function (a) { a.textContent = d.phone; a.setAttribute('href', 'tel:' + d.phone.replace(/[^0-9+]/g, '')); });
      // Hours shown as a plain table follow the panel. (The booking layout's
      // hours drive its time picker, so they change in content.js, never here.)
      if (d.hours && d.hours.length) all('[data-live="hours"]').forEach(function (t) {
        var body = t.tBodies[0] || t; body.textContent = '';
        d.hours.forEach(function (row) { var tr = body.insertRow(); tr.insertCell().textContent = row[0]; tr.insertCell().textContent = row[1]; });
      });
      if (d.notice) { var bar = $('noticeBar'); bar.querySelector('span').textContent = d.notice; bar.hidden = false; }
    }).catch(function () { /* the built-in details stand */ });
  })();
})();
