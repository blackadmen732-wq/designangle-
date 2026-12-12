// VERISOUND API gateway (Supabase Edge Function). The logic is in handler.ts; this file connects it to
// the database and the engine. Secrets, all server-side:
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY   provided by Supabase
//   VERISOUND_URL                             the engine's address (unset: live analysis cannot run)
//   VERISOUND_TENANT_TOKEN                    the engine tenant token for SONVORA's API customers
//   VERISOUND_SWEEP_SECRET                    for the scheduled call that settles finished jobs
// Live analysis also needs vs_settings.public_api_enabled and engine_approved, which are false.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createHandler } from "./handler.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const engineUrl = (Deno.env.get("VERISOUND_URL") || "").replace(/\/$/, "");
const engineToken = Deno.env.get("VERISOUND_TENANT_TOKEN") || "";

const handle = createHandler({
  rpc: async (fn, args) => {
    const { data, error } = await db.rpc(fn, args);
    if (error) throw new Error(error.message);
    return data;
  },
  engineConfigured: Boolean(engineUrl && engineToken),
  engineFetch: (path, init) => fetch(engineUrl + path, {
    ...init, headers: { ...(init.headers as Record<string, string> || {}), Authorization: `Bearer ${engineToken}` },
  }),
  hmac: async (s) => {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(s));
    return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
  },
  sweepSecret: Deno.env.get("VERISOUND_SWEEP_SECRET") || null,
  allowedOrigins: [/^https:\/\/(www\.)?sonvoramusic\.com$/, /^https:\/\/sonvora\.vercel\.app$/, /^https:\/\/sonvora-[a-z0-9-]+\.vercel\.app$/, /^http:\/\/localhost(:\d+)?$/],
  log: (...a) => console.error(...a),
});

Deno.serve(handle);
