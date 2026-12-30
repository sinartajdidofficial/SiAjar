# Cara memasang perbaikan "1 akun = 1 data" ke SiAjar (GitHub → Vercel)

Perbaikan ini membuat data setiap akun guru tersimpan terpisah di perangkat.
Akun kedua yang masuk di browser yang sama tidak lagi melihat/menyalin data akun pertama.

## Berkas yang diganti

| Berkas | Isi perubahan |
| --- | --- |
| `src/lib/store.tsx` | Data disimpan per akun (`siajar.data.v1.<id-akun>`), fungsi `openAccount` untuk berpindah data saat akun berganti |
| `src/lib/syncContext.tsx` | Berpindah data mengikuti akun, sinkron penuh saat akun pertama kali dibuka di perangkat, sinkron dihentikan bila akun belum termuat |
| `src/App.tsx` | Setelah keluar akun, layar masuk ditampilkan kembali (bukan data akun tadi) |
| `src/pages/Sync.tsx` | Teks penjelasan "Keluar dari akun" disesuaikan |
| `supabase/schema.sql` | Ditambah trigger hapus tuntas (`siajar_hard_delete`) — sama dengan berkas SQL perbaikan yang sudah dijalankan |
| `PANDUAN-SINKRONISASI.md` | Bagian baru "Satu akun = satu data" |

## Langkah di GitHub (tanpa aplikasi tambahan)

1. Buka repositori SiAjar Anda di GitHub.
2. Masuk ke folder **`src/lib`** → tombol **Add file → Upload files** → jatuhkan/unggah
   `store.tsx` dan `syncContext.tsx` → **Commit changes**.
3. Masuk ke folder **`src`** → **Add file → Upload files** → unggah `App.tsx` → commit.
4. Masuk ke folder **`src/pages`** → **Add file → Upload files** → unggah `Sync.tsx` → commit.
5. (Opsional) Unggah juga `schema.sql` ke folder `supabase` dan `PANDUAN-SINKRONISASI.md`
   ke folder utama — keduanya hanya catatan/berkas rujukan, tidak memengaruhi aplikasi.
6. Vercel akan otomatis membangun ulang situs dalam 1–2 menit setelah commit.
   Tidak ada pengaturan Vercel yang perlu diubah.

## Setelah terpasang

- Buka situs SiAjar, muat ulang (tutup lalu buka lagi tabnya).
- Data yang selama ini ada di browser akan diambil alih oleh akun pertama yang masuk.
- Masuk dengan akun kedua: bila akun itu memang pernah terisi di Supabase, datanya
  akan ikut terambil dari database (karena memang tersimpan di akun itu).
  Untuk mengosongkannya: masuk dengan akun kedua → **Pengaturan → Hapus semua data**,
  lalu **Sinkronkan sekarang** — penghapusan ikut terkirim ke Supabase.
