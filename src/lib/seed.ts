import type { AppData, AttendanceRecord, Grade, Student } from "./types";
import { addDaysISO, todayISO, uid } from "./utils";

export const CLASS_COLORS = [
 "sky",
 "violet",
 "amber",
 "rose",
 "teal",
 "orange",
 "pink",
 "indigo",
] as const;

export type ClassColor = (typeof CLASS_COLORS)[number];

export const COLOR_CLASSES: Record<
  string,
  { chip: string; bar: string; soft: string; border: string; dot: string }
> = {
  indigo: {
    chip: "bg-indigo-100 text-indigo-700",
    bar: "bg-indigo-500",
    soft: "bg-indigo-50",
    border: "border-indigo-200",
    dot: "bg-indigo-500",
  },
  emerald: {
    chip: "bg-emerald-100 text-emerald-700",
    bar: "bg-emerald-500",
    soft: "bg-emerald-50",
    border: "border-emerald-200",
    dot: "bg-emerald-500",
  },
  amber: {
    chip: "bg-amber-100 text-amber-700",
    bar: "bg-amber-400",
    soft: "bg-amber-50",
    border: "border-amber-200",
    dot: "bg-amber-400",
  },
  sky: {
    chip: "bg-sky-100 text-sky-700",
    bar: "bg-sky-500",
    soft: "bg-sky-50",
    border: "border-sky-200",
    dot: "bg-sky-500",
  },
  rose: {
    chip: "bg-rose-100 text-rose-700",
    bar: "bg-rose-500",
    soft: "bg-rose-50",
    border: "border-rose-200",
    dot: "bg-rose-500",
  },
  violet: {
    chip: "bg-violet-100 text-violet-700",
    bar: "bg-violet-500",
    soft: "bg-violet-50",
    border: "border-violet-200",
    dot: "bg-violet-500",
  },
  teal: {
    chip: "bg-teal-100 text-teal-700",
    bar: "bg-teal-500",
    soft: "bg-teal-50",
    border: "border-teal-200",
    dot: "bg-teal-500",
  },
  orange: {
    chip: "bg-orange-100 text-orange-700",
    bar: "bg-orange-500",
    soft: "bg-orange-50",
    border: "border-orange-200",
    dot: "bg-orange-500",
  },
  pink: {
    chip: "bg-pink-100 text-pink-700",
    bar: "bg-pink-500",
    soft: "bg-pink-50",
    border: "border-pink-200",
    dot: "bg-pink-500",
  },
};

export function colorOf(color: string) {
  return COLOR_CLASSES[color] ?? COLOR_CLASSES.indigo;
}

export function emptyData(): AppData {
  const year = new Date().getFullYear();
  return {
    version: 1,
    settings: {
      teacherName: "",
      nip: "",
      school: "",
      academicYear: `${year}/${year + 1}`,
      semester: "Ganjil",
      kktp: 75,
      npsn: "",
      address: "",
      headmaster: "",
      headmasterNip: "",
      logo: "",
    },
    classes: [],
    students: [],
    schedules: [],
    journals: [],
    attendance: [],
    assessments: [],
    grades: [],
    remedialPlans: [],
    calendarEvents: [],
    programItems: [],
    lessonPlans: [],
    archives: [],
    tombstones: [],
  };
}

