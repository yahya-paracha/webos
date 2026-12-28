import { useCallback, useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, Trophy } from 'lucide-react';
import { db } from '@/services/db';
import type { AppLaunchProps, GameHighScore } from '@/kernel/types';

const ROWS = 20;
const COLS = 10;

type PieceKey = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

const SHAPES: Record<PieceKey, number[][]> = {
  I: [[1, 1, 1, 1]],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
  ],
};

const COLORS: Record<PieceKey, string> = {
  I: '#06B6D4',
  O: '#EAB308',
  T: '#A855F7',
  S: '#22C55E',
  Z: '#EF4444',
  J: '#3B82F6',
  L: '#F97316',
};

const WALL_KICK_OFFSETS = [0, -1, 1, -2, 2];

function createEmptyBoard(): (string | null)[][] {
  return Array.from({ length: ROWS }, () => Array<string | null>(COLS).fill(null));
}

function createBag(): PieceKey[] {
  const bag: PieceKey[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j]!, bag[i]!];
  }
  return bag;
}

function rotateMatrix(m: number[][]): number[][] {
  const rows = m.length;
  const cols = m[0]?.length ?? 0;
  return Array.from({ length: cols }, (_, c) =>
    Array.from({ length: rows }, (_, r) => m[rows - 1 - r]?.[c] ?? 0),
  );
}

