import { useState } from 'react';
import { motion } from 'framer-motion';
import { Search, Power, User } from 'lucide-react';
import { APP_REGISTRY } from '@/apps/registry';
import { useWindowStore } from '@/store/windowStore';
import { useSessionStore } from '@/store/sessionStore';
import { AppIcon } from './AppIcon';

interface Props {
  onClose: () => void;
}

export function StartMenu({ onClose }: Props) {
  const [query, setQuery] = useState('');
  const openWindow = useWindowStore((s) => s.openWindow);
  const minimizeAll = useWindowStore((s) => s.minimizeAll);
  const user = useSessionStore((s) => s.user);
  const logout = useSessionStore((s) => s.logout);

  const filtered = APP_REGISTRY.filter(
    (app) =>
      app.title.toLowerCase().includes(query.toLowerCase()) ||
      app.description.toLowerCase().includes(query.toLowerCase()) ||
      app.category.toLowerCase().includes(query.toLowerCase()),
  );

  const launch = (appId: string) => {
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
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.97 }}
      transition={{ duration: 0.15 }}
      className="fixed bottom-14 left-3 z-[9500] w-[420px] max-w-[calc(100vw-24px)] rounded-xl webos-glass shadow-2xl overflow-hidden flex flex-col"
      data-testid="start-menu"
    >
      <div className="p-3 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-black/20 border border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-muted)]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 13 apps..."
            className="w-full bg-transparent text-sm outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>
      </div>

      <div className="p-3 grid grid-cols-3 gap-2 max-h-[360px] overflow-y-auto">
        {filtered.map((app) => (
          <button
            key={app.id}
            type="button"
            onClick={() => launch(app.id)}
            className="flex flex-col items-center gap-1.5 p-3 rounded-lg hover:bg-white/10 transition text-center cursor-pointer"
          >
            <div className="p-2.5 rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
              <AppIcon name={app.icon} className="w-5 h-5" />
            </div>
            <span className="text-xs font-medium leading-tight">{app.title}</span>
          </button>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-3 py-8 text-center text-xs text-[var(--text-muted)]">
            No matching applications.
          </div>
        )}
      </div>

      <div className="px-4 py-2.5 border-t border-[var(--border-subtle)] bg-black/20 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-[var(--accent-primary)]/25 flex items-center justify-center text-[var(--accent-primary)]">
            <User className="w-4 h-4" />
          </div>
          <div>
            <div className="font-medium">{user?.display_name ?? 'Guest User'}</div>
            <div className="text-[10px] text-[var(--text-muted)]">
              {user ? `@${user.username}` : 'Offline Guest Mode'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (user) {
              void logout();
            } else {
              minimizeAll();
            }
            onClose();
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <Power className="w-3.5 h-3.5" />
          <span>{user ? 'Sign Out' : 'Show Desktop'}</span>
        </button>
      </div>
    </motion.div>
  );
}
