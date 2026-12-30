-- =====================================================================
--  SiAjar — skema database online (Supabase / PostgreSQL)
--
--  Cara pakai:
--   1. Buka proyek Supabase Anda → menu "SQL Editor" → "New query".
--   2. Tempel seluruh isi berkas ini, lalu klik "Run".
--
--  Semua data guru (kelas, siswa, jadwal, jurnal, absensi, nilai,
--  perangkat ajar, arsip, dan pengaturan) disimpan di satu tabel
--  `siajar_records`: satu baris untuk setiap data, ditandai id guru
--  (user_id), nama kumpulan data (table_name), dan id data (record_id).
-- =====================================================================

create table if not exists public.siajar_records (
  user_id uuid not null references auth.users (id) on delete cascade,
  table_name text not null,
  record_id text not null,
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, table_name, record_id)
);

create index if not exists siajar_records_user_updated_idx
  on public.siajar_records (user_id, updated_at);

-- Setiap perubahan diberi waktu dari server, sehingga urutan sinkron
-- antar perangkat selalu benar walau jam HP berbeda.
create or replace function public.siajar_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists siajar_records_touch on public.siajar_records;
create trigger siajar_records_touch
  before insert or update on public.siajar_records
  for each row execute function public.siajar_touch_updated_at();

-- Keamanan baris (RLS): setiap guru hanya bisa membaca & menulis datanya sendiri.
alter table public.siajar_records enable row level security;

drop policy if exists "siajar_select_own" on public.siajar_records;
create policy "siajar_select_own" on public.siajar_records
  for select using (auth.uid() = user_id);

drop policy if exists "siajar_insert_own" on public.siajar_records;
create policy "siajar_insert_own" on public.siajar_records
  for insert with check (auth.uid() = user_id);

drop policy if exists "siajar_update_own" on public.siajar_records;
create policy "siajar_update_own" on public.siajar_records
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "siajar_delete_own" on public.siajar_records;
create policy "siajar_delete_own" on public.siajar_records
  for delete using (auth.uid() = user_id);

-- ---------------------------------------------------------------------
--  Penghapusan tuntas: aplikasi tidak mengirim perintah DELETE, melainkan
--  baris bertanda `deleted = true` (penanda hapus). Trigger di bawah ini
--  langsung menghapus baris tersebut, sehingga data yang dihapus di
--  aplikasi tidak meninggalkan record di database.
-- ---------------------------------------------------------------------
create or replace function public.siajar_hard_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.siajar_records
   where user_id = new.user_id
     and table_name = new.table_name
     and record_id = new.record_id;
  return null;
end;
$$;

drop trigger if exists siajar_records_hard_delete on public.siajar_records;
create trigger siajar_records_hard_delete
  after insert or update of deleted on public.siajar_records
  for each row
  when (new.deleted)
  execute function public.siajar_hard_delete();

-- Bersihkan record bertanda hapus yang mungkin sudah terlanjur tersimpan.
delete from public.siajar_records where deleted = true;
