import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import * as Comlink from 'comlink';
import { RotateCcw, Download, Users } from 'lucide-react';
import { vfs } from '@/kernel/vfs';
import { useNotificationStore } from '@/store/notificationStore';
import { useCollabStore } from '@/store/collabStore';
import { getSharedDoc } from '@/services/collaboration';
import type { AppLaunchProps } from '@/kernel/types';
import type { ChessWorkerApi } from './chessWorker';

const UNICODE_PIECES: Record<string, string> = {
  wp: '♙', wn: '♘', wb: '♗', wr: '♖', wq: '♕', wk: '♔',
  bp: '♟', bn: '♞', bb: '♝', br: '♜', bq: '♛', bk: '♚',
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export default function ChessApp(_props: AppLaunchProps) {
  const [fen, setFen] = useState(() => new Chess().fen());
  const [selected, setSelected] = useState<Square | null>(null);
  const [thinking, setThinking] = useState(false);
  const [p2pMode, setP2pMode] = useState(false);
  const [whiteSec, setWhiteSec] = useState(300);
  const [blackSec, setBlackSec] = useState(300);
  const workerRef = useRef<Comlink.Remote<ChessWorkerApi> | null>(null);
  const notify = useNotificationStore((s) => s.notify);
  const roomId = useCollabStore((s) => s.roomId);

  const chess = useMemo(() => new Chess(fen), [fen]);

  useEffect(() => {
    try {
      const w = new Worker(new URL('./chessWorker.ts', import.meta.url), { type: 'module' });
      workerRef.current = Comlink.wrap<ChessWorkerApi>(w);
      return () => w.terminate();
    } catch {
      return undefined;
    }
  }, []);

  // Yjs P2P sync when multiplayer mode is enabled inside an active collab room
  useEffect(() => {
    if (!p2pMode || !roomId) return;
    const doc = getSharedDoc();
    if (!doc) return;
    const yMap = doc.getMap<string>('chess');
    const onUpdate = () => {
      const remoteFen = yMap.get('fen');
      if (remoteFen && remoteFen !== fen) {
        setFen(remoteFen);
      }
    };
    onUpdate();
    yMap.observe(onUpdate);
    return () => yMap.unobserve(onUpdate);
  }, [p2pMode, roomId, fen]);

  useEffect(() => {
    if (chess.isGameOver()) return;
    const id = setInterval(() => {
      if (chess.turn() === 'w') setWhiteSec((s) => Math.max(0, s - 1));
      else setBlackSec((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [chess]);

  const legalTargets = useMemo(() => {
    if (!selected) return new Set<string>();
    return new Set(chess.moves({ square: selected, verbose: true }).map((m) => m.to));
  }, [chess, selected]);

  const publishFen = (nextFen: string) => {
    setFen(nextFen);
    if (p2pMode && roomId) {
      getSharedDoc()?.getMap<string>('chess').set('fen', nextFen);
    }
  };

  const triggerAiMove = async (nextFen: string) => {
    if (p2pMode && roomId) return;
    const game = new Chess(nextFen);
    if (game.isGameOver() || game.turn() !== 'b') return;
    setThinking(true);
    try {
      let move: string | null = null;
      if (workerRef.current) {
        move = await workerRef.current.findBestMove(nextFen, 2);
      } else {
        const moves = game.moves();
        move = moves[Math.floor(Math.random() * moves.length)] ?? null;
      }
      if (move) {
        game.move(move);
        setFen(game.fen());
      }
    } finally {
      setThinking(false);
    }
  };

  const handleSquareClick = (sq: Square) => {
    if (thinking || chess.isGameOver()) return;
    if (!p2pMode && chess.turn() !== 'w') return;
    if (selected && legalTargets.has(sq)) {
      const next = new Chess(fen);
      next.move({ from: selected, to: sq, promotion: 'q' });
      const nextFen = next.fen();
      publishFen(nextFen);
      setSelected(null);
      void triggerAiMove(nextFen);
      return;
    }
    const piece = chess.get(sq);
    if (piece && (p2pMode ? piece.color === chess.turn() : piece.color === 'w')) {
      setSelected(sq);
    } else {
      setSelected(null);
    }
  };

  const handleExportPgn = async () => {
    const path = `/home/user/Documents/chess-${Date.now().toString(36).slice(-4)}.pgn`;
    await vfs.writeFile(path, chess.pgn() || `[FEN "${fen}"]`);
    notify({ appId: 'chess', level: 'success', title: 'PGN Exported', body: path });
  };

  const statusText = chess.isCheckmate()
    ? `Checkmate! ${chess.turn() === 'w' ? 'Black' : 'White'} wins`
    : chess.isDraw()
      ? 'Draw'
      : thinking
        ? 'AI thinking (Web Worker)...'
        : `${chess.turn() === 'w' ? 'White' : 'Black'} to move`;

  const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div className="h-full flex flex-col p-4 gap-3 text-xs">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="font-semibold text-sm">{statusText}</div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setP2pMode((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded cursor-pointer ${
              p2pMode ? 'bg-emerald-600 text-white' : 'bg-white/10 hover:bg-white/20'
            }`}
            title="Toggle Yjs P2P Multiplayer"
          >
            <Users className="w-3.5 h-3.5" /> {p2pMode ? 'P2P ON' : 'vs AI'}
          </button>
          <span className="px-2 py-1 rounded bg-black/25 font-mono">W {fmt(whiteSec)}</span>
          <span className="px-2 py-1 rounded bg-black/25 font-mono">B {fmt(blackSec)}</span>
          <button
            type="button"
            onClick={() => void handleExportPgn()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> PGN
          </button>
          <button
            type="button"
            onClick={() => {
              publishFen(new Chess().fen());
              setSelected(null);
              setWhiteSec(300);
              setBlackSec(300);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--accent-primary)] text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center">
        <div className="grid grid-cols-8 w-[440px] h-[440px] max-w-full max-h-full border-2 border-[var(--border-subtle)] rounded overflow-hidden shadow-xl">
          {chess.board().map((row, rIdx) =>
            row.map((cell, cIdx) => {
              const sq = `${FILES[cIdx]}${8 - rIdx}` as Square;
              const isDark = (rIdx + cIdx) % 2 === 1;
              const isSelected = selected === sq;
              const isTarget = legalTargets.has(sq);
              const symbol = cell ? UNICODE_PIECES[`${cell.color}${cell.type}`] : '';
              return (
                <button
                  key={sq}
                  type="button"
                  onClick={() => handleSquareClick(sq)}
                  className={`relative flex items-center justify-center text-3xl select-none cursor-pointer transition ${
                    isSelected
                      ? 'bg-amber-400/70'
                      : isDark
                        ? 'bg-slate-700'
                        : 'bg-slate-200 text-slate-900'
                  }`}
                >
                  {isTarget && <span className="absolute w-3 h-3 rounded-full bg-emerald-400/80" />}
                  <span className={cell?.color === 'w' ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]' : 'text-slate-950'}>
                    {symbol}
                  </span>
                </button>
              );
            }),
          )}
        </div>
      </div>
    </div>
  );
}
