import { useState } from 'react';
import { safeEvaluateExpression } from './calcEngine';
import type { AppLaunchProps } from '@/kernel/types';

const KEYS = [
  ['sin(', 'cos(', 'tan(', 'sqrt('],
  ['(', ')', '^', 'C'],
  ['7', '8', '9', '/'],
  ['4', '5', '6', '*'],
  ['1', '2', '3', '-'],
  ['0', '.', '=', '+'],
];

export default function CalculatorApp(_props: AppLaunchProps) {
  const [expr, setExpr] = useState('');
  const [result, setResult] = useState('0');
  const [memory, setMemory] = useState(0);
  const [history, setHistory] = useState<Array<{ expr: string; res: string }>>([]);

  const handleKey = (key: string) => {
    if (key === 'C') {
      setExpr('');
      setResult('0');
      return;
    }
    if (key === '=') {
      try {
        const res = safeEvaluateExpression(expr);
        setResult(res);
        setHistory((prev) => [{ expr, res }, ...prev].slice(0, 8));
        setExpr(res === 'Error' ? '' : res);
      } catch {
        setResult('Error');
      }
      return;
    }
    setExpr((prev) => prev + key);
  };

  return (
    <div className="h-full flex flex-col p-3 gap-3 text-xs">
      {/* Display */}
      <div className="p-3 rounded-xl bg-black/25 border border-[var(--border-subtle)] text-right">
        <div className="text-[11px] text-[var(--text-muted)] h-4 truncate font-mono">{expr || ' '}</div>
        <div className="text-2xl font-bold font-mono tabular-nums truncate" data-testid="calc-result">
          {result}
        </div>
      </div>

      {/* Memory Row */}
      <div className="grid grid-cols-4 gap-1.5">
        <button type="button" onClick={() => setMemory(0)} className="py-1 rounded bg-white/5 hover:bg-white/15 cursor-pointer">MC</button>
        <button type="button" onClick={() => setExpr((e) => e + String(memory))} className="py-1 rounded bg-white/5 hover:bg-white/15 cursor-pointer">MR</button>
        <button type="button" onClick={() => setMemory((m) => m + (Number(result) || 0))} className="py-1 rounded bg-white/5 hover:bg-white/15 cursor-pointer">M+</button>
        <button type="button" onClick={() => setMemory((m) => m - (Number(result) || 0))} className="py-1 rounded bg-white/5 hover:bg-white/15 cursor-pointer">M-</button>
      </div>

      {/* Keypad */}
      <div className="grid grid-cols-4 gap-1.5 flex-1">
        {KEYS.flat().map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => handleKey(k)}
            className={`rounded-lg font-semibold text-sm transition cursor-pointer ${
              k === '='
                ? 'bg-[var(--accent-primary)] text-white hover:opacity-90'
                : k === 'C'
                  ? 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
                  : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            {k}
          </button>
        ))}
      </div>

      {/* History */}
      {history.length > 0 && (
        <div className="max-h-20 overflow-y-auto border-t border-[var(--border-subtle)] pt-1.5 space-y-0.5 text-[11px] text-[var(--text-muted)] font-mono">
          {history.map((h, i) => (
            <div key={i} className="flex justify-between">
              <span className="truncate">{h.expr}</span>
              <span className="text-[var(--text-primary)]">= {h.res}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
