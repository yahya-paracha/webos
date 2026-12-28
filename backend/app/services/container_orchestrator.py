from __future__ import annotations

import os
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt

from app.core.config import settings

ALLOWED_IMAGES: dict[str, dict[str, Any]] = {
    "webos-app-chrome": {
        "image": "kasmweb/chrome:1.16.0",
        "label": "Google Chrome (KasmVNC)",
        "internal_port": 6901,
    },
    "webos-app-vscode": {
        "image": "kasmweb/vs-code:1.16.0",
        "label": "VS Code Desktop",
        "internal_port": 6901,
    },
    "webos-app-desktop": {
        "image": "kasmweb/ubuntu-jammy-desktop:1.16.0",
        "label": "Ubuntu / Antigravity Desktop",
        "internal_port": 6901,
    },
    "webos-app-blender": {
        "image": "kasmweb/blender:1.16.0",
        "label": "Blender 3D Studio",
        "internal_port": 6901,
    },
}


class ContainerOrchestrator:
    """Manages ephemeral KasmVNC Docker containers with strict security guardrails."""

    def __init__(self) -> None:
        self._client: Any | None = None
        self._active: dict[str, dict[str, Any]] = {}

    def _get_docker_client(self) -> Any:
        if self._client is not None:
            return self._client
        import docker  # type: ignore[import-untyped]

        client = docker.from_env()
        client.ping()
        self._client = client
        return client

    def is_docker_available(self) -> bool:
        try:
            client = self._get_docker_client()
            client.ping()
            return True
        except Exception:
            return False

    def create_stream_ticket(self, user_id: str, container_id: str) -> str:
        now = datetime.now(UTC)
        payload = {
            "sub": user_id,
            "cid": container_id,
            "type": "stream_ticket",
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(minutes=15)).timestamp()),
        }
        return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)

    def launch(self, user_id: str, app_key: str, initial_url: str | None = None) -> dict[str, Any]:
        spec = ALLOWED_IMAGES.get(app_key)
        if not spec:
            raise ValueError(f"Image '{app_key}' is not in the allowlist")

        client = self._get_docker_client()
        volume_dir = os.path.abspath(os.path.join("volumes", user_id))
        os.makedirs(volume_dir, exist_ok=True)

        env = {"VNC_PW": secrets.token_urlsafe(12)}
        if initial_url:
            env["LAUNCH_URL"] = initial_url

        container = client.containers.run(
            spec["image"],
            detach=True,
            remove=True,
            cap_drop=["ALL"],
            security_opt=["no-new-privileges:true"],
            mem_limit="2g",
            nano_cpus=2_000_000_000,
            environment=env,
            volumes={volume_dir: {"bind": "/home/kasm-user/Documents", "mode": "rw"}},
            ports={f"{spec['internal_port']}/tcp": None},
            labels={"webos.owner": user_id, "webos.app": app_key},
        )
        container.reload()
        ports = container.attrs.get("NetworkSettings", {}).get("Ports", {})
        binding = ports.get(f"{spec['internal_port']}/tcp") or [{}]
        host_port = binding[0].get("HostPort", spec["internal_port"])

        cid = str(container.id)[:12]
        stream_url = f"ws://127.0.0.1:{host_port}/websockify"
        ticket = self.create_stream_ticket(user_id, cid)

        record = {
            "id": cid,
            "full_id": str(container.id),
            "owner_id": user_id,
            "image": app_key,
            "label": spec["label"],
            "stream_url": stream_url,
            "ticket": ticket,
            "memory_limit": "2g",
            "cpus": 2,
            "created_at": datetime.now(UTC).isoformat(),
        }
        self._active[cid] = record
        return {k: v for k, v in record.items() if k != "full_id"}

    def list_for_user(self, user_id: str) -> list[dict[str, Any]]:
        return [
            {k: v for k, v in rec.items() if k != "full_id"}
            for rec in self._active.values()
            if rec.get("owner_id") == user_id
        ]

    def destroy(self, user_id: str, container_id: str) -> bool:
        record = self._active.get(container_id)
        if not record or record.get("owner_id") != user_id:
            return False
        try:
            client = self._get_docker_client()
            container = client.containers.get(record["full_id"])
            container.stop(timeout=3)
        except Exception:
            pass
        self._active.pop(container_id, None)
        return True


orchestrator = ContainerOrchestrator()
