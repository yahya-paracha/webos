import JSZip from 'jszip';
import { db } from '@/services/db';
import { eventBus } from '@/kernel/eventBus';
import type { VFSNode } from '@/kernel/types';

export function normalizePath(input: string): string {
  const raw = input.trim().replace(/\\/g, '/');
  const parts = raw.split('/');
  const resolved: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return '/' + resolved.join('/');
}

export function getParentPath(path: string): string {
  const norm = normalizePath(path);
  if (norm === '/') return '/';
  const idx = norm.lastIndexOf('/');
  return idx <= 0 ? '/' : norm.slice(0, idx);
}

export function getBaseName(path: string): string {
  const norm = normalizePath(path);
  if (norm === '/') return '/';
  const idx = norm.lastIndexOf('/');
  return norm.slice(idx + 1);
}

export function inferMimeType(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.md')) return 'text/markdown';
  if (lower.endsWith('.json')) return 'application/json';
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'text/typescript';
  if (lower.endsWith('.js') || lower.endsWith('.jsx')) return 'text/javascript';
  if (lower.endsWith('.py')) return 'text/x-python';
  if (lower.endsWith('.html')) return 'text/html';
  if (lower.endsWith('.css')) return 'text/css';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.mp3') || lower.endsWith('.wav') || lower.endsWith('.ogg')) return 'audio/mpeg';
  return 'text/plain';
}

export async function sha256Hex(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback for non-secure contexts/tests
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(64, '0');
}

const DEFAULT_DIRS = [
  '/',
  '/home',
  '/home/user',
  '/home/user/Desktop',
  '/home/user/Documents',
  '/home/user/Downloads',
  '/home/user/Pictures',
  '/home/user/Music',
  '/home/user/.trash',
  '/home/user/.widgets',
];

const DEFAULT_FILES: Array<{ path: string; content: string }> = [
  {
    path: '/home/user/Documents/Welcome.md',
    content: `# Welcome to WebOS v2.0

Your full desktop operating system — right inside the browser.

## Quick Shortcuts
- **Ctrl + K** — Global Command Palette
- **Alt + Tab** — Window Switcher
- **F11** — Maximize / Restore active window
- **Ctrl + Shift + D** — Toggle OS Debug Overlay

## Highlights
- Offline-first Virtual Filesystem powered by **Dexie.js (IndexedDB)**
- **13 built-in lazy-loaded apps** (Monaco Editor, xterm.js Terminal, Konva Paint, Howler SoundWave, Web Worker Chess AI, and more)
- **ARIA AI Assistant** with built-in Model Context Protocol (MCP) tools and human-in-the-loop safety confirmations
`,
  },
  {
    path: '/home/user/Documents/hello.ts',
    content: `// Sample TypeScript file in WebOS v2.0
export function greet(user: string): string {
  return \`Hello, \${user}! Welcome to WebOS v2.0.\`;
}

console.log(greet('Developer'));
`,
  },
  {
    path: '/home/user/Desktop/README.txt',
    content: `WebOS v2.0 Desktop\nDrag files from your computer directly into File Manager to upload them into the Virtual Filesystem.\n`,
  },
];

let initPromise: Promise<void> | null = null;

