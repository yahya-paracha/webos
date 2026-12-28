# Advanced Cloud & Hybrid OS Architecture — WebOS v2.5 (Full Vision)

This document specifies the **next-generation capabilities** that elevate `yahya-paracha/webos` from a browser desktop simulation into a **real Cloud + Hybrid Operating System**.

---

## 1. Ephemeral Docker App Streaming ("Download, Work, Close")

Run real desktop applications (**Google Chrome**, **VS Code**, **Antigravity / Linux IDEs**, **Blender**, **Full Ubuntu/Alpine Desktop**) inside a WebOS `WindowFrame` without installing them on the user's laptop.

### How It Works
```mermaid
sequenceDiagram
  participant U as User in WebOS
  participant F as WebOS Frontend (WindowFrame)
  participant B as FastAPI Orchestrator (/api/containers)
  participant D as Docker Engine (KasmVNC / Selkies)
  participant V as Persistent User Volume (/home/user)

  U->>F: Click "Launch Real Chrome / Antigravity"
  F->>B: POST /api/containers/launch { image: "webos-app-chrome" }
  B->>D: Start ephemeral container with user volume mount + CPU/RAM limits
  D-->>B: Container ID + Ephemeral WebSocket/WebRTC stream URL
  B-->>F: Signed short-lived stream ticket
  F->>D: Render 60fps interactive app inside WindowFrame (noVNC / WebRTC)
  U->>F: Work, download files to /home/user, then click Close (X)
  F->>B: DELETE /api/containers/{id}
  B->>D: Flush volume & destroy container (zero leftover bloat!)
```

### Security & Resource Guardrails
- **Isolation:** `--cap-drop=ALL`, `--security-opt=no-new-privileges`, read-only rootfs except `/home/user` and `/tmp`.
- **Quotas:** `--memory=2g`, `--cpus=2`, idle auto-shutdown after 15 minutes of inactivity.
- **Graceful Fallback:** When Docker is not running (e.g., static Vercel demo), WebOS cleanly displays "Cloud Container Mode Offline — Connect Docker Host in Settings" without breaking any in-browser app.

---

## 2. Zero-Server Real Execution (In-Browser Compute)

Even with **zero backend servers**, WebOS executes real developer workloads natively inside Chrome using WebAssembly:

| Runtime | Library | What Users Can Run Inside WebOS |
| :--- | :--- | :--- |
| **WebContainers** | `@webcontainer/api` | Real Node.js, `npm`/`pnpm`, Vite dev servers, and Git repos directly in WebOS Terminal + live preview inside WebOS Browser! (Requires COOP/COEP headers: `Cross-Origin-Opener-Policy: same-origin` & `Cross-Origin-Embedder-Policy: require-corp`). |
| **Pyodide (WASM Python)** | `pyodide` | Real Python 3.12 interpreter inside Terminal & Text Editor with `numpy`, `pandas`, `matplotlib`, and `micropip` — zero backend compute cost. |
| **WebVM / v86 (Optional)** | `v86` | Boot a real Linux x86 terminal VM inside a WebOS window for systems/networking practice. |

---

## 3. Chrome Bridge Extension + Local PC Mount

### 3.1 WebOS Chrome Extension (`extension/` — Manifest V3 via `@crxjs/vite-plugin`)
- **Auto-Sync Chrome Downloads:** Listens to `chrome.downloads.onChanged` (when `state === 'complete'`) and pushes metadata/file links directly into WebOS `/Downloads` via `chrome.runtime` / WebSocket bridge.
- **1-Click Tab & Bookmark Import:** Pull open Chrome tabs into a WebOS Workspace or save bookmarks directly to WebOS Browser.
- **Quick-Send Selection:** Right-click any text/image on the web -> *"Send to WebOS ARIA"* or *"Save to WebOS Notes"*.

### 3.2 Native Local Folder Mount (File System Access API)
- Inside WebOS File Manager, click **"Mount Local Folder"** (`window.showDirectoryPicker()`).
- Reads/writes directly to a chosen folder on the user's real PC (e.g., `~/Projects/my-app`), letting users edit real local files inside WebOS Monaco Editor and run Git/Node tools seamlessly.

### 3.3 Optional Local PC Bridge Daemon (`bridge/`)
- A tiny opt-in local agent (`ws://127.0.0.1:5055`, paired via one-time 6-digit PIN) that lets WebOS launch local desktop apps (e.g., VS Code, Antigravity, local Ollama) or open local terminals on the user's own machine.

---

## 4. ARIA Instant AI App Builder (MCP + Live OsStore Compiler)

Turn ARIA into an **OS that builds its own apps**:
1. User prompts ARIA: *"Build me a Pomodoro Timer with ambient rain sounds and task list."*
2. ARIA calls the built-in MCP tool `osstore_scaffold_app` to generate a self-contained React + Tailwind component.
3. WebOS validates imports against an allowlist (preventing unsafe DOM/network escapes), bundles/compiles it in-browser (`esbuild-wasm` or sandboxed iframe runtime), and **installs it live into OsStore & the Desktop** with a generated icon!
4. Users can inspect code, edit it in Text Editor, export it, or uninstall it in one click.

---

## 5. Real-Time Multiplayer Desktop (Yjs CRDT + WebRTC)

- **Tech Stack:** `yjs` + `y-webrtc` + `y-monaco` + `y-indexeddb`.
- **Capabilities:**
  - Click **"Share Workspace"** -> generates a room link (`?room=webos-xyz`).
  - Live multi-user **cursors** on the Desktop and inside **Text Editor (Monaco)** and **OsPaint (Konva)**.
  - Real-time peer-to-peer **OsChess** matches and shared Sticky Notes.

---

## 6. Workspace Profiles, Real Browser Proxy & Native Packaging

- **Workspace Profiles & Time-Travel Snapshots:** Save & switch entire multi-window layouts (*Coding Mode*, *Study Mode*, *Focus Mode*) with `Ctrl+Shift+1/2/3`, plus 1-click snapshot rollback.
- **Real Browser Proxy / Stream Mode:** For sites that block iframes (`X-Frame-Options: DENY`), toggle **"Cloud Browser Mode"** to stream a real Playwright/Kasm Chromium tab inside the WebOS Browser window.
- **PWA + Tauri Desktop Packaging:**
  - `vite-plugin-pwa` for 1-click Chrome *"Install WebOS"* standalone app mode.
  - Optional `src-tauri/` wrapper (`@tauri-apps/api`) to ship native `.exe`, `.dmg`, and `.AppImage` builds from the exact same React + TypeScript codebase.
