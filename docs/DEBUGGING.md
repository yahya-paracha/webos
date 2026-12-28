# Debugging, Observability & Troubleshooting Runbook — WebOS v2.0

## 1. Local Debugging Toolkit

- **Frontend:**
  - **React DevTools** + **Zustand DevTools** (Redux DevTools middleware enabled in `import.meta.env.DEV` to inspect every window/VFS state action).
  - **Application Tab -> IndexedDB (`WebOS_VFS`)** to inspect local files and `syncOutbox` queue directly.
  - **Built-in OS Debug Overlay (`Ctrl+Shift+D`):** Toggles FPS meter, active window z-index map, and sync queue count.
- **Backend:**
  - Structured JSON logs via `structlog` with per-request `request_id`.
  - FastAPI interactive Swagger UI at `http://127.0.0.1:5050/docs`.
- **Production Observability:**
  - `@sentry/react` (frontend ErrorBoundary & unhandled promise rejections) + `sentry-sdk` (backend 500s).

---

## 2. Common Issues & Rapid Fixes

| Symptom | Likely Root Cause | Resolution |
| :--- | :--- | :--- |
| **Browser app shows blank white/grey box** | Target site sends `X-Frame-Options: DENY` or `frame-ancestors 'none'` | Expected browser security behavior; display WebOS fallback banner with "Open in New Tab" button. |
| **CORS error on `localhost:5173 -> 5050`** | `WEBOS_CORS_ORIGINS` missing Vite origin or `credentials: true` mismatch | Set `WEBOS_CORS_ORIGINS=http://localhost:5173` and configure Vite `/api` dev proxy. |
| **SQLite `database is locked`** | Concurrent writes without WAL mode or busy timeout | Enable `PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;` on connection init (or use PostgreSQL in prod). |
| **Window drag feels laggy** | Re-rendering entire desktop tree on `onDrag` | Keep drag position inside `react-rnd` local transform and commit final `(x, y)` to Zustand only on `onDragStop`. |
| **Chess AI freezes the OS UI** | Minimax running on main JS thread | Move AI search into `chessWorker.ts` via `comlink`. |
| **Sync stuck in `pending` state** | Expired access token or offline network | Inspect `syncOutbox` in IndexedDB; verify `/api/auth/refresh` returns 200 and Socket.IO handshake succeeds. |
| **MCP tool call fails with CORS** | Browser calling external MCP server directly | Route external MCP requests through backend `/api/mcp/proxy`. |

---

## 3. Diagnostic Commands

```bash
# Check backend health & active config
curl -s http://127.0.0.1:5050/api/health | jq

# Inspect frontend bundle sizes (find heavy non-lazy imports)
cd frontend && pnpm build && npx vite-bundle-visualizer

# Verify no secrets or .db files are tracked in Git
git ls-files | grep -E '\.(db|env|pyc)$'
```
