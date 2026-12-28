# External & Platform Integrations — WebOS v2.0

## 1. AI & LLM Providers (for ARIA)
- **Primary SDK:** Vercel AI SDK (`ai`) supporting streaming responses, tool calling, and structured outputs.
- **Supported Backends:**
  - **Google Gemini** (`@ai-sdk/google` — default fast/multimodal model)
  - **OpenAI / Anthropic / Local Ollama** (user-configurable via BYOK — Bring Your Own Key — or backend proxy).
- **Offline Fallback:** When offline or without an API key, ARIA gracefully falls back to a fast local fuzzy command launcher (`cmdk` + deterministic intents) so the assistant never breaks.

---

## 2. Cloud Storage & Backup Providers
- **Native Sync:** Built-in WebOS Backend (`/api/sync`) with SQLite/PostgreSQL + S3/Cloudflare R2 for binary blobs.
- **Optional External Mounts (Phase 2):**
  - **GitHub Integration:** Clone public repos into `/home/user/projects` and open them directly in WebOS Text Editor (Monaco).
  - **Google Drive / Dropbox OAuth2:** Mount a cloud folder inside File Manager.

---

## 3. Desktop Widget Live Data Integrations
- **Weather Widget:** Open-Meteo API (free, no API key required, privacy-friendly) with geolocation opt-in and city search fallback (defaulting gracefully without tracking).
- **System Monitor Widget:** Browser `navigator.hardwareConcurrency`, `performance.memory` (when supported), IndexedDB `navigator.storage.estimate()`, and backend sync latency ping.
- **Calendar & Sticky Notes Widgets:** Persisted in VFS (`/home/user/.widgets/`) and synced across devices.

---

## 4. Browser Platform & PWA Integrations
- **Progressive Web App (PWA):** `vite-plugin-pwa` with Web App Manifest (`display: "standalone"`) so users can install WebOS to their real desktop dock/taskbar.
- **Host File Import/Export:** HTML5 Drag & Drop + File System Access API (`showOpenFilePicker` with fallback `<input type="file">`) for importing local files into WebOS VFS.
- **Clipboard API:** `navigator.clipboard` for seamless copy/paste between host OS and WebOS Text Editor, Terminal, and Calculator.
- **Web Notifications API:** Optional native OS notifications when a background sync completes or a Chess turn arrives while the tab is unfocused.
