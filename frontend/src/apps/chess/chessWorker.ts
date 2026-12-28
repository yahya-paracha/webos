import { Chess } from 'chess.js';
import * as Comlink from 'comlink';

const PIECE_VALUES: Record<string, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

function evaluateBoard(chess: Chess): number {
  let score = 0;
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell) continue;
      const val = PIECE_VALUES[cell.type] ?? 0;
      score += cell.color === 'w' ? val : -val;
    }
  }
  return score;
}

function minimax(chess: Chess, depth: number, alpha: number, beta: number, maximizing: boolean): number {
  if (depth === 0 || chess.isGameOver()) {
    if (chess.isCheckmate()) return maximizing ? -99999 : 99999;
    return evaluateBoard(chess);
  }
  const moves = chess.moves();
  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      chess.move(move);
      best = Math.max(best, minimax(chess, depth - 1, alpha, beta, false));
      chess.undo();
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of moves) {
      chess.move(move);
      best = Math.min(best, minimax(chess, depth - 1, alpha, beta, true));
      chess.undo();
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

const workerApi = {
  findBestMove(fen: string, depth = 2): string | null {
    const chess = new Chess(fen);
    const moves = chess.moves();
    if (moves.length === 0) return null;

    const maximizing = chess.turn() === 'w';
    let bestMove = moves[0] ?? null;
    let bestVal = maximizing ? -Infinity : Infinity;

    for (const move of moves) {
      chess.move(move);
      const val = minimax(chess, depth - 1, -Infinity, Infinity, !maximizing);
      chess.undo();
      if (maximizing ? val > bestVal : val < bestVal) {
        bestVal = val;
        bestMove = move;
      }
    }
    return bestMove;
  },
};

export type ChessWorkerApi = typeof workerApi;
Comlink.expose(workerApi);
