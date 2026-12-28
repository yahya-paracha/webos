# Testing & Quality Assurance Strategy — WebOS v2.0

## 1. Testing Pyramid & Targets

| Layer | Tools | Scope | Target Coverage |
| :--- | :--- | :--- | :--- |
| **Unit Tests** | `Vitest` (FE), `Pytest` (BE) | VFS path normalization, Zustand stores, `mathjs` calc, `chess.js` AI, password hashing, sync conflict resolver | `>= 85%` |
| **Component & API Integration** | `React Testing Library`, `MSW`, `httpx` | Window chrome, Context menus, Settings forms, all `/api/*` endpoints with test SQLite DB | `>= 80%` |
| **End-to-End (E2E)** | `Playwright` | Full boot -> login -> open 3 apps -> drag/snap -> create/save file -> reload persistence -> logout | Core user journeys (15+ specs) |
| **Visual & Accessibility** | `Playwright` + `@axe-core/playwright` | Snapshot checks across all 5 themes + zero critical WCAG AA violations | 5 themes verified |

---

## 2. Critical Test Scenarios (Must Pass on Every PR)

### Frontend (Vitest + Playwright)
1. **Boot & Guest Mode:** Boots cleanly without backend running; zero console errors.
2. **Window Lifecycle:** Open, drag, resize, minimize to taskbar, restore, snap left/right, maximize (`F11`), close.
3. **VFS Persistence:** Create file in Text Editor -> save -> reload page -> verify file exists in File Manager & Terminal (`cat`).
4. **Crash Isolation:** Throw error inside one app -> verify `<AppErrorBoundary>` catches it while Desktop/Taskbar stay functional.
5. **ARIA MCP Gate:** Ask ARIA to delete a file -> verify confirmation dialog blocks execution until user approves.
6. **Games Integrity:** OsChess legal move enforcement & checkmate detection; OsTetris 7-bag & line clear; OsMinesweeper first-click safety.

### Backend (Pytest)
1. **Auth Security:** Register, login, refresh rotation, reuse detection revokes session, `?token=` query param returns `401`, rate limiter triggers `429` after threshold.
2. **VFS Traversal Defense:** Attempts to read/write `../../etc/passwd` return `400/403`.
3. **Sync Conflict Handling:** Concurrent edits from 2 sessions produce deterministic conflict response without silent overwrite.

---

## 3. GitHub Actions CI Pipeline (`.github/workflows/ci.yml`)

```yaml
name: WebOS CI
on: [push, pull_request]
jobs:
  frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: 'pnpm' }
      - run: cd frontend && pnpm install --frozen-lockfile
      - run: cd frontend && pnpm typecheck && pnpm lint && pnpm test --run
      - run: cd frontend && pnpm build
  backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: { python-version: '3.11' }
      - run: cd backend && pip install -r requirements.txt pytest ruff httpx
      - run: cd backend && ruff check . && pytest -v
```
