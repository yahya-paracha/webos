import { useEffect, useState } from 'react';
import * as ContextMenu from '@radix-ui/react-context-menu';
import { AnimatePresence } from 'framer-motion';
import { APP_REGISTRY } from '@/apps/registry';
import { useWindowStore } from '@/store/windowStore';
import { useThemeStore } from '@/store/themeStore';
import { useNotificationStore } from '@/store/notificationStore';
import { useCollabStore } from '@/store/collabStore';
import { WindowFrame } from './WindowFrame';
import { Taskbar } from './Taskbar';
import { StartMenu } from './StartMenu';
import { CommandPalette } from './CommandPalette';
import { NotificationCenter } from './NotificationCenter';
import { DesktopWidgets } from './DesktopWidgets';
import { AppIcon } from './AppIcon';
import type { SnapZone, ThemeId } from '@/kernel/types';

function getSnapPreviewClass(zone: SnapZone): string {
  switch (zone) {
    case 'left':
      return 'top-2 left-2 bottom-14 w-[calc(50%-12px)]';
    case 'right':
      return 'top-2 right-2 bottom-14 w-[calc(50%-12px)]';
    case 'top-left':
      return 'top-2 left-2 h-[calc(50%-32px)] w-[calc(50%-12px)]';
    case 'top-right':
      return 'top-2 right-2 h-[calc(50%-32px)] w-[calc(50%-12px)]';
    case 'bottom-left':
      return 'bottom-14 left-2 h-[calc(50%-32px)] w-[calc(50%-12px)]';
    case 'bottom-right':
      return 'bottom-14 right-2 h-[calc(50%-32px)] w-[calc(50%-12px)]';
    case 'maximize':
      return 'top-2 left-2 right-2 bottom-14';
    default:
      return 'hidden';
  }
}

const DESKTOP_SHORTCUT_IDS = ['file-manager', 'text-editor', 'terminal', 'aria', 'browser', 'chess', 'cloud-apps', 'store'];

