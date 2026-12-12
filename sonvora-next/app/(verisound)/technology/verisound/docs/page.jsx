import Frame from '@/components/verisound/Frame';
import CodeTabs from '@/components/verisound/CodeTabs';
import { meta } from '@/components/verisound/meta';
import { BASE, PUBLIC_API } from '@/components/verisound/lib';
export { viewport } from '@/components/verisound/meta';

export const metadata = meta('Documentation', 'The VERISOUND API: authentication, analyses, idempotency, credit, usage and errors, with Python, JavaScript and cURL examples.', '/docs');

const SUBMIT = {
  Python: `import requests, uuid

API = "${PUBLIC_API}"
KEY = "vs_test_..."  # from the console; test keys never use real credit

with open("song.wav", "rb") as audio:
    r = requests.post(
        f"{API}/analyses",
        headers={
            "Authorization": f"Bearer {KEY}",
            "Content-Type": "application/octet-stream",
            "Idempotency-Key": str(uuid.uuid4()),  # resend the same key to retry safely
        },
        data=audio,
        timeout=60,
    )
r.raise_for_status()
analysis = r.json()
print(analysis["id"], analysis["status"])`,
  JavaScript: `import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";

const API = "${PUBLIC_API}";
const KEY = process.env.VERISOUND_KEY; // vs_test_... or vs_live_...

const res = await fetch(\`\${API}/analyses\`, {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${KEY}\`,
    "Content-Type": "application/octet-stream",
    "Idempotency-Key": randomUUID(),
  },
  body: await readFile("song.wav"),
});
if (!res.ok) throw new Error((await res.json()).error.message);
const analysis = await res.json();
console.log(analysis.id, analysis.status);`,
  cURL: `curl -X POST "${PUBLIC_API}/analyses" \\
  -H "Authorization: Bearer $VERISOUND_KEY" \\
  -H "Content-Type: application/octet-stream" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  --data-binary @song.wav`,
};

const POLL = {
  Python: `import time

while analysis["status"] in ("queued", "running"):
    time.sleep(2)
    analysis = requests.get(
        f"{API}/analyses/{analysis['id']}",
        headers={"Authorization": f"Bearer {KEY}"},
        timeout=30,
    ).json()

print(analysis["status"], analysis["cost"]["charged_usd"])
print(analysis["result"]["authorship_status"])  # always "unverified"`,
  JavaScript: `while (["queued", "running"].includes(analysis.status)) {
  await new Promise((r) => setTimeout(r, 2000));
  const r = await fetch(\`\${API}/analyses/\${analysis.id}\`, {
    headers: { Authorization: \`Bearer \${KEY}\` },
  });
  analysis = await r.json();
}
console.log(analysis.status, analysis.cost.charged_usd);
console.log(analysis.result.authorship_status); // always "unverified"`,
  cURL: `curl "${PUBLIC_API}/analyses/ANALYSIS_ID" \\
  -H "Authorization: Bearer $VERISOUND_KEY"`,
};

const OTHER = {
  Python: `h = {"Authorization": f"Bearer {KEY}"}
requests.get(f"{API}/analyses?limit=20", headers=h).json()        # your recent analyses
requests.delete(f"{API}/analyses/{analysis_id}", headers=h).json() # delete a stored result
requests.get(f"{API}/balance", headers=h).json()                  # needs usage:read
requests.get(f"{API}/usage?days=30", headers=h).json()            # needs usage:read`,
  JavaScript: `const h = { Authorization: \`Bearer \${KEY}\` };
await (await fetch(\`\${API}/analyses?limit=20\`, { headers: h })).json();
await (await fetch(\`\${API}/analyses/\${id}\`, { method: "DELETE", headers: h })).json();
await (await fetch(\`\${API}/balance\`, { headers: h })).json();
await (await fetch(\`\${API}/usage?days=30\`, { headers: h })).json();`,
  cURL: `curl "${PUBLIC_API}/analyses?limit=20" -H "Authorization: Bearer $VERISOUND_KEY"
curl -X DELETE "${PUBLIC_API}/analyses/ANALYSIS_ID" -H "Authorization: Bearer $VERISOUND_KEY"
curl "${PUBLIC_API}/balance" -H "Authorization: Bearer $VERISOUND_KEY"
curl "${PUBLIC_API}/usage?days=30" -H "Authorization: Bearer $VERISOUND_KEY"`,
};

