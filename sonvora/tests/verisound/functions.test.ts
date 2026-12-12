// The gateway and billing functions against a real local database (run-local.sh sets VS_TEST_DB),
// with a fake VERISOUND engine and a fake Stripe. Nothing here reaches the internet.
//   deno test --allow-env --allow-net sonvora/tests/verisound/functions.test.ts
import pg from "npm:pg@8";
import { assert, assertEquals } from "jsr:@std/assert@1";
import { createHandler as gateway } from "../../supabase/functions/verisound-api/handler.ts";
import { createHandler as billing, verifyStripeSignature } from "../../supabase/functions/verisound-billing/handler.ts";

const pool = new pg.Pool({ connectionString: Deno.env.get("VS_TEST_DB") });
const q = async (sql: string, params: unknown[] = []) => (await pool.query(sql, params)).rows;

async function rpc(fn: string, args: Record<string, unknown>) {
  const names = Object.keys(args);
  const vals = names.map((n) => { const v = args[n]; return v !== null && typeof v === "object" ? JSON.stringify(v) : v; });
  const sql = `select public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(", ")}) as r`;
  return (await q(sql, vals))[0].r;
}

async function asUser(uid: string, sql: string, params: unknown[] = []) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: uid, role: "authenticated" })]);
    await c.query("set local role authenticated");
    const r = (await c.query(sql, params)).rows;
    await c.query("commit");
    return r;
  } finally { c.release(); }
}

const U1 = "00000000-0000-4000-8000-000000000101", U2 = "00000000-0000-4000-8000-000000000102";
await q(`insert into auth.users (id, email, email_confirmed_at) values ($1, 'one@example.invalid', now()), ($2, 'two@example.invalid', now())`, [U1, U2]);
const org1 = (await asUser(U1, "select public.vs_create_org('One') as id"))[0].id;
const org2 = (await asUser(U2, "select public.vs_create_org('Two') as id"))[0].id;
const key = async (uid: string, org: string, mode: string, scopes: string[]) =>
  (await asUser(uid, "select public.vs_create_key($1, 'k', $2, $3) as j", [org, mode, scopes]))[0].j.secret as string;
const k1 = await key(U1, org1, "test", ["analyses:write", "analyses:read", "analyses:delete", "usage:read"]);
const k2 = await key(U2, org2, "test", ["analyses:write", "analyses:read"]);
const k1live = await key(U1, org1, "live", ["analyses:write", "analyses:read"]);
const bal = async (org: string, mode: string) => (await q("select available_micros a, reserved_micros r from public.vs_balances where org_id = $1 and mode = $2", [org, mode]))[0];

// fake engine: answers by job id; tests set what each job says
const engineJobs = new Map<string, { state: string; report?: unknown }>();
let engineCalls = 0, engineSubmitStatus = 201, nextJob = 1;
const engineFetch = async (path: string, init: RequestInit) => {
  engineCalls++;
  if (path === "/health") return new Response("{}", { status: 200 });
  if (path.startsWith("/v1/jobs?") && init.method === "POST") {
    if (engineSubmitStatus !== 201) return new Response(JSON.stringify({ detail: "busy" }), { status: engineSubmitStatus });
    const id = "job" + nextJob++;
    engineJobs.set(id, { state: "queued" });
    return new Response(JSON.stringify({ job_id: id, state: "queued" }), { status: 201 });
  }
  let m = path.match(/^\/v1\/jobs\/(\w+)$/);
  if (m && init.method === "GET") { const j = engineJobs.get(m[1]); return j ? new Response(JSON.stringify({ job_id: m[1], state: j.state })) : new Response("{}", { status: 404 }); }
  if (m && init.method === "DELETE") { engineJobs.delete(m[1]); return new Response("{}"); }
  m = path.match(/^\/v1\/reports\/(\w+)$/);
  if (m) return new Response(JSON.stringify(engineJobs.get(m[1])?.report ?? {}));
  return new Response("{}", { status: 404 });
};

