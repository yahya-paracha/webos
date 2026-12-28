# AGENTS.md — AI Coding Agent & Contributor Governance

This file defines mandatory rules for AI coding agents (Claude Code, Cursor, Google Antigravity, Copilot, Gemini) and human contributors working on `yahya-paracha/webos`.

---

## 1. Project Context & Mission

- **Repository:** `yahya-paracha/webos`
- **Goal:** Evolve WebOS from a vanilla HTML/CSS/JS prototype (v1.0) into a production-grade **TypeScript + React 19 + Vite 6** browser desktop OS with a hardened **Python (FastAPI/Flask)** sync backend and an **MCP-powered AI assistant (ARIA)**.
- **Source of Truth:** Always check `docs/ARCHITECTURE.md`, `docs/API.md`, and `docs/DATABASE.md` before modifying contracts.

---

## 2. Non-Negotiable Repository Hygiene Rules

1. **NEVER commit runtime/build artifacts:**
   - Forbidden: `*.db`, `*.db-shm`, `*.db-wal`, `__pycache__/`, `.env`, `node_modules/`, `dist/`, stray files (e.g., `backend/26.1`).
2. **NEVER rely on global `window.*` singletons in v2 code:**
   - Legacy v1 modules (`window.WindowManager`, `window.FileSystem`, `window.Backend`) must be migrated to typed ES modules, React Context, and Zustand stores.
3. **Strict TypeScript Everywhere:**
   - `"strict": true`, `"noUncheckedIndexedAccess": true`.
   - Zero `any` in new code; use `unknown` + Zod runtime validation at API, VFS, and MCP boundaries.
4. **No Unsanitized HTML or Unsafe Token Passing:**
   - Never pass auth tokens in URL query strings (`?token=`).
   - Always sanitize user-generated HTML/Markdown with `DOMPurify`.
   - Every external URL loaded in the Browser app must run inside a restricted `sandbox` iframe.

---

## 3. Target Directory Structure (v2.0)

```text
webos/
├── AGENTS.md
├── README.md
├── .gitignore
├── docker-compose.yml
├── docs/                        # 14 architecture, product & ops specs
├── frontend/                    # Vite + React 19 + TypeScript + Tailwind v4
│   ├── src/
│   │   ├── kernel/              # WindowManager, VFS, EventBus, Shortcuts, Boot
│   │   ├── store/               # Zustand slices (windows, fs, theme, auth, notifications)
│   │   ├── components/          # Shell UI (Desktop, Taskbar, StartMenu, WindowFrame, Widgets)
│   │   ├── apps/                # 13 modular app packages (fileManager, terminal, aria, etc.)
│   │   ├── mcp/                 # MCP client, tool registry, permission prompts
│   │   ├── services/            # API client, Socket.IO sync, Dexie IndexedDB
│   │   └── styles/              # Design tokens & 5 themes
│   └── tests/                   # Vitest unit + Playwright E2E
└── backend/                     # FastAPI / Flask + SQLAlchemy + Alembic
    ├── app/
    │   ├── api/                 # auth, filesystem, settings, sync, notifications, mcp
    │   ├── core/                # config, security, rate_limit, logging
    │   ├── db/                  # models, session, migrations/
    │   └── services/            # sync_engine, storage, realtime
    └── tests/                   # Pytest suite
```

---

## 4. Coding Conventions

- **Frontend Naming:** Components in `PascalCase.tsx`, hooks in `useCamelCase.ts`, Zustand stores in `*Store.ts`, types in `*.types.ts`.
- **Backend Naming:** PEP 8 (`snake_case`), full Python 3.11+ type hints, Pydantic v2 request/response schemas.
- **Commits:** Conventional Commits (`feat(wm): add snap-to-quadrant preview`, `fix(auth): remove query token extraction`, `docs(api): align port 5050 spec`).
- **Styling:** Tailwind CSS v4 utility classes + semantic CSS custom properties (`--surface-window`, `--accent-primary`) so all 5 themes work automatically without hardcoded hex colors in components.

---

## 5. Agent Workflow Checklist (Before Finishing Any Task)

1. Read relevant `docs/*.md` before coding.
2. Keep changes scoped to one feature/module per PR.
3. Run static checks & tests before reporting completion:
   - Frontend: `pnpm typecheck && pnpm lint && pnpm test`
   - Backend: `ruff check . && pytest`
4. Update `docs/API.md` or `docs/DATABASE.md` if any endpoint or schema changed.
5. Never fabricate features, metrics, or test passes. Report any skipped check explicitly.

---

## 6. Recommended Agent Skills to Enable

- `frontend-design` / `tailwind-v4-design-system` — Theme-safe desktop glassmorphism & responsive window chrome.
- `typescript-strict-refactor` — Incremental migration of vanilla IIFE `js/*.js` to typed React modules.
- `fastapi-sqlalchemy-alembic` — Async API, schema migrations, and Pydantic validation.
- `mcp-server-builder` — Building and testing ARIA's Model Context Protocol tools.
- `playwright-e2e-testing` — Automated drag/resize/snap/boot browser verification.
- `security-audit-owasp` — Auth, CSP, XSS, and iframe sandbox hardening.
