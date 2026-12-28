/**
 * Native Local Folder Mount wrapper around the Chrome File System Access API.
 * Allows WebOS File Manager & Text Editor to read/write real local PC folders.
 */

export interface MountedEntry {
  key: string;
  name: string;
  kind: 'file' | 'directory';
  sizeBytes: number;
  handle: FileSystemFileHandle | FileSystemDirectoryHandle;
}

interface DirectoryPickerWindow extends Window {
  showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
}

interface IterableDirectoryHandle extends FileSystemDirectoryHandle {
  values(): AsyncIterable<FileSystemFileHandle | FileSystemDirectoryHandle>;
}

export function isLocalMountSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as DirectoryPickerWindow).showDirectoryPicker === 'function';
}

export async function pickLocalDirectory(): Promise<FileSystemDirectoryHandle> {
  const picker = (window as DirectoryPickerWindow).showDirectoryPicker;
  if (!picker) {
    throw new Error('File System Access API is not supported in this browser. Use Chrome or Edge.');
  }
  return picker({ mode: 'readwrite' });
}

export async function listMountedDirectory(dirHandle: FileSystemDirectoryHandle, prefix = ''): Promise<MountedEntry[]> {
  const entries: MountedEntry[] = [];
  const iterable = dirHandle as IterableDirectoryHandle;
  for await (const handle of iterable.values()) {
    const key = prefix ? `${prefix}/${handle.name}` : handle.name;
    let sizeBytes = 0;
    if (handle.kind === 'file') {
      try {
        const file = await (handle as FileSystemFileHandle).getFile();
        sizeBytes = file.size;
      } catch {
        sizeBytes = 0;
      }
    }
    entries.push({
      key,
      name: handle.name,
      kind: handle.kind,
      sizeBytes,
      handle,
    });
  }
  return entries.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'directory' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

export async function readMountedFile(handle: FileSystemFileHandle): Promise<string> {
  const file = await handle.getFile();
  return file.text();
}

export async function writeMountedFile(handle: FileSystemFileHandle, content: string): Promise<void> {
  const writable = await handle.createWritable();
  await writable.write(content);
  await writable.close();
}

export async function createMountedFile(
  dirHandle: FileSystemDirectoryHandle,
  name: string,
  content: string,
): Promise<FileSystemFileHandle> {
  const fileHandle = await dirHandle.getFileHandle(name, { create: true });
  await writeMountedFile(fileHandle, content);
  return fileHandle;
}
