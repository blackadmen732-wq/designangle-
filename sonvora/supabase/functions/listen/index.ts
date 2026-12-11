// SONVORA listen: the only way audio leaves the private bucket.
// Anyone may listen to or download a song an artist made live, without an account. Nothing else.
//   POST { track, action: "play" }                          → a signed link that expires in 15 minutes
//   POST { track, action: "download", uses: [...], creator } → a signed download link that expires in
//                                                              10 minutes, and a licence receipt
//   POST { artist, action: "visit" }                        → counts one profile visit
//   POST { artist, action: "out", target }                  → counts one click out to a link the artist gave
//   POST { action: "cinevora", stage, place, track? }       → one step of CINEVORA's own funnel (seen or click)
//   POST { action: "licence", licence }                     → for CINEVORA's handoff: the terms a licence was
//                                                              issued with and a fresh 10-minute link, if the
//                                                              song is still live (CINEVORA-HANDOFF.md)
// Visits and clicks are bare counts for the artist's PULSE: no identifier of the visitor is stored,
// and nothing here redirects anyone (the link itself goes straight to its destination).
// Checks on every call: the song is live right now, the uses asked for are ones the artist ticked,
// the caller is under the rate limit. Every download is recorded for the artist's PULSE as a distinct
// event with its own licence id and the exact terms given, so later permission changes never rewrite it.
import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED = [/^https:\/\/(www\.)?sonvoramusic\.com$/, /^https:\/\/sonvora\.vercel\.app$/, /^https:\/\/sonvora-[a-z0-9-]+\.vercel\.app$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];
const LIMITS = { play: { n: 240, minutes: 60 }, download: { n: 40, minutes: 60 }, visit: { n: 120, minutes: 60 }, out: { n: 120, minutes: 60 }, cinevora: { n: 240, minutes: 60 }, licence: { n: 60, minutes: 60 } };
const STAGES = ["seen", "click"] as const, PLACES = ["download", "highlight", "page", "menu"] as const;
const TARGETS = ["instagram", "tiktok", "youtube", "spotify", "website", "cinevora"] as const;
// SONVORA Usage Rights: the same keys as rights.js. A use is licensed only if the artist ticked it.
// The five added in 20261208140000_usage_rights.sql read as not allowed until that update is applied.
const USES = {
  online_video: "allow_online_video", film: "allow_film", games: "allow_games", monetized: "allow_monetized",
  commercial: "allow_commercial", ai_assisted: "allow_ai_assisted", ai_visuals: "allow_ai_visuals", modifications: "allow_modifications",
} as const;
type Use = keyof typeof USES;
const USE_WORDS: Record<Use, string> = {
  online_video: "social media videos (YouTube, Instagram, TikTok)",
  film: "films and animations",
  games: "games and interactive work",
  monetized: "content that earns money for its creator",
  commercial: "advertising, brand campaigns and paid client work",
  ai_assisted: "AI-assisted production (editing, cutting and syncing to picture)",
  ai_visuals: "projects with AI-generated visuals",
  modifications: "remixes, speed changes and other changes to the audio",
};
// never licensed through SONVORA, whatever the artist ticks
const PROHIBITED = ["AI model training", "voice cloning", "redistributing the recording on its own"];
// the licence terms this function issues; credit to the artist and to SONVORA cannot be waived
const TERMS_VERSION = "sonvora-2026-12-draft";
// SONVORA's own accounts for the credit, set as function secrets; with none, the name is written plainly
const OURS: Record<string, string> = { instagram: Deno.env.get("SONVORA_INSTAGRAM") || "", youtube: Deno.env.get("SONVORA_YOUTUBE") || "", tiktok: Deno.env.get("SONVORA_TIKTOK") || "" };
const at = (v: unknown) => {
  const h = String(v || "").trim().replace(/^https?:\/\/(www\.)?(instagram|tiktok|youtube)\.com\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
  return /^[A-Za-z0-9._-]{1,40}$/.test(h) ? "@" + h : "";
};
// the credit for one platform: the artist's handle there, else their name; never a handle they did not give
function creditFor(platform: "instagram" | "youtube" | "tiktok", title: string, artist: string, id: string, p: Record<string, unknown> | null) {
  const h = at(p?.[platform]);
  return [`Music: ${title} \u2014 ${h || artist}`, `Music provided by ${at(OURS[platform]) || "SONVORA"}`, `#SONVORA #${id.replace(/[^A-Za-z0-9]/g, "").toUpperCase()}`].join("\n");
}

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

function cors(origin: string | null) {
  const ok = origin && ALLOWED.some((r) => r.test(origin));
  return {
    "Access-Control-Allow-Origin": ok ? origin! : "https://sonvora.vercel.app",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
    "Vary": "Origin",
  };
}
const reply = (origin: string | null, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });

