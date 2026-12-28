import { create } from 'zustand';

export interface StoreAppEntry {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  installed: boolean;
  source: 'catalog' | 'ai-generated';
  html: string;
  vfsPath?: string;
  createdAt: string;
}

const STORAGE_KEY = 'webos_osstore_apps_v25';

const FORBIDDEN_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\bwindow\.top\b/i, reason: 'Access to window.top is forbidden' },
  { pattern: /\bparent\.document\b/i, reason: 'Access to parent.document is forbidden' },
  { pattern: /\bdocument\.cookie\b/i, reason: 'Access to document.cookie is forbidden' },
  { pattern: /\beval\s*\(/i, reason: 'Dynamic eval() is forbidden' },
  { pattern: /\bnew\s+Function\b/i, reason: 'Dynamic new Function() is forbidden' },
];

export function validateGeneratedAppHtml(html: string): { safe: boolean; reason?: string } {
  if (!html.trim()) {
    return { safe: false, reason: 'Generated app HTML is empty' };
  }
  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.pattern.test(html)) {
      return { safe: false, reason: rule.reason };
    }
  }
  return { safe: true };
}

const DEFAULT_CATALOG: StoreAppEntry[] = [
  {
    id: 'pomodoro-mini',
    name: 'Pomodoro Focus Timer',
    description: 'Sandboxed third-party timer widget communicating via postMessage.',
    permissions: ['notifications:send'],
    installed: false,
    source: 'catalog',
    createdAt: '2026-12-27T00:00:00.000Z',
    html: `<!doctype html><html><body style="font-family:sans-serif;background:#0f172a;color:#f8fafc;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;margin:0"><h2 id="t">25:00</h2><button onclick="let s=1500;setInterval(()=>{if(s>0)s--;t.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')},1000);parent.postMessage({type:'webos:notify',title:'Pomodoro Started'},'*')" style="padding:8px 16px;border-radius:8px;border:0;background:#3b82f6;color:#fff;cursor:pointer">Start Session</button></body></html>`,
  },
  {
    id: 'json-formatter',
    name: 'JSON Inspector',
    description: 'Sandboxed JSON pretty-printer & validator.',
    permissions: [],
    installed: false,
    source: 'catalog',
    createdAt: '2026-12-27T00:00:00.000Z',
    html: `<!doctype html><html><body style="font-family:monospace;background:#0f172a;color:#e2e8f0;padding:12px"><h3>JSON Inspector</h3><textarea id="t" style="width:100%;height:140px;background:#1e293b;color:#fff;border:1px solid #334155">{"webos":"v2.5"}</textarea><button onclick="try{t.value=JSON.stringify(JSON.parse(t.value),null,2)}catch(e){t.value='Invalid JSON: '+e.message}" style="margin-top:8px;padding:6px 12px;background:#06b6d4;border:0;color:#000;border-radius:6px;cursor:pointer">Format</button></body></html>`,
  },
];

function loadApps(): StoreAppEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CATALOG;
    const parsed = JSON.parse(raw) as StoreAppEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_CATALOG;
    return parsed;
  } catch {
    return DEFAULT_CATALOG;
  }
}

function saveApps(apps: StoreAppEntry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(apps));
  } catch {
    // ignore storage errors in tests/private mode
  }
}

interface OsStoreState {
  apps: StoreAppEntry[];
  toggleInstall: (id: string) => StoreAppEntry | undefined;
  installGeneratedApp: (app: Omit<StoreAppEntry, 'installed' | 'source' | 'createdAt'>) => { ok: boolean; reason?: string; entry?: StoreAppEntry };
  uninstallApp: (id: string) => void;
}

export const useOsStore = create<OsStoreState>((set, get) => ({
  apps: loadApps(),

  toggleInstall: (id) => {
    let updated: StoreAppEntry | undefined;
    const next = get().apps.map((app) => {
      if (app.id !== id) return app;
      updated = { ...app, installed: !app.installed };
      return updated;
    });
    saveApps(next);
    set({ apps: next });
    return updated;
  },

  installGeneratedApp: (input) => {
    const check = validateGeneratedAppHtml(input.html);
    if (!check.safe) {
      return { ok: false, reason: check.reason };
    }
    const entry: StoreAppEntry = {
      ...input,
      installed: true,
      source: 'ai-generated',
      createdAt: new Date().toISOString(),
    };
    const filtered = get().apps.filter((a) => a.id !== entry.id);
    const next = [entry, ...filtered];
    saveApps(next);
    set({ apps: next });
    return { ok: true, entry };
  },

  uninstallApp: (id) => {
    const existing = get().apps.find((a) => a.id === id);
    if (!existing) return;
    const next =
      existing.source === 'ai-generated'
        ? get().apps.filter((a) => a.id !== id)
        : get().apps.map((a) => (a.id === id ? { ...a, installed: false } : a));
    saveApps(next);
    set({ apps: next });
  },
}));
