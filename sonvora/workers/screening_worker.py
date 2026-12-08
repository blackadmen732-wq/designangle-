#!/usr/bin/env python3
"""
SONVORA screening worker: takes queued submissions and sends each recording to VERISOUND.

  python3 sonvora/workers/screening_worker.py            # run until stopped
  python3 sonvora/workers/screening_worker.py --once     # one job, then exit
  python3 sonvora/workers/screening_worker.py --drain    # every waiting job, then exit (the scheduled GitHub job)
  python3 sonvora/workers/screening_worker.py --pending  # print how many songs wait, and how many failed; touch nothing

Runs on a machine you control, never in a browser. Needs, from the environment:
  SUPABASE_URL                 https://<project>.supabase.co
  SUPABASE_SERVICE_ROLE_KEY    server-only key; never put it in the website
  VERISOUND_URL                where the VERISOUND API listens, e.g. http://127.0.0.1:8000
  VERISOUND_API_TOKEN          the token VERISOUND was started with

What it promises (VERISOUND's own rules, AGENTS.md):
  - A song is never rejected here. A finished screening sends it to a person (status in_review).
  - No fabricated score: if VERISOUND cannot screen (not configured, unreadable audio, down),
    the job says so and the song waits; the artist sees "paused", not a verdict.
  - The file is checked against the hash recorded at upload before it is sent.
  - The private report goes to screening_jobs.report, which artists cannot read.

Standard library only.
"""
import argparse
import hashlib
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

MAX_ATTEMPTS = 3


def env(name):
    value = os.environ.get(name, "").strip()
    if not value:
        sys.exit(f"Set {name} first.")
    return value


class Supabase:
    def __init__(self, url, key):
        self.url, self.key = url.rstrip("/"), key

    def _req(self, method, path, body=None, headers=None, raw=False, timeout=60):
        h = {"apikey": self.key, "Authorization": f"Bearer {self.key}"}
        if body is not None and not raw:
            body = json.dumps(body).encode()
            h["Content-Type"] = "application/json"
        h.update(headers or {})
        req = urllib.request.Request(self.url + path, data=body, method=method, headers=h)
        with urllib.request.urlopen(req, timeout=timeout) as r:
            data = r.read()
            return data if raw else (json.loads(data) if data else None)

    def claim(self):
        rows = self._req("POST", "/rest/v1/rpc/claim_screening_job", {})
        return rows[0] if rows else None

    def count(self, status):
        rows = self._req("GET", f"/rest/v1/screening_jobs?status=eq.{status}&select=id&limit=1000")
        return len(rows or [])

    def patch(self, table, match, values):
        q = "&".join(f"{k}=eq.{urllib.parse.quote(str(v))}" for k, v in match.items())
        self._req("PATCH", f"/rest/v1/{table}?{q}", values, {"Prefer": "return=minimal"})

    def download(self, path):
        return self._req("GET", "/storage/v1/object/recordings/" + urllib.parse.quote(path), raw=True, timeout=300)


def screen(verisound_url, token, audio):
    req = urllib.request.Request(
        verisound_url.rstrip("/") + "/v1/screen", data=audio, method="POST",
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/octet-stream"},
    )
    try:
        with urllib.request.urlopen(req, timeout=900) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        try:
            detail = json.loads(e.read()).get("detail")
        except Exception:
            detail = None
        return e.code, {"detail": detail or e.reason}


def now():
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def work_one(db, verisound_url, token, log=print):
    job = db.claim()
    if not job:
        return False
    jid, tid, path = job["job_id"], job["track_id"], job["file_path"]
    log(f"job {jid}: {tid}")
    db.patch("tracks", {"id": tid}, {"status": "screening"})
    state = {"requeued": False}

    def give_back(reason, permanent=False):
        # keep the song waiting; retry later unless the problem will not fix itself
        attempts = job.get("attempts") or 1
        retry = not permanent and attempts < MAX_ATTEMPTS
        db.patch("screening_jobs", {"id": jid}, {
            "status": "queued" if retry else "failed", "error": reason[:500],
            "finished_at": None if retry else now(),
        })
        if not retry:
            db.patch("tracks", {"id": tid}, {"status": "submitted"})
        log(f"job {jid}: {'requeued' if retry else 'failed'}: {reason}")
        state["requeued"] = retry

    try:
        audio = db.download(path)
    except Exception as e:
        give_back(f"download failed: {e}")
        return "requeued" if state["requeued"] else True
    if job.get("file_sha256") and hashlib.sha256(audio).hexdigest() != job["file_sha256"]:
        give_back("stored file does not match the hash recorded at upload", permanent=True)
        return True

    try:
        status, report = screen(verisound_url, token, audio)
    except Exception as e:
        give_back(f"VERISOUND unreachable: {e}")
        return "requeued" if state["requeued"] else True
    if status == 503:
        give_back(f"VERISOUND not configured: {report.get('detail')}")
        return "requeued" if state["requeued"] else True
    if status == 422:
        give_back(f"VERISOUND could not read the audio: {report.get('detail')}", permanent=True)
        return True
    if status != 200:
        give_back(f"VERISOUND answered {status}: {report.get('detail')}")
        return "requeued" if state["requeued"] else True

    engine = report.get("engine_version") or report.get("version") or (report.get("manifest") or {}).get("version")
    db.patch("screening_jobs", {"id": jid}, {
        "status": "done", "report": report, "engine_version": str(engine) if engine else None,
        "error": None, "finished_at": now(),
    })
    # always a person next; VERISOUND's evidence informs them, it does not decide
    db.patch("tracks", {"id": tid}, {"status": "in_review"})
    log(f"job {jid}: screened, waiting for review")
    return True


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[1])
    ap.add_argument("--once", action="store_true")
    ap.add_argument("--drain", action="store_true", help="work until nothing is queued, then exit")
    ap.add_argument("--pending", action="store_true", help="print queued=N failed=N and exit; needs only the database")
    ap.add_argument("--idle", type=float, default=15, help="seconds to wait when the queue is empty")
    a = ap.parse_args()
    db = Supabase(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"))
    if a.pending:
        print(f"queued={db.count('queued')} failed={db.count('failed')}")
        return
    vurl, token = env("VERISOUND_URL"), env("VERISOUND_API_TOKEN")
    while True:
        did = work_one(db, vurl, token)
        # a drain stops at an empty queue, or at a job handed back to wait: the next run retries it
        if a.once or (a.drain and (not did or did == "requeued")):
            return
        if not did:
            time.sleep(a.idle)


if __name__ == "__main__":
    main()
