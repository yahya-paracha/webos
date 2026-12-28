import { create } from 'zustand';
import { toast } from 'sonner';
import type { NotificationItem } from '@/kernel/types';

interface NotificationState {
  items: NotificationItem[];
  isOpen: boolean;
  notify: (params: {
    appId?: string;
    level?: NotificationItem['level'];
    title: string;
    body?: string;
  }) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  clearAll: () => void;
  toggleCenter: () => void;
  setOpen: (open: boolean) => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  items: [
    {
      id: 'welcome_notif',
      appId: 'system',
      level: 'info',
      title: 'WebOS v2.0 Ready',
      body: 'Press Ctrl+K to open the Command Palette or launch ARIA AI Assistant.',
      isRead: false,
      createdAt: new Date().toISOString(),
    },
  ],
  isOpen: false,

  notify: ({ appId = 'system', level = 'info', title, body = '' }) => {
    const item: NotificationItem = {
      id: `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      appId,
      level,
      title,
      body,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    set((state) => ({ items: [item, ...state.items].slice(0, 50) }));

    if (level === 'success') toast.success(title, { description: body });
    else if (level === 'error') toast.error(title, { description: body });
    else if (level === 'warning') toast.warning(title, { description: body });
    else toast(title, { description: body });
  },

  markRead: (id) =>
    set((state) => ({
      items: state.items.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
    })),

  markAllRead: () =>
    set((state) => ({
      items: state.items.map((n) => ({ ...n, isRead: true })),
    })),

  clearAll: () => set({ items: [] }),

  toggleCenter: () => set((state) => ({ isOpen: !state.isOpen })),
  setOpen: (isOpen) => set({ isOpen }),
}));
