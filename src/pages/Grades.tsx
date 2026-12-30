import { useMemo, useState } from "react";
import {
  ChevronRight,
  ClipboardList,
  GraduationCap,
  ListChecks,
  Pencil,
  Plus,
  Table2,
  Trash2,
  Users,
} from "lucide-react";
import { useStore } from "../lib/store";
import {
  assessmentStats,
  assessmentsOf,
  classRanking,
  classStudents,
  finalScore,
  gradeOf,
} from "../lib/stats";
import { colorOf } from "../lib/seed";
import type { Assessment, AssessmentType, Page } from "../lib/types";
import {
  cn,
  formatDateShort,
  formatNumber,
  scoreColor,
  scoreLabel,
  todayISO,
  uid,
} from "../lib/utils";
import { exportReport, type ExportFormat } from "../lib/export";
import { gradesReport, remedialReport } from "../lib/reports";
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
  useToast,
} from "../components/ui";

const TYPES: AssessmentType[] = ["Tugas", "Ulangan Harian", "UTS", "UAS", "Praktik", "Proyek"];
const TYPE_COLOR: Record<AssessmentType, string> = {
  Tugas: "bg-sky-50 text-sky-600 border-sky-200",
 "Ulangan Harian": "bg-indigo-50 text-indigo-600 border-indigo-200",
  UTS: "bg-amber-50 text-amber-600 border-amber-200",
  UAS: "bg-rose-50 text-rose-600 border-rose-200",
  Praktik: "bg-emerald-50 text-emerald-600 border-emerald-200",
  Proyek: "bg-violet-50 text-violet-600 border-violet-200",
};

