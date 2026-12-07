// One Supabase client for every SONVORA page. The publishable key is safe in a
// browser: every table is protected by row-level security.
window.sonvoraClient = window.supabase.createClient(window.SONVORA.supabaseUrl, window.SONVORA.supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
});