export const vfs = {
  async init(): Promise<void> {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      const count = await db.fsNodes.count();
      if (count > 0) return;

      const now = new Date().toISOString();
      for (const dir of DEFAULT_DIRS) {
        const norm = normalizePath(dir);
        await db.fsNodes.put({
          path: norm,
          parentPath: getParentPath(norm),
          name: getBaseName(norm),
          nodeType: 'dir',
          mimeType: 'inode/directory',
          contentText: '',
          sizeBytes: 0,
          contentHash: '',
          version: 1,
          isDeleted: false,
          updatedAt: now,
          syncStatus: 'synced',
        });
      }

      for (const file of DEFAULT_FILES) {
        const norm = normalizePath(file.path);
        const hash = await sha256Hex(file.content);
        await db.fsNodes.put({
          path: norm,
          parentPath: getParentPath(norm),
          name: getBaseName(norm),
          nodeType: 'file',
          mimeType: inferMimeType(norm),
          contentText: file.content,
          sizeBytes: new Blob([file.content]).size,
          contentHash: hash,
          version: 1,
          isDeleted: false,
          updatedAt: now,
          syncStatus: 'synced',
        });
      }
    })();
    return initPromise;
  },

  async stat(path: string): Promise<VFSNode | undefined> {
    await this.init();
    const norm = normalizePath(path);
    return db.fsNodes.where('path').equals(norm).first();
  },

  async listDir(path: string, includeDeleted = false): Promise<VFSNode[]> {
    await this.init();
    const norm = normalizePath(path);
    const nodes = await db.fsNodes.where('parentPath').equals(norm).toArray();
    return nodes
      .filter((n) => n.path !== norm && (includeDeleted || !n.isDeleted))
      .sort((a, b) => {
        if (a.nodeType !== b.nodeType) return a.nodeType === 'dir' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  },

  async readFile(path: string): Promise<VFSNode> {
    await this.init();
    const norm = normalizePath(path);
    const node = await db.fsNodes.where('path').equals(norm).first();
    if (!node || node.isDeleted) {
      throw new Error(`File not found: ${norm}`);
    }
    if (node.nodeType !== 'file') {
      throw new Error(`Path is a directory: ${norm}`);
    }
    return node;
  },

  async mkdir(path: string, recursive = true): Promise<VFSNode> {
    await this.init();
    const norm = normalizePath(path);
    const existing = await db.fsNodes.where('path').equals(norm).first();
    if (existing && !existing.isDeleted) {
      return existing;
    }

    if (recursive) {
      const parent = getParentPath(norm);
      if (parent !== '/' && parent !== norm) {
        await this.mkdir(parent, true);
      }
    }

    const now = new Date().toISOString();
    const node: VFSNode = {
      path: norm,
      parentPath: getParentPath(norm),
      name: getBaseName(norm),
      nodeType: 'dir',
      mimeType: 'inode/directory',
      contentText: '',
      sizeBytes: 0,
      contentHash: '',
      version: (existing?.version ?? 0) + 1,
      isDeleted: false,
      updatedAt: now,
      syncStatus: 'pending',
    };

    if (existing?.localId !== undefined) {
      node.localId = existing.localId;
    }
    await db.fsNodes.put(node);
    await db.syncOutbox.add({
      nodePath: norm,
      opType: 'mkdir',
      payload: { path: norm },
      createdAt: now,
    });
    eventBus.emit('fs:changed', { path: norm, op: 'mkdir' });
    return node;
  },

  async writeFile(path: string, content: string, mimeType?: string): Promise<VFSNode> {
    await this.init();
    const norm = normalizePath(path);
    const parent = getParentPath(norm);
    if (parent !== '/') {
      await this.mkdir(parent, true);
    }
    const existing = await db.fsNodes.where('path').equals(norm).first();
    const now = new Date().toISOString();
    const hash = await sha256Hex(content);
    const node: VFSNode = {
      path: norm,
      parentPath: parent,
      name: getBaseName(norm),
      nodeType: 'file',
      mimeType: mimeType ?? inferMimeType(norm),
      contentText: content,
      sizeBytes: new Blob([content]).size,
      contentHash: hash,
      version: (existing?.version ?? 0) + 1,
      isDeleted: false,
      updatedAt: now,
      syncStatus: 'pending',
    };
    if (existing?.localId !== undefined) {
      node.localId = existing.localId;
    }
    await db.fsNodes.put(node);
    await db.syncOutbox.add({
      nodePath: norm,
      opType: 'write',
      payload: { path: norm, content, version: node.version, contentHash: hash },
      createdAt: now,
    });
    eventBus.emit('fs:changed', { path: norm, op: 'write' });
    return node;
  },

  async remove(path: string, permanent = false): Promise<void> {
    await this.init();
    const norm = normalizePath(path);
    const node = await db.fsNodes.where('path').equals(norm).first();
    if (!node || node.localId === undefined) return;

    const now = new Date().toISOString();
    if (permanent || norm.startsWith('/home/user/.trash/')) {
      await db.fsNodes.delete(node.localId);
    } else {
      await db.fsNodes.update(node.localId, {
        isDeleted: true,
        updatedAt: now,
        syncStatus: 'pending',
      });
    }
    await db.syncOutbox.add({
      nodePath: norm,
      opType: 'delete',
      payload: { path: norm, permanent },
      createdAt: now,
    });
    eventBus.emit('fs:changed', { path: norm, op: 'delete' });
  },

  async restore(path: string): Promise<void> {
    await this.init();
    const norm = normalizePath(path);
    const node = await db.fsNodes.where('path').equals(norm).first();
    if (!node || node.localId === undefined) return;
    await db.fsNodes.update(node.localId, {
      isDeleted: false,
      updatedAt: new Date().toISOString(),
      syncStatus: 'pending',
    });
    eventBus.emit('fs:changed', { path: norm, op: 'write' });
  },

  async listTrash(): Promise<VFSNode[]> {
    await this.init();
    const all = await db.fsNodes.toArray();
    return all.filter((n) => n.isDeleted);
  },

  async move(fromPath: string, toPath: string): Promise<void> {
    await this.init();
    const fromNorm = normalizePath(fromPath);
    const toNorm = normalizePath(toPath);
    const node = await db.fsNodes.where('path').equals(fromNorm).first();
    if (!node || node.localId === undefined) {
      throw new Error(`Source not found: ${fromNorm}`);
    }
    const now = new Date().toISOString();
    await db.fsNodes.update(node.localId, {
      path: toNorm,
      parentPath: getParentPath(toNorm),
      name: getBaseName(toNorm),
      updatedAt: now,
      syncStatus: 'pending',
    });
    await db.syncOutbox.add({
      nodePath: toNorm,
      opType: 'move',
      payload: { fromPath: fromNorm, toPath: toNorm },
      createdAt: now,
    });
    eventBus.emit('fs:changed', { path: toNorm, op: 'move' });
  },

  async copy(fromPath: string, toPath: string): Promise<VFSNode> {
    await this.init();
    const source = await this.readFile(fromPath);
    return this.writeFile(toPath, source.contentText, source.mimeType);
  },

  async search(query: string): Promise<VFSNode[]> {
    await this.init();
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const all = await db.fsNodes.toArray();
    return all.filter(
      (n) =>
        !n.isDeleted &&
        (n.name.toLowerCase().includes(q) ||
          n.path.toLowerCase().includes(q) ||
          (n.nodeType === 'file' && n.contentText.toLowerCase().includes(q))),
    );
  },

  async exportZip(dirPath = '/home/user'): Promise<Blob> {
    await this.init();
    const norm = normalizePath(dirPath);
    const all = await db.fsNodes.toArray();
    const zip = new JSZip();
    for (const node of all) {
      if (node.isDeleted || node.nodeType !== 'file') continue;
      if (norm === '/' || node.path.startsWith(norm + '/') || node.path === norm) {
        const rel = node.path.replace(/^\/+/, '');
        zip.file(rel, node.contentText);
      }
    }
    return zip.generateAsync({ type: 'blob' });
  },

  async getStats(): Promise<{ totalFiles: number; totalDirs: number; totalBytes: number }> {
    await this.init();
    const all = await db.fsNodes.toArray();
    const active = all.filter((n) => !n.isDeleted);
    return {
      totalFiles: active.filter((n) => n.nodeType === 'file').length,
      totalDirs: active.filter((n) => n.nodeType === 'dir').length,
      totalBytes: active.reduce((acc, n) => acc + n.sizeBytes, 0),
    };
  },
};
