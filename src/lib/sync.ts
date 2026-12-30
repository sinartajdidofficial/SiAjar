import type { AppData, Settings } from "./types";
import { RECORD_TABLES, type RecordTable } from "./store";
import { supabase } from "./supabase";

/* ------------------------------------------------------------------ *
 *  Sinkronisasi dua arah dengan Supabase (PostgreSQL)
 *
 *  Data tetap disimpan di HP (localStorage) dan aplikasi tetap jalan
 *  tanpa internet. Setiap perubahan sudah diberi penanda waktu
 *  (`updatedAt`) dan setiap penghapusan dicatat sebagai tombstone
 *  (lihat `stampChanges` di store.tsx). Saat perangkat online:
 *    1. perubahan lokal dikirim ke tabel `siajar_records` di Supabase,
 *    2. perubahan dari perangkat lain diambil dan digabungkan ke data HP.
 * ------------------------------------------------------------------ */

export const REMOTE_TABLE = "siajar_records";
const SETTINGS_ROW_ID = "app";
const CHUNK_ROWS = 120;
const CHUNK_CHARS = 400_000;
const PAGE_SIZE = 1000;

export interface RemoteRow {
  table_name: string;
  record_id: string;
  data: unknown;
  deleted: boolean;
  updated_at: string;
}

export interface PendingRow {
  table_name: string;
  record_id: string;
  data: unknown;
  deleted: boolean;
}

export interface SyncMeta {
  /** waktu (jam perangkat) saat sinkron terakhir dimulai — acuan perubahan baru */
  lastSyncAt?: number;
  /** waktu server (ISO) baris terakhir yang sudah diambil */
  lastServerAt?: string;
  /** waktu (jam perangkat) sinkron terakhir berhasil */
  lastSuccessAt?: number;
}

export interface SyncResult {
  data: AppData;
  meta: SyncMeta;
  /** true bila data lokal berubah karena penggabungan / pembersihan */
  changed: boolean;
  pushed: number;
  pulled: number;
}

/* ---------------- penyimpanan meta sinkronisasi di HP ---------------- */

const META_KEY = "siajar.sync.v1";

type MetaMap = Record<string, SyncMeta>;

function readMetaMap(): MetaMap {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as MetaMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeMetaMap(map: MetaMap): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(map));
  } catch {
    /* penyimpanan penuh — abaikan */
  }
}

export function getSyncMeta(userId: string): SyncMeta {
  return readMetaMap()[userId] ?? {};
}

export function saveSyncMeta(userId: string, meta: SyncMeta): void {
  const map = readMetaMap();
  map[userId] = meta;
  writeMetaMap(map);
}

/* ---------------- perubahan lokal yang belum terkirim ---------------- */

function isDirtySince(since: number | undefined, at: number | undefined): boolean {
  return since === undefined || (at ?? 0) > since;
}

/** Semua perubahan lokal yang belum terkirim ke database online */
export function pendingRowsOf(data: AppData, meta: SyncMeta): PendingRow[] {
  const since = meta.lastSyncAt;
  const rows: PendingRow[] = [];

  if (isDirtySince(since, data.settings.updatedAt)) {
    rows.push({
      table_name: "settings",
      record_id: SETTINGS_ROW_ID,
      data: data.settings,
      deleted: false,
    });
  }
  for (const table of RECORD_TABLES) {
    for (const rec of data[table] as Array<{ id: string; updatedAt?: number }>) {
      if (isDirtySince(since, rec.updatedAt)) {
        rows.push({ table_name: table, record_id: rec.id, data: rec, deleted: false });
      }
    }
  }
  for (const t of data.tombstones) {
    if (isDirtySince(since, t.at)) {
      rows.push({ table_name: t.table, record_id: t.id, data: null, deleted: true });
    }
  }
  return rows;
}

/** Jumlah perubahan yang menunggu dikirim (untuk ditampilkan di menu) */
export function pendingCountOf(data: AppData, meta: SyncMeta): number {
  const since = meta.lastSyncAt;
  let count = 0;
  if (isDirtySince(since, data.settings.updatedAt)) count++;
  for (const table of RECORD_TABLES) {
    for (const rec of data[table] as Array<{ updatedAt?: number }>) {
      if (isDirtySince(since, rec.updatedAt)) count++;
    }
  }
  for (const t of data.tombstones) {
    if (isDirtySince(since, t.at)) count++;
  }
  return count;
}

/* ---------------- pengiriman ke Supabase ---------------- */

