import { useCallback, useEffect, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  Folder,
  FileText,
  ArrowUp,
  Plus,
  FolderPlus,
  Trash2,
  Download,
  Upload,
  Search,
  Copy,
  Scissors,
  ClipboardPaste,
  RotateCcw,
  HardDrive,
  Unplug,
} from 'lucide-react';
import { vfs, getParentPath, normalizePath } from '@/kernel/vfs';
import { isLocalMountSupported } from '@/kernel/localMount';
import { useLocalMountStore } from '@/store/localMountStore';
import { eventBus } from '@/kernel/eventBus';
import { useWindowStore } from '@/store/windowStore';
import { useNotificationStore } from '@/store/notificationStore';
import { findAppForFile, getAppManifest } from '@/apps/registry';
import type { AppLaunchProps, VFSNode } from '@/kernel/types';

const SIDEBAR_LOCATIONS = [
  { label: 'Home', path: '/home/user' },
  { label: 'Desktop', path: '/home/user/Desktop' },
  { label: 'Documents', path: '/home/user/Documents' },
  { label: 'Downloads', path: '/home/user/Downloads' },
  { label: 'Pictures', path: '/home/user/Pictures' },
  { label: 'Music', path: '/home/user/Music' },
  { label: 'Trash', path: '__TRASH__' },
];

