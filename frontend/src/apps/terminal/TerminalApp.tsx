import { useEffect, useRef, useState } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { Terminal as TermIcon, Box, Code2 } from 'lucide-react';
import { vfs, normalizePath } from '@/kernel/vfs';
import { runPythonCode } from '@/kernel/pyodideRunner';
import { useThemeStore } from '@/store/themeStore';
import { useWindowStore } from '@/store/windowStore';
import type { AppLaunchProps, ThemeId } from '@/kernel/types';

type TerminalMode = 'posix' | 'webcontainer' | 'python';

function resolveRel(cwd: string, target: string): string {
  if (!target || target === '~') return '/home/user';
  if (target.startsWith('/')) return normalizePath(target);
  return normalizePath(`${cwd}/${target}`);
}

async function runSingleCommand(
  cmdLine: string,
  cwdRef: { current: string },
  stdin: string,
): Promise<{ out: string; clear?: boolean }> {
  const trimmed = cmdLine.trim();
  if (!trimmed) return { out: '' };

  // Forward `python -c "..."` to Pyodide WASM runtime
  const pyMatch = trimmed.match(/^python3?\s+-c\s+["']([\s\S]+)["']$/);
  if (pyMatch?.[1]) {
    const res = await runPythonCode(pyMatch[1]);
    return { out: [res.output, res.error].filter(Boolean).join('\r\n') };
  }

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const cmd = tokens[0];
  const args = tokens.slice(1);
  if (!cmd) return { out: '' };

  switch (cmd) {
    case 'help':
      return {
        out: [
          'WebOS v2.5 POSIX Shell — Available Commands:',
          '  ls, cd, pwd, cat, echo, touch, mkdir, rm, mv, cp, stat, tree, find, grep',
          '  head, tail, wc, sort, uniq, rev, upper, lower, clear, date, whoami, uname',
          '  python -c "code" (Pyodide WASM), theme <dark|light|cyberpunk|retro|forest>, ps, env, help',
          '  Supports pipes (|) and redirects (> and >>).',
        ].join('\r\n'),
      };
    case 'clear':
      return { out: '', clear: true };
    case 'pwd':
      return { out: cwdRef.current };
    case 'whoami':
      return { out: 'user' };
    case 'uname':
      return { out: 'WebOS 2.5.0 x86_64 HybridBrowserKernel' };
    case 'date':
      return { out: new Date().toString() };
    case 'env':
      return { out: `USER=user\r\nHOME=/home/user\r\nPWD=${cwdRef.current}\r\nSHELL=/bin/webos-sh\r\nTHEME=${useThemeStore.getState().theme}` };
    case 'ps': {
      const wins = useWindowStore.getState().windows;
      return {
        out: ['PID\tAPP\t\tTITLE', ...wins.map((w, i) => `${100 + i}\t${w.appId}\t${w.title}`)].join('\r\n'),
      };
    }
    case 'theme': {
      const next = args[0] as ThemeId | undefined;
      if (next && ['dark', 'light', 'cyberpunk', 'retro', 'forest'].includes(next)) {
        useThemeStore.getState().setTheme(next);
        return { out: `Theme switched to ${next}` };
      }
      return { out: `Current theme: ${useThemeStore.getState().theme}` };
    }
    case 'echo':
      return { out: args.join(' ') };
    case 'cd': {
      const target = resolveRel(cwdRef.current, args[0] ?? '/home/user');
      const node = await vfs.stat(target);
      if (!node || node.nodeType !== 'dir' || node.isDeleted) {
        return { out: `cd: no such directory: ${target}` };
      }
      cwdRef.current = target;
      return { out: '' };
    }
    case 'ls': {
      const target = resolveRel(cwdRef.current, args[0] ?? cwdRef.current);
      const list = await vfs.listDir(target);
      return {
        out: list.map((n) => (n.nodeType === 'dir' ? `\x1b[34m${n.name}/\x1b[0m` : n.name)).join('  '),
      };
    }
    case 'cat': {
      if (!args[0]) return { out: stdin };
      const target = resolveRel(cwdRef.current, args[0]);
      try {
        const node = await vfs.readFile(target);
        return { out: node.contentText.replace(/\n/g, '\r\n') };
      } catch (e) {
        return { out: `cat: ${e instanceof Error ? e.message : String(e)}` };
      }
    }
    case 'touch': {
      if (!args[0]) return { out: 'touch: missing file operand' };
      await vfs.writeFile(resolveRel(cwdRef.current, args[0]), '');
      return { out: '' };
    }
    case 'mkdir': {
      if (!args[0]) return { out: 'mkdir: missing operand' };
      await vfs.mkdir(resolveRel(cwdRef.current, args[0]), true);
      return { out: '' };
    }
    case 'rm': {
      if (!args[0]) return { out: 'rm: missing operand' };
      await vfs.remove(resolveRel(cwdRef.current, args[0]), false);
      return { out: '' };
    }
    case 'mv': {
      if (!args[0] || !args[1]) return { out: 'mv: missing source or destination' };
      await vfs.move(resolveRel(cwdRef.current, args[0]), resolveRel(cwdRef.current, args[1]));
      return { out: '' };
    }
    case 'cp': {
      if (!args[0] || !args[1]) return { out: 'cp: missing source or destination' };
      await vfs.copy(resolveRel(cwdRef.current, args[0]), resolveRel(cwdRef.current, args[1]));
      return { out: '' };
    }
    case 'stat': {
      const target = resolveRel(cwdRef.current, args[0] ?? cwdRef.current);
      const node = await vfs.stat(target);
      if (!node) return { out: `stat: cannot stat '${target}'` };
      return { out: `Path: ${node.path}\r\nType: ${node.nodeType}\r\nSize: ${node.sizeBytes}B\r\nVersion: ${node.version}` };
    }
    case 'find': {
      const matches = await vfs.search(args[0] || '/');
      return { out: matches.map((m) => m.path).join('\r\n') };
    }
    case 'tree': {
      const target = resolveRel(cwdRef.current, args[0] ?? cwdRef.current);
      const list = await vfs.listDir(target);
      return { out: [target, ...list.map((n) => `├── ${n.name}${n.nodeType === 'dir' ? '/' : ''}`)].join('\r\n') };
    }
    case 'grep': {
      const pattern = (args[0] ?? '').toLowerCase();
      const source = args[1] ? (await vfs.readFile(resolveRel(cwdRef.current, args[1]))).contentText : stdin;
      return { out: source.split(/\r?\n/).filter((l) => l.toLowerCase().includes(pattern)).join('\r\n') };
    }
    case 'head':
      return { out: stdin.split(/\r?\n/).slice(0, 10).join('\r\n') };
    case 'tail':
      return { out: stdin.split(/\r?\n/).slice(-10).join('\r\n') };
    case 'wc': {
      const text = args[0] ? (await vfs.readFile(resolveRel(cwdRef.current, args[0]))).contentText : stdin;
      const lines = text ? text.split(/\r?\n/).length : 0;
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      return { out: `${lines} lines, ${words} words, ${text.length} chars` };
    }
    case 'sort':
      return { out: stdin.split(/\r?\n/).sort().join('\r\n') };
    case 'uniq':
      return { out: Array.from(new Set(stdin.split(/\r?\n/))).join('\r\n') };
    case 'rev':
      return { out: stdin.split('').reverse().join('') };
    case 'upper':
      return { out: stdin.toUpperCase() };
    case 'lower':
      return { out: stdin.toLowerCase() };
    default:
      return { out: `webos-sh: command not found: ${cmd} (type 'help')` };
  }
}

export default function TerminalApp(_props: AppLaunchProps) {
  const [mode, setMode] = useState<TerminalMode>('posix');
  const containerRef = useRef<HTMLDivElement>(null);
  const cwdRef = useRef('/home/user');

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const term = new XTerm({
      cursorBlink: true,
      fontFamily: 'JetBrains Mono, monospace',
      fontSize: 13,
      theme: {
        background: '#0B0F19',
        foreground: '#F8FAFC',
        cursor: '#06B6D4',
      },
    });
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(el);
    fitAddon.fit();

    let disposed = false;
    let buffer = '';
    const history: string[] = [];
    let histIdx = -1;

    const prompt = () => {
      if (mode === 'python') {
        term.write('\r\n\x1b[33m>>> \x1b[0m');
      } else {
        term.write(`\r\n\x1b[36muser@webos\x1b[0m:\x1b[34m${cwdRef.current}\x1b[0m$ `);
      }
    };

    if (mode === 'webcontainer') {
      if (!window.crossOriginIsolated) {
        term.writeln('\x1b[33m[WebContainers]\x1b[0m Cross-Origin Isolation is not active in this browser context.');
        term.writeln('Run via `pnpm dev` or `pnpm preview` (COOP/COEP headers are configured in vite.config.ts).');
      } else {
        term.writeln('\x1b[36m[WebContainers]\x1b[0m Booting real Node.js/npm/jsh sandbox...');
        void import('@webcontainer/api')
          .then(async ({ WebContainer }) => {
            const wc = await WebContainer.boot();
            if (disposed) return;
            const shell = await wc.spawn('jsh', {
              terminal: { cols: term.cols, rows: term.rows },
            });
            void shell.output.pipeTo(
              new WritableStream({
                write(chunk) {
                  term.write(chunk);
                },
              }),
            );
            const input = shell.input.getWriter();
            term.onData((data) => {
              void input.write(data);
            });
          })
          .catch((err) => {
            term.writeln(`\r\n\x1b[31mWebContainer boot failed:\x1b[0m ${err instanceof Error ? err.message : String(err)}`);
          });
      }
    } else if (mode === 'python') {
      term.writeln('\x1b[1;33mPyodide WASM Python 3.12 REPL\x1b[0m — First command loads the runtime from CDN.');
      prompt();
      term.onData((key) => {
        if (key === '\r') {
          const code = buffer.trim();
          buffer = '';
          if (!code) {
            prompt();
            return;
          }
          void runPythonCode(code).then((res) => {
            if (res.output) term.write(`\r\n${res.output.replace(/\n/g, '\r\n')}`);
            if (res.error) term.write(`\r\n\x1b[31m${res.error.replace(/\n/g, '\r\n')}\x1b[0m`);
            prompt();
          });
        } else if (key === '\u007F') {
          if (buffer.length > 0) {
            buffer = buffer.slice(0, -1);
            term.write('\b \b');
          }
        } else if (key >= ' ') {
          buffer += key;
          term.write(key);
        }
      });
    } else {
      term.writeln('\x1b[1;34mWebOS v2.5 Terminal\x1b[0m — Type \x1b[36mhelp\x1b[0m for commands.');
      prompt();

      const executeLine = async (rawLine: string) => {
        const line = rawLine.trim();
        if (!line) return;
        history.push(line);
        histIdx = history.length;

        let redirectPath: string | null = null;
        let append = false;
        let pipelineStr = line;
        if (line.includes('>>')) {
          const [left, right] = line.split('>>');
          pipelineStr = left ?? '';
          redirectPath = (right ?? '').trim();
          append = true;
        } else if (line.includes('>')) {
          const [left, right] = line.split('>');
          pipelineStr = left ?? '';
          redirectPath = (right ?? '').trim();
        }

        const stages = pipelineStr.split('|').map((s) => s.trim()).filter(Boolean);
        let data = '';
        for (const stage of stages) {
          const res = await runSingleCommand(stage, cwdRef, data);
          if (res.clear) {
            term.clear();
            return;
          }
          data = res.out;
        }

        if (redirectPath) {
          const target = resolveRel(cwdRef.current, redirectPath);
          let finalContent = data.replace(/\r\n/g, '\n');
          if (append) {
            try {
              const existing = await vfs.readFile(target);
              finalContent = `${existing.contentText}\n${finalContent}`;
            } catch {
              // new file
            }
          }
          await vfs.writeFile(target, finalContent);
        } else if (data) {
          term.write(`\r\n${data}`);
        }
      };

      term.onData((key) => {
        if (key === '\r') {
          const cmd = buffer;
          buffer = '';
          void executeLine(cmd).then(() => prompt());
        } else if (key === '\u007F') {
          if (buffer.length > 0) {
            buffer = buffer.slice(0, -1);
            term.write('\b \b');
          }
        } else if (key === '\x1b[A') {
          if (histIdx > 0) {
            histIdx -= 1;
            const prev = history[histIdx] ?? '';
            term.write('\r\x1b[K');
            term.write(`\x1b[36muser@webos\x1b[0m:\x1b[34m${cwdRef.current}\x1b[0m$ ${prev}`);
            buffer = prev;
          }
        } else if (key >= ' ') {
          buffer += key;
          term.write(key);
        }
      });
    }

    const observer = new ResizeObserver(() => fitAddon.fit());
    observer.observe(el);

    return () => {
      disposed = true;
      observer.disconnect();
      term.dispose();
    };
  }, [mode]);

  return (
    <div className="w-full h-full flex flex-col bg-[#0B0F19]">
      <div className="h-8 px-2 border-b border-white/10 flex items-center gap-1 text-[11px] bg-black/30">
        {(
          [
            { id: 'posix', label: 'POSIX VFS', icon: TermIcon },
            { id: 'webcontainer', label: 'Node (WebContainers)', icon: Box },
            { id: 'python', label: 'Python (Pyodide)', icon: Code2 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded cursor-pointer transition ${
                mode === item.id
                  ? 'bg-[var(--accent-primary)] text-white font-medium'
                  : 'text-slate-400 hover:bg-white/10 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
      <div ref={containerRef} className="flex-1 min-h-0 p-1" />
    </div>
  );
}