function chunksBySize(rows: PendingRow[]): PendingRow[][] {
  const chunks: PendingRow[][] = [];
  let current: PendingRow[] = [];
  let size = 0;
  for (const row of rows) {
    const rowSize = JSON.stringify(row.data ?? null).length + 200;
    if (current.length >= CHUNK_ROWS || (current.length > 0 && size + rowSize > CHUNK_CHARS)) {
      chunks.push(current);
      current = [];
      size = 0;
    }
    current.push(row);
    size += rowSize;
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

async function pushRows(userId: string, rows: PendingRow[]): Promise<string | null> {
  if (!supabase || rows.length === 0) return null;
  let latest: string | null = null;
  for (const chunk of chunksBySize(rows)) {
    const payload = chunk.map((r) => ({
      user_id: userId,
      table_name: r.table_name,
      record_id: r.record_id,
      data: r.data,
      deleted: r.deleted,
    }));
    const { data, error } = await supabase
      .from(REMOTE_TABLE)
      .upsert(payload, { onConflict: "user_id,table_name,record_id" })
      .select("updated_at");
    if (error) throw error;
    for (const row of (data ?? []) as Array<{ updated_at: string }>) {
      if (!latest || row.updated_at > latest) latest = row.updated_at;
    }
  }
  return latest;
}

async function fetchRows(userId: string, sinceIso?: string): Promise<RemoteRow[]> {
  if (!supabase) return [];
  const all: RemoteRow[] = [];
  for (let page = 0; page < 500; page++) {
    const from = page * PAGE_SIZE;
    let query = supabase
      .from(REMOTE_TABLE)
      .select("table_name,record_id,data,deleted,updated_at")
      .eq("user_id", userId);
    if (sinceIso) query = query.gt("updated_at", sinceIso);
    const { data, error } = await query
      .order("updated_at", { ascending: true })
      .order("table_name", { ascending: true })
      .order("record_id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const rows = (data ?? []) as RemoteRow[];
    all.push(...rows);
    if (rows.length < PAGE_SIZE) break;
  }
  return all;
}

/* ---------------- penggabungan data dari server ke HP ---------------- */

function withoutUpdatedAt(value: unknown): string {
  if (!value || typeof value !== "object") return JSON.stringify(value);
  const copy: Record<string, unknown> = { ...(value as Record<string, unknown>) };
  delete copy.updatedAt;
  return JSON.stringify(copy);
}

function cloneData(data: AppData): AppData {
  return typeof structuredClone === "function"
    ? structuredClone(data)
    : (JSON.parse(JSON.stringify(data)) as AppData);
}

/**
 * Gabungkan baris dari database online ke data lokal.
 * `stamp` dipakai sebagai `updatedAt` pengganti agar data hasil unduhan
 * tidak dianggap perubahan baru yang perlu dikirim ulang.
 */
export function applyRemoteRows(
  data: AppData,
  rows: RemoteRow[],
  stamp: number,
): { data: AppData; applied: number } {
  const next = cloneData(data);
  let applied = 0;

  for (const row of rows) {
    if (row.table_name === "settings") {
      if (row.deleted) continue;
      const incoming = row.data as Settings | null;
      if (!incoming || typeof incoming !== "object") continue;
      if (withoutUpdatedAt(next.settings) === withoutUpdatedAt(incoming)) continue;
      next.settings = { ...incoming, updatedAt: stamp };
      applied++;
      continue;
    }

    if (!RECORD_TABLES.includes(row.table_name as RecordTable)) continue;
    const table = row.table_name as RecordTable;
    const list = next[table] as Array<{ id: string; updatedAt?: number }>;
    const idx = list.findIndex((r) => r.id === row.record_id);

    if (row.deleted) {
      if (idx >= 0) {
        list.splice(idx, 1);
        applied++;
      }
      next.tombstones = next.tombstones.filter(
        (t) => !(t.table === table && t.id === row.record_id),
      );
      continue;
    }

    const incoming = row.data as { id: string } | null;
    if (!incoming || typeof incoming !== "object") continue;
    if (idx >= 0 && withoutUpdatedAt(list[idx]) === withoutUpdatedAt(incoming)) continue;

    const record = { ...incoming, id: row.record_id, updatedAt: stamp };
    if (idx >= 0) list[idx] = record;
    else list.push(record);
    next.tombstones = next.tombstones.filter(
      (t) => !(t.table === table && t.id === row.record_id),
    );
    applied++;
  }

  return { data: next, applied };
}

/* ---------------- proses sinkronisasi lengkap ---------------- */

export async function syncWithSupabase(
  userId: string,
  data: AppData,
  meta: SyncMeta,
): Promise<SyncResult> {
  if (!supabase) throw new Error("Supabase belum diatur");

  const stamp = Date.now();
  const first = meta.lastSyncAt === undefined;
  let next = data;
  let changed = false;
  let pulled = 0;
  let pushed = 0;
  let serverAt = meta.lastServerAt;

  const advanceServerAt = (iso?: string | null) => {
    if (!iso) return;
    if (!serverAt || iso > serverAt) serverAt = iso;
  };

  if (first) {
    // Sinkron pertama akun ini: ambil seluruh data yang ada di server,
    // gabungkan (data server yang menang bila id sama), lalu unggah sisanya.
    const remote = await fetchRows(userId);
    if (remote.length > 0) {
      const merged = applyRemoteRows(next, remote, stamp);
      if (merged.applied > 0) {
        next = merged.data;
        changed = true;
      }
      pulled = merged.applied;
      for (const row of remote) advanceServerAt(row.updated_at);
    }
  }

  // Kirim perubahan lokal (pada sinkron pertama: seluruh data lokal)
  const pending = pendingRowsOf(next, {
    ...meta,
    lastSyncAt: first ? undefined : meta.lastSyncAt,
  });
  if (pending.length > 0) {
    const pushedIso = await pushRows(userId, pending);
    advanceServerAt(pushedIso);
    pushed = pending.length;
    // tombstone yang sudah terkirim tidak perlu disimpan lagi
    const remaining = next.tombstones.filter((t) => !isDirtySince(first ? undefined : meta.lastSyncAt, t.at));
    if (remaining.length !== next.tombstones.length) {
      next = { ...next, tombstones: remaining };
      changed = true;
    }
  }

  if (!first) {
    // Ambil perubahan dari perangkat lain sejak pengambilan terakhir
    const remote = await fetchRows(userId, serverAt);
    if (remote.length > 0) {
      const merged = applyRemoteRows(next, remote, stamp);
      if (merged.applied > 0) {
        next = merged.data;
        changed = true;
      }
      pulled += merged.applied;
      for (const row of remote) advanceServerAt(row.updated_at);
    }
  }

  const nextMeta: SyncMeta = {
    lastSyncAt: stamp,
    lastServerAt: serverAt,
    lastSuccessAt: Date.now(),
  };

  return { data: next, meta: nextMeta, changed, pushed, pulled };
}