export function Desktop() {
  const windows = useWindowStore((s) => s.windows);
  const snapPreview = useWindowStore((s) => s.snapPreview);
  const openWindow = useWindowStore((s) => s.openWindow);
  const toggleMaximizeWindow = useWindowStore((s) => s.toggleMaximizeWindow);
  const activeWindowId = useWindowStore((s) => s.activeWindowId);
  const cycleWindows = useWindowStore((s) => s.cycleWindows);
  const minimizeAll = useWindowStore((s) => s.minimizeAll);

  const setTheme = useThemeStore((s) => s.setTheme);
  const showWidgets = useThemeStore((s) => s.showWidgets);
  const setShowWidgets = useThemeStore((s) => s.setShowWidgets);
  const showDebugOverlay = useThemeStore((s) => s.showDebugOverlay);
  const toggleDebugOverlay = useThemeStore((s) => s.toggleDebugOverlay);
  const reducedMotion = useThemeStore((s) => s.reducedMotion);
  const notify = useNotificationStore((s) => s.notify);
  const switchWorkspaceProfile = useWindowStore((s) => s.switchWorkspaceProfile);
  const peers = useCollabStore((s) => s.peers);
  const joinRoom = useCollabStore((s) => s.joinRoom);
  const updateCursor = useCollabStore((s) => s.updateCursor);

  const [startOpen, setStartOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const roomParam = new URLSearchParams(window.location.search).get('room');
    if (roomParam) {
      joinRoom(roomParam, 'Collaborator');
      notify({ appId: 'system', level: 'info', title: 'Joined Multiplayer Room', body: roomParam });
    }
  }, [joinRoom, notify]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
        setStartOpen(false);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setStartOpen(false);
      } else if (e.altKey && e.key === 'Tab') {
        e.preventDefault();
        cycleWindows();
      } else if (e.key === 'F11' && activeWindowId) {
        e.preventDefault();
        toggleMaximizeWindow(activeWindowId);
      } else if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        toggleDebugOverlay();
      } else if (e.ctrlKey && e.shiftKey && ['1', '2', '3'].includes(e.key)) {
        e.preventDefault();
        const pid = Number(e.key) as 1 | 2 | 3;
        switchWorkspaceProfile(pid);
        notify({ appId: 'system', level: 'info', title: `Workspace Profile ${pid}`, body: 'Layout switched.' });
      } else if ((e.metaKey || e.altKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        minimizeAll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeWindowId, cycleWindows, minimizeAll, notify, switchWorkspaceProfile, toggleDebugOverlay, toggleMaximizeWindow]);

  const launchApp = (appId: string) => {
    const manifest = APP_REGISTRY.find((a) => a.id === appId);
    if (!manifest) return;
    openWindow({
      appId: manifest.id,
      title: manifest.title,
      icon: manifest.icon,
      defaultSize: manifest.defaultSize,
      minSize: manifest.minSize,
      singleton: manifest.singleton,
    });
  };

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>
        <main
          className="relative w-screen h-screen overflow-hidden"
          onMouseMove={(e) => {
            updateCursor(e.clientX, e.clientY);
            if (reducedMotion) return;
            const nx = (e.clientX / window.innerWidth - 0.5) * 14;
            const ny = (e.clientY / window.innerHeight - 0.5) * 14;
            setParallax({ x: nx, y: ny });
          }}
          onClick={() => {
            if (startOpen) setStartOpen(false);
          }}
          data-testid="desktop"
        >
          {/* Wallpaper Layer with subtle parallax */}
          <div
            className="fixed -inset-6 z-0 transition-transform duration-300 ease-out"
            style={{
              background: 'var(--bg-wallpaper-gradient)',
              transform: reducedMotion ? undefined : `translate3d(${-parallax.x}px, ${-parallax.y}px, 0)`,
            }}
          />

          {/* Desktop Icons */}
          <div className="relative z-[20] p-4 grid grid-flow-col grid-rows-6 gap-2 w-fit">
            {DESKTOP_SHORTCUT_IDS.map((id) => {
              const app = APP_REGISTRY.find((a) => a.id === id);
              if (!app) return null;
              return (
                <button
                  key={app.id}
                  type="button"
                  onDoubleClick={() => launchApp(app.id)}
                  onClick={(e) => {
                    if (e.detail === 1) return;
                  }}
                  className="w-20 p-2 rounded-xl flex flex-col items-center gap-1.5 hover:bg-white/10 focus:bg-[var(--accent-primary)]/25 transition text-center cursor-pointer"
                  data-testid={`desktop-icon-${app.id}`}
                >
                  <div className="p-2.5 rounded-xl bg-[var(--surface-window)] border border-[var(--border-subtle)] text-[var(--accent-primary)] shadow-md">
                    <AppIcon name={app.icon} className="w-6 h-6" />
                  </div>
                  <span className="text-[11px] font-medium drop-shadow text-[var(--text-primary)] leading-tight">
                    {app.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Desktop Widgets */}
          {showWidgets && <DesktopWidgets />}

          {/* Snap Zone Ghost Preview */}
          {snapPreview !== 'none' && (
            <div
              className={`fixed z-[8500] rounded-xl border-2 border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 pointer-events-none transition-all ${getSnapPreviewClass(
                snapPreview,
              )}`}
            />
          )}

          {/* Windows Layer */}
          <div className="fixed inset-0 bottom-12 z-[100] pointer-events-none">
            {windows.map((win) => (
              <div key={win.id} className="pointer-events-auto">
                <WindowFrame win={win} />
              </div>
            ))}
          </div>

          {/* Debug Overlay (Ctrl+Shift+D) */}
          {showDebugOverlay && (
            <div className="fixed bottom-14 right-4 z-[9900] p-3 rounded-lg bg-black/85 text-emerald-400 font-mono text-[11px] border border-emerald-500/40">
              <div>WebOS v2.5 Debug Overlay</div>
              <div>Open Windows: {windows.length}</div>
              <div>Active Window: {activeWindowId ?? 'none'}</div>
              <div>COOP/COEP Isolated: {String(Boolean(window.crossOriginIsolated))}</div>
            </div>
          )}

          {/* Live Multiplayer Peer Cursors (Yjs + WebRTC) */}
          {peers.map(
            (peer) =>
              peer.cursor && (
                <div
                  key={peer.clientId}
                  className="fixed z-[9400] pointer-events-none flex items-center gap-1"
                  style={{ left: peer.cursor.x, top: peer.cursor.y }}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white shadow"
                    style={{ backgroundColor: peer.color }}
                  />
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] font-semibold text-white shadow"
                    style={{ backgroundColor: peer.color }}
                  >
                    {peer.name}
                  </span>
                </div>
              ),
          )}

          {/* Overlays */}
          <AnimatePresence>
            {startOpen && <StartMenu onClose={() => setStartOpen(false)} />}
          </AnimatePresence>
          <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />
          <NotificationCenter />

          {/* Taskbar */}
          <Taskbar
            startOpen={startOpen}
            onToggleStart={() => setStartOpen((v) => !v)}
            onOpenCommandPalette={() => setCmdOpen(true)}
          />
        </main>
      </ContextMenu.Trigger>

      <ContextMenu.Portal>
        <ContextMenu.Content className="z-[9600] min-w-[200px] rounded-xl webos-glass p-1.5 shadow-2xl text-xs">
          <ContextMenu.Item
            onSelect={() => launchApp('terminal')}
            className="px-3 py-2 rounded-lg hover:bg-[var(--accent-primary)]/20 cursor-pointer outline-none"
          >
            Open Terminal
          </ContextMenu.Item>
          <ContextMenu.Item
            onSelect={() => launchApp('file-manager')}
            className="px-3 py-2 rounded-lg hover:bg-[var(--accent-primary)]/20 cursor-pointer outline-none"
          >
            Open File Manager
          </ContextMenu.Item>
          <ContextMenu.Item
            onSelect={() => launchApp('aria')}
            className="px-3 py-2 rounded-lg hover:bg-[var(--accent-primary)]/20 cursor-pointer outline-none"
          >
            Ask ARIA AI Assistant
          </ContextMenu.Item>
          <ContextMenu.Separator className="h-px bg-[var(--border-subtle)] my-1" />
          <ContextMenu.Item
            onSelect={() => setShowWidgets(!showWidgets)}
            className="px-3 py-2 rounded-lg hover:bg-[var(--accent-primary)]/20 cursor-pointer outline-none"
          >
            {showWidgets ? 'Hide Desktop Widgets' : 'Show Desktop Widgets'}
          </ContextMenu.Item>
          <ContextMenu.Item
            onSelect={() => {
              const order: ThemeId[] = ['dark', 'light', 'cyberpunk', 'retro', 'forest'];
              const current = useThemeStore.getState().theme;
              const next = order[(order.indexOf(current) + 1) % order.length] ?? 'dark';
              setTheme(next);
              notify({ title: 'Theme Changed', body: `Switched to ${next} theme` });
            }}
            className="px-3 py-2 rounded-lg hover:bg-[var(--accent-primary)]/20 cursor-pointer outline-none"
          >
            Cycle Theme
          </ContextMenu.Item>
          <ContextMenu.Item
            onSelect={() => launchApp('settings')}
            className="px-3 py-2 rounded-lg hover:bg-[var(--accent-primary)]/20 cursor-pointer outline-none"
          >
            Personalize Settings
          </ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}
