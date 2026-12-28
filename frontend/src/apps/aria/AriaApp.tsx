import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Sparkles, Send, ShieldAlert, Check, X } from 'lucide-react';
import { getMcpTool, WEBOS_MCP_TOOLS, type MCPToolDefinition } from '@/mcp/webosMcpServer';
import type { AppLaunchProps } from '@/kernel/types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  toolResult?: string;
}

interface PendingToolCall {
  tool: MCPToolDefinition;
  args: Record<string, unknown>;
}

function parseIntentToTool(input: string): { toolName: string; args: Record<string, unknown> } | null {
  const lower = input.toLowerCase().trim();
  if (lower.startsWith('build ') || lower.startsWith('create app') || lower.includes('build me a ')) {
    const cleanName = input
      .replace(/^(build me an?|build an?|create app|build)\s+/i, '')
      .replace(/[.!?]+$/, '')
      .slice(0, 32);
    return {
      toolName: 'osstore_scaffold_app',
      args: { name: cleanName || 'ARIA Mini App', prompt: input },
    };
  }
  if (lower.startsWith('run ') || lower.startsWith('exec ')) {
    const cmd = input.replace(/^(run|exec)\s+/i, '').trim();
    return { toolName: 'terminal_exec', args: { command: cmd } };
  }
  if (lower.startsWith('list ') || lower.includes('list files')) {
    const path = input.match(/\/[^\s]+/)?.[0] ?? '/home/user/Documents';
    return { toolName: 'vfs_list_dir', args: { path } };
  }
  if (lower.startsWith('read ')) {
    const path = input.match(/\/[^\s]+/)?.[0] ?? '/home/user/Documents/Welcome.md';
    return { toolName: 'vfs_read_file', args: { path } };
  }
  if (lower.startsWith('search ')) {
    return { toolName: 'vfs_search', args: { query: input.slice(7).trim() } };
  }
  if (lower.includes('theme')) {
    const found = (['dark', 'light', 'cyberpunk', 'retro', 'forest'] as const).find((t) => lower.includes(t));
    if (found) return { toolName: 'settings_set_theme', args: { theme: found } };
  }
  if (lower.includes('tile') || lower.includes('side by side')) {
    return { toolName: 'wm_arrange_windows', args: { leftAppId: 'text-editor', rightAppId: 'terminal' } };
  }
  if (lower.startsWith('open ')) {
    const target = lower.slice(5).trim();
    const map: Record<string, string> = {
      editor: 'text-editor',
      'text editor': 'text-editor',
      terminal: 'terminal',
      files: 'file-manager',
      'file manager': 'file-manager',
      paint: 'paint',
      music: 'music-player',
      calculator: 'calculator',
      browser: 'browser',
      chess: 'chess',
      tetris: 'tetris',
      minesweeper: 'minesweeper',
      settings: 'settings',
      store: 'store',
      'cloud apps': 'cloud-apps',
      cloud: 'cloud-apps',
    };
    return { toolName: 'wm_open_app', args: { appId: map[target] ?? target } };
  }
  if (lower.startsWith('delete ') || lower.startsWith('remove ')) {
    const path = input.match(/\/[^\s]+/)?.[0] ?? '/home/user/Desktop/README.txt';
    return { toolName: 'vfs_delete_node', args: { path } };
  }
  if (lower.startsWith('write ')) {
    const path = input.match(/\/[^\s]+/)?.[0] ?? '/home/user/Documents/aria-note.md';
    return { toolName: 'vfs_write_file', args: { path, content: `# Created by ARIA\n\nPrompt: ${input}\n` } };
  }
  if (lower.includes('windows')) {
    return { toolName: 'wm_list_windows', args: {} };
  }
  return null;
}

