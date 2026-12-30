import { useEffect, useState } from "react";
import {
  Archive,
  ArrowRight,
  BellRing,
  BookMarked,
  BookOpen,
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Users,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { FeaturePreview, PREVIEW_LABELS, type PreviewKey } from "../components/FeaturePreview";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const FEATURES: { icon: LucideIcon; preview: PreviewKey; title: string; text: string }[] = [
  {
    icon: BookOpen,
    preview: "jurnal",
    title: "Jurnal harian",
    text: "Catat topik, tujuan pembelajaran, kegiatan, dan kendala setiap pertemuan. Bisa dicari, disaring per kelas, dan diekspor menjadi laporan.",
  },
  {
    icon: CalendarCheck,
    preview: "absensi",
    title: "Absensi siswa",
    text: "Tandai hadir, sakit, izin, atau alpa hanya dengan sekali sentuh. Tersedia rekap bulanan berupa matriks tanggal × siswa seperti buku presensi.",
  },
  {
    icon: GraduationCap,
    preview: "nilai",
    title: "Nilai & remedial",
    text: "Nilai tugas, ulangan harian, UTS, UAS, praktik, dan proyek. Nilai akhir berbobot, peringkat kelas, ketuntasan KKTP, dan daftar remedial otomatis.",
  },
  {
    icon: BellRing,
    preview: "jadwal",
    title: "Jadwal & pengingat",
    text: "Jadwal Senin–Sabtu dengan pemeriksaan bentrok waktu, ditambah pengingat berbunyi dan bergetar saat jam pelajaran masuk.",
  },
  {
    icon: Users,
    preview: "kelas",
    title: "Kelas & siswa",
    text: "Data induk kelas dan siswa yang rapi. Absensi, jurnal, dan nilai langsung terhubung ke kelas masing-masing.",
  },
  {
    icon: BookMarked,
    preview: "perangkat",
    title: "Perangkat ajar",
    text: "Kalender pendidikan, Prota, Prosem, modul ajar (RPP), serta analisis pekan efektif yang dihitung otomatis dari kalender sekolah.",
  },
  {
    icon: FileSpreadsheet,
    preview: "ekspor",
    title: "Ekspor Excel & PDF",
    text: "Semua rekap siap cetak: berkop sekolah, identitas guru, ringkasan, tanda tangan kepala sekolah, dan nomor halaman.",
  },
  {
    icon: Archive,
    preview: "arsip",
    title: "Arsip semester",
    text: "Mulai semester atau tahun ajaran baru tanpa menghapus data lama. Arsip bisa dipulihkan, diunduh, dan diringkas menjadi laporan.",
  },
  {
    icon: WifiOff,
    preview: "offline",
    title: "Jalan tanpa internet",
    text: "Pasang ke layar utama HP seperti aplikasi biasa. Seluruh fitur, termasuk ekspor laporan, tetap berfungsi saat tidak ada sinyal.",
  },
];

const HERO_SLIDES: PreviewKey[] = ["absensi", "jurnal", "nilai", "jadwal", "ekspor", "perangkat"];

const FACTS: { icon: LucideIcon; label: string; value: string }[] = [
  { icon: WifiOff, label: "100% offline", value: "Tanpa kuota & sinyal" },
  { icon: ShieldCheck, label: "Data di HP sendiri", value: "Tanpa daftar & login" },
  { icon: FileSpreadsheet, label: "Excel & PDF", value: "Siap cetak berkop" },
  { icon: Sparkles, label: "Gratis", value: "Untuk semua guru" },
];

export default function Landing() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    try {
      if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    } catch {
      /* abaikan */
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => {
    if (paused) return;
    let reduce = false;
    try {
      reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      /* abaikan */
    }
    if (reduce) return;
    const id = window.setInterval(() => {
      setSlide((s) => (s + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => window.clearInterval(id);
  }, [paused]);

  const install = async () => {
    if (promptEvent) {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      setPromptEvent(null);
      if (choice.outcome === "accepted") return;
    }
    document.getElementById("pasang")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="min-h-dvh bg-paper text-slate-900">
      {/* ---------- Navigasi ---------- */}
      <header className="sticky top-0 z-40 border-b border-slate-900/10 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <img src="/logo.svg" alt="Logo SiAjar" className="h-9 w-9 shrink-0" />
          <div className="min-w-0">
            <p className="display text-[16px] leading-none">SiAjar</p>
            <p className="eyebrow mt-1 text-[9px] text-slate-500">Sistem Administrasi Pengajar</p>
          </div>
          <nav className="ml-auto hidden items-center gap-1 md:flex">
            <a
              href="#fitur"
              className="press rounded-[8px] px-3 py-2 text-[13px] font-bold tracking-tight text-slate-600 hover:bg-white hover:text-slate-900"
            >
              Fitur
            </a>
            <a
              href="#pasang"
              className="press rounded-[8px] px-3 py-2 text-[13px] font-bold tracking-tight text-slate-600 hover:bg-white hover:text-slate-900"
            >
              Cara pasang
            </a>
          </nav>
          {!installed && (
            <button
              type="button"
              onClick={() => void install()}
              className="press ml-auto inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[10px] border border-slate-900 bg-slate-900 px-4 text-[13px] font-bold tracking-tight text-white hover:bg-slate-800 md:ml-2"
            >
              <Download size={15} /> Instal
            </button>
          )}
        </div>
      </header>

      <main>
        {/* ---------- Hero ---------- */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-24 -right-24 h-[420px] w-[420px] rounded-[80px] rotate-12 bg-emerald-100/60 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-32 -left-20 h-[360px] w-[360px] rounded-[80px] -rotate-12 bg-amber-100/70 blur-3xl"
          />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pt-7 pb-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:pt-10 lg:pb-16">
            <div>
              <h1 className="display text-[34px] leading-[1.05] sm:text-[46px] lg:text-[54px]">
                Administrasi mengajar,{" "}
                <span className="relative inline-block">
                  <span className="relative z-10">rapi</span>
                  <span
                    aria-hidden
                    className="absolute inset-x-[-4px] bottom-[6px] z-0 h-[10px] -rotate-1 rounded-[3px] bg-emerald-200"
                  />
                </span>{" "}
                dalam satu aplikasi.
              </h1>
              <p className="desc mt-5 max-w-[54ch] text-[15px] leading-relaxed text-slate-600">
                SiAjar adalah sistem administrasi pengajar untuk guru sekolah dan madrasah:
                jurnal harian, absensi siswa, kelas, jadwal ajar beserta pengingatnya, nilai,
                hingga perangkat ajar lengkap. Semua tercatat rapi di satu tempat, berjalan
                offline di HP, dan siap diekspor menjadi laporan Excel atau PDF berkop sekolah.
              </p>

            </div>

            {/* Karousel contoh tampilan fitur */}
            <div
              className="relative mx-auto w-full max-w-[420px]"
              role="group"
              aria-roledescription="carousel"
              aria-label="Contoh tampilan fitur SiAjar"
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
              onFocus={() => setPaused(true)}
              onBlur={() => setPaused(false)}
            >
              <div className="overflow-hidden rounded-[16px] border border-slate-900 bg-white shadow-[0_28px_60px_-30px_rgba(21,20,15,0.45)]">
                <div className="flex items-center gap-1.5 border-b border-slate-900/12 bg-white px-3 py-2">
                  <span className="h-2 w-2 rounded-[4px] bg-slate-900/15" />
                  <span className="h-2 w-2 rounded-[4px] bg-slate-900/15" />
                  <span className="h-2 w-2 rounded-[4px] bg-slate-900/15" />
                  <span className="ml-2 truncate font-mono text-[9.5px] text-slate-500">
                    SiAjar — {PREVIEW_LABELS[HERO_SLIDES[slide]]}
                  </span>
                </div>
                <div className="relative aspect-[16/10]">
                  {HERO_SLIDES.map((key, i) => (
                    <div
                      key={key}
                      aria-hidden={i !== slide}
                      className={
                        "absolute inset-0 transition-opacity duration-500 " +
                        (i === slide ? "opacity-100" : "pointer-events-none opacity-0")
                      }
                    >
                      <FeaturePreview kind={key} />
                    </div>
                  ))}
                </div>
              </div>

              {/* Kontrol karousel */}
              <div className="mt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  aria-label="Gambar sebelumnya"
                  onClick={() =>
                    setSlide((s) => (s - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
                  }
                  className="press flex h-8 w-8 items-center justify-center rounded-[9px] border border-slate-900/80 bg-white text-slate-900 hover:bg-slate-100 active:translate-y-[1px]"
                >
                  <ChevronLeft size={16} />
                </button>
                <div className="flex items-center gap-1.5">
                  {HERO_SLIDES.map((key, i) => (
                    <button
                      key={key}
                      type="button"
                      aria-label={`Tampilkan ${PREVIEW_LABELS[key]}`}
                      aria-current={i === slide}
                      onClick={() => setSlide(i)}
                      className={
                        "press h-2 rounded-[4px] border border-slate-900/70 transition-all " +
                        (i === slide
                          ? "w-6 bg-slate-900"
                          : "w-2 bg-transparent hover:bg-slate-900/20")
                      }
                    />
                  ))}
                </div>
                <button
                  type="button"
                  aria-label="Gambar berikutnya"
                  onClick={() => setSlide((s) => (s + 1) % HERO_SLIDES.length)}
                  className="press flex h-8 w-8 items-center justify-center rounded-[9px] border border-slate-900/80 bg-white text-slate-900 hover:bg-slate-100 active:translate-y-[1px]"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- Pita fakta ---------- */}
        <section className="border-y border-slate-900 bg-slate-900 text-white">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-y-6 px-4 py-7 sm:grid-cols-4">
            {FACTS.map((f) => (
              <div key={f.label} className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-white/15 bg-white/5 text-emerald-300">
                  <f.icon size={17} />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-bold tracking-tight">{f.label}</p>
                  <p className="mt-0.5 text-[11px] text-slate-300">{f.value}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- Fitur ---------- */}
        <section id="fitur" className="scroll-mt-16 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4">
            <div className="mx-auto max-w-[58ch] text-center">
              <p className="eyebrow text-emerald-600">Semua di satu aplikasi</p>
              <h2 className="display mt-2.5 text-[28px] leading-tight sm:text-[36px]">
                Lengkap untuk keseharian guru
              </h2>
              <p className="desc mt-4 text-[14.5px] leading-relaxed text-slate-600">
                Dari mencatat kehadiran di pagi hari sampai menyusun laporan di akhir semester —
                semuanya bisa dikerjakan dari HP Anda, tanpa ribet.
              </p>
            </div>

            <div className="mt-10 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <article
                  key={f.title}
                  className="overflow-hidden rounded-[14px] border border-slate-900/80 bg-white"
                >
                  <div className="relative aspect-[16/10] border-b border-slate-900/15">
                    <FeaturePreview kind={f.preview} />
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-emerald-200 bg-emerald-50 text-emerald-700">
                        <f.icon size={16} />
                      </span>
                      <h3 className="display text-[16px]">{f.title}</h3>
                    </div>
                    <p className="desc mt-2.5 text-[13px] leading-relaxed text-slate-600">
                      {f.text}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- Cara pasang ---------- */}
        <section
          id="pasang"
          className="scroll-mt-16 border-y border-slate-900/10 bg-white/70 py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4">
            <div className="mx-auto max-w-[58ch] text-center">
              <p className="eyebrow text-emerald-600">Pemasangan</p>
              <h2 className="display mt-2.5 text-[28px] leading-tight sm:text-[36px]">
                Pasang di HP dalam tiga langkah
              </h2>
              <p className="desc mt-4 text-[14.5px] leading-relaxed text-slate-600">
                SiAjar adalah aplikasi web yang bisa dipasang seperti aplikasi biasa. Setelah
                terpasang, ikonnya muncul di layar utama dan seluruh fitur berjalan tanpa internet.
              </p>
            </div>

            <ol className="mt-10 grid gap-3.5 sm:grid-cols-3">
              {[
                {
                  title: "Buka SiAjar di peramban",
                  text: "Gunakan Chrome di Android atau Safari di iPhone. Aplikasi bisa langsung dicoba tanpa memasang apa pun.",
                },
                {
                  title: "Pilih “Tambahkan ke layar utama”",
                  text: "Di Chrome: menu tiga titik ⋮ → Tambahkan ke layar utama. Di iPhone: tombol Bagikan → Tambah ke Layar Utama.",
                },
                {
                  title: "Buka dari ikon SiAjar",
                  text: "Aplikasi terbuka layaknya aplikasi biasa. Semua data tersimpan di HP Anda dan tetap bisa diekspor ke Excel/PDF.",
                },
              ].map((step, i) => (
                <li
                  key={step.title}
                  className="rounded-[14px] border border-slate-900/80 bg-paper p-5"
                >
                  <span className="display flex h-9 w-9 items-center justify-center rounded-[9px] border border-slate-900 bg-slate-900 text-[15px] text-white">
                    {i + 1}
                  </span>
                  <h3 className="display mt-4 text-[16px]">{step.title}</h3>
                  <p className="desc mt-2 text-[13px] leading-relaxed text-slate-600">
                    {step.text}
                  </p>
                </li>
              ))}
            </ol>

            <div className="mt-8 flex justify-center">
              {installed ? (
                <a
                  href="/"
                  className="press inline-flex h-13 items-center justify-center gap-2 rounded-[10px] border border-slate-900 bg-slate-900 px-6 text-[15px] font-bold tracking-tight text-white hover:bg-slate-800"
                >
                  Buka Aplikasi <ArrowRight size={17} />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="press inline-flex h-13 items-center justify-center gap-2 rounded-[10px] border border-slate-900 bg-slate-900 px-6 text-[15px] font-bold tracking-tight text-white hover:bg-slate-800"
                >
                  <Download size={17} /> Unduh Aplikasi
                </button>
              )}
            </div>
          </div>
        </section>

        {/* ---------- Ajakan penutup ---------- */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4">
            <div className="overflow-hidden rounded-[18px] border border-slate-900 bg-slate-900 px-6 py-11 text-center text-white sm:px-10">
              <p className="eyebrow text-emerald-300">Mulai sekarang</p>
              <h2 className="display mx-auto mt-3 max-w-[24ch] text-[26px] leading-tight sm:text-[34px]">
                Siap merapikan administrasi mengajar?
              </h2>
              <p className="mx-auto mt-4 max-w-[54ch] text-[14px] leading-relaxed text-slate-300">
                Gratis, tanpa daftar akun, dan bisa dipakai hari ini juga. Data Anda tetap
                tersimpan di perangkat sendiri.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-2.5 sm:flex-row">
                {installed ? (
                  <a
                    href="/"
                    className="press inline-flex h-13 items-center justify-center gap-2 rounded-[10px] border border-white bg-white px-6 text-[15px] font-bold tracking-tight text-slate-900 hover:bg-slate-100"
                  >
                    Buka Aplikasi <ArrowRight size={17} />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="press inline-flex h-13 items-center justify-center gap-2 rounded-[10px] border border-white bg-white px-6 text-[15px] font-bold tracking-tight text-slate-900 hover:bg-slate-100"
                  >
                    <Download size={17} /> Unduh Aplikasi
                  </button>
                )}
              </div>
              <ul className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[12px] text-slate-300">
                {["Tanpa iklan", "Tanpa langganan", "Data di HP sendiri"].map((t) => (
                  <li key={t} className="flex items-center gap-1.5">
                    <Check size={13} className="text-emerald-300" /> {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>

      {/* ---------- Footer ---------- */}
      <footer className="border-t border-slate-900/10 py-9">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 text-center">
          <div className="flex items-center gap-3">
            <img src="/logo.svg" alt="" className="h-9 w-9 shrink-0" />
            <div className="text-left">
              <p className="display text-left text-[15px] leading-none">SiAjar</p>
              <p className="mt-1 text-left text-[11.5px] text-slate-500">
                Sistem Administrasi Pengajar
              </p>
            </div>
          </div>
          <p className="text-center text-[12px] leading-relaxed text-slate-500">
            Dibuat untuk guru · oleh Hudan Miftahurroji
          </p>
        </div>
      </footer>
    </div>
  );
}
