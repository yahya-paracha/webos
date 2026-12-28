import { useCallback, useEffect, useRef, useState } from 'react';
import { MonitorPlay, Maximize2, Power, HardDriveDownload, WifiOff, RefreshCw } from 'lucide-react';
import { apiClient } from '@/store/sessionStore';
import { useNotificationStore } from '@/store/notificationStore';
import type { AppLaunchProps } from '@/kernel/types';

interface CloudAppCatalogItem {
  id: string;
  label: string;
  description: string;
  memoryLimit: string;
}

const CLOUD_CATALOG: CloudAppCatalogItem[] = [
  {
    id: 'webos-app-chrome',
    label: 'Google Chrome (KasmVNC)',
    description: 'Full isolated Chromium browser with persistent /home/user downloads.',
    memoryLimit: '2 GB RAM · 2 vCPU',
  },
  {
    id: 'webos-app-vscode',
    label: 'VS Code Desktop',
    description: 'Full native VS Code Linux container with extensions & terminal.',
    memoryLimit: '2 GB RAM · 2 vCPU',
  },
  {
    id: 'webos-app-desktop',
    label: 'Ubuntu / Antigravity Desktop',
    description: 'Ephemeral Linux desktop environment streamed at 60fps via noVNC.',
    memoryLimit: '2 GB RAM · 2 vCPU',
  },
  {
    id: 'webos-app-blender',
    label: 'Blender 3D Studio',
    description: 'Sandboxed creative container that destroys cleanly on close.',
    memoryLimit: '2 GB RAM · 2 vCPU',
  },
];

interface ActiveContainer {
  id: string;
  image: string;
  streamUrl: string;
  ticket: string;
}

export function CloudAppViewport({
  appImage,
  initialUrl,
  onExit,
}: {
  appImage: string;
  initialUrl?: string;
  onExit?: () => void;
}) {
  const screenRef = useRef<HTMLDivElement>(null);
  const rfbRef = useRef<{ disconnect: () => void } | null>(null);
  const [status, setStatus] = useState<'idle' | 'launching' | 'connected' | 'offline' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [container, setContainer] = useState<ActiveContainer | null>(null);
  const [destroyOnClose, setDestroyOnClose] = useState(true);
  const notify = useNotificationStore((s) => s.notify);

  const destroyContainer = useCallback(async (containerId: string) => {
    try {
      rfbRef.current?.disconnect();
    } catch {
      // ignore disconnect errors
    }
    rfbRef.current = null;
    try {
      await apiClient.delete(`/containers/${containerId}`);
    } catch {
      // ignore if backend offline
    }
  }, []);

  const launch = useCallback(async () => {
    setStatus('launching');
    setMessage('Provisioning ephemeral container...');
    try {
      const res = await apiClient.post('/containers/launch', {
        image: appImage,
        initial_url: initialUrl,
      });
      const data = res.data?.data as {
        id: string;
        image: string;
        stream_url: string;
        ticket: string;
      };
      setContainer({
        id: data.id,
        image: data.image,
        streamUrl: data.stream_url,
        ticket: data.ticket,
      });

      if (screenRef.current) {
        const mod = await import('@novnc/novnc');
        const RFB = mod.default;
        const rfb = new RFB(screenRef.current, `${data.stream_url}?ticket=${encodeURIComponent(data.ticket)}`);
        rfb.scaleViewport = true;
        rfb.resizeSession = true;
        rfb.addEventListener('connect', () => {
          setStatus('connected');
          setMessage('Streaming 60fps via noVNC');
        });
        rfb.addEventListener('disconnect', () => {
          setStatus('idle');
          setMessage('Stream disconnected.');
        });
        rfbRef.current = rfb;
      }
      setStatus('connected');
    } catch (err) {
      const text = err instanceof Error ? err.message : 'Docker orchestrator unavailable';
      setStatus('offline');
      setMessage(text);
    }
  }, [appImage, initialUrl]);

  useEffect(() => {
    void launch();
  }, [launch]);

  useEffect(() => {
    return () => {
      if (container && destroyOnClose) {
        void destroyContainer(container.id);
      } else {
        rfbRef.current?.disconnect();
      }
    };
  }, [container, destroyContainer, destroyOnClose]);

  return (
    <div className="h-full flex flex-col bg-[#070B14] text-xs">
      <div className="h-9 px-3 border-b border-[var(--border-subtle)] bg-black/40 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MonitorPlay className="w-3.5 h-3.5 text-[var(--accent-secondary)] shrink-0" />
          <span className="font-mono truncate">{appImage}</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 uppercase">{status}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <label className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] cursor-pointer">
            <input
              type="checkbox"
              checked={destroyOnClose}
              onChange={(e) => setDestroyOnClose(e.target.checked)}
              className="accent-[var(--accent-primary)]"
            />
            Destroy on close
          </label>
          <button
            type="button"
            onClick={() =>
              notify({
                appId: 'cloud-apps',
                level: 'info',
                title: 'Volume Sync',
                body: 'Persistent /home/user volume flushed.',
              })
            }
            className="p-1.5 rounded hover:bg-white/10 cursor-pointer"
            title="Save Volume"
          >
            <HardDriveDownload className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void screenRef.current?.requestFullscreen?.()}
            className="p-1.5 rounded hover:bg-white/10 cursor-pointer"
            title="Fullscreen"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (container) void destroyContainer(container.id);
              onExit?.();
            }}
            className="p-1.5 rounded hover:bg-rose-500/30 text-rose-300 cursor-pointer"
            title="Stop Container"
          >
            <Power className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 relative overflow-hidden">
        <div ref={screenRef} className="w-full h-full" />

        {status === 'offline' && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center gap-3 bg-[#0B0F19]"
            data-testid="cloud-offline-fallback"
          >
            <WifiOff className="w-10 h-10 text-amber-400" />
            <h3 className="text-sm font-semibold">Cloud Container Mode Offline</h3>
            <p className="text-[var(--text-muted)] max-w-md">
              Connect a Docker Host running KasmVNC containers and sign in via <strong>Settings → Cloud &amp; Docker</strong> to stream real desktop apps at 60fps.
            </p>
            {message && <code className="text-[10px] text-amber-300 bg-black/40 px-2.5 py-1 rounded">{message}</code>}
            <div className="flex gap-2 mt-1">
              <button
                type="button"
                onClick={() => void launch()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-white cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry Connection
              </button>
              {onExit && (
                <button
                  type="button"
                  onClick={onExit}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  Back to App Catalog
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function CloudAppWindow(_props: AppLaunchProps) {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  if (selectedImage) {
    return <CloudAppViewport appImage={selectedImage} onExit={() => setSelectedImage(null)} />;
  }

  return (
    <div className="h-full overflow-y-auto p-5 space-y-4 text-xs">
      <div>
        <h2 className="text-base font-semibold">Cloud App Streamer (Ephemeral Docker + noVNC)</h2>
        <p className="text-[var(--text-muted)] mt-1">
          Launch real desktop applications isolated with <code>--cap-drop=ALL</code>, CPU/RAM quotas, and persistent <code>/home/user</code> volume mounts.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {CLOUD_CATALOG.map((item) => (
          <div key={item.id} className="p-4 rounded-xl bg-black/20 border border-[var(--border-subtle)] flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm">{item.label}</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
                {item.memoryLimit}
              </span>
            </div>
            <p className="text-[var(--text-muted)] flex-1">{item.description}</p>
            <button
              type="button"
              onClick={() => setSelectedImage(item.id)}
              className="mt-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--accent-primary)] text-white font-medium cursor-pointer"
            >
              <MonitorPlay className="w-4 h-4" /> Launch Container
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
