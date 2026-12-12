// VERISOUND billing (Supabase Edge Function). Logic in handler.ts. Secrets, all server-side:
//   STRIPE_SECRET_KEY        a test-mode key (sk_test_...). A live key is refused unless ALLOW_LIVE_PAYMENTS=yes
//                            and vs_settings.live_payments_enabled is true.
//   STRIPE_WEBHOOK_SECRET    whsec_... from the Stripe webhook pointing at .../verisound-billing/webhook
//   VERISOUND_INTERNAL_SECRET for the scheduled automatic-replenishment call
//   SITE_URL                 https://sonvoramusic.com (where Checkout returns)
import { createClient } from "npm:@supabase/supabase-js@2";
import { createHandler } from "./handler.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const sk = Deno.env.get("STRIPE_SECRET_KEY") || "";
const mode = sk.startsWith("sk_test_") || sk.startsWith("rk_test_") ? "test" : sk.startsWith("sk_live_") || sk.startsWith("rk_live_") ? "live" : null;

const handle = createHandler({
  rpc: async (fn, args) => {
    const { data, error } = await db.rpc(fn, args);
    if (error) throw new Error(error.message);
    return data;
  },
  userFromJwt: async (jwt) => {
    const { data, error } = await db.auth.getUser(jwt);
    return error || !data.user ? null : data.user.id;
  },
  stripe: async (path, init) => {
    const headers: Record<string, string> = { Authorization: `Bearer ${sk}`, "Stripe-Version": "2024-06-20" };
    if (init.idempotencyKey) headers["Idempotency-Key"] = init.idempotencyKey;
    let body: string | undefined;
    if (init.form) { headers["Content-Type"] = "application/x-www-form-urlencoded"; body = new URLSearchParams(init.form).toString(); }
    const r = await fetch("https://api.stripe.com" + path, { method: init.method, headers, body });
    const data = await r.json();
    if (!r.ok) throw new Error(`stripe ${r.status}: ${data?.error?.message ?? "error"}`);
    return data;
  },
  stripeKeyMode: mode,
  allowLive: Deno.env.get("ALLOW_LIVE_PAYMENTS") === "yes",
  webhookSecret: Deno.env.get("STRIPE_WEBHOOK_SECRET") || null,
  internalSecret: Deno.env.get("VERISOUND_INTERNAL_SECRET") || null,
  siteUrl: (Deno.env.get("SITE_URL") || "https://sonvoramusic.com").replace(/\/$/, ""),
  allowedOrigins: [/^https:\/\/(www\.)?sonvoramusic\.com$/, /^https:\/\/sonvora\.vercel\.app$/, /^https:\/\/sonvora-[a-z0-9-]+\.vercel\.app$/, /^http:\/\/localhost(:\d+)?$/],
  log: (...a) => console.error(...a),
});

Deno.serve(handle);
