import { useEffect, useRef, useState } from 'react';
import { Howl } from 'howler';
import { Play, Pause, SkipBack, SkipForward, Volume2, Upload } from 'lucide-react';
import type { AppLaunchProps } from '@/kernel/types';

interface Track {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  baseFreq: number;
  objectUrl?: string;
}

const DEMO_TRACKS: Track[] = [
  { id: 't1', title: 'Obsidian Horizon', artist: 'WebOS Synth', bpm: 112, baseFreq: 220 },
  { id: 't2', title: 'Neon Rain', artist: 'Cyberpunk FM', bpm: 124, baseFreq: 261.63 },
  { id: 't3', title: 'Emerald Focus', artist: 'Forest Ambient', bpm: 88, baseFreq: 196 },
];

const EQ_PRESETS = ['Flat', 'Bass Boost', 'Vocal', 'Electronic'] as const;

export default function SoundWaveApp(_props: AppLaunchProps) {
  const [tracks, setTracks] = useState<Track[]>(DEMO_TRACKS);
  const [trackIdx, setTrackIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.5);
  const [eq, setEq] = useState<(typeof EQ_PRESETS)[number]>('Flat');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const howlRef = useRef<Howl | null>(null);

  const track = tracks[trackIdx] ?? DEMO_TRACKS[0]!;

  useEffect(() => {
    if (gainRef.current) {
      gainRef.current.gain.value = volume * 0.25;
    }
    howlRef.current?.volume(volume);
  }, [volume]);

  useEffect(() => {
    let rafId = 0;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');

    const draw = () => {
      if (canvas && ctx) {
        ctx.fillStyle = '#0B0F19';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const bars = 32;
        const barW = canvas.width / bars;
        const data = new Uint8Array(bars);
        if (analyserRef.current && isPlaying) {
          analyserRef.current.getByteFrequencyData(data);
        }
        for (let i = 0; i < bars; i++) {
          const val = isPlaying ? (data[i] || Math.abs(Math.sin(Date.now() / 220 + i * 0.4)) * 180) : 16;
          const h = (val / 255) * (canvas.height - 16);
          ctx.fillStyle = i % 2 === 0 ? '#3B82F6' : '#06B6D4';
          ctx.fillRect(i * barW + 2, canvas.height - h, barW - 4, h);
        }
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const stopAudio = () => {
    try {
      oscRef.current?.stop();
    } catch {
      // already stopped
    }
    oscRef.current = null;
    howlRef.current?.stop();
    howlRef.current?.unload();
    howlRef.current = null;
    setIsPlaying(false);
  };

  const togglePlay = () => {
    if (isPlaying) {
      stopAudio();
      return;
    }
    if (track.objectUrl) {
      const howl = new Howl({
        src: [track.objectUrl],
        volume,
        html5: true,
        onend: () => setIsPlaying(false),
      });
      howlRef.current = howl;
      howl.play();
      setIsPlaying(true);
      return;
    }

    const AudioCtx = window.AudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;

    osc.type = eq === 'Electronic' ? 'sawtooth' : eq === 'Bass Boost' ? 'triangle' : 'sine';
    osc.frequency.value = track.baseFreq;
    gain.gain.value = volume * 0.25;

    osc.connect(gain);
    gain.connect(analyser);
    analyser.connect(ctx.destination);
    osc.start();

    oscRef.current = osc;
    gainRef.current = gain;
    analyserRef.current = analyser;
    setIsPlaying(true);
  };

  const handleUploadAudio = (files: FileList | null) => {
    if (!files?.[0]) return;
    const file = files[0];
    const objectUrl = URL.createObjectURL(file);
    const added: Track = {
      id: `local_${Date.now()}`,
      title: file.name,
      artist: 'Local Audio (Howler.js)',
      bpm: 0,
      baseFreq: 0,
      objectUrl,
    };
    setTracks((prev) => [...prev, added]);
    setTrackIdx(tracks.length);
  };

  useEffect(() => {
    return () => stopAudio();
  }, []);

  return (
    <div className="h-full flex flex-col p-4 gap-4 text-xs">
      <div className="rounded-xl overflow-hidden border border-[var(--border-subtle)] bg-[#0B0F19] p-2">
        <canvas ref={canvasRef} width={680} height={150} className="w-full h-36 rounded-lg" />
      </div>

      <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-black/20 border border-[var(--border-subtle)]">
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate">{track.title}</div>
          <div className="text-[11px] text-[var(--text-muted)] truncate">
            {track.artist} {track.bpm ? `· ${track.bpm} BPM` : ''} · EQ: {eq}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              stopAudio();
              setTrackIdx((i) => (i - 1 + tracks.length) % tracks.length);
            }}
            className="p-2 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            className="p-3 rounded-full bg-[var(--accent-primary)] text-white cursor-pointer"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              stopAudio();
              setTrackIdx((i) => (i + 1) % tracks.length);
            }}
            className="p-2 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-[var(--text-muted)]" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="w-20 accent-[var(--accent-primary)]"
          />
          <label className="p-1.5 rounded bg-white/10 hover:bg-white/20 cursor-pointer" title="Load Local MP3/WAV/OGG">
            <Upload className="w-3.5 h-3.5" />
            <input type="file" accept="audio/*" className="hidden" onChange={(e) => handleUploadAudio(e.target.files)} />
          </label>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        {EQ_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setEq(preset)}
            className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
              eq === preset
                ? 'bg-[var(--accent-primary)] text-white border-transparent'
                : 'border-[var(--border-subtle)] hover:bg-white/10'
            }`}
          >
            {preset}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto space-y-1">
        {tracks.map((t, idx) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              stopAudio();
              setTrackIdx(idx);
            }}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer ${
              idx === trackIdx ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] font-medium' : 'hover:bg-white/5'
            }`}
          >
            <span className="truncate">{t.title}</span>
            <span className="text-[var(--text-muted)] shrink-0 ml-2">{t.artist}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
