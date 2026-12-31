import type { AppData, Settings } from "./types";
import { RECORD_TABLES, type RecordTable } from "./store";
import { supabase } from "./supabase";

/* ------------------------------------------------------------------ *
 *  Sinkronisasi dua arah dengan Supabase (PostgreSQL)
 *
 *  Skema hemat baris: 1 akun = 13 baris di tabel `siajar_docs`
 *  (12 kumpulan data + 1 pengaturan). Setiap baris memuat seluruh data
 *  kumpulannya (array JSON) beserta penanda hapusnya, sehingga jumlah
 *  baris di database tidak bertambah walau data bertambah banyak.
 *
 *  Data tetap disimpan di HP (localStorage) dan aplikasi tetap jalan
 *  tanpa internet. Saat perangkat online:
 *    1. dokumen yang berubah di database diambil lalu digabungkan,
 *    2. dokumen yang isinya berbeda dari database dikirim ulang.
 *
 *  Penggabungan memakai aturan "yang penandanya paling baru menang"
 *  (per data), dan penghapusan memakai penanda tombstone. Aturannya
 *  sama di semua perangkat sehingga hasil akhirnya selalu sama.
 * ------------------------------------------------------------------ */

export const REMOTE_TABLE = "siajar_docs";
const SETTINGS_DOC = "settings";

/** 13 dokumen per akun: pengaturan + 12 kumpulan data */
export const DOC_TABLES = [SETTINGS_DOC, ...RECORD_TABLES] as const;

export interface RemoteDoc {
  table_name: string;
  data: unknown;
  tombstones: unknown;
  updated_at: string;
}

export interface TombstoneMark {
  id: string;
  at: number;
}

export interface LocalDoc {
  /** array data (atau objek pengaturan untuk "settings") — sudah diurutkan */
  data: unknown;
  tombstones: TombstoneMark[];
}

export interface SyncMeta {
  /** waktu (jam perangkat) sinkron terakhir */
  lastSyncAt?: number;
  /** waktu server (ISO) baris terakhir yang sudah diambil */
  lastServerAt?: string;
  /** waktu (jam perangkat) sinkron terakhir berhasil */
  lastSuccessAt?: number;
  /** sidik isi tiap dokumen yang sudah sama dengan isi database */
  hashes?: Record<string, string>;
}

export interface SyncResult {
  data: AppData;
  meta: SyncMeta;
  /** true bila data lokal berubah karena penggabungan */
  changed: boolean;
  /** jumlah dokumen yang dikirim ke database */
  pushed: number;
  /** jumlah dokumen yang diambil dari database */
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

/* ---------------- hitungan perubahan untuk ditampilkan ---------------- */

function isDirtySince(since: number | undefined, at: number | undefined): boolean {
  return since === undefined || (at ?? 0) > since;
}

/** Jumlah perubahan lokal yang belum terkirim (untuk ditampilkan di menu) */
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

/* ---------------- bentuk dokumen & sidik isinya ---------------- */

/** String JSON dengan kunci objek terurut — supaya isi yang sama selalu
 *  menghasilkan teks yang sama, walau urutan kuncinya berbeda (jsonb
 *  di PostgreSQL tidak menyimpan urutan kunci). */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + stableStringify(obj[k])).join(",") + "}";
}

/** Sidik (hash) 64-bit dari sebuah teks — cukup untuk mendeteksi perubahan */
function hashString(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (
    (h2 >>> 0).toString(16).padStart(8, "0") +
    (h1 >>> 0).toString(16).padStart(8, "0") +
    ":" +
    text.length.toString(36)
  );
}

function byId(a: { id: string }, b: { id: string }): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Bentuk baku sebuah dokumen: data terurut menurut id, tombstone terurut */
function normalizeDoc(table: string, data: unknown, tombstones: unknown): LocalDoc {
  if (table === SETTINGS_DOC) {
    const obj =
      data && typeof data === "object" && !Array.isArray(data) ? (data as Settings) : ({} as Settings);
    return { data: obj, tombstones: [] };
  }
  const items = (Array.isArray(data) ? data : []) as Array<{ id?: unknown }>;
  const sortedItems = items
    .filter((r) => r && typeof (r as { id?: unknown }).id === "string")
    .map((r) => r as { id: string })
    .sort(byId);

  const marks = (Array.isArray(tombstones) ? tombstones : []) as Array<{ id?: unknown; at?: unknown }>;
  const sortedMarks: TombstoneMark[] = marks
    .filter((t) => t && typeof t.id === "string")
    .map((t) => ({ id: String(t.id), at: Number(t.at) || 0 }))
    .sort((a, b) => byId(a, b) || a.at - b.at);

  return { data: sortedItems, tombstones: sortedMarks };
}