const allowed = [/^https:\/\/sonvoramusic\.com$/];
const gw = gateway({ rpc, engineFetch, engineConfigured: true, hmac: async (s) => "h" + s.length, sweepSecret: "sweep", allowedOrigins: allowed });
const call = (method: string, path: string, opts: { key?: string; body?: BodyInit; headers?: Record<string, string> } = {}) =>
  gw(new Request("https://x.supabase.co/functions/v1/verisound-api" + path, {
    method, body: opts.body, headers: { ...(opts.key ? { Authorization: `Bearer ${opts.key}` } : {}), ...(opts.headers || {}) },
  }));
const audio = new Uint8Array(2048).map((_, i) => i % 251);

Deno.test("status says what is open, and nothing more", async () => {
  const r = await (await call("GET", "/v1/status")).json();
  assertEquals([r.gateway, r.live_analysis, r.sandbox, r.payments, r.engine], ["operational", "closed", "open", "test_mode", "reachable"]);
});

Deno.test("no key, wrong key", async () => {
  assertEquals((await call("POST", "/v1/analyses", { body: audio })).status, 401);
  assertEquals((await call("POST", "/v1/analyses", { body: audio, key: "vs_test_" + "x".repeat(40) })).status, 401);
});

Deno.test("test key: charged from test credit, engine never called, labelled not analyzed", async () => {
  const before = engineCalls;
  const res = await call("POST", "/v1/analyses", { key: k1, body: audio, headers: { "Idempotency-Key": "a-1" } });
  assertEquals(res.status, 200);
  const a = await res.json();
  assertEquals(a.status, "succeeded");
  assertEquals(a.result.sandbox, true);
  assertEquals(a.result.outcome, "not_analyzed");
  assertEquals(a.result.authorship_status, "unverified");
  assertEquals(a.cost.charged_usd, 0.05);
  assert(!("engine_job_id" in a), "engine id is private");
  assertEquals(engineCalls, before, "sandbox does not touch the engine");
  assertEquals(await bal(org1, "test"), { a: "450000", r: "0" });
  const again = await call("POST", "/v1/analyses", { key: k1, body: audio, headers: { "Idempotency-Key": "a-1" } });
  assertEquals(again.headers.get("Idempotent-Replayed"), "true");
  assertEquals((await again.json()).id, a.id);
  assertEquals(await bal(org1, "test"), { a: "450000", r: "0" }, "replay charges nothing");
  // read it back; another organization cannot
  assertEquals((await (await call("GET", `/v1/analyses/${a.id}`, { key: k1 })).json()).id, a.id);
  assertEquals((await call("GET", `/v1/analyses/${a.id}`, { key: k2 })).status, 404);
  const list = await (await call("GET", "/v1/analyses", { key: k2 })).json();
  assertEquals(list.data.length, 0);
});

Deno.test("scopes: usage needs usage:read", async () => {
  assertEquals((await call("GET", "/v1/balance", { key: k2 })).status, 403);
  const b = await (await call("GET", "/v1/balance", { key: k1 })).json();
  assertEquals(b.available_usd, 0.45);
});

Deno.test("empty and oversized audio", async () => {
  assertEquals((await call("POST", "/v1/analyses", { key: k1, body: new Uint8Array() })).status, 422);
  await q("update public.vs_settings set max_audio_bytes = 1000");
  assertEquals((await call("POST", "/v1/analyses", { key: k1, body: audio })).status, 413);
  await q("update public.vs_settings set max_audio_bytes = 104857600");
});

Deno.test("live key refused while live analysis is closed", async () => {
  const r = await call("POST", "/v1/analyses", { key: k1live, body: audio });
  assertEquals(r.status, 403);
  assertEquals((await r.json()).error.code, "live_access_disabled");
});

