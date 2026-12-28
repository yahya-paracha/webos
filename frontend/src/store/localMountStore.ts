import { create } from 'zustand';
import {
  createMountedFile,
  listMountedDirectory,
  pickLocalDirectory,
  readMountedFile,
  writeMountedFile,
  type MountedEntry,
} from '@/kernel/localMount';

interface LocalMountState {
  rootHandle: FileSystemDirectoryHandle | null;
  rootName: string | null;
  entries: MountedEntry[];
  fileHandles: Record<string, FileSystemFileHandle>;
  mountFolder: () => Promise<string>;
  unmountFolder: () => void;
  refreshEntries: () => Promise<void>;
  readFileByKey: (key: string) => Promise<string>;
  writeFileByKey: (key: string, content: string) => Promise<void>;
  createFile: (name: string, content: string) => Promise<MountedEntry>;
}

export const useLocalMountStore = create<LocalMountState>((set, get) => ({
  rootHandle: null,
  rootName: null,
  entries: [],
  fileHandles: {},

  mountFolder: async () => {
    const handle = await pickLocalDirectory();
    const entries = await listMountedDirectory(handle);
    const fileHandles: Record<string, FileSystemFileHandle> = {};
    for (const entry of entries) {
      if (entry.kind === 'file') {
        fileHandles[entry.key] = entry.handle as FileSystemFileHandle;
      }
    }
    set({ rootHandle: handle, rootName: handle.name, entries, fileHandles });
    return handle.name;
  },

  unmountFolder: () => {
    set({ rootHandle: null, rootName: null, entries: [], fileHandles: {} });
  },

  refreshEntries: async () => {
    const { rootHandle } = get();
    if (!rootHandle) return;
    const entries = await listMountedDirectory(rootHandle);
    const fileHandles: Record<string, FileSystemFileHandle> = {};
    for (const entry of entries) {
      if (entry.kind === 'file') {
        fileHandles[entry.key] = entry.handle as FileSystemFileHandle;
      }
    }
    set({ entries, fileHandles });
  },

  readFileByKey: async (key) => {
    const handle = get().fileHandles[key];
    if (!handle) throw new Error(`Mounted file not found: ${key}`);
    return readMountedFile(handle);
  },

  writeFileByKey: async (key, content) => {
    const handle = get().fileHandles[key];
    if (!handle) throw new Error(`Mounted file not found: ${key}`);
    await writeMountedFile(handle, content);
    await get().refreshEntries();
  },

  createFile: async (name, content) => {
    const { rootHandle } = get();
    if (!rootHandle) throw new Error('No local folder is mounted');
    const handle = await createMountedFile(rootHandle, name, content);
    await get().refreshEntries();
    return { key: name, name, kind: 'file', sizeBytes: new Blob([content]).size, handle };
  },
}));
