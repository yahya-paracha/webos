import { describe, expect, it } from 'vitest';
import { getBaseName, getParentPath, inferMimeType, normalizePath } from '@/kernel/vfs';
import { safeEvaluateExpression } from '@/apps/calculator/calcEngine';
import { useWindowStore } from '@/store/windowStore';
import { getMcpTool, WEBOS_MCP_TOOLS } from '@/mcp/webosMcpServer';

describe('VFS Path Utilities', () => {
  it('normalizes POSIX paths and resolves dot segments', () => {
    expect(normalizePath('/home/user/../user/Documents/./Welcome.md')).toBe('/home/user/Documents/Welcome.md');
    expect(normalizePath('home\\user\\notes.txt')).toBe('/home/user/notes.txt');
    expect(normalizePath('/')).toBe('/');
  });

  it('extracts parent and base name accurately', () => {
    expect(getParentPath('/home/user/notes.md')).toBe('/home/user');
    expect(getParentPath('/')).toBe('/');
    expect(getBaseName('/home/user/notes.md')).toBe('notes.md');
  });

  it('infers MIME types from file extensions', () => {
    expect(inferMimeType('/a/b/readme.md')).toBe('text/markdown');
    expect(inferMimeType('/a/b/app.tsx')).toBe('text/typescript');
    expect(inferMimeType('/a/b/image.png')).toBe('image/png');
  });
});

describe('Calculator Safe Math Evaluator', () => {
  it('evaluates arithmetic and scientific expressions via mathjs', () => {
    expect(safeEvaluateExpression('2 + 3 * 4')).toBe('14');
    expect(safeEvaluateExpression('sqrt(144)')).toBe('12');
    expect(safeEvaluateExpression('2^10')).toBe('1024');
  });
});

describe('Window Manager Store', () => {
  it('opens, focuses, minimizes, snaps, and closes windows', () => {
    const store = useWindowStore.getState();
    const id = store.openWindow({
      appId: 'terminal',
      title: 'Terminal',
      icon: 'Terminal',
      defaultSize: { width: 700, height: 420 },
      minSize: { width: 400, height: 260 },
    });
    expect(useWindowStore.getState().windows.some((w) => w.id === id)).toBe(true);
    expect(useWindowStore.getState().activeWindowId).toBe(id);

    useWindowStore.getState().minimizeWindow(id);
    expect(useWindowStore.getState().windows.find((w) => w.id === id)?.isMinimized).toBe(true);

    useWindowStore.getState().focusWindow(id);
    expect(useWindowStore.getState().windows.find((w) => w.id === id)?.isMinimized).toBe(false);

    useWindowStore.getState().snapWindow(id, 'left');
    expect(useWindowStore.getState().windows.find((w) => w.id === id)?.snapZone).toBe('left');

    useWindowStore.getState().closeWindow(id);
    expect(useWindowStore.getState().windows.some((w) => w.id === id)).toBe(false);
  });
});

describe('ARIA MCP Tool Registry', () => {
  it('enforces confirmation gates on mutating and destructive VFS tools', () => {
    expect(WEBOS_MCP_TOOLS.length).toBeGreaterThanOrEqual(9);
    expect(getMcpTool('vfs_read_file')?.requiresConfirmation).toBe(false);
    expect(getMcpTool('vfs_write_file')?.requiresConfirmation).toBe(true);
    expect(getMcpTool('vfs_delete_node')?.requiresConfirmation).toBe(true);
  });
});
