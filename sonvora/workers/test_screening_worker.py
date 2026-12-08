"""
python3 sonvora/workers/test_screening_worker.py

The worker against the real VERISOUND API (started here, unconfigured, as it is
until its SONICS worker is installed) and against a stub that answers like a
configured one. The database is an in-memory stand-in with the same calls.
"""
import hashlib
import http.server
import json
import os
import socket
import subprocess
import sys
import threading
import time
import urllib.request

sys.path.insert(0, os.path.dirname(__file__))
import screening_worker as w  # noqa: E402

AUDIO = b"RIFF" + os.urandom(2048)
SHA = hashlib.sha256(AUDIO).hexdigest()


class FakeDb:
    def __init__(self, sha=SHA, attempts=0):
        self.job = {"id": 1, "status": "queued", "attempts": attempts, "error": None, "report": None}
        self.track = {"id": "SON-04821", "status": "submitted"}
        self.sha = sha

    def claim(self):
        if self.job["status"] != "queued":
            return None
        self.job["status"] = "running"; self.job["attempts"] += 1
        return {"job_id": 1, "track_id": "SON-04821", "file_path": "u/x.wav", "file_sha256": self.sha, "attempts": self.job["attempts"]}

    def patch(self, table, match, values):
        (self.job if table == "screening_jobs" else self.track).update(values)

    def download(self, path):
        return AUDIO


def free_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p


def wait(url):
    # a cold start of the API (first import after a fresh install) can take well over ten seconds
    for _ in range(600):
        try:
            urllib.request.urlopen(url, timeout=1); return
        except Exception:
            time.sleep(.1)
    raise RuntimeError("server did not start: " + url)


passed = 0
def test(name, fn):
    global passed
    fn(); passed += 1; print("ok  ", name)


# ---- the real VERISOUND API, as shipped, with no screening worker configured
port = free_port()
envv = {**os.environ, "VERISOUND_API_TOKEN": "test-token"}
envv.pop("VERISOUND_SCREENING_WORKER", None)
api = subprocess.Popen([sys.executable, "-m", "uvicorn", "verisound.api:app", "--port", str(port), "--log-level", "warning"], env=envv)
try:
    wait(f"http://127.0.0.1:{port}/health")
    real = f"http://127.0.0.1:{port}"

    def unconfigured_is_retried_never_scored():
        db = FakeDb()
        w.work_one(db, real, "test-token", log=lambda *_: None)
        assert db.job["status"] == "queued", db.job
        assert "not configured" in db.job["error"], db.job
        assert db.job["report"] is None
        assert db.track["status"] == "screening"
    test("real VERISOUND, unconfigured: job requeued, no report, no verdict", unconfigured_is_retried_never_scored)

    def gives_up_after_three():
        db = FakeDb(attempts=2)
        w.work_one(db, real, "test-token", log=lambda *_: None)
        assert db.job["status"] == "failed" and db.track["status"] == "submitted", (db.job, db.track)
    test("after three tries the job is failed and the song waits, not rejected", gives_up_after_three)

    def wrong_token():
        db = FakeDb()
        w.work_one(db, real, "wrong", log=lambda *_: None)
        assert db.job["status"] == "queued" and "401" in db.job["error"], db.job
    test("a wrong token is an error, never a result", wrong_token)
finally:
    api.terminate(); api.wait()


# ---- a stub that answers the way a configured VERISOUND does
class Stub(http.server.BaseHTTPRequestHandler):
    code, body = 200, {"engine_version": "test", "screening": {"band": "inconclusive"}}
    def do_POST(self):
        self.rfile.read(int(self.headers["Content-Length"]))
        assert self.headers["Authorization"] == "Bearer t"
        out = json.dumps(Stub.body).encode()
        self.send_response(Stub.code); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(out)
    def log_message(self, *a): pass

sp = free_port()
srv = http.server.HTTPServer(("127.0.0.1", sp), Stub)
threading.Thread(target=srv.serve_forever, daemon=True).start()
stub = f"http://127.0.0.1:{sp}"

def screened_goes_to_a_person():
    db = FakeDb()
    w.work_one(db, stub, "t", log=lambda *_: None)
    assert db.job["status"] == "done" and db.job["report"]["engine_version"] == "test"
    assert db.track["status"] == "in_review", db.track
test("a finished screening sends the song to a person, never straight to approved or rejected", screened_goes_to_a_person)

def unreadable_audio_is_final():
    Stub.code, Stub.body = 422, {"detail": "Unsupported audio"}
    db = FakeDb()
    w.work_one(db, stub, "t", log=lambda *_: None)
    assert db.job["status"] == "failed" and "could not read" in db.job["error"]
    Stub.code, Stub.body = 200, {"engine_version": "test"}
test("audio VERISOUND cannot read fails at once and says why", unreadable_audio_is_final)

def tampered_file_never_sent():
    db = FakeDb(sha="0" * 64)
    w.work_one(db, stub, "t", log=lambda *_: None)
    assert db.job["status"] == "failed" and "hash" in db.job["error"]
test("a stored file that does not match its upload hash is never screened", tampered_file_never_sent)

def empty_queue():
    db = FakeDb(); db.job["status"] = "done"
    assert w.work_one(db, stub, "t", log=lambda *_: None) is False
test("an empty queue does nothing", empty_queue)
srv.shutdown()

print(f"\n{passed} passed")
