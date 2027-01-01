"""The request session must be committed before the response leaves the server."""
import pytest
from fastapi import Depends, FastAPI, HTTPException

import database
from app import app as real_app
from database import get_db


class _FakeSession:
    def __init__(self, log, fail_commit):
        self.log = log
        self.fail_commit = fail_commit

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        return False

    async def commit(self):
        if self.fail_commit:
            raise RuntimeError("commit failed")
        self.log.append("commit")

    async def rollback(self):
        self.log.append("rollback")

    async def close(self):
        pass


async def _run(monkeypatch, fail_commit=False, reject=False):
    log = []
    monkeypatch.setattr(
        database, "AsyncSessionLocal", lambda: _FakeSession(log, fail_commit)
    )
    probe = FastAPI()
    # Same middleware stack as production, so ordering is what clients observe.
    probe.user_middleware = list(real_app.user_middleware)

    @probe.post("/write")
    async def write(db=Depends(get_db)):
        if reject:
            raise HTTPException(status_code=409, detail="rejected")
        return {"ok": True}

    scope = {
        "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1",
        "method": "POST", "scheme": "http", "path": "/write",
        "raw_path": b"/write", "query_string": b"", "root_path": "",
        "headers": [], "server": ("test", 80), "client": ("test", 1),
    }

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message):
        if message["type"] == "http.response.start":
            log.append(f"response {message['status']}")

    try:
        await probe(scope, receive, send)
    except RuntimeError:
        pass  # Starlette re-raises after answering 500
    return log


@pytest.mark.requisito("RF-001")
async def test_commit_happens_before_the_response(monkeypatch):
    assert await _run(monkeypatch) == ["commit", "response 200"]


@pytest.mark.requisito("RF-002")
async def test_failed_commit_is_reported_as_error(monkeypatch):
    assert await _run(monkeypatch, fail_commit=True) == ["rollback", "response 500"]


@pytest.mark.requisito("RF-003")
async def test_rejected_request_is_rolled_back(monkeypatch):
    assert await _run(monkeypatch, reject=True) == ["rollback", "response 409"]
