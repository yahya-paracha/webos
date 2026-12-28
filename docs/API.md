# API Specification — WebOS v2.0

**Base URL (Local Dev):** `http://127.0.0.1:5050/api/v1` (Legacy v1 compatibility alias at `/api`)
**Format:** JSON (`application/json`), UTF-8
**Auth:** `Authorization: Bearer <access_token>` or `HttpOnly` Cookie (`webos_access`)
**Interactive Docs (FastAPI):** `GET /docs` (Swagger UI) & `GET /redoc`

> **v1.0 Documentation Fix:** Root `README.md` previously listed port `5000` and `PyJWT`/`bcrypt`. The actual backend runs on port **`5050`** and v2.0 standardizes on port `5050` with proper OpenAPI documentation.

---

## 1. Standard Response & Error Envelopes

### Success Response
```json
{
  "ok": true,
  "data": { "...": "..." },
  "meta": { "request_id": "req_01J...", "timestamp": "2026-12-27T16:30:00Z" }
}
```

### Error Response
```json
{
  "ok": false,
  "error": {
    "code": "FS_CONFLICT",
    "message": "File was modified on another device.",
    "details": { "path": "/home/user/notes.md", "server_version": 4 }
  }
}
```

---

## 2. Health & System Info

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Liveness check (`status`, `db_ok`, `uptime_s`) |
| `GET` | `/api/info` | Public | Server version, enabled features (Socket.IO, MCP, S3), max upload size |

---

## 3. Authentication (`/api/auth`)

Rate Limit: **10 requests / minute / IP** on `/login` and `/register`.

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Create user (`username`, `password`, optional `email`) |
| `POST` | `/api/auth/login` | Public | Authenticate; sets HttpOnly refresh cookie + returns short-lived access JWT |
| `POST` | `/api/auth/refresh` | Cookie | Rotate refresh token and issue new access JWT |
| `POST` | `/api/auth/logout` | Required | Revoke current session and clear cookies |
| `GET` | `/api/auth/me` | Required | Return current user profile & quotas |
| `PATCH` | `/api/auth/profile` | Required | Update `display_name`, `avatar_url` |
| `POST` | `/api/auth/change-password` | Required | Verify old password, update hash, revoke other sessions |
| `GET` | `/api/auth/sessions` | Required | List active device sessions |
| `POST` | `/api/auth/sessions/revoke-all` | Required | Revoke all sessions except current |

---

## 4. Virtual Filesystem (`/api/fs`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/fs/list?path=/home/user` | Required | List directory children with metadata |
| `GET` | `/api/fs/read?path=...` | Required | Read file content + `version` + `content_hash` |
| `POST` | `/api/fs/write` | Required | Create/update file (`path`, `content`, `expected_version`) |
| `POST` | `/api/fs/mkdir` | Required | Create directory (supports `recursive: true`) |
| `POST` | `/api/fs/move` | Required | Move or rename node (`from_path`, `to_path`) |
| `POST` | `/api/fs/copy` | Required | Copy file or directory recursively |
| `DELETE` | `/api/fs/delete?path=...` | Required | Soft-delete to Trash (`permanent=true` to purge) |
| `GET` | `/api/fs/search?q=...` | Required | Search paths and text file contents |
| `GET` | `/api/fs/stat?path=...` | Required | Return node metadata without content |
| `GET` | `/api/fs/dump` | Required | Export full user VFS archive |
| `POST` | `/api/fs/import` | Required | Bulk import VFS JSON/ZIP bundle |

---

## 5. Settings (`/api/settings`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/settings` | Required | Get all settings grouped by category |
| `POST` | `/api/settings/bulk` | Required | Upsert multiple key/value pairs atomically |
| `GET` | `/api/settings/{key}` | Required | Get single setting value |
| `DELETE` | `/api/settings/{key}` | Required | Delete setting (reverts to default) |
| `POST` | `/api/settings/reset` | Required | Reset all user settings to defaults |

---

## 6. Cloud Sync & Snapshots (`/api/sync`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/sync/push` | Required | Push client outbox batch; returns accepted versions & conflicts |
| `GET` | `/api/sync/pull?since=<iso>` | Required | Fetch delta changes since last sync cursor |
| `GET` | `/api/sync/status` | Required | Return server head cursor, storage used, last sync time |
| `GET` | `/api/sync/history` | Required | List saved workspace snapshots |
| `POST` | `/api/sync/restore/{id}` | Required | Restore workspace state to snapshot `id` |

---

## 7. Notifications & Real-Time Events (Socket.IO / WebSockets)

- **REST:** `GET /api/notifications`, `POST /api/notifications/{id}/read`, `POST /api/notifications/clear`
- **WebSocket Namespace:** `/ws` (authenticated via handshake token)
- **Server -> Client Events:**
  - `fs:changed` — `{ path, op, version, origin_session_id }`
  - `settings:updated` — `{ keys }`
  - `notification:new` — `{ id, app_id, level, title, body }`
  - `mcp:tool_event` — `{ run_id, status, tool_name }`