export default function FileManagerApp(_props: AppLaunchProps) {
  const [cwd, setCwd] = useState('/home/user/Documents');
  const [entries, setEntries] = useState<VFSNode[]>([]);
  const [selected, setSelected] = useState<VFSNode | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [clipboard, setClipboard] = useState<{ mode: 'copy' | 'cut'; node: VFSNode } | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const openWindow = useWindowStore((s) => s.openWindow);
  const notify = useNotificationStore((s) => s.notify);
  const mountedName = useLocalMountStore((s) => s.rootName);
  const mountedEntries = useLocalMountStore((s) => s.entries);
  const mountFolder = useLocalMountStore((s) => s.mountFolder);
  const unmountFolder = useLocalMountStore((s) => s.unmountFolder);
  const createLocalFile = useLocalMountStore((s) => s.createFile);
  const parentRef = useRef<HTMLDivElement>(null);

  const isLocalView = cwd === '__LOCAL__';

  const loadEntries = useCallback(async () => {
    if (cwd === '__LOCAL__') {
      const localNodes: VFSNode[] = mountedEntries.map((entry) => ({
        path: `local://${entry.key}`,
        parentPath: '__LOCAL__',
        name: entry.name,
        nodeType: entry.kind === 'directory' ? 'dir' : 'file',
        mimeType: entry.kind === 'directory' ? 'inode/directory' : 'text/plain',
        contentText: '',
        sizeBytes: entry.sizeBytes,
        contentHash: '',
        version: 1,
        isDeleted: false,
        updatedAt: new Date().toISOString(),
        syncStatus: 'synced',
      }));
      setEntries(localNodes);
      return;
    }
    if (searchQuery.trim()) {
      const res = await vfs.search(searchQuery);
      setEntries(res);
      return;
    }
    if (cwd === '__TRASH__') {
      const trash = await vfs.listTrash();
      setEntries(trash);
      return;
    }
    const list = await vfs.listDir(cwd);
    setEntries(list);
  }, [cwd, mountedEntries, searchQuery]);

  useEffect(() => {
    void loadEntries();
    const handler = () => void loadEntries();
    eventBus.on('fs:changed', handler);
    return () => eventBus.off('fs:changed', handler);
  }, [loadEntries]);

  const rowVirtualizer = useVirtualizer({
    count: entries.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 38,
    overscan: 8,
  });

  const handleMountLocal = async () => {
    if (!isLocalMountSupported()) {
      notify({
        appId: 'file-manager',
        level: 'warning',
        title: 'Local Folder Mount Unavailable',
        body: 'Requires Chrome or Edge (File System Access API).',
      });
      return;
    }
    try {
      const folderName = await mountFolder();
      setCwd('__LOCAL__');
      setSelected(null);
      notify({ appId: 'file-manager', level: 'success', title: 'Mounted Local Folder', body: folderName });
    } catch {
      // user cancelled picker
    }
  };

  const handleOpen = (node: VFSNode) => {
    if (cwd === '__TRASH__') return;
    if (isLocalView) {
      if (node.nodeType !== 'file') return;
      const app = getAppManifest('text-editor');
      if (!app) return;
      openWindow({
        appId: app.id,
        title: `${node.name} (Local) — ${app.title}`,
        icon: app.icon,
        defaultSize: app.defaultSize,
        minSize: app.minSize,
        launchProps: { args: { localFileKey: node.path.replace('local://', '') } },
      });
      return;
    }
    if (node.nodeType === 'dir') {
      setCwd(node.path);
      setSelected(null);
      return;
    }
    const app = findAppForFile(node.path) ?? getAppManifest('text-editor');
    if (!app) return;
    openWindow({
      appId: app.id,
      title: `${node.name} — ${app.title}`,
      icon: app.icon,
      defaultSize: app.defaultSize,
      minSize: app.minSize,
      launchProps: { filePath: node.path },
    });
  };

  const handleNewFile = async () => {
    if (cwd === '__TRASH__') return;
    const name = `untitled-${Date.now().toString(36).slice(-4)}.md`;
    if (isLocalView) {
      await createLocalFile(name, `# ${name}\n`);
      notify({ appId: 'file-manager', level: 'success', title: 'Local File Created', body: name });
      return;
    }
    await vfs.writeFile(normalizePath(`${cwd}/${name}`), `# ${name}\n`);
    notify({ appId: 'file-manager', level: 'success', title: 'File Created', body: name });
  };

  const handleNewFolder = async () => {
    if (cwd === '__TRASH__') return;
    const name = `folder-${Date.now().toString(36).slice(-4)}`;
    await vfs.mkdir(normalizePath(`${cwd}/${name}`));
    notify({ appId: 'file-manager', level: 'success', title: 'Folder Created', body: name });
  };

  const handleDelete = async (node: VFSNode) => {
    const permanent = cwd === '__TRASH__';
    await vfs.remove(node.path, permanent);
    setSelected(null);
    notify({
      appId: 'file-manager',
      level: 'info',
      title: permanent ? 'Permanently Deleted' : 'Moved to Trash',
      body: node.name,
    });
  };

  const handlePaste = async () => {
    if (!clipboard || cwd === '__TRASH__') return;
    const targetPath = normalizePath(`${cwd}/${clipboard.node.name}`);
    if (clipboard.mode === 'copy') {
      await vfs.copy(clipboard.node.path, targetPath);
    } else {
      await vfs.move(clipboard.node.path, targetPath);
      setClipboard(null);
    }
    notify({ appId: 'file-manager', level: 'success', title: 'Pasted', body: targetPath });
  };

  const handleExportZip = async () => {
    const target = cwd === '__TRASH__' ? '/home/user' : cwd;
    const blob = await vfs.exportZip(target);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `webos-export-${Date.now()}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    notify({ appId: 'file-manager', level: 'success', title: 'ZIP Exported', body: target });
  };

  const handleHostFiles = async (files: FileList | null) => {
    if (!files || cwd === '__TRASH__') return;
    for (const file of Array.from(files)) {
      const text = await file.text();
      await vfs.writeFile(normalizePath(`${cwd}/${file.name}`), text, file.type || undefined);
    }
    notify({
      appId: 'file-manager',
      level: 'success',
      title: 'Uploaded to VFS',
      body: `${files.length} file(s) imported`,
    });
  };

  return (
    <div
      className={`h-full flex flex-col text-xs ${isDragOver ? 'ring-2 ring-[var(--accent-primary)] ring-inset' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        void handleHostFiles(e.dataTransfer.files);
      }}
    >
      {/* Toolbar */}
      <div className="h-10 px-3 border-b border-[var(--border-subtle)] flex items-center gap-2 bg-[var(--surface-elevated)]/40">
        <button
          type="button"
          onClick={() => cwd !== '__TRASH__' && setCwd(getParentPath(cwd))}
          className="p-1.5 rounded hover:bg-white/10 cursor-pointer"
          title="Up one level"
        >
          <ArrowUp className="w-3.5 h-3.5" />
        </button>

        <div className="flex-1 px-2.5 py-1 rounded bg-black/20 border border-[var(--border-subtle)] font-mono text-[11px] truncate">
          {cwd === '__TRASH__' ? 'Trash' : isLocalView ? `Local: ${mountedName ?? ''}` : cwd}
        </div>

        <button
          type="button"
          onClick={() => void handleMountLocal()}
          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] cursor-pointer shrink-0"
          title="Mount a real folder from your PC"
          data-testid="mount-local-folder"
        >
          <HardDrive className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
          <span className="hidden md:inline">Mount Local Folder</span>
        </button>

        <div className="flex items-center gap-1 px-2 py-1 rounded bg-black/20 border border-[var(--border-subtle)] w-44">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search VFS..."
            className="w-full bg-transparent outline-none text-[11px]"
          />
        </div>

        <button type="button" onClick={handleNewFile} className="p-1.5 rounded hover:bg-white/10 cursor-pointer" title="New File">
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={handleNewFolder} className="p-1.5 rounded hover:bg-white/10 cursor-pointer" title="New Folder">
          <FolderPlus className="w-3.5 h-3.5" />
        </button>
        {clipboard && (
          <button type="button" onClick={handlePaste} className="p-1.5 rounded hover:bg-white/10 text-[var(--accent-primary)] cursor-pointer" title="Paste">
            <ClipboardPaste className="w-3.5 h-3.5" />
          </button>
        )}
        <label className="p-1.5 rounded hover:bg-white/10 cursor-pointer" title="Upload from Host">
          <Upload className="w-3.5 h-3.5" />
          <input type="file" multiple className="hidden" onChange={(e) => void handleHostFiles(e.target.files)} />
        </label>
        <button type="button" onClick={handleExportZip} className="p-1.5 rounded hover:bg-white/10 cursor-pointer" title="Export ZIP">
          <Download className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Body: Sidebar + Virtualized List + Preview */}
      <div className="flex-1 min-h-0 flex">
        {/* Sidebar */}
        <aside className="w-40 shrink-0 border-r border-[var(--border-subtle)] p-2 space-y-1 bg-black/10">
          {SIDEBAR_LOCATIONS.map((loc) => (
            <button
              key={loc.path}
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCwd(loc.path);
                setSelected(null);
              }}
              className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center gap-2 transition cursor-pointer ${
                cwd === loc.path ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] font-medium' : 'hover:bg-white/10'
              }`}
            >
              {loc.path === '__TRASH__' ? <Trash2 className="w-3.5 h-3.5" /> : <Folder className="w-3.5 h-3.5" />}
              <span>{loc.label}</span>
            </button>
          ))}

          {mountedName && (
            <div className="pt-2 mt-2 border-t border-[var(--border-subtle)] space-y-1">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCwd('__LOCAL__');
                  setSelected(null);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center gap-2 transition cursor-pointer ${
                  isLocalView ? 'bg-[var(--accent-secondary)]/20 text-[var(--accent-secondary)] font-medium' : 'hover:bg-white/10'
                }`}
              >
                <HardDrive className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{mountedName}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  unmountFolder();
                  setCwd('/home/user/Documents');
                }}
                className="w-full text-left px-2.5 py-1 rounded-lg flex items-center gap-2 text-[11px] text-[var(--text-muted)] hover:bg-white/10 cursor-pointer"
              >
                <Unplug className="w-3 h-3" />
                <span>Unmount</span>
              </button>
            </div>
          )}
        </aside>

        {/* Virtualized File List */}
        <div ref={parentRef} className="flex-1 overflow-auto p-2">
          {entries.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-[var(--text-muted)] gap-1">
              <span>This folder is empty</span>
              <span className="text-[11px]">Drop files here from your computer to import</span>
            </div>
          ) : (
            <div style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: 'relative' }}>
              {rowVirtualizer.getVirtualItems().map((vRow) => {
                const node = entries[vRow.index];
                if (!node) return null;
                const isSelected = selected?.path === node.path;
                return (
                  <div
                    key={node.path}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: `${vRow.size}px`,
                      transform: `translateY(${vRow.start}px)`,
                    }}
                    onClick={() => setSelected(node)}
                    onDoubleClick={() => handleOpen(node)}
                    className={`flex items-center justify-between px-3 rounded-lg cursor-pointer select-none ${
                      isSelected ? 'bg-[var(--accent-primary)]/20 text-[var(--text-primary)]' : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {node.nodeType === 'dir' ? (
                        <Folder className="w-4 h-4 text-amber-400 shrink-0" />
                      ) : (
                        <FileText className="w-4 h-4 text-[var(--accent-secondary)] shrink-0" />
                      )}
                      <span className="truncate">{node.name}</span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)] shrink-0">
                      <span>{node.nodeType === 'dir' ? 'Folder' : `${node.sizeBytes} B`}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Preview Pane */}
        <aside className="w-56 shrink-0 border-l border-[var(--border-subtle)] p-3 flex flex-col gap-3 bg-black/10">
          {selected ? (
            <>
              <div className="font-semibold truncate">{selected.name}</div>
              <div className="text-[11px] text-[var(--text-muted)] space-y-1">
                <div>Type: {selected.mimeType}</div>
                <div>Size: {selected.sizeBytes} bytes</div>
                <div>Version: v{selected.version}</div>
              </div>
              {selected.nodeType === 'file' && (
                <pre className="flex-1 overflow-auto p-2 rounded bg-black/25 text-[10px] font-mono whitespace-pre-wrap break-all">
                  {selected.contentText.slice(0, 600)}
                </pre>
              )}
              <div className="flex flex-wrap gap-1.5">
                {cwd === '__TRASH__' ? (
                  <button
                    type="button"
                    onClick={() => void vfs.restore(selected.path)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 text-white text-[11px] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Restore
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setClipboard({ mode: 'copy', node: selected })}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => setClipboard({ mode: 'cut', node: selected })}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] cursor-pointer"
                    >
                      <Scissors className="w-3 h-3" /> Cut
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => void handleDelete(selected)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-600/80 hover:bg-rose-600 text-white text-[11px] cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Delete
                </button>
              </div>
            </>
          ) : (
            <div className="h-full flex items-center justify-center text-[var(--text-muted)] text-center">
              Select a file to inspect or preview
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
