# WebOS — Browser-Based Desktop Operating System (v2.0 Blueprint)

> A modern, full-featured desktop operating system running directly inside the browser — featuring a tiling/floating window manager, persistent virtual filesystem, 13+ built-in applications, real-time cloud sync, and **ARIA**, an MCP-powered AI OS assistant.

[![TypeScript](https://img.shields.io/badge/Frontend-TypeScript%20%2B%20React%2019-3178C6?logo=typescript)](#)
[![Vite](https://img.shields.io/badge/Bundler-Vite%206-646CFF?logo=vite)](#)
[![Backend](https://img.shields.io/badge/Backend-Python%20FastAPI%20%2F%20Flask-009688?logo=python)](#)
[![MCP](https://img.shields.io/badge/AI-Model%20Context%20Protocol-111827)](#)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](#)

---

## What Changed from v1.0 to v2.0

| Area | v1.0 (Current Repo) | v2.0 (Target Architecture) |
| :--- | :--- | :--- |
| **Frontend Stack** | Vanilla HTML5/CSS3/JS (ES2020 IIFEs on `window.*`, no bundler) | **TypeScript 5 + React 19 + Vite 6 + Tailwind CSS v4 + Zustand** |
| **Persistence** | `localStorage` (~5 MB limit) + raw SQLite mirror | **IndexedDB (Dexie.js) / OPFS** offline-first + SQLAlchemy 2.0 / Alembic |
| **Backend API** | Flask 2.3+ (`server.py`, port `5050`), raw SQLite, no migrations | **FastAPI** (or hardened Flask 3) + OpenAPI 3.1 + Socket.IO / WebSockets |
| **Security** | `?token=` query auth, default `webos`/`webos` seed, committed `webos.db` | **Argon2id**, HttpOnly Secure cookies + rotating JWTs, CSP, clean `.gitignore` |
| **App Engines** | Hand-rolled textarea editor, basic terminal, simple canvas | **Monaco Editor**, **xterm.js**, **Konva**, **Howler.js**, **chess.js**, **mathjs** |
| **ARIA AI** | Static local command parser (`js/aria.js`) | **MCP-powered Agent** (Model Context Protocol + streaming LLM tools) |
| **Quality & CI** | 0 automated tests, manual `<script defer>` ordering | **Vitest + React Testing Library + Playwright E2E + Pytest + GitHub Actions** |

---

## Built-in Applications (13 Core Apps)

1. **File Manager** — Dual-pane tree + virtualized grid, drag-and-drop, breadcrumbs, binary/hex preview, cloud sync badges.
2. **Text Editor** — Multi-tab Monaco Editor with syntax highlighting, regex search/replace, autosave, Markdown preview.
3. **Terminal** — `xterm.js` shell with 30+ POSIX-like commands, pipes (`|`), redirects (`>`), command history, and themes.
4. **Browser** — Tabbed web viewer with bookmarks, history, URL validation, and hardened iframe sandboxing.
5. **OsPaint** — Konva-powered 2D studio with layers, brush/shapes/fill/text, color history, undo/redo, PNG/SVG export.
6. **SoundWave** — Howler.js + WebAudio music player with playlists, 10-band EQ presets, and real-time frequency visualizer.
7. **Calculator** — Standard + scientific modes powered by `mathjs`, expression history, memory registers, keyboard input.
8. **ARIA (AI Assistant)** — Conversational OS copilot connected to WebOS tools and external servers via **MCP**.
9. **OsStore** — Curated app marketplace with install/uninstall, permissions review, ratings, and sandboxed third-party apps.
10. **Settings** — Theme engine (Dark, Light, Cyberpunk, Retro, Forest), wallpapers, account/sessions, sync, accessibility.
11. **OsChess** — FIDE-compliant chess (`chess.js`) with Web Worker minimax/alpha-beta AI, opening book, PGN export, clocks.
12. **OsTetris** — SRS rotation, wall kicks, 7-bag randomizer, ghost piece, hold queue, T-spin/combo scoring, leaderboard.
13. **OsMinesweeper** — Beginner/Intermediate/Expert/Custom grids, first-click safety, chord click, classic & modern skins.

---

## Quick Start

### 1. Frontend (v2 TypeScript + React + Vite)
```bash
cd frontend
pnpm install
pnpm dev
# Opens http://localhost:5173
```

### 2. Backend (Python API + Cloud Sync)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 5050
# Legacy v1 Flask server: python server.py (runs on http://127.0.0.1:5050)
```

---

## Documentation Index

| Document | Purpose |
| :--- | :--- |
| `AGENTS.md` | AI coding agent rules, engineering standards, and repo conventions |
| `docs/PRD.md` | Product requirements, user personas, feature specs, and KPIs |
| `docs/DESIGN.md` | Design tokens, 5-theme system, typography, and window UI specs |
| `docs/ARCHITECTURE.md` | Frontend TS/React migration, VFS sync engine, IPC, and backend design |
| `docs/DATABASE.md` | Relational schema, Alembic migrations, and client IndexedDB/OPFS model |
| `docs/API.md` | REST & WebSocket endpoint contracts (auth, fs, settings, sync, notifications) |
| `docs/PROJECT_IMPLEMENTATION.md` | Full v1 repo audit, 60+ library/skill stack, and 8-week migration roadmap |
| `docs/SETUP.md` | Repo cleanup, environment variables, Docker, and production deployment |
| `docs/FEATURE_DEVELOPMENT.md` | Typed App SDK guide for building and upgrading WebOS apps |
| `docs/AUTHENTICATION_SECURITY.md` | Auth overhaul, security audit fixes, CSP, and app sandboxing |
| `docs/MCP_CONNECTION.md` | Model Context Protocol architecture for ARIA AI OS automation |
| `docs/INTEGRATIONS.md` | LLM providers, OAuth, S3/R2 storage, weather/news widgets, PWA APIs |
| `docs/TESTING_QA.md` | Unit, integration, E2E Playwright, and backend Pytest QA strategy |
| `docs/DEBUGGING.md` | Logging, Sentry, DevTools, and troubleshooting runbook |
| `docs/BRANDING.md` | Product identity, naming, logo system, voice/tone, and GitHub polish |

---

## License

MIT License — Copyright (c) 2025–2026 Muhammad Yahya Paracha.
