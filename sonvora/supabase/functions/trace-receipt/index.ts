// TRACE proof of submission: a signed copy of one recording's history, for the artist who owns it.
//
//   POST { track } with the artist's sign-in token → { receipt, signature, alg, public_key }
//
// The receipt is built from the database's own append-only history (trace_events, written by
// triggers, see 20261208160000_trace_history.sql), never from anything the browser sends. It is
// signed with Ed25519 using TRACE_SIGNING_KEY (a PKCS#8 private key, base64), a function secret
// only SONVORA holds; anyone can check it with the public key returned and published. Without the
// key the receipt is returned unsigned and says so: nothing claims a signature it does not have.
//
// It documents receipt and file integrity. It is not a copyright registration or proof of
// authorship, and the receipt says that in its own words.
import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED = [/^https:\/\/(www\.)?sonvoramusic\.com$/, /^https:\/\/sonvora\.vercel\.app$/, /^https:\/\/sonvora-[a-z0-9-]+\.vercel\.app$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];
const URL_ = Deno.env.get("SUPABASE_URL")!;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED.some((r) => r.test(origin)) ? origin : "https://sonvora.vercel.app",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Vary": "Origin",
});
const reply = (origin: string | null, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// keys sorted at every level, so the same receipt always serialises to the same bytes
function canonical(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v as object).sort().map((k) => JSON.stringify(k) + ":" + canonical((v as Record<string, unknown>)[k])).join(",") + "}";
  return JSON.stringify(v ?? null);
}

let signer: { key: CryptoKey; pub: string } | null | undefined;
async function getSigner() {
  if (signer !== undefined) return signer;
  const raw = Deno.env.get("TRACE_SIGNING_KEY");
  if (!raw) return (signer = null);
  const key = await crypto.subtle.importKey("pkcs8", unb64(raw), { name: "Ed25519" }, true, ["sign"]);
  const jwk = await crypto.subtle.exportKey("jwk", key);
  return (signer = { key, pub: jwk.x as string });   // the public half, base64url
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(origin) });
  if (req.method !== "POST") return reply(origin, 405, { error: "method" });

  // the artist, from their own sign-in token
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = await db.auth.getUser(token);
  if (!u?.user) return reply(origin, 401, { error: "sign_in" });

  let body: { track?: unknown } = {};
  try { body = await req.json(); } catch { return reply(origin, 400, { error: "bad_request" }); }
  const track = typeof body.track === "string" && /^[A-Z]{2,5}-[0-9]{1,8}$/.test(body.track) ? body.track : null;
  if (!track) return reply(origin, 400, { error: "bad_request" });

  const { data: t } = await db.from("tracks").select("id, owner, title, file_sha256, created_at").eq("id", track).maybeSingle();
  if (!t || t.owner !== u.user.id) return reply(origin, 404, { error: "not_found" });
  const { data: p } = await db.from("profiles").select("artist_name, display_name").eq("id", t.owner).maybeSingle();
  const { data: ev, error } = await db.from("trace_events").select("id, kind, at, data, prev_hash, hash").eq("track_id", t.id).order("id");
  if (error) return reply(origin, 503, { error: "history_unavailable" });

  const first = (ev || [])[0];
  const receipt = {
    type: "SONVORA TRACE proof of submission",
    issued_at: new Date().toISOString(),
    recording: { id: t.id, title: t.title, sha256: t.file_sha256, reference: "TRACE-" + t.id.replace(/[^0-9]/g, "") },
    submitted_by: p?.artist_name || p?.display_name || null,
    received_at: first ? first.at : t.created_at,
    received_note: first?.data?.backfilled ? "Recorded from the upload time; history began after this recording was uploaded." : "Recorded by SONVORA's database clock when the upload was submitted.",
    copyright_transfer: "None. The artist and other rights holders keep every right they hold.",
    history: (ev || []).map((e) => ({ kind: e.kind, at: e.at, data: e.data, prev_hash: e.prev_hash, hash: e.hash })),
    chain: "Each entry's hash is SHA-256 of: prev_hash|recording id|kind|time (UTC, microseconds)|data, so a removed or altered entry breaks the chain.",
    notice: "This documents that SONVORA received this exact file at this time and what was declared. It is not a copyright registration, and it does not prove who created the recording.",
  };

  const s = await getSigner();
  if (!s) return reply(origin, 200, { receipt, signature: null, alg: null, public_key: null, signed: false });
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, s.key, new TextEncoder().encode(canonical(receipt))));
  return reply(origin, 200, { receipt, signature: b64(sig), alg: "Ed25519", public_key: s.pub, signed: true, signed_bytes: "canonical JSON of receipt (keys sorted)" });
});
