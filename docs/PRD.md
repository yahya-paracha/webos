# Product Requirements Document (PRD) — WebOS v2.0

**Product:** WebOS (Browser-Based Desktop Operating System)
**Owner:** Muhammad Yahya Paracha (`yahya-paracha/webos`)
**Status:** v2.0 Upgrade Specification
**Last Updated:** December 2026

---

## 1. Executive Summary

WebOS v1.0 proved the concept of a full desktop operating system inside a browser tab — complete with a boot sequence, window manager, taskbar, start menu, virtual filesystem, 5 themes, 13 built-in apps, and a Python/SQLite sync backend.

WebOS v2.0 transforms that prototype into a **portfolio-defining, production-grade cloud desktop platform** by:
1. Migrating the frontend from unbundled Vanilla JS (`window.*` IIFEs) to **TypeScript + React 19 + Vite 6**.
2. Replacing `localStorage` limits with **IndexedDB / OPFS offline-first storage** and conflict-aware cloud sync.
3. Upgrading built-in apps with industry-grade engines (Monaco Editor, xterm.js, Konva, Howler.js, chess.js).
4. Turning **ARIA** into a real **Model Context Protocol (MCP)** AI desktop assistant capable of automating apps and files with user approval.
5. Hardening authentication, security, testing, and branding for public launch.

---

## 2. Target User Personas

| Persona | Profile | Primary Needs |
| :--- | :--- | :--- |
| **Power Developer / Student** | CS student or developer testing tools from any machine | Fast boot, real terminal (`xterm.js`), Monaco code editor, synced workspace across devices |
| **Tech Recruiter / Open-Source Reviewer** | Evaluates engineering depth on GitHub | Clean architecture, TypeScript strictness, live demo, tests, security hygiene, sharp UI |
| **AI-Native Tinkerer** | Uses AI assistants for daily workflows | ARIA assistant that actually reads VFS files, launches apps, runs tools via MCP |
| **Casual Browser User** | Wants distraction-free notes, music, paint, and classic games | Instant guest mode (no login required), themes, Chess/Tetris/Minesweeper, offline persistence |

---

## 3. Core Functional Requirements

### 3.1 Desktop Shell & Kernel
- **FR-01 Boot & Lock Screen:** Skippable/fast (<1.2s) animated boot sequence with guest mode and authenticated user login.
- **FR-02 Window Manager:** Smooth 60fps drag, 8-handle resize, minimize, maximize, snap (left/right/quadrants), z-index stacking, Alt+Tab switcher, and multi-workspace virtual desktops.
- **FR-03 Taskbar & Start Menu:** Pinned/running app pills, global Command Palette (`Ctrl+K` / `Cmd+K`), search across files + apps + settings, system tray (clock, network/sync status, audio, notifications), power menu.
- **FR-04 Virtual Filesystem (VFS):** Hierarchical POSIX-like paths (`/home/user/Documents`, `/Desktop`, `/Downloads`), drag-and-drop file upload from host OS, ZIP export, trash/recycle bin, and instant full-text search.
- **FR-05 Theme & Personalization Engine:** 5 curated themes (Dark, Light, Cyberpunk, Retro, Forest), dynamic wallpapers, reduced-motion toggle, font-size scaling.
- **FR-06 Notification Center & Widgets:** Toast notifications with action buttons, persistent notification history, draggable desktop widgets (Clock, Calendar, Weather, System Monitor, Sticky Notes).

### 3.2 Built-in Applications (13 Core Apps)
- **File Manager:** Tree + virtualized list/grid views, multi-select, copy/cut/paste, preview pane (image, markdown, code, hex).
- **Text Editor:** Monaco Editor, multi-tab, syntax highlighting (30+ languages), find/replace, autosave to VFS, live Markdown split preview.
- **Terminal:** `xterm.js` emulator wired to VFS (`ls`, `cd`, `cat`, `mkdir`, `rm`, `mv`, `cp`, `grep`, `find`, `tree`, pipes `|`, redirects `>`).
- **Browser:** Sandboxed iframe viewer with tabs, bookmarks, history, and clear messaging when target sites set `X-Frame-Options: DENY`.
- **OsPaint:** Konva canvas with layers, opacity, brush/eraser/shapes/text/fill, color swatches, undo/redo stack, PNG/JPG/SVG export to VFS.
- **SoundWave:** Howler.js audio player supporting VFS audio files + curated demo tracks, playlists, EQ presets, WebAudio canvas visualizer.
- **Calculator:** Standard + scientific (`mathjs`), history log, memory registers, copy-to-clipboard.
- **ARIA AI Assistant:** Streaming chat panel with MCP tool calling (read/write VFS files, open/tile windows, change themes, run safe terminal commands) with explicit user confirmation for destructive actions.
- **OsStore:** App catalog, one-click install/uninstall, permission manifest viewer, ratings, and sandboxed third-party web app registration.
- **Settings:** Appearance, Account & Active Sessions, Cloud Sync status & snapshots, Keyboard Shortcuts remapper, MCP Server connections, Accessibility.
- **Games Suite (OsChess, OsTetris, OsMinesweeper):** Web Worker AI for Chess (zero UI freeze), SRS Tetris with persistent leaderboards, Minesweeper with custom boards and timers.

### 3.3 Cloud Sync & Accounts
- **FR-07 Offline-First Guest Mode:** Full OS functionality without signing in, persisted locally in IndexedDB.
- **FR-08 Multi-Device Sync:** Authenticated users sync VFS files, settings, and snapshots with conflict detection (Last-Write-Wins or "Keep Both" copy) and real-time Socket.IO updates.

---

## 4. Non-Functional Requirements (SLAs)

| Category | Target Metric |
| :--- | :--- |
| **Performance** | Initial shell interactive < 1.5s on 4G; window drag/resize at 60fps; lazy-loaded app chunks (< 150 KB gzipped initial bundle) |
| **Storage** | Support >= 100 MB local VFS storage per user via IndexedDB/OPFS (up from 5 MB `localStorage`) |
| **Security** | Zero tokens in URLs, OWASP Top 10 mitigated, strict CSP, Argon2id password hashing, HttpOnly cookies |
| **Accessibility** | WCAG 2.1 AA contrast across all 5 themes, full keyboard navigation, ARIA roles on windows/menus |
| **Browser Support** | Latest 2 versions of Chrome, Edge, Firefox, Safari (desktop & tablet landscape) |
| **Reliability** | >= 80% unit test coverage on kernel/VFS/API; Playwright E2E suite passing in CI on every PR |

---

## 5. Release Milestones

- **Milestone 1 (Weeks 1–2):** Repo cleanup, security fixes, Vite + React + TypeScript shell, Window Manager & Theme Engine.
- **Milestone 2 (Weeks 3–4):** IndexedDB/OPFS VFS, FastAPI/SQLAlchemy backend + Alembic migrations, Cloud Sync.
- **Milestone 3 (Weeks 5–6):** Upgrade all 13 apps (Monaco, xterm.js, Konva, Howler, chess.js) with lazy loading.
- **Milestone 4 (Weeks 7–8):** ARIA MCP integration, OsStore sandboxing, Playwright E2E tests, Docker deploy & public launch.
