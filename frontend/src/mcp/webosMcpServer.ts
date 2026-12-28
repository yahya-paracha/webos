import { z } from 'zod';
import { vfs } from '@/kernel/vfs';
import { useWindowStore } from '@/store/windowStore';
import { useThemeStore } from '@/store/themeStore';
import { useOsStore } from '@/store/osStore';
import { APP_REGISTRY, getAppManifest } from '@/apps/registry';
import type { ThemeId } from '@/kernel/types';

export type MCPToolTier = 'read' | 'action' | 'mutating' | 'destructive';

export interface MCPToolDefinition {
  name: string;
  tier: MCPToolTier;
  description: string;
  requiresConfirmation: boolean;
  schema: z.ZodTypeAny;
  execute: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
}

function buildMiniAppHtml(name: string, prompt: string): string {
  const lower = prompt.toLowerCase();
  const safeTitle = name.replace(/[<>&"']/g, '');

  if (lower.includes('pomodoro') || lower.includes('timer')) {
    return `<!doctype html><html><body style="font-family:system-ui,sans-serif;background:#0b0f19;color:#f8fafc;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;margin:0;gap:14px"><h2 style="margin:0">${safeTitle}</h2><div id="clock" style="font-size:48px;font-weight:700;font-variant-numeric:tabular-nums">25:00</div><div style="display:flex;gap:8px"><button id="start" style="padding:8px 16px;border-radius:8px;border:0;background:#3b82f6;color:#fff;cursor:pointer">Start</button><button id="reset" style="padding:8px 16px;border-radius:8px;border:0;background:#334155;color:#fff;cursor:pointer">Reset</button></div><script>let s=1500,id=null;const c=document.getElementById('clock');const r=()=>{c.textContent=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};document.getElementById('start').onclick=()=>{if(id){clearInterval(id);id=null;return}id=setInterval(()=>{if(s>0){s--;r()}},1000)};document.getElementById('reset').onclick=()=>{clearInterval(id);id=null;s=1500;r()};</script></body></html>`;
  }

  if (lower.includes('habit') || lower.includes('todo') || lower.includes('task')) {
    return `<!doctype html><html><body style="font-family:system-ui,sans-serif;background:#0b0f19;color:#f8fafc;padding:20px;margin:0"><h2 style="margin-top:0">${safeTitle}</h2><div style="display:flex;gap:8px;margin-bottom:12px"><input id="inp" placeholder="Add item..." style="flex:1;padding:8px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#fff"/><button id="add" style="padding:8px 14px;border-radius:8px;border:0;background:#22c55e;color:#052e16;font-weight:600;cursor:pointer">Add</button></div><ul id="list" style="list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:6px"></ul><script>const inp=document.getElementById('inp'),list=document.getElementById('list');document.getElementById('add').onclick=()=>{const v=inp.value.trim();if(!v)return;const li=document.createElement('li');li.textContent=v;li.style.cssText='padding:8px 12px;border-radius:8px;background:#1e293b;cursor:pointer';li.onclick=()=>li.style.textDecoration=li.style.textDecoration?'':'line-through';list.appendChild(li);inp.value=''};</script></body></html>`;
  }

  if (lower.includes('converter') || lower.includes('unit')) {
    return `<!doctype html><html><body style="font-family:system-ui,sans-serif;background:#0b0f19;color:#f8fafc;padding:20px;margin:0"><h2 style="margin-top:0">${safeTitle}</h2><p style="color:#94a3b8;font-size:13px">Kilometers ↔ Miles Converter</p><input id="km" type="number" value="10" style="padding:8px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#fff;width:140px"/> km = <strong id="mi">6.21</strong> mi<script>const km=document.getElementById('km'),mi=document.getElementById('mi');km.oninput=()=>{mi.textContent=(Number(km.value||0)*0.621371).toFixed(2)};</script></body></html>`;
  }

  return `<!doctype html><html><body style="font-family:system-ui,sans-serif;background:#0b0f19;color:#f8fafc;padding:20px;margin:0"><h2 style="margin-top:0">${safeTitle}</h2><p style="color:#94a3b8;font-size:13px">Built by ARIA MCP App Builder</p><textarea id="pad" rows="8" style="width:100%;padding:10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#fff" placeholder="Notes for ${safeTitle}..."></textarea></body></html>`;
}

export const WEBOS_MCP_TOOLS: MCPToolDefinition[] = [
  {
    name: 'vfs_list_dir',
    tier: 'read',
    description: 'List files and folders at a VFS path',
    requiresConfirmation: false,
    schema: z.object({ path: z.string().default('/home/user') }),
    execute: async (args) => {
      const path = typeof args.path === 'string' ? args.path : '/home/user';
      const nodes = await vfs.listDir(path);
      return {
        path,
        entries: nodes.map((n) => ({ name: n.name, path: n.path, type: n.nodeType, size: n.sizeBytes })),
      };
    },
  },
  {
    name: 'vfs_read_file',
    tier: 'read',
    description: 'Read UTF-8 contents of a file in VFS',
    requiresConfirmation: false,
    schema: z.object({ path: z.string() }),
    execute: async (args) => {
      const path = String(args.path ?? '');
      const node = await vfs.readFile(path);
      return { path: node.path, content: node.contentText, sizeBytes: node.sizeBytes };
    },
  },
  {
    name: 'vfs_search',
    tier: 'read',
    description: 'Full-text search across VFS files and directories',
    requiresConfirmation: false,
    schema: z.object({ query: z.string() }),
    execute: async (args) => {
      const query = String(args.query ?? '');
      const results = await vfs.search(query);
      return { query, matches: results.map((r) => ({ path: r.path, type: r.nodeType })) };
    },
  },
  {
    name: 'wm_list_windows',
    tier: 'read',
    description: 'Inspect currently open windows and active app',
    requiresConfirmation: false,
    schema: z.object({}),
    execute: async () => {
      const { windows, activeWindowId } = useWindowStore.getState();
      return {
        activeWindowId,
        windows: windows.map((w) => ({ id: w.id, appId: w.appId, title: w.title, isMinimized: w.isMinimized })),
      };
    },
  },
  {
    name: 'wm_open_app',
    tier: 'action',
    description: 'Launch a WebOS application by ID',
    requiresConfirmation: false,
    schema: z.object({ appId: z.string(), filePath: z.string().optional() }),
    execute: async (args) => {
      const appId = String(args.appId ?? '');
      const manifest = getAppManifest(appId);
      if (!manifest) {
        return { error: `Unknown appId: ${appId}. Available: ${APP_REGISTRY.map((a) => a.id).join(', ')}` };
      }
      const winId = useWindowStore.getState().openWindow({
        appId: manifest.id,
        title: manifest.title,
        icon: manifest.icon,
        defaultSize: manifest.defaultSize,
        minSize: manifest.minSize,
        singleton: manifest.singleton,
        launchProps: typeof args.filePath === 'string' ? { filePath: args.filePath } : undefined,
      });
      return { opened: manifest.id, windowId: winId };
    },
  },
  {
    name: 'wm_arrange_windows',
    tier: 'action',
    description: 'Tile two apps side-by-side (leftAppId and rightAppId)',
    requiresConfirmation: false,
    schema: z.object({ leftAppId: z.string(), rightAppId: z.string() }),
    execute: async (args) => {
      const leftManifest = getAppManifest(String(args.leftAppId ?? 'text-editor'));
      const rightManifest = getAppManifest(String(args.rightAppId ?? 'terminal'));
      if (!leftManifest || !rightManifest) {
        return { error: 'Invalid app IDs for side-by-side tiling' };
      }
      const store = useWindowStore.getState();
      const leftId = store.openWindow({
        appId: leftManifest.id,
        title: leftManifest.title,
        icon: leftManifest.icon,
        defaultSize: leftManifest.defaultSize,
        minSize: leftManifest.minSize,
      });
      const rightId = store.openWindow({
        appId: rightManifest.id,
        title: rightManifest.title,
        icon: rightManifest.icon,
        defaultSize: rightManifest.defaultSize,
        minSize: rightManifest.minSize,
      });
      store.tileSideBySide(leftId, rightId);
      return { tiled: [leftManifest.id, rightManifest.id] };
    },
  },
  {
    name: 'settings_set_theme',
    tier: 'action',
    description: 'Switch OS theme (dark, light, cyberpunk, retro, forest)',
    requiresConfirmation: false,
    schema: z.object({ theme: z.enum(['dark', 'light', 'cyberpunk', 'retro', 'forest']) }),
    execute: async (args) => {
      const theme = String(args.theme ?? 'dark') as ThemeId;
      useThemeStore.getState().setTheme(theme);
      return { theme };
    },
  },
  {
    name: 'vfs_write_file',
    tier: 'mutating',
    description: 'Create or overwrite a file in VFS (requires user confirmation)',
    requiresConfirmation: true,
    schema: z.object({ path: z.string(), content: z.string() }),
    execute: async (args) => {
      const path = String(args.path ?? '');
      const content = String(args.content ?? '');
      const node = await vfs.writeFile(path, content);
      return { written: node.path, version: node.version, sizeBytes: node.sizeBytes };
    },
  },
  {
    name: 'vfs_delete_node',
    tier: 'destructive',
    description: 'Move a file or directory to Trash (requires user confirmation)',
    requiresConfirmation: true,
    schema: z.object({ path: z.string() }),
    execute: async (args) => {
      const path = String(args.path ?? '');
      await vfs.remove(path, false);
      return { deleted: path };
    },
  },
  {
    name: 'terminal_exec',
    tier: 'mutating',
    description: 'Execute a virtual terminal command (requires user confirmation)',
    requiresConfirmation: true,
    schema: z.object({ command: z.string() }),
    execute: async (args) => {
      const command = String(args.command ?? '').trim();
      if (command === 'ls' || command.startsWith('ls ')) {
        const target = command.split(/\s+/)[1] || '/home/user';
        const list = await vfs.listDir(target);
        return { command, output: list.map((n) => n.name).join('  ') };
      }
      if (command === 'pwd') return { command, output: '/home/user' };
      if (command.startsWith('echo ')) return { command, output: command.slice(5) };
      if (command === 'uname') return { command, output: 'WebOS 2.5.0 HybridBrowserKernel' };
      return { command, output: `Dispatched to terminal sandbox: ${command}` };
    },
  },
  {
    name: 'osstore_scaffold_app',
    tier: 'mutating',
    description: 'Build, validate, and install a live sandboxed mini-app into OsStore',
    requiresConfirmation: true,
    schema: z.object({
      name: z.string(),
      prompt: z.string(),
    }),
    execute: async (args) => {
      const name = String(args.name ?? 'Custom Mini App').trim();
      const prompt = String(args.prompt ?? name).trim();
      const id = `ai-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}-${Date.now().toString(36).slice(-4)}`;
      const html = buildMiniAppHtml(name, prompt);
      const vfsPath = `/home/user/Apps/${id}.html`;

      const installRes = useOsStore.getState().installGeneratedApp({
        id,
        name,
        description: `Generated by ARIA: ${prompt}`,
        permissions: [],
        html,
        vfsPath,
      });

      if (!installRes.ok) {
        return { error: `Security validation rejected app: ${installRes.reason ?? 'unsafe code'}` };
      }

      await vfs.writeFile(vfsPath, html, 'text/html');
      return {
        installed: true,
        appId: id,
        name,
        vfsPath,
        note: 'Open OsStore to launch, inspect source code, or uninstall.',
      };
    },
  },
];

export function getMcpTool(name: string): MCPToolDefinition | undefined {
  return WEBOS_MCP_TOOLS.find((t) => t.name === name);
}
