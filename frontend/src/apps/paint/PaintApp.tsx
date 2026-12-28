import { useEffect, useRef, useState } from 'react';
import { Stage, Layer, Line } from 'react-konva';
import type Konva from 'konva';
import { Brush, Eraser, Undo2, Redo2, Trash2, Save, Layers, Eye, EyeOff, Plus, Download, Users } from 'lucide-react';
import { vfs } from '@/kernel/vfs';
import { useNotificationStore } from '@/store/notificationStore';
import { useCollabStore } from '@/store/collabStore';
import { getSharedDoc } from '@/services/collaboration';
import type { AppLaunchProps } from '@/kernel/types';

interface PaintLayerMeta {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
}

interface StrokeLine {
  layerId: string;
  tool: 'brush' | 'eraser';
  points: number[];
  color: string;
  size: number;
}

const SWATCHES = ['#3B82F6', '#06B6D4', '#22C55E', '#EAB308', '#F97316', '#EF4444', '#EC4899', '#A855F7', '#F8FAFC', '#0F172A'];

function pointsToSvgPath(points: number[]): string {
  if (points.length < 2) return '';
  const parts: string[] = [`M ${points[0]} ${points[1]}`];
  for (let i = 2; i < points.length; i += 2) {
    parts.push(`L ${points[i]} ${points[i + 1]}`);
  }
  return parts.join(' ');
}

