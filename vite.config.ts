import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: "index.html",
        promo: "promo/index.html",
      },
    },
  },
  optimizeDeps: {
    include: ["jspdf", "jspdf-autotable/es", "xlsx-js-style"],
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.png", "apple-touch-icon.png", "logo.svg", ".well-known/*"],
      manifest: {
        id: "/",
        name: "SiAjar — Sistem Administrasi Pengajar",
        short_name: "SiAjar",
        description:
          "Sistem administrasi pengajar: jurnal harian, absensi, kelas, jadwal ajar, dan nilai. Bekerja offline di HP.",
        lang: "id",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#f6f3e9",
        theme_color: "#f6f3e9",
        icons: [
          // latar transparan — dipakai layar pembuka (splash) agar latar krem terlihat
          { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          {
            src: "maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg,ico,webmanifest}"],
        // optional jsPDF helpers we never call — keep the offline cache lean
        globIgnores: ["**/html2canvas*.js", "**/purify*.js", "**/index.es-*.js"],
        navigateFallback: "index.html",
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
});
