# Database & Storage Schema — WebOS v2.0

## 1. Audit of v1.0 Database (`backend/database.py` & `webos.db`)

Current v1.0 uses raw `sqlite3` queries with 6 tables (`users`, `sessions`, `filesystem`, `settings`, `notifications`, `snapshots`).
**Issues to fix immediately:**
1. `backend/webos.db`, `webos.db-shm`, and `webos.db-wal` are committed to Git — remove from Git history/tracking immediately.
2. No schema migration tool (adding columns breaks existing databases).
3. No foreign-key cascade enforcement or composite indexes on `(user_id, path)`.
4. Storing large binary files (audio/images) directly as text/BLOBs in SQLite bloats WAL files and slows snapshots.

---

## 2. Target Relational Schema (SQLAlchemy 2.0 + Alembic)

Supports **SQLite (WAL mode)** for zero-config local dev and **PostgreSQL 16** for production with zero SQL changes.

### 2.1 `users`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID / TEXT` | `PK` | UUIDv7 recommended |
| `username` | `VARCHAR(64)` | `UNIQUE, NOT NULL, INDEX` | Lowercase normalized |
| `email` | `VARCHAR(255)` | `UNIQUE, NULLABLE` | Optional for local-only accounts |
| `password_hash` | `TEXT` | `NOT NULL` | Argon2id (or PBKDF2-SHA256 legacy upgrade) |
| `display_name` | `VARCHAR(120)` | `NOT NULL` | Profile display name |
| `avatar_url` | `TEXT` | `NULLABLE` | Stored object URL or preset ID |
| `role` | `VARCHAR(20)` | `DEFAULT 'user'` | `user`, `admin` |
| `created_at` | `TIMESTAMP` | `NOT NULL` | UTC |
| `updated_at` | `TIMESTAMP` | `NOT NULL` | UTC |

### 2.2 `sessions` (Refresh Tokens & Device Tracking)
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | Session ID |
| `user_id` | `UUID` | `FK -> users.id ON DELETE CASCADE` | Indexed |
| `token_hash` | `CHAR(64)` | `UNIQUE, NOT NULL` | SHA-256 hash of refresh token (never store plaintext) |
| `user_agent` | `TEXT` | `NULLABLE` | Browser/device label |
| `ip_address` | `VARCHAR(45)` | `NULLABLE` | IPv4/IPv6 |
| `expires_at` | `TIMESTAMP` | `NOT NULL` | Default 30 days |
| `revoked_at` | `TIMESTAMP` | `NULLABLE` | Supports instant session revocation |
| `created_at` | `TIMESTAMP` | `NOT NULL` | UTC |

### 2.3 `fs_nodes` (Virtual Filesystem)
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | Stable node ID across renames |
| `user_id` | `UUID` | `FK -> users.id ON DELETE CASCADE` | Composite unique with `path` |
| `path` | `TEXT` | `NOT NULL` | Normalized POSIX path (e.g. `/home/user/notes.md`) |
| `parent_path` | `TEXT` | `NOT NULL, INDEX` | Fast `ls` directory listing |
| `node_type` | `VARCHAR(16)` | `NOT NULL` | `file` or `dir` |
| `mime_type` | `VARCHAR(128)` | `DEFAULT 'text/plain'` | e.g., `text/markdown`, `image/png` |
| `content_text` | `TEXT` | `NULLABLE` | For UTF-8 text files <= 512 KB |
| `blob_key` | `TEXT` | `NULLABLE` | S3/R2/local object path for binaries |
| `size_bytes` | `BIGINT` | `DEFAULT 0` | File size |
| `content_hash` | `CHAR(64)` | `NULLABLE` | SHA-256 for delta sync & conflict detection |
| `version` | `INTEGER` | `DEFAULT 1` | Optimistic concurrency counter |
| `is_deleted` | `BOOLEAN` | `DEFAULT FALSE` | Tombstone for offline sync & Trash |
| `updated_at` | `TIMESTAMP` | `NOT NULL` | UTC |

**Indexes:** `UNIQUE(user_id, path)`, `INDEX(user_id, parent_path, is_deleted)`, `INDEX(user_id, updated_at)`.

### 2.4 `settings`
- `id` (UUID PK), `user_id` (FK), `category` (VARCHAR 64), `key` (VARCHAR 128), `value_json` (JSONB/TEXT), `updated_at` (TIMESTAMP).
- **Constraint:** `UNIQUE(user_id, key)`.

### 2.5 `snapshots`
- `id` (UUID PK), `user_id` (FK), `label` (VARCHAR 120), `payload_blob_key` (TEXT, gzipped JSON manifest), `node_count` (INT), `size_bytes` (BIGINT), `created_at` (TIMESTAMP).

### 2.6 `notifications`
- `id` (UUID PK), `user_id` (FK), `app_id` (VARCHAR 64), `level` (`info|success|warning|error`), `title` (VARCHAR 160), `body` (TEXT), `is_read` (BOOLEAN), `created_at` (TIMESTAMP).

### 2.7 `mcp_connections` (New in v2.0)
- `id` (UUID PK), `user_id` (FK), `name` (VARCHAR 100), `transport` (`sse|streamable_http`), `endpoint_url` (TEXT), `encrypted_credentials` (TEXT), `enabled` (BOOLEAN), `created_at` (TIMESTAMP).

---

## 3. Client-Side IndexedDB Schema (Dexie.js)

```ts
db.version(1).stores({
  fsNodes: '++localId, &path, parentPath, nodeType, updatedAt, syncStatus',
  syncOutbox: '++seq, nodePath, opType, createdAt',
  settings: '&key, category, updatedAt',
  notifications: '++id, isRead, createdAt',
  highScores: '++id, gameId, score, achievedAt',
});
```

---

## 4. Migration Commands (Alembic)

```bash
alembic init backend/app/db/migrations
alembic revision --autogenerate -m "initial_webos_v2_schema"
alembic upgrade head
```
