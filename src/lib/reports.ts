import type {
  AppData,
  ArchiveRecord,
  CalendarEvent,
  JournalEntry,
  LessonPlan,
  ProgramItem,
} from "./types";
import {
  reportBaseName,
  reportMeta,
  reportSignature,
  withLetterhead,
  type ReportData,
} from "./export";
import {
  classRanking,
  classStudents,
  findAttendance,
  findClass,
  finalScore,
  gradeOf,
  monthlyAttendance,
  presenceSummary,
  STATUS_META,
  studentAttendanceStats,
} from "./stats";
import {
  CAL_TYPE_META,
  SEMESTER_MONTHS,
  pekanEfektif,
  semesterMonths,
  sortProgramItems,
} from "./perangkat";
import {
  MONTHS,
  dayNameOf,
  formatDateShort,
  formatNumber,
  toISO,
} from "./utils";

function monthLabel(month: string): string {
  const [y, m] = month.split("-");
  const idx = parseInt(m, 10) - 1;
  return `${MONTHS[idx] ?? m} ${y}`;
}

/* ------------------------------------------------------------------ *
 *  Kehadiran
 * ------------------------------------------------------------------ */

/** Rekap kehadiran satu kelas */
export function attendanceReport(data: AppData, classId: string): ReportData {
  const cls = findClass(data, classId);
  const students = classStudents(data, classId);
  const sessions = data.attendance.filter((a) => a.classId === classId).length;
  const rows = students.map((s) => ({ student: s, stats: studentAttendanceStats(data, s) }));
  const avg = students.length
    ? Math.round(rows.reduce((sum, r) => sum + r.stats.pct, 0) / students.length)
    : 0;

  return withLetterhead(
    {
      filename: reportBaseName("Rekap-Absensi", cls?.name),
      sheetName: `Absensi ${cls?.name ?? ""}`.trim(),
      title: "Rekap Kehadiran Siswa",
      subtitle: `${cls?.name ?? "Kelas"} · ${cls?.subject ?? "-"} · ${sessions} pertemuan`,
      meta: [
        ...reportMeta(data),
        { label: "Kelas", value: `${cls?.name ?? "-"} (${cls?.subject ?? "-"})` },
        { label: "Pertemuan", value: `${sessions} kali` },
      ],
      columns: [
        { header: "No", width: 5, align: "center" },
        { header: "Nama siswa", width: 30, align: "left" },
        { header: "NIS", width: 13, align: "center" },
        { header: "Hadir", width: 8, align: "center" },
        { header: "Sakit", width: 8, align: "center" },
        { header: "Izin", width: 8, align: "center" },
        { header: "Alpa", width: 8, align: "center" },
        { header: "Kehadiran (%)", width: 14, align: "center" },
      ],
      body: rows.map(({ student, stats }, i) => [
        i + 1,
        student.name,
        student.nis || "-",
        stats.hadir,
        stats.sakit,
        stats.izin,
        stats.alpa,
        `${stats.pct}%`,
      ]),
      summary: `Rata-rata kehadiran kelas ${avg}%  ·  ${students.length} siswa  ·  ${sessions} pertemuan tercatat`,
      signature: reportSignature(data),
    },
    data,
  );
}