const RESPONSE = `{
  "id": "3f1c2a8e-…",
  "object": "analysis",
  "mode": "test",
  "endpoint": "analysis.standard",
  "status": "succeeded",
  "created_at": "…",
  "finished_at": "…",
  "idempotency_key": "…",
  "audio": { "sha256": "…", "bytes": 4812933, "seconds": null },
  "cost": { "reserved_usd": 0.1, "charged_usd": 0.05 },
  "result": {
    "sandbox": true,
    "notice": "Test-mode key: this audio was not analyzed. …",
    "outcome": "not_analyzed",
    "authorship_status": "unverified",
    "evidence": [],
    "limitations": ["VERISOUND reports evidence, not a verdict. …"]
  },
  "result_deleted": false,
  "error": null
}`;

const ERRORS = [
  ['400', 'bad_idempotency_key', 'Idempotency-Key must be 1 to 100 visible characters.'],
  ['401', 'invalid_key', 'The key is missing, wrong, revoked or past its rotation grace period.'],
  ['402', 'insufficient_credits', 'Not enough credit for the hold. Add credit in the console.'],
  ['402', 'key_spending_limit', 'This key reached its monthly spending limit.'],
  ['402', 'organization_spending_limit', 'The organization reached its monthly spending limit.'],
  ['403', 'missing_scope', 'The key lacks the permission this call needs.'],
  ['403', 'live_access_disabled', 'Live analysis is not open yet. Use a test key.'],
  ['403', 'organization_suspended', 'The organization is suspended.'],
  ['404', 'not_found', 'No analysis with this id in your organization.'],
  ['409', 'idempotency_key_reused', 'This Idempotency-Key was used with different audio.'],
  ['409', 'idempotency_conflict', 'A request with this Idempotency-Key is still in progress.'],
  ['413', 'audio_too_large', 'The file is over the size limit (max_bytes in the error).'],
  ['422', 'empty_audio', 'The request body was empty.'],
  ['422', 'unreadable_audio', 'The engine could not decode the audio. No credit used.'],
  ['429', 'rate_limited', 'Too many requests for this key this minute. Retry-After says when to retry.'],
  ['503', 'engine_unavailable', 'The engine is not connected or busy. No credit used.'],
];

const TOC = [['start', 'Getting started'], ['auth', 'Keys and modes'], ['analyze', 'Analyze audio'], ['results', 'Results'], ['credit', 'Credit and holds'], ['idempotency', 'Idempotency'], ['other', 'Other endpoints'], ['errors', 'Errors'], ['limits', 'Limits and data']];