Deno.test("live path (switched on for this test only): hold, engine job, capture by duration", async () => {
  await q("update public.vs_settings set public_api_enabled = true, engine_approved = true");
  try {
    const start = await bal(org1, "live");
    let res = await call("POST", "/v1/analyses", { key: k1live, body: audio });
    assertEquals(res.status, 202);
    const a = await res.json();
    assertEquals(a.status, "queued");
    assertEquals(Number((await bal(org1, "live")).r), 100000, "longest-audio price held");
    const job = [...engineJobs.keys()].at(-1)!;
    engineJobs.get(job)!.state = "running";
    assertEquals((await (await call("GET", `/v1/analyses/${a.id}`, { key: k1live })).json()).status, "running");
    engineJobs.set(job, { state: "completed", report: { report: { audio: { duration_seconds: 400 } }, evidence: ["placeholder"] } });
    const done = await (await call("GET", `/v1/analyses/${a.id}`, { key: k1live })).json();
    assertEquals(done.status, "succeeded");
    assertEquals(done.cost.charged_usd, 0.07, "base + two started minutes past five");
    assertEquals(done.result.authorship_status, "unverified");
    assertEquals(Number((await bal(org1, "live")).a), Number(start.a) - 70000);
    assertEquals(Number((await bal(org1, "live")).r), 0);

    // engine fails the job: everything held comes back
    res = await call("POST", "/v1/analyses", { key: k1live, body: audio });
    const b = await res.json();
    engineJobs.get([...engineJobs.keys()].at(-1)!)!.state = "failed";
    const failed = await (await call("GET", `/v1/analyses/${b.id}`, { key: k1live })).json();
    assertEquals(failed.status, "failed");
    assertEquals(Number((await bal(org1, "live")).a), Number(start.a) - 70000, "failed job costs nothing");

    // engine busy at submit
    engineSubmitStatus = 503;
    res = await call("POST", "/v1/analyses", { key: k1live, body: audio });
    assertEquals(res.status, 503);
    engineSubmitStatus = 201;
    assertEquals(Number((await bal(org1, "live")).r), 0);

    // a finished job is settled by the sweeper even if the customer never asks again
    res = await call("POST", "/v1/analyses", { key: k1live, body: audio });
    const c = await res.json();
    engineJobs.set([...engineJobs.keys()].at(-1)!, { state: "completed", report: { audio: { duration_seconds: 60 } } });
    await q("update public.vs_requests set created_at = now() - interval '1 minute' where id = $1", [c.id]);
    const sw = await (await gw(new Request("https://x/functions/v1/verisound-api/internal/sweep", { method: "POST", headers: { "x-sweep-secret": "sweep" } }))).json();
    assertEquals(sw.settled, 1);
    assertEquals((await q("select status, charged_micros from public.vs_requests where id = $1", [c.id]))[0], { status: "succeeded", charged_micros: "50000" });
    assertEquals((await gw(new Request("https://x/functions/v1/verisound-api/internal/sweep", { method: "POST" }))).status, 404, "sweeper needs its secret");
  } finally {
    await q("update public.vs_settings set public_api_enabled = false, engine_approved = false");
  }
});

Deno.test("sweeper returns credit stuck on hold after an interruption", async () => {
  const r = await rpc("vs_gateway_reserve", { p_key_sha256: await sha(k1), p_endpoint: "analysis.standard", p_idempotency_key: null, p_audio_sha256: "a".repeat(64), p_audio_bytes: 10, p_ip_hash: null });
  await q("update public.vs_requests set created_at = now() - interval '20 minutes' where id = $1", [r.request_id]);
  const sw = await (await gw(new Request("https://x/functions/v1/verisound-api/internal/sweep", { method: "POST", headers: { "x-sweep-secret": "sweep" } }))).json();
  assertEquals(sw.released, 1);
  assertEquals((await bal(org1, "test")).r, "0");
});

Deno.test("delete a stored result", async () => {
  const a = await (await call("POST", "/v1/analyses", { key: k1, body: audio })).json();
  const d = await (await call("DELETE", `/v1/analyses/${a.id}`, { key: k1 })).json();
  assertEquals(d.deleted, true);
  const after = await (await call("GET", `/v1/analyses/${a.id}`, { key: k1 })).json();
  assertEquals([after.result, after.result_deleted], [null, true]);
  assertEquals((await call("DELETE", `/v1/analyses/${a.id}`, { key: k2 })).status, 403, "key without delete scope");
});