/** Dokumen milik data lokal untuk satu tabel */
export function localDocOf(data: AppData, table: string): LocalDoc {
  if (table === SETTINGS_DOC) return { data: data.settings, tombstones: [] };
  const items = (data[table as RecordTable] ?? []) as unknown[];
  const marks = data.tombstones.filter((t) => t.table === table).map((t) => ({ id: t.id, at: t.at }));
  return normalizeDoc(table, items, marks);
}

function hashDoc(doc: LocalDoc): string {
  return hashString(stableStringify({ data: doc.data, tombstones: doc.tombstones }));
}

function isKnownDoc(table: string): boolean {
  return (DOC_TABLES as readonly string[]).includes(table);
}

function cloneData(data: AppData): AppData {
  return typeof structuredClone === "function"
    ? structuredClone(data)
    : (JSON.parse(JSON.stringify(data)) as AppData);
}

/* ---------------- penggabungan dokumen dari server ---------------- */

type Candidate = {
  time: number;
  kind: "record" | "tomb";
  json: string;
  at?: number;
  record?: { id: string; updatedAt?: number };
};

/** Apakah calon `a` mengalahkan calon `b`? Aturannya harus sama di semua
 *  perangkat agar hasil penggabungan selalu konvergen. */
function beats(a: Candidate, b: Candidate): boolean {
  if (a.time !== b.time) return a.time > b.time;
  if (a.kind !== b.kind) return a.kind === "tomb"; // penghapusan menang bila seri
  if (a.kind === "record") return a.json > b.json;
  return false;
}

/** Gabungkan satu dokumen dari database ke data lokal (mengubah `target`) */
function mergeDoc(target: AppData, table: string, remote: LocalDoc): void {
  if (table === SETTINGS_DOC) {
    const remoteSettings = remote.data as Settings | null;
    if (!remoteSettings || typeof remoteSettings !== "object") return;
    const localSettings = target.settings;
    const lt = localSettings.updatedAt ?? 0;
    const rt = remoteSettings.updatedAt ?? 0;
    const remoteWins =
      rt > lt || (rt === lt && stableStringify(remoteSettings) > stableStringify(localSettings));
    if (remoteWins) target.settings = { ...remoteSettings };
    return;
  }

  const localItems = target[table as RecordTable] as Array<{ id: string; updatedAt?: number }>;
  const remoteItems = (Array.isArray(remote.data) ? remote.data : []) as Array<{
    id: string;
    updatedAt?: number;
  }>;

  const localById = new Map(localItems.map((r) => [r.id, r]));
  const remoteById = new Map(remoteItems.map((r) => [r.id, r]));

  const localTombBy = new Map<string, number>();
  for (const t of target.tombstones) if (t.table === table) localTombBy.set(t.id, t.at);
  const remoteTombBy = new Map<string, number>();
  for (const t of remote.tombstones) remoteTombBy.set(t.id, t.at);

  const ids = new Set<string>([
    ...localById.keys(),
    ...remoteById.keys(),
    ...localTombBy.keys(),
    ...remoteTombBy.keys(),
  ]);

  for (const id of ids) {
    const candidates: Candidate[] = [];

    const localRec = localById.get(id);
    if (localRec) {
      candidates.push({
        time: localRec.updatedAt ?? 0,
        kind: "record",
        json: stableStringify(localRec),
        record: localRec,
      });
    }
    const remoteRec = remoteById.get(id);
    if (remoteRec) {
      candidates.push({
        time: remoteRec.updatedAt ?? 0,
        kind: "record",
        json: stableStringify(remoteRec),
        record: remoteRec,
      });
    }
    const localTomb = localTombBy.get(id);
    if (localTomb !== undefined) {
      candidates.push({ time: localTomb, kind: "tomb", json: "", at: localTomb });
    }
    const remoteTomb = remoteTombBy.get(id);
    if (remoteTomb !== undefined) {
      candidates.push({ time: remoteTomb, kind: "tomb", json: "", at: remoteTomb });
    }

    let winner = candidates[0];
    for (const c of candidates) if (beats(c, winner)) winner = c;

    if (winner.kind === "tomb") {
      const at = winner.at ?? winner.time;
      const idx = localItems.findIndex((r) => r.id === id);
      if (idx >= 0) localItems.splice(idx, 1);

      const existing = localTombBy.get(id);
      if (existing === undefined) {
        target.tombstones.push({ table, id, at });
        localTombBy.set(id, at);
      } else if (existing < at) {
        for (const t of target.tombstones) {
          if (t.table === table && t.id === id) t.at = at;
        }
        localTombBy.set(id, at);
      }
      continue;
    }

    const record = winner.record;
    if (!record) continue;

    const local = localById.get(id);
    if (!local || stableStringify(local) !== winner.json) {
      const idx = localItems.findIndex((r) => r.id === id);
      if (idx >= 0) localItems[idx] = record;
      else localItems.push(record);
      localById.set(id, record);
    }

    // data hidup lagi → penanda hapusnya dibuang
    if (localTombBy.has(id)) {
      for (let i = target.tombstones.length - 1; i >= 0; i--) {
        const t = target.tombstones[i];
        if (t.table === table && t.id === id) target.tombstones.splice(i, 1);
      }
      localTombBy.delete(id);
    }
  }
}

