// SONVORA launch page: the live credit preview and the two sign-up forms.
(() => {
  const out = {};
  document.querySelectorAll('[data-out]').forEach((el) => { out[el.dataset.out] = el; });
  const blank = { name: 'Your name', handle: '@yourhandle', title: 'Your song', tag: '#YourName' };

  const set = (key, value) => {
    const el = out[key];
    const next = value || blank[key];
    if (el.textContent === next) return;
    el.textContent = next;
    el.classList.toggle('is-empty', !value);
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  };
  Object.keys(blank).forEach((k) => out[k] && out[k].classList.add('is-empty'));

  const fields = {};
  document.querySelectorAll('[data-in]').forEach((input) => {
    fields[input.dataset.in] = input;
    input.addEventListener('input', update);
  });

  function update() {
    const name = fields.name.value.trim();
    let handle = fields.handle.value.trim().replace(/\s+/g, '');
    if (handle && !handle.startsWith('@')) handle = '@' + handle;
    set('name', name);
    set('handle', handle.length > 1 ? handle : '');
    set('title', fields.title.value.trim());
    const tag = name.replace(/[^\p{L}\p{N}]+/gu, '');
    set('tag', tag ? '#' + tag : '');
  }

  // Both forms post to the join edge function. Success is shown only after the
  // database has the row; anything else says what went wrong.
  const MSG = {
    email: 'Please enter a working email address.', artist_name: 'Please add your artist name.',
    original: 'Please confirm the music is yours to share.', consent: 'Please agree to the privacy notice so we can contact you.',
  };
  function wire(form, role) {
    const status = form.querySelector('.form-status');
    const fail = (text) => { status.classList.add('err'); status.textContent = text; };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      status.classList.remove('err'); status.textContent = '';
      let bad = null;
      form.querySelectorAll('input[required]').forEach((i) => {
        const ok = i.type === 'checkbox' ? i.checked : i.checkValidity() && i.value.trim();
        i.setAttribute('aria-invalid', ok ? 'false' : 'true');
        if (!ok && !bad) bad = i;
      });
      if (bad) { fail(MSG[bad.name] || 'Please check this field.'); bad.focus(); return; }

      const data = {};
      new FormData(form).forEach((v, k) => { data[k] = v; });
      data.role = role;
      data.original = !!data.original; data.consent = !!data.consent;
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = 'Sending…';
      try {
        const res = await fetch(window.SONVORA.joinEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        const body = await res.json().catch(() => ({}));
        if (res.status === 429) return fail('Too many tries from here. Please wait a little and try again.');
        if (res.status === 422 && body.fields) {
          const first = Object.keys(body.fields)[0];
          const input = form.querySelector(`[name="${first}"]`);
          if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); }
          return fail(MSG[first] || 'Please check your details.');
        }
        if (!res.ok) throw new Error(res.status);
        done(form, role, body.status === 'updated', data);
      } catch {
        fail('That did not send. Please check your connection and try again.');
      } finally {
        btn.disabled = false; btn.textContent = btn.dataset.label;
      }
    });
  }

  // the confirmation replaces the form, so nobody wonders whether it worked
  function done(form, role, updated, data) {
    const box = document.createElement('div');
    box.className = 'done' + (role === 'creator' ? ' done-dark' : '');
    box.setAttribute('role', 'status'); box.tabIndex = -1;
    const h = document.createElement('p'); h.className = 'done-h';
    const p = document.createElement('p');
    if (role === 'artist') {
      h.textContent = updated ? 'You were already on the list.' : `You're on the list, ${data.artist_name}.`;
      p.textContent = updated ? 'We have updated your details.' : `We'll write to ${data.email} when your place opens.`;
    } else {
      h.textContent = updated ? 'You were already on the list.' : "You're on the list.";
      p.textContent = `We'll email ${data.email} when the library opens.`;
    }
    box.append(h, p);
    form.replaceWith(box);
    box.focus();
  }
  wire(document.getElementById('join-form'), 'artist');
  wire(document.getElementById('creator-form'), 'creator');
})();
