import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { supabase, supabaseConfigured } from "./supabase";
import { useStore } from "./store";
import {
  getSyncMeta,
  pendingCountOf,
  saveSyncMeta,
  syncWithSupabase,
  type SyncMeta,
} from "./sync";

export interface SyncUser {
  id: string;
  email: string;
  name: string;
}

export type SyncStatus =
  | "unconfigured"
  | "signed-out"
  | "idle"
  | "syncing"
  | "synced"
  | "offline"
  | "error";

export interface AuthResult {
  error?: string;
  /** pendaftaran berhasil tetapi email perlu dikonfirmasi dulu */
  needsConfirm?: boolean;
}

interface SyncContextValue {
  /** database online sudah diatur di .env */
  configured: boolean;
  user: SyncUser | null;
  authLoading: boolean;
  online: boolean;
  status: SyncStatus;
  lastSyncAt: number | null;
  lastError: string | null;
  pendingCount: number;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (name: string, email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<boolean>;
}

const SyncContext = createContext<SyncContextValue | null>(null);

interface SessionUserLike {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}

function mapUser(raw: SessionUserLike | null | undefined): SyncUser | null {
  if (!raw) return null;
  const metaName = raw.user_metadata?.name;
  return {
    id: raw.id,
    email: raw.email ?? "",
    name: typeof metaName === "string" ? metaName : "",
  };
}

/** Pesan kesalahan Supabase diterjemahkan ke bahasa Indonesia */
export function authErrorMessage(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Email atau password salah.";
  if (m.includes("email not confirmed"))
    return "Email belum dikonfirmasi. Buka tautan konfirmasi di kotak masuk email Anda, lalu masuk di sini.";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "Email ini sudah terdaftar. Silakan masuk.";
  if (m.includes("password should be") || m.includes("password is too short"))
    return "Password minimal 6 karakter.";
  if (m.includes("unable to validate email") || m.includes("invalid email"))
    return "Format email tidak valid.";
  if (m.includes("rate limit") || m.includes("too many"))
    return "Terlalu sering mencoba. Tunggu sebentar lalu coba lagi.";
  if (m.includes("failed to fetch") || m.includes("network"))
    return "Tidak dapat terhubung ke internet. Periksa koneksi lalu coba lagi.";
  return message;
}

export function SyncProvider({ children }: { children: ReactNode }) {
  const { data, savedAt, update, adopt, ownerId, openAccount } = useStore();
  const [user, setUser] = useState<SyncUser | null>(null);
  const [authLoading, setAuthLoading] = useState(supabaseConfigured);
  const [online, setOnline] = useState(
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [status, setStatus] = useState<SyncStatus>(
    supabaseConfigured ? "signed-out" : "unconfigured",
  );
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const dataRef = useRef(data);
  dataRef.current = data;
  const userRef = useRef(user);
  userRef.current = user;
  const updateRef = useRef(update);
  updateRef.current = update;
  const ownerRef = useRef(ownerId);
  ownerRef.current = ownerId;
  const syncingRef = useRef(false);

  /* ---------- pantau status internet ---------- */
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  /* ---------- sesi login Supabase ---------- */
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }
    const client = supabase;
    let alive = true;

    void client.auth
      .getSession()
      .then(({ data: res }) => {
        if (!alive) return;
        setUser(mapUser(res.session?.user));
        setAuthLoading(false);
      })
      .catch(() => {
        if (alive) setAuthLoading(false);
      });

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      setUser(mapUser(session?.user));
    });

    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  /* ---------- muat penanda sinkron saat akun berganti ---------- */
  useEffect(() => {
    if (!user) {
      setLastSyncAt(null);
      setLastError(null);
      setStatus(supabaseConfigured ? "signed-out" : "unconfigured");
      return;
    }
    const meta = getSyncMeta(user.id);
    setLastSyncAt(meta.lastSyncAt ?? null);
    setStatus((prev) => (prev === "unconfigured" ? prev : "idle"));
  }, [user]);

  /* ---------- satu akun = satu data ---------- */
  const accountId = user?.id ?? null;
  useEffect(() => {
    if (authLoading) return;
    if (ownerId === accountId) return;

    const res = openAccount(accountId);

    if (accountId && res.created) {
      // Akun ini belum punya data di perangkat: mulai dari sinkron penuh agar
      // seluruh data akun di database ikut terambil, bukan hanya perubahannya.
      saveSyncMeta(accountId, {});
      setLastSyncAt(null);
    }
  }, [accountId, authLoading, ownerId, openAccount]);

  /* ---------- nama akun otomatis mengisi "Nama guru" di Pengaturan ---------- */
  useEffect(() => {
    if (!user || ownerId !== user.id) return;
    const name = user.name.trim();
    if (!name) return;
    if (dataRef.current.settings.teacherName.trim() !== "") return;
    updateRef.current((d) => {
      if (d.settings.teacherName.trim() === "") d.settings.teacherName = name;
    });
  }, [user, ownerId]);

  /* ---------- masuk / daftar / keluar ---------- */
  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!supabase) return { error: "Sinkronisasi database belum diatur." };
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) return { error: authErrorMessage(error.message) };
      setLastError(null);
      return {};
    } catch (err) {
      return { error: authErrorMessage(err instanceof Error ? err.message : String(err)) };
    }
  }, []);

  const signUp = useCallback(
    async (name: string, email: string, password: string): Promise<AuthResult> => {
      if (!supabase) return { error: "Sinkronisasi database belum diatur." };
      const cleanName = name.trim();
      if (!cleanName) return { error: "Nama belum diisi." };
      try {
        const { data: res, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { name: cleanName } },
        });
        if (error) return { error: authErrorMessage(error.message) };
        if (!res.session) return { needsConfirm: true };
        setLastError(null);
        return {};
      } catch (err) {
        return { error: authErrorMessage(err instanceof Error ? err.message : String(err)) };
      }
    },
    [],
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    try {
      await supabase.auth.signOut();
    } catch {
      /* tetap lanjut — sesi lokal akan dibersihkan */
    }
    setStatus("signed-out");
    setLastSyncAt(null);
    setLastError(null);
  }, []);

  /* ---------- satu putaran sinkronisasi ---------- */
  const syncNow = useCallback(async (): Promise<boolean> => {
    const client = supabase;
    const currentUser = userRef.current;
    if (!client || !currentUser) return false;
    // data akun ini belum dibuka di perangkat — jangan kirim data pemilik lain
    if (ownerRef.current !== currentUser.id) return false;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setStatus("offline");
      return false;
    }
    if (syncingRef.current) return false;

    syncingRef.current = true;
    setStatus("syncing");
    setLastError(null);
    try {
      const meta = getSyncMeta(currentUser.id);
      const snapshot = dataRef.current;
      const result = await syncWithSupabase(currentUser.id, snapshot, meta);

      // akun berganti saat sinkron berjalan — hasilnya dibuang
      if (ownerRef.current !== currentUser.id) return false;

      if (dataRef.current === snapshot) {
        if (result.changed) adopt(result.data);
        saveSyncMeta(currentUser.id, result.meta);
        setLastSyncAt(result.meta.lastSyncAt ?? null);
        setStatus("synced");
      } else {
        // Pengguna mengubah data saat sinkron berjalan. Tandai perubahan yang
        // sudah terkirim, tetapi jangan majukan batas unduhan server supaya
        // perubahan dari perangkat lain diambil pada putaran berikutnya.
        const partial: SyncMeta = {
          ...result.meta,
          // batas unduhan server tidak dimajukan; sidik dokumen (hashes)
          // tetap dipakai supaya dokumen yang sudah terkirim tidak dikirim ulang
          lastServerAt: meta.lastServerAt,
          lastSuccessAt: Date.now(),
        };
        saveSyncMeta(currentUser.id, partial);
        setLastSyncAt(partial.lastSyncAt ?? null);
        setStatus("idle");
      }
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const offlineNow =
        typeof navigator !== "undefined" && navigator.onLine === false;
      setLastError(
        offlineNow || message.toLowerCase().includes("fetch")
          ? "Tidak ada koneksi internet. Perubahan tetap tersimpan di HP dan akan dikirim otomatis saat online."
          : `Sinkronisasi gagal: ${message}`,
      );
      setStatus(offlineNow ? "offline" : "error");
      return false;
    } finally {
      syncingRef.current = false;
    }
  }, [adopt]);

  /* ---------- pemicu otomatis ---------- */
  useEffect(() => {
    if (!user || ownerId !== user.id) return;
    void syncNow();
  }, [user, ownerId, syncNow]);

  useEffect(() => {
    if (!user || ownerId !== user.id) return;
    const id = window.setTimeout(() => {
      void syncNow();
    }, 2500);
    return () => window.clearTimeout(id);
  }, [savedAt, user, ownerId, syncNow]);

  useEffect(() => {
    if (!user || ownerId !== user.id) return;
    const id = window.setInterval(() => {
      void syncNow();
    }, 45000);
    return () => window.clearInterval(id);
  }, [user, ownerId, syncNow]);

  useEffect(() => {
    if (!user || !online || ownerId !== user.id) return;
    void syncNow();
  }, [online, user, ownerId, syncNow]);

  const pendingCount = useMemo(() => {
    if (!user || ownerId !== user.id) return 0;
    return pendingCountOf(data, { lastSyncAt: lastSyncAt ?? undefined });
  }, [data, user, ownerId, lastSyncAt]);

  const value = useMemo<SyncContextValue>(
    () => ({
      configured: supabaseConfigured,
      user,
      authLoading,
      online,
      status,
      lastSyncAt,
      lastError,
      pendingCount,
      signIn,
      signUp,
      signOut,
      syncNow,
    }),
    [
      user,
      authLoading,
      online,
      status,
      lastSyncAt,
      lastError,
      pendingCount,
      signIn,
      signUp,
      signOut,
      syncNow,
    ],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncContextValue {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error("useSync harus dipakai di dalam SyncProvider");
  return ctx;
}
