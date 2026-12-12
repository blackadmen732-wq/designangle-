import { SUPABASE_URL, SUPABASE_KEY } from './lib';

// The public switches and limits (vs_public_settings). Until the database part is installed, the
// proposed defaults from the migration are used and the caller is told they are defaults.
export const DEFAULTS = { public_api_enabled: false, live_payments_enabled: false, auto_topup_enabled: false, engine_approved: false,
  min_deposit_cents: 500, max_deposit_cents: 1000000, max_audio_seconds: 600, max_audio_bytes: 104857600, trial_analyses: 10, pricing_status: 'proposed' };

let cached;
export function publicSettings() {
  cached ||= fetch(SUPABASE_URL + '/rest/v1/rpc/vs_public_settings', {
    method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: '{}',
  }).then(async (r) => (r.ok ? { ...DEFAULTS, ...(await r.json()), live: true } : { ...DEFAULTS, live: false }))
    .catch(() => ({ ...DEFAULTS, live: false }));
  return cached;
}