export default function AriaApp(_props: AppLaunchProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm0',
      role: 'assistant',
      text: `Hi! I'm ARIA v2.5 (${WEBOS_MCP_TOOLS.length} MCP tools connected). Try: "build me a Pomodoro timer", "open cloud apps", "run ls /home/user", "tile windows", "theme cyberpunk", or "delete /home/user/Desktop/README.txt".`,
    },
  ]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState<PendingToolCall | null>(null);

  const hasByokKey = (() => {
    try {
      return Boolean(localStorage.getItem('webos_gemini_key'));
    } catch {
      return false;
    }
  })();

  const executeTool = async (tool: MCPToolDefinition, args: Record<string, unknown>) => {
    try {
      const result = await tool.execute(args);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: `Executed MCP tool \`${tool.name}\`.`,
          toolResult: JSON.stringify(result, null, 2),
        },
      ]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: `Tool \`${tool.name}\` failed: ${e instanceof Error ? e.message : String(e)}`,
        },
      ]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = input.trim();
    if (!prompt) return;
    setInput('');
    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: prompt }]);

    const intent = parseIntentToTool(prompt);
    if (intent) {
      const tool = getMcpTool(intent.toolName);
      if (tool) {
        if (tool.requiresConfirmation) {
          setPending({ tool, args: intent.args });
          return;
        }
        await executeTool(tool, intent.args);
        return;
      }
    }

    // Optional BYOK Gemini streaming fallback when user configured an API key
    const apiKey = (() => {
      try {
        return localStorage.getItem('webos_gemini_key') ?? '';
      } catch {
        return '';
      }
    })();

    if (apiKey) {
      try {
        const [{ streamText }, { createGoogleGenerativeAI }] = await Promise.all([
          import('ai'),
          import('@ai-sdk/google'),
        ]);
        const google = createGoogleGenerativeAI({ apiKey });
        const msgId = `ai_${Date.now()}`;
        setMessages((prev) => [...prev, { id: msgId, role: 'assistant', text: '' }]);
        const result = streamText({
          model: google('gemini-2.0-flash'),
          system: 'You are ARIA, the concise desktop assistant inside WebOS v2.5.',
          prompt,
        });
        let acc = '';
        for await (const chunk of result.textStream) {
          acc += chunk;
          setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, text: acc } : m)));
        }
        return;
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            role: 'assistant',
            text: `Gemini BYOK error: ${err instanceof Error ? err.message : String(err)}. Falling back to offline MCP mode.`,
          },
        ]);
        return;
      }
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: 'Running in offline MCP command mode. Try "build me a Pomodoro timer", "open chess", "run ls", "list files", "tile windows", or add a Gemini key in Settings → MCP & ARIA.',
      },
    ]);
  };

  return (
    <div className="h-full flex flex-col text-xs">
      <div className="px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]/50 flex items-center justify-between">
        <div className="flex items-center gap-2 font-semibold">
          <Sparkles className="w-4 h-4 text-[var(--accent-secondary)]" />
          <span>ARIA MCP Agent</span>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
          {WEBOS_MCP_TOOLS.length} Tools · {hasByokKey ? 'Gemini BYOK' : 'Offline Mode'}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`p-3 rounded-xl max-w-[90%] ${
              m.role === 'user'
                ? 'ml-auto bg-[var(--accent-primary)] text-white'
                : 'bg-black/20 border border-[var(--border-subtle)]'
            }`}
          >
            <div className="whitespace-pre-wrap">{m.text}</div>
            {m.toolResult && (
              <pre className="mt-2 p-2 rounded bg-black/35 text-[10px] font-mono overflow-x-auto text-emerald-300">
                {m.toolResult}
              </pre>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="p-2.5 border-t border-[var(--border-subtle)] flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask ARIA to build an app, open tools, or run commands..."
          className="flex-1 px-3 py-2 rounded-lg bg-black/20 border border-[var(--border-subtle)] outline-none focus:border-[var(--accent-primary)]"
        />
        <button type="submit" className="px-3 py-2 rounded-lg bg-[var(--accent-primary)] text-white cursor-pointer">
          <Send className="w-4 h-4" />
        </button>
      </form>

      <Dialog.Root open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-xs" />
          <Dialog.Content
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[10001] w-[420px] max-w-[calc(100vw-24px)] rounded-xl webos-glass p-5 shadow-2xl space-y-4 text-xs"
            data-testid="mcp-confirm-dialog"
          >
            <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
              <ShieldAlert className="w-5 h-5" />
              <Dialog.Title>Confirm MCP Tool Execution</Dialog.Title>
            </div>
            <Dialog.Description className="text-[var(--text-muted)]">
              ARIA wants to execute a <strong>{pending?.tool.tier}</strong> action:
            </Dialog.Description>
            {pending && (
              <div className="p-3 rounded-lg bg-black/30 font-mono text-[11px] space-y-1">
                <div className="text-[var(--accent-secondary)]">Tool: {pending.tool.name}</div>
                <pre className="overflow-x-auto">{JSON.stringify(pending.args, null, 2)}</pre>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPending(null);
                  setMessages((prev) => [
                    ...prev,
                    { id: `c_${Date.now()}`, role: 'assistant', text: 'Action cancelled by user.' },
                  ]);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Deny
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!pending) return;
                  const current = pending;
                  setPending(null);
                  void executeTool(current.tool, current.args);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" /> Approve
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
