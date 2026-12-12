// VERISOUND public API gateway. Customers call it with an API key; it checks the key, holds credit,
// passes audio to the VERISOUND engine (live keys, only once commercial access is switched on) and
// settles the charge when the engine finishes. Test keys never reach the engine and never analyze audio.
//
// Every database step is a vs_* function in 20261212100000_verisound_platform.sql; this file holds no
// money logic of its own. Deps are passed in so the tests can run it against a local database.

export type Deps = {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<unknown>;
  engineFetch: (path: string, init: RequestInit) => Promise<Response>; // to VERISOUND_URL
  engineConfigured: boolean;
  hmac: (s: string) => Promise<string>; // keyed hash for client addresses
  sweepSecret: string | null;
  allowedOrigins: RegExp[];
  log?: (...a: unknown[]) => void;
};

const SANDBOX_NOTICE =
  "Test-mode key: this audio was not analyzed. The response shows the format a live analysis returns; no field in it is a finding about your audio.";
const LIMITATIONS = [
  "VERISOUND reports evidence, not a verdict. Authorship status is always unverified.",
  "No accuracy figure has been published yet; see the research page for what has and has not been measured.",
];

const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...extra } });
const problem = (status: number, code: string, message: string, extra: Record<string, unknown> = {}, headers: Record<string, string> = {}) =>
  json(status, { error: { code, message, ...extra } }, headers);

const MESSAGES: Record<string, string> = {
  invalid_key: "The API key is missing, wrong, revoked or expired.",
  organization_suspended: "This organization is suspended. Contact SONVORA.",
  missing_scope: "This key does not have the permission this call needs.",
  rate_limited: "Too many requests for this key this minute.",
  live_access_disabled: "Live analysis is not open yet. VERISOUND is in research and development; use a test key to build your integration.",
  empty_audio: "Send the audio file as the request body.",
  audio_too_large: "The audio file is larger than the limit.",
  unknown_endpoint: "Unknown endpoint.",
  key_spending_limit: "This key has reached its monthly spending limit.",
  organization_spending_limit: "This organization has reached its monthly spending limit.",
  insufficient_credits: "Not enough credit for this request. Add credit in the console.",
  idempotency_key_reused: "This Idempotency-Key was already used with different audio.",
  idempotency_conflict: "A request with this Idempotency-Key is in progress.",
};

async function sha256Hex(bytes: Uint8Array<ArrayBuffer>) {
  const d = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function bearer(req: Request) {
  const h = req.headers.get("authorization") || "";
  const m = h.match(/^Bearer\s+(vs_(?:test|live)_[A-Za-z0-9]{20,80})$/);
  return m ? m[1] : null;
}

async function readBody(req: Request, max: number): Promise<Uint8Array<ArrayBuffer> | "too_large"> {
  const len = Number(req.headers.get("content-length") || "0");
  if (len > max) return "too_large";
  const reader = req.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) { await reader.cancel(); return "too_large"; }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.byteLength; }
  return out;
}

// What a customer sees for one request. The engine's job id stays private.
function present(r: Record<string, unknown>) {
  const { engine_job_id: _hidden, ...rest } = r;
  return rest;
}

