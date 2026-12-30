import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = (import.meta.env.VITE_SUPABASE_URL ?? "").trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? "").trim();

/**
 * true bila alamat proyek dan kunci publik (anon) Supabase sudah diisi
 * di berkas .env. Tanpa keduanya aplikasi tetap berjalan seperti biasa
 * (offline, data tersimpan di HP) dan menu Sinkronisasi hanya menampilkan
 * petunjuk pengaturan.
 */
export const supabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;