async function hash(s: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(s));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
async function limited(bucket: string, n: number, minutes: number) {
  const since = new Date(Date.now() - minutes * 60000).toISOString();
  const { count } = await db.from("rate_limits").select("*", { count: "exact", head: true }).eq("bucket", bucket).gte("at", since);
  await db.from("rate_limits").insert({ bucket });
  return (count ?? 0) >= n;
}
const safeName = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "song";

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(origin) });
  if (req.method !== "POST") return reply(origin, 405, { error: "method" });
  if (origin && !ALLOWED.some((r) => r.test(origin))) return reply(origin, 403, { error: "origin" });

  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 2000) return reply(origin, 413, { error: "too_large" });
    body = JSON.parse(text);
  } catch {
    return reply(origin, 400, { error: "bad_json" });
  }
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const creatorToken = typeof body.creator === "string" && /^[a-f0-9-]{16,64}$/i.test(body.creator) ? body.creator : null;

  // CINEVORA's funnel: its own table, never an artist's PULSE event and never part of any ranking.
  // No identifier of the visitor is kept; "seen" is sent once per place per tab by the page.
  if (body.action === "cinevora") {
    const stage = (STAGES as readonly string[]).includes(body.stage as string) ? body.stage as string : null;
    const place = (PLACES as readonly string[]).includes(body.place as string) ? body.place as string : null;
    const tr = typeof body.track === "string" && /^[A-Z]{2,5}-[0-9]{1,8}$/.test(body.track) ? body.track : null;
    if (!stage || !place) return reply(origin, 400, { error: "bad_request" });
    if (await limited(`cinevora:${await hash(ip)}`, LIMITS.cinevora.n, LIMITS.cinevora.minutes)) return reply(origin, 429, { error: "rate_limited" });
    const { error: e } = await db.from("cinevora_funnel").insert({ stage, place, track_id: tr });
    if (e) return reply(origin, 500, { error: "server" });
    return reply(origin, 200, { ok: true });
  }

  // the handoff: CINEVORA checks a licence here instead of trusting the link it was given
  if (body.action === "licence") {
    const id = typeof body.licence === "string" && /^LIC-[A-Z0-9]{8}$/.test(body.licence) ? body.licence : null;
    if (!id) return reply(origin, 400, { error: "bad_request" });
    if (await limited(`licence:${await hash(ip)}`, LIMITS.licence.n, LIMITS.licence.minutes)) return reply(origin, 429, { error: "rate_limited" });
    const { data: ev } = await db.from("pulse_events").select("track_id, at, payload").eq("dedupe_key", id).eq("type", "download").maybeSingle();
    if (!ev || !ev.track_id) return reply(origin, 404, { error: "not_found" });
    const { data: t } = await db.from("tracks").select("id, owner, title, bpm, duration_sec, file_path, status").eq("id", ev.track_id).maybeSingle();
    if (!t || t.status !== "live") return reply(origin, 410, { error: "not_live" });
    const { data: p } = await db.from("profiles").select("artist_name, display_name, slug, instagram, tiktok, youtube").eq("id", t.owner).maybeSingle();
    const { data: s } = await db.storage.from("recordings").createSignedUrl(t.file_path, 600);
    const name = p?.artist_name || p?.display_name || "the artist";
    // the credits CINEVORA writes into every export that uses this song
    const credits = { instagram: creditFor("instagram", t.title, name, t.id, p), youtube: creditFor("youtube", t.title, name, t.id, p), tiktok: creditFor("tiktok", t.title, name, t.id, p) };
    if (!s) return reply(origin, 500, { error: "server" });
    const terms = (ev.payload as { terms?: unknown })?.terms ?? null;
    return reply(origin, 200, {
      licence: id, issued_at: ev.at, track: t.id, title: t.title, artist: p?.artist_name || p?.display_name || null,
      artist_page: p?.slug ? `https://sonvora.vercel.app/artist.html?a=${p.slug}` : null,
      bpm: t.bpm, duration_sec: t.duration_sec, terms, credits, attribution_required: true, url: s.signedUrl, expires_in: 600,
    });
  }

  // profile visits and clicks out: counted against a public artist, never anything private
  if (body.action === "visit" || body.action === "out") {
    const action = body.action;
    const slug = typeof body.artist === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(body.artist) && body.artist.length <= 60 ? body.artist : null;
    const target = action === "out" ? (TARGETS as readonly string[]).includes(body.target as string) ? body.target as string : null : null;
    if (!slug || (action === "out" && !target)) return reply(origin, 400, { error: "bad_request" });
    if (await limited(`${action}:${await hash(ip)}`, LIMITS[action].n, LIMITS[action].minutes)) return reply(origin, 429, { error: "rate_limited" });
    const { data: a } = await db.from("profiles").select("id, slug").eq("slug", slug).maybeSingle();
    if (!a) return reply(origin, 404, { error: "not_found" });
    const { count: live } = await db.from("tracks").select("id", { count: "exact", head: true }).eq("owner", a.id).eq("status", "live");
    if (!live) return reply(origin, 404, { error: "not_found" });
    // no visitor identifier is kept: the page sends a visit once per tab session, and the rate limit
    // (a keyed hash of the connection address, deleted within 24 hours) stops floods
    const { error: e } = await db.from("pulse_events").insert({
      artist_id: a.id, type: action === "visit" ? "visit" : "referral",
      payload: action === "visit" ? {} : { target },
    });
    if (e) return reply(origin, 500, { error: "server" });
    return reply(origin, 200, { ok: true });
  }

  const track = typeof body.track === "string" && /^[A-Z]{2,5}-[0-9]{1,8}$/.test(body.track) ? body.track : null;
  const action = body.action === "play" || body.action === "download" ? body.action : null;
  if (!track || !action) return reply(origin, 400, { error: "bad_request" });

  const lim = LIMITS[action];
  if (await limited(`${action}:${await hash(ip)}`, lim.n, lim.minutes)) return reply(origin, 429, { error: "rate_limited" });

  // the song, read with the server's key, and only if it is live at this moment
  const { data: t, error } = await db.from("tracks")
    // every column, so permissions added later are read without changing this line
    .select("*")
    .eq("id", track).eq("status", "live").maybeSingle();
  if (error) return reply(origin, 500, { error: "server" });
  if (!t) return reply(origin, 404, { error: "not_live" });

  if (action === "play") {
    const { data: s, error: e } = await db.storage.from("recordings").createSignedUrl(t.file_path, 900);
    if (e || !s) return reply(origin, 500, { error: "server" });
    return reply(origin, 200, { url: s.signedUrl, expires_in: 900 });
  }

  // download: every use asked for must be one the artist ticked
  const asked = Array.isArray(body.uses) ? [...new Set(body.uses.filter((u): u is Use => typeof u === "string" && u in USES))] : [];
  if (!asked.length) return reply(origin, 422, { error: "no_uses" });
  const refused = asked.filter((u) => !t[USES[u]]);
  if (refused.length) return reply(origin, 403, { error: "use_not_allowed", refused });

  const { data: p } = await db.from("profiles").select("artist_name, display_name, slug, instagram, tiktok, youtube").eq("id", t.owner).maybeSingle();
  const artist = p?.artist_name || p?.display_name || "the artist";
  const credits = {
    instagram: creditFor("instagram", t.title, artist, t.id, p),
    youtube: creditFor("youtube", t.title, artist, t.id, p),
    tiktok: creditFor("tiktok", t.title, artist, t.id, p),
  };
  const credit = credits.instagram;
  const licenseId = "LIC-" + crypto.randomUUID().slice(0, 8).toUpperCase();
  const issuedAt = new Date().toISOString();
  // the exact terms given, kept with the download: later changes by the artist never rewrite them
  const terms = { version: TERMS_VERSION, uses: asked, prohibited: PROHIBITED, attribution: { artist: true, sonvora: true }, attribution_required: true };

  // an anonymous creator: a random token the browser keeps, stored only as a keyed hash
  const creatorId = creatorToken ? await hash("creator:" + creatorToken) : null;

  const { error: evErr } = await db.from("pulse_events").insert({
    artist_id: t.owner, track_id: t.id, type: "download", at: issuedAt,
    payload: { licenseId, creatorId, uses: asked, terms },
    dedupe_key: licenseId,
  });
  if (evErr) return reply(origin, 500, { error: "server" });

  const ext = (t.file_path.split(".").pop() || "audio").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5);
  const { data: s, error: e } = await db.storage.from("recordings").createSignedUrl(t.file_path, 600, { download: `${safeName(artist)} - ${safeName(t.title)}.${ext}` });
  if (e || !s) return reply(origin, 500, { error: "server" });

  return reply(origin, 200, {
    url: s.signedUrl, expires_in: 600,
    license: {
      id: licenseId, issued_at: issuedAt, track: t.id, title: t.title, artist, artist_page: p?.slug ? `https://sonvora.vercel.app/artist.html?a=${p.slug}` : null,
      uses: asked.map((u) => USE_WORDS[u]), use_keys: asked, prohibited: PROHIBITED, terms_version: TERMS_VERSION,
      attribution_required: true, credit, credits, handles: { instagram: at(p?.instagram), youtube: at(p?.youtube), tiktok: at(p?.tiktok) },
    },
  });
});