/* ---------------- permintaan ke Supabase ---------------- */

async function fetchDocs(userId: string, sinceIso?: string): Promise<RemoteDoc[]> {
  if (!supabase) return [];
  let query = supabase
    .from(REMOTE_TABLE)
    .select("table_name,data,tombstones,updated_at")
    .eq("user_id", userId);
  if (sinceIso) query = query.gt("updated_at", sinceIso);
  const { data, error } = await query.order("updated_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as RemoteDoc[];
}

interface PushDoc {
  table_name: string;
  data: unknown;
  tombstones: TombstoneMark[];
}

function batchesBySize(docs: PushDoc[]): PushDoc[][] {
  const chunks: PushDoc[][] = [];
  let current: PushDoc[] = [];
  let size = 0;
  for (const doc of docs) {
    const docSize = JSON.stringify(doc.data ?? null).length + 500;
    if (current.length > 0 && size + docSize > 400_000) {
      chunks.push(current);
      current = [];
      size = 0;
    }
    current.push(doc);
    size += docSize;
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

async function pushDocs(userId: string, docs: PushDoc[]): Promise<string | null> {
  if (!supabase || docs.length === 0) return null;
  let latest: string | null = null;
  for (const chunk of batchesBySize(docs)) {
    const payload = chunk.map((d) => ({
      user_id: userId,
      table_name: d.table_name,
      data: d.data,
      tombstones: d.tombstones,
    }));
    const { data, error } = await supabase
      .from(REMOTE_TABLE)
      .upsert(payload, { onConflict: "user_id,table_name" })
      .select("updated_at");
    if (error) throw error;
    for (const row of (data ?? []) as Array<{ updated_at: string }>) {
      if (!latest || row.updated_at > latest) latest = row.updated_at;
    }
  }
  return latest;
}

/* ---------------- satu putaran sinkronisasi ---------------- */

export async function syncWithSupabase(
  userId: string,
  data: AppData,
  meta: SyncMeta,
): Promise<SyncResult> {
  if (!supabase) throw new Error("Supabase belum diatur");

  let working: AppData | null = null;
  let changed = false;
  let pulled = 0;
  let pushed = 0;
  let serverAt = meta.lastServerAt;
  const hashes: Record<string, string> = { ...(meta.hashes ?? {}) };

  const advanceServerAt = (iso?: string | null) => {
    if (!iso) return;
    if (!serverAt || iso > serverAt) serverAt = iso;
  };

  // 1) Ambil dokumen yang berubah di database, lalu gabungkan ke data HP
  const remoteDocs = await fetchDocs(userId, meta.lastServerAt);
  for (const row of remoteDocs) {
    if (!isKnownDoc(row.table_name)) continue;
    const remoteDoc = normalizeDoc(row.table_name, row.data, row.tombstones);

    const target = working ?? (working = cloneData(data));
    const before = hashDoc(localDocOf(target, row.table_name));
    mergeDoc(target, row.table_name, remoteDoc);
    const after = hashDoc(localDocOf(target, row.table_name));
    if (after !== before) changed = true;

    // isi database untuk tabel ini sekarang = dokumen yang baru diambil
    hashes[row.table_name] = hashDoc(remoteDoc);
    pulled++;
    advanceServerAt(row.updated_at);
  }

  // 2) Kirim dokumen yang isinya berbeda dari isi database
  const current = working ?? data;
  const toPush: PushDoc[] = [];
  const pushHashes = new Map<string, string>();
  for (const table of DOC_TABLES) {
    const doc = localDocOf(current, table);
    const h = hashDoc(doc);
    if (hashes[table] === h) continue;
    toPush.push({ table_name: table, data: doc.data, tombstones: doc.tombstones });
    pushHashes.set(table, h);
  }

  if (toPush.length > 0) {
    const pushedIso = await pushDocs(userId, toPush);
    advanceServerAt(pushedIso);
    pushed = toPush.length;
    for (const [table, h] of pushHashes) hashes[table] = h;
  }

  const now = Date.now();
  const nextMeta: SyncMeta = {
    lastSyncAt: now,
    lastServerAt: serverAt,
    lastSuccessAt: now,
    hashes,
  };

  return { data: current, meta: nextMeta, changed, pushed, pulled };
}
