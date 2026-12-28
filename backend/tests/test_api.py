from __future__ import annotations

import os
import sys
from pathlib import Path

os.environ["WEBOS_ENV"] = "test"
os.environ["WEBOS_DATABASE_URL"] = "sqlite:///./test_webos_v2.db"
os.environ["WEBOS_ALLOW_DEMO_SEED"] = "false"

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.db.models import Base  # noqa: E402
from app.db.session import engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def reset_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


client = TestClient(app)


def _register_and_login(username: str = "alice", password: str = "StrongPass123!") -> str:
    reg = client.post("/api/auth/register", json={"username": username, "password": password})
    assert reg.status_code == 201
    login = client.post("/api/auth/login", json={"username": username, "password": password})
    assert login.status_code == 200
    assert "webos_refresh" in login.cookies
    return login.json()["data"]["access_token"]


def test_health_and_security_headers() -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["data"]["db_ok"] is True
    assert res.headers.get("x-content-type-options") == "nosniff"
    assert res.headers.get("x-frame-options") == "DENY"


def test_query_token_auth_is_rejected() -> None:
    token = _register_and_login()
    res = client.get(f"/api/auth/me?token={token}")
    assert res.status_code == 401


def test_auth_refresh_rotation_and_logout() -> None:
    token = _register_and_login("bob")
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["data"]["username"] == "bob"

    ref = client.post("/api/auth/refresh")
    assert ref.status_code == 200
    new_token = ref.json()["data"]["access_token"]
    assert new_token

    out = client.post("/api/auth/logout", headers={"Authorization": f"Bearer {new_token}"})
    assert out.status_code == 200


def test_vfs_path_traversal_blocked() -> None:
    token = _register_and_login("carol")
    headers = {"Authorization": f"Bearer {token}"}
    res = client.get("/api/fs/read?path=../../etc/passwd", headers=headers)
    assert res.status_code == 400


def test_vfs_write_conflict_and_sync() -> None:
    token = _register_and_login("dave")
    headers = {"Authorization": f"Bearer {token}"}

    w1 = client.post("/api/fs/write", json={"path": "/home/user/notes.md", "content": "v1"}, headers=headers)
    assert w1.status_code == 200
    assert w1.json()["data"]["version"] == 1

    # Stale version triggers 409 conflict
    w2 = client.post(
        "/api/fs/write",
        json={"path": "/home/user/notes.md", "content": "v2", "expected_version": 99},
        headers=headers,
    )
    assert w2.status_code == 409

    # Sync push & pull
    push = client.post(
        "/api/sync/push",
        json={"operations": [{"path": "/home/user/synced.txt", "op": "write", "content": "hello"}]},
        headers=headers,
    )
    assert push.status_code == 200
    assert len(push.json()["data"]["accepted"]) == 1

    pull = client.get("/api/sync/pull", headers=headers)
    assert pull.status_code == 200
    assert len(pull.json()["data"]["changes"]) >= 2


def test_containers_status_and_offline_fallback(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.container_orchestrator import orchestrator

    monkeypatch.setattr(orchestrator, "is_docker_available", lambda: False)
    status_res = client.get("/api/containers/status")
    assert status_res.status_code == 200
    assert status_res.json()["data"]["docker_available"] is False

    token = _register_and_login("eve")
    headers = {"Authorization": f"Bearer {token}"}
    launch_res = client.post("/api/containers/launch", json={"image": "webos-app-chrome"}, headers=headers)
    assert launch_res.status_code == 503


def test_containers_lifecycle_enforces_security_guardrails(monkeypatch: pytest.MonkeyPatch) -> None:
    from unittest.mock import MagicMock

    from app.services.container_orchestrator import orchestrator

    captured_kwargs: dict[str, object] = {}

    fake_container = MagicMock()
    fake_container.id = "abcdef1234567890"
    fake_container.attrs = {"NetworkSettings": {"Ports": {"6901/tcp": [{"HostPort": "49152"}]}}}

    fake_client = MagicMock()

    def fake_run(_image: str, **kwargs: object) -> MagicMock:
        captured_kwargs.update(kwargs)
        return fake_container

    fake_client.containers.run.side_effect = fake_run
    fake_client.containers.get.return_value = fake_container
    fake_client.ping.return_value = True

    monkeypatch.setattr(orchestrator, "_get_docker_client", lambda: fake_client)
    monkeypatch.setattr(orchestrator, "is_docker_available", lambda: True)

    token = _register_and_login("frank")
    headers = {"Authorization": f"Bearer {token}"}

    launch_res = client.post("/api/containers/launch", json={"image": "webos-app-chrome"}, headers=headers)
    assert launch_res.status_code == 200
    data = launch_res.json()["data"]
    assert data["id"] == "abcdef123456"
    assert "ticket" in data
    assert captured_kwargs.get("cap_drop") == ["ALL"]
    assert captured_kwargs.get("mem_limit") == "2g"
    assert captured_kwargs.get("security_opt") == ["no-new-privileges:true"]

    list_res = client.get("/api/containers/list", headers=headers)
    assert list_res.status_code == 200
    assert len(list_res.json()["data"]["containers"]) == 1

    del_res = client.delete(f"/api/containers/{data['id']}", headers=headers)
    assert del_res.status_code == 200
    assert del_res.json()["data"]["destroyed"] is True


def test_auth_rate_limit_enforced() -> None:
    from app.core.rate_limit import limiter

    limiter.enabled = True
    limiter.reset()
    try:
        statuses = [
            client.post("/api/auth/login", json={"username": "nobody", "password": "wrong"}).status_code
            for _ in range(11)
        ]
        assert statuses[-1] == 429
    finally:
        limiter.reset()
        limiter.enabled = False
