import { formatDistanceToNow } from 'date-fns';
import { Bell, CheckCheck, Trash2, X } from 'lucide-react';
import { useNotificationStore } from '@/store/notificationStore';

export function NotificationCenter() {
  const isOpen = useNotificationStore((s) => s.isOpen);
  const items = useNotificationStore((s) => s.items);
  const setOpen = useNotificationStore((s) => s.setOpen);
  const markRead = useNotificationStore((s) => s.markRead);
  const markAllRead = useNotificationStore((s) => s.markAllRead);
  const clearAll = useNotificationStore((s) => s.clearAll);

  if (!isOpen) return null;

  return (
    <aside
      className="fixed top-3 right-3 bottom-14 z-[9500] w-80 max-w-[calc(100vw-24px)] rounded-xl webos-glass shadow-2xl flex flex-col overflow-hidden"
      data-testid="notification-center"
    >
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Bell className="w-4 h-4 text-[var(--accent-primary)]" />
          <span>Notifications</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Mark all read"
            onClick={markAllRead}
            className="p-1.5 rounded hover:bg-white/10 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Clear all"
            onClick={clearAll}
            className="p-1.5 rounded hover:bg-white/10 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Close notifications"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded hover:bg-white/10 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {items.length === 0 ? (
          <div className="py-12 text-center text-xs text-[var(--text-muted)]">
            No notifications yet.
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              onClick={() => markRead(n.id)}
              className={`p-3 rounded-lg border transition cursor-pointer ${
                n.isRead
                  ? 'border-[var(--border-subtle)] bg-black/10 opacity-75'
                  : 'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">{n.title}</span>
                <span className="text-[10px] text-[var(--text-muted)]">
                  {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                </span>
              </div>
              {n.body && <p className="text-xs text-[var(--text-muted)] mt-1">{n.body}</p>}
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
