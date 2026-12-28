import { useState } from 'react';
import { Globe, Plus, X, RotateCw, ExternalLink, Bookmark, ShieldAlert, MonitorPlay } from 'lucide-react';
import { CloudAppViewport } from '@/apps/cloudApps/CloudAppWindow';
import type { AppLaunchProps } from '@/kernel/types';

interface BrowserTab {
  id: string;
  title: string;
  url: string;
}

const DEFAULT_BOOKMARKS = [
  { title: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Operating_system' },
  { title: 'MDN Docs', url: 'https://developer.mozilla.org' },
  { title: 'Example', url: 'https://example.com' },
];

function sanitizeUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return 'https://example.com';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export default function BrowserApp({ initialUrl }: AppLaunchProps) {
  const [tabs, setTabs] = useState<BrowserTab[]>([
    { id: 't1', title: 'Example', url: initialUrl ?? 'https://example.com' },
  ]);
  const [activeId, setActiveId] = useState('t1');
  const [address, setAddress] = useState(initialUrl ?? 'https://example.com');
  const [reloadKey, setReloadKey] = useState(0);
  const [cloudMode, setCloudMode] = useState(false);

  const activeTab = tabs.find((t) => t.id === activeId) ?? tabs[0];

  const navigate = (url: string) => {
    const clean = sanitizeUrl(url);
    setAddress(clean);
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab?.id ? { ...t, url: clean, title: new URL(clean).hostname } : t)),
    );
  };

  const addTab = () => {
    const id = `t_${Date.now().toString(36)}`;
    setTabs((prev) => [...prev, { id, title: 'New Tab', url: 'https://example.com' }]);
    setActiveId(id);
    setAddress('https://example.com');
  };

  return (
    <div className="h-full flex flex-col text-xs">
      {/* Tabs */}
      <div className="h-9 px-2 border-b border-[var(--border-subtle)] flex items-center gap-1 bg-[var(--surface-elevated)]/60 overflow-x-auto">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            onClick={() => {
              setActiveId(tab.id);
              setAddress(tab.url);
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md cursor-pointer max-w-[160px] ${
              tab.id === activeTab?.id ? 'bg-[var(--surface-window)] font-medium' : 'hover:bg-white/5 text-[var(--text-muted)]'
            }`}
          >
            <Globe className="w-3.5 h-3.5 shrink-0 text-[var(--accent-primary)]" />
            <span className="truncate">{tab.title}</span>
            {tabs.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const next = tabs.filter((t) => t.id !== tab.id);
                  setTabs(next);
                  if (activeId === tab.id && next[0]) {
                    setActiveId(next[0].id);
                    setAddress(next[0].url);
                  }
                }}
                className="hover:text-rose-400 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        ))}
        <button type="button" onClick={addTab} className="p-1 rounded hover:bg-white/10 cursor-pointer" title="New Tab">
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Address Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigate(address);
        }}
        className="h-10 px-2.5 border-b border-[var(--border-subtle)] flex items-center gap-2 bg-black/15"
      >
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="p-1.5 rounded hover:bg-white/10 cursor-pointer"
          title="Reload"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className="flex-1 px-3 py-1 rounded-lg bg-black/25 border border-[var(--border-subtle)] outline-none focus:border-[var(--accent-primary)]"
          placeholder="https://example.com"
        />
        <button
          type="button"
          onClick={() => setCloudMode((v) => !v)}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded cursor-pointer text-[11px] shrink-0 ${
            cloudMode ? 'bg-[var(--accent-primary)] text-white' : 'bg-white/10 hover:bg-white/20'
          }`}
          title="Toggle Cloud Browser Stream (KasmVNC)"
        >
          <MonitorPlay className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{cloudMode ? 'Cloud ON' : 'Cloud Stream'}</span>
        </button>
        <a
          href={activeTab?.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20"
          title="Open in New Browser Tab"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </form>

      {/* Bookmarks Bar */}
      <div className="px-3 py-1.5 border-b border-[var(--border-subtle)] flex items-center gap-2 bg-black/10 text-[11px]">
        <Bookmark className="w-3 h-3 text-[var(--text-muted)]" />
        {DEFAULT_BOOKMARKS.map((b) => (
          <button
            key={b.url}
            type="button"
            onClick={() => navigate(b.url)}
            className="px-2 py-0.5 rounded hover:bg-white/10 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {b.title}
          </button>
        ))}
      </div>

      {/* Security Notice Banner */}
      <div className="px-3 py-1 bg-amber-500/10 border-b border-amber-500/20 text-[11px] text-amber-300 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5" />
          Sandboxed iframe. Sites sending X-Frame-Options: DENY may appear blank — use the external link button.
        </span>
      </div>

      {/* Hardened Sandboxed Iframe OR Cloud Browser Stream */}
      <div className="flex-1 bg-white overflow-hidden">
        {cloudMode && activeTab ? (
          <CloudAppViewport
            appImage="webos-app-chrome"
            initialUrl={activeTab.url}
            onExit={() => setCloudMode(false)}
          />
        ) : (
          activeTab && (
            <iframe
              key={`${activeTab.id}-${reloadKey}`}
              src={activeTab.url}
              title={activeTab.title}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              referrerPolicy="no-referrer"
              className="w-full h-full border-0"
            />
          )
        )}
      </div>
    </div>
  );
}
