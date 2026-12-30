# Panduan Sinkronisasi Database Online (Supabase)

SiAjar tetap bekerja **offline penuh**: semua data disimpan di HP (localStorage).
Sinkronisasi hanya menambah salinan di database online Supabase (PostgreSQL),
sehingga data aman bila ganti HP dan bisa dipakai di beberapa perangkat.

## 1. Siapkan Supabase

1. Buat proyek baru di <https://supabase.com> (pilih region terdekat, mis. Singapore).
2. Buka menu **SQL Editor → New query**, tempel seluruh isi berkas
   `supabase/schema.sql`, lalu klik **Run**. Tabel `siajar_records` beserta
   aturan keamanannya (RLS) langsung terbentuk.
3. (Opsional) Buka **Authentication → Sign In / Providers → Email**:
   matikan **Confirm email** agar guru bisa langsung masuk setelah mendaftar.
   Bila dibiarkan aktif, guru cukup membuka tautan konfirmasi di emailnya dulu.
4. Buka **Project Settings → API**, catat **Project URL** dan **anon public key**.

## 2. Isi berkas `.env`

Salin `.env.example` menjadi `.env` di folder proyek, lalu isi:

```
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

## 3. Bangun & unggah

```bash
npm install
npm run build
```

Unggah isi folder `dist/` ke hosting Anda seperti biasa (GitHub Pages, Netlify,
Vercel, Cloudflare Pages, atau hosting sekolah). `.env` tidak ikut terunggah —
nilainya sudah tertanam di hasil build.

> Bila situs dibangun otomatis lewat GitHub Actions / Vercel / Netlify, tambahkan
> `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di menu *Environment Variables*
> layanan tersebut.

## 4. Cara kerja di aplikasi

- Saat pertama dibuka, muncul halaman **Masuk / Daftar** untuk guru
  (nama, email, password — kolom password punya ikon mata).
  Ada tombol **"Lanjut tanpa akun"** bila ingin memakai offline saja.
- Nama yang didaftarkan otomatis mengisi kolom **Nama guru** di menu Pengaturan.
- Menu **Sinkronisasi Database** ada di popup **Lainnya** (HP) dan di sidebar
  (komputer). Dari sana bisa melihat status, jumlah perubahan yang menunggu,
  tombol **Sinkronkan sekarang**, dan **Keluar dari akun**.
- Setiap data yang ditambah, diubah, atau dihapus diberi penanda waktu
  (`updatedAt`) dan catatan penghapusan (tombstone). Saat online, perubahan
  dikirim otomatis ke Supabase (dalam ±2,5 detik setelah ada perubahan, saat
  kembali online, dan tiap 45 detik), lalu perubahan dari perangkat lain diambil
  dan digabungkan ke data HP.
- Bila dua perangkat mengubah data yang sama saat sama-sama offline, data yang
  dikirim paling akhir yang dipakai.

## 5. Satu akun = satu data

- Di perangkat yang sama, data setiap akun disimpan terpisah
  (`siajar.data.v1.<id-akun>` di browser). Akun guru lain yang masuk di
  perangkat itu tidak akan melihat data akun sebelumnya.
- Data yang dipakai tanpa akun ("Lanjut tanpa akun") diambil alih oleh akun
  pertama yang masuk di perangkat tersebut, lalu simpanan tamu dikosongkan.
- Keluar dari akun akan menampilkan halaman masuk kembali — data akun tetap
  tersimpan di perangkat dan di database, dan bisa dibuka lagi dengan masuk
  memakai akun yang sama.
- Akun yang belum pernah dibuka di perangkat akan menjalankan sinkron penuh
  (mengambil seluruh data akun dari database), bukan hanya perubahannya.