export function demoData(): AppData {
  const data = emptyData();
  data.settings = {
    teacherName: "Ibu Sari Dewi",
    nip: "198504122010012003",
    school: "SMA Negeri 1 Sukamerang",
    academicYear: "2025/2026",
    semester: "Ganjil",
    kktp: 75,
    npsn: "20211234",
    address: "Jl. Pendidikan No. 12, Sukamerang",
    headmaster: "Drs. Ahmad Hidayat",
    headmasterNip: "197203141998031002",
    logo: "",
  };

  const c1 = { id: uid("cls"), name: "X IPA 1", subject: "Matematika", level: "Kelas 10", color: "sky", note: "" };
  const c2 = { id: uid("cls"), name: "XI IPS 2", subject: "Ekonomi", level: "Kelas 11", color: "violet", note: "" };
  data.classes = [c1, c2];

  const names1 = [
    ["Ahmad Fauzan", "L"],
    ["Bunga Lestari", "P"],
    ["Citra Ayu", "P"],
    ["Dimas Pratama", "L"],
    ["Eka Nurhaliza", "P"],
    ["Fajar Ramadhan", "L"],
    ["Gita Permata", "P"],
    ["Hendra Wijaya", "L"],
  ] as const;
  const names2 = [
    ["Indah Purnama", "P"],
    ["Joko Susilo", "L"],
    ["Kartika Sari", "P"],
    ["Lutfi Hakim", "L"],
    ["Maya Anggraini", "P"],
    ["Naufal Rizky", "L"],
    ["Oktavia Rahma", "P"],
    ["Putra Mahendra", "L"],
  ] as const;

  const makeStudents = (names: readonly (readonly [string, string])[], classId: string, offset: number): Student[] =>
    names.map(([name, gender], i) => ({
      id: uid("std"),
      name,
      nis: `${2025}${String(offset + i + 1).padStart(4, "0")}`,
      gender: gender as "L" | "P",
      classId,
    }));

  const s1 = makeStudents(names1, c1.id, 0);
  const s2 = makeStudents(names2, c2.id, 8);
  data.students = [...s1, ...s2];

  data.schedules = [
    { id: uid("sch"), classId: c1.id, day: 1, start: "07:30", end: "09:00", note: "Bab 1 — Eksponen" },
    { id: uid("sch"), classId: c1.id, day: 3, start: "07:30", end: "09:00", note: "" },
    { id: uid("sch"), classId: c1.id, day: 5, start: "09:15", end: "10:45", note: "" },
    { id: uid("sch"), classId: c2.id, day: 2, start: "10:00", end: "11:30", note: "" },
    { id: uid("sch"), classId: c2.id, day: 4, start: "08:15", end: "09:45", note: "" },
  ];

  const today = todayISO();
  const yesterday = addDaysISO(today, -1);
  const twoDays = addDaysISO(today, -2);

  data.journals = [
    {
      id: uid("jrn"),
      classId: c1.id,
      date: yesterday,
      topic: "Sifat-sifat eksponen",
      goal: "Siswa mampu menerapkan sifat eksponen pada soal sederhana.",
      activity: "Apel pembuka, penjelasan konsep, latihan berpasangan, pembahasan bersama.",
      notes: "Sebagian siswa perlu latihan tambahan pada bentuk pangkat negatif.",
    },
    {
      id: uid("jrn"),
      classId: c2.id,
      date: twoDays,
      topic: "Kelangkaan dan kebutuhan",
      goal: "Siswa membedakan kebutuhan dan keinginan.",
      activity: "Diskusi kelompok dan presentasi hasil.",
      notes: "",
    },
  ];

  const makeAttendance = (classId: string, students: Student[], date: string): AttendanceRecord => {
    const records: Record<string, "hadir" | "sakit" | "izin" | "alpa"> = {};
    students.forEach((s, i) => {
      records[s.id] = i === 3 ? "sakit" : i === 6 ? "izin" : "hadir";
    });
    return { id: uid("att"), classId, date, records, updatedAt: Date.now() };
  };
  data.attendance = [
    makeAttendance(c1.id, s1, today),
    makeAttendance(c2.id, s2, today),
    makeAttendance(c1.id, s1, yesterday),
  ];

  const a1 = {
    id: uid("as"),
    classId: c1.id,
    title: "Ulangan Harian 1 — Eksponen",
    type: "Ulangan Harian" as const,
    date: addDaysISO(today, -5),
    weight: 2,
  };
  const a2 = { id: uid("as"), classId: c1.id, title: "Tugas 1 — Latihan Pangkat", type: "Tugas" as const, date: addDaysISO(today, -10), weight: 1 };
  const a3 = { id: uid("as"), classId: c2.id, title: "Ulangan Harian 1 — Kelangkaan", type: "Ulangan Harian" as const, date: addDaysISO(today, -4), weight: 2 };
  data.assessments = [a1, a2, a3];

  const scores1 = [88, 92, 79, 84, 76, 91, 68, 80];
  const scores1b = [85, 90, 80, 82, 78, 88, 72, 84];
  const scores2 = [86, 74, 90, 68, 82, 79, 88, 71];

  const grades: Grade[] = [];
  s1.forEach((s, i) => {
    grades.push({ id: uid("gr"), assessmentId: a1.id, studentId: s.id, score: scores1[i] });
    grades.push({ id: uid("gr"), assessmentId: a2.id, studentId: s.id, score: scores1b[i] });
  });
  s2.forEach((s, i) => {
    grades.push({ id: uid("gr"), assessmentId: a3.id, studentId: s.id, score: scores2[i] });
  });
  data.grades = grades;

  data.calendarEvents = [
    {
      id: uid("cal"),
      date: addDaysISO(today, 12),
      endDate: addDaysISO(today, 16),
      title: "Penilaian Tengah Semester",
      type: "ujian",
      note: "Semua mata pelajaran",
    },
    {
      id: uid("cal"),
      date: addDaysISO(today, 24),
      title: "Libur nasional",
      type: "libur",
      note: "",
    },
  ];

  data.programItems = [
    {
      id: uid("prg"),
      classId: c1.id,
      semester: "Ganjil",
      unit: "Eksponen dan logaritma",
      jp: 20,
      month: "Juli",
      note: "Bab 1",
    },
    {
      id: uid("prg"),
      classId: c1.id,
      semester: "Ganjil",
      unit: "Barisan dan deret",
      jp: 24,
      month: "Agustus",
      note: "Bab 2",
    },
    {
      id: uid("prg"),
      classId: c2.id,
      semester: "Ganjil",
      unit: "Kelangkaan dan kebutuhan",
      jp: 16,
      month: "Juli",
      note: "Bab 1",
    },
  ];

  data.lessonPlans = [
    {
      id: uid("rpp"),
      classId: c1.id,
      title: "Modul Ajar — Sifat-sifat Eksponen",
      topic: "Sifat-sifat eksponen",
      meetings: 2,
      jp: 4,
      date: yesterday,
      goals:
 "Siswa mampu menerapkan sifat-sifat eksponen untuk menyederhanakan bentuk pangkat.",
      steps:
 "Pendahuluan: apel, cek kehadiran, pemantauan kesiapan.\nInti: penjelasan konsep, latihan berpasangan, pembahasan bersama.\nPenutup: refleksi dan tugas rumah.",
      assessment: "Tes tertulis singkat dan penilaian latihan berpasangan.",
      note: "",
    },
  ];

  return data;
}
