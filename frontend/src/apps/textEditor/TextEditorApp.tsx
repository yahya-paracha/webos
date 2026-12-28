import { useEffect, useMemo, useRef, useState } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { Save, Plus, X, Eye, EyeOff, Users } from 'lucide-react';
import { vfs, getBaseName } from '@/kernel/vfs';
import { useLocalMountStore } from '@/store/localMountStore';
import { useNotificationStore } from '@/store/notificationStore';
import { useThemeStore } from '@/store/themeStore';
import { useCollabStore } from '@/store/collabStore';
import { getSharedDoc } from '@/services/collaboration';
import type { AppLaunchProps } from '@/kernel/types';

interface EditorTab {
  id: string;
  path: string;
  name: string;
  content: string;
  dirty: boolean;
  localFileKey?: string;
}

function detectLanguage(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'typescript';
  if (lower.endsWith('.js') || lower.endsWith('.jsx')) return 'javascript';
  if (lower.endsWith('.py')) return 'python';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.css')) return 'css';
  if (lower.endsWith('.html')) return 'html';
  if (lower.endsWith('.md')) return 'markdown';
  return 'plaintext';
}

export default function TextEditorApp({ filePath, args }: AppLaunchProps) {
  const theme = useThemeStore((s) => s.theme);
  const notify = useNotificationStore((s) => s.notify);
  const roomId = useCollabStore((s) => s.roomId);
  const readLocalFile = useLocalMountStore((s) => s.readFileByKey);
  const writeLocalFile = useLocalMountStore((s) => s.writeFileByKey);

  const localFileKey = typeof args?.localFileKey === 'string' ? args.localFileKey : undefined;
  const initialPath = localFileKey ? `local://${localFileKey}` : (filePath ?? '/home/user/Documents/Welcome.md');

  const [tabs, setTabs] = useState<EditorTab[]>([
    {
      id: 'tab_initial',
      path: initialPath,
      name: getBaseName(localFileKey ?? initialPath),
      content: '',
      dirty: false,
      localFileKey,
    },
  ]);
  const [activeId, setActiveId] = useState('tab_initial');
  const [showPreview, setShowPreview] = useState(true);
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);

  const activeTab = tabs.find((t) => t.id === activeId) ?? tabs[0];

  useEffect(() => {
    if (localFileKey) {
      readLocalFile(localFileKey)
        .then((content) => {
          setTabs((prev) =>
            prev.map((t) => (t.id === 'tab_initial' ? { ...t, content, dirty: false } : t)),
          );
        })
        .catch(() => undefined);
      return;
    }

    const vfsTarget = filePath ?? '/home/user/Documents/Welcome.md';
    vfs
      .readFile(vfsTarget)
      .then((node) => {
        setTabs((prev) =>
          prev.map((t) =>
            t.id === 'tab_initial'
              ? { ...t, path: node.path, name: node.name, content: node.contentText, dirty: false }
              : t,
          ),
        );
      })
      .catch(() => {
        setTabs((prev) =>
          prev.map((t) =>
            t.id === 'tab_initial' ? { ...t, content: '# New Document\n\nStart writing...' } : t,
          ),
        );
      });
  }, [filePath, localFileKey, readLocalFile]);

  // Sync active document content with Yjs CRDT when a multiplayer room is active
  useEffect(() => {
    if (!roomId || !activeTab) return;
    const doc = getSharedDoc();
    if (!doc) return;

    const yText = doc.getText(`monaco:${activeTab.path}`);
    let applyingRemote = false;

    if (yText.length === 0 && activeTab.content) {
      yText.insert(0, activeTab.content);
    } else if (yText.length > 0 && yText.toString() !== activeTab.content) {
      const synced = yText.toString();
      setTabs((prev) =>
        prev.map((t) => (t.id === activeTab.id ? { ...t, content: synced, dirty: true } : t)),
      );
    }

    const onYUpdate = () => {
      if (applyingRemote) return;
      const remoteVal = yText.toString();
      setTabs((prev) =>
        prev.map((t) => (t.id === activeTab.id && t.content !== remoteVal ? { ...t, content: remoteVal, dirty: true } : t)),
      );
    };

    const editor = editorRef.current;
    const modelListener = editor?.onDidChangeModelContent(() => {
      const nextVal = editor.getValue();
      if (yText.toString() === nextVal) return;
      applyingRemote = true;
      doc.transact(() => {
        yText.delete(0, yText.length);
        yText.insert(0, nextVal);
      });
      applyingRemote = false;
    });

    yText.observe(onYUpdate);
    return () => {
      yText.unobserve(onYUpdate);
      modelListener?.dispose();
    };
  }, [roomId, activeTab?.id, activeTab?.path]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleEditorMount: OnMount = (editor) => {
    editorRef.current = editor;
  };

  const handleSave = async (tab: EditorTab | undefined) => {
    if (!tab) return;
    if (tab.localFileKey) {
      await writeLocalFile(tab.localFileKey, tab.content);
      setTabs((prev) => prev.map((t) => (t.id === tab.id ? { ...t, dirty: false } : t)));
      notify({ appId: 'text-editor', level: 'success', title: 'Saved Local File', body: tab.localFileKey });
      return;
    }
    await vfs.writeFile(tab.path, tab.content);
    setTabs((prev) => prev.map((t) => (t.id === tab.id ? { ...t, dirty: false } : t)));
    notify({ appId: 'text-editor', level: 'success', title: 'Saved', body: tab.path });
  };

  const handleNewTab = () => {
    const id = `tab_${Date.now().toString(36)}`;
    const path = `/home/user/Documents/note-${id.slice(-4)}.md`;
    setTabs((prev) => [
      ...prev,
      { id, path, name: getBaseName(path), content: '# Untitled Note\n', dirty: true },
    ]);
    setActiveId(id);
  };

  const isMarkdown = activeTab?.path.toLowerCase().endsWith('.md') ?? false;

  const sanitizedHtml = useMemo(() => {
    if (!isMarkdown || !activeTab) return '';
    const rawHtml = marked.parse(activeTab.content, { async: false });
    return DOMPurify.sanitize(typeof rawHtml === 'string' ? rawHtml : '');
  }, [activeTab, isMarkdown]);

  return (
    <div className="h-full flex flex-col text-xs">
      {/* Tab Bar */}
      <div className="h-9 px-2 border-b border-[var(--border-subtle)] flex items-center justify-between bg-[var(--surface-elevated)]/50">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => (
            <div
              key={tab.id}
              onClick={() => setActiveId(tab.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-t-md cursor-pointer ${
                tab.id === activeTab?.id
                  ? 'bg-[var(--surface-window)] text-[var(--text-primary)] font-medium'
                  : 'text-[var(--text-muted)] hover:bg-white/5'
              }`}
            >
              <span>
                {tab.name}
                {tab.dirty ? ' •' : ''}
              </span>
              {tabs.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const remaining = tabs.filter((t) => t.id !== tab.id);
                    setTabs(remaining);
                    if (activeId === tab.id && remaining[0]) setActiveId(remaining[0].id);
                  }}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
          <button type="button" onClick={handleNewTab} className="p-1 rounded hover:bg-white/10 cursor-pointer" title="New Tab">
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {roomId && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px]">
              <Users className="w-3 h-3" /> Collab Synced
            </span>
          )}
          {isMarkdown && (
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-white/10 cursor-pointer"
            >
              {showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>Preview</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleSave(activeTab)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--accent-primary)] text-white font-medium cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>
        </div>
      </div>

      {/* Editor + Optional Markdown Split Preview */}
      <div className="flex-1 min-h-0 flex">
        <div className="flex-1 min-w-0">
          {activeTab && (
            <Editor
              height="100%"
              language={detectLanguage(activeTab.path)}
              theme={theme === 'light' || theme === 'retro' ? 'light' : 'vs-dark'}
              value={activeTab.content}
              onMount={handleEditorMount}
              onChange={(val) => {
                const next = val ?? '';
                setTabs((prev) =>
                  prev.map((t) => (t.id === activeTab.id ? { ...t, content: next, dirty: true } : t)),
                );
              }}
              options={{
                minimap: { enabled: false },
                fontSize: 13,
                fontFamily: 'JetBrains Mono, monospace',
                wordWrap: 'on',
                automaticLayout: true,
              }}
            />
          )}
        </div>

        {isMarkdown && showPreview && (
          <div
            className="w-1/2 border-l border-[var(--border-subtle)] p-4 overflow-y-auto prose prose-invert prose-sm max-w-none bg-black/10"
            dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
          />
        )}
      </div>
    </div>
  );
}
