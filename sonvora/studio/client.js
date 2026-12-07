// One Supabase client for every SONVORA page. The publishable key is safe in a
// browser: every table is protected by row-level security.
// sonvora/tests/journey.js --states puts a stand-in client in place before this runs,
// to draw every studio state from labelled test data without touching the database.
window.sonvoraClient = window.__sonvoraTestClient || window.supabase.createClient(window.SONVORA.supabaseUrl, window.SONVORA.supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
});
