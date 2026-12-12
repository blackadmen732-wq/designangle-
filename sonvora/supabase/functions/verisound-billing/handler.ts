// VERISOUND billing: Stripe Checkout for prepaid credit, the Stripe webhook that credits it, and the
// optional automatic replenishment (off unless vs_settings.auto_topup_enabled). Stripe is called over
// its REST API. Every credit goes through vs_credit_payment / vs_credit_intent, which credit once.
//
// Live money is locked twice: the database refuses a live checkout while live_payments_enabled is false,
// and this file refuses a live Stripe key unless ALLOW_LIVE_PAYMENTS is "yes".

export type Deps = {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<unknown>;
  userFromJwt: (jwt: string) => Promise<string | null>; // the signed-in user's id
  stripe: (path: string, init: { method: string; form?: Record<string, string>; idempotencyKey?: string }) => Promise<Record<string, unknown>>;
  stripeKeyMode: "test" | "live" | null; // from the secret key's prefix; null when unset
  allowLive: boolean;
  webhookSecret: string | null;
  internalSecret: string | null;
  siteUrl: string; // where Checkout returns to
  allowedOrigins: RegExp[];
  now?: () => number;
  log?: (...a: unknown[]) => void;
};

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const err = (status: number, code: string, message: string, extra: Record<string, unknown> = {}) => json(status, { error: { code, message, ...extra } });

const toHex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

