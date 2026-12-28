# System Architecture — WebOS v2.0

## 1. High-Level Overview

WebOS v2.0 uses a **decoupled, offline-first client-server architecture** where the browser executes the full desktop shell, window manager, virtual filesystem, and apps locally, while the Python backend provides authentication, durable cloud sync, real-time notifications, and an MCP proxy/orchestrator for ARIA.

```mermaid
flowchart TB
  subgraph Client["Browser Client (TypeScript + React 19 + Vite 6)"]
    Shell["Desktop Shell (Taskbar, StartMenu, CommandPalette, Widgets)"]
    WM["Window Manager (Zustand + react-rnd)"]
    Apps["13 Lazy-Loaded Apps (Monaco, xterm, Konva, Howler, Chess Worker)"]
    ARIA["ARIA AI Panel + MCP Client"]
    VFS["Virtual Filesystem Engine (Dexie IndexedDB + OPFS)"]
    Sync["Sync Manager (TanStack Query + Socket.IO Client)"]
  end

  subgraph Backend["Backend Server (FastAPI / Flask + Uvicorn)"]
    API["REST API (/api/auth, /api/fs, /api/settings, /api/sync)"]
    WS["Realtime Hub (Socket.IO / WebSockets)"]
    MCPGW["MCP Gateway & Tool Broker"]
    DB[("SQLite WAL / PostgreSQL via SQLAlchemy 2.0 + Alembic")]
    Obj[("Object Storage (Local / S3 / R2) for Binary Blobs")]
  end

  Shell --> WM --> Apps
  Apps --> VFS
  ARIA --> MCPGW
  ARIA --> VFS
  VFS <--> Sync
  Sync <--> API
  Sync <--> WS
  API --> DB
  API --> Obj
```

---

## 2. Frontend Language & Framework Migration

### Why Migrate from Vanilla JS (v1) to TypeScript + React 19 + Vite 6 (v2)?
In v1.0, `index.html` manually loads 26 `<script defer>` files that mutate global `window.*` objects. As apps grow (57k+ claimed lines), this causes:
- Fragile script load-order dependencies (`themeEngine.js` must precede `windowManager.js`).
- Zero compile-time type safety across VFS paths, window state, and API payloads.
- Full DOM re-renders on state changes and memory leaks from uncleaned event listeners.
- No code splitting (all 13 apps + games load on initial page paint).

### v2.0 Frontend Layering
1. **Kernel Layer (`src/kernel/`):** Pure TypeScript modules (no React dependency) for VFS operations, EventBus (`mitt`), Shortcut Registry, and App Registry.
2. **State Layer (`src/store/`):** Modular **Zustand + Immer** stores:
   - `useWindowStore` (open windows, geometry, z-order, active workspace, snap state)
   - `useFileSystemStore` (cached directory tree, clipboard, active transfers, sync queue)
   - `useSessionStore` (user profile, auth status, online/offline indicator)
   - `useThemeStore` (theme ID, wallpaper, reduced motion, font scale)
   - `useNotificationStore` (toasts, unread history)
3. **App Runtime (`src/apps/`):** Every app is lazy-loaded via `React.lazy(() => import('./apps/chess'))`, wrapped in an **ErrorBoundary** so a crash in one app never crashes the OS desktop.
4. **Heavy Compute Offloading:** `OsChess` minimax/alpha-beta search and large VFS search/ZIP compression run inside dedicated **Web Workers** (`Comlink`) to keep the UI locked at 60fps.

---

## 3. Virtual Filesystem (VFS) & Offline-First Sync

- **Local Storage Engine:** Replace `localStorage` (5 MB limit, synchronous blocking) with **Dexie.js (IndexedDB)** for metadata/text files and **Origin Private File System (OPFS)** for large binary assets (images, audio, paint exports).
- **Dirty Queue & Sync Protocol:**
  1. Every local write (`writeFile`, `mkdir`, `move`, `delete`) commits immediately to IndexedDB with an incremented `local_version` and appends an operation to `sync_outbox`.
  2. When online and authenticated, `SyncManager` flushes `sync_outbox` to `POST /api/sync/push` and pulls remote deltas via `GET /api/sync/pull?since=<cursor>`.
  3. Conflicts are detected via SHA-256 `content_hash` + `version`; conflicting files are preserved as `filename (conflict YYYY-MM-DD).ext` so data is never silently lost.

---

## 4. Backend Architecture

### Recommended Path: Upgrade Flask (`backend/server.py`) -> FastAPI (or Hardened Flask 3)
The existing Flask backend (`server.py`, `auth.py`, `database.py`, `api/*.py`) is cleanly modularized by blueprint. You have two clean options:
- **Option A (Recommended for v2.0): FastAPI + SQLAlchemy 2.0 + Alembic + Pydantic v2** — Native async for LLM/MCP streaming, automatic OpenAPI Swagger docs at `/docs`, strict request validation, and high concurrency.
- **Option B (Fast Incremental Upgrade): Keep Flask 3 + SQLAlchemy + Marshmallow/Pydantic** — Reuse existing blueprints while fixing auth, migrations, and security first.

---

## 5. App Isolation & Security Boundary

- **First-party apps** run as isolated React subtrees inside `<AppErrorBoundary>` with typed capability props (`fs`, `wm`, `notify`).
- **Third-party OsStore apps** run inside sandboxed `<iframe sandbox="allow-scripts allow-forms">` containers communicating with the WebOS kernel exclusively via a structured `postMessage` JSON-RPC bridge with explicit user permission grants.
