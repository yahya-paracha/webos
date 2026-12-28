import { useEffect, useState } from 'react';
import { Command } from 'cmdk';
import { Search, FileText, Palette, LayoutGrid } from 'lucide-react';
import { APP_REGISTRY, findAppForFile } from '@/apps/registry';
import { useWindowStore } from '@/store/windowStore';
import { useThemeStore } from '@/store/themeStore';
import { vfs } from '@/kernel/vfs';
import type { ThemeId, VFSNode } from '@/kernel/types';
import { AppIcon } from './AppIcon';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const THEMES: Array<{ id: ThemeId; label: string }> = [
  { id: 'dark', label: 'Obsidian Dark' },
  { id: 'light', label: 'Daylight Glass' },
  { id: 'cyberpunk', label: 'Neon Cyberpunk' },
  { id: 'retro', label: 'Classic 95 (Retro)' },
  { id: 'forest', label: 'Evergreen Forest' },
];

export function CommandPalette({ open, onOpenChange }: Props) {
  const [search, setSearch] = useState('');
  const [files, setFiles] = useState<VFSNode[]>([]);
  const openWindow = useWindowStore((s) => s.openWindow);
  const setTheme = useThemeStore((s) => s.setTheme);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const query = search.trim() || '/';
    vfs.search(query === '/' ? '.' : query).then((res) => {
      if (active) setFiles(res.slice(0, 8));
    });
    return () => {
      active = false;
    };
  }, [open, search]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[9500] bg-black/50 backdrop-blur-xs flex items-start justify-center pt-[14vh] px-4"
      onClick={() => onOpenChange(false)}
      data-testid="command-palette"
    >
      <div
        className="w-full max-w-xl rounded-xl webos-glass shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="WebOS Command Palette" className="w-full">
          <div className="flex items-center gap-2 px-4 py-3 border-b border-[var(--border-subtle)]">
            <Search className="w-4 h-4 text-[var(--text-muted)]" />
            <Command.Input
              autoFocus
              value={search}
              onValueChange={setSearch}
              placeholder="Launch apps, open files, or switch themes..."
              className="w-full bg-transparent text-sm outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-[var(--text-muted)]">ESC</kbd>
          </div>

          <Command.List className="max-h-[360px] overflow-y-auto p-2 text-sm">
            <Command.Empty className="py-8 text-center text-xs text-[var(--text-muted)]">
              No results found.
            </Command.Empty>

            <Command.Group heading="Applications" className="text-[11px] font-semibold text-[var(--text-muted)] px-2 py-1">
              {APP_REGISTRY.map((app) => (
                <Command.Item
                  key={app.id}
                  value={`${app.title} ${app.description} ${app.category}`}
                  onSelect={() => {
                    openWindow({
                      appId: app.id,
                      title: app.title,
                      icon: app.icon,
                      defaultSize: app.defaultSize,
                      minSize: app.minSize,
                      singleton: app.singleton,
                    });
                    onOpenChange(false);
                  }}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer text-[var(--text-primary)] aria-selected:bg-[var(--accent-primary)]/20"
                >
                  <AppIcon name={app.icon} className="w-4 h-4 text-[var(--accent-primary)]" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-xs">{app.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">{app.description}</div>
                  </div>
                </Command.Item>
              ))}
            </Command.Group>

            {files.length > 0 && (
              <Command.Group heading="Files (VFS)" className="text-[11px] font-semibold text-[var(--text-muted)] px-2 py-1 mt-1">
                {files.map((file) => (
                  <Command.Item
                    key={file.path}
                    value={file.path}
                    onSelect={() => {
                      const app = findAppForFile(file.path) ?? APP_REGISTRY.find((a) => a.id === 'text-editor')!;
                      openWindow({
                        appId: app.id,
                        title: `${file.name} — ${app.title}`,
                        icon: app.icon,
                        defaultSize: app.defaultSize,
                        minSize: app.minSize,
                        launchProps: { filePath: file.path },
                      });
                      onOpenChange(false);
                    }}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer text-[var(--text-primary)] aria-selected:bg-[var(--accent-primary)]/20"
                  >
                    <FileText className="w-4 h-4 text-[var(--accent-secondary)]" />
                    <span className="text-xs truncate">{file.path}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            <Command.Group heading="Themes" className="text-[11px] font-semibold text-[var(--text-muted)] px-2 py-1 mt-1">
              {THEMES.map((t) => (
                <Command.Item
                  key={t.id}
                  value={`theme ${t.label} ${t.id}`}
                  onSelect={() => {
                    setTheme(t.id);
                    onOpenChange(false);
                  }}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer text-[var(--text-primary)] aria-selected:bg-[var(--accent-primary)]/20"
                >
                  <Palette className="w-4 h-4 text-[var(--accent-primary)]" />
                  <span className="text-xs">Switch Theme: {t.label}</span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group heading="Quick Actions" className="text-[11px] font-semibold text-[var(--text-muted)] px-2 py-1 mt-1">
              <Command.Item
                value="minimize all show desktop"
                onSelect={() => {
                  useWindowStore.getState().minimizeAll();
                  onOpenChange(false);
                }}
                className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer text-[var(--text-primary)] aria-selected:bg-[var(--accent-primary)]/20"
              >
                <LayoutGrid className="w-4 h-4 text-[var(--accent-secondary)]" />
                <span className="text-xs">Show Desktop (Minimize All)</span>
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
