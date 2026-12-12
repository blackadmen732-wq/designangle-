(async () => {
  const sb = window.sonvoraClient, go = document.getElementById('go'), status = document.getElementById('status');
  const dest = new URL('studio/#collaborate', location.href).href;
  // already signed in: straight to the form, filled in from the account
  try {
    const { data } = await sb.auth.getSession();
    if (data.session) { go.href = dest; return; }
  } catch {}
  // without Google switched on, the button leads to the email sign-in, then the form
  const google = !!(await window.sonvoraProviders).google;
  if (!google) return;
  go.classList.add('btn-provider'); go.querySelector('svg').hidden = false;
  document.getElementById('go-label').textContent = 'Continue with Google';
  document.getElementById('go-email').hidden = false;
  // one tap: Google, then the form
  go.addEventListener('click', async (e) => {
    e.preventDefault();
    status.classList.remove('err'); status.textContent = '';
    if (navigator.onLine === false) { status.classList.add('err'); status.textContent = "You're offline. Connect and try again."; return; }
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: dest } });
    if (error) location.href = 'start.html?next=collaborate';
  });
})();
