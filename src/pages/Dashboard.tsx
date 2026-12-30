import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  GraduationCap,
  TrendingDown,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useStore } from "../lib/store";
import { findClass, presenceSummary, studentAttendanceStats, todayPresence } from "../lib/stats";
import { colorOf } from "../lib/seed";
import type { Page } from "../lib/types";
import {
  avatarColor,
  cn,
  dayName,
  formatDateLong,
  greeting,
  initials,
  timeToMinutes,
  todayISO,
} from "../lib/utils";
import { Badge, Button, Card, EmptyState, SectionTitle } from "../components/ui";

interface Props {
  nav: (page: Page, payload?: { classId?: string }) => void;
}

export default function Dashboard({ nav }: Props) {
  const { data } = useStore();
  const today = todayISO();
  const todayDay = new Date().getDay();

  const todaySchedules = data.schedules
    .filter((s) => s.day === todayDay)
    .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

  const presence = todayPresence(data, today);
  const journalsThisMonth = data.journals.filter(
    (j) => j.date.slice(0, 7) === today.slice(0, 7),
  ).length;

  const lowAttendance = data.students
    .map((s) => ({ student: s, stats: studentAttendanceStats(data, s) }))
    .filter((x) => x.stats.total >= 2 && x.stats.pct < 80)
    .sort((a, b) => a.stats.pct - b.stats.pct)
    .slice(0, 3);

  const recentJournals = [...data.journals]
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 3);

  const teacher = data.settings.teacherName || "Bapak/Ibu Guru";

  const quickActions: Array<{
    label: string;
    icon: LucideIcon;
    page: Page;
    tile: string;
  }> = [
    {
      label: "Absensi",
      icon: CalendarCheck,
      page: "absensi",
      tile: "bg-emerald-50 text-emerald-600 border-emerald-200",
    },
    {
      label: "Jurnal",
      icon: BookOpen,
      page: "jurnal",
      tile: "bg-amber-50 text-amber-600 border-amber-200",
    },
    {
      label: "Nilai",
      icon: GraduationCap,
      page: "nilai",
      tile: "bg-sky-50 text-sky-600 border-sky-200",
    },
    {
      label: "Jadwal",
      icon: CalendarDays,
      page: "jadwal",
      tile: "bg-violet-50 text-violet-600 border-violet-200",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="flex flex-col items-center pt-1 text-center">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-slate-900" />
          <p className="eyebrow text-slate-500">{formatDateLong(today)}</p>
        </div>

        <h1 className="display mt-2.5 text-[30px] leading-[1.02] break-words text-slate-900 md:text-[38px]">
          {greeting()},
          <br />
          {teacher}
        </h1>

        <p className="mx-auto mt-3 max-w-[48ch] text-balance text-[13.5px] text-slate-500">
          {data.settings.school || "Lengkapi nama sekolah di Pengaturan"}
          {data.settings.school &&
            ` · ${data.settings.semester} ${data.settings.academicYear}`}
        </p>

        <div className="mt-5 grid w-full grid-cols-3 gap-2">
          <HeroStat label="Kelas" value={String(data.classes.length)} />
          <HeroStat label="Siswa" value={String(data.students.length)} />
          <HeroStat label="Hadir" value={presence.total ? `${presence.pct}%` : "—"} />
        </div>
      </section>

      {/* Quick actions */}
      <div className="grid grid-cols-4 gap-2">
        {quickActions.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={() => nav(a.page)}
            className="press flex h-[92px] flex-col items-center justify-center gap-2 rounded-[10px] border border-slate-900/80 bg-slate-50 px-1 text-center active:translate-y-[1px]"
          >
            <span
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-[8px] border",
                a.tile,
              )}
            >
              <a.icon size={18} />
            </span>
            <span className="text-[11.5px] leading-none font-bold tracking-tight whitespace-nowrap text-slate-900">
              {a.label}
            </span>
          </button>
        ))}
      </div>

      {/* Today schedule */}
      <section>
        <SectionTitle
          eyebrow="Hari ini"
          title={`Jadwal ${dayName(todayDay)}`}
          action={
            <button
              type="button"
              onClick={() => nav("jadwal")}
              className="flex items-center gap-0.5 text-[12.5px] font-bold tracking-tight text-indigo-600"
            >
              Semua jadwal <ChevronRight size={15} />
            </button>
          }
        />
        {todaySchedules.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="Tidak ada jadwal mengajar hari ini"
            desc="Tambahkan jadwal ajar agar tampil di beranda setiap hari."
          />
        ) : (
          <div className="space-y-2.5">
            {todaySchedules.map((s) => {
              const cls = findClass(data, s.classId);
              const c = colorOf(cls?.color ?? "sky");
              return (
                <Card
                  key={s.id}
                  className="flex items-center gap-3 p-3"
                  onClick={() => nav("absensi", { classId: s.classId })}
                >
                  <div
                    className={cn(
 "flex h-12 w-[64px] shrink-0 flex-col items-center justify-center rounded-[10px] border",
                      c.soft,
                      c.border,
                    )}
                  >
                    <span className="font-mono text-[13px] leading-none font-bold text-slate-800">
                      {s.start}
                    </span>
                    <span className="mt-1 font-mono text-[10px] leading-none text-slate-400">
                      {s.end}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-bold tracking-tight text-slate-900">
                      {cls?.name ?? "Kelas"}
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <Badge className={c.chip}>{cls?.subject ?? "Mapel"}</Badge>
                      {s.note && (
                        <span className="truncate text-[12px] text-slate-400">{s.note}</span>
                      )}
                    </div>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-slate-300" />
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Summary row */}
      <section className="grid grid-cols-2 gap-2.5">
        <Card className="flex flex-col items-center p-4 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-emerald-200 bg-emerald-50 text-emerald-600">
            <CalendarCheck size={18} />
          </span>
          <p className="eyebrow mt-3 text-slate-500">Absensi hari ini</p>
          <p className="display mt-1.5 text-[24px] text-slate-900 tabular-nums">
            {presence.total ? `${presence.hadir}/${presence.total}` : "—"}
          </p>
          <p className="mt-1 text-[12px] text-slate-500">
            {presence.total ? `${presence.pct}% siswa hadir` : "Belum diisi"}
          </p>
        </Card>
        <Card className="flex flex-col items-center p-4 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-amber-200 bg-amber-50 text-amber-600">
            <ClipboardList size={18} />
          </span>
          <p className="eyebrow mt-3 text-slate-500">Jurnal bulan ini</p>
          <p className="display mt-1.5 text-[24px] text-slate-900 tabular-nums">
            {journalsThisMonth}
            <span className="ml-1 text-[12px] font-semibold tracking-normal text-slate-400">
              catatan
            </span>
          </p>
          <p className="mt-1 text-[12px] text-slate-500">
            {journalsThisMonth ? "Administrasi terpantau" : "Belum ada jurnal"}
          </p>
        </Card>
      </section>

      {/* Low attendance */}
      {lowAttendance.length > 0 && (
        <section>
          <SectionTitle eyebrow="Pantau" title="Kehadiran perlu perhatian" />
          <Card className="divide-y divide-dashed divide-slate-200">
            {lowAttendance.map(({ student, stats }) => {
              const cls = findClass(data, student.classId);
              return (
                <div key={student.id} className="flex items-center gap-3 px-4 py-3">
                  <span
                    className={cn(
 "flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] text-[11px] font-bold",
                      avatarColor(student.id),
                    )}
                  >
                    {initials(student.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold tracking-tight text-slate-800">
                      {student.name}
                    </p>
                    <p className="truncate text-[12px] text-slate-500">
                      {cls?.name ?? "—"} · {stats.alpa} alpa, {stats.sakit} sakit
                    </p>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 font-mono text-[13px] font-bold text-rose-600">
                    <TrendingDown size={14} />
                    {stats.pct}%
                  </span>
                </div>
              );
            })}
          </Card>
        </section>
      )}

      {/* Recent journals */}
      <section>
        <SectionTitle
          eyebrow="Catatan"
          title="Jurnal terbaru"
          action={
            <button
              type="button"
              onClick={() => nav("jurnal")}
              className="flex items-center gap-0.5 text-[12.5px] font-bold tracking-tight text-indigo-600"
            >
              Semua <ChevronRight size={15} />
            </button>
          }
        />
        {recentJournals.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Belum ada jurnal"
            desc="Catat kegiatan mengajar harian agar administrasi Anda rapi."
          />
        ) : (
          <div className="space-y-2.5">
            {recentJournals.map((j) => {
              const cls = findClass(data, j.classId);
              const c = colorOf(cls?.color ?? "sky");
              const att = data.attendance.find(
                (a) => a.classId === j.classId && a.date === j.date,
              );
              const sum = att ? presenceSummary(att) : null;
              return (
                <Card key={j.id} className="p-3.5">
                  <div className="flex items-center gap-2">
                    <Badge className={c.chip}>{cls?.name ?? "Kelas"}</Badge>
                    <span className="font-mono text-[11px] text-slate-400">
                      {j.date.split("-").reverse().join("/")}
                    </span>
                    {sum && (
                      <span className="ml-auto font-mono text-[11px] font-bold text-emerald-600">
                        {sum.hadir}/{sum.total} hadir
                      </span>
                    )}
                  </div>
                  <p className="mt-2 line-clamp-2 text-[14px] leading-snug font-bold tracking-tight text-slate-800">
                    {j.topic}
                  </p>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {data.classes.length === 0 && (
        <Card className="flex items-center gap-3 bg-slate-50 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-slate-900/15 bg-white text-slate-700">
            <Users size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold tracking-tight text-slate-900">Mulai dari kelas Anda</p>
            <p className="text-[12px] text-slate-500">
              Buat kelas, lalu tambahkan siswa untuk membuka absensi dan nilai.
            </p>
          </div>
          <Button size="sm" onClick={() => nav("kelas")}>
            Buat
          </Button>
        </Card>
      )}
    </div>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[10px] border border-slate-900/80 bg-white px-2 py-3 text-center">
      <p className="display text-[22px] text-slate-900 tabular-nums">{value}</p>
      <p className="eyebrow mt-1 text-[9px] text-slate-400">{label}</p>
    </div>
  );
}