/** Rekap kehadiran bulanan (matriks tanggal × siswa) */
export function attendanceMonthlyReport(
  data: AppData,
  classId: string,
  month: string,
): ReportData {
  const cls = findClass(data, classId);
  const { dates, rows } = monthlyAttendance(data, classId, month);
  const dateColumns = dates;
  const avg = rows.length
    ? Math.round(rows.reduce((sum, r) => sum + r.pct, 0) / rows.length)
    : 0;

  return withLetterhead(
    {
      filename: reportBaseName("Rekap-Absensi-Bulanan", `${cls?.name ?? ""} ${month}`),
      sheetName: `Absensi ${monthLabel(month)}`.trim(),
      title: "Rekap Kehadiran Bulanan",
      subtitle: `${cls?.name ?? "Kelas"} · ${cls?.subject ?? "-"} · ${monthLabel(month)} · ${dateColumns.length} pertemuan`,
      meta: [
        ...reportMeta(data),
        { label: "Kelas", value: `${cls?.name ?? "-"} (${cls?.subject ?? "-"})` },
        { label: "Bulan", value: `${monthLabel(month)} · ${dateColumns.length} pertemuan` },
      ],
      columns: [
        { header: "No", width: 4, align: "center" },
        { header: "Nama siswa", width: 24, align: "left" },
        ...dateColumns.map((d) => ({
          header: `${parseInt(d.slice(8, 10), 10)}/${parseInt(d.slice(5, 7), 10)}`,
          width: 5,
          align: "center" as const,
        })),
        { header: "H", width: 5, align: "center" },
        { header: "S", width: 5, align: "center" },
        { header: "I", width: 5, align: "center" },
        { header: "A", width: 5, align: "center" },
        { header: "%", width: 7, align: "center" },
      ],
      body: rows.map((r, i) => [
        i + 1,
        r.student.name,
        ...r.cells.map((st) => (st ? STATUS_META[st].short : "-")),
        r.hadir,
        r.sakit,
        r.izin,
        r.alpa,
        r.total ? `${r.pct}%` : "-",
      ]),
      summary: `Rata-rata kehadiran ${avg}%  ·  ${rows.length} siswa  ·  ${dateColumns.length} pertemuan pada ${monthLabel(month)}`,
      landscape: true,
      signature: reportSignature(data),
    },
    data,
  );
}

/* ------------------------------------------------------------------ *
 *  Nilai & remedial
 * ------------------------------------------------------------------ */

/** Rekap nilai satu kelas */
export function gradesReport(data: AppData, classId: string): ReportData {
  const cls = findClass(data, classId);
  const kktp = data.settings.kktp || 75;
  const assessments = data.assessments
    .filter((a) => a.classId === classId)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const ranking = classRanking(data, classId);
  const sorted = [...ranking.rows].sort(
    (a, b) =>
      (ranking.rankMap.get(a.student.id) ?? 99) - (ranking.rankMap.get(b.student.id) ?? 99),
  );
  const finals = sorted.map((r) => r.final).filter((f): f is number => f !== null);
  const avg = finals.length
    ? Math.round((finals.reduce((a, b) => a + b, 0) / finals.length) * 10) / 10
    : 0;
  const tuntas = finals.filter((f) => f >= kktp).length;

  return withLetterhead(
    {
      filename: reportBaseName("Rekap-Nilai", cls?.name),
      sheetName: `Nilai ${cls?.name ?? ""}`.trim(),
      title: "Rekap Nilai Siswa",
      subtitle: `${cls?.name ?? "Kelas"} · ${cls?.subject ?? "-"} · KKTP ${kktp}`,
      meta: [
        ...reportMeta(data),
        { label: "Kelas", value: `${cls?.name ?? "-"} (${cls?.subject ?? "-"})` },
        { label: "KKTP", value: String(kktp) },
      ],
      columns: [
        { header: "No", width: 5, align: "center" },
        { header: "Nama siswa", width: 25, align: "left" },
        { header: "NIS", width: 12, align: "center" },
        ...assessments.map((a) => ({
          header: `${a.title}\n(bobot ${a.weight})`,
          width: 16,
          align: "center" as const,
        })),
        { header: "Nilai akhir", width: 13, align: "center" },
        { header: "Keterangan", width: 18, align: "center" },
      ],
      body: sorted.map(({ student, final }) => [
        ranking.rankMap.get(student.id) ?? "-",
        student.name,
        student.nis || "-",
        ...assessments.map((a) => {
          const g = gradeOf(data, a.id, student.id);
          return g ? g.score : "-";
        }),
        final ?? "-",
        final === null ? "-" : final >= kktp ? "Tuntas" : "Perlu bimbingan",
      ]),
      summary: `Rata-rata kelas ${formatNumber(avg)}  ·  ${tuntas} dari ${finals.length} siswa tuntas  ·  KKTP ${kktp}`,
      landscape: assessments.length > 3,
      signature: reportSignature(data),
    },
    data,
  );
}

