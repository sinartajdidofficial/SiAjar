import type { AppData, TeachingData } from "./types";

/** Salinan data mengajar saat ini (tanpa pengaturan & daftar arsip) */
export function snapshotOf(data: AppData): TeachingData {
  return {
    classes: data.classes,
    students: data.students,
    schedules: data.schedules,
    journals: data.journals,
    attendance: data.attendance,
    assessments: data.assessments,
    grades: data.grades,
    remedialPlans: data.remedialPlans,
    calendarEvents: data.calendarEvents,
    programItems: data.programItems,
    lessonPlans: data.lessonPlans,
  };
}

/** Apakah data mengajar (kelas, siswa, absensi, jurnal, nilai, perangkat) masih ada isinya */
export function hasTeachingData(data: AppData): boolean {
  const t = snapshotOf(data);
  return (
    t.classes.length > 0 ||
    t.students.length > 0 ||
    t.journals.length > 0 ||
    t.attendance.length > 0 ||
    t.assessments.length > 0 ||
    t.grades.length > 0 ||
    t.programItems.length > 0 ||
    t.lessonPlans.length > 0 ||
    t.calendarEvents.length > 0 ||
    t.schedules.length > 0
  );
}

/** Kosongkan seluruh data mengajar (kelas & siswa opsional dipertahankan) */
export function clearTeachingData(draft: AppData, keepRoster: boolean) {
  draft.journals = [];
  draft.attendance = [];
  draft.assessments = [];
  draft.grades = [];
  draft.remedialPlans = [];
  draft.calendarEvents = [];
  draft.programItems = [];
  draft.lessonPlans = [];
  if (!keepRoster) {
    draft.classes = [];
    draft.students = [];
    draft.schedules = [];
  }
}

/** Terapkan isi arsip ke data saat ini */
export function applySnapshot(draft: AppData, snapshot: TeachingData) {
  draft.classes = snapshot.classes ?? [];
  draft.students = snapshot.students ?? [];
  draft.schedules = snapshot.schedules ?? [];
  draft.journals = snapshot.journals ?? [];
  draft.attendance = snapshot.attendance ?? [];
  draft.assessments = snapshot.assessments ?? [];
  draft.grades = snapshot.grades ?? [];
  draft.remedialPlans = snapshot.remedialPlans ?? [];
  draft.calendarEvents = snapshot.calendarEvents ?? [];
  draft.programItems = snapshot.programItems ?? [];
  draft.lessonPlans = snapshot.lessonPlans ?? [];
}
