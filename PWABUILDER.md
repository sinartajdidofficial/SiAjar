# Membuat APK dengan PWABuilder (tanpa address bar Chrome)

Aplikasi ini adalah PWA. Dengan **PWABuilder.com**, PWA bisa dibungkus menjadi APK Android
(Trusted Web Activity). Supaya tampil seperti aplikasi native **tanpa address bar Chrome**,
Android harus memverifikasi hubungan antara aplikasi dan situs lewat berkas
`/.well-known/assetlinks.json` yang berisi **SHA-256 fingerprint** sertifikat APK.

## Langkah-langkah

1. **Publikasikan aplikasi** ke alamat HTTPS (mis. `https://alamat-aplikasi-anda` atau domain sekolah).
   Aplikasi harus bisa dibuka di internet sebelum PWABuilder memeriksanya.
2. Buka **https://www.pwabuilder.com**, masukkan alamat aplikasi, lalu klik **Start**.
   Semua syarat sudah disiapkan (nama, ikon 192/512, ikon maskable, `display: standalone`,
   `theme_color`, `start_url`).
3. Pada bagian **Package for stores → Android**, isi:
   - **Package ID** (mis. `com.siajar.app`) — catat persis seperti yang dipakai.
   - **Version** `1.0.0`, **Version code** `1`, **App name** `SiAjar`.
   - Pilih **Create new signing key** (kunci tanda tangan dibuat otomatis), isi nama/janji.
4. Klik **Download Package**. Di dalam ZIP hasil unduhan ada:
   - `*.apk` (untuk dicoba) dan `*.aab` (untuk Google Play)
   - `assetlinks.json` — berisi **SHA-256 fingerprint** milik aplikasi Anda
   - `signing.keystore` + `signing-key-info.txt` (simpan baik-baik; dipakai untuk update berikutnya)
5. **Salin** nilai `package_name` dan `sha256_cert_fingerprints` dari `assetlinks.json`
   hasil PWABuilder ke berkas proyek ini:
   ```
   public/.well-known/assetlinks.json
   ```
   Contoh hasil akhir (perhatikan: package ID & fingerprint harus sama persis):
   ```json
   [
     {
       "relation": ["delegate_permission/common.handle_all_urls"],
       "target": {
         "namespace": "android_app",
         "package_name": "com.siajar.app",
         "sha256_cert_fingerprints": [
           "3B:9C:1F:....:AB"
         ]
       }
     }
   ]
   ```
6. **Build & unggah ulang situsnya** (`npm run build`) sehingga berkas tersedia di:
   ```
   https://alamat-aplikasi/.well-known/assetlinks.json
   ```
   (Vite otomatis menyalin folder `public/` ke `dist/`.)
7. Pasang APK di HP Android, buka aplikasinya. Bila verifikasi berhasil, aplikasi terbuka
   **tanpa address bar**. Cek status di PWABuilder (menu **Report → Android**) atau di Chrome
   lewat `https://alamat-aplikasi` → menu ⋮ → *Open in app*.

## Untuk iPhone (opsional)

PWABuilder juga membuat paket iOS. Berkas `apple-app-site-association` sudah disediakan di
`public/.well-known/`. Ganti `GANTI_TEAM_ID.GANTI_BUNDLE_ID` dengan **Team ID** (Apple Developer)
dan **Bundle ID** dari PWABuilder, lalu build & unggah ulang.

## Catatan penting

- Fingerprint **berubah** bila signing key diganti / memakai kunci berbeda. Pastikan memakai
  `signing.keystore` yang sama untuk setiap pembaruan.
- Bila memakai **Google Play App Signing**, tambahkan juga SHA-256 dari *Play Console → App
  integrity → Signing certificate* (bisa lebih dari satu baris fingerprint).
- Bila setelah dipasang APK masih muncul address bar, berarti `assetlinks.json` belum terbaca:
  pastikan alamatnya benar (`/.well-known/assetlinks.json`), isinya cocok dengan package ID,
  dan situs sudah di-build ulang.