/** Daftar siswa untuk program remedial & pengayaan */
export function remedialReport(
  data: AppData,
  classId: string,
  scopeId: string,
  note: string,
): ReportData {
  const cls = findClass(data, classId);
  const kktp = data.settings.kktp || 75;
  const assessment =
    scopeId === "final" ? null : data.assessments.find((a) => a.id === scopeId) ?? null;
  const scopeLabel = assessment ? assessment.title : "Nilai akhir (gabungan)";

  const rows = classStudents(data, classId)
    .map((student) => ({
      student,
      score: assessment
        ? gradeOf(data, assessment.id, student.id)?.score ?? null
        : finalScore(data, classId, student.id),
    }))
    .filter((r): r is { student: (typeof r)["student"]; score: number } => r.score !== null)
    .sort((a, b) => a.score - b.score);

  const remedial = rows.filter((r) => r.score < kktp);
  const enrichment = rows.filter((r) => r.score >= kktp);
  const pct = rows.length ? Math.round((enrichment.length / rows.length) * 100) : 0;

  return withLetterhead(
    {
      filename: reportBaseName("Remedial-Pengayaan", `${cls?.name ?? ""} ${scopeLabel}`),
      sheetName: "Remedial & Pengayaan",
      title: "Program Remedial dan Pengayaan",
      subtitle: `${cls?.name ?? "Kelas"} · ${cls?.subject ?? "-"} · ${scopeLabel}`,
      meta: [
        ...reportMeta(data),
        { label: "Kelas", value: `${cls?.name ?? "-"} (${cls?.subject ?? "-"})` },
        { label: "Lingkup penilaian", value: scopeLabel },
        { label: "KKTP", value: String(kktp) },
        { label: "Ketuntasan", value: `${enrichment.length} dari ${rows.length} siswa (${pct}%)` },
      ],
      columns: [
        { header: "No", width: 5, align: "center" },
        { header: "Nama siswa", width: 28, align: "left" },
        { header: "NIS", width: 12, align: "center" },
        { header: "Nilai", width: 9, align: "center" },
        { header: "Kategori", width: 13, align: "center" },
        { header: "Tindak lanjut", width: 33, align: "left" },
      ],
      body: rows.map((r, i) => [
        i + 1,
        r.student.name,
        r.student.nis || "-",
        r.score,
        r.score < kktp ? "Remedial" : "Pengayaan",
        r.score < kktp
          ? "Bimbingan individual dan pengulangan materi di bawah KKTP"
          : "Tugas pengayaan mandiri / menjadi tutor sebaya",
      ]),
      summary: `${remedial.length} siswa remedial  ·  ${enrichment.length} siswa pengayaan  ·  KKTP ${kktp}`,
      notes: note.trim() ? [note.trim()] : undefined,
      signature: reportSignature(data),
    },
    data,
  );
}

/* ------------------------------------------------------------------ *
 *  Jurnal
 * ------------------------------------------------------------------ */

