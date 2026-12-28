import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Bell, Search, Wifi, WifiOff, Sparkles } from 'lucide-react';
import { APP_REGISTRY } from '@/apps/registry';
import { useWindowStore } from '@/store/windowStore';
import { useNotificationStore } from '@/store/notificationStore';
import { useSessionStore } from '@/store/sessionStore';
import { useThemeStore } from '@/store/themeStore';
import { PresenceBar } from './PresenceBar';
import { AppIcon } from './AppIcon';

interface Props {
  startOpen: boolean;
  onToggleStart: () => void;
  onOpenCommandPalette: () => void;
}

export function Taskbar({ startOpen, onToggleStart, onOpenCommandPalette }: Props) {
  const windows = useWindowStore((s) => s.windows);
  const activeWindowId = useWindowStore((s) => s.activeWindowId);
  const openWindow = useWindowStore((s) => s.openWindow);
  const focusWindow = useWindowStore((s) => s.focusWindow);
  const minimizeWindow = useWindowStore((s) => s.minimizeWindow);
  const unreadCount = useNotificationStore((s) => s.items.filter((i) => !i.isRead).length);
  const toggleNotificationCenter = useNotificationStore((s) => s.toggleCenter);
  const syncStatus = useSessionStore((s) => s.syncStatus);
  const floatingTaskbar = useThemeStore((s) => s.floatingTaskbar);
  const activeProfile = useWindowStore((s) => s.activeProfile);
  const switchWorkspaceProfile = useWindowStore((s) => s.switchWorkspaceProfile);

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const pinnedApps = APP_REGISTRY.filter((a) => a.pinned);

  const handleLaunchOrToggle = (appId: string) => {
    const manifest = APP_REGISTRY.find((a) => a.id === appId);
    if (!manifest) return;
    const running = windows.find((w) => w.appId === appId);
    if (running) {
      if (running.id === activeWindowId && !running.isMinimized) {
        minimizeWindow(running.id);
      } else {
        focusWindow(running.id);
      }
      return;
    }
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
    <footer
      className={`fixed z-[9000] h-12 flex items-center justify-between px-3 border-t border-[var(--border-subtle)] backdrop-blur-xl transition-all ${
        floatingTaskbar
          ? 'bottom-2 left-4 right-4 rounded-xl border shadow-2xl'
          : 'bottom-0 left-0 right-0'
      }`}
      style={{ background: 'var(--surface-taskbar)' }}
      data-testid="taskbar"
    >
      {/* Left: Start + Command Palette */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleStart}
          aria-label="Toggle Start Menu"
          data-testid="start-button"
          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
            startOpen
              ? 'bg-[var(--accent-primary)] text-white'
              : 'hover:bg-white/10 text-[var(--text-primary)]'
          }`}
        >
          <img src="/webos-logo.svg" alt="" className="w-5 h-5" />
          <span className="hidden sm:inline">WebOS</span>
        </button>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-[var(--border-subtle)] text-xs text-[var(--text-muted)] cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Search...</span>
          <kbd className="text-[10px] px-1 py-0.5 rounded bg-black/25">Ctrl+K</kbd>
        </button>
      </div>

      {/* Center: Pinned & Running Apps */}
      <div className="flex items-center gap-1 overflow-x-auto max-w-[55vw]">
        {pinnedApps.map((app) => {
          const running = windows.find((w) => w.appId === app.id);
          const isActive = running && running.id === activeWindowId && !running.isMinimized;
          return (
            <button
              key={app.id}
              type="button"
              title={app.title}
              onClick={() => handleLaunchOrToggle(app.id)}
              className={`relative p-2 rounded-lg transition cursor-pointer ${
                isActive
                  ? 'bg-[var(--accent-primary)]/25 text-[var(--accent-primary)]'
                  : 'hover:bg-white/10 text-[var(--text-primary)]'
              }`}
            >
              <AppIcon name={app.icon} className="w-5 h-5" />
              {running && (
                <span
                  className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 h-0.5 rounded-full transition-all ${
                    isActive ? 'w-4 bg-[var(--accent-primary)]' : 'w-1.5 bg-[var(--text-muted)]'
                  }`}
                />
              )}
            </button>
          );
        })}

        {/* Non-pinned running windows */}
        {windows
          .filter((w) => !pinnedApps.some((p) => p.id === w.appId))
          .map((w) => {
            const isActive = w.id === activeWindowId && !w.isMinimized;
            return (
              <button
                key={w.id}
                type="button"
                title={w.title}
                onClick={() => (isActive ? minimizeWindow(w.id) : focusWindow(w.id))}
                className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer ${
                  isActive
                    ? 'bg-[var(--accent-primary)]/25 text-[var(--accent-primary)]'
                    : 'hover:bg-white/10 text-[var(--text-primary)]'
                }`}
              >
                <AppIcon name={w.icon} className="w-4 h-4" />
                <span className="max-w-[90px] truncate hidden lg:inline">{w.title}</span>
              </button>
            );
          })}
      </div>

      {/* Right: System Tray */}
      <div className="flex items-center gap-2 text-xs">
        <div className="hidden md:flex items-center gap-0.5 p-0.5 rounded-lg bg-white/5 border border-[var(--border-subtle)]" title="Workspace Profiles (Ctrl+Shift+1/2/3)">
          {([1, 2, 3] as const).map((pid) => (
            <button
              key={pid}
              type="button"
              onClick={() => switchWorkspaceProfile(pid)}
              data-testid={`workspace-profile-${pid}`}
              className={`w-5 h-5 rounded text-[10px] font-semibold cursor-pointer transition ${
                activeProfile === pid
                  ? 'bg-[var(--accent-primary)] text-white'
                  : 'text-[var(--text-muted)] hover:bg-white/10'
              }`}
            >
              {pid}
            </button>
          ))}
        </div>

        <PresenceBar />

        <button
          type="button"
          title="ARIA AI Assistant"
          onClick={() => handleLaunchOrToggle('aria')}
          className="p-1.5 rounded-lg hover:bg-white/10 text-[var(--accent-secondary)] cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
        </button>

        <div
          title={syncStatus === 'offline' ? 'Local Offline Mode' : `Cloud Sync: ${syncStatus}`}
          className="flex items-center gap-1 px-1.5 py-1 text-[var(--text-muted)]"
        >
          {syncStatus === 'offline' ? (
            <WifiOff className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
          )}
        </div>

        <button
          type="button"
          onClick={toggleNotificationCenter}
          aria-label="Notifications"
          className="relative p-1.5 rounded-lg hover:bg-white/10 text-[var(--text-primary)] cursor-pointer"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--accent-primary)] text-white text-[10px] flex items-center justify-center font-bold">
              {unreadCount}
            </span>
          )}
        </button>

        <div className="text-right leading-tight tabular-nums pl-1">
          <div className="font-medium text-[12px]">{format(now, 'HH:mm')}</div>
          <div className="text-[10px] text-[var(--text-muted)]">{format(now, 'MMM d')}</div>
        </div>
      </div>
    </footer>
  );
}
