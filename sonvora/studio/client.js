// One Supabase client for every SONVORA page. The publishable key is safe in a
// browser: every table is protected by row-level security.
// sonvora/tests/journey.js --states puts a stand-in client in place before this runs,
// to draw every studio state from labelled test data without touching the database.
window.sonvoraClient = window.__sonvoraTestClient || window.supabase.createClient(window.SONVORA.supabaseUrl, window.SONVORA.supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
});
// The sign-in methods switched on in Supabase Auth. Google is offered only once it is enabled there,
// so nobody lands on an error page; if the settings cannot be read, pages fall back to email.
window.sonvoraProviders = window.__sonvoraTestProviders ? Promise.resolve(window.__sonvoraTestProviders)
  : fetch(window.SONVORA.supabaseUrl + '/auth/v1/settings', { headers: { apikey: window.SONVORA.supabaseKey } })
      .then((r) => (r.ok ? r.json() : {})).then((s) => (s && s.external) || {}).catch(() => ({}));
