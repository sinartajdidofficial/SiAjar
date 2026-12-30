# SiAjar — Sistem Administrasi Pengajar

Aplikasi web (PWA) untuk membantu guru mengelola administrasi mengajar sehari-hari.
Semua fitur bekerja **offline** di HP maupun komputer, dan data tersimpan di perangkat
pengguna sendiri — tanpa server, tanpa login, tanpa internet.

## Fitur

- **Beranda** — ringkasan hari ini: jadwal mengajar, kehadiran, jurnal bulan ini.
- **Absensi siswa** — per kelas & tanggal, status Hadir / Sakit / Izin / Alpa, catatan, rekap kelas, dan rekap bulanan (matriks tanggal × siswa).
- **Jurnal harian** — catatan kegiatan mengajar, pencarian & filter, terhubung ke absensi.
- **Kelas & siswa** — data induk kelas, siswa, dan NIS.
- **Jadwal ajar** — jadwal Senin–Sabtu dengan pemeriksaan bentrok waktu.
- **Pengingat jadwal** — banner, notifikasi HP, bunyi alarm, dan getar saat jam pelajaran masuk (bisa diatur 0–30 menit sebelum mulai; diatur di Pengaturan).
- **Nilai** — penilaian per kelas (Tugas, Ulangan Harian, UTS, UAS, Praktik, Proyek), nilai akhir berbobot, peringkat, ketuntasan KKTP.
- **Remedial & pengayaan** — daftar otomatis siswa di bawah/atas KKTP per penilaian atau nilai akhir, program tindak lanjut, dan cetak laporan.
- **Perangkat ajar** — kalender pendidikan, Prota, Prosem, modul ajar (RPP), dan analisis pekan efektif otomatis.
- **Arsip semester** — mulai semester/tahun ajaran baru tanpa menghapus data lama; arsip bisa dipulihkan, diunduh, dan diringkas ke Excel/PDF.
- **Kop laporan resmi** — logo, NPSN, alamat sekolah, serta tanda tangan kepala sekolah dan guru pada setiap laporan.
- **Ekspor** — rekap absensi, rekap nilai, jurnal, dan perangkat ajar dalam **Excel (.xlsx)** dan **PDF** siap cetak (kop, identitas, ringkasan, tanda tangan, nomor halaman).
- **Offline & PWA** — dapat dipasang ke layar utama HP; semua aset (font, ikon, pustaka ekspor) tersimpan di cache sehingga tetap jalan tanpa internet.
- **Cadangan data** — unduh/pulihkan cadangan JSON, atau sambungkan **berkas data di folder HP** (`siajar-data.json`) agar data tetap aman walau cache/data browser terhapus (Chrome Android & desktop).
- **Tentang aplikasi** — informasi pengembang, versi, dan kanal donasi di halaman Pengaturan.

## Halaman promosi (landing page)

Selain aplikasinya, tersedia halaman promosi terpisah di alamat **`/promo/`**
(berkas `promo/index.html` dengan komponen `src/pages/Landing.tsx`). Isinya: nama sistem,
deskripsi, daftar fitur, tiga langkah memasang aplikasi di HP, serta tombol **Unduh Aplikasi**
(memicu dialog pemasangan PWA di Chrome Android) dan **Buka Aplikasi**. Halaman ini ikut
terbangun saat `npm run build` dan tetap tersedia offline setelah kunjungan pertama.

## Menjalankan secara lokal

```bash
npm install
npm run dev      # jalankan mode pengembangan
npm run build    # bangun produksi ke folder dist
npm run preview  # pratinjau hasil build
```

## Unggah ke GitHub

1. Buat repositori baru di GitHub (misalnya `siajar`), tidak perlu mencentang README.
2. Unggah seluruh isi folder proyek ini (kecuali `node_modules`, `dist`, dan berkas rahasia —
   semuanya sudah tercantum di `.gitignore`), atau lewat terminal:

   ```bash
   git init
   git add .
   git commit -m "SiAjar — sistem administrasi pengajar"
   git branch -M main
   git remote add origin https://github.com/USERNAME/siajar.git
   git push -u origin main
   ```

3. **Menerbitkan lewat GitHub Pages:** pada repositori → *Settings → Pages → Source: GitHub Actions*
   atau jalankan `npm run build` lalu unggah isi folder `dist/`.

   > Penting: bila situs diterbitkan di alamat **proyek** (`https://USERNAME.github.io/siajar/`),
   > isi dulu `base: "/siajar/"` pada `vite.config.ts` sebelum `npm run build`, agar berkas dan
   > service worker (PWA) ditemukan di alamat yang benar. Kalau memakai repositori
   > `USERNAME.github.io` atau domain sendiri, `base` tidak perlu diubah.

## Cara publikasi lain

Hasil build ada di folder `dist/` (situs statis). Folder itu bisa diunggah ke layanan
hosting statis apa pun — Netlify, Vercel, Cloudflare Pages, GitHub Pages, atau hosting sekolah.
Karena berupa PWA, aplikasi tetap bisa dibuka offline setelah kunjungan pertama.

## Membuat APK Android

Ikuti panduan singkat di [`PWABUILDER.md`](./PWABUILDER.md). Berkas verifikasi sudah disiapkan
di `public/.well-known/assetlinks.json` — cukup ganti *package name* dan *SHA-256 fingerprint*
dari hasil PWABuilder agar aplikasi tampil tanpa address bar Chrome.

## Teknologi

- React 19 + TypeScript + Vite 6
- Tailwind CSS v4
- vite-plugin-pwa (service worker & manifest)
- lucide-react (ikon)
- jspdf + jspdf-autotable (ekspor PDF), xlsx-js-style (ekspor Excel)
- Font bundel: Plus Jakarta Sans & JetBrains Mono (tanpa CDN)

## Struktur folder

```
promo/         halaman promosi (landing page) — dibangun ke dist/promo/
public/        ikon PWA, logo, favicon & berkas verifikasi
src/
  components/  komponen UI bersama (Card, Button, Modal, pengingat jadwal, dsb.)
  lib/         tipe data, store, statistik, ekspor, laporan, pengingat, penyimpanan berkas
  pages/       Beranda, Absensi, Jurnal, Nilai, Kelas, Jadwal, Perangkat Ajar, Arsip, Pengaturan, Donasi, Landing
  App.tsx      kerangka aplikasi & navigasi
  index.css    tema & gaya global
```

## Data pengguna

Semua data administrasi disimpan **di perangkat pengguna sendiri** (localStorage browser,
opsional disalin ke berkas `siajar-data.json` di folder HP). Tidak ada data yang dikirim ke server.

## Pengembang

- **Developer:** Hudan Miftahurroji
- **Versi:** 1.0
- **Donasi pengembangan aplikasi:** Blu by BCA (BCA Digital) — 0071-7765-7054 a.n Hudan Miftahurroji
