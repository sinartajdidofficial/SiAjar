import { useMemo, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  Clock,
  FileText,
  LayoutList,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useStore } from "../lib/store";
import { colorOf } from "../lib/seed";
import {
  CAL_TYPE_META,
  CAL_TYPE_ORDER,
  SEMESTER_MONTHS,
  pekanEfektif,
  sortedEvents,
  sortProgramItems,
} from "../lib/perangkat";
import type {
  CalendarEvent,
  CalendarType,
  LessonPlan,
  Page,
  ProgramItem,
} from "../lib/types";
import { cn, formatDateShort, parseISO, todayISO, uid } from "../lib/utils";
import { exportReport, type ExportFormat, type ReportData } from "../lib/export";
import {
  calendarReport,
  lessonPlanReport,
  pekanEfektifReport,
  prosemReport,
  protaReport,
} from "../lib/reports";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ExportButtons,
  Field,
  Input,
  Modal,
  PageHeader,
  Segmented,
  Select,
  TextArea,
  inputCls,
  useToast,
} from "../components/ui";

type Section = "kalender" | "prota" | "prosem" | "modul" | "pekan";

const SECTIONS: Array<{ value: Section; label: string; icon: LucideIcon }> = [
  { value: "kalender", label: "Kalender", icon: CalendarDays },
  { value: "prota", label: "Prota", icon: BookOpen },
  { value: "prosem", label: "Prosem", icon: LayoutList },
  { value: "modul", label: "Modul Ajar", icon: FileText },
  { value: "pekan", label: "Pekan Efektif", icon: Clock },
];

const MONTH_NAMES = [
 "Januari",
 "Februari",
 "Maret",
 "April",
 "Mei",
 "Juni",
 "Juli",
 "Agustus",
 "September",
 "Oktober",
 "November",
 "Desember",
];

