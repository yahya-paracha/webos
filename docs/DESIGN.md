# Design System & UI/UX Specification — WebOS v2.0

## 1. Design Philosophy

WebOS combines the **spatial clarity of macOS/Windows 11**, the **tactile precision of modern developer tools (Linear/Raycast)**, and **expressive multi-theme personality**. Every surface must feel responsive, legible, and calm — never cluttered.

---

## 2. Semantic Design Tokens (Tailwind CSS v4 + CSS Variables)

Never hardcode colors in components. All 5 themes override a single set of semantic CSS custom properties in `src/styles/themes.css`:

| Token | Dark (Default) | Light | Cyberpunk | Retro | Forest |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `--bg-desktop` | `#0B0F19` | `#EEF2F7` | `#090514` | `#008080` | `#0D1B14` |
| `--surface-window` | `rgba(20, 25, 38, 0.88)` | `rgba(255, 255, 255, 0.90)` | `rgba(18, 10, 36, 0.90)` | `#C0C0C0` | `rgba(19, 34, 26, 0.90)` |
| `--surface-elevated` | `#1A2234` | `#FFFFFF` | `#241447` | `#DFDFDF` | `#1C3125` |
| `--border-subtle` | `rgba(255, 255, 255, 0.10)` | `rgba(15, 23, 42, 0.10)` | `rgba(255, 42, 133, 0.35)` | `#808080` | `rgba(134, 239, 172, 0.16)` |
| `--text-primary` | `#F8FAFC` | `#0F172A` | `#F5F3FF` | `#000000` | `#ECFDF5` |
| `--text-muted` | `#94A3B8` | `#475569` | `#C4B5FD` | `#404040` | `#86EFAC` |
| `--accent-primary` | `#3B82F6` | `#2563EB` | `#FF2A85` | `#000080` | `#22C55E` |
| `--accent-secondary` | `#06B6D4` | `#0891B2` | `#00F0FF` | `#800080` | `#EAB308` |
| `--radius-window` | `12px` | `12px` | `4px` | `0px` | `14px` |
| `--blur-surface` | `18px` | `16px` | `12px` | `0px` | `18px` |

> **Contrast Rule:** All `--text-primary` on `--surface-window` combinations must meet **WCAG 2.1 AA (>= 4.5:1)**.

---

## 3. Typography System

Loaded via `@fontsource` (self-hosted for offline reliability & zero layout shift, replacing external Google Fonts links):
- **UI & Headings:** `Inter Variable` (400, 500, 600, 700)
- **Code, Terminal & Hex Viewer:** `JetBrains Mono` (400, 500, 600)
- **Retro Theme & Arcade Games:** `Press Start 2P` (400)

| Role | Size | Line Height | Weight |
| :--- | :--- | :--- | :--- |
| Window Title | `13px` | `18px` | `600` |
| App Section Heading | `18px` | `24px` | `600` |
| UI Body / Menu Item | `13px`–`14px` | `20px` | `400`–`500` |
| Taskbar Clock / Badge | `12px` | `16px` | `500` (tabular-nums) |
| Terminal / Code | `13px` | `1.5` | `400` |

---

## 4. Window Chrome & Spatial Layout

- **Titlebar Height:** `36px` fixed, drag handle across entire bar except controls.
- **Window Controls:** Minimize, Maximize/Restore, Close (with `aria-label` and tooltips). Optional macOS-style traffic lights toggle in Settings.
- **Snap Zones:** Dragging within `16px` of left/right/top edges or corners displays a translucent snap preview ghost (`--accent-primary` at 18% opacity + 2px border).
- **Taskbar:** `48px` height, bottom-docked (configurable floating dock vs full-width bar), `z-index: 9000`.
- **Z-Index Layers:**
  - `0–10`: Wallpaper & Parallax layer
  - `20–50`: Desktop icons & Widgets
  - `100–8000`: Application windows (managed dynamically by WindowManager)
  - `9000`: Taskbar
  - `9500`: Start Menu, Command Palette (`Ctrl+K`), Context Menus
  - `9800`: Notification Toasts & ARIA Drawer
  - `10000`: Boot Screen, Lock Screen, System Modals

---

## 5. Motion & Micro-Interactions (`framer-motion`)

- **Window Open:** Scale `0.95 -> 1`, opacity `0 -> 1`, `160ms` spring (`stiffness: 420, damping: 32`).
- **Window Minimize:** Animate toward its taskbar pill bounding box (`180ms` ease-in).
- **Reduced Motion:** Respect `prefers-reduced-motion: reduce` and the Settings animation toggle by disabling blur animations and parallax.

---

## 6. Accessibility & Keyboard First

- Focus ring: `2px solid var(--accent-primary)` with `2px` offset on `:focus-visible`.
- Every context menu, dialog, and dropdown uses **Radix UI** primitives for automatic focus trapping, Escape-to-close, and arrow-key navigation.
- Global shortcuts (`Ctrl+K` Command Palette, `Alt+Tab` Window Switcher, `Win/Meta+D` Show Desktop, `F11` Maximize active window) remain active and conflict-free.
