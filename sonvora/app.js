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

  // Sign-ups go to the URL in data-endpoint. Until one is set, the form says
  // so plainly instead of pretending it sent anything.
  function wire(form, role) {
    const status = form.querySelector('.form-status');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      status.classList.remove('err');
      let bad = null;
      form.querySelectorAll('input[required]').forEach((i) => {
        const ok = i.type === 'checkbox' ? i.checked : i.checkValidity() && i.value.trim();
        i.setAttribute('aria-invalid', ok ? 'false' : 'true');
        if (!ok && !bad) bad = i;
      });
      if (bad) {
        status.classList.add('err');
        status.textContent = bad.type === 'checkbox' ? 'Please confirm the music is yours to share.'
          : bad.type === 'email' ? 'Please enter a working email address.' : 'Please add your artist name.';
        bad.focus();
        return;
      }
      const endpoint = document.getElementById('join-form').dataset.endpoint;
      if (!endpoint) {
        status.classList.add('err');
        status.textContent = 'Sign-ups are not open yet. Please check back soon.';
        return;
      }
      const btn = form.querySelector('button');
      btn.disabled = true;
      try {
        const data = Object.fromEntries(new FormData(form));
        data.role = role;
        const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        if (!res.ok) throw new Error(res.status);
        form.reset(); if (role === 'artist') update();
        status.textContent = role === 'artist' ? "Thank you. We'll email you when your place opens." : "Thank you. We'll tell you when the library opens.";
      } catch {
        status.classList.add('err');
        status.textContent = 'That did not send. Please try again in a moment.';
      } finally {
        btn.disabled = false;
      }
    });
  }
  wire(document.getElementById('join-form'), 'artist');
  wire(document.getElementById('creator-form'), 'creator');
})();