export function createHandler(deps: Deps) {
  const log = deps.log ?? (() => {});

  async function auth(req: Request, scope: string) {
    const key = bearer(req);
    if (!key) return { error: problem(401, "invalid_key", MESSAGES.invalid_key) };
    const a = await deps.rpc("vs_gateway_auth", { p_key_sha256: await sha256Hex(new TextEncoder().encode(key)), p_scope: scope }) as Record<string, unknown>;
    if (a.error) return { error: fromDb(a) };
    return { org: a.org_id as string, mode: a.mode as "test" | "live", keyId: a.key_id as string };
  }

  function fromDb(a: Record<string, unknown>) {
    const code = String(a.error);
    const headers: Record<string, string> = code === "rate_limited" ? { "Retry-After": String(a.retry_after ?? 60) } : {};
    const extra: Record<string, unknown> = {};
    if (a.needed_micros) extra.needed_usd = Number(a.needed_micros) / 1e6;
    if (a.scope) extra.scope = a.scope;
    return problem(Number(a.status) || 400, code, MESSAGES[code] ?? code, extra, headers);
  }

  // Ask the engine where a live job stands and settle it when it is finished.
  async function refresh(org: string, row: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (row.mode !== "live" || !["queued", "running"].includes(String(row.status)) || !row.engine_job_id) return row;
    const id = String(row.engine_job_id);
    let job: Record<string, unknown>;
    try {
      const r = await deps.engineFetch(`/v1/jobs/${encodeURIComponent(id)}`, { method: "GET" });
      if (r.status === 404) {
        await deps.rpc("vs_gateway_settle", { p_request: row.id, p_ok: false, p_seconds: null, p_result: null, p_error: "The engine no longer has this job.", p_http: 502 });
        return await deps.rpc("vs_gateway_get", { p_org: org, p_request: row.id }) as Record<string, unknown>;
      }
      if (!r.ok) return row; // engine busy or down: the request stays open and its credit stays held
      job = await r.json();
    } catch (e) {
      log("engine unreachable", String(e));
      return row;
    }
    const state = String(job.state);
    if (state === "running") await deps.rpc("vs_gateway_mark_running", { p_request: row.id });
    if (state === "completed") {
      const rr = await deps.engineFetch(`/v1/reports/${encodeURIComponent(id)}`, { method: "GET" });
      if (!rr.ok) return row;
      const report = await rr.json() as Record<string, unknown>;
      const audio = (report.report as Record<string, unknown> | undefined)?.audio ?? report.audio;
      const seconds = Number((audio as Record<string, unknown> | undefined)?.duration_seconds);
      await deps.rpc("vs_gateway_settle", {
        p_request: row.id, p_ok: true, p_seconds: Number.isFinite(seconds) ? seconds : null,
        p_result: { ...report, authorship_status: "unverified", limitations: LIMITATIONS }, p_error: null, p_http: 200,
      });
    } else if (["failed", "deleted", "expired", "dead_letter"].includes(state)) {
      await deps.rpc("vs_gateway_settle", { p_request: row.id, p_ok: false, p_seconds: null, p_result: null, p_error: `Analysis did not finish (${state}).`, p_http: 502 });
    }
    return await deps.rpc("vs_gateway_get", { p_org: org, p_request: row.id }) as Record<string, unknown>;
  }

  async function createAnalysis(req: Request) {
    const key = bearer(req);
    if (!key) return problem(401, "invalid_key", MESSAGES.invalid_key);
    const settings = await deps.rpc("vs_public_settings", {}) as Record<string, number>;
    const body = await readBody(req, settings.max_audio_bytes);
    if (body === "too_large") return problem(413, "audio_too_large", MESSAGES.audio_too_large, { max_bytes: settings.max_audio_bytes });
    const idem = req.headers.get("idempotency-key");
    if (idem !== null && !/^[\x21-\x7e]{1,100}$/.test(idem)) return problem(400, "bad_idempotency_key", "Idempotency-Key must be 1 to 100 visible characters.");
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
    const r = await deps.rpc("vs_gateway_reserve", {
      p_key_sha256: await sha256Hex(new TextEncoder().encode(key)), p_endpoint: "analysis.standard", p_idempotency_key: idem,
      p_audio_sha256: body.byteLength ? await sha256Hex(body) : null, p_audio_bytes: body.byteLength, p_ip_hash: ip ? await deps.hmac(ip) : null,
    }) as Record<string, unknown>;
    if (r.error) return fromDb(r);
    const requestId = String(r.request_id);
    const org = String(r.org_id);
    if (r.replayed) {
      const row = await refresh(org, await deps.rpc("vs_gateway_get", { p_org: org, p_request: requestId }) as Record<string, unknown>);
      return json(row.status === "succeeded" || row.status === "failed" ? 200 : 202, present(row), { "Idempotent-Replayed": "true" });
    }

    if (r.mode === "test") {
      // Sandbox: no engine, no analysis. Charged from test credit at the base price, so the whole
      // billing path can be tried before launch.
      await deps.rpc("vs_gateway_settle", {
        p_request: requestId, p_ok: true, p_seconds: null, p_http: 200, p_error: null,
        p_result: { sandbox: true, notice: SANDBOX_NOTICE, authorship_status: "unverified", outcome: "not_analyzed", evidence: [], limitations: LIMITATIONS },
      });
      return json(200, present(await deps.rpc("vs_gateway_get", { p_org: org, p_request: requestId }) as Record<string, unknown>));
    }

    // Live (reached only when public_api_enabled and engine_approved are both true in the database).
    if (!deps.engineConfigured) {
      await deps.rpc("vs_gateway_settle", { p_request: requestId, p_ok: false, p_seconds: null, p_result: null, p_error: "Engine not connected.", p_http: 503 });
      return problem(503, "engine_unavailable", "The analysis engine is not connected. No credit was used.");
    }
    let res: Response;
    try {
      res = await deps.engineFetch("/v1/jobs?mode=screen", { method: "POST", body, headers: { "Content-Type": "application/octet-stream" } });
    } catch (e) {
      log("engine unreachable", String(e));
      await deps.rpc("vs_gateway_settle", { p_request: requestId, p_ok: false, p_seconds: null, p_result: null, p_error: "Engine unreachable.", p_http: 503 });
      return problem(503, "engine_unavailable", "The analysis engine did not answer. No credit was used.");
    }
    if (res.status === 422 || res.status === 413) {
      const detail = await res.json().catch(() => ({})) as Record<string, unknown>;
      await deps.rpc("vs_gateway_settle", { p_request: requestId, p_ok: false, p_seconds: null, p_result: null, p_error: String(detail.detail ?? "Unreadable audio."), p_http: 422 });
      return problem(422, "unreadable_audio", String(detail.detail ?? "The engine could not read this audio. No credit was used."));
    }
    if (!res.ok) {
      await deps.rpc("vs_gateway_settle", { p_request: requestId, p_ok: false, p_seconds: null, p_result: null, p_error: `Engine answered ${res.status}.`, p_http: 503 });
      return problem(503, "engine_unavailable", "The analysis engine is busy or unavailable. No credit was used.");
    }
    const job = await res.json() as Record<string, unknown>;
    await deps.rpc("vs_gateway_attach", { p_request: requestId, p_engine_job: String(job.job_id) });
    return json(202, present(await deps.rpc("vs_gateway_get", { p_org: org, p_request: requestId }) as Record<string, unknown>));
  }

  async function earlyAccess(req: Request, origin: string | null) {
    if (origin && !deps.allowedOrigins.some((r) => r.test(origin))) return problem(403, "origin", "Not allowed from this site.");
    const text = await req.text();
    if (text.length > 4000) return problem(413, "too_large", "Too large.");
    let b: Record<string, unknown>;
    try { b = JSON.parse(text); } catch { return problem(400, "bad_json", "Send JSON."); }
    if (typeof b.website === "string" && b.website.trim()) return json(200, { status: "received" }); // bot trap
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (await deps.rpc("vs_gateway_ip_limited", { p_bucket: "early:" + await deps.hmac(ip), p_per_hour: 8 })) {
      return problem(429, "rate_limited", "Too many requests from this address. Try again later.");
    }
    const str = (v: unknown, n: number) => typeof v === "string" ? v.slice(0, n) : null;
    try {
      await deps.rpc("vs_request_access", {
        p_email: str(b.email, 200), p_company: str(b.company, 120), p_kind: str(b.kind, 20),
        p_use_case: str(b.use_case, 1000), p_consent: b.consent === true,
      });
    } catch (e) {
      const m = String((e as Error).message || e);
      return problem(422, "invalid", /consent/.test(m) ? "Tick the box to agree to be contacted." : "Enter a valid email address.");
    }
    return json(200, { status: "received" });
  }

  async function status() {
    const s = await deps.rpc("vs_public_settings", {}) as Record<string, unknown>;
    let engine = "not_connected";
    if (deps.engineConfigured) {
      try {
        const r = await deps.engineFetch("/health", { method: "GET", signal: AbortSignal.timeout(4000) });
        engine = r.ok ? "reachable" : "unreachable";
      } catch { engine = "unreachable"; }
    }
    return json(200, {
      object: "status", checked_at: new Date().toISOString(), gateway: "operational", engine,
      live_analysis: s.public_api_enabled && s.engine_approved ? "open" : "closed",
      sandbox: "open", payments: s.live_payments_enabled ? "live" : "test_mode",
    });
  }

  async function sweep(req: Request) {
    if (!deps.sweepSecret || req.headers.get("x-sweep-secret") !== deps.sweepSecret) return problem(404, "not_found", "Not found.");
    const open = await deps.rpc("vs_gateway_open", { p_seconds: 30 }) as Record<string, unknown>[];
    let settled = 0, released = 0;
    for (const row of open) {
      if (row.status === "reserved" && Date.now() - Date.parse(String(row.created_at)) > 15 * 60_000) {
        // the gateway stopped between holding credit and reaching the engine: give the credit back
        await deps.rpc("vs_gateway_settle", { p_request: row.id, p_ok: false, p_seconds: null, p_result: null, p_error: "Interrupted before analysis.", p_http: 500 });
        released++;
      } else if (row.status === "queued" || row.status === "running") {
        const full = await deps.rpc("vs_gateway_get", { p_org: row.org_id, p_request: row.id }) as Record<string, unknown>;
        const after = await refresh(String(row.org_id), full);
        if (after.status !== full.status) settled++;
      }
    }
    return json(200, { checked: open.length, settled, released });
  }

  return async function handle(req: Request): Promise<Response> {
    const url = new URL(req.url);
    // the path after the function's name (Supabase) or after /api/verisound (the site's rewrite)
    const path = url.pathname.replace(/^.*?\/(?:verisound-api|api\/verisound)(?=\/|$)/, "") || "/";
    const origin = req.headers.get("origin");
    const corsOrigin = origin && deps.allowedOrigins.some((r) => r.test(origin)) ? origin : "*";
    const cors = {
      "Access-Control-Allow-Origin": corsOrigin,
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "authorization, content-type, idempotency-key",
      "Access-Control-Expose-Headers": "Retry-After, Idempotent-Replayed",
      "Vary": "Origin",
    };
    const withCors = (r: Response) => { for (const [k, v] of Object.entries(cors)) r.headers.set(k, v); return r; };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    try {
      let m: RegExpMatchArray | null;
      if (path === "/v1/status" && req.method === "GET") return withCors(await status());
      if (path === "/v1/early-access" && req.method === "POST") return withCors(await earlyAccess(req, origin));
      if (path === "/internal/sweep" && req.method === "POST") return await sweep(req);
      if (path === "/v1/analyses" && req.method === "POST") return withCors(await createAnalysis(req));
      if (path === "/v1/analyses" && req.method === "GET") {
        const a = await auth(req, "analyses:read"); if (a.error) return withCors(a.error);
        const limit = Number(url.searchParams.get("limit") || "20");
        const before = url.searchParams.get("before");
        const rows = await deps.rpc("vs_gateway_list", { p_org: a.org, p_mode: a.mode, p_limit: limit, p_before: before && !isNaN(Date.parse(before)) ? before : null }) as Record<string, unknown>[];
        return withCors(json(200, { object: "list", data: rows.map(present) }));
      }
      if ((m = path.match(/^\/v1\/analyses\/([0-9a-f-]{36})$/))) {
        if (req.method === "GET") {
          const a = await auth(req, "analyses:read"); if (a.error) return withCors(a.error);
          const row = await deps.rpc("vs_gateway_get", { p_org: a.org, p_request: m[1] }) as Record<string, unknown> | null;
          if (!row) return withCors(problem(404, "not_found", "No analysis with this id for your organization."));
          return withCors(json(200, present(await refresh(a.org, row))));
        }
        if (req.method === "DELETE") {
          const a = await auth(req, "analyses:delete"); if (a.error) return withCors(a.error);
          const f = await deps.rpc("vs_gateway_forget", { p_org: a.org, p_request: m[1] }) as Record<string, unknown> | null;
          if (!f) return withCors(problem(404, "not_found", "No analysis with this id for your organization."));
          let engine_deleted: boolean | null = null;
          if (f.mode === "live" && f.engine_job_id && deps.engineConfigured) {
            try { engine_deleted = (await deps.engineFetch(`/v1/jobs/${encodeURIComponent(String(f.engine_job_id))}`, { method: "DELETE" })).ok; } catch { engine_deleted = false; }
          }
          return withCors(json(200, { id: m[1], deleted: true, engine_copy_deleted: engine_deleted }));
        }
      }
      if (path === "/v1/balance" && req.method === "GET") {
        const a = await auth(req, "usage:read"); if (a.error) return withCors(a.error);
        return withCors(json(200, await deps.rpc("vs_gateway_balance", { p_org: a.org, p_mode: a.mode })));
      }
      if (path === "/v1/usage" && req.method === "GET") {
        const a = await auth(req, "usage:read"); if (a.error) return withCors(a.error);
        return withCors(json(200, await deps.rpc("vs_gateway_usage", { p_org: a.org, p_mode: a.mode, p_days: Number(url.searchParams.get("days") || "30") })));
      }
      return withCors(problem(404, "not_found", "No such endpoint. See https://sonvoramusic.com/technology/verisound/docs"));
    } catch (e) {
      log("gateway error", String(e));
      return withCors(problem(500, "internal", "Something went wrong on our side. If credit was held for this request, it is returned automatically."));
    }
  };
}
