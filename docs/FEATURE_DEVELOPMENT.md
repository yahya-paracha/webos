# Feature & App Development Guide — WebOS v2.0

## 1. The Typed WebOS App SDK

In v1.0, apps registered via `window.WindowManager.registerApp({ id, title, icon, render, onClose })`.
In v2.0, every app exports a strongly typed **`WebOSAppManifest`** and registers in `src/apps/registry.ts`:

```ts
import { lazy } from 'react';
import type { WebOSAppManifest } from '@/kernel/types';

export const notesManifest: WebOSAppManifest = {
  id: 'text-editor',
  title: 'Text Editor',
  category: 'productivity',
  icon: 'FileCode2',
  defaultSize: { width: 820, height: 560 },
  minSize: { width: 420, height: 300 },
  singleton: false,
  permissions: ['fs:read', 'fs:write', 'notifications:send'],
  fileAssociations: ['.txt', '.md', '.js', '.ts', '.py', '.json', '.css', '.html'],
  component: lazy(() => import('./TextEditorApp')),
};
```

---

## 2. Kernel Hooks Available to Every App

Apps never touch raw DOM globals or `localStorage`. Instead, they consume typed hooks:
- `useWindowContext()` — `{ windowId, isFocused, setTitle, close, minimize, maximize }`
- `useVFS()` — `{ readFile, writeFile, listDir, mkdir, move, remove, watchPath }`
- `useNotify()` — `notify({ level: 'success', title: 'Saved', body: 'notes.md' })`
- `useShortcut(combo, handler, { scope: 'window' })` — Scoped shortcuts that only fire when the app's window is focused!
- `useAppSettings(appId)` — Persisted per-app preferences synced to backend.

---

## 3. Step-by-Step: Adding a New Built-in App

1. **Create Folder:** `frontend/src/apps/<appId>/` with `index.ts` (manifest), `<AppName>App.tsx`, and `<AppName>.test.tsx`.
2. **Isolate Heavy Libraries:** Keep heavy dependencies (Monaco, Konva, xterm) strictly inside that app folder so Vite puts them in a lazy-loaded async chunk.
3. **Use Theme Tokens Only:** Style with Tailwind classes backed by CSS variables (`bg-[var(--surface-window)] text-[var(--text-primary)]`).
4. **Register Manifest:** Add to `src/apps/registry.ts` (automatically adds it to Start Menu, Command Palette, OsStore, and file associations).
5. **Write Tests:** Add at least 1 unit test (Vitest) and 1 launch/close E2E test (Playwright).

---

## 4. Upgrading the 13 Existing Apps — Key Priorities

| App | High-Impact v2 Upgrade |
| :--- | :--- |
| **Text Editor** | Swap textarea for `@monaco-editor/react`, add split Markdown preview (`marked` + `DOMPurify`) |
| **Terminal** | Swap custom div output for `@xterm/xterm` + `addon-fit`; add tab autocomplete & command history persistence |
| **File Manager** | Add `@tanstack/react-virtual`, host OS drag-and-drop upload, ZIP folder download (`jszip`), Trash restore |
| **OsPaint** | Rebuild on `react-konva` with true layer stack, blend modes, zoom/pan, PNG/SVG save to VFS |
| **SoundWave** | Use `howler` for cross-browser audio + `AnalyserNode` 60fps canvas spectrum |
| **OsChess** | Use `chess.js` rules + move minimax search into a `comlink` Web Worker so dragging windows never stutters |
| **Calculator** | Replace any manual/eval parser with `mathjs` safe sandboxed evaluation |
| **Browser** | Add URL validator, bookmark VFS sync, and helpful fallback card when a website blocks iframe embedding |
| **ARIA** | Wire to Vercel AI SDK streaming + MCP Tool Registry (see `docs/MCP_CONNECTION.md`) |

---

## 5. Third-Party Apps via OsStore (Plugin Sandbox)

External apps installed from OsStore run inside `<iframe sandbox="allow-scripts allow-forms">` and request capabilities through a versioned `postMessage` bridge:
- Host checks the app's approved `permissions` list before executing any VFS or notification call.
- Users can revoke permissions or uninstall any OsStore app in one click.
