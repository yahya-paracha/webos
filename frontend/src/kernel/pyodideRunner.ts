/**
 * Lazy Pyodide (WASM Python 3.12+) runner for in-browser Python execution.
 * Only downloads and initializes when explicitly requested by the user.
 */

interface PyodideInstance {
  runPythonAsync: (code: string) => Promise<unknown>;
  setStdout: (opts: { batched: (text: string) => void }) => void;
  setStderr: (opts: { batched: (text: string) => void }) => void;
}

const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.4/full/';

let instancePromise: Promise<PyodideInstance> | null = null;
let stdoutBuffer: string[] = [];
let stderrBuffer: string[] = [];

export async function loadPyodideRuntime(): Promise<PyodideInstance> {
  if (instancePromise) return instancePromise;
  instancePromise = (async () => {
    const mod = await import('pyodide');
    const pyodide = (await mod.loadPyodide({ indexURL: PYODIDE_INDEX_URL })) as PyodideInstance;
    pyodide.setStdout({
      batched: (text: string) => {
        stdoutBuffer.push(text);
      },
    });
    pyodide.setStderr({
      batched: (text: string) => {
        stderrBuffer.push(text);
      },
    });
    return pyodide;
  })();
  try {
    return await instancePromise;
  } catch (err) {
    instancePromise = null;
    throw err;
  }
}

export async function runPythonCode(code: string): Promise<{ output: string; error?: string }> {
  stdoutBuffer = [];
  stderrBuffer = [];
  const pyodide = await loadPyodideRuntime();
  try {
    const result = await pyodide.runPythonAsync(code);
    const lines = [...stdoutBuffer];
    if (result !== undefined && result !== null) {
      lines.push(String(result));
    }
    if (stderrBuffer.length > 0) {
      return { output: lines.join('\n'), error: stderrBuffer.join('\n') };
    }
    return { output: lines.join('\n') };
  } catch (err) {
    return {
      output: stdoutBuffer.join('\n'),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
