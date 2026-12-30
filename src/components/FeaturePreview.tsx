import type { ReactNode } from "react";
import { BellRing, Check, FileSpreadsheet, WifiOff } from "lucide-react";
import { cn } from "../lib/utils";

export type PreviewKey =
  | "absensi"
  | "jurnal"
  | "nilai"
  | "jadwal"
  | "kelas"
  | "perangkat"
  | "ekspor"
  | "arsip"
  | "offline";

export const PREVIEW_LABELS: Record<PreviewKey, string> = {
  absensi: "Absensi siswa",
  jurnal: "Jurnal harian",
  nilai: "Nilai & remedial",
  jadwal: "Jadwal ajar & pengingat",
  kelas: "Kelas & siswa",
  perangkat: "Perangkat ajar",
  ekspor: "Ekspor Excel & PDF",
  arsip: "Arsip semester",
  offline: "Mode offline",
};

function TopBar({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <p className="truncate font-mono text-[7.5px] font-medium tracking-[0.12em] text-slate-500 uppercase">
        {label}
      </p>
      <span className="h-1.5 w-1.5 shrink-0 rounded-[4px] bg-emerald-500" />
    </div>
  );
}

function MiniCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "rounded-[8px] border border-slate-900/15 bg-white px-2.5 py-2",
        className,
      )}
    >
      {children}
    </div>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-[5px] border border-slate-900/15 bg-paper px-1.5 py-0.5 font-mono text-[6.5px] tracking-wide text-slate-600">
      {children}
    </span>
  );
}

