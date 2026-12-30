import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AppData, Tombstone } from "./types";
import { emptyData } from "./seed";
import {
  fileSyncSupported,
  hasPermission,
  loadStoredHandle,
  pickExistingFile,
  pickNewFile,
  readHandle,
  requestPermission,
  storeHandle,
  writeHandle,
  type FileHandleLike,
} from "./fileSync";

const STORAGE_KEY = "siajar.data.v1";
const LEGACY_STORAGE_KEY = "guruku.data.v1";

function normalize(raw: unknown): AppData {
  const base = emptyData();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<AppData>;
  return {
    version: 1,
    settings: { ...base.settings, ...(r.settings ?? {}) },
    classes: Array.isArray(r.classes) ? r.classes : [],
    students: Array.isArray(r.students) ? r.students : [],
    schedules: Array.isArray(r.schedules) ? r.schedules : [],
    journals: Array.isArray(r.journals) ? r.journals : [],
    attendance: Array.isArray(r.attendance) ? r.attendance : [],
    assessments: Array.isArray(r.assessments) ? r.assessments : [],
    grades: Array.isArray(r.grades) ? r.grades : [],
    remedialPlans: Array.isArray(r.remedialPlans) ? r.remedialPlans : [],
    calendarEvents: Array.isArray(r.calendarEvents) ? r.calendarEvents : [],
    programItems: Array.isArray(r.programItems) ? r.programItems : [],
    lessonPlans: Array.isArray(r.lessonPlans) ? r.lessonPlans : [],
    archives: Array.isArray(r.archives) ? r.archives : [],
    tombstones: Array.isArray(r.tombstones) ? r.tombstones : [],
  };
}

function loadData(): AppData {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return emptyData();
    return normalize(JSON.parse(raw));
  } catch {
    return emptyData();
  }
}

function isEmptyData(d: AppData): boolean {
  return (
    d.classes.length === 0 &&
    d.students.length === 0 &&
    d.schedules.length === 0 &&
    d.journals.length === 0 &&
    d.attendance.length === 0 &&
    d.assessments.length === 0 &&
    d.grades.length === 0 &&
    d.programItems.length === 0 &&
    d.lessonPlans.length === 0 &&
    d.calendarEvents.length === 0
  );
}

/** Kumpulan data ber-id yang ikut disinkronkan ke database online */
export const RECORD_TABLES = [
  "classes",
  "students",
  "schedules",
  "journals",
  "attendance",
  "assessments",
  "grades",
  "remedialPlans",
  "calendarEvents",
  "programItems",
  "lessonPlans",
  "archives",
] as const;

export type RecordTable = (typeof RECORD_TABLES)[number];

/** Penanda hapus disimpan maksimal 60 hari agar tidak menumpuk */
const TOMBSTONE_TTL = 60 * 24 * 60 * 60 * 1000;

type SyncRecord = { id: string; updatedAt?: number };

/**
 * Memberi penanda sinkronisasi:
 * - `updatedAt` pada data yang baru ditambah atau diubah,
 * - catatan penghapusan (tombstone) untuk data yang dihapus,
 * supaya perubahan itu bisa dikirim ke database online saat perangkat online.
 */
export function stampChanges(prev: AppData, next: AppData, now: number): AppData {
  const tombstones: Tombstone[] = (next.tombstones ?? []).filter(
    (t) => now - t.at < TOMBSTONE_TTL,
  );

  const addTombstone = (table: string, id: string) => {
    if (!tombstones.some((t) => t.table === table && t.id === id)) {
      tombstones.push({ table, id, at: now });
    }
  };

  const clearTombstone = (table: string, id: string) => {
    if (tombstones.length === 0) return;
    for (let i = tombstones.length - 1; i >= 0; i--) {
      if (tombstones[i].table === table && tombstones[i].id === id) tombstones.splice(i, 1);
    }
  };

  for (const table of RECORD_TABLES) {
    const prevList = prev[table] as SyncRecord[];
    const nextList = next[table] as SyncRecord[];
    const prevById = new Map(prevList.map((r) => [r.id, r]));
    const nextIds = new Set(nextList.map((r) => r.id));

    for (const rec of nextList) {
      clearTombstone(table, rec.id);
      const before = prevById.get(rec.id);
      if (!before || JSON.stringify(before) !== JSON.stringify(rec)) {
        rec.updatedAt = now;
      }
    }
    for (const rec of prevList) {
      if (!nextIds.has(rec.id)) addTombstone(table, rec.id);
    }
  }

  if (JSON.stringify(prev.settings) !== JSON.stringify(next.settings)) {
    next.settings.updatedAt = now;
  }

  next.tombstones = tombstones;
  return next;
}

export type FileSyncStatus =
  | "unsupported"
  | "disconnected"
  | "connected"
  | "needs-permission"
  | "error";

