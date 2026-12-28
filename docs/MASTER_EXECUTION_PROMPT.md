# Master Execution Guide & One-Shot Autonomous Prompt — WebOS v2.5

## Step 0: Prepare Your Repo (2 Minutes)

1. Extract `webos-v2-full-cloud-os-docs.zip` directly into the root of your local `yahya-paracha/webos` folder so you have:
   - `README.md`
   - `AGENTS.md`
   - `docs/` (all 16 specification `.md` files)
2. Open the repo in **Google Antigravity** (or Cursor / Claude Code).
3. Copy-paste the **One-Shot Autonomous Prompt** below and run it!

---

## Copy-Paste One-Shot Autonomous Prompt (All Phases, No Stopping)

```text
Read AGENTS.md and ALL specification files in docs/ (especially ADVANCED_CLOUD_OS.md, PROJECT_IMPLEMENTATION.md, ARCHITECTURE.md, PRD.md, API.md, DATABASE.md, AUTHENTICATION_SECURITY.md, MCP_CONNECTION.md, SETUP.md, FEATURE_DEVELOPMENT.md, DESIGN.md, INTEGRATIONS.md, TESTING_QA.md, DEBUGGING.md, and BRANDING.md) before writing code.

EXECUTION MODE — FULL AUTONOMOUS END-TO-END RUN:
Build the complete WebOS v2.5 Cloud & Hybrid Operating System in one continuous run. Do NOT stop between phases, do NOT ask for permission or confirmation, and do NOT leave stubs, TODOs, or placeholder UI. Fix every TypeScript, lint, build, and test error yourself before finishing.

Execute all layers cleanly:

1. Repository Cleanup:
   - Create root `.gitignore` and remove committed runtime artifacts (`backend/webos.db`, `webos.db-shm`, `webos.db-wal`, `__pycache__/`, `backend/26.1`) from Git tracking.

2. Frontend v2.5 (`frontend/` — Vite 6 + React 19 + TypeScript strict + Tailwind CSS v4):
   - Configure COOP/COEP headers in `vite.config.ts` so WebContainers and SharedArrayBuffer work cleanly.
   - Install and integrate the full library stack from `docs/SETUP.md` and `docs/PROJECT_IMPLEMENTATION.md` (react-rnd, framer-motion, lucide-react, Radix UI primitives, cmdk, sonner, react-error-boundary, zustand, immer, @tanstack/react-query, @tanstack/react-virtual, dexie, zod, axios, socket.io-client, mitt, comlink, @monaco-editor/react, @xterm/xterm, @xterm/addon-fit, konva, react-konva, howler, chess.js, mathjs, marked, dompurify, jszip, date-fns, @modelcontextprotocol/sdk, ai, @ai-sdk/google, @webcontainer/api, pyodide, yjs, y-webrtc, y-monaco, @novnc/novnc, vite-plugin-pwa, self-hosted @fontsource fonts, vitest, @testing-library/react, @playwright/test, msw).
   - Build the Desktop Shell: skippable boot screen, Desktop with wallpaper parallax & widgets (Clock, Calendar, Weather, System Monitor, Sticky Notes), Taskbar, Start Menu, `Ctrl+K` Command Palette (`cmdk`), Context Menus, Notification Center, Workspace Profiles (`Ctrl+Shift+1/2/3`), and all 5 themes (Dark, Light, Cyberpunk, Retro, Forest).
   - Build the Window Manager (Zustand + react-rnd + framer-motion: drag, 8-handle resize, minimize, maximize, snap zones, Alt+Tab switcher, per-app ErrorBoundary).
   - Build the Hybrid Virtual Filesystem: Dexie.js (IndexedDB) + OPFS + Chrome File System Access API ("Mount Local Folder" via `showDirectoryPicker`) + host drag-and-drop uploads + Trash + ZIP export.

3. All 13 Core Apps + 4 Next-Gen Apps (Lazy-Loaded, Fully Functional):
   - Core 13: File Manager (`@tanstack/react-virtual` + local folder mount), Text Editor (`@monaco-editor/react` + Yjs collaborative editing + Markdown preview), Terminal (`@xterm/xterm` + WebContainers Node/npm/Git mode + Pyodide real Python mode + POSIX VFS shell), Browser (tabs, bookmarks, history, hardened sandboxed iframe + Cloud Browser Stream toggle), OsPaint (`react-konva` layers + Yjs live drawing + PNG/SVG export), SoundWave (`howler` + WebAudio visualizer), Calculator (`mathjs`), Settings (themes, sessions, sync, MCP servers, Docker host config, shortcuts), OsStore (catalog + sandboxed plugin bridge + AI-generated apps), OsChess (`chess.js` + `comlink` Web Worker AI + Yjs multiplayer), OsTetris, OsMinesweeper, and ARIA AI Assistant (Vercel AI SDK + built-in WebOS MCP Server/Client + Instant AI App Builder that compiles & installs generated apps into OsStore/Desktop with Radix confirmation gates).
   - Cloud App Streamer (`CloudAppWindow`): noVNC / WebRTC viewer component that connects to backend Docker app containers (Chrome, VS Code, Antigravity/Linux desktop) with clean lifecycle controls (Launch, Fullscreen, Save Volume, Destroy on Close) and graceful offline fallback when Docker is unavailable.
   - Multiplayer Presence Bar (`y-webrtc`): live collaborator cursors & room invite link.

4. Chrome Bridge Extension (`extension/` — Manifest V3):
   - Scaffold a ready-to-load Chrome Extension (`manifest.json`, background service worker, popup UI) that syncs Chrome downloads to WebOS `/Downloads`, imports open Chrome tabs into WebOS Workspaces, and adds a right-click context menu ("Send to WebOS ARIA / Save to WebOS").

5. Hardened Backend & Container Orchestrator (`backend/` — FastAPI on Port 5050):
   - Upgrade `backend/` to FastAPI + uvicorn + Pydantic v2 + SQLAlchemy 2.0 + Alembic + argon2-cffi + PyJWT + python-socketio + slowapi + structlog + mcp + docker SDK + python-dotenv.
   - Implement all endpoints in `docs/API.md` plus `/api/containers/launch`, `/api/containers/list`, `/api/containers/{id}` (ephemeral Docker KasmVNC container lifecycle with `--cap-drop=ALL`, CPU/RAM limits, and user volume mount) and `/api/mcp/proxy`.
   - Enforce all security rules in `docs/AUTHENTICATION_SECURITY.md` (remove `?token=` query auth, HttpOnly Secure SameSite rotating refresh cookies + 15m access JWTs, gate demo seed behind `WEBOS_ALLOW_DEMO_SEED=true`, CSP headers, rate limiting, path traversal defense).
   - Create `backend/.env.example`, `docker-compose.yml` (frontend + backend + optional KasmVNC app container profile), and `docs/CHROME_EXTENSION_LOAD.md` instructions.

6. Tests, CI & Full Verification:
   - Write Vitest unit/component tests, Playwright E2E specs, Pytest API/security tests, and `.github/workflows/ci.yml`.
   - Run `pnpm typecheck`, `pnpm lint`, `pnpm test --run`, `pnpm build`, `ruff check .`, and `pytest -v`. Fix any errors until everything passes cleanly.
   - Provide a concise final verification report listing all created modules, passing test results, and exact local run commands.
```

---

## Quick Verification Checklist After Agent Finishes

- [ ] `cd frontend && pnpm dev` boots WebOS cleanly on `http://localhost:5173`
- [ ] Terminal runs both **WebContainers (`node -v`)** and **Pyodide (`python -c "import sys; print(sys.version)"`)**
- [ ] File Manager **"Mount Local Folder"** opens Chrome's real directory picker
- [ ] ARIA generates & installs a mini-app live into **OsStore** after confirmation dialog
- [ ] `extension/` loads cleanly in `chrome://extensions` (Developer Mode -> Load Unpacked)
- [ ] `cd backend && uvicorn app.main:app --reload --port 5050` serves `/docs` (Swagger UI) & `/api/health`
- [ ] `docker compose up` launches full stack with optional Cloud App Container streaming
