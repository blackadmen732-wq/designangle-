// SONVORA early access: the one door the public sign-up forms write through.
// Validates, rate-limits, de-duplicates, records consent, and answers only with what really happened.
import { createClient } from "npm:@supabase/supabase-js@2";

const PRIVACY_VERSION = "2026-12-09";
const ALLOWED = [/^https:\/\/(www\.)?sonvoramusic\.com$/, /^https:\/\/sonvora\.vercel\.app$/, /^https:\/\/sonvora-[a-z0-9-]+\.vercel\.app$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];
const LIMITS = { ip: { n: 8, minutes: 60 }, email: { n: 4, minutes: 60 } };

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

function cors(origin: string | null) {
  const ok = origin && ALLOWED.some((r) => r.test(origin));
  return {
    "Access-Control-Allow-Origin": ok ? origin! : "https://sonvora.vercel.app",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Vary": "Origin",
  };
}
const reply = (origin: string | null, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });

async function hash(s: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(s));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

// true if this bucket is over its limit; records the attempt either way
async function limited(bucket: string, n: number, minutes: number) {
  const since = new Date(Date.now() - minutes * 60000).toISOString();
  const { count } = await db.from("rate_limits").select("*", { count: "exact", head: true }).eq("bucket", bucket).gte("at", since);
  await db.from("rate_limits").insert({ bucket });
  return (count ?? 0) >= n;
}

const clean = (v: unknown, max: number) => {
  if (typeof v !== "string") return null;
  const s = v.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return s ? s.slice(0, max) : null;
};
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(origin) });
  if (req.method !== "POST") return reply(origin, 405, { error: "method" });
  if (origin && !ALLOWED.some((r) => r.test(origin))) return reply(origin, 403, { error: "origin" });

  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 4000) return reply(origin, 413, { error: "too_large" });
    body = JSON.parse(text);
  } catch {
    return reply(origin, 400, { error: "bad_json" });
  }

  // a field people never see; bots fill it. Answer as if it worked, store nothing.
  if (clean(body.website, 200)) return reply(origin, 200, { status: "joined" });

  const role = body.role === "creator" ? "creator" : body.role === "artist" ? "artist" : body.role === "cinevora" ? "cinevora" : null;
  // CINEVORA sign-ups say which song page they came from; only a well-formed id is kept
  const source = clean(body.source_track, 16);
  const source_track = role === "cinevora" && source && /^SON-\d{5,}$/.test(source) ? source : null;
  // and from which moment (after a download, after a chosen part, the page itself), with the part's times
  const source_place = role === "cinevora" && ["download", "highlight", "page", "menu"].includes(body.source_place as string) ? body.source_place as string : null;
  const sec = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 36000 ? v : null;
  let source_start = role === "cinevora" && source_track ? sec(body.source_start) : null;
  let source_end = role === "cinevora" && source_track ? sec(body.source_end) : null;
  if (source_start === null || source_end === null || source_end <= source_start) { source_start = null; source_end = null; }
  const email = clean(body.email, 120)?.toLowerCase() ?? null;
  const artist_name = clean(body.artist_name, 80);
  let handle = clean(body.handle, 40)?.replace(/\s+/g, "") ?? null;
  if (handle && !handle.startsWith("@")) handle = "@" + handle;
  if (handle === "@") handle = null;
  const song = clean(body.song, 80);
  const rights = body.original === true || body.original === "on";
  const consent = body.consent === true || body.consent === "on";

  const errors: Record<string, string> = {};
  if (!role) errors.role = "role";
  if (!email || !EMAIL.test(email)) errors.email = "Please enter a working email address.";
  if (role === "artist" && !artist_name) errors.artist_name = "Please add your artist name.";
  if (role === "artist" && !rights) errors.original = "Please confirm the music is yours to share.";
  if (!consent) errors.consent = "Please agree to the privacy notice so we can contact you.";
  if (Object.keys(errors).length) return reply(origin, 422, { error: "invalid", fields: errors });

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (await limited("ip:" + (await hash(ip)), LIMITS.ip.n, LIMITS.ip.minutes) ||
      await limited("email:" + (await hash(email!)), LIMITS.email.n, LIMITS.email.minutes)) {
    return reply(origin, 429, { error: "rate_limited" });
  }

  const { data: existing, error: findErr } = await db.from("waitlist").select("id, submissions").eq("role", role).ilike("email", email!).maybeSingle();
  if (findErr) return reply(origin, 500, { error: "server" });

  const fields = {
    artist_name: role === "artist" ? artist_name : null,
    handle, song: role === "artist" ? song : null,
    rights_confirmed: role === "artist" ? rights : false,
    privacy_consent_at: new Date().toISOString(), privacy_version: PRIVACY_VERSION,
    source_track, source_place, source_start, source_end,
  };
  if (existing) {
    // fill in, never blank out: a later visit without a handle keeps the one given before
    const changes = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== null && v !== false));
    const { error } = await db.from("waitlist").update({ ...changes, submissions: existing.submissions + 1 }).eq("id", existing.id);
    if (error) return reply(origin, 500, { error: "server" });
    return reply(origin, 200, { status: "updated" });
  }
  const { error } = await db.from("waitlist").insert({ role, email, ...fields });
  if (error) {
    if (error.code === "23505") return reply(origin, 200, { status: "updated" }); // a race with an identical submission
    return reply(origin, 500, { error: "server" });
  }
  return reply(origin, 201, { status: "joined" });
});
