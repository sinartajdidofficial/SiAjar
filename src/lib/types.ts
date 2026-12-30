export type ID = string;

export type Page =
  | "beranda"
  | "absensi"
  | "jurnal"
  | "nilai"
  | "kelas"
  | "jadwal"
  | "perangkat"
  | "arsip"
  | "pengaturan"
  | "donasi"
  | "sinkron";

export interface ClassRoom {
  id: ID;
  name: string;
  subject: string;
  level: string;
  color: string;
  note?: string;
  /** Penanda sinkronisasi: waktu terakhir diubah di perangkat (epoch ms) */
  updatedAt?: number;
}

export interface Student {
  id: ID;
  name: string;
  nis: string;
  gender: "L" | "P";
  classId: ID;
  /** Penanda sinkronisasi: waktu terakhir diubah di perangkat (epoch ms) */
  updatedAt?: number;
}

export interface ScheduleItem {
  id: ID;
  classId: ID;
  day: number; // 0 = Minggu ... 6 = Sabtu
  start: string; // "07:30"
  end: string; // "09:00"
  note?: string;
  /** Penanda sinkronisasi: waktu terakhir diubah di perangkat (epoch ms) */
  updatedAt?: number;
}

export type AttStatus = "hadir" | "sakit" | "izin" | "alpa";

export interface AttendanceRecord {
  id: ID;
  classId: ID;
  date: string; // YYYY-MM-DD
  records: Record<ID, AttStatus>;
  note?: string;
  updatedAt: number;
}

export interface JournalEntry {
  id: ID;
  classId: ID;
  date: string;
  topic: string;
  goal?: string;
  activity?: string;
  notes?: string;
  /** Penanda sinkronisasi: waktu terakhir diubah di perangkat (epoch ms) */
  updatedAt?: number;
}

export type AssessmentType = "Tugas" | "Ulangan Harian" | "UTS" | "UAS" | "Praktik" | "Proyek";

export interface Assessment {
  id: ID;
  classId: ID;
  title: string;
  type: AssessmentType;
  date: string;
  weight: number;
  /** Penanda sinkronisasi: waktu terakhir diubah di perangkat (epoch ms) */
  updatedAt?: number;
}

export interface Grade {
  id: ID;
  assessmentId: ID;
  studentId: ID;
  score: number;
  /** Penanda sinkronisasi: waktu terakhir diubah di perangkat (epoch ms) */
  updatedAt?: number;
}

/** Catatan program remedial / pengayaan untuk satu kelas (nilai akhir) atau satu penilaian */
export interface RemedialPlan {
  id: ID;
  classId: ID;
  /** "final" untuk nilai akhir, atau id penilaian */
  scopeId: string;
  note: string;
  /** Penanda sinkronisasi: waktu terakhir diubah di perangkat (epoch ms) */
  updatedAt?: number;
}

export type CalendarType = "awal" | "ujian" | "libur" | "kegiatan" | "akhir" | "lain";

export interface CalendarEvent {
  id: ID;
  date: string;
  endDate?: string;
  title: string;
  type: CalendarType;
  note?: string;
  /** Penanda sinkronisasi: waktu terakhir diubah di perangkat (epoch ms) */
  updatedAt?: number;
}

/** Baris Prota & Prosem: satu unit/materi pembelajaran pada semester tertentu */
export interface ProgramItem {
  id: ID;
  classId: ID;
  semester: string; // "Ganjil" | "Genap"
  unit: string;
  jp: number;
  month: string; // nama bulan pelaksanaan
  note?: string;
  /** Penanda sinkronisasi: waktu terakhir diubah di perangkat (epoch ms) */
  updatedAt?: number;
}

export interface LessonPlan {
  id: ID;
  classId: ID;
  title: string;
  topic?: string;
  meetings: number;
  jp: number;
  date: string;
  goals?: string;
  steps?: string;
  assessment?: string;
  note?: string;
  /** Penanda sinkronisasi: waktu terakhir diubah di perangkat (epoch ms) */
  updatedAt?: number;
}

/** Data mengajar yang ikut diarsipkan / dipulihkan */
export interface TeachingData {
  classes: ClassRoom[];
  students: Student[];
  schedules: ScheduleItem[];
  journals: JournalEntry[];
  attendance: AttendanceRecord[];
  assessments: Assessment[];
  grades: Grade[];
  remedialPlans: RemedialPlan[];
  calendarEvents: CalendarEvent[];
  programItems: ProgramItem[];
  lessonPlans: LessonPlan[];
}

export interface ArchiveRecord {
  id: ID;
  label: string;
  academicYear: string;
  semester: string;
  archivedAt: number;
  snapshot: TeachingData;
  /** Penanda sinkronisasi: waktu terakhir diubah di perangkat (epoch ms) */
  updatedAt?: number;
}

export interface Settings {
  teacherName: string;
  nip: string;
  school: string;
  academicYear: string;
  semester: string;
  kktp: number;
  /** Identitas sekolah untuk kop laporan resmi */
  npsn: string;
  address: string;
  headmaster: string;
  headmasterNip: string;
  /** Logo sekolah (data URL) */
  logo: string;
  /** Penanda sinkronisasi: waktu terakhir diubah di perangkat (epoch ms) */
  updatedAt?: number;
}

/**
 * Penanda data yang sudah dihapus. Disimpan agar penghapusan bisa ikut
 * dikirim ke database online (tanpa ini, data yang dihapus di HP akan
 * muncul kembali saat sinkronisasi).
 */
export interface Tombstone {
  /** nama kumpulan data, mis. "classes", "journals", "attendance" */
  table: string;
  id: ID;
  /** waktu penghapusan (epoch ms) */
  at: number;
}

export interface AppData extends TeachingData {
  version: number;
  settings: Settings;
  archives: ArchiveRecord[];
  tombstones: Tombstone[];
}
