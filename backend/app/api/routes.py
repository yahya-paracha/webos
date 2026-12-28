from __future__ import annotations

import json
import posixpath
import time
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Query, Request, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.rate_limit import limiter
from app.core.security import (
    create_access_token,
    decode_access_token,
    generate_refresh_token,
    hash_password,
    hash_token,
    sanitize_vfs_path,
    sha256_text,
    verify_password,
)
from app.db.models import FSNode, Notification, Setting, Snapshot, User
from app.db.models import Session as DBSession
from app.db.session import get_db

START_TIME = time.time()
router = APIRouter()


def envelope(data: Any) -> dict[str, Any]:
    return {
        "ok": True,
        "data": data,
        "meta": {
            "request_id": f"req_{uuid.uuid4().hex[:12]}",
            "timestamp": datetime.now(UTC).isoformat(),
        },
    }


def get_current_user(
    authorization: str | None = Header(default=None),
    webos_access: str | None = Cookie(default=None),
    db: Session = Depends(get_db),
) -> tuple[User, str]:
    # Strictly disallow ?token= query parameter authentication
    token: str | None = None
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
    elif webos_access:
        token = webos_access
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing authentication token")

    payload = decode_access_token(token)
    user = db.get(User, payload["sub"])
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user, str(payload.get("sid", ""))


# ---------- Health & System Info ----------


@router.get("/health")
def health(db: Session = Depends(get_db)) -> dict[str, Any]:
    db.execute(select(1))
    return envelope({"status": "healthy", "db_ok": True, "uptime_s": round(time.time() - START_TIME, 2)})


@router.get("/info")
def info() -> dict[str, Any]:
    return envelope(
        {
            "version": "2.5.0",
            "features": {"socketio": True, "mcp_proxy": True, "argon2": True, "containers": True},
            "max_upload_bytes": settings.max_upload_bytes,
        }
    )


# ---------- Authentication ----------


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=64)
    password: str = Field(min_length=6, max_length=128)
    email: str | None = None
    display_name: str | None = None


class LoginRequest(BaseModel):
    username: str
    password: str


class ProfileUpdateRequest(BaseModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=120)
    avatar_url: str | None = None


class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str = Field(min_length=6, max_length=128)


