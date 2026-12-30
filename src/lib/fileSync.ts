import type { AppData } from "./types";

export interface FileHandleLike {
  name: string;
  kind: string;
  createWritable(): Promise<{ write(data: string): Promise<void>; close(): Promise<void> }>;
  getFile(): Promise<File>;
  queryPermission?(descriptor: { mode: "read" | "readwrite" }): Promise<PermissionState>;
  requestPermission?(descriptor: { mode: "read" | "readwrite" }): Promise<PermissionState>;
}

interface PickerTypes {
  description?: string;
  accept: Record<string, string[]>;
}

type PickerWindow = Window & {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: PickerTypes[];
  }) => Promise<FileHandleLike>;
  showOpenFilePicker?: (options?: { multiple?: boolean; types?: PickerTypes[] }) => Promise<FileHandleLike[]>;
};

const FILE_TYPES: PickerTypes[] = [
  { description: "Berkas data SiAjar", accept: { "application/json": [".json"] } },
];

/** Chrome Android / desktop mendukung; Safari iPhone belum */
export function fileSyncSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as PickerWindow;
  return typeof w.showSaveFilePicker === "function" && typeof w.showOpenFilePicker === "function";
}

export async function pickNewFile(): Promise<FileHandleLike> {
  const w = window as PickerWindow;
  if (!w.showSaveFilePicker) throw new Error("unsupported");
  return w.showSaveFilePicker({ suggestedName: "siajar-data.json", types: FILE_TYPES });
}

export async function pickExistingFile(): Promise<FileHandleLike> {
  const w = window as PickerWindow;
  if (!w.showOpenFilePicker) throw new Error("unsupported");
  const [handle] = await w.showOpenFilePicker({ multiple: false, types: FILE_TYPES });
  if (!handle) throw new Error("cancelled");
  return handle;
}

export async function writeHandle(handle: FileHandleLike, data: AppData): Promise<void> {
  const writable = await handle.createWritable();
  await writable.write(JSON.stringify(data));
  await writable.close();
}

export async function readHandle(handle: FileHandleLike): Promise<unknown | null> {
  try {
    const file = await handle.getFile();
    const text = await file.text();
    if (!text.trim()) return null;
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export async function hasPermission(handle: FileHandleLike): Promise<boolean> {
  if (!handle.queryPermission) return true;
  try {
    return (await handle.queryPermission({ mode: "readwrite" })) === "granted";
  } catch {
    return false;
  }
}

export async function requestPermission(handle: FileHandleLike): Promise<boolean> {
  if (!handle.requestPermission) return true;
  try {
    return (await handle.requestPermission({ mode: "readwrite" })) === "granted";
  } catch {
    return false;
  }
}

/* ---- handle disimpan di IndexedDB agar berkas bisa disambungkan lagi ---- */

const DB_NAME = "guruku-fs";
const STORE_NAME = "handles";
const KEY = "data-file";

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function storeHandle(handle: FileHandleLike | null): Promise<void> {
  try {
    const db = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      if (handle) store.put(handle, KEY);
      else store.delete(KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    /* pengingat berkas gagal disimpan — tidak fatal */
  }
}

export async function loadStoredHandle(): Promise<FileHandleLike | null> {
  try {
    const db = await openIdb();
    const handle = await new Promise<FileHandleLike | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(KEY);
      req.onsuccess = () => resolve((req.result as FileHandleLike | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return handle;
  } catch {
    return null;
  }
}
