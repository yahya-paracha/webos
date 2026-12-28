import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type { AppLaunchProps, SnapZone, WindowInstance } from '@/kernel/types';
import { eventBus } from '@/kernel/eventBus';

export type WorkspaceProfileId = 1 | 2 | 3;

export interface WorkspaceProfilePreset {
  id: WorkspaceProfileId;
  name: string;
  windows: Array<{
    appId: string;
    title: string;
    icon: string;
    defaultSize: { width: number; height: number };
    minSize: { width: number; height: number };
    snapZone: SnapZone;
    singleton?: boolean;
  }>;
}

const DEFAULT_PROFILES: Record<WorkspaceProfileId, WorkspaceProfilePreset> = {
  1: {
    id: 1,
    name: 'Coding',
    windows: [
      {
        appId: 'text-editor',
        title: 'Text Editor',
        icon: 'FileCode2',
        defaultSize: { width: 900, height: 600 },
        minSize: { width: 480, height: 340 },
        snapZone: 'left',
      },
      {
        appId: 'terminal',
        title: 'Terminal',
        icon: 'Terminal',
        defaultSize: { width: 780, height: 480 },
        minSize: { width: 440, height: 280 },
        snapZone: 'right',
      },
    ],
  },
  2: {
    id: 2,
    name: 'Study',
    windows: [
      {
        appId: 'browser',
        title: 'Browser',
        icon: 'Globe',
        defaultSize: { width: 960, height: 620 },
        minSize: { width: 520, height: 360 },
        snapZone: 'left',
      },
      {
        appId: 'aria',
        title: 'ARIA AI',
        icon: 'Sparkles',
        defaultSize: { width: 480, height: 640 },
        minSize: { width: 380, height: 460 },
        snapZone: 'right',
        singleton: true,
      },
    ],
  },
  3: {
    id: 3,
    name: 'Focus',
    windows: [
      {
        appId: 'text-editor',
        title: 'Text Editor',
        icon: 'FileCode2',
        defaultSize: { width: 900, height: 600 },
        minSize: { width: 480, height: 340 },
        snapZone: 'maximize',
      },
    ],
  },
};

interface WindowState {
  windows: WindowInstance[];
  activeWindowId: string | null;
  topZIndex: number;
  activeWorkspace: number;
  activeProfile: WorkspaceProfileId;
  profiles: Record<WorkspaceProfileId, WorkspaceProfilePreset>;
  snapPreview: SnapZone;
  openWindow: (params: {
    appId: string;
    title: string;
    icon: string;
    defaultSize: { width: number; height: number };
    minSize: { width: number; height: number };
    singleton?: boolean;
    launchProps?: Omit<AppLaunchProps, 'windowId'>;
  }) => string;
  closeWindow: (id: string) => void;
  focusWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  toggleMaximizeWindow: (id: string) => void;
  updateWindowBounds: (id: string, bounds: { x: number; y: number; width: number; height: number }) => void;
  snapWindow: (id: string, zone: SnapZone) => void;
  setSnapPreview: (zone: SnapZone) => void;
  setWindowTitle: (id: string, title: string) => void;
  minimizeAll: () => void;
  cycleWindows: () => void;
  tileSideBySide: (leftId: string, rightId: string) => void;
  switchWorkspaceProfile: (profileId: WorkspaceProfileId) => void;
  saveWorkspaceProfile: (profileId: WorkspaceProfileId) => void;
}

const TASKBAR_HEIGHT = 48;

function getSnapGeometry(zone: SnapZone): { x: number; y: number; width: number; height: number } {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = (typeof window !== 'undefined' ? window.innerHeight : 800) - TASKBAR_HEIGHT;
  const halfW = Math.floor(vw / 2);
  const halfH = Math.floor(vh / 2);

  switch (zone) {
    case 'left':
      return { x: 0, y: 0, width: halfW, height: vh };
    case 'right':
      return { x: halfW, y: 0, width: vw - halfW, height: vh };
    case 'top-left':
      return { x: 0, y: 0, width: halfW, height: halfH };
    case 'top-right':
      return { x: halfW, y: 0, width: vw - halfW, height: halfH };
    case 'bottom-left':
      return { x: 0, y: halfH, width: halfW, height: vh - halfH };
    case 'bottom-right':
      return { x: halfW, y: halfH, width: vw - halfW, height: vh - halfH };
    case 'maximize':
      return { x: 0, y: 0, width: vw, height: vh };
    default:
      return { x: 80, y: 60, width: 800, height: 540 };
  }
}

