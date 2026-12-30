import type { AppData, AttStatus, AttendanceRecord, ClassRoom, Grade, Student } from "./types";

export const STATUS_META: Record<
  AttStatus,
  { label: string; short: string; solid: string; soft: string; text: string }
> = {
  hadir: {
    label: "Hadir",
    short: "H",
    solid: "bg-emerald-500 text-white border-emerald-500",
    soft: "bg-emerald-50 text-emerald-700 border-emerald-200",
    text: "text-emerald-600",
  },
  sakit: {
    label: "Sakit",
    short: "S",
    solid: "bg-amber-500 text-white border-amber-500",
    soft: "bg-amber-50 text-amber-700 border-amber-200",
    text: "text-amber-600",
  },
  izin: {
    label: "Izin",
    short: "I",
    solid: "bg-sky-500 text-white border-sky-500",
    soft: "bg-sky-50 text-sky-700 border-sky-200",
    text: "text-sky-600",
  },
  alpa: {
    label: "Alpa",
    short: "A",
    solid: "bg-rose-500 text-white border-rose-500",
    soft: "bg-rose-50 text-rose-700 border-rose-200",
    text: "text-rose-600",
  },
};

export const STATUS_ORDER: AttStatus[] = ["hadir", "sakit", "izin", "alpa"];

export function classStudents(data: AppData, classId: string): Student[] {
  return data.students
    .filter((s) => s.classId === classId)
    .sort((a, b) => a.name.localeCompare(b.name, "id"));
}

export function findClass(data: AppData, classId: string): ClassRoom | undefined {
  return data.classes.find((c) => c.id === classId);
}

export function className(data: AppData, classId: string): string {
  return findClass(data, classId)?.name ?? "Kelas";
}

export function findAttendance(
  data: AppData,
  classId: string,
  date: string,
): AttendanceRecord | undefined {
  return data.attendance.find((a) => a.classId === classId && a.date === date);
}

export function presenceSummary(record: AttendanceRecord | undefined) {
  const counts: Record<AttStatus, number> = { hadir: 0, sakit: 0, izin: 0, alpa: 0 };
  if (record) {
    Object.values(record.records).forEach((st) => {
      if (st in counts) counts[st]++;
    });
  }
  const total = counts.hadir + counts.sakit + counts.izin + counts.alpa;
  const pct = total ? Math.round((counts.hadir / total) * 100) : 0;
  return { ...counts, total, pct };
}

export function studentAttendanceStats(data: AppData, student: Student) {
  const counts: Record<AttStatus, number> = { hadir: 0, sakit: 0, izin: 0, alpa: 0 };
  data.attendance.forEach((rec) => {
    if (rec.classId !== student.classId) return;
    const st = rec.records[student.id];
    if (st && st in counts) counts[st]++;
  });
  const total = counts.hadir + counts.sakit + counts.izin + counts.alpa;
  const pct = total ? Math.round((counts.hadir / total) * 100) : 0;
  return { ...counts, total, pct };
}

/** Attendance percentage for today across all classes that have a record */
export function todayPresence(data: AppData, date: string) {
  let hadir = 0;
  let total = 0;
  data.attendance
    .filter((a) => a.date === date)
    .forEach((a) => {
      const s = presenceSummary(a);
      hadir += s.hadir;
      total += s.total;
    });
  return { hadir, total, pct: total ? Math.round((hadir / total) * 100) : 0 };
}

export function assessmentsOf(data: AppData, classId: string) {
  return data.assessments
    .filter((a) => a.classId === classId)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function gradeOf(data: AppData, assessmentId: string, studentId: string): Grade | undefined {
  return data.grades.find((g) => g.assessmentId === assessmentId && g.studentId === studentId);
}

export function assessmentStats(data: AppData, assessmentId: string) {
  const scores = data.grades.filter((g) => g.assessmentId === assessmentId).map((g) => g.score);
  if (scores.length === 0) return { count: 0, avg: 0, max: 0, min: 0 };
  const sum = scores.reduce((a, b) => a + b, 0);
  return {
    count: scores.length,
    avg: Math.round((sum / scores.length) * 10) / 10,
    max: Math.max(...scores),
    min: Math.min(...scores),
  };
}

/** Weighted final score for one student in one class */
export function finalScore(data: AppData, classId: string, studentId: string): number | null {
  const assessments = data.assessments.filter((a) => a.classId === classId);
  let totalWeight = 0;
  let weighted = 0;
  assessments.forEach((a) => {
    const g = gradeOf(data, a.id, studentId);
    if (!g) return;
    const w = a.weight > 0 ? a.weight : 1;
    weighted += g.score * w;
    totalWeight += w;
  });
  if (totalWeight === 0) return null;
  return Math.round((weighted / totalWeight) * 10) / 10;
}

export function classRanking(data: AppData, classId: string) {
  const rows = classStudents(data, classId).map((student) => ({
    student,
    final: finalScore(data, classId, student.id),
  }));
  const ranked = [...rows].sort((a, b) => (b.final ?? -1) - (a.final ?? -1));
  const rankMap = new Map<string, number>();
  ranked.forEach((r, i) => rankMap.set(r.student.id, i + 1));
  return { rows, rankMap };
}


/** Tanggal absensi satu kelas dalam satu bulan (YYYY-MM), urut naik */
export function attendanceDatesOfMonth(data: AppData, classId: string, month: string): string[] {
  return data.attendance
    .filter((a) => a.classId === classId && a.date.startsWith(month))
    .map((a) => a.date)
    .sort();
}

/** Rekap kehadiran bulanan: matriks siswa × tanggal */
export function monthlyAttendance(data: AppData, classId: string, month: string) {
  const usulan = data.attendance.filter(
    (a) => a.classId === classId && a.date.startsWith(month),
  );
  const byDate = new Map(usulan.map((r) => [r.date, r]));
  const dates = [...byDate.keys()].sort();

  const rows = classStudents(data, classId).map((student) => {
    const counts: Record<AttStatus, number> = { hadir: 0, sakit: 0, izin: 0, alpa: 0 };
    const cells = dates.map((d) => {
      const st = byDate.get(d)?.records[student.id] ?? null;
      if (st && st in counts) counts[st]++;
      return st;
    });
    const total = counts.hadir + counts.sakit + counts.izin + counts.alpa;
    const pct = total ? Math.round((counts.hadir / total) * 100) : 0;
    return { student, cells, ...counts, total, pct };
  });

  return { dates, rows };
}
