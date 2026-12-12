// Demonstration data for the console. Every name, number and key below is made up, so people can see
// the console before the service is switched on. The console shows a banner on every screen while it
// uses this, and nothing done in demonstration mode is saved anywhere.
const DAY = 86400000;
const now = Date.now();
const iso = (ms) => new Date(ms).toISOString();
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export function demoState() {
  seed = 11;
  const org = { id: 'demo-org', name: 'Example Audio Co. (demo)', role: 'owner', status: 'active', monthly_limit_micros: 50_000_000, retention_days: 7,
    auto_topup: false, auto_topup_below_micros: 0, auto_topup_amount_cents: 0, auto_topup_monthly_cap_cents: 0 };
  const keys = [
    { id: 'k1', name: 'Staging server', mode: 'test', prefix: 'vs_test_D3mo', scopes: ['analyses:write', 'analyses:read', 'usage:read'], monthly_limit_micros: 5_000_000, rate_per_minute: 60, created_at: iso(now - 20 * DAY), last_used_at: iso(now - 3600000) },
    { id: 'k2', name: 'Upload checker', mode: 'test', prefix: 'vs_test_Ex4m', scopes: ['analyses:write', 'analyses:read'], monthly_limit_micros: null, rate_per_minute: 30, created_at: iso(now - 9 * DAY), last_used_at: iso(now - 2 * DAY) },
    { id: 'k3', name: 'Old laptop', mode: 'test', prefix: 'vs_test_0ldK', scopes: ['analyses:write'], monthly_limit_micros: null, rate_per_minute: 60, created_at: iso(now - 40 * DAY), last_used_at: iso(now - 30 * DAY), revoked_at: iso(now - 25 * DAY) },
  ];
  const usage = [];
  for (let d = 29; d >= 0; d--) {
    const n = Math.round(4 + rnd() * 22 + (29 - d) * 0.6);
    const failed = Math.round(n * rnd() * 0.06);
    usage.push({ day: iso(now - d * DAY).slice(0, 10), key_id: rnd() > 0.3 ? 'k1' : 'k2', requests: n, succeeded: n - failed, failed, charged_micros: (n - failed) * 50000, audio_seconds: (n - failed) * (120 + rnd() * 140) });
  }
  const logs = [];
  for (let i = 0; i < 24; i++) {
    const failed = i % 9 === 4;
    logs.push({ id: 'r' + i, key_id: i % 3 ? 'k1' : 'k2', mode: 'test', endpoint: 'analysis.standard', status: failed ? 'failed' : 'succeeded', http_status: failed ? 422 : 200,
      audio_bytes: Math.round(2e6 + rnd() * 9e6), audio_seconds: null, reserved_micros: 100000, charged_micros: failed ? 0 : 50000,
      result_deleted_at: i > 18 ? iso(now - i * 3 * 3600000) : null, error: failed ? 'The engine could not read this audio. No credit was used.' : null, created_at: iso(now - i * 3 * 3600000), finished_at: iso(now - i * 3 * 3600000 + 900) });
  }
  const payments = [
    { id: 'p1', mode: 'test', kind: 'checkout', amount_cents: 2000, status: 'paid', refunded_cents: 0, created_at: iso(now - 12 * DAY), credited_at: iso(now - 12 * DAY), receipt_url: null, invoice_url: null },
    { id: 'p2', mode: 'test', kind: 'checkout', amount_cents: 500, status: 'expired', refunded_cents: 0, created_at: iso(now - 15 * DAY), credited_at: null, receipt_url: null, invoice_url: null },
  ];
  const ledger = [
    { kind: 'capture', delta_available: 0, delta_reserved: -50000, available_after: 17_450_000, created_at: iso(now - 3600000), note: null },
    { kind: 'release', delta_available: 50000, delta_reserved: -50000, available_after: 17_450_000, created_at: iso(now - 3600000 - 100), note: null },
    { kind: 'reserve', delta_available: -100000, delta_reserved: 100000, available_after: 17_400_000, created_at: iso(now - 3600000 - 900), note: null },
    { kind: 'purchase', delta_available: 20_000_000, delta_reserved: 0, available_after: 20_480_000, created_at: iso(now - 12 * DAY), note: null },
    { kind: 'trial', delta_available: 500_000, delta_reserved: 0, available_after: 500_000, created_at: iso(now - 20 * DAY), note: 'trial analyses' },
  ];
  return {
    demo: true,
    email: 'you@example.com',
    orgs: [org],
    org,
    balances: { test: { available_micros: 17_450_000, reserved_micros: 0 }, live: { available_micros: 500_000, reserved_micros: 0 } },
    keys, usage, logs, payments, ledger,
    team: [
      { user_id: 'u1', email: 'you@example.com', role: 'owner', added_at: iso(now - 20 * DAY) },
      { user_id: 'u2', email: 'sam@example.com', role: 'developer', added_at: iso(now - 6 * DAY) },
    ],
    invites: [{ id: 'i1', email: 'alex@example.com', role: 'billing', created_at: iso(now - DAY), expires_at: iso(now + 6 * DAY), accepted_at: null }],
  };
}
