import { Suspense } from 'react';
import { Rnd } from 'react-rnd';
import { motion } from 'framer-motion';
import { ErrorBoundary } from 'react-error-boundary';
import { Minus, Square, X, Maximize2, RotateCcw } from 'lucide-react';
import type { SnapZone, WindowInstance } from '@/kernel/types';
import { useWindowStore } from '@/store/windowStore';
import { useThemeStore } from '@/store/themeStore';
import { getAppManifest } from '@/apps/registry';
import { AppIcon } from './AppIcon';

interface Props {
  win: WindowInstance;
}

function detectSnapZone(clientX: number, clientY: number): SnapZone {
  const vw = window.innerWidth;
  const vh = window.innerHeight - 48;
  const edge = 16;
  if (clientY <= edge) {
    if (clientX <= edge * 3) return 'top-left';
    if (clientX >= vw - edge * 3) return 'top-right';
    return 'maximize';
  }
  if (clientX <= edge) {
    if (clientY >= vh - edge * 3) return 'bottom-left';
    return 'left';
  }
  if (clientX >= vw - edge) {
    if (clientY >= vh - edge * 3) return 'bottom-right';
    return 'right';
  }
  return 'none';
}

export function WindowFrame({ win }: Props) {
  const activeWindowId = useWindowStore((s) => s.activeWindowId);
  const focusWindow = useWindowStore((s) => s.focusWindow);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const minimizeWindow = useWindowStore((s) => s.minimizeWindow);
  const toggleMaximizeWindow = useWindowStore((s) => s.toggleMaximizeWindow);
  const updateWindowBounds = useWindowStore((s) => s.updateWindowBounds);
  const snapWindow = useWindowStore((s) => s.snapWindow);
  const setSnapPreview = useWindowStore((s) => s.setSnapPreview);
  const trafficLights = useThemeStore((s) => s.trafficLights);

  const manifest = getAppManifest(win.appId);
  const isFocused = activeWindowId === win.id;

  if (win.isMinimized || !manifest) return null;

  const AppComponent = manifest.component;
  const maxWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const maxHeight = (typeof window !== 'undefined' ? window.innerHeight : 800) - 48;

  return (
    <Rnd
      size={win.isMaximized ? { width: maxWidth, height: maxHeight } : { width: win.width, height: win.height }}
      position={win.isMaximized ? { x: 0, y: 0 } : { x: win.x, y: win.y }}
      minWidth={win.minWidth}
      minHeight={win.minHeight}
      bounds="parent"
      dragHandleClassName="webos-window-drag-handle"
      disableDragging={win.isMaximized}
      enableResizing={!win.isMaximized}
      style={{ zIndex: win.zIndex }}
      onMouseDown={() => {
        if (!isFocused) focusWindow(win.id);
      }}
      onDrag={(e) => {
        if ('clientX' in e && 'clientY' in e) {
          setSnapPreview(detectSnapZone(e.clientX, e.clientY));
        }
      }}
      onDragStop={(e, d) => {
        const zone = 'clientX' in e && 'clientY' in e ? detectSnapZone(e.clientX, e.clientY) : 'none';
        if (zone !== 'none') {
          snapWindow(win.id, zone);
        } else {
          setSnapPreview('none');
          updateWindowBounds(win.id, { x: d.x, y: d.y, width: win.width, height: win.height });
        }
      }}
      onResizeStop={(_e, _dir, ref, _delta, pos) => {
        updateWindowBounds(win.id, {
          x: pos.x,
          y: pos.y,
          width: parseInt(ref.style.width, 10),
          height: parseInt(ref.style.height, 10),
        });
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
        className={`w-full h-full flex flex-col overflow-hidden webos-glass shadow-2xl ${
          isFocused ? 'ring-1 ring-[var(--accent-primary)]/50' : 'opacity-95'
        }`}
        style={{ borderRadius: win.isMaximized ? 0 : 'var(--radius-window)' }}
        role="dialog"
        aria-label={win.title}
        data-testid={`window-${win.appId}`}
      >
        {/* Titlebar */}
        <div
          className="webos-window-drag-handle h-9 shrink-0 flex items-center justify-between px-3 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]/70 cursor-grab active:cursor-grabbing"
          onDoubleClick={() => toggleMaximizeWindow(win.id)}
        >
          {trafficLights ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Close window"
                onClick={() => closeWindow(win.id)}
                className="w-3 h-3 rounded-full bg-rose-500 hover:bg-rose-400 cursor-pointer"
              />
              <button
                type="button"
                aria-label="Minimize window"
                onClick={() => minimizeWindow(win.id)}
                className="w-3 h-3 rounded-full bg-amber-400 hover:bg-amber-300 cursor-pointer"
              />
              <button
                type="button"
                aria-label="Maximize window"
                onClick={() => toggleMaximizeWindow(win.id)}
                className="w-3 h-3 rounded-full bg-emerald-500 hover:bg-emerald-400 cursor-pointer"
              />
              <div className="flex items-center gap-2 ml-2 text-[13px] font-semibold truncate">
                <AppIcon name={win.icon} className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>{win.title}</span>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 text-[13px] font-semibold truncate">
                <AppIcon name={win.icon} className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>{win.title}</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Minimize window"
                  onClick={() => minimizeWindow(win.id)}
                  className="p-1.5 rounded hover:bg-white/10 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={win.isMaximized ? 'Restore window' : 'Maximize window'}
                  onClick={() => toggleMaximizeWindow(win.id)}
                  className="p-1.5 rounded hover:bg-white/10 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {win.isMaximized ? <Square className="w-3 h-3" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  aria-label="Close window"
                  onClick={() => closeWindow(win.id)}
                  className="p-1.5 rounded hover:bg-rose-500/80 text-[var(--text-muted)] hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}
        </div>

        {/* App Content isolated in ErrorBoundary + Suspense */}
        <div className="flex-1 min-h-0 overflow-hidden relative bg-[var(--surface-window)]">
          <ErrorBoundary
            fallbackRender={({ error, resetErrorBoundary }) => (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center gap-3">
                <p className="text-sm font-semibold text-rose-400">
                  {win.title} encountered an unexpected error
                </p>
                <pre className="text-xs text-[var(--text-muted)] max-w-md overflow-auto p-3 rounded bg-black/30">
                  {error instanceof Error ? error.message : String(error)}
                </pre>
                <button
                  type="button"
                  onClick={resetErrorBoundary}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white text-xs font-medium cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reload App
                </button>
              </div>
            )}
          >
            <Suspense
              fallback={
                <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                  Loading {win.title}...
                </div>
              }
            >
              <AppComponent windowId={win.id} {...win.launchProps} />
            </Suspense>
          </ErrorBoundary>
        </div>
      </motion.div>
    </Rnd>
  );
}