Deno.test("early access: stored once, bot trap, limited per address", async () => {
  const post = (body: unknown, ip = "1.2.3.4") => gw(new Request("https://x/functions/v1/verisound-api/v1/early-access", {
    method: "POST", body: JSON.stringify(body), headers: { origin: "https://sonvoramusic.com", "x-forwarded-for": ip, "content-type": "application/json" },
  }));
  assertEquals((await post({ email: "Lab@Example.invalid", kind: "label", consent: true })).status, 200);
  assertEquals((await post({ email: "lab@example.invalid", kind: "label", consent: true })).status, 200);
  assertEquals((await q("select count(*)::int n from public.vs_early_access"))[0].n, 1);
  assertEquals((await post({ email: "x@example.invalid", consent: false })).status, 422);
  assertEquals((await post({ email: "bot@example.invalid", consent: true, website: "spam" })).status, 200);
  assertEquals((await q("select count(*)::int n from public.vs_early_access where email like 'bot%'"))[0].n, 0);
  for (let i = 0; i < 6; i++) await post({ email: `n${i}@example.invalid`, consent: true });
  assertEquals((await post({ email: "late@example.invalid", consent: true })).status, 429);
  const other = gw(new Request("https://x/functions/v1/verisound-api/v1/early-access", { method: "POST", body: "{}", headers: { origin: "https://evil.example" } }));
  assertEquals((await other).status, 403);
});

async function sha(s: string) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------------------------------------------------------------------------------------------------
// Billing
const WH = "whsec_test_local";
let stripeCalls: { path: string; form?: Record<string, string>; idem?: string }[] = [];
const fakeStripe = async (path: string, init: { method: string; form?: Record<string, string>; idempotencyKey?: string }) => {
  stripeCalls.push({ path, form: init.form, idem: init.idempotencyKey });
  if (path === "/v1/checkout/sessions") return { id: "cs_test_" + stripeCalls.length, url: "https://checkout.stripe.com/c/pay/cs_test_" + stripeCalls.length };
  if (path.startsWith("/v1/payment_intents/")) return { latest_charge: { receipt_url: "https://pay.stripe.com/receipts/test" } };
  if (path.startsWith("/v1/invoices/")) return { hosted_invoice_url: "https://invoice.stripe.com/i/test" };
  return {};
};
const bill = (overrides: Record<string, unknown> = {}) => billing({
  rpc, userFromJwt: async (jwt) => (jwt === "jwt-one" ? U1 : jwt === "jwt-two" ? U2 : null), stripe: fakeStripe,
  stripeKeyMode: "test", allowLive: false, webhookSecret: WH, internalSecret: "int", siteUrl: "https://sonvoramusic.com",
  allowedOrigins: allowed, ...overrides,
});
const checkout = (h: ReturnType<typeof bill>, jwt: string | null, body: unknown) => h(new Request("https://x/functions/v1/verisound-billing/checkout", {
  method: "POST", body: JSON.stringify(body), headers: { ...(jwt ? { authorization: `Bearer ${jwt}` } : {}), origin: "https://sonvoramusic.com" },
}));
async function signed(event: unknown, secret = WH, t = Math.floor(Date.now() / 1000)) {
  const body = JSON.stringify(event);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = [...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${body}`)))].map((b) => b.toString(16).padStart(2, "0")).join("");
  return new Request("https://x/functions/v1/verisound-billing/webhook", { method: "POST", body, headers: { "stripe-signature": `t=${t},v1=${sig}` } });
}

Deno.test("Stripe signature check", async () => {
  const body = '{"a":1}', t = 1700000000;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(WH), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = [...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${body}`)))].map((b) => b.toString(16).padStart(2, "0")).join("");
  assert(await verifyStripeSignature(body, `t=${t},v1=${sig}`, WH, t + 10));
  assert(!(await verifyStripeSignature(body, `t=${t},v1=${sig}`, WH, t + 1000)), "too old");
  assert(!(await verifyStripeSignature(body + " ", `t=${t},v1=${sig}`, WH, t)), "body changed");
  assert(!(await verifyStripeSignature(body, `t=${t},v1=${sig}`, "whsec_other", t)), "other secret");
  assert(!(await verifyStripeSignature(body, null, WH, t)));
});

