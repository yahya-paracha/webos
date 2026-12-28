import { evaluate } from 'mathjs';

export function safeEvaluateExpression(expr: string): string {
  const cleaned = expr.trim();
  if (!cleaned) return '0';
  const result: unknown = evaluate(cleaned);
  if (typeof result === 'number') {
    if (!Number.isFinite(result)) return 'Error';
    return String(Number(result.toPrecision(12)));
  }
  return String(result);
}
