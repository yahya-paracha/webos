# Setup, Installation & Deployment Guide — WebOS v2.0

## 1. Prerequisites

- **Node.js:** `>= 20.18 LTS`
- **Package Manager:** `pnpm >= 9` (`corepack enable && corepack prepare pnpm@latest --activate`)
- **Python:** `>= 3.11` (with `uv` or `venv`)
- **Docker & Docker Compose:** Optional, recommended for one-command full-stack runs

---

## 2. Immediate Repo Cleanup (Run Once on Existing `webos` Repo)

Before starting v2 development, remove committed cache/database artifacts from Git tracking:

```bash
# 1. Remove tracked runtime files without deleting your local backup
git rm -r --cached backend/__pycache__ backend/api/__pycache__
git rm --cached backend/webos.db backend/webos.db-shm backend/webos.db-wal backend/26.1

# 2. Add a proper .gitignore
cat << 'EOF' > .gitignore
# Node / Frontend
node_modules/
dist/
.vite/
coverage/
playwright-report/

# Python / Backend
__pycache__/
*.py[cod]
.venv/
venv/
*.db
*.db-shm
*.db-wal

# Secrets & IDE
.env
.env.local
.DS_Store
.vscode/*
!.vscode/extensions.json
EOF

git add .gitignore
git commit -m "chore: remove committed sqlite db, pycache, and stray artifacts"
```

---

## 3. Frontend Setup (Install 50+ Curated Packages)

```bash
pnpm create vite@latest frontend -- --template react-ts
cd frontend

# Core UI, Tailwind v4, Windowing, Motion, Icons
pnpm add tailwindcss @tailwindcss/vite clsx tailwind-merge class-variance-authority \
  react-rnd framer-motion lucide-react cmdk sonner react-error-boundary \
  @radix-ui/react-context-menu @radix-ui/react-dropdown-menu @radix-ui/react-dialog \
  @radix-ui/react-tabs @radix-ui/react-tooltip @radix-ui/react-switch

# State, VFS Storage, Networking, Validation, Workers
pnpm add zustand immer @tanstack/react-query @tanstack/react-virtual \
  dexie zod axios socket.io-client mitt comlink

# App Engines & Self-Hosted Fonts
pnpm add @monaco-editor/react @xterm/xterm @xterm/addon-fit konva react-konva \
  howler chess.js mathjs marked dompurify jszip date-fns \
  @fontsource-variable/inter @fontsource/jetbrains-mono @fontsource/press-start-2p

# ARIA AI & MCP SDK + Telemetry
pnpm add @modelcontextprotocol/sdk ai @ai-sdk/google @sentry/react

# Dev, Testing & Linting
pnpm add -D vitest @testing-library/react @testing-library/jest-dom jsdom \
  @playwright/test msw eslint prettier husky lint-staged @types/howler @types/dompurify
```

---

## 4. Backend Setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate   # Windows PowerShell: .\.venv\Scripts\Activate.ps1

pip install fastapi "uvicorn[standard]" pydantic pydantic-settings \
  sqlalchemy alembic argon2-cffi pyjwt python-socketio slowapi \
  structlog python-dotenv mcp sentry-sdk httpx pytest ruff
```

### Environment Variables (`backend/.env.example`)
```env
WEBOS_ENV=development
WEBOS_HOST=127.0.0.1
WEBOS_PORT=5050
WEBOS_DATABASE_URL=sqlite:///./webos.db
WEBOS_JWT_SECRET=replace-with-64-char-random-hex
WEBOS_CORS_ORIGINS=http://localhost:5173
WEBOS_ALLOW_DEMO_SEED=false
WEBOS_LOG_LEVEL=INFO
GEMINI_API_KEY=your-key-if-using-aria-cloud
```

---

## 5. Running Locally

```bash
# Terminal 1 — Backend API (port 5050)
cd backend && uvicorn app.main:app --reload --port 5050

# Terminal 2 — Frontend Vite Dev Server (port 5173, proxies /api -> 5050)
cd frontend && pnpm dev
```

---

## 6. Production Deployment Options

| Component | Recommended Free/Low-Cost Host | Notes |
| :--- | :--- | :--- |
| **Frontend (Static SPA)** | Vercel / Cloudflare Pages | Instant global CDN, preview URLs per PR |
| **Backend (FastAPI + WS)** | Render / Railway / Fly.io | Supports persistent WebSockets + Docker |
| **Database** | Neon / Supabase (PostgreSQL) | Replaces local SQLite in multi-user cloud mode |
| **Binary Blob Storage** | Cloudflare R2 / Supabase Storage | Zero-egress storage for OsPaint/SoundWave files |