export default function Grades({
  initialClassId,
  nav,
}: {
  initialClassId?: string;
  nav: (page: Page) => void;
}) {
  const { data, update } = useStore();
  const toast = useToast();
  const [classId, setClassId] = useState(initialClassId ?? data.classes[0]?.id ?? "");
  const [tab, setTab] = useState<"penilaian" | "rekap" | "remedial">("penilaian");
  const [form, setForm] = useState<{ assessment?: Assessment } | null>(null);
  const [gradingId, setGradingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const kktp = data.settings.kktp || 75;
  const cls = data.classes.find((c) => c.id === classId);
  const c = colorOf(cls?.color ?? "indigo");
  const students = useMemo(() => classStudents(data, classId), [data, classId]);
  const assessments = useMemo(() => assessmentsOf(data, classId), [data, classId]);
  const grading = assessments.find((a) => a.id === gradingId) ?? null;

  const saveAssessment = (values: Omit<Assessment, "id">, id?: string) => {
    update((d) => {
      if (id) {
        const idx = d.assessments.findIndex((a) => a.id === id);
        if (idx >= 0) d.assessments[idx] = { ...d.assessments[idx], ...values };
      } else {
        d.assessments.push({ id: uid("as"), ...values });
      }
    });
    toast(id ? "Penilaian diperbarui" : "Penilaian ditambahkan");
    setForm(null);
  };

  const removeAssessment = (id: string) => {
    update((d) => {
      d.assessments = d.assessments.filter((a) => a.id !== id);
      d.grades = d.grades.filter((g) => g.assessmentId !== id);
    });
    toast("Penilaian dihapus");
    setConfirmId(null);
  };

  const setScore = (assessmentId: string, studentId: string, raw: string) => {
    const value = raw === "" ? null : Number(raw.replace(",", "."));
    update((d) => {
      const idx = d.grades.findIndex(
        (g) => g.assessmentId === assessmentId && g.studentId === studentId,
      );
      if (value === null || Number.isNaN(value)) {
        d.grades = d.grades.filter(
          (g) => !(g.assessmentId === assessmentId && g.studentId === studentId),
        );
        return;
      }
      const score = Math.max(0, Math.min(100, Math.round(value * 10) / 10));
      if (idx >= 0) d.grades[idx].score = score;
      else d.grades.push({ id: uid("gr"), assessmentId, studentId, score });
    });
  };

  const exportGrades = async (format: ExportFormat) => {
    try {
      await exportReport(format, gradesReport(data, classId));
      toast(`Rekap nilai (${format === "xlsx" ? "Excel" : "PDF"}) diunduh`);
    } catch {
      toast("Gagal membuat file ekspor", "error");
    }
  };

  if (data.classes.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Penilaian" title="Nilai siswa" />
        <EmptyState
          icon={GraduationCap}
          title="Belum ada kelas"
          desc="Buat kelas dan tambahkan siswa untuk mulai menilai."
          action={<Button onClick={() => nav("kelas")}>Buat kelas</Button>}
        />
      </div>
    );
  }

  const { rows, rankMap } = classRanking(data, classId);
  const classAvg = (() => {
    const finals = rows.map((r) => r.final).filter((f): f is number => f !== null);
    return finals.length ? finals.reduce((a, b) => a + b, 0) / finals.length : 0;
  })();

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Penilaian"
        title="Nilai siswa"
        subtitle={`KKTP ${kktp} · ${assessments.length} penilaian`}
        action={
          <Button onClick={() => setForm({ assessment: undefined })} disabled={!classId}>
            <Plus size={17} /> Penilaian
          </Button>
        }
      />

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {data.classes.map((cl) => {
          const cc = colorOf(cl.color);
          const active = cl.id === classId;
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

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "penilaian", label: "Penilaian", icon: ListChecks },
          { value: "rekap", label: "Rekap", icon: Table2 },
          { value: "remedial", label: "Remedial", icon: ClipboardList },
        ]}
      />

      {students.length === 0 ? (
        <EmptyState
          icon={Users}
          title={`Belum ada siswa di ${cls?.name ?? "kelas ini"}`}
          desc="Tambahkan siswa di menu Kelas sebelum memberi nilai."
          action={<Button onClick={() => nav("kelas")}>Buka Kelas</Button>}
        />
      ) : tab === "penilaian" ? (
        assessments.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="Belum ada penilaian"
            desc="Buat penilaian seperti “Ulangan Harian 1”, lalu isi nilai tiap siswa."
            action={
              <Button onClick={() => setForm({ assessment: undefined })}>
                <Plus size={16} /> Tambah penilaian
              </Button>
            }
          />
        ) : (
          <div className="space-y-2.5">
            {assessments.map((a) => {
              const st = assessmentStats(data, a.id);
              return (
                <Card key={a.id} className="overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setGradingId(a.id)}
                    className="flex w-full items-center gap-3 p-3.5 text-left active:scale-[0.99]"
                  >
                    <span
                      className={cn(
 "flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border",
                        TYPE_COLOR[a.type],
                      )}
                    >
                      <GraduationCap size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-bold tracking-tight text-slate-900">
                        {a.title}
                      </p>
                      <p className="mt-0.5 truncate text-[12px] text-slate-500">
                        {a.type} · {formatDateShort(a.date)} · bobot {a.weight}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      {st.count ? (
                        <>
                          <p className="display text-[17px] text-slate-900 tabular-nums">{st.avg}</p>
                          <p className="font-mono text-[10px] text-slate-400">{st.count} nilai</p>
                        </>
                      ) : (
                        <Badge className="bg-amber-100 text-amber-700">Belum diisi</Badge>
                      )}
                    </div>
                    <ChevronRight size={18} className="shrink-0 text-slate-300" />
                  </button>
                </Card>
              );
            })}
          </div>
        )
      ) : tab === "rekap" ? (
        <div className="space-y-3">
          <Card className="flex items-center gap-3 p-4">
            <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px]", c.chip)}>
              <GraduationCap size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="eyebrow text-slate-500">Rata-rata kelas</p>
              <p className="display mt-1 text-[22px] text-slate-900 tabular-nums">
                {formatNumber(classAvg)}{" "}
                <span className="text-[12px] font-semibold tracking-normal text-slate-400">
                  / 100
                </span>
              </p>
            </div>
          </Card>

          {assessments.length === 0 ? (
            <EmptyState
              icon={Table2}
              title="Belum ada nilai untuk direkap"
              desc="Tambahkan penilaian pada tab Penilaian terlebih dahulu."
            />
          ) : (
            <>
            <div className="flex justify-end">
              <ExportButtons
                onExcel={() => exportGrades("xlsx")}
                onPdf={() => exportGrades("pdf")}
              />
            </div>
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-max border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100 text-left">
                      <th className="eyebrow sticky left-0 z-10 bg-slate-100 px-3 py-3 text-slate-500">
                        Siswa
                      </th>
                      {assessments.map((a) => (
                        <th
                          key={a.id}
                          className="eyebrow min-w-[92px] max-w-[130px] px-3 py-3 text-center leading-snug whitespace-normal text-slate-500"
                        >
                          {a.title}
                        </th>
                      ))}
                      <th className="eyebrow px-3 py-3 text-center text-slate-500">Akhir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-dashed divide-slate-200">
                    {rows
                      .slice()
                      .sort((a, b) => (rankMap.get(a.student.id) ?? 99) - (rankMap.get(b.student.id) ?? 99))
                      .map(({ student, final }) => (
                        <tr key={student.id}>
                          <td className="sticky left-0 z-10 max-w-[160px] bg-white px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-900 font-mono text-[10px] font-bold text-amber-300">
                                {rankMap.get(student.id)}
                              </span>
                              <span className="truncate font-bold tracking-tight text-slate-800">
                                {student.name}
                              </span>
                            </div>
                          </td>
                          {assessments.map((a) => {
                            const g = gradeOf(data, a.id, student.id);
                            return (
                              <td key={a.id} className="px-3 py-2.5 text-center">
                                {g ? (
                                  <span className={cn("font-semibold", scoreColor(g.score, kktp))}>
                                    {g.score}
                                  </span>
                                ) : (
                                  <span className="text-slate-300">–</span>
                                )}
                              </td>
                            );
                          })}
                          <td className="px-3 py-2.5 text-center">
                            {final === null ? (
                              <span className="text-slate-300">–</span>
                            ) : (
                              <span
                                className={cn(
 "inline-flex rounded-lg px-2 py-1 text-[13px] font-extrabold",
                                  final >= kktp
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-rose-50 text-rose-600",
                                )}
                              >
                                {final}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </Card>
            </>
          )}
          <p className="px-1 text-[12px] leading-relaxed text-slate-400 desc">
            Nilai akhir = rata-rata berbobot dari semua penilaian yang sudah diisi. Nilai ≥ {kktp}{" "}
            dinyatakan tuntas.
          </p>
        </div>
      ) : (
        <RemedialPanel classId={classId} kktp={kktp} />
      )}

      {form && (
        <AssessmentForm
          initial={form.assessment}
          classId={classId}
          onClose={() => setForm(null)}
          onSave={saveAssessment}
        />
      )}

      {grading && (
        <Modal
          title={grading.title}
          subtitle={`${grading.type} · ${formatDateShort(grading.date)} · bobot ${grading.weight}`}
          onClose={() => setGradingId(null)}
          footer={
            <div className="space-y-2">
              <Button full size="lg" onClick={() => setGradingId(null)}>
                Selesai
              </Button>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  full
                  onClick={() => setForm({ assessment: grading })}
                >
                  <Pencil size={15} /> Ubah
                </Button>
                <Button variant="danger" full onClick={() => setConfirmId(grading.id)}>
                  <Trash2 size={15} /> Hapus
                </Button>
              </div>
            </div>
          }
        >
          <GradeEntry
            assessmentId={grading.id}
            onScore={setScore}
          />
        </Modal>
      )}

      {confirmId && (
        <ConfirmDialog
          title="Hapus penilaian?"
          message="Semua nilai siswa untuk penilaian ini akan ikut terhapus."
          onCancel={() => setConfirmId(null)}
          onConfirm={() => {
            removeAssessment(confirmId);
            setGradingId(null);
          }}
        />
      )}
    </div>
  );
}

function GradeEntry({
  assessmentId,
  onScore,
}: {
  assessmentId: string;
  onScore: (assessmentId: string, studentId: string, raw: string) => void;
}) {
  const { data } = useStore();
  const assessment = data.assessments.find((a) => a.id === assessmentId);
  if (!assessment) return null;
  const students = classStudents(data, assessment.classId);
  const st = assessmentStats(data, assessmentId);
  const kktp = data.settings.kktp || 75;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <StatBox label="Terisi" value={`${st.count}/${students.length}`} />
        <StatBox label="Rata-rata" value={st.count ? String(st.avg) : "—"} />
        <StatBox label="Tertinggi" value={st.count ? String(st.max) : "—"} />
      </div>
      <div className="space-y-2">
        {students.map((s) => (
          <ScoreRow
            key={s.id}
            studentName={s.name}
            initial={gradeOf(data, assessmentId, s.id)?.score}
            kktp={kktp}
            onScore={(raw) => onScore(assessmentId, s.id, raw)}
          />
        ))}
      </div>
    </div>
  );
}

function ScoreRow({
  studentName,
  initial,
  kktp,
  onScore,
}: {
  studentName: string;
  initial?: number;
  kktp: number;
  onScore: (raw: string) => void;
}) {
  const [text, setText] = useState(initial === undefined ? "" : String(initial));
  const num = Number(text.replace(",", "."));
  const valid = text !== "" && !Number.isNaN(num);

  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2">
      <p className="min-w-0 flex-1 truncate text-[14px] font-bold tracking-tight text-slate-800">
        {studentName}
      </p>
      {valid && (
        <span
          className={cn(
 "hidden shrink-0 text-[11px] font-semibold sm:block",
            scoreColor(num, kktp),
          )}
        >
          {scoreLabel(num, kktp)}
        </span>
      )}
      <input
        type="number"
        inputMode="decimal"
        min={0}
        max={100}
        step={1}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onScore(e.target.value);
        }}
        aria-label={`Nilai ${studentName}`}
        placeholder="–"
        className="h-10 w-20 shrink-0 rounded-[9px] border border-slate-900/60 bg-white text-center text-[15px] font-bold text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
      />
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 text-center">
      <p className="display text-[17px] text-slate-900 tabular-nums">{value}</p>
      <p className="eyebrow mt-0.5 text-[9px] text-slate-400">{label}</p>
    </div>
  );
}