/* ---------- 1. Absensi ---------- */
function AbsensiPreview() {
  const rows: { name: string; status: "H" | "S" | "I" | "A" }[] = [
    { name: "Ahmad Fauzi", status: "H" },
    { name: "Aisyah Putri", status: "H" },
    { name: "Bilal Rahman", status: "S" },
    { name: "Dewi Lestari", status: "H" },
    { name: "Fikri Ananda", status: "I" },
  ];
  const active: Record<string, string> = {
    H: "border-emerald-500 bg-emerald-500 text-white",
    S: "border-amber-500 bg-amber-500 text-white",
    I: "border-sky-500 bg-sky-500 text-white",
    A: "border-rose-500 bg-rose-500 text-white",
  };
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <TopBar label="Absensi · VIII A · Selasa" />
      <div className="flex-1 space-y-1.5 overflow-hidden">
        {rows.map((r) => (
          <div
            key={r.name}
            className="flex items-center gap-2 rounded-[7px] border border-slate-900/15 bg-white px-2 py-1.5"
          >
            <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-[5px] border border-slate-900/15 bg-slate-100 text-[7px] font-bold text-slate-600">
              {r.name.charAt(0)}
            </span>
            <p className="min-w-0 flex-1 truncate text-[8.5px] font-bold tracking-tight text-slate-900">
              {r.name}
            </p>
            <div className="flex shrink-0 gap-1">
              {(["H", "S", "I", "A"] as const).map((k) => (
                <span
                  key={k}
                  className={cn(
                    "flex h-4 w-4 items-center justify-center rounded-[4px] border font-mono text-[6.5px] font-bold",
                    r.status === k
                      ? active[k]
                      : "border-slate-900/15 bg-white text-slate-400",
                  )}
                >
                  {k}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between rounded-[7px] bg-slate-900 px-2.5 py-1.5">
        <span className="font-mono text-[6.5px] tracking-[0.1em] text-white">
          HADIR 3 · SAKIT 1 · IZIN 1
        </span>
        <span className="font-mono text-[6.5px] text-emerald-300">60%</span>
      </div>
    </div>
  );
}

/* ---------- 2. Jurnal ---------- */
function JurnalPreview() {
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <TopBar label="Jurnal harian · Selasa, 14 Jan" />
      <MiniCard>
        <div className="flex items-start justify-between gap-2">
          <p className="text-[9px] leading-snug font-bold tracking-tight text-slate-900">
            Persamaan Linear Satu Variabel
          </p>
          <Chip>07:30</Chip>
        </div>
        <p className="mt-1 text-[7.5px] leading-relaxed text-slate-600">
          Tujuan: siswa mampu menyelesaikan PLSV dengan benar.
        </p>
        <p className="mt-0.5 text-[7.5px] leading-relaxed text-slate-600">
          Kegiatan: diskusi kelompok, latihan 5 soal.
        </p>
        <div className="mt-1.5 flex gap-1.5">
          <Chip>VIII A</Chip>
          <Chip>Matematika</Chip>
        </div>
      </MiniCard>
      <div className="flex-1 space-y-1.5 overflow-hidden">
        <MiniCard className="flex items-center gap-2">
          <Chip>IX B</Chip>
          <p className="min-w-0 flex-1 truncate text-[8.5px] font-bold tracking-tight text-slate-900">
            Pertidaksamaan Linear
          </p>
          <Chip>09:00</Chip>
        </MiniCard>
        <MiniCard className="flex items-center gap-2">
          <Chip>VIII A</Chip>
          <p className="min-w-0 flex-1 truncate text-[8.5px] font-bold tracking-tight text-slate-900">
            Latihan Soal Cerita
          </p>
          <Chip>10:15</Chip>
        </MiniCard>
      </div>
    </div>
  );
}

/* ---------- 3. Nilai ---------- */
function NilaiPreview() {
  const rows: { name: string; score: number; tone: string }[] = [
    { name: "Ahmad Fauzi", score: 88, tone: "text-emerald-700" },
    { name: "Aisyah Putri", score: 76, tone: "text-amber-700" },
    { name: "Bilal Rahman", score: 92, tone: "text-emerald-700" },
    { name: "Dewi Lestari", score: 68, tone: "text-rose-700" },
  ];
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <TopBar label="Nilai · VIII A · Ulangan Harian 2" />
      <MiniCard className="flex-1 space-y-1.5 py-1.5">
        {rows.map((r) => (
          <div key={r.name} className="flex items-center gap-2">
            <p className="min-w-0 flex-1 truncate text-[8.5px] font-bold tracking-tight text-slate-900">
              {r.name}
            </p>
            <div className="h-1 w-14 overflow-hidden rounded-[3px] border border-slate-900/15 bg-paper">
              <div
                className="h-full bg-emerald-400"
                style={{ width: `${r.score}%` }}
              />
            </div>
            <span className={cn("w-6 text-right font-mono text-[8px] font-bold", r.tone)}>
              {r.score}
            </span>
          </div>
        ))}
      </MiniCard>
      <div className="flex items-center justify-between rounded-[8px] border border-slate-900/15 bg-white px-2.5 py-1.5">
        <span className="font-mono text-[6.5px] tracking-[0.1em] text-slate-500">
          RATA-RATA 81,2
        </span>
        <span className="font-mono text-[6.5px] tracking-[0.1em] text-emerald-700">
          TUNTAS 24/27
        </span>
      </div>
    </div>
  );
}

/* ---------- 4. Jadwal & pengingat ---------- */
function JadwalPreview() {
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <TopBar label="Jadwal ajar · Selasa" />
      <div className="flex-1 space-y-1.5 overflow-hidden">
        {[
          { time: "07:30", cls: "VIII A", room: "Ruang 3" },
          { time: "09:00", cls: "IX B", room: "Ruang 1" },
          { time: "10:15", cls: "VIII A", room: "Ruang 3" },
        ].map((s) => (
          <div
            key={s.time}
            className="flex items-center gap-2 rounded-[8px] border border-slate-900/15 bg-white px-2.5 py-2"
          >
            <span className="w-7 shrink-0 font-mono text-[8.5px] font-bold text-slate-900 tabular-nums">
              {s.time}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[8.5px] font-bold tracking-tight text-slate-900">
                Matematika
              </p>
              <p className="truncate text-[7px] text-slate-500">
                {s.cls} · {s.room}
              </p>
            </div>
            <Chip>90&apos;</Chip>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 rounded-[8px] bg-slate-900 px-2.5 py-2 text-white">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border border-white/20 bg-white/10 text-emerald-300">
          <BellRing size={10} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[8px] font-bold tracking-tight">
            Pengingat · Matematika VIII A
          </p>
          <p className="truncate font-mono text-[6.5px] text-slate-300">
            07:30 · mulai 15 menit lagi
          </p>
        </div>
      </div>
    </div>
  );
}

/* ---------- 5. Kelas & siswa ---------- */
function KelasPreview() {
  const classes = [
    { name: "VIII A", count: 27, initials: ["A", "A", "B", "D"] },
    { name: "IX B", count: 25, initials: ["F", "H", "I", "M"] },
  ];
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <TopBar label="Kelas & siswa" />
      <div className="flex-1 space-y-1.5 overflow-hidden">
        {classes.map((c) => (
          <MiniCard key={c.name}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[9.5px] font-extrabold tracking-tight text-slate-900">
                {c.name}
              </p>
              <Chip>{c.count} siswa</Chip>
            </div>
            <div className="mt-1.5 flex items-center gap-1">
              {c.initials.map((t, i) => (
                <span
                  key={i}
                  className="flex h-4 w-4 items-center justify-center rounded-[5px] border border-slate-900/15 bg-paper text-[6.5px] font-bold text-slate-600"
                >
                  {t}
                </span>
              ))}
              <span className="ml-1 font-mono text-[6.5px] text-slate-400">
                +{c.count - c.initials.length} lainnya
              </span>
            </div>
            <p className="mt-1.5 text-[7px] text-slate-500">Matematika · Semester Ganjil</p>
          </MiniCard>
        ))}
      </div>
    </div>
  );
}

/* ---------- 6. Perangkat ajar ---------- */
function PerangkatPreview() {
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <TopBar label="Perangkat ajar" />
      <div className="flex gap-1 overflow-hidden">
        {["Kalender", "Prota", "Prosem", "Modul"].map((t, i) => (
          <span
            key={t}
            className={cn(
              "rounded-[6px] border px-1.5 py-1 font-mono text-[6.5px] tracking-wide",
              i === 1
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-900/15 bg-white text-slate-500",
            )}
          >
            {t}
          </span>
        ))}
      </div>
      <div className="flex-1 space-y-1.5 overflow-hidden">
        {[
          { title: "Bilangan Bulat & Pecahan", jp: "18 JP" },
          { title: "Aljabar Linear", jp: "24 JP" },
          { title: "Geometri Dasar", jp: "20 JP" },
        ].map((r) => (
          <div
            key={r.title}
            className="flex items-center gap-2 rounded-[8px] border border-slate-900/15 bg-white px-2.5 py-2"
          >
            <span className="h-1 w-1 shrink-0 rounded-[3px] bg-emerald-500" />
            <p className="min-w-0 flex-1 truncate text-[8.5px] font-bold tracking-tight text-slate-900">
              {r.title}
            </p>
            <Chip>{r.jp}</Chip>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- 7. Ekspor ---------- */
function EksporPreview() {
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <TopBar label="Ekspor laporan" />
      <div className="flex gap-1.5">
        <span className="flex flex-1 items-center justify-center gap-1 rounded-[7px] border border-slate-900/20 bg-white py-1.5 font-mono text-[7px] font-bold tracking-wide text-slate-900">
          <FileSpreadsheet size={9} className="text-emerald-700" /> EXCEL
        </span>
        <span className="flex flex-1 items-center justify-center gap-1 rounded-[7px] border border-slate-900/20 bg-white py-1.5 font-mono text-[7px] font-bold tracking-wide text-slate-900">
          <FileSpreadsheet size={9} className="text-rose-700" /> PDF
        </span>
      </div>
      <div className="flex flex-1 overflow-hidden rounded-[8px] border border-slate-900/20 bg-white p-2.5">
        <div className="flex w-full flex-col">
          <div className="flex items-center gap-2">
            <span className="h-5 w-5 shrink-0 rounded-[5px] border border-slate-900/20 bg-paper" />
            <div className="min-w-0">
              <p className="truncate text-[7.5px] font-extrabold tracking-tight text-slate-900">
                LAPORAN REKAP KEHADIRAN
              </p>
              <p className="truncate font-mono text-[6px] text-slate-500">
                Kelas VIII A · Semester Ganjil
              </p>
            </div>
          </div>
          <div className="mt-1.5 h-px bg-slate-900/15" />
          <div className="mt-1.5 space-y-1">
            {["Ahmad Fauzi", "Aisyah Putri", "Bilal Rahman"].map((n, i) => (
              <div key={n} className="flex items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-[7px] text-slate-700">{n}</p>
                <span className="font-mono text-[6.5px] text-slate-500">
                  {[26, 25, 24][i]}/26
                </span>
              </div>
            ))}
          </div>
          <div className="mt-auto flex items-end justify-between pt-1.5">
            <div className="w-14 border-t border-slate-900/25 pt-0.5 text-center font-mono text-[5.5px] text-slate-500">
              Guru
            </div>
            <div className="w-16 border-t border-slate-900/25 pt-0.5 text-center font-mono text-[5.5px] text-slate-500">
              Kepala Sekolah
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- 8. Arsip ---------- */
function ArsipPreview() {
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <TopBar label="Arsip semester" />
      <MiniCard>
        <div className="flex items-center justify-between gap-2">
          <p className="text-[9px] font-extrabold tracking-tight text-slate-900">
            2024/2025 · Genap
          </p>
          <Chip>ARSIP</Chip>
        </div>
        <p className="mt-1 font-mono text-[6.5px] text-slate-500">
          Diarsipkan 28 Jun · 2 kelas · 52 siswa
        </p>
        <div className="mt-1.5 flex gap-1.5">
          <span className="rounded-[6px] border border-slate-900 bg-slate-900 px-2 py-1 font-mono text-[6.5px] text-white">
            PULIHKAN
          </span>
          <span className="rounded-[6px] border border-slate-900/20 bg-white px-2 py-1 font-mono text-[6.5px] text-slate-600">
            UNDUH
          </span>
        </div>
      </MiniCard>
      <div className="flex-1 overflow-hidden">
        <MiniCard className="opacity-70">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[9px] font-extrabold tracking-tight text-slate-900">
              2024/2025 · Ganjil
            </p>
            <Chip>ARSIP</Chip>
          </div>
          <p className="mt-1 font-mono text-[6.5px] text-slate-500">
            Diarsipkan 20 Des · 2 kelas · 50 siswa
          </p>
        </MiniCard>
      </div>
    </div>
  );
}

/* ---------- 9. Offline ---------- */
function OfflinePreview() {
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <TopBar label="Mode offline" />
      <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-[8px] border border-slate-900/15 bg-white px-3 py-2 text-center">
        <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-slate-900 bg-slate-900 text-emerald-300">
          <WifiOff size={15} />
        </span>
        <p className="text-[9px] leading-snug font-extrabold tracking-tight text-slate-900">
          Tetap jalan tanpa internet
        </p>
        <p className="text-[7px] leading-relaxed text-slate-500">
          Terpasang di layar utama, dibuka seperti aplikasi biasa.
        </p>
      </div>
      <div className="flex gap-1.5">
        {["Absensi", "Jurnal", "Ekspor PDF"].map((t) => (
          <span
            key={t}
            className="flex flex-1 items-center justify-center gap-1 rounded-[6px] border border-emerald-200 bg-emerald-50 px-1.5 py-1 font-mono text-[6px] tracking-wide text-emerald-800"
          >
            <Check size={8} /> {t}
          </span>
        ))}
      </div>
    </div>
  );
}

const PREVIEWS: Record<PreviewKey, () => ReactNode> = {
  absensi: AbsensiPreview,
  jurnal: JurnalPreview,
  nilai: NilaiPreview,
  jadwal: JadwalPreview,
  kelas: KelasPreview,
  perangkat: PerangkatPreview,
  ekspor: EksporPreview,
  arsip: ArsipPreview,
  offline: OfflinePreview,
};

/** Gambaran mini tampilan fitur — dipakai di karousel hero & kartu fitur */
export function FeaturePreview({ kind, className }: { kind: PreviewKey; className?: string }) {
  const Body = PREVIEWS[kind];
  return (
    <div
      aria-hidden
      className={cn("relative h-full w-full overflow-hidden bg-paper select-none", className)}
    >
      <Body />
    </div>
  );
}