Deno.test("checkout: sign-in, role, minimum, live lock", async () => {
  const h = bill();
  assertEquals((await checkout(h, null, { org_id: org1, amount_cents: 2000 })).status, 401);
  assertEquals((await checkout(h, "jwt-two", { org_id: org1, amount_cents: 2000 })).status, 403, "not a member");
  assertEquals((await checkout(h, "jwt-one", { org_id: org1, amount_cents: 100 })).status, 422, "below the minimum");
  assertEquals((await checkout(bill({ stripeKeyMode: "live" }), "jwt-one", { org_id: org1, amount_cents: 2000 })).status, 403, "live key refused in code");
  assertEquals((await checkout(bill({ stripeKeyMode: "live", allowLive: true }), "jwt-one", { org_id: org1, amount_cents: 2000 })).status, 403, "and by the database");
  assertEquals((await checkout(bill({ stripeKeyMode: null }), "jwt-one", { org_id: org1, amount_cents: 2000 })).status, 503);
});

Deno.test("checkout and webhook: credited once, refunds taken back", async () => {
  stripeCalls = [];
  const h = bill();
  const before = Number((await bal(org1, "test")).a);
  const r = await (await checkout(h, "jwt-one", { org_id: org1, amount_cents: 2500 })).json();
  assert(r.url.startsWith("https://checkout.stripe.com/"));
  const sent = stripeCalls[0];
  assertEquals(sent.form!["line_items[0][price_data][unit_amount]"], "2500");
  assertEquals(sent.idem, `checkout-${r.payment_id}`, "Stripe idempotency key prevents a double session");
  const session = (await q("select stripe_session_id s, status from public.vs_payments where id = $1", [r.payment_id]))[0];
  assertEquals(session.status, "pending");

  const ev = { id: "evt_t1", type: "checkout.session.completed", livemode: false, data: { object: { id: session.s, payment_status: "paid", amount_total: 2500, currency: "usd", payment_intent: "pi_t1", customer: "cus_t1", invoice: "in_t1" } } };
  assertEquals((await h(await signed(ev, "whsec_wrong"))).status, 400, "bad signature refused");
  assertEquals(Number((await bal(org1, "test")).a), before, "nothing credited on a bad signature");
  assertEquals((await h(await signed(ev))).status, 200);
  assertEquals(Number((await bal(org1, "test")).a), before + 25_000_000);
  await h(await signed(ev));
  await h(await signed({ ...ev, id: "evt_t2" }));
  assertEquals(Number((await bal(org1, "test")).a), before + 25_000_000, "replays and repeats credit nothing");
  const paid = (await q("select status, receipt_url, invoice_url from public.vs_payments where id = $1", [r.payment_id]))[0];
  assertEquals(paid, { status: "paid", receipt_url: "https://pay.stripe.com/receipts/test", invoice_url: "https://invoice.stripe.com/i/test" });
  assertEquals((await q("select stripe_customer_test c from public.vs_orgs where id = $1", [org1]))[0].c, "cus_t1");

  await h(await signed({ id: "evt_t3", type: "charge.refunded", livemode: false, data: { object: { payment_intent: "pi_t1", amount_refunded: 2500 } } }));
  assertEquals(Number((await bal(org1, "test")).a), before, "full refund removes the credit");
  assertEquals((await q("select status from public.vs_payments where id = $1", [r.payment_id]))[0].status, "refunded");
  assertEquals((await q("select count(*)::int n from public.vs_ledger_check()"))[0].n, 0, "ledger adds up");
});

Deno.test("automatic replenishment does nothing while switched off", async () => {
  stripeCalls = [];
  const res = await (await bill()(new Request("https://x/functions/v1/verisound-billing/internal/auto-topup", { method: "POST", headers: { "x-internal-secret": "int" } }))).json();
  assertEquals([res.due, res.started, stripeCalls.length], [0, 0, 0]);
});

Deno.test({ name: "close the pool", fn: async () => { await pool.end(); }, sanitizeOps: false, sanitizeResources: false });
