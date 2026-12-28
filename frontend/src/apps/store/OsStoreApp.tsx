import { useState } from 'react';
import { Shield, CheckCircle2, Download, Trash2, ExternalLink, Sparkles, Code2 } from 'lucide-react';
import { APP_REGISTRY, getAppManifest } from '@/apps/registry';
import { useOsStore, type StoreAppEntry } from '@/store/osStore';
import { useNotificationStore } from '@/store/notificationStore';
import { useWindowStore } from '@/store/windowStore';
import { AppIcon } from '@/components/AppIcon';
import type { AppLaunchProps } from '@/kernel/types';

export default function OsStoreApp(_props: AppLaunchProps) {
  const apps = useOsStore((s) => s.apps);
  const toggleInstall = useOsStore((s) => s.toggleInstall);
  const uninstallApp = useOsStore((s) => s.uninstallApp);
  const openWindow = useWindowStore((s) => s.openWindow);
  const notify = useNotificationStore((s) => s.notify);
  const [runningPlugin, setRunningPlugin] = useState<StoreAppEntry | null>(null);

  const aiApps = apps.filter((a) => a.source === 'ai-generated');
  const catalogApps = apps.filter((a) => a.source === 'catalog');

  const handleToggle = (id: string) => {
    const updated = toggleInstall(id);
    if (updated) {
      notify({
        appId: 'store',
        level: updated.installed ? 'success' : 'info',
        title: updated.installed ? `Installed ${updated.name}` : `Uninstalled ${updated.name}`,
      });
    }
  };

  const inspectSource = (app: StoreAppEntry) => {
    const editor = getAppManifest('text-editor');
    if (!editor || !app.vfsPath) return;
    openWindow({
      appId: editor.id,
      title: `${app.name} — Source`,
      icon: editor.icon,
      defaultSize: editor.defaultSize,
      minSize: editor.minSize,
      launchProps: { filePath: app.vfsPath },
    });
  };

  if (runningPlugin) {
    return (
      <div className="h-full flex flex-col text-xs">
        <div className="h-9 px-3 border-b border-[var(--border-subtle)] flex items-center justify-between bg-black/20">
          <span className="font-semibold">Sandboxed App: {runningPlugin.name}</span>
          <button
            type="button"
            onClick={() => setRunningPlugin(null)}
            className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            Back to Store
          </button>
        </div>
        <iframe
          title={runningPlugin.name}
          srcDoc={runningPlugin.html}
          sandbox="allow-scripts allow-forms"
          className="flex-1 w-full border-0"
        />
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 space-y-6 text-xs">
      {aiApps.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold mb-2 flex items-center gap-1.5 text-[var(--accent-secondary)]">
            <Sparkles className="w-4 h-4" /> ARIA AI-Generated Apps ({aiApps.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {aiApps.map((p) => (
              <div key={p.id} className="p-3.5 rounded-xl bg-[var(--accent-secondary)]/10 border border-[var(--accent-secondary)]/30 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">{p.name}</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </div>
                <p className="text-[var(--text-muted)]">{p.description}</p>
                <div className="flex flex-wrap gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => setRunningPlugin(p)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-white font-medium cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Launch
                  </button>
                  {p.vfsPath && (
                    <button
                      type="button"
                      onClick={() => inspectSource(p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                    >
                      <Code2 className="w-3.5 h-3.5" /> Inspect Code
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      uninstallApp(p.id);
                      notify({ appId: 'store', level: 'info', title: `Removed ${p.name}` });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Uninstall
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="text-sm font-semibold mb-2">Third-Party Sandboxed Plugins</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {catalogApps.map((p) => (
            <div key={p.id} className="p-3.5 rounded-xl bg-black/20 border border-[var(--border-subtle)] flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">{p.name}</span>
                {p.installed && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
              </div>
              <p className="text-[var(--text-muted)]">{p.description}</p>
              <div className="flex items-center gap-1.5 text-[11px] text-amber-300">
                <Shield className="w-3.5 h-3.5" />
                <span>Permissions: {p.permissions.length ? p.permissions.join(', ') : 'None (Isolated)'}</span>
              </div>
              <div className="flex gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => handleToggle(p.id)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                    p.installed ? 'bg-rose-500/20 text-rose-300' : 'bg-[var(--accent-primary)] text-white'
                  }`}
                >
                  {p.installed ? <Trash2 className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
                  {p.installed ? 'Uninstall' : 'Install'}
                </button>
                {p.installed && (
                  <button
                    type="button"
                    onClick={() => setRunningPlugin(p)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Launch
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold mb-2">Built-in Core Apps ({APP_REGISTRY.length})</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {APP_REGISTRY.map((app) => (
            <div key={app.id} className="p-3 rounded-xl bg-black/15 border border-[var(--border-subtle)] flex items-start gap-2.5">
              <div className="p-2 rounded-lg bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
                <AppIcon name={app.icon} className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-semibold">{app.title}</div>
                <div className="text-[11px] text-[var(--text-muted)] line-clamp-2">{app.description}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
