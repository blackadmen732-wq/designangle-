(async () => {
  const sb = window.sonvoraClient;
  const $ = (s) => document.getElementById(s);
  // where to go once signed in: the studio, or the review screen for reviewers (?next=review)
  // (?next=collaborate) after the collaboration page: straight to the send form
  // (?next=upload) from the home page's Upload buttons: straight to the upload
  // (?next=verisound) from the VERISOUND console: back to the console
  const want = new URLSearchParams(location.search).get('next');
  const next = new URL(want === 'review' ? 'studio/review.html' : want === 'collaborate' ? 'studio/#collaborate' : want === 'upload' ? 'studio/#upload' : want === 'verisound' ? '/technology/verisound/console' : 'studio/', location.href).href;
  const KEY = 'sonvora.email';
  const remembered = (() => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } })();
  const remember = (v) => { try { localStorage.setItem(KEY, v); } catch {} };

  // what brought them here: an expired or used link, a deleted account, a lapsed session
  const params = new URLSearchParams(location.search + '&' + location.hash.slice(1));
  const note = $('note');
  const say = (t) => { note.textContent = t; note.hidden = false; };
  const code = params.get('error_code') || params.get('error');
  if (code) say(code === 'otp_expired' ? 'That sign-in link has expired or was already used. Send yourself a new one below.' : 'That sign-in did not work. Please try again.');
  else if (params.has('deleted')) say('Your account and every recording are deleted.');
  else if (params.has('expired')) say('You were signed out. Sign in again to carry on; nothing you saved is lost.');
  if (code || params.has('deleted') || params.has('expired')) history.replaceState(null, '', location.pathname + (want === 'review' || want === 'collaborate' || want === 'verisound' ? '?next=' + want : ''));

  // already signed in: straight to the studio
  if (!params.has('deleted')) {
    const { data } = await sb.auth.getSession();
    if (data.session) { location.replace(next); return; }
  }

  const status = $('status');
  const fail = (el, t) => { el.classList.add('err'); el.textContent = t; };
  const clear = (el) => { el.classList.remove('err'); el.textContent = ''; };
  const input = $('a-email');
  input.value = remembered;
  if (code && remembered) input.focus();

  // Google: shown only once it is switched on in Supabase Auth
  window.sonvoraProviders.then((p) => {
    if (!p.google) return;
    $('google').hidden = false; $('or').hidden = false;
    $('lede').textContent = "One tap with Google and you're in. Your name and photo come with you. Nothing else to fill in.";
  });
  $('google').addEventListener('click', async () => {
    clear(status);
    if (navigator.onLine === false) return fail(status, "You're offline. Connect and try again.");
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: next } });
    if (error) fail(status, /not enabled|provider/i.test(error.message) ? 'Google sign-in is not switched on yet. Please use your email for now.' : 'Google sign-in did not start. Please try again.');
  });

  let email = '', wait = null;
  async function send(btn, out) {
    clear(out);
    if (navigator.onLine === false) { fail(out, "You're offline. Connect and try again."); return false; }
    const label = btn.textContent; btn.disabled = true; btn.textContent = 'Sending…';
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: next } });
    btn.textContent = label; btn.disabled = false;
    if (error) {
      fail(out, error.status === 429 ? 'Too many sign-in emails were sent just now. Please wait a few minutes and try again.' : 'We could not send the link. Please check the address and try again.');
      return false;
    }
    remember(email);
    return true;
  }
  function countdown() {
    const b = $('resend'); let s = 60; b.disabled = true;
    clearInterval(wait);
    const tick = () => { b.textContent = s > 0 ? `Send it again in ${s}s` : 'Send it again'; if (s-- <= 0) { clearInterval(wait); b.disabled = false; } };
    tick(); wait = setInterval(tick, 1000);
  }

  $('email-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    email = input.value.trim();
    if (!input.checkValidity() || !email) { input.setAttribute('aria-invalid', 'true'); fail(status, 'Please enter a working email address.'); input.focus(); return; }
    input.setAttribute('aria-invalid', 'false');
    if (!(await send(e.submitter || e.target.querySelector('button'), status))) return;
    $('sent-to').textContent = email;
    $('s-choose').hidden = true; $('s-sent').hidden = false; $('a-code').focus();
    countdown();
  });
  $('code-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const c = $('a-code'), out = $('code-status'), btn = e.target.querySelector('button');
    clear(out);
    const token = c.value.replace(/\D/g, '');
    if (token.length < 6) { c.setAttribute('aria-invalid', 'true'); fail(out, 'Type the code from the email (numbers only).'); c.focus(); return; }
    btn.disabled = true; btn.textContent = 'Checking…';
    const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
    btn.disabled = false; btn.textContent = 'Sign in';
    if (error) { c.setAttribute('aria-invalid', 'true'); fail(out, /expired/i.test(error.message) ? 'That code has expired. Send a new one below.' : 'That code is not right. Check the newest email and try again.'); c.select(); return; }
    location.replace(next);
  });
  $('resend').addEventListener('click', async (e) => { if (await send(e.currentTarget, $('sent-status'))) { $('sent-status').textContent = 'Sent again. Use the newest email.'; countdown(); } });
  $('change').addEventListener('click', () => { $('s-sent').hidden = true; $('s-choose').hidden = false; note.hidden = true; input.select(); input.focus(); });
})();
