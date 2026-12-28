from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.api.routes import envelope, get_current_user
from app.db.models import User
from app.services.container_orchestrator import ALLOWED_IMAGES, orchestrator

containers_router = APIRouter(prefix="/containers", tags=["containers"])


class ContainerLaunchRequest(BaseModel):
    image: str
    initial_url: str | None = None


@containers_router.get("/status")
def container_status() -> dict[str, Any]:
    available = orchestrator.is_docker_available()
    return envelope(
        {
            "docker_available": available,
            "idle_timeout_minutes": 15,
            "allowed_images": [{"id": key, "label": val["label"]} for key, val in ALLOWED_IMAGES.items()],
        }
    )


@containers_router.post("/launch")
def launch_container(
    body: ContainerLaunchRequest,
    auth: tuple[User, str] = Depends(get_current_user),
) -> dict[str, Any]:
    user, _ = auth
    if body.image not in ALLOWED_IMAGES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported container image: {body.image}",
        )
    if not orchestrator.is_docker_available():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"code": "DOCKER_UNAVAILABLE", "message": "Docker daemon is not running on this host."},
        )
    result = orchestrator.launch(user.id, body.image, body.initial_url)
    return envelope(result)


@containers_router.get("/list")
def list_containers(
    auth: tuple[User, str] = Depends(get_current_user),
) -> dict[str, Any]:
    user, _ = auth
    return envelope({"containers": orchestrator.list_for_user(user.id)})


@containers_router.delete("/{container_id}")
def destroy_container(
    container_id: str,
    auth: tuple[User, str] = Depends(get_current_user),
) -> dict[str, Any]:
    user, _ = auth
    destroyed = orchestrator.destroy(user.id, container_id)
    if not destroyed:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Container not found")
    return envelope({"destroyed": True, "id": container_id})
