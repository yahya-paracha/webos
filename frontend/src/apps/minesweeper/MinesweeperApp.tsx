import { useEffect, useState } from 'react';
import { Bomb, Flag, RotateCcw, Clock } from 'lucide-react';
import type { AppLaunchProps } from '@/kernel/types';

interface Cell {
  mine: boolean;
  revealed: boolean;
  flagged: boolean;
  adjacent: number;
}

const PRESETS = {
  beginner: { rows: 9, cols: 9, mines: 10 },
  intermediate: { rows: 12, cols: 12, mines: 22 },
  expert: { rows: 14, cols: 18, mines: 40 },
};

type Difficulty = keyof typeof PRESETS | 'custom';

function createEmptyGrid(rows: number, cols: number): Cell[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ mine: false, revealed: false, flagged: false, adjacent: 0 })),
  );
}

function populateMines(grid: Cell[][], mines: number, safeR: number, safeC: number): Cell[][] {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const maxMines = Math.max(1, Math.min(mines, rows * cols - 2));
  const next = grid.map((r) => r.map((c) => ({ ...c })));
  let placed = 0;
  while (placed < maxMines) {
    const r = Math.floor(Math.random() * rows);
    const c = Math.floor(Math.random() * cols);
    if ((r === safeR && c === safeC) || next[r]![c]!.mine) continue;
    next[r]![c]!.mine = true;
    placed++;
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let count = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (next[r + dr]?.[c + dc]?.mine) count++;
        }
      }
      next[r]![c]!.adjacent = count;
    }
  }
  return next;
}

