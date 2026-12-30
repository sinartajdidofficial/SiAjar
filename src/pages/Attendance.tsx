import { useMemo, useState } from "react";
import {
  BarChart3,
  CalendarCheck,
  CalendarDays,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Users,
} from "lucide-react";
import { useStore } from "../lib/store";
import { colorOf } from "../lib/seed";
import {
  classStudents,
  findAttendance,
  monthlyAttendance,
  presenceSummary,
  STATUS_META,
  STATUS_ORDER,
  studentAttendanceStats,
} from "../lib/stats";
import type { AttStatus, Page } from "../lib/types";
import {
  addDaysISO,
  avatarColor,
  cn,
  dayNameOf,
  formatDateShort,
  formatNumber,
  initials,
  todayISO,
  uid,
} from "../lib/utils";
import { exportReport, type ExportFormat } from "../lib/export";
import { attendanceMonthlyReport, attendanceReport } from "../lib/reports";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ExportButtons,
  Field,
  PageHeader,
  Segmented,
  inputCls,
  useToast,
} from "../components/ui";

export default function Attendance({
  initialClassId,
  nav,
}: {
  initialClassId?: string;
  nav: (page: Page) => void;
}) {
  const { data, update } = useStore();
  const toast = useToast();
  const [date, setDate] = useState(todayISO());
  const [classId, setClassId] = useState(initialClassId ?? data.classes[0]?.id ?? "");
  const [tab, setTab] = useState<"isi" | "rekap" | "bulanan">("isi");
  const [note, setNote] = useState<string | null>(null);

  const students = useMemo(() => classStudents(data, classId), [data, classId]);
  const record = findAttendance(data, classId, date);
  const summary = presenceSummary(record);
  const cls = data.classes.find((c) => c.id === classId);

  const classSessionCount = data.attendance.filter((a) => a.classId === classId).length;

  const setStatus = (studentId: string, status: AttStatus) => {
    update((d) => {
      let rec = d.attendance.find((a) => a.classId === classId && a.date === date);
      if (!rec) {
        rec = { id: uid("att"), classId, date, records: {}, updatedAt: Date.now() };
        d.attendance.push(rec);
      }
      if (rec.records[studentId] === status) delete rec.records[studentId];
      else rec.records[studentId] = status;
      rec.updatedAt = Date.now();
      // remove empty records to keep data clean
      d.attendance = d.attendance.filter((a) => Object.keys(a.records).length > 0);
    });
  };

  const markAllPresent = () => {
    update((d) => {
      let rec = d.attendance.find((a) => a.classId === classId && a.date === date);
      if (!rec) {
        rec = { id: uid("att"), classId, date, records: {}, updatedAt: Date.now() };
        d.attendance.push(rec);
      }
      students.forEach((s) => {
        rec!.records[s.id] = "hadir";
      });
      rec.updatedAt = Date.now();
    });
    toast("Semua siswa ditandai hadir");
  };

  const saveNote = (value: string) => {
    update((d) => {
      let rec = d.attendance.find((a) => a.classId === classId && a.date === date);
      if (!rec) return;
      rec.note = value;
    });
  };

  const exportRekap = async (format: ExportFormat) => {
    try {
      await exportReport(format, attendanceReport(data, classId));
      toast(`Rekap kehadiran (${format === "xlsx" ? "Excel" : "PDF"}) diunduh`);
    } catch {
      toast("Gagal membuat file ekspor", "error");
    }
  };

  if (data.classes.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Kehadiran" title="Absensi siswa" />
        <EmptyState
          icon={CalendarCheck}
          title="Belum ada kelas"
          desc="Buat kelas dan tambahkan siswa terlebih dahulu, lalu absensi bisa diisi dengan sekali sentuh."
          action={<Button onClick={() => nav("kelas")}>Buat kelas</Button>}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Kehadiran"
        title="Absensi siswa"
        subtitle="Sentuh H, S, I, atau A pada tiap siswa — tersimpan otomatis."
      />

      {/* Date picker */}
      <Card className="flex items-center gap-2 p-2">
        <button
          type="button"
          onClick={() => setDate(addDaysISO(date, -1))}
          aria-label="Hari sebelumnya"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition active:bg-slate-200"
        >
          <ChevronLeft size={20} />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p className="display truncate text-[16px] text-slate-900">
            {formatDateShort(date)}
          </p>
          <p
            className={cn(
 "eyebrow mt-0.5 truncate text-[9px]",
              date === todayISO() ? "text-amber-600" : "text-slate-500",
            )}
          >
            {date === todayISO() ? "Hari ini" : dayNameOf(date)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDate(addDaysISO(date, 1))}
          aria-label="Hari berikutnya"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition active:bg-slate-200"
        >
          <ChevronRight size={20} />
        </button>
        <label className="relative flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-slate-900 px-3.5 text-[12.5px] font-bold text-slate-50">
          <CalendarDays size={16} />
          <span className="hidden sm:inline">Pilih</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value || todayISO())}
            aria-label="Pilih tanggal"
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </Card>

      {/* Class chips */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {data.classes.map((cl) => {
          const active = cl.id === classId;
          const cc = colorOf(cl.color);
          return (
            <button
              key={cl.id}
              type="button"
              onClick={() => {
                setClassId(cl.id);
                setNote(null);
              }}
              className={cn(
 "flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-[12.5px] font-bold tracking-tight transition",
                active
                  ? "border-slate-900 bg-slate-900 text-slate-50 shadow-none"
                  : "border-slate-200 bg-white text-slate-600",
              )}
            >
              <span className={cn("h-2 w-2 rounded-full", active ? "bg-white" : cc.dot)} />
              {cl.name}
            </button>
          );
        })}
      </div>

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "isi", label: "Isi", icon: CalendarCheck },
          { value: "rekap", label: "Rekap", icon: BarChart3 },
          { value: "bulanan", label: "Bulanan", icon: CalendarDays },
        ]}
      />

      {tab === "isi" ? (
        <>
          {students.length === 0 ? (
            <EmptyState
              icon={Users}
              title={`Belum ada siswa di ${cls?.name ?? "kelas ini"}`}
              desc="Tambahkan siswa di menu Kelas untuk mulai absensi."
              action={<Button onClick={() => nav("kelas")}>Buka Kelas</Button>}
            />
          ) : (
            <>
              {/* Summary */}
              <Card className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="eyebrow text-slate-500">Sudah diabsen</p>
                    <p className="display mt-1.5 text-[24px] text-slate-900 tabular-nums">
                      {summary.total}
                      <span className="text-[13px] font-semibold tracking-normal text-slate-400">
                        {" "}
                        / {students.length} siswa
                      </span>
                    </p>
                  </div>
                  <Button size="sm" variant="soft" onClick={markAllPresent}>
                    <CheckCheck size={15} /> Semua hadir
                  </Button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  {STATUS_ORDER.map((st) => (
                    <span
                      key={st}
                      className={cn(
 "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold",
                        STATUS_META[st].soft,
                      )}
                    >
                      <span className={cn("h-2 w-2 rounded-full", STATUS_META[st].solid.split(" ")[0])} />
                      {STATUS_META[st].label}
                      <span className="font-mono">{summary[st]}</span>
                    </span>
                  ))}
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${summary.pct}%` }}
                  />
                </div>
                <p className="mt-2 text-[12px] text-slate-500">
                  {summary.total === 0
                    ? "Belum ada siswa yang diabsen hari ini."
                    : `${summary.total} siswa diabsen · ${summary.pct}% hadir`}
                </p>
              </Card>

              <Card className="divide-y divide-dashed divide-slate-200">
                {students.map((s, i) => {
                  const current = record?.records[s.id];
                  return (
                    <div key={s.id} className="flex items-center gap-2 px-3 py-2.5">
                      <span className="hidden w-5 shrink-0 text-center font-mono text-[11px] font-bold text-slate-300 sm:block">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span
                        className={cn(
 "hidden h-9 w-9 shrink-0 items-center justify-center rounded-[9px] text-[11px] font-bold sm:flex",
                          avatarColor(s.id),
                        )}
                      >
                        {initials(s.name)}
                      </span>
                      <p className="min-w-0 flex-1 truncate text-[14px] font-bold tracking-tight text-slate-800">
                        {s.name}
                      </p>
                      <div className="flex shrink-0 gap-1">
                        {STATUS_ORDER.map((st) => {
                          const active = current === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setStatus(s.id, st)}
                              aria-label={`${STATUS_META[st].label} untuk ${s.name}`}
                              aria-pressed={active}
                              className={cn(
 "press h-9 w-9 rounded-[9px] border font-mono text-[12px] font-bold active:translate-y-[1px] sm:h-10 sm:w-10 sm:text-[13px]",
                                active
                                  ? cn(STATUS_META[st].solid, "")
                                  : "border-slate-200 bg-white text-slate-400",
                              )}
                            >
                              {STATUS_META[st].short}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </Card>

              {record && (
                <Card className="p-4">
                  <Field label="Catatan absensi (opsional)">
                    <input
                      defaultValue={note ?? record.note ?? ""}
                      key={`${classId}-${date}`}
                      onBlur={(e) => saveNote(e.target.value)}
                      placeholder="Contoh: 3 siswa mengikuti lomba di luar kelas"
                      className={inputCls}
                    />
                  </Field>
                </Card>
              )}
            </>
          )}
        </>
      ) : tab === "rekap" ? (
        <div className="space-y-3">
          {students.length === 0 ? (
            <EmptyState icon={BarChart3} title="Belum ada data untuk direkap" />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12.5px] text-slate-500">
                  {classSessionCount} pertemuan · {cls?.name}
                </p>
                <ExportButtons
                  onExcel={() => exportRekap("xlsx")}
                  onPdf={() => exportRekap("pdf")}
                />
              </div>
              <Card className="divide-y divide-dashed divide-slate-200">
                {students.map((s) => {
                  const st = studentAttendanceStats(data, s);
                  return (
                    <div key={s.id} className="px-3.5 py-3">
                      <div className="flex items-center gap-2">
                        <p className="min-w-0 flex-1 truncate text-[14px] font-bold tracking-tight text-slate-800">
                          {s.name}
                        </p>
                        <Badge
                          className={cn(
                            st.pct >= 90
                              ? "bg-emerald-100 text-emerald-700"
                              : st.pct >= 80
                                ? "bg-sky-100 text-sky-700"
                                : "bg-rose-100 text-rose-700",
                          )}
                        >
                          {st.total ? `${st.pct}%` : "Belum ada"}
                        </Badge>
                      </div>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={cn(
 "h-full rounded-full",
                              st.pct >= 90
                                ? "bg-emerald-500"
                                : st.pct >= 80
                                  ? "bg-sky-500"
                                  : "bg-rose-500",
                            )}
                            style={{ width: `${st.pct}%` }}
                          />
                        </div>
                        <span className="shrink-0 font-mono text-[10px] font-bold text-slate-500">
                          H{st.hadir} S{st.sakit} I{st.izin} A{st.alpa}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </Card>
              <p className="px-1 text-[12px] text-slate-400">
                Persentase kehadiran = hadir ÷ total pertemuan yang tercatat. Rata-rata kelas:{" "}
                {formatNumber(
                  students.reduce((acc, s) => acc + studentAttendanceStats(data, s).pct, 0) /
                    Math.max(students.length, 1),
                  0,
                )}
                %.
              </p>
            </>
          )}
        </div>
      ) : (
        <MonthlyPanel classId={classId} />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 *  Rekap kehadiran bulanan
 * ------------------------------------------------------------------ */

function MonthlyPanel({ classId }: { classId: string }) {
  const { data } = useStore();
  const toast = useToast();
  const [month, setMonth] = useState(todayISO().slice(0, 7));

  const { dates, rows } = useMemo(
    () => monthlyAttendance(data, classId, month),
    [data, classId, month],
  );
  const avg = rows.length
    ? Math.round(rows.reduce((sum, r) => sum + r.pct, 0) / rows.length)
    : 0;

  const exportMonthly = async (format: ExportFormat) => {
    try {
      await exportReport(format, attendanceMonthlyReport(data, classId, month));
      toast(`Rekap bulanan (${format === "xlsx" ? "Excel" : "PDF"}) diunduh`);
    } catch {
      toast("Gagal membuat file ekspor", "error");
    }
  };

  return (
    <div className="space-y-3">
      <Card className="flex flex-wrap items-end gap-3 p-3.5">
        <div className="min-w-0 flex-1">
          <span className="eyebrow mb-1.5 block text-slate-500">Bulan</span>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value || todayISO().slice(0, 7))}
            aria-label="Pilih bulan"
            className={inputCls}
          />
        </div>
        <p className="pb-2 text-[12px] text-slate-500">
          {dates.length} pertemuan · rata-rata {avg}%
        </p>
      </Card>

      {rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Belum ada siswa di kelas ini"
          desc="Tambahkan siswa di menu Kelas untuk melihat rekap bulanan."
        />
      ) : dates.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Belum ada absensi bulan ini"
          desc="Isi absensi harian terlebih dahulu, lalu rekap bulanan akan tersusun otomatis seperti buku presensi."
        />
      ) : (
        <>
          <div className="flex justify-end">
            <ExportButtons
              onExcel={() => exportMonthly("xlsx")}
              onPdf={() => exportMonthly("pdf")}
            />
          </div>
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-max border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100">
                    <th className="eyebrow sticky left-0 z-10 bg-slate-100 px-3 py-2.5 text-left text-slate-500">
                      Siswa
                    </th>
                    {dates.map((d) => (
                      <th
                        key={d}
                        title={formatDateShort(d)}
                        className="min-w-[34px] px-1.5 py-2.5 text-center font-mono text-[11px] font-bold text-slate-600"
                      >
                        {parseInt(d.slice(8, 10), 10)}
                      </th>
                    ))}
                    {["H", "S", "I", "A", "%"].map((h) => (
                      <th
                        key={h}
                        className="min-w-[34px] px-1.5 py-2.5 text-center font-mono text-[11px] font-bold text-slate-500"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-dashed divide-slate-200">
                  {rows.map((r) => (
                    <tr key={r.student.id}>
                      <td className="sticky left-0 z-10 max-w-[150px] bg-white px-3 py-2">
                        <span className="block truncate text-[13px] font-bold tracking-tight text-slate-800">
                          {r.student.name}
                        </span>
                      </td>
                      {r.cells.map((st, idx) => (
                        <td key={idx} className="px-1 py-2 text-center">
                          {st ? (
                            <span
                              className={cn(
 "inline-flex h-6 w-6 items-center justify-center rounded-md border font-mono text-[11px] font-bold",
                                STATUS_META[st].soft,
                              )}
                            >
                              {STATUS_META[st].short}
                            </span>
                          ) : (
                            <span className="text-slate-300">·</span>
                          )}
                        </td>
                      ))}
                      <td className="px-1.5 py-2 text-center font-mono text-[11px] font-bold text-slate-600">
                        {r.hadir}
                      </td>
                      <td className="px-1.5 py-2 text-center font-mono text-[11px] text-slate-500">
                        {r.sakit}
                      </td>
                      <td className="px-1.5 py-2 text-center font-mono text-[11px] text-slate-500">
                        {r.izin}
                      </td>
                      <td className="px-1.5 py-2 text-center font-mono text-[11px] text-slate-500">
                        {r.alpa}
                      </td>
                      <td className="px-1.5 py-2 text-center font-mono text-[11px] font-bold text-slate-700">
                        {r.total ? `${r.pct}%` : "–"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <p className="px-1 text-[12px] leading-relaxed text-slate-400 desc">
            H = hadir, S = sakit, I = izin, A = alpa. Angka pada kepala kolom adalah tanggal
            pertemuan. Persentase dihitung dari pertemuan yang tercatat pada bulan ini.
          </p>
        </>
      )}
    </div>
  );
}
