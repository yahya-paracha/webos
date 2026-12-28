import { useEffect, useState } from 'react';
import * as Switch from '@radix-ui/react-switch';
import { Palette, User, Keyboard, Plug, Accessibility, Cloud, LayoutGrid, RefreshCw } from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';
import { useSessionStore, apiClient } from '@/store/sessionStore';
import { useWindowStore, type WorkspaceProfileId } from '@/store/windowStore';
import { useNotificationStore } from '@/store/notificationStore';
import type { AppLaunchProps, MCPServerConfig, ThemeId } from '@/kernel/types';

const THEMES: Array<{ id: ThemeId; name: string; swatch: string }> = [
  { id: 'dark', name: 'Obsidian Dark', swatch: '#0B0F19' },
  { id: 'light', name: 'Daylight Glass', swatch: '#EEF2F7' },
  { id: 'cyberpunk', name: 'Neon Cyberpunk', swatch: '#FF2A85' },
  { id: 'retro', name: 'Classic 95', swatch: '#008080' },
  { id: 'forest', name: 'Evergreen Forest', swatch: '#22C55E' },
];

type SettingsTab = 'appearance' | 'workspaces' | 'cloud' | 'account' | 'shortcuts' | 'mcp' | 'accessibility';

export default function SettingsApp(_props: AppLaunchProps) {
  const [tab, setTab] = useState<SettingsTab>('appearance');
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const reducedMotion = useThemeStore((s) => s.reducedMotion);
  const setReducedMotion = useThemeStore((s) => s.setReducedMotion);
  const fontScale = useThemeStore((s) => s.fontScale);
  const setFontScale = useThemeStore((s) => s.setFontScale);
  const floatingTaskbar = useThemeStore((s) => s.floatingTaskbar);
  const setFloatingTaskbar = useThemeStore((s) => s.setFloatingTaskbar);
  const trafficLights = useThemeStore((s) => s.trafficLights);
  const setTrafficLights = useThemeStore((s) => s.setTrafficLights);
  const showWidgets = useThemeStore((s) => s.showWidgets);
  const setShowWidgets = useThemeStore((s) => s.setShowWidgets);

  const activeProfile = useWindowStore((s) => s.activeProfile);
  const profiles = useWindowStore((s) => s.profiles);
  const switchWorkspaceProfile = useWindowStore((s) => s.switchWorkspaceProfile);
  const saveWorkspaceProfile = useWindowStore((s) => s.saveWorkspaceProfile);

  const user = useSessionStore((s) => s.user);
  const login = useSessionStore((s) => s.login);
  const register = useSessionStore((s) => s.register);
  const logout = useSessionStore((s) => s.logout);
  const notify = useNotificationStore((s) => s.notify);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [dockerStatus, setDockerStatus] = useState<'unknown' | 'online' | 'offline'>('unknown');
  const [dockerMessage, setDockerMessage] = useState('');
  const [geminiKey, setGeminiKey] = useState(() => {
    try {
      return localStorage.getItem('webos_gemini_key') ?? '';
    } catch {
      return '';
    }
  });
  const [mcpServers, setMcpServers] = useState<MCPServerConfig[]>([
    { id: 'builtin', name: 'Built-in WebOS MCP Server', transport: 'streamable_http', endpointUrl: 'in-browser://webos-mcp', enabled: true },
  ]);
  const [newMcpName, setNewMcpName] = useState('');
  const [newMcpUrl, setNewMcpUrl] = useState('');

  const checkDockerStatus = async () => {
    try {
      const res = await apiClient.get('/containers/status');
      const data = res.data?.data as { docker_available?: boolean; idle_timeout_minutes?: number };
      if (data?.docker_available) {
        setDockerStatus('online');
        setDockerMessage(`Docker connected · Idle shutdown: ${data.idle_timeout_minutes ?? 15}m`);
      } else {
        setDockerStatus('offline');
        setDockerMessage('Backend reachable, Docker daemon not running.');
      }
    } catch {
      setDockerStatus('offline');
      setDockerMessage('Backend API offline (start uvicorn on port 5050).');
    }
  };

  useEffect(() => {
    if (tab === 'cloud') {
      void checkDockerStatus();
    }
  }, [tab]);

  const handleAuth = async (mode: 'login' | 'register') => {
    try {
      if (mode === 'login') await login(username, password);
      else await register(username, password);
      notify({ appId: 'settings', level: 'success', title: 'Signed In', body: `Welcome, ${username}` });
    } catch (e) {
      notify({
        appId: 'settings',
        level: 'error',
        title: 'Authentication Failed',
        body: e instanceof Error ? e.message : 'Backend unavailable',
      });
    }
  };

  const handleSaveGeminiKey = () => {
    try {
      if (geminiKey.trim()) localStorage.setItem('webos_gemini_key', geminiKey.trim());
      else localStorage.removeItem('webos_gemini_key');
      notify({ appId: 'settings', level: 'success', title: 'ARIA API Key Updated' });
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div className="h-full flex text-xs">
      <aside className="w-44 border-r border-[var(--border-subtle)] p-2.5 space-y-1 bg-black/10">
        {(
          [
            { id: 'appearance', label: 'Appearance', icon: Palette },
            { id: 'workspaces', label: 'Workspaces', icon: LayoutGrid },
            { id: 'cloud', label: 'Cloud & Docker', icon: Cloud },
            { id: 'account', label: 'Account & Sync', icon: User },
            { id: 'shortcuts', label: 'Shortcuts', icon: Keyboard },
            { id: 'mcp', label: 'MCP & ARIA', icon: Plug },
            { id: 'accessibility', label: 'Accessibility', icon: Accessibility },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer ${
                tab === item.id ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] font-medium' : 'hover:bg-white/10'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </aside>

      <div className="flex-1 p-5 overflow-y-auto space-y-5">
        {tab === 'appearance' && (
          <>
            <div>
              <h2 className="text-base font-semibold mb-3">Theme</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer ${
                      theme === t.id ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15' : 'border-[var(--border-subtle)] hover:bg-white/5'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full border border-white/30" style={{ backgroundColor: t.swatch }} />
                    <span className="font-medium">{t.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
              <ToggleRow label="Floating Dock Taskbar" checked={floatingTaskbar} onChange={setFloatingTaskbar} />
              <ToggleRow label="macOS Traffic Light Window Controls" checked={trafficLights} onChange={setTrafficLights} />
              <ToggleRow label="Show Desktop Widgets" checked={showWidgets} onChange={setShowWidgets} />
            </div>
          </>
        )}

        {tab === 'workspaces' && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold">Workspace Profiles (Ctrl+Shift+1/2/3)</h2>
            <p className="text-[var(--text-muted)]">Save and restore multi-window layouts instantly.</p>
            <div className="space-y-2">
              {([1, 2, 3] as WorkspaceProfileId[]).map((pid) => {
                const profile = profiles[pid];
                return (
                  <div
                    key={pid}
                    className={`p-3 rounded-xl border flex items-center justify-between ${
                      activeProfile === pid ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10' : 'border-[var(--border-subtle)] bg-black/15'
                    }`}
                  >
                    <div>
                      <div className="font-semibold">
                        Profile {pid}: {profile.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {profile.windows.map((w) => w.title).join(', ') || 'Empty layout'}
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => switchWorkspaceProfile(pid)}
                        className="px-2.5 py-1 rounded bg-[var(--accent-primary)] text-white cursor-pointer"
                      >
                        Switch
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          saveWorkspaceProfile(pid);
                          notify({ appId: 'settings', level: 'success', title: `Saved Profile ${pid}` });
                        }}
                        className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
                      >
                        Save Current
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'cloud' && (
          <div className="space-y-4 max-w-md">
            <h2 className="text-base font-semibold">Cloud App Streamer &amp; Docker Host</h2>
            <div className="p-4 rounded-xl bg-black/20 border border-[var(--border-subtle)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium">Orchestrator Status</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                    dockerStatus === 'online'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {dockerStatus}
                </span>
              </div>
              <p className="text-[var(--text-muted)]">{dockerMessage || 'Click refresh to probe /api/containers/status'}</p>
              <button
                type="button"
                onClick={() => void checkDockerStatus()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Check Status
              </button>
            </div>
            <div className="text-[11px] text-[var(--text-muted)] space-y-1">
              <div>Container Guardrails: <code>--cap-drop=ALL</code>, <code>no-new-privileges</code>, 2 GB RAM / 2 vCPU</div>
              <div>To enable locally: <code>docker compose --profile cloud-apps up</code></div>
            </div>
          </div>
        )}

        {tab === 'account' && (
          <div className="max-w-sm space-y-3">
            <h2 className="text-base font-semibold">Cloud Account &amp; Sync</h2>
            {user ? (
              <div className="p-4 rounded-xl bg-black/20 border border-[var(--border-subtle)] space-y-3">
                <div className="font-semibold">{user.display_name} (@{user.username})</div>
                <div className="text-[var(--text-muted)]">Connected to WebOS Backend (Port 5050)</div>
                <button type="button" onClick={() => void logout()} className="px-3 py-1.5 rounded bg-rose-600 text-white cursor-pointer">
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-[var(--text-muted)]">Sign in to sync your VFS, settings, and snapshots across devices.</p>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Username"
                  className="w-full px-3 py-2 rounded-lg bg-black/20 border border-[var(--border-subtle)] outline-none"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full px-3 py-2 rounded-lg bg-black/20 border border-[var(--border-subtle)] outline-none"
                />
                <div className="flex gap-2">
                  <button type="button" onClick={() => void handleAuth('login')} className="px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-white cursor-pointer">
                    Sign In
                  </button>
                  <button type="button" onClick={() => void handleAuth('register')} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer">
                    Create Account
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'shortcuts' && (
          <div className="space-y-2">
            <h2 className="text-base font-semibold mb-2">Global Keyboard Shortcuts</h2>
            {[
              ['Ctrl + K', 'Toggle Command Palette'],
              ['Alt + Tab', 'Cycle Active Windows'],
              ['Ctrl + Shift + 1 / 2 / 3', 'Switch Workspace Profiles'],
              ['F11', 'Maximize / Restore Active Window'],
              ['Alt + D', 'Show Desktop (Minimize All)'],
              ['Ctrl + Shift + D', 'Toggle OS Debug Overlay'],
            ].map(([combo, desc]) => (
              <div key={combo} className="flex items-center justify-between p-2.5 rounded-lg bg-black/15 border border-[var(--border-subtle)]">
                <span>{desc}</span>
                <kbd className="px-2 py-0.5 rounded bg-white/10 font-mono text-[11px]">{combo}</kbd>
              </div>
            ))}
          </div>
        )}

        {tab === 'mcp' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">MCP Server Connections &amp; ARIA BYOK</h2>
            <div className="p-3 rounded-lg bg-black/15 border border-[var(--border-subtle)] space-y-2">
              <div className="font-medium">Gemini API Key (Optional BYOK for ARIA Streaming)</div>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder="AIza... (leave empty for offline MCP mode)"
                  className="flex-1 px-2.5 py-1.5 rounded bg-black/25 border border-[var(--border-subtle)] outline-none font-mono"
                />
                <button type="button" onClick={handleSaveGeminiKey} className="px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white cursor-pointer">
                  Save
                </button>
              </div>
            </div>
            <div className="space-y-2">
              {mcpServers.map((s) => (
                <div key={s.id} className="p-3 rounded-lg bg-black/15 border border-[var(--border-subtle)] flex items-center justify-between">
                  <div>
                    <div className="font-medium">{s.name}</div>
                    <div className="text-[11px] text-[var(--text-muted)] font-mono">{s.endpointUrl}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px]">Connected</span>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={newMcpName}
                onChange={(e) => setNewMcpName(e.target.value)}
                placeholder="Server Name"
                className="px-2.5 py-1.5 rounded bg-black/20 border border-[var(--border-subtle)] outline-none"
              />
              <input
                value={newMcpUrl}
                onChange={(e) => setNewMcpUrl(e.target.value)}
                placeholder="https://mcp.example.com/sse"
                className="flex-1 px-2.5 py-1.5 rounded bg-black/20 border border-[var(--border-subtle)] outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newMcpName || !newMcpUrl) return;
                  setMcpServers((prev) => [
                    ...prev,
                    { id: `mcp_${Date.now()}`, name: newMcpName, transport: 'streamable_http', endpointUrl: newMcpUrl, enabled: true },
                  ]);
                  setNewMcpName('');
                  setNewMcpUrl('');
                }}
                className="px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>
        )}

        {tab === 'accessibility' && (
          <div className="space-y-4 max-w-md">
            <h2 className="text-base font-semibold">Accessibility</h2>
            <ToggleRow label="Reduced Motion (Disable Parallax & Transitions)" checked={reducedMotion} onChange={setReducedMotion} />
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span>UI Font Scale</span>
                <span>{Math.round(fontScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.85}
                max={1.25}
                step={0.05}
                value={fontScale}
                onChange={(e) => setFontScale(Number(e.target.value))}
                className="w-full accent-[var(--accent-primary)]"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span>{label}</span>
      <Switch.Root
        checked={checked}
        onCheckedChange={onChange}
        className="w-10 h-5 rounded-full bg-white/15 data-[state=checked]:bg-[var(--accent-primary)] relative transition cursor-pointer"
      >
        <Switch.Thumb className="block w-4 h-4 rounded-full bg-white transition-transform translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
      </Switch.Root>
    </div>
  );
}