export default function TetrisApp(_props: AppLaunchProps) {
  const [board, setBoard] = useState<(string | null)[][]>(createEmptyBoard);
  const [bag, setBag] = useState<PieceKey[]>(createBag);
  const [active, setActive] = useState<{ key: PieceKey; shape: number[][]; x: number; y: number }>(() => ({
    key: 'T',
    shape: SHAPES.T,
    x: 3,
    y: 0,
  }));
  const [holdKey, setHoldKey] = useState<PieceKey | null>(null);
  const [canHold, setCanHold] = useState(true);
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [highScores, setHighScores] = useState<GameHighScore[]>([]);

  useEffect(() => {
    void db.highScores
      .where('gameId')
      .equals('tetris')
      .reverse()
      .sortBy('score')
      .then((rows) => setHighScores(rows.slice(0, 5)))
      .catch(() => undefined);
  }, [gameOver]);

  const collides = useCallback((shape: number[][], ox: number, oy: number, b: (string | null)[][]) => {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < (shape[r]?.length ?? 0); c++) {
        if (!shape[r]?.[c]) continue;
        const nx = ox + c;
        const ny = oy + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && b[ny]?.[nx]) return true;
      }
    }
    return false;
  }, []);

  const ghostY = (() => {
    let gy = active.y;
    while (!collides(active.shape, active.x, gy + 1, board)) {
      gy++;
    }
    return gy;
  })();

  const lockAndSpawn = useCallback(() => {
    const nextBoard = board.map((row) => [...row]);
    for (let r = 0; r < active.shape.length; r++) {
      for (let c = 0; c < (active.shape[r]?.length ?? 0); c++) {
        if (!active.shape[r]?.[c]) continue;
        const ny = active.y + r;
        const nx = active.x + c;
        if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) {
          nextBoard[ny]![nx] = COLORS[active.key];
        }
      }
    }

    const remaining = nextBoard.filter((row) => row.some((cell) => cell === null));
    const cleared = ROWS - remaining.length;
    while (remaining.length < ROWS) {
      remaining.unshift(Array<string | null>(COLS).fill(null));
    }

    const nextScore = score + (cleared > 0 ? [0, 100, 300, 500, 800][cleared]! : 0);
    if (cleared > 0) {
      setLines((l) => l + cleared);
      setScore(nextScore);
    }
    setBoard(remaining);
    setCanHold(true);

    const nextBag = bag.length > 1 ? bag.slice(1) : createBag();
    const nextKey = nextBag[0] ?? 'I';
    const nextPiece = { key: nextKey, shape: SHAPES[nextKey], x: 3, y: 0 };
    setBag(nextBag);

    if (collides(nextPiece.shape, nextPiece.x, nextPiece.y, remaining)) {
      setGameOver(true);
      if (nextScore > 0) {
        void db.highScores
          .add({
            gameId: 'tetris',
            playerName: 'Player',
            score: nextScore,
            meta: `${lines + cleared} lines`,
            achievedAt: new Date().toISOString(),
          })
          .catch(() => undefined);
      }
    } else {
      setActive(nextPiece);
    }
  }, [active, bag, board, collides, lines, score]);

  const stepDown = useCallback(() => {
    if (paused || gameOver) return;
    if (!collides(active.shape, active.x, active.y + 1, board)) {
      setActive((p) => ({ ...p, y: p.y + 1 }));
    } else {
      lockAndSpawn();
    }
  }, [active, board, collides, gameOver, lockAndSpawn, paused]);

  const triggerHold = useCallback(() => {
    if (!canHold || paused || gameOver) return;
    setCanHold(false);
    if (holdKey) {
      setActive({ key: holdKey, shape: SHAPES[holdKey], x: 3, y: 0 });
      setHoldKey(active.key);
    } else {
      setHoldKey(active.key);
      const nextBag = bag.length > 1 ? bag.slice(1) : createBag();
      const nextKey = nextBag[0] ?? 'I';
      setBag(nextBag);
      setActive({ key: nextKey, shape: SHAPES[nextKey], x: 3, y: 0 });
    }
  }, [active.key, bag, canHold, gameOver, holdKey, paused]);

  useEffect(() => {
    const id = setInterval(stepDown, 500);
    return () => clearInterval(id);
  }, [stepDown]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (paused || gameOver) return;
      if (e.key === 'ArrowLeft' && !collides(active.shape, active.x - 1, active.y, board)) {
        setActive((p) => ({ ...p, x: p.x - 1 }));
      } else if (e.key === 'ArrowRight' && !collides(active.shape, active.x + 1, active.y, board)) {
        setActive((p) => ({ ...p, x: p.x + 1 }));
      } else if (e.key === 'ArrowDown') {
        stepDown();
      } else if (e.key === ' ') {
        e.preventDefault();
        setActive((p) => ({ ...p, y: ghostY }));
      } else if (e.key.toLowerCase() === 'c' || e.key === 'Shift') {
        triggerHold();
      } else if (e.key === 'ArrowUp') {
        const rot = rotateMatrix(active.shape);
        for (const kick of WALL_KICK_OFFSETS) {
          if (!collides(rot, active.x + kick, active.y, board)) {
            setActive((p) => ({ ...p, shape: rot, x: p.x + kick }));
            break;
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, board, collides, gameOver, ghostY, paused, stepDown, triggerHold]);

  const display = board.map((row) => [...row]);
  // Ghost preview
  for (let r = 0; r < active.shape.length; r++) {
    for (let c = 0; c < (active.shape[r]?.length ?? 0); c++) {
      if (!active.shape[r]?.[c]) continue;
      const ny = ghostY + r;
      const nx = active.x + c;
      if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS && !display[ny]![nx]) {
        display[ny]![nx] = `${COLORS[active.key]}44`;
      }
    }
  }
  // Active piece
  for (let r = 0; r < active.shape.length; r++) {
    for (let c = 0; c < (active.shape[r]?.length ?? 0); c++) {
      if (!active.shape[r]?.[c]) continue;
      const ny = active.y + r;
      const nx = active.x + c;
      if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) {
        display[ny]![nx] = COLORS[active.key];
      }
    }
  }

  return (
    <div className="h-full flex items-center justify-center gap-5 p-4 text-xs">
      <div className="grid grid-cols-10 gap-[1px] bg-slate-800 p-1 rounded-lg border border-[var(--border-subtle)]">
        {display.flatMap((row, r) =>
          row.map((cell, c) => (
            <div key={`${r}-${c}`} className="w-5 h-5 rounded-[2px]" style={{ backgroundColor: cell ?? '#0F172A' }} />
          )),
        )}
      </div>

      <div className="w-40 space-y-3">
        <div className="p-3 rounded-xl bg-black/20 border border-[var(--border-subtle)]">
          <div className="text-[var(--text-muted)]">SCORE</div>
          <div className="text-xl font-bold font-mono">{score}</div>
          <div className="text-[var(--text-muted)] mt-2">LINES</div>
          <div className="text-lg font-bold font-mono">{lines}</div>
          <div className="text-[var(--text-muted)] mt-2">HOLD (C)</div>
          <div className="font-bold font-mono" style={{ color: holdKey ? COLORS[holdKey] : undefined }}>
            {holdKey ?? '—'}
          </div>
        </div>

        {highScores.length > 0 && (
          <div className="p-2.5 rounded-xl bg-black/20 border border-[var(--border-subtle)] space-y-1">
            <div className="flex items-center gap-1 text-[10px] font-semibold text-amber-400">
              <Trophy className="w-3 h-3" /> LEADERBOARD
            </div>
            {highScores.map((hs, idx) => (
              <div key={hs.id ?? idx} className="flex justify-between font-mono text-[10px]">
                <span>#{idx + 1}</span>
                <span>{hs.score}</span>
              </div>
            ))}
          </div>
        )}

        {gameOver && <div className="text-rose-400 font-bold text-center">GAME OVER</div>}

        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={() => {
              setBoard(createEmptyBoard());
              setScore(0);
              setLines(0);
              setHoldKey(null);
              setCanHold(true);
              setGameOver(false);
              setPaused(false);
            }}
            className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[var(--accent-primary)] text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Restart
          </button>
        </div>

        <p className="text-[10px] text-[var(--text-muted)]">
          Arrows move/rotate, Space hard drop, C hold piece.
        </p>
      </div>
    </div>
  );
}