export default function PaintApp(_props: AppLaunchProps) {
  const [tool, setTool] = useState<'brush' | 'eraser'>('brush');
  const [color, setColor] = useState('#3B82F6');
  const [size, setSize] = useState(5);
  const [layers, setLayers] = useState<PaintLayerMeta[]>([
    { id: 'layer_1', name: 'Layer 1', visible: true, opacity: 1 },
  ]);
  const [activeLayerId, setActiveLayerId] = useState('layer_1');
  const [lines, setLines] = useState<StrokeLine[]>([]);
  const [redoStack, setRedoStack] = useState<StrokeLine[]>([]);
  const isDrawing = useRef(false);
  const stageRef = useRef<Konva.Stage>(null);
  const notify = useNotificationStore((s) => s.notify);
  const roomId = useCollabStore((s) => s.roomId);

  // Sync strokes with Yjs room when collaborating
  useEffect(() => {
    if (!roomId) return;
    const doc = getSharedDoc();
    if (!doc) return;
    const yStrokes = doc.getArray<StrokeLine>('paint:strokes');
    const syncFromY = () => setLines(yStrokes.toArray());
    if (yStrokes.length > 0) syncFromY();
    yStrokes.observe(syncFromY);
    return () => yStrokes.unobserve(syncFromY);
  }, [roomId]);

  const handleMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    isDrawing.current = true;
    const pos = e.target.getStage()?.getPointerPosition();
    if (!pos) return;
    setRedoStack([]);
    setLines((prev) => [...prev, { layerId: activeLayerId, tool, points: [pos.x, pos.y], color, size }]);
  };

  const handleMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isDrawing.current) return;
    const pos = e.target.getStage()?.getPointerPosition();
    if (!pos) return;
    setLines((prev) => {
      const last = prev[prev.length - 1];
      if (!last) return prev;
      const updated = { ...last, points: [...last.points, pos.x, pos.y] };
      return [...prev.slice(0, -1), updated];
    });
  };

  const handleMouseUp = () => {
    if (!isDrawing.current) return;
    isDrawing.current = false;
    if (roomId) {
      const doc = getSharedDoc();
      const last = lines[lines.length - 1];
      if (doc && last) {
        doc.getArray<StrokeLine>('paint:strokes').push([last]);
      }
    }
  };

  const handleUndo = () => {
    setLines((prev) => {
      if (prev.length === 0) return prev;
      const popped = prev[prev.length - 1];
      if (popped) setRedoStack((r) => [...r, popped]);
      return prev.slice(0, -1);
    });
  };

  const handleRedo = () => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const popped = prev[prev.length - 1];
      if (popped) setLines((l) => [...l, popped]);
      return prev.slice(0, -1);
    });
  };

  const handleSavePng = async () => {
    const uri = stageRef.current?.toDataURL({ mimeType: 'image/png' });
    if (!uri) return;
    const path = `/home/user/Pictures/painting-${Date.now().toString(36).slice(-4)}.png`;
    await vfs.writeFile(path, uri, 'image/png');
    notify({ appId: 'paint', level: 'success', title: 'Saved PNG', body: path });
  };

  const handleSaveSvg = async () => {
    const paths = lines
      .map((line) => {
        const layer = layers.find((l) => l.id === line.layerId);
        if (!layer?.visible) return '';
        const d = pointsToSvgPath(line.points);
        const stroke = line.tool === 'eraser' ? '#0F172A' : line.color;
        return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${line.size}" stroke-linecap="round" stroke-linejoin="round" opacity="${layer.opacity}"/>`;
      })
      .join('\n  ');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 740 500" style="background:#0F172A">\n  ${paths}\n</svg>`;
    const path = `/home/user/Pictures/painting-${Date.now().toString(36).slice(-4)}.svg`;
    await vfs.writeFile(path, svg, 'image/svg+xml');
    notify({ appId: 'paint', level: 'success', title: 'Saved SVG', body: path });
  };

  const addLayer = () => {
    const id = `layer_${Date.now().toString(36).slice(-4)}`;
    setLayers((prev) => [...prev, { id, name: `Layer ${prev.length + 1}`, visible: true, opacity: 1 }]);
    setActiveLayerId(id);
  };

  const activeLayer = layers.find((l) => l.id === activeLayerId);

  return (
    <div className="h-full flex flex-col text-xs">
      <div className="h-11 px-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 bg-[var(--surface-elevated)]/60">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTool('brush')}
            className={`p-1.5 rounded cursor-pointer ${tool === 'brush' ? 'bg-[var(--accent-primary)] text-white' : 'hover:bg-white/10'}`}
            title="Brush"
          >
            <Brush className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setTool('eraser')}
            className={`p-1.5 rounded cursor-pointer ${tool === 'eraser' ? 'bg-[var(--accent-primary)] text-white' : 'hover:bg-white/10'}`}
            title="Eraser"
          >
            <Eraser className="w-4 h-4" />
          </button>
          <input
            type="range"
            min={1}
            max={32}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="w-20 accent-[var(--accent-primary)]"
            title="Stroke size"
          />
          <div className="flex items-center gap-1 ml-2">
            {SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => {
                  setColor(swatch);
                  setTool('brush');
                }}
                className={`w-4 h-4 rounded-full border cursor-pointer ${
                  color === swatch ? 'ring-2 ring-white scale-110' : 'border-white/20'
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
          </div>
          {roomId && (
            <span className="ml-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px]">
              <Users className="w-3 h-3" /> Live
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button type="button" onClick={handleUndo} disabled={lines.length === 0} className="p-1.5 rounded hover:bg-white/10 disabled:opacity-40 cursor-pointer" title="Undo">
            <Undo2 className="w-4 h-4" />
          </button>
          <button type="button" onClick={handleRedo} disabled={redoStack.length === 0} className="p-1.5 rounded hover:bg-white/10 disabled:opacity-40 cursor-pointer" title="Redo">
            <Redo2 className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => setLines([])} className="p-1.5 rounded hover:bg-white/10 cursor-pointer" title="Clear Canvas">
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => void handleSaveSvg()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> SVG
          </button>
          <button
            type="button"
            onClick={() => void handleSavePng()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--accent-primary)] text-white font-medium cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> PNG
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex">
        <div className="flex-1 bg-slate-950 overflow-hidden flex items-center justify-center p-2">
          <Stage
            ref={stageRef}
            width={720}
            height={480}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            className="bg-slate-900 rounded shadow-inner cursor-crosshair"
          >
            {layers.map((layer) => (
              <Layer key={layer.id} visible={layer.visible} opacity={layer.opacity}>
                {lines
                  .filter((line) => line.layerId === layer.id)
                  .map((line, i) => (
                    <Line
                      key={i}
                      points={line.points}
                      stroke={line.tool === 'eraser' ? '#0F172A' : line.color}
                      strokeWidth={line.size}
                      tension={0.4}
                      lineCap="round"
                      lineJoin="round"
                    />
                  ))}
              </Layer>
            ))}
          </Stage>
        </div>

        {/* Layers Sidebar */}
        <aside className="w-44 shrink-0 border-l border-[var(--border-subtle)] p-2.5 flex flex-col gap-2 bg-black/15">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Layers className="w-3.5 h-3.5 text-[var(--accent-primary)]" /> Layers
            </span>
            <button type="button" onClick={addLayer} className="p-1 rounded hover:bg-white/10 cursor-pointer" title="Add Layer">
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1">
            {layers.map((layer) => (
              <div
                key={layer.id}
                onClick={() => setActiveLayerId(layer.id)}
                className={`flex items-center justify-between px-2 py-1.5 rounded-lg cursor-pointer ${
                  layer.id === activeLayerId ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]' : 'hover:bg-white/5'
                }`}
              >
                <span className="truncate">{layer.name}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLayers((prev) => prev.map((l) => (l.id === layer.id ? { ...l, visible: !l.visible } : l)));
                  }}
                  className="p-0.5 hover:text-white cursor-pointer"
                >
                  {layer.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 opacity-50" />}
                </button>
              </div>
            ))}
          </div>

          {activeLayer && (
            <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
              <div className="flex justify-between text-[10px] text-[var(--text-muted)]">
                <span>Opacity</span>
                <span>{Math.round(activeLayer.opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={activeLayer.opacity}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setLayers((prev) => prev.map((l) => (l.id === activeLayer.id ? { ...l, opacity: val } : l)));
                }}
                className="w-full accent-[var(--accent-primary)]"
              />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