/** Jurnal mengajar (mengikuti filter yang sedang aktif) */
export function journalReport(
  data: AppData,
  entries: JournalEntry[],
  filterLabel: string,
): ReportData {
  const classSet = new Set(entries.map((e) => e.classId));

  return withLetterhead(
    {
      filename: reportBaseName("Jurnal-Mengajar", filterLabel),
      sheetName: "Jurnal Mengajar",
      title: "Jurnal Mengajar Harian",
      subtitle: `${filterLabel} · ${entries.length} catatan`,
      meta: [
        ...reportMeta(data),
        { label: "Filter kelas", value: filterLabel },
        { label: "Jumlah catatan", value: `${entries.length} catatan` },
      ],
      columns: [
        { header: "No", width: 5, align: "center" },
        { header: "Tanggal", width: 17, align: "center" },
        { header: "Hari", width: 10, align: "center" },
        { header: "Kelas", width: 12, align: "left" },
        { header: "Mapel", width: 16, align: "left" },
        { header: "Topik / Materi", width: 30, align: "left" , justify: true },
        { header: "Tujuan Pembelajaran", width: 32, align: "left" , justify: true },
        { header: "Kegiatan", width: 35, align: "left" , justify: true },
        { header: "Catatan / Kendala", width: 25, align: "left" , justify: true },
        { header: "Kehadiran", width: 15, align: "center" },
      ],
      body: entries.map((j, i) => {
        const cls = data.classes.find((c) => c.id === j.classId);
        const att = findAttendance(data, j.classId, j.date);
        const sum = att ? presenceSummary(att) : null;
        return [
          i + 1,
          formatDateShort(j.date),
          dayNameOf(j.date),
          cls?.name ?? "-",
          cls?.subject ?? "-",
          j.topic || "-",
          j.goal || "-",
          j.activity || "-",
          j.notes || "-",
          sum ? `${sum.hadir}/${sum.total} (${sum.pct}%)` : "-",
        ];
      }),
      summary: `Total ${entries.length} catatan  ·  ${classSet.size} kelas  ·  dibuat dengan SiAjar`,
      landscape: true,
      signature: reportSignature(data),
    },
    data,
  );
}

/* ------------------------------------------------------------------ *
 *  Perangkat pembelajaran
 * ------------------------------------------------------------------ */

/** Kalender pendidikan */
export function calendarReport(data: AppData, events: CalendarEvent[]): ReportData {
  return withLetterhead(
    {
      filename: reportBaseName("Kalender-Pendidikan"),
      sheetName: "Kalender Pendidikan",
      title: "Kalender Pendidikan",
      subtitle: `${events.length} kegiatan · Tahun ajaran ${data.settings.academicYear} · Semester ${data.settings.semester}`,
      meta: [
        ...reportMeta(data),
        { label: "Jumlah kegiatan", value: `${events.length} kegiatan` },
      ],
      columns: [
        { header: "No", width: 5, align: "center" },
        { header: "Tanggal", width: 20, align: "center" },
        { header: "Kegiatan", width: 34, align: "left" },
        { header: "Jenis", width: 15, align: "center" },
        { header: "Keterangan", width: 26, align: "left" },
      ],
      body: events.map((e, i) => [
        i + 1,
        e.endDate && e.endDate !== e.date
          ? `${formatDateShort(e.date)} – ${formatDateShort(e.endDate)}`
          : formatDateShort(e.date),
        e.title,
        CAL_TYPE_META[e.type]?.label ?? "Lain-lain",
        e.note || "-",
      ]),
      summary: `Total ${events.length} kegiatan tercatat pada kalender pendidikan`,
      signature: reportSignature(data),
    },
    data,
  );
}

/** Program Tahunan (Prota) */
export function protaReport(
  data: AppData,
  classId: string,
  semester: string,
  allItems: ProgramItem[],
): ReportData {
  const cls = findClass(data, classId);
  const items = sortProgramItems(
    allItems.filter((p) => p.classId === classId && p.semester === semester),
    semester,
  );
  const totalJp = items.reduce((sum, p) => sum + (Number(p.jp) || 0), 0);

  return withLetterhead(
    {
      filename: reportBaseName("Prota", `${cls?.name ?? ""} ${semester}`),
      sheetName: "Program Tahunan",
      title: "Program Tahunan (Prota)",
      subtitle: `${cls?.name ?? "Kelas"} · ${cls?.subject ?? "-"} · Semester ${semester}`,
      meta: [
        ...reportMeta(data),
        { label: "Kelas", value: `${cls?.name ?? "-"} (${cls?.subject ?? "-"})` },
        { label: "Semester", value: semester },
      ],
      columns: [
        { header: "No", width: 5, align: "center" },
        { header: "Unit / Materi Pembelajaran", width: 44, align: "left" },
        { header: "Alokasi (JP)", width: 13, align: "center" },
        { header: "Bulan", width: 14, align: "center" },
        { header: "Keterangan", width: 24, align: "left" },
      ],
      body: items.map((p, i) => [
        i + 1,
        p.unit || "-",
        Number(p.jp) || 0,
        p.month || "-",
        p.note || "-",
      ]),
      summary: `${items.length} unit pembelajaran  ·  total alokasi ${totalJp} JP  ·  Semester ${semester}`,
      signature: reportSignature(data),
    },
    data,
  );
}

