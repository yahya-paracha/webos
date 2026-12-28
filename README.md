# WebOS v2.5

> **Your full Cloud & Hybrid Desktop Operating System — right inside the browser.**

[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite 6](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![SQLAlchemy 2.0](https://img.shields.io/badge/SQLAlchemy-2.0-D71F00?logo=sqlalchemy&logoColor=white)](https://www.sqlalchemy.org)
[![Alembic](https://img.shields.io/badge/Alembic-Migrations-4B5563)](https://alembic.sqlalchemy.org)
[![WebContainers](https://img.shields.io/badge/WebContainers-Node%20%2F%20Git-111827)](https://webcontainers.io)
[![Pyodide](https://img.shields.io/badge/Pyodide-WASM%20Python-3776AB?logo=python&logoColor=white)](https://pyodide.org)
[![Yjs](https://img.shields.io/badge/Yjs-WebRTC%20CRDT-F59E0B)](https://yjs.dev)
[![Docker](https://img.shields.io/badge/Docker-KasmVNC-2496ED?logo=docker&logoColor=white)](https://www.docker.com)
[![MCP](https://img.shields.io/badge/ARIA-MCP%20Agent-8B5CF6)](https://modelcontextprotocol.io)

WebOS v2.5 is a production-grade **TypeScript + React 19 + Vite 6 + Tailwind CSS v4** browser desktop OS paired with a hardened **FastAPI** sync/container backend, **WebContainers** (in-browser Node.js/npm/Git), **Pyodide** (WASM Python), **Yjs WebRTC** multiplayer collaboration, a **Manifest V3 Chrome Bridge Extension**, **Docker KasmVNC** ephemeral cloud app streaming, and **ARIA** — an MCP-powered AI assistant & instant mini-app builder.

---

## Key Features

- **Desktop Shell & Window Manager:** Skippable boot screen, draggable/8-handle resizable windows (`react-rnd` + `framer-motion`), snap zones, `Alt+Tab` switcher, `Ctrl+K` Command Palette (`cmdk`), Radix context menus, Notification Center, Desktop Widgets (Clock, Calendar, Weather, System Monitor, Sticky Notes), **Workspace Profiles (`Ctrl+Shift+1/2/3`)**, and **5 Themes** (Dark, Light, Cyberpunk, Retro, Forest).
- **Hybrid Offline-First VFS:** **Dexie.js (IndexedDB)** + **OPFS** binary storage + native **Chrome File System Access API ("Mount Local Folder")** + host drag-and-drop uploads + Trash/restore + ZIP export.
- **Zero-Server Compute:** Run real **Node.js / npm / Git** via **WebContainers** (`COOP/COEP` enabled in `vite.config.ts`) and real **Python 3.12+** via **Pyodide (WASM)** directly inside the Terminal.
- **Real-Time Multiplayer (`Yjs` + `WebRTC`):** Share a `?room=` invite link for live peer cursors on the Desktop, collaborative **Text Editor (Monaco)**, shared **OsPaint** strokes, and P2P **OsChess**.
- **Cloud App Streamer (Docker + KasmVNC + noVNC):** Launch ephemeral **Chrome**, **VS Code**, **Ubuntu/Antigravity Desktop**, or **Blender** containers isolated with `--cap-drop=ALL`, `no-new-privileges`, `2g` RAM / `2` vCPU limits, persistent `/home/user` volume mounts, and graceful offline fallback when Docker isn't running.
- **ARIA AI Assistant & MCP App Builder:** Built-in WebOS MCP Server/Client with **Radix confirmation dialogs** for mutating/destructive VFS, terminal, and `osstore_scaffold_app` actions. Generates, validates, and installs live sandboxed mini-apps into **OsStore**! Optional BYOK Gemini streaming via Vercel AI SDK.
- **Hardened FastAPI Backend (Port `5050`):** SQLAlchemy 2.0 + Alembic migrations, **Argon2id** password hashing, 15m access JWTs + rotating `HttpOnly; SameSite=Lax` refresh cookies, `slowapi` rate limiting (`10/min` on auth), CSP & security headers, Socket.IO realtime hub, and path traversal protection. Zero `?token=` query auth.
- **PWA Ready:** Configured with `vite-plugin-pwa` for standalone desktop installation.

---

## Built-in Applications (13 Core + Cloud Apps)

| App | Highlights |
| :--- | :--- |
| **File Manager** | `@tanstack/react-virtual`, dual-pane tree + list, preview, **Mount Local Folder**, Trash, ZIP export |
| **Text Editor** | `@monaco-editor/react`, multi-tab, autosave, **Yjs CRDT** collab sync, sanitized Markdown preview (`marked` + `DOMPurify`) |
| **Terminal** | `@xterm/xterm` + `FitAddon`, 30+ POSIX commands, pipes/redirects, **Node (WebContainers)**, **Python (Pyodide)** |
| **Browser** | Multi-tab, bookmarks, history, hardened sandboxed iframe + **Cloud Browser Stream** toggle |
| **OsPaint** | `react-konva` multi-layer canvas, opacity, **Yjs live strokes**, undo/redo, PNG/SVG export to VFS |
| **SoundWave** | `howler` local audio playback + WebAudio synth, EQ presets, live canvas spectrum visualizer |
| **Calculator** | Standard + scientific (`mathjs`), history log, memory registers |
| **Settings** | 5 themes, layout toggles, **Workspaces**, **Cloud & Docker** status, account/sync, **MCP & ARIA BYOK**, accessibility |
| **OsStore** | App catalog, permissions viewer, sandboxed `postMessage` plugins, **ARIA AI-Generated Apps** |
| **OsChess** | `chess.js` + `comlink` Web Worker minimax AI, clocks, PGN export, **Yjs P2P multiplayer** toggle |
| **OsTetris** | 7-bag randomizer, ghost piece, hold (`C`), SRS wall kicks, persistent IndexedDB leaderboard |
| **OsMinesweeper** | Beginner/Intermediate/Expert/Custom, first-click safety, timer, chord click |
| **ARIA AI** | Vercel AI SDK + built-in WebOS MCP Server/Client + Instant AI App Builder with safety gates |
| **Cloud Apps** | Ephemeral Docker KasmVNC streamer (`@novnc/novnc`) for real Chrome, VS Code, Desktop, and Blender |

---

## Quick Start

### Windows PowerShell

```powershell
# Terminal 1 — Backend API (http://127.0.0.1:5050, Swagger at /docs)
cd c:\webos\backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 5050

# Terminal 2 — Frontend Dev Server (http://localhost:5173, COOP/COEP enabled)
cd c:\webos\frontend
npx --yes pnpm@9 install
npx --yes pnpm@9 dev
```

### macOS / Linux

```bash
# Terminal 1 — Backend API (http://127.0.0.1:5050, Swagger at /docs)
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 5050

# Terminal 2 — Frontend Dev Server (http://localhost:5173, COOP/COEP enabled)
cd frontend
pnpm install
pnpm dev
```

### Docker Compose (Full Stack + Optional Cloud Apps)

```bash
# Frontend + Backend
docker compose up --build

# Include optional KasmVNC Chrome container profile
docker compose --profile cloud-apps up --build
```

---

## Chrome Bridge Extension (`extension/`)

1. Open Google Chrome (or Edge / Brave) and go to `chrome://extensions`.
2. Enable **Developer mode** (top-right).
3. Click **Load unpacked** and select `extension/`.
4. Click the **WebOS Bridge** toolbar icon to sync recent downloads, import open tabs, or right-click any page/selection to **Send to WebOS ARIA**.

See [docs/CHROME_EXTENSION_LOAD.md](docs/CHROME_EXTENSION_LOAD.md) for full details.

---

## Testing & Verification

```bash
# Frontend
cd frontend
npx --yes pnpm@9 typecheck
npx --yes pnpm@9 lint
npx --yes pnpm@9 test --run
npx --yes pnpm@9 build

# Backend
cd backend
ruff check app tests
pytest -v
```

---

## Documentation (`docs/`)

| Document | Description |
| :--- | :--- |
| [docs/PRD.md](docs/PRD.md) | Product Requirements Document |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System Architecture & Layering |
| [docs/ADVANCED_CLOUD_OS.md](docs/ADVANCED_CLOUD_OS.md) | WebOS v2.5 Cloud & Hybrid OS Vision |
| [docs/API.md](docs/API.md) | REST & Socket.IO API Specification |
| [docs/DATABASE.md](docs/DATABASE.md) | SQLAlchemy 2.0, Alembic & Dexie.js Schema |
| [docs/AUTHENTICATION_SECURITY.md](docs/AUTHENTICATION_SECURITY.md) | Auth, Argon2id, Cookies, CSP & Rate Limiting |
| [docs/MCP_CONNECTION.md](docs/MCP_CONNECTION.md) | Model Context Protocol (MCP) Architecture for ARIA |
| [docs/PROJECT_IMPLEMENTATION.md](docs/PROJECT_IMPLEMENTATION.md) | Full Audit & Library Stack |
| [docs/SETUP.md](docs/SETUP.md) | Setup, Installation & Deployment Guide |
| [docs/FEATURE_DEVELOPMENT.md](docs/FEATURE_DEVELOPMENT.md) | Typed App SDK & Development Guide |
| [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) | External & Platform Integrations |
| [docs/CHROME_EXTENSION_LOAD.md](docs/CHROME_EXTENSION_LOAD.md) | Manifest V3 Chrome Extension Setup |
| [docs/DESIGN.md](docs/DESIGN.md) | Design System, Tokens & 5 Themes |
| [docs/BRANDING.md](docs/BRANDING.md) | Branding, Identity & Positioning |
| [docs/TESTING_QA.md](docs/TESTING_QA.md) | Testing Strategy & CI Pipeline |
| [docs/DEBUGGING.md](docs/DEBUGGING.md) | Debugging & Troubleshooting Runbook |
| [docs/MASTER_EXECUTION_PROMPT.md](docs/MASTER_EXECUTION_PROMPT.md) | v2.5 Master Execution Guide |

---

## License

MIT License — see repository for details.
