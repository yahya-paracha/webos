import { create } from 'zustand';
import type { ThemeId } from '@/kernel/types';
import { eventBus } from '@/kernel/eventBus';

interface ThemeState {
  theme: ThemeId;
  wallpaper: string;
  reducedMotion: boolean;
  fontScale: number;
  floatingTaskbar: boolean;
  trafficLights: boolean;
  showDebugOverlay: boolean;
  showWidgets: boolean;
  setTheme: (theme: ThemeId) => void;
  setWallpaper: (wallpaper: string) => void;
  setReducedMotion: (val: boolean) => void;
  setFontScale: (scale: number) => void;
  setFloatingTaskbar: (val: boolean) => void;
  setTrafficLights: (val: boolean) => void;
  toggleDebugOverlay: () => void;
  setShowWidgets: (val: boolean) => void;
}

const STORAGE_KEY = 'webos_theme_prefs_v2';

function loadInitial(): Partial<ThemeState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<ThemeState>;
  } catch {
    return {};
  }
}

function persist(state: ThemeState) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        theme: state.theme,
        wallpaper: state.wallpaper,
        reducedMotion: state.reducedMotion,
        fontScale: state.fontScale,
        floatingTaskbar: state.floatingTaskbar,
        trafficLights: state.trafficLights,
        showWidgets: state.showWidgets,
      }),
    );
  } catch {
    // ignore quota errors
  }
}

function applyDomAttributes(theme: ThemeId, reducedMotion: boolean, fontScale: number) {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.setAttribute('data-reduced-motion', String(reducedMotion));
  document.documentElement.style.fontSize = `${Math.round(fontScale * 16)}px`;
}

const init = loadInitial();
const initialTheme: ThemeId = init.theme ?? 'dark';
const initialReduced = init.reducedMotion ?? false;
const initialScale = init.fontScale ?? 1;
applyDomAttributes(initialTheme, initialReduced, initialScale);

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: initialTheme,
  wallpaper: init.wallpaper ?? 'default',
  reducedMotion: initialReduced,
  fontScale: initialScale,
  floatingTaskbar: init.floatingTaskbar ?? false,
  trafficLights: init.trafficLights ?? false,
  showDebugOverlay: false,
  showWidgets: init.showWidgets ?? true,

  setTheme: (theme) => {
    set({ theme });
    applyDomAttributes(theme, get().reducedMotion, get().fontScale);
    persist(get());
    eventBus.emit('theme:changed', { theme });
  },
  setWallpaper: (wallpaper) => {
    set({ wallpaper });
    persist(get());
  },
  setReducedMotion: (reducedMotion) => {
    set({ reducedMotion });
    applyDomAttributes(get().theme, reducedMotion, get().fontScale);
    persist(get());
  },
  setFontScale: (fontScale) => {
    set({ fontScale });
    applyDomAttributes(get().theme, get().reducedMotion, fontScale);
    persist(get());
  },
  setFloatingTaskbar: (floatingTaskbar) => {
    set({ floatingTaskbar });
    persist(get());
  },
  setTrafficLights: (trafficLights) => {
    set({ trafficLights });
    persist(get());
  },
  toggleDebugOverlay: () => {
    set((s) => ({ showDebugOverlay: !s.showDebugOverlay }));
  },
  setShowWidgets: (showWidgets) => {
    set({ showWidgets });
    persist(get());
  },
}));