export default function Page() {
  return (
    <Frame current="docs" wide>
      <div className="vs-docs">
        <nav className="vs-toc" aria-label="On this page">
          {TOC.map(([id, t]) => <a key={id} href={'#' + id}>{t}</a>)}
        </nav>
        <article style={{ minWidth: 0 }}>
          <section className="vs-page-head" id="start">
            <span className="vs-tag warn" style={{ justifySelf: 'start' }}><span className="vs-dot" aria-hidden="true" />Live analysis is not open yet</span>
            <h1>VERISOUND API</h1>
            <p>Send audio, get a structured report. You can build and test a whole integration today with a test key; live keys start working when CORE is trained, independently evaluated and approved.</p>
          </section>
          <section className="vs-section">
            <dl className="vs-rows">
              <div className="vs-row"><dt>Base address</dt><dd><code className="vs-inline">{PUBLIC_API}</code></dd></div>
              <div className="vs-row"><dt>Authentication</dt><dd><code className="vs-inline">Authorization: Bearer vs_test_…</code></dd></div>
              <div className="vs-row"><dt>Request body</dt><dd>The audio file itself, as raw bytes. WAV, FLAC, MP3 and AAC in MP4 are the formats the engine recognizes.</dd></div>
              <div className="vs-row"><dt>Format</dt><dd>JSON responses. Errors are <code className="vs-inline">{'{"error": {"code", "message"}}'}</code>.</dd></div>
            </dl>
          </section>

          <section className="vs-section vs-prose" id="auth">
            <h2 className="vs-h2">Keys and modes</h2>
            <p>Create keys in the <a href={`${BASE}/console?tab=keys`}>console</a>. A key is shown once; SONVORA keeps only a fingerprint of it. Each key belongs to one organization and one mode.</p>
            <ul>
              <li><code className="vs-inline">vs_test_…</code> test keys draw from test credit (every organization starts with 10 trial analyses of it) and never send audio to the engine. They return the real response format with <code className="vs-inline">"sandbox": true</code> and <code className="vs-inline">"outcome": "not_analyzed"</code>. Nothing in a test response is a finding about your audio.</li>
              <li><code className="vs-inline">vs_live_…</code> live keys run the engine and draw from paid credit. They are refused with <code className="vs-inline">live_access_disabled</code> until live access opens.</li>
            </ul>
            <p>Scopes limit what a key can do: <code className="vs-inline">analyses:write</code>, <code className="vs-inline">analyses:read</code>, <code className="vs-inline">analyses:delete</code> and <code className="vs-inline">usage:read</code>. Rotating a key gives you a new one and keeps the old one working for a grace period you choose, so you can swap it without downtime. Revoking stops it at once.</p>
          </section>

          <section className="vs-section" id="analyze">
            <h2 className="vs-h2">Analyze audio</h2>
            <p className="vs-quiet" style={{ maxWidth: '66ch' }}><code className="vs-inline">POST /analyses</code> with the file as the body. A test key answers at once with <code className="vs-inline">200</code>. A live key answers <code className="vs-inline">202</code> with status <code className="vs-inline">queued</code>; ask for the analysis until it finishes.</p>
            <CodeTabs examples={SUBMIT} label="Submit audio" />
            <CodeTabs examples={POLL} label="Wait for the result" />
          </section>

          <section className="vs-section" id="results">
            <h2 className="vs-h2">Results</h2>
            <p className="vs-quiet" style={{ maxWidth: '66ch' }}>Status moves from <code className="vs-inline">queued</code> to <code className="vs-inline">running</code> to <code className="vs-inline">succeeded</code> or <code className="vs-inline">failed</code>. A result always carries <code className="vs-inline">"authorship_status": "unverified"</code> and its limitations. VERISOUND reports evidence; it never returns a score that claims whether a person made a recording. This is a test-mode response:</p>
            <div className="vs-code"><pre tabIndex={0}><code>{RESPONSE}</code></pre></div>
          </section>

          <section className="vs-section vs-prose" id="credit">
            <h2 className="vs-h2">Credit and holds</h2>
            <p>Before an analysis runs, the price of the longest allowed recording is held from your credit. When it finishes you pay for the measured duration and the rest comes back. If it fails, or the engine never received it, all of it comes back. The <code className="vs-inline">cost</code> object shows the hold and the charge. Your balance can never go below zero, and a request that cannot be paid for is refused before anything runs.</p>
          </section>

          <section className="vs-section vs-prose" id="idempotency">
            <h2 className="vs-h2">Idempotency</h2>
            <p>Send a unique <code className="vs-inline">Idempotency-Key</code> with every POST. If the network drops and you send the same request again with the same key, you get the first analysis back with the header <code className="vs-inline">Idempotent-Replayed: true</code>, and you are not charged twice. The same key with different audio is refused.</p>
          </section>

          <section className="vs-section" id="other">
            <h2 className="vs-h2">Other endpoints</h2>
            <table className="vs-table">
              <tbody>
                <tr><td><code className="vs-inline">GET /analyses</code></td><td>Your recent analyses, newest first. <code className="vs-inline">limit</code> up to 100, <code className="vs-inline">before</code> a timestamp.</td></tr>
                <tr><td><code className="vs-inline">GET /analyses/{'{id}'}</code></td><td>One analysis and its result.</td></tr>
                <tr><td><code className="vs-inline">DELETE /analyses/{'{id}'}</code></td><td>Delete the stored result. The record of the charge stays.</td></tr>
                <tr><td><code className="vs-inline">GET /balance</code></td><td>Available and held credit for the key's mode.</td></tr>
                <tr><td><code className="vs-inline">GET /usage</code></td><td>Requests and spend per day. <code className="vs-inline">days</code> up to 366.</td></tr>
                <tr><td><code className="vs-inline">GET /status</code></td><td>What is running. No key needed.</td></tr>
              </tbody>
            </table>
            <CodeTabs examples={OTHER} label="Other calls" />
          </section>

          <section className="vs-section" id="errors">
            <h2 className="vs-h2">Errors</h2>
            <div className="vs-scroll">
              <table className="vs-table">
                <thead><tr><th>HTTP</th><th>Code</th><th>Meaning</th></tr></thead>
                <tbody>{ERRORS.map(([h, c, m]) => <tr key={c}><td className="vs-num">{h}</td><td><code className="vs-inline">{c}</code></td><td>{m}</td></tr>)}</tbody>
              </table>
            </div>
          </section>

          <section className="vs-section vs-prose" id="limits">
            <h2 className="vs-h2">Limits and data</h2>
            <ul>
              <li>Audio up to 100 MB and 10 minutes per request (proposed limits).</li>
              <li>60 requests a minute per key by default; you can lower it per key.</li>
              <li>Stored results are deleted after your organization's retention period (7 days unless you change it), or at once when you delete them. The gateway keeps only a fingerprint of the audio. The engine holds the file in quarantine while the job exists (seven days at most by default) and deletes it when you delete the result.</li>
              <li>Keys are stored only as fingerprints. Organizations never see each other's requests or results.</li>
            </ul>
          </section>
        </article>
      </div>
    </Frame>
  );
}