export const useWindowStore = create<WindowState>()(
  immer((set, get) => ({
    windows: [],
    activeWindowId: null,
    topZIndex: 100,
    activeWorkspace: 0,
    activeProfile: 1,
    profiles: DEFAULT_PROFILES,
    snapPreview: 'none',

    openWindow: ({ appId, title, icon, defaultSize, minSize, singleton, launchProps }) => {
      const existing = singleton ? get().windows.find((w) => w.appId === appId) : undefined;
      if (existing) {
        get().focusWindow(existing.id);
        return existing.id;
      }

      const id = `win_${appId}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const offset = (get().windows.length % 7) * 28;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const vh = (typeof window !== 'undefined' ? window.innerHeight : 800) - TASKBAR_HEIGHT;
      const width = Math.min(defaultSize.width, vw - 40);
      const height = Math.min(defaultSize.height, vh - 40);
      const x = Math.max(20, Math.min(80 + offset, vw - width - 20));
      const y = Math.max(20, Math.min(48 + offset, vh - height - 20));

      set((state) => {
        state.topZIndex += 1;
        state.windows.push({
          id,
          appId,
          title,
          icon,
          x,
          y,
          width,
          height,
          minWidth: minSize.width,
          minHeight: minSize.height,
          zIndex: state.topZIndex,
          isMinimized: false,
          isMaximized: false,
          snapZone: 'none',
          workspace: state.activeWorkspace,
          launchProps,
        });
        state.activeWindowId = id;
      });
      eventBus.emit('window:opened', { windowId: id, appId });
      return id;
    },

    closeWindow: (id) => {
      const target = get().windows.find((w) => w.id === id);
      set((state) => {
        state.windows = state.windows.filter((w) => w.id !== id);
        if (state.activeWindowId === id) {
          const remaining = state.windows
            .filter((w) => !w.isMinimized)
            .sort((a, b) => b.zIndex - a.zIndex);
          state.activeWindowId = remaining[0]?.id ?? null;
        }
      });
      if (target) {
        eventBus.emit('window:closed', { windowId: id, appId: target.appId });
      }
    },

    focusWindow: (id) => {
      set((state) => {
        const win = state.windows.find((w) => w.id === id);
        if (!win) return;
        state.topZIndex += 1;
        win.zIndex = state.topZIndex;
        win.isMinimized = false;
        state.activeWindowId = id;
      });
    },

    minimizeWindow: (id) => {
      set((state) => {
        const win = state.windows.find((w) => w.id === id);
        if (!win) return;
        win.isMinimized = true;
        if (state.activeWindowId === id) {
          const next = state.windows
            .filter((w) => !w.isMinimized && w.id !== id)
            .sort((a, b) => b.zIndex - a.zIndex);
          state.activeWindowId = next[0]?.id ?? null;
        }
      });
    },

    toggleMaximizeWindow: (id) => {
      set((state) => {
        const win = state.windows.find((w) => w.id === id);
        if (!win) return;
        win.isMaximized = !win.isMaximized;
        win.snapZone = win.isMaximized ? 'maximize' : 'none';
        state.topZIndex += 1;
        win.zIndex = state.topZIndex;
        state.activeWindowId = id;
      });
    },

    updateWindowBounds: (id, bounds) => {
      set((state) => {
        const win = state.windows.find((w) => w.id === id);
        if (!win) return;
        win.x = bounds.x;
        win.y = bounds.y;
        win.width = bounds.width;
        win.height = bounds.height;
      });
    },

    snapWindow: (id, zone) => {
      set((state) => {
        const win = state.windows.find((w) => w.id === id);
        if (!win) return;
        win.snapZone = zone;
        win.isMaximized = zone === 'maximize';
        if (zone !== 'none') {
          const geom = getSnapGeometry(zone);
          win.x = geom.x;
          win.y = geom.y;
          win.width = geom.width;
          win.height = geom.height;
        }
        state.snapPreview = 'none';
      });
    },

    setSnapPreview: (zone) => {
      set((state) => {
        state.snapPreview = zone;
      });
    },

    setWindowTitle: (id, title) => {
      set((state) => {
        const win = state.windows.find((w) => w.id === id);
        if (win) win.title = title;
      });
    },

    minimizeAll: () => {
      set((state) => {
        for (const win of state.windows) {
          win.isMinimized = true;
        }
        state.activeWindowId = null;
      });
    },

    cycleWindows: () => {
      const wins = get().windows;
      if (wins.length === 0) return;
      const sorted = [...wins].sort((a, b) => b.zIndex - a.zIndex);
      const next = sorted.length > 1 ? sorted[1] : sorted[0];
      if (next) {
        get().focusWindow(next.id);
      }
    },

    tileSideBySide: (leftId, rightId) => {
      get().snapWindow(leftId, 'left');
      get().snapWindow(rightId, 'right');
      get().focusWindow(rightId);
    },

    switchWorkspaceProfile: (profileId) => {
      const preset = get().profiles[profileId];
      set((state) => {
        state.windows = [];
        state.activeWindowId = null;
        state.activeProfile = profileId;
        state.activeWorkspace = profileId - 1;
      });
      for (const spec of preset.windows) {
        const id = get().openWindow({
          appId: spec.appId,
          title: spec.title,
          icon: spec.icon,
          defaultSize: spec.defaultSize,
          minSize: spec.minSize,
          singleton: spec.singleton,
        });
        if (spec.snapZone !== 'none') {
          get().snapWindow(id, spec.snapZone);
        }
      }
    },

    saveWorkspaceProfile: (profileId) => {
      const current = get().windows;
      set((state) => {
        state.profiles[profileId] = {
          ...state.profiles[profileId],
          windows: current.map((w) => ({
            appId: w.appId,
            title: w.title,
            icon: w.icon,
            defaultSize: { width: w.width, height: w.height },
            minSize: { width: w.minWidth, height: w.minHeight },
            snapZone: w.snapZone,
          })),
        };
      });
    },
  })),
);
