import type { AppData, CalendarEvent, CalendarType, ProgramItem, TeachingData } from "./types";
import { MONTHS, addDaysISO, parseISO } from "./utils";

export const SEMESTER_OPTIONS = ["Ganjil", "Genap"] as const;

export const SEMESTER_MONTHS: Record<string, string[]> = {
  Ganjil: ["Juli", "Agustus", "September", "Oktober", "November", "Desember"],
  Genap: ["Januari", "Februari", "Maret", "April", "Mei", "Juni"],
};

export const CAL_TYPE_META: Record<CalendarType, { label: string; badge: string }> = {
  awal: { label: "Awal semester", badge: "bg-sky-100 text-sky-700" },
  ujian: { label: "Ujian / asesmen", badge: "bg-amber-100 text-amber-700" },
  libur: { label: "Libur", badge: "bg-rose-100 text-rose-700" },
  kegiatan: { label: "Kegiatan", badge: "bg-emerald-100 text-emerald-700" },
  akhir: { label: "Akhir semester", badge: "bg-violet-100 text-violet-700" },
  lain: { label: "Lain-lain", badge: "bg-slate-100 text-slate-600" },
};

export const CAL_TYPE_ORDER: CalendarType[] = [
 "awal",
 "ujian",
 "libur",
 "kegiatan",
 "akhir",
 "lain",
];

const MONTH_INDEX: Record<string, number> = Object.fromEntries(
  MONTHS.map((name, i) => [name, i]),
);

function parseYearRange(academicYear: string): [number, number] {
  const m = academicYear.match(/(\d{4})\s*[/-]\s*(\d{4})/);
  if (m) return [parseInt(m[1], 10), parseInt(m[2], 10)];
  const y = new Date().getFullYear();
  return [y, y + 1];
}

/** Bulan-bulan semester berjalan beserta tahunnya */
export function semesterMonths(academicYear: string, semester: string) {
  const [y1, y2] = parseYearRange(academicYear);
  const names = SEMESTER_MONTHS[semester] ?? SEMESTER_MONTHS.Ganjil;
  const year = semester === "Genap" ? y2 : y1;
  return names.map((name) => ({ name, index: MONTH_INDEX[name] ?? 0, year }));
}

/** Awal pekan (Senin) sebagai timestamp */
function weekStart(date: Date): number {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dow = (d.getDay() + 6) % 7; // Senin = 0
  d.setDate(d.getDate() - dow);
  return d.getTime();
}

/** Awal pekan yang beririsan dengan satu bulan */
export function weeksOfMonth(year: number, monthIndex: number): number[] {
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const weeks = new Set<number>();
  for (let day = 1; day <= lastDay; day++) {
    weeks.add(weekStart(new Date(year, monthIndex, day)));
  }
  return [...weeks].sort((a, b) => a - b);
}

const NON_EFFECTIVE_TYPES: CalendarType[] = ["awal", "ujian", "libur", "kegiatan", "akhir"];

/** Analisis pekan efektif semester berjalan untuk satu kelas */
export function pekanEfektif(data: AppData, classId: string) {
  const months = semesterMonths(data.settings.academicYear, data.settings.semester);
  const blockedWeeks = new Set<number>();

  data.calendarEvents
    .filter((e) => NON_EFFECTIVE_TYPES.includes(e.type))
    .forEach((e) => {
      const end = e.endDate && e.endDate >= e.date ? e.endDate : e.date;
      let cur = e.date;
      let guard = 0;
      while (cur <= end && guard < 120) {
        blockedWeeks.add(weekStart(parseISO(cur)));
        cur = addDaysISO(cur, 1);
        guard++;
      }
    });

  const jpMingguan = data.schedules.filter((s) => s.classId === classId).length;

  const rows = months.map(({ name, index, year }) => {
    const weeks = weeksOfMonth(year, index);
    const tidakEfektif = weeks.filter((w) => blockedWeeks.has(w)).length;
    const efektif = Math.max(0, weeks.length - tidakEfektif);
    return {
      month: name,
      pekan: weeks.length,
      tidakEfektif,
      efektif,
      jam: efektif * jpMingguan,
    };
  });

  const totals = rows.reduce(
    (acc, r) => ({
      pekan: acc.pekan + r.pekan,
      tidakEfektif: acc.tidakEfektif + r.tidakEfektif,
      efektif: acc.efektif + r.efektif,
      jam: acc.jam + r.jam,
    }),
    { pekan: 0, tidakEfektif: 0, efektif: 0, jam: 0 },
  );

  return { rows, totals, jpMingguan };
}

/** Urutkan acara kalender berdasarkan tanggal */
export function sortedEvents(events: CalendarEvent[]): CalendarEvent[] {
  return [...events].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Urutkan item program berdasarkan urutan bulan semester */
export function sortProgramItems(items: ProgramItem[], semester: string): ProgramItem[] {
  const order = SEMESTER_MONTHS[semester] ?? SEMESTER_MONTHS.Ganjil;
  return [...items].sort(
    (a, b) => order.indexOf(a.month) - order.indexOf(b.month),
  );
}

/** Tipe data mengajar yang dipakai untuk arsip (impor ulang tipe agar tidak bentrok) */
export type SnapshotLike = TeachingData;
