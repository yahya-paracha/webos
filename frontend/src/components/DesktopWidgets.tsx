import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { CloudSun, Cpu, StickyNote, Calendar as CalendarIcon } from 'lucide-react';
import { vfs } from '@/kernel/vfs';

const STICKY_PATH = '/home/user/.widgets/sticky-note.txt';

export function DesktopWidgets() {
  const [now, setNow] = useState(() => new Date());
  const [note, setNote] = useState('Welcome to WebOS v2.0!\n- Try Ctrl+K\n- Ask ARIA to organize windows');
  const [weather, setWeather] = useState<{ temp: string; label: string }>({ temp: '22°C', label: 'Clear Sky' });
  const [storageInfo, setStorageInfo] = useState<string>('IndexedDB Ready');

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    vfs
      .readFile(STICKY_PATH)
      .then((n) => setNote(n.contentText))
      .catch(() => {
        // default sticky note
      });

    vfs.getStats().then((s) => {
      setStorageInfo(`${s.totalFiles} files · ${(s.totalBytes / 1024).toFixed(1)} KB`);
    });

    // Optional Open-Meteo fetch (graceful offline fallback)
    fetch('https://api.open-meteo.com/v1/forecast?latitude=33.68&longitude=73.04&current=temperature_2m')
      .then((r) => r.json())
      .then((d: { current?: { temperature_2m?: number } }) => {
        if (typeof d.current?.temperature_2m === 'number') {
          setWeather({ temp: `${Math.round(d.current.temperature_2m)}°C`, label: 'Live · Open-Meteo' });
        }
      })
      .catch(() => {
        // stay on default offline weather
      });
  }, []);

  const handleNoteChange = (val: string) => {
    setNote(val);
    void vfs.writeFile(STICKY_PATH, val);
  };

  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;

  return (
    <div className="fixed top-4 right-4 z-[30] hidden lg:flex flex-col gap-3 w-64 pointer-events-auto">
      {/* Clock & Calendar Widget */}
      <div className="p-3.5 rounded-xl webos-glass shadow-lg">
        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-1">
          <span className="inline-flex items-center gap-1">
            <CalendarIcon className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            {format(now, 'EEEE')}
          </span>
          <span>{format(now, 'MMM d, yyyy')}</span>
        </div>
        <div className="text-3xl font-bold tracking-tight tabular-nums">{format(now, 'HH:mm:ss')}</div>
      </div>

      {/* Weather & System Monitor Row */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-3 rounded-xl webos-glass shadow-lg">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <CloudSun className="w-3.5 h-3.5 text-amber-400" />
            <span>Weather</span>
          </div>
          <div className="text-lg font-bold mt-1">{weather.temp}</div>
          <div className="text-[10px] text-[var(--text-muted)] truncate">{weather.label}</div>
        </div>

        <div className="p-3 rounded-xl webos-glass shadow-lg">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <Cpu className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
            <span>System</span>
          </div>
          <div className="text-lg font-bold mt-1">{cores} Cores</div>
          <div className="text-[10px] text-[var(--text-muted)] truncate">{storageInfo}</div>
        </div>
      </div>

      {/* Sticky Note Widget */}
      <div className="p-3 rounded-xl webos-glass shadow-lg">
        <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] mb-1.5">
          <StickyNote className="w-3.5 h-3.5 text-amber-400" />
          <span>Sticky Note (VFS Synced)</span>
        </div>
        <textarea
          value={note}
          onChange={(e) => handleNoteChange(e.target.value)}
          rows={3}
          aria-label="Desktop Sticky Note"
          className="w-full bg-black/15 rounded-lg p-2 text-xs text-[var(--text-primary)] outline-none resize-none border border-[var(--border-subtle)] focus:border-[var(--accent-primary)]"
        />
      </div>
    </div>
  );
}