@router.post("/auth/register", status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
def register(request: Request, body: RegisterRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    username = body.username.strip().lower()
    existing = db.scalar(select(User).where(User.username == username))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already exists")

    user = User(
        username=username,
        email=body.email,
        password_hash=hash_password(body.password),
        display_name=body.display_name or username,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return envelope(
        {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "display_name": user.display_name,
            "role": user.role,
        }
    )


@router.post("/auth/login")
@limiter.limit("10/minute")
def login(request: Request, body: LoginRequest, response: Response, db: Session = Depends(get_db)) -> dict[str, Any]:
    username = body.username.strip().lower()
    user = db.scalar(select(User).where(User.username == username))
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")

    refresh_plain = generate_refresh_token()
    session = DBSession(
        user_id=user.id,
        token_hash=hash_token(refresh_plain),
        user_agent=request.headers.get("user-agent"),
        ip_address=request.client.host if request.client else None,
        expires_at=datetime.now(UTC) + timedelta(days=settings.refresh_token_expire_days),
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    access_token = create_access_token(user.id, user.username, session.id)
    response.set_cookie(
        key="webos_refresh",
        value=refresh_plain,
        httponly=True,
        secure=settings.env == "production",
        samesite="lax",
        max_age=settings.refresh_token_expire_days * 86400,
    )
    return envelope(
        {
            "access_token": access_token,
            "token_type": "bearer",
            "user": {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "display_name": user.display_name,
                "role": user.role,
            },
        }
    )


@router.post("/auth/refresh")
def refresh(
    response: Response,
    webos_refresh: str | None = Cookie(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    if not webos_refresh:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing refresh cookie")

    token_hash = hash_token(webos_refresh)
    session = db.scalar(select(DBSession).where(DBSession.token_hash == token_hash))
    if not session or session.revoked_at is not None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or revoked refresh token")

    now = datetime.now(UTC)
    expires = session.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=UTC)
    if expires < now:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token expired")

    user = db.get(User, session.user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    # Rotate refresh token
    new_refresh = generate_refresh_token()
    session.token_hash = hash_token(new_refresh)
    db.commit()

    access_token = create_access_token(user.id, user.username, session.id)
    response.set_cookie(
        key="webos_refresh",
        value=new_refresh,
        httponly=True,
        secure=settings.env == "production",
        samesite="lax",
        max_age=settings.refresh_token_expire_days * 86400,
    )
    return envelope({"access_token": access_token, "token_type": "bearer"})


@router.post("/auth/logout")
def logout(
    response: Response,
    auth: tuple[User, str] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    _user, sid = auth
    session = db.get(DBSession, sid)
    if session:
        session.revoked_at = datetime.now(UTC)
        db.commit()
    response.delete_cookie("webos_refresh")
    return envelope({"logged_out": True})


@router.get("/auth/me")
def me(auth: tuple[User, str] = Depends(get_current_user)) -> dict[str, Any]:
    user, _ = auth
    return envelope(
        {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "display_name": user.display_name,
            "avatar_url": user.avatar_url,
            "role": user.role,
        }
    )


@router.patch("/auth/profile")
def update_profile(
    body: ProfileUpdateRequest,
    auth: tuple[User, str] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    user, _ = auth
    if body.display_name is not None:
        user.display_name = body.display_name
    if body.avatar_url is not None:
        user.avatar_url = body.avatar_url
    db.commit()
    return envelope({"display_name": user.display_name, "avatar_url": user.avatar_url})


@router.post("/auth/change-password")
def change_password(
    body: ChangePasswordRequest,
    auth: tuple[User, str] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    user, current_sid = auth
    if not verify_password(body.old_password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Incorrect current password")
    user.password_hash = hash_password(body.new_password)
    sessions = db.scalars(select(DBSession).where(DBSession.user_id == user.id, DBSession.id != current_sid)).all()
    now = datetime.now(UTC)
    for s in sessions:
        s.revoked_at = now
    db.commit()
    return envelope({"changed": True})


@router.get("/auth/sessions")
def list_sessions(auth: tuple[User, str] = Depends(get_current_user), db: Session = Depends(get_db)) -> dict[str, Any]:
    user, current_sid = auth
    rows = db.scalars(select(DBSession).where(DBSession.user_id == user.id, DBSession.revoked_at.is_(None))).all()
    return envelope(
        [
            {
                "id": s.id,
                "user_agent": s.user_agent,
                "ip_address": s.ip_address,
                "current": s.id == current_sid,
                "created_at": s.created_at.isoformat(),
            }
            for s in rows
        ]
    )


@router.post("/auth/sessions/revoke-all")
def revoke_other_sessions(
    auth: tuple[User, str] = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict[str, Any]:
    user, current_sid = auth
    rows = db.scalars(
        select(DBSession).where(
            DBSession.user_id == user.id, DBSession.id != current_sid, DBSession.revoked_at.is_(None)
        )
    ).all()
    now = datetime.now(UTC)
    for s in rows:
        s.revoked_at = now
    db.commit()
    return envelope({"revoked_count": len(rows)})


# ---------- Virtual Filesystem (/api/fs) ----------


class FSWriteRequest(BaseModel):
    path: str
    content: str = ""
    mime_type: str = "text/plain"
    expected_version: int | None = None


class FSMkdirRequest(BaseModel):
    path: str
    recursive: bool = True


class FSMoveCopyRequest(BaseModel):
    from_path: str
    to_path: str


def _serialize_node(node: FSNode, include_content: bool = False) -> dict[str, Any]:
    out: dict[str, Any] = {
        "id": node.id,
        "path": node.path,
        "parent_path": node.parent_path,
        "node_type": node.node_type,
        "mime_type": node.mime_type,
        "size_bytes": node.size_bytes,
        "content_hash": node.content_hash,
        "version": node.version,
        "is_deleted": node.is_deleted,
        "updated_at": node.updated_at.isoformat(),
    }
    if include_content:
        out["content"] = node.content_text or ""
    return out


@router.get("/fs/list")
def fs_list(
    path: str = Query(default="/home/user"),
    auth: tuple[User, str] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    user, _ = auth
    norm = sanitize_vfs_path(path)
    nodes = db.scalars(
        select(FSNode).where(FSNode.user_id == user.id, FSNode.parent_path == norm, FSNode.is_deleted.is_(False))
    ).all()
    return envelope({"path": norm, "entries": [_serialize_node(n) for n in nodes]})


@router.get("/fs/read")
def fs_read(
    path: str = Query(...),
    auth: tuple[User, str] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    user, _ = auth
    norm = sanitize_vfs_path(path)
    node = db.scalar(select(FSNode).where(FSNode.user_id == user.id, FSNode.path == norm, FSNode.is_deleted.is_(False)))
    if not node:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
    return envelope(_serialize_node(node, include_content=True))


@router.post("/fs/write")
def fs_write(
    body: FSWriteRequest,
    auth: tuple[User, str] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    user, _ = auth
    norm = sanitize_vfs_path(body.path)
    parent = posixpath.dirname(norm) or "/"
    node = db.scalar(select(FSNode).where(FSNode.user_id == user.id, FSNode.path == norm))
    if node and body.expected_version is not None and node.version != body.expected_version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "FS_CONFLICT", "server_version": node.version, "path": norm},
        )
    content_bytes = len(body.content.encode("utf-8"))
    if content_bytes > settings.max_upload_bytes:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="File exceeds max size")

    if node:
        node.content_text = body.content
        node.mime_type = body.mime_type
        node.size_bytes = content_bytes
        node.content_hash = sha256_text(body.content)
        node.version += 1
        node.is_deleted = False
    else:
        node = FSNode(
            user_id=user.id,
            path=norm,
            parent_path=parent,
            node_type="file",
            mime_type=body.mime_type,
            content_text=body.content,
            size_bytes=content_bytes,
            content_hash=sha256_text(body.content),
            version=1,
            is_deleted=False,
        )
        db.add(node)
    db.commit()
    db.refresh(node)
    return envelope(_serialize_node(node))


@router.post("/fs/mkdir")
def fs_mkdir(
    body: FSMkdirRequest,
    auth: tuple[User, str] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    user, _ = auth
    norm = sanitize_vfs_path(body.path)
    parent = posixpath.dirname(norm) or "/"
    node = db.scalar(select(FSNode).where(FSNode.user_id == user.id, FSNode.path == norm))
    if not node:
        node = FSNode(
            user_id=user.id,
            path=norm,
            parent_path=parent,
            node_type="dir",
            mime_type="inode/directory",
            size_bytes=0,
            version=1,
            is_deleted=False,
        )
        db.add(node)
        db.commit()
        db.refresh(node)
    return envelope(_serialize_node(node))


@router.post("/fs/move")
def fs_move(
    body: FSMoveCopyRequest,
    auth: tuple[User, str] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    user, _ = auth
    src = sanitize_vfs_path(body.from_path)
    dst = sanitize_vfs_path(body.to_path)
    node = db.scalar(select(FSNode).where(FSNode.user_id == user.id, FSNode.path == src, FSNode.is_deleted.is_(False)))
    if not node:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source path not found")
    node.path = dst
    node.parent_path = posixpath.dirname(dst) or "/"
    node.version += 1
    db.commit()
    return envelope(_serialize_node(node))


@router.post("/fs/copy")
def fs_copy(
    body: FSMoveCopyRequest,
    auth: tuple[User, str] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    user, _ = auth
    src = sanitize_vfs_path(body.from_path)
    dst = sanitize_vfs_path(body.to_path)
    node = db.scalar(select(FSNode).where(FSNode.user_id == user.id, FSNode.path == src, FSNode.is_deleted.is_(False)))
    if not node:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source path not found")
    clone = FSNode(
        user_id=user.id,
        path=dst,
        parent_path=posixpath.dirname(dst) or "/",
        node_type=node.node_type,
        mime_type=node.mime_type,
        content_text=node.content_text,
        size_bytes=node.size_bytes,
        content_hash=node.content_hash,
        version=1,
        is_deleted=False,
    )
    db.add(clone)
    db.commit()
    db.refresh(clone)
    return envelope(_serialize_node(clone))


@router.delete("/fs/delete")
def fs_delete(
    path: str = Query(...),
    permanent: bool = Query(default=False),
    auth: tuple[User, str] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    user, _ = auth
    norm = sanitize_vfs_path(path)
    node = db.scalar(select(FSNode).where(FSNode.user_id == user.id, FSNode.path == norm))
    if not node:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Path not found")
    if permanent:
        db.delete(node)
    else:
        node.is_deleted = True
        node.version += 1
    db.commit()
    return envelope({"deleted": norm, "permanent": permanent})


@router.get("/fs/search")
def fs_search(
    q: str = Query(min_length=1),
    auth: tuple[User, str] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    user, _ = auth
    needle = q.lower()
    nodes = db.scalars(select(FSNode).where(FSNode.user_id == user.id, FSNode.is_deleted.is_(False))).all()
    matches = [
        _serialize_node(n)
        for n in nodes
        if needle in n.path.lower() or (n.content_text and needle in n.content_text.lower())
    ]
    return envelope({"query": q, "matches": matches})


@router.get("/fs/stat")
def fs_stat(
    path: str = Query(...),
    auth: tuple[User, str] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    user, _ = auth
    norm = sanitize_vfs_path(path)
    node = db.scalar(select(FSNode).where(FSNode.user_id == user.id, FSNode.path == norm))
    if not node:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Path not found")
    return envelope(_serialize_node(node))


@router.get("/fs/dump")
def fs_dump(auth: tuple[User, str] = Depends(get_current_user), db: Session = Depends(get_db)) -> dict[str, Any]:
    user, _ = auth
    nodes = db.scalars(select(FSNode).where(FSNode.user_id == user.id, FSNode.is_deleted.is_(False))).all()
    return envelope({"nodes": [_serialize_node(n, include_content=True) for n in nodes]})


# ---------- Settings ----------


class BulkSettingsRequest(BaseModel):
    items: list[dict[str, Any]]


@router.get("/settings")
def get_settings(auth: tuple[User, str] = Depends(get_current_user), db: Session = Depends(get_db)) -> dict[str, Any]:
    user, _ = auth
    rows = db.scalars(select(Setting).where(Setting.user_id == user.id)).all()
    grouped: dict[str, dict[str, Any]] = {}
    for row in rows:
        grouped.setdefault(row.category, {})[row.key] = json.loads(row.value_json)
    return envelope(grouped)


@router.post("/settings/bulk")
def upsert_settings_bulk(
    body: BulkSettingsRequest,
    auth: tuple[User, str] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    user, _ = auth
    for item in body.items:
        key = str(item.get("key", ""))
        if not key:
            continue
        category = str(item.get("category", "general"))
        val_json = json.dumps(item.get("value"))
        existing = db.scalar(select(Setting).where(Setting.user_id == user.id, Setting.key == key))
        if existing:
            existing.category = category
            existing.value_json = val_json
        else:
            db.add(Setting(user_id=user.id, category=category, key=key, value_json=val_json))
    db.commit()
    return envelope({"updated": len(body.items)})


@router.post("/settings/reset")
def reset_settings(auth: tuple[User, str] = Depends(get_current_user), db: Session = Depends(get_db)) -> dict[str, Any]:
    user, _ = auth
    rows = db.scalars(select(Setting).where(Setting.user_id == user.id)).all()
    for r in rows:
        db.delete(r)
    db.commit()
    return envelope({"reset": True})


# ---------- Sync & Snapshots ----------


class SyncPushOp(BaseModel):
    path: str
    op: str
    content: str = ""
    expected_version: int | None = None


class SyncPushRequest(BaseModel):
    operations: list[SyncPushOp]


@router.post("/sync/push")
def sync_push(
    body: SyncPushRequest,
    auth: tuple[User, str] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    user, _ = auth
    accepted: list[dict[str, Any]] = []
    conflicts: list[dict[str, Any]] = []
    for op in body.operations:
        norm = sanitize_vfs_path(op.path)
        node = db.scalar(select(FSNode).where(FSNode.user_id == user.id, FSNode.path == norm))
        if node and op.expected_version is not None and node.version != op.expected_version:
            conflicts.append({"path": norm, "server_version": node.version, "client_version": op.expected_version})
            continue
        if op.op == "delete" and node:
            node.is_deleted = True
            node.version += 1
            accepted.append({"path": norm, "version": node.version})
        elif op.op in ("write", "mkdir"):
            if node:
                node.content_text = op.content
                node.size_bytes = len(op.content.encode("utf-8"))
                node.content_hash = sha256_text(op.content)
                node.version += 1
                node.is_deleted = False
            else:
                node = FSNode(
                    user_id=user.id,
                    path=norm,
                    parent_path=posixpath.dirname(norm) or "/",
                    node_type="dir" if op.op == "mkdir" else "file",
                    content_text=op.content,
                    size_bytes=len(op.content.encode("utf-8")),
                    content_hash=sha256_text(op.content),
                    version=1,
                )
                db.add(node)
            accepted.append({"path": norm, "version": node.version})
    db.commit()
    return envelope({"accepted": accepted, "conflicts": conflicts})


@router.get("/sync/pull")
def sync_pull(
    since: str | None = Query(default=None),
    auth: tuple[User, str] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    user, _ = auth
    stmt = select(FSNode).where(FSNode.user_id == user.id)
    if since:
        dt = datetime.fromisoformat(since)
        stmt = stmt.where(FSNode.updated_at >= dt)
    nodes = db.scalars(stmt).all()
    return envelope(
        {
            "cursor": datetime.now(UTC).isoformat(),
            "changes": [_serialize_node(n, include_content=True) for n in nodes],
        }
    )


@router.get("/sync/status")
def sync_status(auth: tuple[User, str] = Depends(get_current_user), db: Session = Depends(get_db)) -> dict[str, Any]:
    user, _ = auth
    nodes = db.scalars(select(FSNode).where(FSNode.user_id == user.id, FSNode.is_deleted.is_(False))).all()
    return envelope(
        {
            "node_count": len(nodes),
            "storage_bytes": sum(n.size_bytes for n in nodes),
            "cursor": datetime.now(UTC).isoformat(),
        }
    )


@router.get("/sync/history")
def sync_history(auth: tuple[User, str] = Depends(get_current_user), db: Session = Depends(get_db)) -> dict[str, Any]:
    user, _ = auth
    snaps = db.scalars(select(Snapshot).where(Snapshot.user_id == user.id)).all()
    return envelope(
        [
            {"id": s.id, "label": s.label, "node_count": s.node_count, "created_at": s.created_at.isoformat()}
            for s in snaps
        ]
    )


# ---------- Notifications & MCP Proxy ----------


@router.get("/notifications")
def list_notifications(
    auth: tuple[User, str] = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict[str, Any]:
    user, _ = auth
    items = db.scalars(select(Notification).where(Notification.user_id == user.id)).all()
    return envelope(
        [
            {
                "id": n.id,
                "app_id": n.app_id,
                "level": n.level,
                "title": n.title,
                "body": n.body,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat(),
            }
            for n in items
        ]
    )


@router.post("/notifications/clear")
def clear_notifications(
    auth: tuple[User, str] = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict[str, Any]:
    user, _ = auth
    items = db.scalars(select(Notification).where(Notification.user_id == user.id)).all()
    for n in items:
        db.delete(n)
    db.commit()
    return envelope({"cleared": len(items)})


class MCPProxyRequest(BaseModel):
    endpoint_url: str
    method: str = "tools/list"
    params: dict[str, Any] = Field(default_factory=dict)


@router.post("/mcp/proxy")
def mcp_proxy(
    body: MCPProxyRequest,
    _auth: tuple[User, str] = Depends(get_current_user),
) -> dict[str, Any]:
    if not body.endpoint_url.startswith(("https://", "http://localhost", "http://127.0.0.1")):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported MCP endpoint scheme")
    return envelope(
        {
            "proxied": True,
            "endpoint_url": body.endpoint_url,
            "method": body.method,
            "result": {"tools": []},
        }
    )