export default function MinesweeperApp(_props: AppLaunchProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>('beginner');
  const [customCfg, setCustomCfg] = useState({ rows: 10, cols: 10, mines: 15 });
  const cfg = difficulty === 'custom' ? customCfg : PRESETS[difficulty];

  const [grid, setGrid] = useState<Cell[][]>(() => createEmptyGrid(cfg.rows, cfg.cols));
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!started || status !== 'playing') return;
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [started, status]);

  const reset = (nextDiff: Difficulty = difficulty, nextCustom = customCfg) => {
    setDifficulty(nextDiff);
    const p = nextDiff === 'custom' ? nextCustom : PRESETS[nextDiff];
    setGrid(createEmptyGrid(p.rows, p.cols));
    setStarted(false);
    setStatus('playing');
    setElapsed(0);
  };

  const applyFloodReveal = (working: Cell[][], coords: Array<[number, number]>) => {
    const stack = [...coords];
    while (stack.length > 0) {
      const [cr, cc] = stack.pop()!;
      const cur = working[cr]?.[cc];
      if (!cur || cur.revealed || cur.flagged) continue;
      cur.revealed = true;
      if (cur.adjacent === 0) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            stack.push([cr + dr, cc + dc]);
          }
        }
      }
    }
  };

  const handleCellClick = (r: number, c: number) => {
    if (status !== 'playing') return;
    let working = grid.map((row) => row.map((cell) => ({ ...cell })));
    if (!started) {
      working = populateMines(working, cfg.mines, r, c);
      setStarted(true);
    }
    const cell = working[r]?.[c];
    if (!cell || cell.flagged) return;

    // Chord click: clicking an already revealed number when surrounding flags == adjacent
    if (cell.revealed && cell.adjacent > 0) {
      let flags = 0;
      const neighbors: Array<[number, number]> = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const n = working[r + dr]?.[c + dc];
          if (!n) continue;
          if (n.flagged) flags++;
          else if (!n.revealed) neighbors.push([r + dr, c + dc]);
        }
      }
      if (flags === cell.adjacent) {
        for (const [nr, nc] of neighbors) {
          if (working[nr]?.[nc]?.mine) {
            for (const row of working) for (const item of row) if (item.mine) item.revealed = true;
            setGrid(working);
            setStatus('lost');
            return;
          }
        }
        applyFloodReveal(working, neighbors);
        const unrevealedSafe = working.flat().filter((item) => !item.mine && !item.revealed).length;
        setGrid(working);
        if (unrevealedSafe === 0) setStatus('won');
      }
      return;
    }

    if (cell.revealed) return;
    if (cell.mine) {
      for (const row of working) for (const item of row) if (item.mine) item.revealed = true;
      setGrid(working);
      setStatus('lost');
      return;
    }

    applyFloodReveal(working, [[r, c]]);
    const unrevealedSafe = working.flat().filter((item) => !item.mine && !item.revealed).length;
    setGrid(working);
    if (unrevealedSafe === 0) setStatus('won');
  };

  const toggleFlag = (e: React.MouseEvent, r: number, c: number) => {
    e.preventDefault();
    if (status !== 'playing') return;
    setGrid((prev) =>
      prev.map((row, ri) =>
        row.map((cell, ci) =>
          ri === r && ci === c && !cell.revealed ? { ...cell, flagged: !cell.flagged } : cell,
        ),
      ),
    );
  };

  return (
    <div className="h-full flex flex-col p-3 gap-2.5 text-xs items-center">
      <div className="w-full flex items-center justify-between flex-wrap gap-2">
        <div className="flex gap-1">
          {(['beginner', 'intermediate', 'expert', 'custom'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => reset(p)}
              className={`px-2.5 py-1 rounded capitalize cursor-pointer ${
                difficulty === p ? 'bg-[var(--accent-primary)] text-white' : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 font-semibold">
          <span className="inline-flex items-center gap-1 font-mono">
            <Clock className="w-3.5 h-3.5 text-[var(--accent-secondary)]" /> {elapsed}s
          </span>
          <span>
            {status === 'won' ? 'You Win!' : status === 'lost' ? 'Boom! Game Over' : `${cfg.mines} Mines`}
          </span>
        </div>
        <button
          type="button"
          onClick={() => reset(difficulty)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
      </div>

      {difficulty === 'custom' && (
        <div className="flex items-center gap-2 text-[11px]">
          <label>
            Rows{' '}
            <input
              type="number"
              min={5}
              max={20}
              value={customCfg.rows}
              onChange={(e) => {
                const next = { ...customCfg, rows: Number(e.target.value) || 10 };
                setCustomCfg(next);
                reset('custom', next);
              }}
              className="w-12 px-1 py-0.5 rounded bg-black/25 border border-[var(--border-subtle)]"
            />
          </label>
          <label>
            Cols{' '}
            <input
              type="number"
              min={5}
              max={24}
              value={customCfg.cols}
              onChange={(e) => {
                const next = { ...customCfg, cols: Number(e.target.value) || 10 };
                setCustomCfg(next);
                reset('custom', next);
              }}
              className="w-12 px-1 py-0.5 rounded bg-black/25 border border-[var(--border-subtle)]"
            />
          </label>
          <label>
            Mines{' '}
            <input
              type="number"
              min={1}
              max={100}
              value={customCfg.mines}
              onChange={(e) => {
                const next = { ...customCfg, mines: Number(e.target.value) || 15 };
                setCustomCfg(next);
                reset('custom', next);
              }}
              className="w-12 px-1 py-0.5 rounded bg-black/25 border border-[var(--border-subtle)]"
            />
          </label>
        </div>
      )}

      <div className="flex-1 overflow-auto flex items-center justify-center">
        <div
          className="grid gap-1 bg-black/25 p-2 rounded-xl border border-[var(--border-subtle)]"
          style={{ gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))` }}
        >
          {grid.map((row, r) =>
            row.map((cell, c) => (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => handleCellClick(r, c)}
                onContextMenu={(e) => toggleFlag(e, r, c)}
                className={`w-7 h-7 rounded flex items-center justify-center font-bold cursor-pointer select-none ${
                  cell.revealed
                    ? cell.mine
                      ? 'bg-rose-600 text-white'
                      : 'bg-black/20 text-[var(--accent-secondary)]'
                    : 'bg-white/15 hover:bg-white/25'
                }`}
              >
                {cell.revealed ? (
                  cell.mine ? (
                    <Bomb className="w-3.5 h-3.5" />
                  ) : cell.adjacent > 0 ? (
                    cell.adjacent
                  ) : (
                    ''
                  )
                ) : cell.flagged ? (
                  <Flag className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  ''
                )}
              </button>
            )),
          )}
        </div>
      </div>
    </div>
  );
}