interface StoreValue {
  data: AppData;
  update: (recipe: (draft: AppData) => void) => void;
  replaceAll: (next: AppData) => void;
  resetAll: () => void;
  /** Terapkan data hasil penggabungan dari database online (tanpa memberi penanda baru) */
  adopt: (next: AppData) => void;
  savedAt: number;
  saveError: string | null;
  file: {
    supported: boolean;
    status: FileSyncStatus;
    name: string | null;
    lastSync: number | null;
    error: string | null;
    connectNew: () => Promise<void>;
    connectExisting: () => Promise<void>;
    resume: () => Promise<void>;
    disconnect: () => Promise<void>;
  };
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => loadData());
  const [savedAt, setSavedAt] = useState<number>(() => Date.now());
  const [saveError, setSaveError] = useState<string | null>(null);
  const first = useRef(true);

  const dataRef = useRef(data);
  dataRef.current = data;

  const [fileStatus, setFileStatus] = useState<FileSyncStatus>(() =>
    fileSyncSupported() ? "disconnected" : "unsupported",
  );
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileLastSync, setFileLastSync] = useState<number | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileHandleRef = useRef<FileHandleLike | null>(null);
  const fileStatusRef = useRef<FileSyncStatus>(fileStatus);
  fileStatusRef.current = fileStatus;
  const writeTimer = useRef<number | null>(null);

  const writeNow = useCallback(async (handle: FileHandleLike, payload: AppData) => {
    try {
      await writeHandle(handle, payload);
      setFileLastSync(Date.now());
      setFileError(null);
    } catch {
      setFileStatus("error");
      setFileError(
 "Berkas data tidak dapat ditulis. Mungkin dipindah atau dihapus — sambungkan ulang berkasnya.",
      );
    }
  }, []);

  /** Cocokkan isi berkas dengan data lokal, lalu tulis yang terbaru ke berkas */
  const reconcile = useCallback(
    async (handle: FileHandleLike) => {
      const current = dataRef.current;
      const raw = await readHandle(handle);
      let next = current;

      if (raw && isEmptyData(current)) {
        const parsed = normalize(raw);
        if (!isEmptyData(parsed)) next = parsed;
      }

      if (next !== current) setData(next);
      await writeNow(handle, next);
      setFileStatus("connected");
    },
    [writeNow],
  );

  // Simpan ke localStorage + berkas setiap ada perubahan
  useEffect(() => {
    if (first.current) {
      first.current = false;
      // data dari versi lama (kunci "guruku.data.v1") dipindahkan ke kunci baru
      try {
        if (!localStorage.getItem(STORAGE_KEY)) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        }
      } catch {
        /* penyimpanan penuh — akan dicoba lagi saat ada perubahan */
      }
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      setSaveError(null);
      setSavedAt(Date.now());
    } catch {
      setSaveError("Penyimpanan perangkat penuh. Coba hapus data lama atau unduh cadangan.");
    }

    const handle = fileHandleRef.current;
    if (handle && fileStatusRef.current === "connected") {
      if (writeTimer.current) window.clearTimeout(writeTimer.current);
      writeTimer.current = window.setTimeout(() => {
        void writeNow(handle, data);
      }, 800);
    }
  }, [data, writeNow]);

  // Sambungkan lagi berkas yang pernah dipilih
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await loadStoredHandle();
      if (!saved || cancelled) return;
      fileHandleRef.current = saved;
      setFileName(saved.name);
      const allowed = await hasPermission(saved);
      if (cancelled) return;
      if (!allowed) {
        setFileStatus("needs-permission");
        return;
      }
      try {
        await reconcile(saved);
      } catch {
        setFileStatus("error");
        setFileError("Berkas data tidak dapat dibaca. Sambungkan ulang berkasnya.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reconcile]);

  const connectNew = useCallback(async () => {
    try {
      const handle = await pickNewFile();
      fileHandleRef.current = handle;
      setFileName(handle.name);
      await storeHandle(handle);
      await writeHandle(handle, dataRef.current);
      setFileStatus("connected");
      setFileLastSync(Date.now());
      setFileError(null);
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      setFileError("Gagal membuat berkas data di folder yang dipilih.");
    }
  }, []);

  const connectExisting = useCallback(async () => {
    try {
      const handle = await pickExistingFile();
      fileHandleRef.current = handle;
      setFileName(handle.name);
      await storeHandle(handle);
      await reconcile(handle);
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      setFileError("Gagal membuka berkas data. Pastikan berkas berformat .json dari SiAjar.");
    }
  }, [reconcile]);

  const resume = useCallback(async () => {
    const handle = fileHandleRef.current;
    if (!handle) {
      setFileStatus("disconnected");
      return;
    }
    const allowed = await requestPermission(handle);
    if (!allowed) {
      setFileError("Izin akses berkas ditolak. Coba sambungkan lagi.");
      return;
    }
    try {
      await reconcile(handle);
      setFileError(null);
    } catch {
      setFileStatus("error");
      setFileError("Berkas data tidak dapat dibaca. Sambungkan ulang berkasnya.");
    }
  }, [reconcile]);

  const disconnect = useCallback(async () => {
    fileHandleRef.current = null;
    setFileName(null);
    await storeHandle(null);
    setFileStatus("disconnected");
    setFileLastSync(null);
    setFileError(null);
  }, []);

  const adopt = useCallback((next: AppData) => setData(normalize(next)), []);

  const value: StoreValue = {
    data,
    savedAt,
    saveError,
    update: (recipe) =>
      setData((prev) => {
        const draft: AppData =
          typeof structuredClone === "function"
            ? structuredClone(prev)
            : (JSON.parse(JSON.stringify(prev)) as AppData);
        recipe(draft);
        return stampChanges(prev, draft, Date.now());
      }),
    replaceAll: (next) => setData((prev) => stampChanges(prev, normalize(next), Date.now())),
    resetAll: () => setData((prev) => stampChanges(prev, emptyData(), Date.now())),
    adopt,
    file: {
      supported: fileStatus !== "unsupported",
      status: fileStatus,
      name: fileName,
      lastSync: fileLastSync,
      error: fileError,
      connectNew,
      connectExisting,
      resume,
      disconnect,
    },
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