// Stripe's signature: header "t=TIMESTAMP,v1=HEX[,v1=HEX]", HMAC-SHA256 of "TIMESTAMP.BODY".
export async function verifyStripeSignature(body: string, header: string | null, secret: string, nowSec: number, tolerance = 300) {
  if (!header) return false;
  let t = "";
  const sigs: string[] = [];
  for (const kv of header.split(",")) {
    const [k, v] = kv.split("=", 2);
    if (k === "t") t = v; else if (k === "v1" && v) sigs.push(v);
  }
  if (!/^\d+$/.test(t) || !sigs.length || Math.abs(nowSec - Number(t)) > tolerance) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = toHex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${body}`)));
  return sigs.some((s) => s.length === expected.length && timingSafeEqual(s, expected));
}
function timingSafeEqual(a: string, b: string) {
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export function createHandler(deps: Deps) {
  const log = deps.log ?? (() => {});
  const now = deps.now ?? (() => Date.now());

  async function checkout(req: Request) {
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const user = jwt ? await deps.userFromJwt(jwt) : null;
    if (!user) return err(401, "sign_in", "Sign in first.");
    if (!deps.stripeKeyMode) return err(503, "payments_not_configured", "Payments are not set up yet.");
    if (deps.stripeKeyMode === "live" && !deps.allowLive) return err(403, "live_payments_disabled", "Live payments are switched off.");
    let b: Record<string, unknown>;
    try { b = await req.json(); } catch { return err(400, "bad_json", "Send JSON."); }
    const org = typeof b.org_id === "string" && /^[0-9a-f-]{36}$/.test(b.org_id) ? b.org_id : null;
    const amount = Number.isInteger(b.amount_cents) ? b.amount_cents as number : NaN;
    if (!org || !Number.isFinite(amount)) return err(422, "invalid", "Choose an organization and a whole amount in cents.");
    const begin = await deps.rpc("vs_begin_checkout", { p_user: user, p_org: org, p_amount_cents: amount, p_mode: deps.stripeKeyMode }) as Record<string, unknown>;
    if (begin.error) return err(Number(begin.status) || 400, String(begin.error), String(begin.error), { min_cents: begin.min_cents, max_cents: begin.max_cents });
    const paymentId = String(begin.payment_id);
    const customer = await deps.rpc("vs_org_customer", { p_org: org, p_mode: deps.stripeKeyMode }) as string | null;
    const back = `${deps.siteUrl}/technology/verisound/console`;
    const form: Record<string, string> = {
      "mode": "payment",
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][unit_amount]": String(amount),
      "line_items[0][price_data][product_data][name]": "VERISOUND API credit",
      "line_items[0][price_data][product_data][description]": "Prepaid credit for the VERISOUND API, used per request.",
      "client_reference_id": paymentId,
      "metadata[payment_id]": paymentId,
      "metadata[org_id]": org,
      "payment_intent_data[metadata][payment_id]": paymentId,
      "invoice_creation[enabled]": "true",
      "success_url": `${back}?tab=billing&paid={CHECKOUT_SESSION_ID}`,
      "cancel_url": `${back}?tab=credits&cancelled=1`,
      "expires_at": String(Math.floor(now() / 1000) + 3600),
    };
    if (customer) form["customer"] = customer; else form["customer_creation"] = "always";
    if (b.save_card === true) form["payment_intent_data[setup_future_usage]"] = "off_session";
    let session: Record<string, unknown>;
    try {
      session = await deps.stripe("/v1/checkout/sessions", { method: "POST", form, idempotencyKey: `checkout-${paymentId}` });
    } catch (e) {
      log("stripe checkout failed", String(e));
      return err(502, "stripe_error", "Stripe did not create the checkout. Nothing was charged.");
    }
    await deps.rpc("vs_attach_checkout", { p_payment: paymentId, p_session: String(session.id) });
    return json(200, { url: session.url, payment_id: paymentId, mode: deps.stripeKeyMode });
  }

  async function receiptFor(intent: string | null) {
    if (!intent) return null;
    try {
      const pi = await deps.stripe(`/v1/payment_intents/${encodeURIComponent(intent)}?expand[]=latest_charge`, { method: "GET" });
      return ((pi.latest_charge as Record<string, unknown> | null)?.receipt_url as string) ?? null;
    } catch { return null; }
  }
  async function invoiceFor(invoice: unknown) {
    if (typeof invoice !== "string") return null;
    try { return (await deps.stripe(`/v1/invoices/${encodeURIComponent(invoice)}`, { method: "GET" })).hosted_invoice_url as string ?? null; } catch { return null; }
  }

  async function webhook(req: Request) {
    if (!deps.webhookSecret) return err(503, "not_configured", "Webhook secret not set.");
    const body = await req.text();
    if (!(await verifyStripeSignature(body, req.headers.get("stripe-signature"), deps.webhookSecret, Math.floor(now() / 1000)))) {
      return err(400, "bad_signature", "Signature check failed.");
    }
    const event = JSON.parse(body) as { id: string; type: string; livemode: boolean; data: { object: Record<string, unknown> } };
    const o = event.data.object;
    let result: unknown = { ignored: true };
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        if (o.payment_status !== "paid") { result = { waiting: o.payment_status }; break; }
        const intent = typeof o.payment_intent === "string" ? o.payment_intent : null;
        await deps.rpc("vs_set_customer", { p_session: o.id, p_customer: typeof o.customer === "string" ? o.customer : null });
        result = await deps.rpc("vs_credit_payment", {
          p_event_id: event.id, p_event_type: event.type, p_session: o.id, p_payment_intent: intent,
          p_amount_total: o.amount_total, p_currency: o.currency, p_livemode: event.livemode,
          p_receipt_url: await receiptFor(intent), p_invoice_url: await invoiceFor(o.invoice),
        });
        break;
      }
      case "checkout.session.expired":
        result = await deps.rpc("vs_close_checkout", { p_event_id: event.id, p_event_type: event.type, p_session: o.id, p_status: "expired" });
        break;
      case "checkout.session.async_payment_failed":
        result = await deps.rpc("vs_close_checkout", { p_event_id: event.id, p_event_type: event.type, p_session: o.id, p_status: "failed" });
        break;
      case "charge.refunded":
        result = await deps.rpc("vs_refund_payment", { p_event_id: event.id, p_payment_intent: o.payment_intent, p_refunded_total: o.amount_refunded });
        break;
      case "payment_intent.succeeded":
        if ((o.metadata as Record<string, string> | undefined)?.kind === "auto_topup") {
          result = await deps.rpc("vs_credit_intent", {
            p_event_id: event.id, p_intent: o.id, p_amount: o.amount_received, p_currency: o.currency, p_livemode: event.livemode,
            p_receipt_url: await receiptFor(String(o.id)),
          });
        }
        break;
      case "payment_intent.payment_failed":
        if ((o.metadata as Record<string, string> | undefined)?.kind === "auto_topup") {
          await deps.rpc("vs_fail_intent", { p_event_id: event.id, p_intent: o.id });
          result = { failed: true };
        }
        break;
    }
    return json(200, { received: true, result });
  }

  // Run by a schedule. Charges a saved card off-session for organizations that switched it on, within
  // their monthly cap. Does nothing while vs_settings.auto_topup_enabled is false (the default).
  async function autoTopup(req: Request) {
    if (!deps.internalSecret || req.headers.get("x-internal-secret") !== deps.internalSecret) return err(404, "not_found", "Not found.");
    if (!deps.stripeKeyMode || (deps.stripeKeyMode === "live" && !deps.allowLive)) return json(200, { skipped: "payments_not_available" });
    const due = await deps.rpc("vs_autotopup_due", { p_mode: deps.stripeKeyMode }) as { org_id: string; customer: string }[];
    let started = 0;
    for (const d of due) {
      const begin = await deps.rpc("vs_begin_autotopup", { p_org: d.org_id, p_mode: deps.stripeKeyMode }) as Record<string, unknown>;
      if (begin.error) continue;
      try {
        const pms = await deps.stripe(`/v1/customers/${encodeURIComponent(d.customer)}/payment_methods?type=card&limit=1`, { method: "GET" });
        const pm = ((pms.data as Record<string, unknown>[]) || [])[0]?.id as string | undefined;
        if (!pm) { await deps.rpc("vs_close_autotopup", { p_payment: begin.payment_id, p_status: "failed" }); continue; }
        const pi = await deps.stripe("/v1/payment_intents", {
          method: "POST", idempotencyKey: `topup-${begin.payment_id}`,
          form: {
            amount: String(begin.amount_cents), currency: "usd", customer: d.customer, payment_method: pm,
            off_session: "true", confirm: "true", "metadata[kind]": "auto_topup", "metadata[payment_id]": String(begin.payment_id),
            description: "VERISOUND API credit (automatic replenishment)",
          },
        });
        await deps.rpc("vs_attach_intent", { p_payment: begin.payment_id, p_intent: pi.id });
        started++;
      } catch (e) {
        log("auto top-up failed", String(e));
        await deps.rpc("vs_close_autotopup", { p_payment: begin.payment_id, p_status: "failed" });
      }
    }
    return json(200, { due: due.length, started });
  }

  return async function handle(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname.replace(/^.*?\/verisound-billing(?=\/|$)/, "") || "/";
    const origin = req.headers.get("origin");
    const cors: Record<string, string> = {
      "Access-Control-Allow-Origin": origin && deps.allowedOrigins.some((r) => r.test(origin)) ? origin : "https://sonvoramusic.com",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
      "Vary": "Origin",
    };
    const withCors = (r: Response) => { for (const [k, v] of Object.entries(cors)) r.headers.set(k, v); return r; };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    try {
      if (path === "/checkout" && req.method === "POST") {
        if (origin && !deps.allowedOrigins.some((r) => r.test(origin))) return withCors(err(403, "origin", "Not allowed from this site."));
        return withCors(await checkout(req));
      }
      if (path === "/webhook" && req.method === "POST") return await webhook(req);
      if (path === "/internal/auto-topup" && req.method === "POST") return await autoTopup(req);
      return withCors(err(404, "not_found", "Not found."));
    } catch (e) {
      log("billing error", String(e));
      return withCors(err(500, "internal", "Something went wrong. Nothing was charged twice: every credit is recorded once."));
    }
  };
}