export default function Perangkat({ nav }: { nav: (page: Page) => void }) {
  const { data, update } = useStore();
  const toast = useToast();

  const [section, setSection] = useState<Section>("kalender");
  const [classId, setClassId] = useState(data.classes[0]?.id ?? "");
  const [semester, setSemester] = useState<string>(
    data.settings.semester === "Genap" ? "Genap" : "Ganjil",
  );

  const [eventForm, setEventForm] = useState<{ event?: CalendarEvent } | null>(null);
  const [programForm, setProgramForm] = useState<{ item?: ProgramItem } | null>(null);
  const [planForm, setPlanForm] = useState<{ plan?: LessonPlan } | null>(null);
  const [planDetailId, setPlanDetailId] = useState<string | null>(null);
  const [planQuery, setPlanQuery] = useState("");
  const [confirm, setConfirm] = useState<
    null | { kind: "event" | "program" | "plan"; id: string }
  >(null);

  const activeClassId = data.classes.some((c) => c.id === classId)
    ? classId
    : data.classes[0]?.id ?? "";
  const activeClass = data.classes.find((c) => c.id === activeClassId);
  const classColor = colorOf(activeClass?.color ?? "indigo");

  const events = useMemo(() => sortedEvents(data.calendarEvents), [data.calendarEvents]);
  const eventGroups = useMemo(() => {
    const groups: Array<{ key: string; label: string; items: CalendarEvent[] }> = [];
    events.forEach((e) => {
      const d = parseISO(e.date);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      let group = groups.find((g) => g.key === key);
      if (!group) {
        group = {
          key,
          label: `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`,
          items: [],
        };
        groups.push(group);
      }
      group.items.push(e);
    });
    return groups;
  }, [events]);

  const programItems = useMemo(
    () =>
      sortProgramItems(
        data.programItems.filter(
          (p) => p.classId === activeClassId && p.semester === semester,
        ),
        semester,
      ),
    [data.programItems, activeClassId, semester],
  );

  const planList = useMemo(() => {
    const q = planQuery.trim().toLowerCase();
    return data.lessonPlans
      .filter((p) => p.classId === activeClassId)
      .filter(
        (p) =>
          !q ||
          p.title.toLowerCase().includes(q) ||
          (p.topic ?? "").toLowerCase().includes(q),
      )
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [data.lessonPlans, activeClassId, planQuery]);

  const planDetail = data.lessonPlans.find((p) => p.id === planDetailId) ?? null;
  const pekan = useMemo(() => pekanEfektif(data, activeClassId), [data, activeClassId]);

  const runExport = async (
    format: ExportFormat,
    build: () => ReportData,
    label: string,
  ) => {
    try {
      await exportReport(format, build());
      toast(`${label} (${format === "xlsx" ? "Excel" : "PDF"}) diunduh`);
    } catch {
      toast("Gagal membuat file ekspor", "error");
    }
  };

  /* ---------- handlers ---------- */

  const saveEvent = (values: Omit<CalendarEvent, "id">, id?: string) => {
    update((d) => {
      if (id) {
        const idx = d.calendarEvents.findIndex((e) => e.id === id);
        if (idx >= 0) d.calendarEvents[idx] = { ...d.calendarEvents[idx], ...values };
      } else {
        d.calendarEvents.push({ id: uid("cal"), ...values });
      }
    });
    toast(id ? "Kegiatan diperbarui" : "Kegiatan ditambahkan");
    setEventForm(null);
  };

  const saveProgram = (values: Omit<ProgramItem, "id">, id?: string) => {
    update((d) => {
      if (id) {
        const idx = d.programItems.findIndex((p) => p.id === id);
        if (idx >= 0) d.programItems[idx] = { ...d.programItems[idx], ...values };
      } else {
        d.programItems.push({ id: uid("prg"), ...values });
      }
    });
    toast(id ? "Materi diperbarui" : "Materi ditambahkan");
    setProgramForm(null);
  };

  const savePlan = (values: Omit<LessonPlan, "id">, id?: string) => {
    update((d) => {
      if (id) {
        const idx = d.lessonPlans.findIndex((p) => p.id === id);
        if (idx >= 0) d.lessonPlans[idx] = { ...d.lessonPlans[idx], ...values };
      } else {
        d.lessonPlans.push({ id: uid("rpp"), ...values });
      }
    });
    toast(id ? "Modul ajar diperbarui" : "Modul ajar tersimpan");
    setPlanForm(null);
  };

  const removeItem = () => {
    if (!confirm) return;
    const { kind, id } = confirm;
    update((d) => {
      if (kind === "event") d.calendarEvents = d.calendarEvents.filter((e) => e.id !== id);
      if (kind === "program") d.programItems = d.programItems.filter((p) => p.id !== id);
      if (kind === "plan") {
        d.lessonPlans = d.lessonPlans.filter((p) => p.id !== id);
      }
    });
    toast(
      kind === "event"
        ? "Kegiatan dihapus"
        : kind === "program"
          ? "Materi dihapus"
          : "Modul ajar dihapus",
    );
    if (kind === "plan" && planDetailId === id) setPlanDetailId(null);
    setConfirm(null);
  };

  /* ---------- render ---------- */

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Perencanaan"
        title="Perangkat Ajar"
        subtitle="Kalender pendidikan, Prota, Prosem, modul ajar, dan pekan efektif."
      />

      {/* Section chips */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {SECTIONS.map((item) => {
          const active = item.value === section;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => setSection(item.value)}
              className={cn(
 "flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-[12.5px] font-bold tracking-tight transition",
                active
                  ? "border-slate-900 bg-slate-900 text-slate-50 shadow-none"
                  : "border-slate-200 bg-white text-slate-600",
              )}
            >
              <item.icon size={15} />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Class chips (semua bagian kecuali kalender) */}
      {section !== "kalender" &&
        (data.classes.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Belum ada kelas"
            desc="Buat kelas di menu Kelas & Siswa untuk menyusun perangkat ajar."
            action={<Button onClick={() => nav("kelas")}>Buka Kelas</Button>}
          />
        ) : (
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {data.classes.map((cl) => {
              const cc = colorOf(cl.color);
              const active = cl.id === activeClassId;
              return (
                <button
                  key={cl.id}
                  type="button"
                  onClick={() => setClassId(cl.id)}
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
        ))}

      {/* ---------------- KALENDER PENDIDIKAN ---------------- */}
      {section === "kalender" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="order-1 mr-auto text-[12.5px] text-slate-500">
              {events.length} kegiatan tercatat
            </p>
            <ExportButtons
              className="order-3 sm:order-2"
              onExcel={() =>
                runExport("xlsx", () => calendarReport(data, events), "Kalender pendidikan")
              }
              onPdf={() =>
                runExport("pdf", () => calendarReport(data, events), "Kalender pendidikan")
              }
              disabled={events.length === 0}
            />
            <Button
              size="sm"
              className="order-2 sm:order-3"
              onClick={() => setEventForm({ event: undefined })}
            >
              <Plus size={15} /> Kegiatan
            </Button>
          </div>

          {events.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="Belum ada kegiatan"
              desc="Catat awal semester, pekan ujian, hari libur, dan kegiatan sekolah agar pekan efektif dihitung otomatis."
              action={
                <Button onClick={() => setEventForm({ event: undefined })}>
                  <Plus size={16} /> Tambah kegiatan
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {eventGroups.map((group) => (
                <div key={group.key}>
                  <h2 className="eyebrow mb-2 px-1 text-slate-500">{group.label}</h2>
                  <Card className="divide-y divide-dashed divide-slate-200">
                    {group.items.map((e) => (
                      <div key={e.id} className="flex items-start gap-3 px-3.5 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-[14px] font-bold tracking-tight text-slate-800">
                              {e.title}
                            </p>
                            <Badge className={CAL_TYPE_META[e.type]?.badge}>
                              {CAL_TYPE_META[e.type]?.label ?? "Lain-lain"}
                            </Badge>
                          </div>
                          <p className="mt-1 font-mono text-[11px] text-slate-500">
                            {e.endDate && e.endDate !== e.date
                              ? `${formatDateShort(e.date)} – ${formatDateShort(e.endDate)}`
                              : formatDateShort(e.date)}
                          </p>
                          {e.note && (
                            <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500 desc">
                              {e.note}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <button
                            type="button"
                            onClick={() => setEventForm({ event: e })}
                            aria-label={`Ubah ${e.title}`}
                            className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-slate-100 text-slate-500 transition hover:bg-slate-200"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirm({ kind: "event", id: e.id })}
                            aria-label={`Hapus ${e.title}`}
                            className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-rose-50 text-rose-500 transition hover:bg-rose-100"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </Card>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---------------- PROTA / PROSEM ---------------- */}
      {(section === "prota" || section === "prosem") && data.classes.length > 0 && (
        <div className="space-y-3">
          <Segmented
            value={semester}
            onChange={setSemester}
            options={[
              { value: "Ganjil", label: "Semester Ganjil" },
              { value: "Genap", label: "Semester Genap" },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2">
            <p className="order-1 mr-auto text-[12.5px] text-slate-500">
              {programItems.length} unit ·{" "}
              {programItems.reduce((sum, p) => sum + (Number(p.jp) || 0), 0)} JP
            </p>
            <ExportButtons
              className="order-3 sm:order-2"
              onExcel={() =>
                  runExport(
 "xlsx",
                    () =>
                      section === "prota"
                        ? protaReport(data, activeClassId, semester, data.programItems)
                        : prosemReport(data, activeClassId, semester, data.programItems),
                    section === "prota" ? "Program tahunan" : "Program semester",
                  )
                }
                onPdf={() =>
                  runExport(
 "pdf",
                    () =>
                      section === "prota"
                        ? protaReport(data, activeClassId, semester, data.programItems)
                        : prosemReport(data, activeClassId, semester, data.programItems),
                    section === "prota" ? "Program tahunan" : "Program semester",
                  )
                }
              disabled={programItems.length === 0}
            />
            <Button
              size="sm"
              className="order-2 sm:order-3"
              onClick={() => setProgramForm({ item: undefined })}
            >
              <Plus size={15} /> Materi
            </Button>
          </div>

          {programItems.length === 0 ? (
            <EmptyState
              icon={section === "prota" ? BookOpen : LayoutList}
              title={
                section === "prota"
                  ? "Belum ada program tahunan"
                  : "Belum ada program semester"
              }
              desc="Tambahkan unit atau materi pembelajaran beserta alokasi JP dan bulan pelaksanaannya."
              action={
                <Button onClick={() => setProgramForm({ item: undefined })}>
                  <Plus size={16} /> Tambah materi
                </Button>
              }
            />
          ) : section === "prota" ? (
            <Card className="divide-y divide-dashed divide-slate-200">
              {programItems.map((p) => (
                <div key={p.id} className="flex items-center gap-3 px-3.5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-bold tracking-tight text-slate-800">
                      {p.unit}
                    </p>
                    <p className="mt-1 text-[12px] text-slate-500">
                      {p.month || "Belum dijadwalkan"}
                      {p.note ? ` · ${p.note}` : ""}
                    </p>
                  </div>
                  <Badge className={cn("shrink-0", classColor.chip)}>{Number(p.jp) || 0} JP</Badge>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => setProgramForm({ item: p })}
                      aria-label={`Ubah ${p.unit}`}
                      className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-slate-100 text-slate-500 transition hover:bg-slate-200"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirm({ kind: "program", id: p.id })}
                      aria-label={`Hapus ${p.unit}`}
                      className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-rose-50 text-rose-500 transition hover:bg-rose-100"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </Card>
          ) : (
            <div className="space-y-3">
              {(SEMESTER_MONTHS[semester] ?? SEMESTER_MONTHS.Ganjil).map((month) => {
                const items = programItems.filter((p) => p.month === month);
                const jp = items.reduce((sum, p) => sum + (Number(p.jp) || 0), 0);
                return (
                  <Card key={month} className="overflow-hidden">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-100 px-3.5 py-2.5">
                      <p className="eyebrow text-slate-600">{month}</p>
                      <span className="font-mono text-[11px] font-bold text-slate-500">
                        {items.length} unit · {jp} JP
                      </span>
                    </div>
                    {items.length === 0 ? (
                      <p className="px-3.5 py-3 text-[12.5px] text-slate-400">
                        Belum ada materi di bulan ini.
                      </p>
                    ) : (
                      <div className="divide-y divide-dashed divide-slate-200">
                        {items.map((p) => (
                          <div key={p.id} className="flex items-center gap-3 px-3.5 py-3">
                            <div className="min-w-0 flex-1">
                              <p className="text-[14px] font-bold tracking-tight text-slate-800">
                                {p.unit}
                              </p>
                              {p.note && (
                                <p className="mt-1 text-[12px] text-slate-500">{p.note}</p>
                              )}
                            </div>
                            <Badge className={cn("shrink-0", classColor.chip)}>
                              {Number(p.jp) || 0} JP
                            </Badge>
                            <div className="flex shrink-0 gap-1">
                              <button
                                type="button"
                                onClick={() => setProgramForm({ item: p })}
                                aria-label={`Ubah ${p.unit}`}
                                className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-slate-100 text-slate-500 transition hover:bg-slate-200"
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirm({ kind: "program", id: p.id })}
                                aria-label={`Hapus ${p.unit}`}
                                className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-rose-50 text-rose-500 transition hover:bg-rose-100"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------------- MODUL AJAR ---------------- */}
      {section === "modul" && data.classes.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                size={17}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={planQuery}
                onChange={(e) => setPlanQuery(e.target.value)}
                placeholder="Cari judul atau topik modul"
                aria-label="Cari modul ajar"
                className={cn(inputCls, "pl-10")}
              />
            </div>
            <Button onClick={() => setPlanForm({ plan: undefined })}>
              <Plus size={16} /> Modul
            </Button>
          </div>

          {planList.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Belum ada modul ajar"
              desc="Susun modul ajar atau RPP singkat: tujuan pembelajaran, langkah kegiatan, dan penilaian."
              action={
                <Button onClick={() => setPlanForm({ plan: undefined })}>
                  <Plus size={16} /> Buat modul ajar
                </Button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {planList.map((p) => (
                <Card key={p.id} className="overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setPlanDetailId(p.id)}
                    className="flex w-full items-center gap-3 p-3.5 text-left active:scale-[0.99]"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-indigo-100 bg-indigo-50 text-indigo-600">
                      <FileText size={19} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-bold tracking-tight text-slate-900">
                        {p.title}
                      </p>
                      <p className="mt-0.5 truncate text-[12px] text-slate-500">
                        {formatDateShort(p.date)} · {p.meetings || 0} pertemuan ·{" "}
                        {p.jp || 0} JP
                      </p>
                    </div>
                  </button>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---------------- PEKAN EFEKTIF ---------------- */}
      {section === "pekan" && data.classes.length > 0 && (
        <div className="space-y-3">
          <Card className="p-4">
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px]",
                  classColor.chip,
                )}
              >
                <Clock size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="eyebrow text-slate-500">Semester berjalan</p>
                <p className="display mt-1 text-[17px] text-slate-900">
                  {data.settings.academicYear} · Semester {data.settings.semester}
                </p>
                <p className="mt-0.5 text-[12px] text-slate-500">
                  {activeClass?.name} · {pekan.jpMingguan} JP per minggu
                </p>
              </div>
            </div>
            <div className="mt-4 flex sm:justify-end">
              <ExportButtons
                onExcel={() =>
                  runExport(
                    "xlsx",
                    () => pekanEfektifReport(data, activeClassId),
                    "Analisis pekan efektif",
                  )
                }
                onPdf={() =>
                  runExport(
                    "pdf",
                    () => pekanEfektifReport(data, activeClassId),
                    "Analisis pekan efektif",
                  )
                }
              />
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-max border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100">
                    <th className="eyebrow px-3 py-3 text-left text-slate-500">Bulan</th>
                    <th className="eyebrow px-3 py-3 text-center text-slate-500">Pekan</th>
                    <th className="eyebrow px-3 py-3 text-center text-slate-500">
                      Tidak efektif
                    </th>
                    <th className="eyebrow px-3 py-3 text-center text-slate-500">Efektif</th>
                    <th className="eyebrow px-3 py-3 text-center text-slate-500">Jam (JP)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dashed divide-slate-200">
                  {pekan.rows.map((r) => (
                    <tr key={r.month}>
                      <td className="px-3 py-2.5 font-bold tracking-tight text-slate-800">
                        {r.month}
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono text-slate-600">
                        {r.pekan}
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono text-amber-600">
                        {r.tidakEfektif}
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono font-bold text-emerald-700">
                        {r.efektif}
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono text-slate-600">
                        {r.jam}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-900 text-slate-50">
                    <td className="px-3 py-2.5 font-bold">Total</td>
                    <td className="px-3 py-2.5 text-center font-mono">{pekan.totals.pekan}</td>
                    <td className="px-3 py-2.5 text-center font-mono text-amber-300">
                      {pekan.totals.tidakEfektif}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono font-bold text-emerald-300">
                      {pekan.totals.efektif}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono">{pekan.totals.jam}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>

          <p className="px-1 text-[12px] leading-relaxed text-slate-400 desc">
            Pekan tidak efektif dihitung otomatis dari kegiatan pada kalender pendidikan (awal/akhir
            semester, ujian, libur, kegiatan sekolah). Jam efektif = pekan efektif dikali jumlah jam
            mengajar per minggu kelas ini ({pekan.jpMingguan} JP).
            {pekan.jpMingguan === 0
              ? " Tambahkan jadwal ajar kelas ini agar jam efektif terhitung."
              : ""}
          </p>
        </div>
      )}

      {/* ---------------- MODALS ---------------- */}
      {eventForm && (
        <EventForm
          initial={eventForm.event}
          onClose={() => setEventForm(null)}
          onSave={saveEvent}
        />
      )}

      {programForm && (
        <ProgramForm
          initial={programForm.item}
          defaultClassId={activeClassId}
          defaultSemester={semester}
          onClose={() => setProgramForm(null)}
          onSave={saveProgram}
        />
      )}

      {planForm && (
        <LessonPlanForm
          initial={planForm.plan}
          defaultClassId={activeClassId}
          onClose={() => setPlanForm(null)}
          onSave={savePlan}
        />
      )}

      {planDetail && (
        <Modal
          title={planDetail.title}
          subtitle={`${activeClass?.name ?? "-"} · ${formatDateShort(planDetail.date)} · ${planDetail.meetings || 0} pertemuan · ${planDetail.jp || 0} JP`}
          onClose={() => setPlanDetailId(null)}
          footer={
            <div className="space-y-2">
              <ExportButtons
                fixedWidth={false}
                onExcel={() =>
                  runExport("xlsx", () => lessonPlanReport(data, planDetail), "Modul ajar")
                }
                onPdf={() =>
                  runExport("pdf", () => lessonPlanReport(data, planDetail), "Modul ajar")
                }
              />
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  full
                  onClick={() => {
                    setPlanDetailId(null);
                    setPlanForm({ plan: planDetail });
                  }}
                >
                  <Pencil size={15} /> Ubah
                </Button>
                <Button
                  variant="danger"
                  full
                  onClick={() => setConfirm({ kind: "plan", id: planDetail.id })}
                >
                  <Trash2 size={15} /> Hapus
                </Button>
              </div>
            </div>
          }
        >
          <div className="space-y-4">
            {[
              { label: "Topik / materi", value: planDetail.topic },
              { label: "Tujuan pembelajaran", value: planDetail.goals },
              { label: "Langkah / kegiatan pembelajaran", value: planDetail.steps },
              { label: "Penilaian", value: planDetail.assessment },
              { label: "Refleksi / catatan", value: planDetail.note },
            ].map((row) => (
              <div key={row.label}>
                <p className="eyebrow mb-1 text-slate-500">{row.label}</p>
                <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-slate-700 desc">
                  {row.value?.trim() ? row.value : "—"}
                </p>
              </div>
            ))}
          </div>
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog
          title={
            confirm.kind === "event"
              ? "Hapus kegiatan?"
              : confirm.kind === "program"
                ? "Hapus materi?"
                : "Hapus modul ajar?"
          }
          message={
            confirm.kind === "event"
              ? "Kegiatan ini akan dihapus dari kalender pendidikan."
              : confirm.kind === "program"
                ? "Materi ini akan dihapus dari Prota dan Prosem."
                : "Modul ajar beserta isinya akan dihapus permanen."
          }
          onCancel={() => setConfirm(null)}
          onConfirm={removeItem}
        />
      )}

    </div>
  );
}

/* ------------------------------------------------------------------ *
 *  Form kalender
 * ------------------------------------------------------------------ */

function EventForm({
  initial,
  onClose,
  onSave,
}: {
  initial?: CalendarEvent;
  onClose: () => void;
  onSave: (values: Omit<CalendarEvent, "id">, id?: string) => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [type, setType] = useState<CalendarType>(initial?.type ?? "kegiatan");
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [endDate, setEndDate] = useState(initial?.endDate ?? "");
  const [note, setNote] = useState(initial?.note ?? "");

  const submit = () => {
    if (!title.trim() || !date) return;
    onSave(
      {
        title: title.trim(),
        type,
        date,
        endDate: endDate && endDate >= date ? endDate : undefined,
        note: note.trim() || undefined,
      },
      initial?.id,
    );
  };

  return (
    <Modal
      title={initial ? "Ubah kegiatan" : "Kegiatan baru"}
      onClose={onClose}
      footer={
        <Button full size="lg" onClick={submit} disabled={!title.trim() || !date}>
          Simpan
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Nama kegiatan">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Penilaian Tengah Semester"
            autoFocus
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Jenis">
            <Select value={type} onChange={(e) => setType(e.target.value as CalendarType)}>
              {CAL_TYPE_ORDER.map((t) => (
                <option key={t} value={t}>
                  {CAL_TYPE_META[t].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tanggal mulai">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Sampai tanggal (opsional)" hint="Kosongkan bila hanya satu hari.">
          <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </Field>
        <Field label="Keterangan (opsional)">
          <TextArea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: semua mata pelajaran, pekan ke-8"
          />
        </Field>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ *
 *  Form Prota / Prosem
 * ------------------------------------------------------------------ */

function ProgramForm({
  initial,
  defaultClassId,
  defaultSemester,
  onClose,
  onSave,
}: {
  initial?: ProgramItem;
  defaultClassId: string;
  defaultSemester: string;
  onClose: () => void;
  onSave: (values: Omit<ProgramItem, "id">, id?: string) => void;
}) {
  const { data } = useStore();
  const [classId, setClassId] = useState(initial?.classId ?? defaultClassId);
  const startSemester = initial?.semester ?? defaultSemester;
  const [semester, setSemester] = useState(startSemester);
  const months = SEMESTER_MONTHS[semester] ?? SEMESTER_MONTHS.Ganjil;
  const [month, setMonth] = useState(
    initial?.month && (SEMESTER_MONTHS[startSemester] ?? []).includes(initial.month)
      ? initial.month
      : months[0],
  );
  const [unit, setUnit] = useState(initial?.unit ?? "");
  const [jp, setJp] = useState(String(initial?.jp ?? 8));
  const [note, setNote] = useState(initial?.note ?? "");

  const changeSemester = (value: string) => {
    setSemester(value);
    const list = SEMESTER_MONTHS[value] ?? SEMESTER_MONTHS.Ganjil;
    if (!list.includes(month)) setMonth(list[0]);
  };

  const submit = () => {
    if (!unit.trim()) return;
    onSave(
      {
        classId,
        semester,
        unit: unit.trim(),
        jp: Math.max(1, Math.min(200, Math.round(Number(jp)) || 1)),
        month,
        note: note.trim() || undefined,
      },
      initial?.id,
    );
  };

  return (
    <Modal
      title={initial ? "Ubah materi" : "Materi pembelajaran"}
      subtitle="Dipakai bersama oleh Prota dan Prosem"
      onClose={onClose}
      footer={
        <Button full size="lg" onClick={submit} disabled={!unit.trim()}>
          Simpan
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Unit / materi pembelajaran">
          <TextArea
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            placeholder="Contoh: Eksponen dan logaritma"
            autoFocus
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Kelas">
            <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.subject}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Semester">
            <Select value={semester} onChange={(e) => changeSemester(e.target.value)}>
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Alokasi waktu (JP)">
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              value={jp}
              onChange={(e) => setJp(e.target.value)}
            />
          </Field>
          <Field label="Bulan pelaksanaan">
            <Select value={month} onChange={(e) => setMonth(e.target.value)}>
              {months.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Keterangan (opsional)">
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Bab 1"
          />
        </Field>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ *
 *  Form Modul Ajar
 * ------------------------------------------------------------------ */

function LessonPlanForm({
  initial,
  defaultClassId,
  onClose,
  onSave,
}: {
  initial?: LessonPlan;
  defaultClassId: string;
  onClose: () => void;
  onSave: (values: Omit<LessonPlan, "id">, id?: string) => void;
}) {
  const { data } = useStore();
  const [classId, setClassId] = useState(initial?.classId ?? defaultClassId);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [topic, setTopic] = useState(initial?.topic ?? "");
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [meetings, setMeetings] = useState(String(initial?.meetings ?? 1));
  const [jp, setJp] = useState(String(initial?.jp ?? 2));
  const [goals, setGoals] = useState(initial?.goals ?? "");
  const [steps, setSteps] = useState(initial?.steps ?? "");
  const [assessment, setAssessment] = useState(initial?.assessment ?? "");
  const [note, setNote] = useState(initial?.note ?? "");

  const submit = () => {
    if (!title.trim()) return;
    onSave(
      {
        classId,
        title: title.trim(),
        topic: topic.trim() || undefined,
        date,
        meetings: Math.max(1, Math.round(Number(meetings)) || 1),
        jp: Math.max(1, Math.round(Number(jp)) || 1),
        goals: goals.trim() || undefined,
        steps: steps.trim() || undefined,
        assessment: assessment.trim() || undefined,
        note: note.trim() || undefined,
      },
      initial?.id,
    );
  };

  return (
    <Modal
      title={initial ? "Ubah modul ajar" : "Modul ajar baru"}
      onClose={onClose}
      footer={
        <Button full size="lg" onClick={submit} disabled={!title.trim()}>
          Simpan
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Judul modul">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Modul Ajar — Sifat-sifat Eksponen"
            autoFocus
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Kelas">
            <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.subject}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tanggal">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Topik / materi (opsional)">
          <Input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Contoh: Sifat-sifat eksponen"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Jumlah pertemuan">
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              value={meetings}
              onChange={(e) => setMeetings(e.target.value)}
            />
          </Field>
          <Field label="Alokasi (JP)">
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              value={jp}
              onChange={(e) => setJp(e.target.value)}
            />
          </Field>
        </div>
        <Field label="Tujuan pembelajaran">
          <TextArea
            value={goals}
            onChange={(e) => setGoals(e.target.value)}
            placeholder="Siswa mampu…"
          />
        </Field>
        <Field label="Langkah / kegiatan pembelajaran">
          <TextArea
            value={steps}
            onChange={(e) => setSteps(e.target.value)}
            placeholder={"Pendahuluan: …\nInti: …\nPenutup: …"}
          />
        </Field>
        <Field label="Penilaian">
          <TextArea
            value={assessment}
            onChange={(e) => setAssessment(e.target.value)}
            placeholder="Contoh: tes tertulis singkat dan penilaian latihan"
          />
        </Field>
        <Field label="Refleksi / catatan (opsional)">
          <TextArea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Catatan pelaksanaan atau refleksi guru"
          />
        </Field>
      </div>
    </Modal>
  );
}
