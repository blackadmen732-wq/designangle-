// Shared settings and helpers for the VERISOUND pages. The Supabase address and publishable key are the
// same ones sonvora/config.js gives every SONVORA page; the key is meant for browsers (row-level security).
export const SUPABASE_URL = 'https://papqmwzbsmssmknjkcnn.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_z69cTnN07svlkbtLWwpJxA_vDmPgfzc';
export const FUNCTIONS = SUPABASE_URL + '/functions/v1';
// The address developers call. On sonvoramusic.com, vercel.json forwards /api/verisound/* to the gateway.
export const PUBLIC_API = 'https://sonvoramusic.com/api/verisound/v1';
export const BASE = '/technology/verisound';

// Illustrative rate, from the proposed price table (vs_prices): $0.05 per standard analysis up to five
// minutes, then $0.01 for each started minute. Final rates depend on audio duration and operating costs.
export const ILLUSTRATIVE_RATE_CENTS = 5;

export const usd = (micros, digits = 2) => {
  const n = Number(micros || 0) / 1e6;
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: Math.max(digits, n !== 0 && Math.abs(n) < 0.01 ? 4 : digits) });
};
export const cents = (c) => (Number(c || 0) / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
export const when = (t) => (t ? new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
export const day = (t) => (t ? new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '');

// One Supabase client, made from the copy of supabase-js the site already serves (/vendor/supabase.js),
// with the same options as sonvora/studio/client.js, so a person signed in to SONVORA is signed in here.
let clientPromise;
export function supabase() {
  if (typeof window === 'undefined') return Promise.reject(new Error('browser only'));
  if (window.__verisoundTestClient) return Promise.resolve(window.__verisoundTestClient);
  if (window.sonvoraClient) return Promise.resolve(window.sonvoraClient);
  clientPromise ||= new Promise((resolve, reject) => {
    const make = () => resolve(window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    }));
    if (window.supabase && window.supabase.createClient) return make();
    const s = document.createElement('script');
    s.src = '/vendor/supabase.js';
    s.onload = make;
    s.onerror = () => reject(new Error('Could not load the sign-in library.'));
    document.head.appendChild(s);
  });
  return clientPromise;
}

// Errors from the database come back as Postgres messages; these are the ones people can act on.
export function plain(err) {
  const m = String((err && (err.message || err.error_description || err.error)) || err || 'Something went wrong.');
  if (/does not exist|PGRST202|schema cache|Could not find the function/i.test(m)) return 'The VERISOUND service is not switched on yet.';
  if (/JWT|not authenticated|sign in first/i.test(m)) return 'Sign in again to continue.';
  return m.charAt(0).toUpperCase() + m.slice(1).replace(/\.?$/, '.');
}
export const notDeployed = (err) => /does not exist|PGRST202|schema cache|Could not find the function|Failed to fetch|NetworkError|404/i.test(String((err && err.message) || err));