/** Program Semester (Prosem) */
export function prosemReport(
  data: AppData,
  classId: string,
  semester: string,
  allItems: ProgramItem[],
): ReportData {
  const cls = findClass(data, classId);
  const items = sortProgramItems(
    allItems.filter((p) => p.classId === classId && p.semester === semester),
    semester,
  );
  const order = SEMESTER_MONTHS[semester] ?? SEMESTER_MONTHS.Ganjil;
  const months = order.filter((m) => items.some((p) => p.month === m));
  const body: Array<Array<string | number>> = [];
  months.forEach((month) => {
    const monthItems = items.filter((p) => p.month === month);
    monthItems.forEach((p, i) => {
      body.push([
        i === 0 ? month : "",
        body.filter((row) => row[0] === month).length + 1,
        p.unit || "-",
        Number(p.jp) || 0,
        p.note || "-",
      ]);
    });
  });
  const totalJp = items.reduce((sum, p) => sum + (Number(p.jp) || 0), 0);

  return withLetterhead(
    {
      filename: reportBaseName("Prosem", `${cls?.name ?? ""} ${semester}`),
      sheetName: "Program Semester",
      title: "Program Semester (Prosem)",
      subtitle: `${cls?.name ?? "Kelas"} · ${cls?.subject ?? "-"} · Semester ${semester}`,
      meta: [
        ...reportMeta(data),
        { label: "Kelas", value: `${cls?.name ?? "-"} (${cls?.subject ?? "-"})` },
        { label: "Semester", value: semester },
      ],
      columns: [
        { header: "Bulan", width: 14, align: "left" },
        { header: "No", width: 5, align: "center" },
        { header: "Unit / Materi Pembelajaran", width: 42, align: "left" },
        { header: "JP", width: 8, align: "center" },
        { header: "Keterangan", width: 24, align: "left" },
      ],
      body,
      summary: `${items.length} unit pembelajaran  ·  total ${totalJp} JP  ·  Semester ${semester}`,
      notes: months.length === 0 ? ["Belum ada materi yang dijadwalkan pada semester ini."] : undefined,
      signature: reportSignature(data),
    },
    data,
  );
}

/** Satu modul ajar / RPP */
export function lessonPlanReport(data: AppData, plan: LessonPlan): ReportData {
  const cls = findClass(data, plan.classId);
  return withLetterhead(
    {
      filename: reportBaseName("Modul-Ajar", plan.title),
      sheetName: "Modul Ajar",
      title: plan.title || "Modul Ajar",
      subtitle: `${cls?.name ?? "-"} · ${cls?.subject ?? "-"} · ${formatDateShort(plan.date)}`,
      meta: [
        ...reportMeta(data),
        { label: "Kelas", value: `${cls?.name ?? "-"} (${cls?.subject ?? "-"})` },
        {
          label: "Alokasi",
          value: `${plan.meetings || 0} pertemuan · ${plan.jp || 0} JP`,
        },
      ],
      columns: [
        { header: "Bagian", width: 22, align: "left" },
        { header: "Uraian", width: 78, align: "left" },
      ],
      body: [
        ["Topik / materi", plan.topic || "-"],
        ["Tujuan pembelajaran", plan.goals || "-"],
        ["Langkah / kegiatan pembelajaran", plan.steps || "-"],
        ["Penilaian", plan.assessment || "-"],
        ["Refleksi / catatan", plan.note || "-"],
      ],
      summary: `${cls?.name ?? "-"} · ${plan.meetings || 0} pertemuan · ${plan.jp || 0} JP`,
      signature: reportSignature(data),
    },
    data,
  );
}

