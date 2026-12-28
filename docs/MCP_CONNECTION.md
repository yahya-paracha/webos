# Model Context Protocol (MCP) Architecture — ARIA AI Assistant

## 1. Vision: From Command Parser to Real AI OS Agent

In v1.0, `js/aria.js` was a local conversational helper with hardcoded commands.
In v2.0, **ARIA** becomes an **MCP Host & Client**, enabling it to safely control WebOS itself AND connect to external MCP servers (GitHub, Web Search, Notion, Google Drive, Databases) using the open **Model Context Protocol (JSON-RPC 2.0)**.

---

## 2. MCP Architecture in WebOS

```mermaid
flowchart LR
  User["User in ARIA Chat"] --> ARIA["ARIA Agent (Vercel AI SDK)"]
  ARIA --> Host["WebOS MCP Host"]
  Host --> Builtin["In-Browser WebOS MCP Server"]
  Host --> Gateway["Backend MCP Proxy (/api/mcp)"]
  Builtin --> VFS["VFS Tools (read/write/search)"]
  Builtin --> WM["Window & Theme Tools"]
  Gateway --> Ext1["External MCP Server (GitHub / Docs)"]
  Gateway --> Ext2["Custom User MCP Server (Streamable HTTP / SSE)"]
```

---

## 3. Built-in WebOS MCP Server (Exposed Tools & Resources)

WebOS exposes its own kernel capabilities as standard MCP Tools so ARIA (or even an external IDE/agent if enabled) can interact with the OS cleanly:

| Tool Name | Tier | Description |
| :--- | :--- | :--- |
| `vfs_list_dir` | Read (Auto) | List files and folders at a VFS path |
| `vfs_read_file` | Read (Auto) | Read UTF-8 contents of a file |
| `vfs_search` | Read (Auto) | Full-text search across VFS |
| `wm_list_windows` | Read (Auto) | Inspect currently open windows & active app |
| `wm_open_app` | Action (Auto) | Launch an app (e.g., `text-editor`, `terminal`, `chess`) with optional file path |
| `wm_arrange_windows` | Action (Auto) | Tile/snap two apps side-by-side (e.g., Editor left + Terminal right) |
| `settings_set_theme` | Action (Auto) | Switch OS theme (`dark`, `light`, `cyberpunk`, `retro`, `forest`) |
| `vfs_write_file` | Mutating (Confirm) | Create or overwrite a file in VFS (shows diff preview card) |
| `vfs_delete_node` | Destructive (Confirm) | Move file/folder to Trash (requires explicit user click) |
| `terminal_exec` | Mutating (Confirm) | Run a shell command in the virtual terminal |

### MCP Resources Exposed
- `webos://vfs/{path}` — Live file contents
- `webos://system/state` — Open windows, active theme, storage usage, sync status

---

## 4. Human-in-the-Loop Permission Gate

Security is mandatory for AI OS automation:
1. **Tier 1 (Read-Only):** Auto-approved by default (configurable in Settings -> ARIA).
2. **Tier 2 (UI Actions):** Opening/tiling windows or switching themes runs smoothly with an "Undo" toast.
3. **Tier 3 (File Writes, Deletes, External MCP Calls):** Triggers a **Radix Dialog Confirmation Card** showing the exact tool name, target path/server, and JSON arguments before execution.

---

## 5. Connecting External MCP Servers

Users can add remote MCP servers in **Settings -> MCP Connections**:
- **Supported Transports:** Streamable HTTP (recommended) and SSE.
- **CORS & Secret Protection:** External MCP servers requiring API keys route through the backend `POST /api/mcp/proxy` so bearer tokens stay encrypted on the server and never expose in browser DevTools.
- **Tool Discovery:** On connect, the client calls `tools/list`, caches schemas with Zod validation, and displays toggle switches per tool so users control exactly what ARIA can invoke.