function AssessmentForm({
  initial,
  classId,
  onClose,
  onSave,
}: {
  initial?: Assessment;
  classId: string;
  onClose: () => void;
  onSave: (values: Omit<Assessment, "id">, id?: string) => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [type, setType] = useState<AssessmentType>(initial?.type ?? "Ulangan Harian");
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [weight, setWeight] = useState(String(initial?.weight ?? 1));

  const submit = () => {
    if (!title.trim()) return;
    const w = Math.max(1, Math.min(10, Number(weight) || 1));
    onSave(
      {
        classId: initial?.classId ?? classId,
        title: title.trim(),
        type,
        date,
        weight: w,
      },
      initial?.id,
    );
  };

  return (
    <Modal
      title={initial ? "Ubah penilaian" : "Penilaian baru"}
      onClose={onClose}
      footer={
        <Button full size="lg" onClick={submit} disabled={!title.trim()}>
          Simpan
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Nama penilaian">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Ulangan Harian 1 — Eksponen"
            autoFocus
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Jenis">
            <Select value={type} onChange={(e) => setType(e.target.value as AssessmentType)}>
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tanggal">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Bobot penilaian" hint="1 = ringan, 2 = dua kali lebih penting dari bobot 1.">
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={10}
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </Field>
      </div>
    </Modal>
  );
}


/* ------------------------------------------------------------------ *
 *  Remedial & pengayaan
 * ------------------------------------------------------------------ */

function RemedialPanel({ classId, kktp }: { classId: string; kktp: number }) {
  const { data, update } = useStore();
  const toast = useToast();
  const [scope, setScope] = useState("final");

  const students = useMemo(() => classStudents(data, classId), [data, classId]);
  const assessments = useMemo(() => assessmentsOf(data, classId), [data, classId]);
  const scopeId =
    scope !== "final" && assessments.some((a) => a.id === scope) ? scope : "final";

  const rows = students
    .map((student) => ({
      student,
      score:
        scopeId === "final"
          ? finalScore(data, classId, student.id)
          : gradeOf(data, scopeId, student.id)?.score ?? null,
    }))
    .filter((r): r is { student: (typeof r)["student"]; score: number } => r.score !== null)
    .sort((a, b) => a.score - b.score);

  const remedial = rows.filter((r) => r.score < kktp);
  const enrichment = rows.filter((r) => r.score >= kktp);
  const pct = rows.length ? Math.round((enrichment.length / rows.length) * 100) : 0;

  const note =
    data.remedialPlans.find((p) => p.classId === classId && p.scopeId === scopeId)?.note ?? "";

  const saveNote = (value: string) => {
    update((d) => {
      const idx = d.remedialPlans.findIndex(
        (p) => p.classId === classId && p.scopeId === scopeId,
      );
      if (value.trim() === "") {
        if (idx >= 0) d.remedialPlans.splice(idx, 1);
        return;
      }
      if (idx >= 0) d.remedialPlans[idx].note = value;
      else d.remedialPlans.push({ id: uid("rem"), classId, scopeId, note: value });
    });
  };

  const exportRemedial = async (format: ExportFormat) => {
    try {
      await exportReport(format, remedialReport(data, classId, scopeId, note));
      toast(`Program remedial (${format === "xlsx" ? "Excel" : "PDF"}) diunduh`);
    } catch {
      toast("Gagal membuat file ekspor", "error");
    }
  };

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="Belum ada nilai untuk dianalisis"
        desc="Isi nilai siswa pada salah satu penilaian, lalu daftar remedial dan pengayaan muncul otomatis di sini."
      />
    );
  }

  return (
    <div className="space-y-3">
      <Card className="p-3.5">
        <Field label="Lingkup penilaian">
          <Select value={scopeId} onChange={(e) => setScope(e.target.value)}>
            <option value="final">Nilai akhir (gabungan semua penilaian)</option>
            {assessments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </Select>
        </Field>
        <p className="mt-2 text-[12px] leading-relaxed text-slate-500 desc">
          Batas ketuntasan (KKTP) {kktp}. Nilai di bawah {kktp} masuk program remedial, nilai{" "}
          {kktp} ke atas mendapat pengayaan.
        </p>
      </Card>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-2 py-2.5 text-center">
          <p className="display text-[19px] text-rose-600 tabular-nums">{remedial.length}</p>
          <p className="eyebrow mt-0.5 text-[9px] text-rose-500">Remedial</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-2 py-2.5 text-center">
          <p className="display text-[19px] text-emerald-700 tabular-nums">{enrichment.length}</p>
          <p className="eyebrow mt-0.5 text-[9px] text-emerald-600">Pengayaan</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 text-center">
          <p className="display text-[19px] text-slate-900 tabular-nums">{pct}%</p>
          <p className="eyebrow mt-0.5 text-[9px] text-slate-400">Tuntas</p>
        </div>
      </div>

      <div className="flex justify-end">
        <ExportButtons
          onExcel={() => exportRemedial("xlsx")}
          onPdf={() => exportRemedial("pdf")}
        />
      </div>

      <Card className="divide-y divide-dashed divide-slate-200">
        {[...remedial, ...enrichment].map(({ student, score }) => {
          const isRemedial = score < kktp;
          return (
            <div key={student.id} className="flex items-center gap-3 px-3.5 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-bold tracking-tight text-slate-800">
                  {student.name}
                </p>
                {student.nis && (
                  <p className="mt-0.5 font-mono text-[10px] text-slate-400">NIS {student.nis}</p>
                )}
              </div>
              <span
                className={cn(
 "shrink-0 font-mono text-[14px] font-bold tabular-nums",
                  scoreColor(score, kktp),
                )}
              >
                {score}
              </span>
              <Badge
                className={cn(
 "shrink-0",
                  isRemedial ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700",
                )}
              >
                {isRemedial ? "Remedial" : "Pengayaan"}
              </Badge>
            </div>
          );
        })}
      </Card>

      <Card className="p-3.5">
        <Field
          label="Program tindak lanjut"
          hint="Tersimpan otomatis. Ikut tercetak di laporan remedi & pengayaan."
        >
          <TextArea
            key={`${classId}-${scopeId}`}
            defaultValue={note}
            onBlur={(e) => saveNote(e.target.value)}
            placeholder="Contoh: Remedial dilaksanakan Senin dan Rabu setelah jam pelajaran; pengayaan berupa tugas mandiri."
          />
        </Field>
      </Card>
    </div>
  );
}