/** Analisis pekan efektif */
export function pekanEfektifReport(data: AppData, classId: string): ReportData {
  const cls = findClass(data, classId);
  const { rows, totals, jpMingguan } = pekanEfektif(data, classId);
  const months = semesterMonths(data.settings.academicYear, data.settings.semester);

  return withLetterhead(
    {
      filename: reportBaseName("Pekan-Efektif", cls?.name),
      sheetName: "Pekan Efektif",
      title: "Analisis Pekan Efektif",
      subtitle: `${cls?.name ?? "Kelas"} · ${cls?.subject ?? "-"} · Semester ${data.settings.semester} · ${months[0]?.name ?? ""}–${months[months.length - 1]?.name ?? ""}`,
      meta: [
        ...reportMeta(data),
        { label: "Kelas", value: `${cls?.name ?? "-"} (${cls?.subject ?? "-"})` },
        { label: "Jam per minggu", value: `${jpMingguan} JP` },
      ],
      columns: [
        { header: "No", width: 5, align: "center" },
        { header: "Bulan", width: 18, align: "left" },
        { header: "Jumlah pekan", width: 14, align: "center" },
        { header: "Pekan tidak efektif", width: 17, align: "center" },
        { header: "Pekan efektif", width: 14, align: "center" },
        { header: "Jam efektif (JP)", width: 14, align: "center" },
      ],
      body: rows.map((r, i) => [
        i + 1,
        r.month,
        r.pekan,
        r.tidakEfektif,
        r.efektif,
        r.jam,
      ]),
      summary: `Total ${totals.efektif} pekan efektif dari ${totals.pekan} pekan  ·  ${totals.jam} JP efektif  ·  ${jpMingguan} JP per minggu`,
      notes:
        jpMingguan === 0
          ? ["Jam per minggu 0 karena kelas ini belum memiliki jadwal ajar."]
          : undefined,
      signature: reportSignature(data),
    },
    data,
  );
}

/* ------------------------------------------------------------------ *
 *  Arsip
 * ------------------------------------------------------------------ */

export function archiveSummaryReport(data: AppData, archives: ArchiveRecord[]): ReportData {
  return withLetterhead(
    {
      filename: reportBaseName("Ringkasan-Arsip"),
      sheetName: "Arsip Semester",
      title: "Ringkasan Arsip Semester",
      subtitle: `${archives.length} arsip tersimpan`,
      meta: [...reportMeta(data), { label: "Jumlah arsip", value: `${archives.length} arsip` }],
      columns: [
        { header: "No", width: 5, align: "center" },
        { header: "Nama arsip", width: 30, align: "left" },
        { header: "Tahun ajaran", width: 14, align: "center" },
        { header: "Semester", width: 10, align: "center" },
        { header: "Tanggal arsip", width: 15, align: "center" },
        { header: "Kelas", width: 7, align: "center" },
        { header: "Siswa", width: 7, align: "center" },
        { header: "Jurnal", width: 8, align: "center" },
        { header: "Absensi", width: 9, align: "center" },
        { header: "Penilaian", width: 10, align: "center" },
      ],
      body: archives.map((a, i) => [
        i + 1,
        a.label,
        a.academicYear,
        a.semester,
        formatDateShort(toISO(new Date(a.archivedAt))),
        a.snapshot?.classes?.length ?? 0,
        a.snapshot?.students?.length ?? 0,
        a.snapshot?.journals?.length ?? 0,
        a.snapshot?.attendance?.length ?? 0,
        a.snapshot?.assessments?.length ?? 0,
      ]),
      summary: `Total ${archives.length} arsip  ·  data arsip dapat dipulihkan dari halaman Arsip`,
      signature: reportSignature(data),
    },
    data,
  );
}
