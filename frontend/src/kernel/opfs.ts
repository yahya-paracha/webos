/**
 * Origin Private File System (OPFS) helper for storing large binary blobs
 * (paintings, audio, uploaded files) outside of IndexedDB/localStorage quotas.
 */

const BLOB_DIR = 'webos-blobs';

export function isOpfsSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.storage !== 'undefined' &&
    typeof navigator.storage.getDirectory === 'function'
  );
}

async function getBlobDirectory(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle(BLOB_DIR, { create: true });
}

function sanitizeKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export async function writeBinaryBlob(key: string, data: Blob | ArrayBuffer | Uint8Array): Promise<boolean> {
  if (!isOpfsSupported()) return false;
  try {
    const dir = await getBlobDirectory();
    const fileHandle = await dir.getFileHandle(sanitizeKey(key), { create: true });
    const writable = await fileHandle.createWritable();
    const bytes = data instanceof Blob ? data : data instanceof ArrayBuffer ? data : new Uint8Array(data);
    await writable.write(bytes);
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

export async function readBinaryBlob(key: string): Promise<Blob | null> {
  if (!isOpfsSupported()) return null;
  try {
    const dir = await getBlobDirectory();
    const fileHandle = await dir.getFileHandle(sanitizeKey(key));
    return await fileHandle.getFile();
  } catch {
    return null;
  }
}

export async function deleteBinaryBlob(key: string): Promise<boolean> {
  if (!isOpfsSupported()) return false;
  try {
    const dir = await getBlobDirectory();
    await dir.removeEntry(sanitizeKey(key));
    return true;
  } catch {
    return false;
  }
}
