import { useState } from "react";
import {
  Archive as ArchiveIcon,
  ArchiveRestore,
  CalendarPlus,
  Download,
  Trash2,
} from "lucide-react";
import { useStore } from "../lib/store";
import {
  applySnapshot,
  clearTeachingData,
  hasTeachingData,
  snapshotOf,
} from "../lib/archive";
import type { ArchiveRecord } from "../lib/types";
import { cn, downloadFile, formatDateShort, toISO, uid } from "../lib/utils";
import { exportReport, type ExportFormat } from "../lib/export";
import { archiveSummaryReport } from "../lib/reports";
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ExportButtons,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  useToast,
} from "../components/ui";

function archiveStats(arc: ArchiveRecord) {
  const s = arc.snapshot;
  return [
    { label: "Kelas", value: s.classes?.length ?? 0 },
    { label: "Siswa", value: s.students?.length ?? 0 },
    { label: "Jurnal", value: s.journals?.length ?? 0 },
    { label: "Absensi", value: s.attendance?.length ?? 0 },
    { label: "Penilaian", value: s.assessments?.length ?? 0 },
    { label: "Modul", value: s.lessonPlans?.length ?? 0 },
  ];
}

export default function ArchivePage() {
  const { data, update } = useStore();
  const toast = useToast();

  const [newOpen, setNewOpen] = useState(false);
  const [newYear, setNewYear] = useState(data.settings.academicYear);
  const [newSemester, setNewSemester] = useState(
    data.settings.semester === "Ganjil" ? "Genap" : "Ganjil",
  );
  const [keepRoster, setKeepRoster] = useState<"keep" | "fresh">("keep");
  const [confirm, setConfirm] = useState<null | {
    kind: "restore" | "delete";
    arc: ArchiveRecord;
  }>(null);

  const archives = [...data.archives].sort((a, b) => b.archivedAt - a.archivedAt);

  const counts = [
    { label: "Kelas", value: data.classes.length },
    { label: "Siswa", value: data.students.length },
    { label: "Jurnal", value: data.journals.length },
    { label: "Absensi", value: data.attendance.length },
    { label: "Penilaian", value: data.assessments.length },
    { label: "Modul", value: data.lessonPlans.length },
  ];

  const startNew = () => {
    const year = newYear.trim() || data.settings.academicYear;
    update((d) => {
      if (hasTeachingData(d)) {
        d.archives.unshift({
          id: uid("arc"),
          label: `${d.settings.academicYear} · Semester ${d.settings.semester}`,
          academicYear: d.settings.academicYear,
          semester: d.settings.semester,
          archivedAt: Date.now(),
          snapshot: snapshotOf(d),
        });
      }
      clearTeachingData(d, keepRoster === "keep");
      d.settings.academicYear = year;
      d.settings.semester = newSemester;
    });
    toast("Data lama diarsipkan, semester baru siap dipakai");
    setNewOpen(false);
  };

  const restore = (arc: ArchiveRecord) => {
    update((d) => {
      if (hasTeachingData(d)) {
        d.archives.unshift({
          id: uid("arc"),
          label: `Cadangan sebelum pemulihan · ${d.settings.academicYear} Sem ${d.settings.semester}`,
          academicYear: d.settings.academicYear,
          semester: d.settings.semester,
          archivedAt: Date.now(),
          snapshot: snapshotOf(d),
        });
      }
      d.archives = d.archives.filter((a) => a.id !== arc.id);
      applySnapshot(d, arc.snapshot);
      if (arc.academicYear) d.settings.academicYear = arc.academicYear;
      if (arc.semester) d.settings.semester = arc.semester;
    });
    toast("Arsip dipulihkan menjadi data aktif");
    setConfirm(null);
  };

  const removeArchive = (id: string) => {
    update((d) => {
      d.archives = d.archives.filter((a) => a.id !== id);
    });
    toast("Arsip dihapus");
    setConfirm(null);
  };

  const downloadArchive = (arc: ArchiveRecord) => {
    const name = `arsip-siajar-${arc.academicYear.replace("/", "-")}-${arc.semester}-${toISO(new Date(arc.archivedAt))}.json`;
    downloadFile(name, JSON.stringify(arc, null, 2), "application/json");
    toast("Berkas arsip diunduh");
  };

  const exportSummary = async (format: ExportFormat) => {
    try {
      await exportReport(format, archiveSummaryReport(data, archives));
      toast(`Ringkasan arsip (${format === "xlsx" ? "Excel" : "PDF"}) diunduh`);
    } catch {
      toast("Gagal membuat file ekspor", "error");
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Arsip data"
        title="Arsip & Semester"
        subtitle="Mulai semester atau tahun ajaran baru tanpa kehilangan data lama."
      />

      {/* Semester berjalan */}
      <Card className="p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-slate-900/15 bg-slate-100 text-slate-700">
            <ArchiveIcon size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="eyebrow text-slate-500">Semester berjalan</p>
            <p className="display mt-1.5 text-[22px] text-slate-900">
              {data.settings.academicYear}
            </p>
            <span className="mt-1.5 inline-flex items-center rounded-[6px] border border-slate-900/15 bg-slate-100 px-2 py-1 font-mono text-[10px] font-bold tracking-[0.08em] text-slate-600 uppercase">
              Semester {data.settings.semester}
            </span>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {counts.map((c) => (
            <div
              key={c.label}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 text-center"
            >
              <p className="display text-[18px] text-slate-900 tabular-nums">{c.value}</p>
              <p className="eyebrow mt-0.5 text-[9px] text-slate-400">{c.label}</p>
            </div>
          ))}
        </div>
        <p className="mt-3.5 text-[12px] leading-relaxed text-slate-500 desc">
          Saat memulai semester baru, seluruh data mengajar saat ini (jurnal, absensi, nilai,
          perangkat ajar, kalender) disimpan sebagai arsip terlebih dahulu.
        </p>
        <Button full size="lg" className="mt-4" onClick={() => setNewOpen(true)}>
          <CalendarPlus size={17} /> Mulai semester baru
        </Button>
      </Card>

      {/* Daftar arsip */}
      <div>
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow text-slate-500">Tersimpan</p>
            <h2 className="display text-[17px] text-slate-900">Daftar arsip</h2>
          </div>
          <ExportButtons
            onExcel={() => exportSummary("xlsx")}
            onPdf={() => exportSummary("pdf")}
            disabled={archives.length === 0}
          />
        </div>

        {archives.length === 0 ? (
          <EmptyState
            icon={ArchiveIcon}
            title="Belum ada arsip"
            desc="Arsip terbentuk otomatis saat Anda memulai semester atau tahun ajaran baru."
            action={
              <Button onClick={() => setNewOpen(true)}>
                <CalendarPlus size={16} /> Mulai semester baru
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {archives.map((arc) => (
              <Card key={arc.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-bold tracking-tight text-slate-900">
                      {arc.label}
                    </p>
                    <p className="mt-0.5 font-mono text-[10.5px] text-slate-400">
                      Diarsipkan {formatDateShort(toISO(new Date(arc.archivedAt)))}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {archiveStats(arc).map((s) => (
                    <span
                      key={s.label}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[10px] font-bold tracking-wide text-slate-600 uppercase"
                    >
                      {s.label}
                      <span className="text-slate-900">{s.value}</span>
                    </span>
                  ))}
                </div>

                <div className="mt-3.5 flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfirm({ kind: "restore", arc })}
                  >
                    <ArchiveRestore size={14} /> Pulihkan
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => downloadArchive(arc)}
                  >
                    <Download size={14} /> Unduh
                  </Button>
                  <button
                    type="button"
                    onClick={() => setConfirm({ kind: "delete", arc })}
                    aria-label={`Hapus arsip ${arc.label}`}
                    className={cn(
 "ml-auto flex h-8 w-8 items-center justify-center rounded-[8px] bg-rose-50 text-rose-500 transition hover:bg-rose-100",
                    )}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Modal semester baru */}
      {newOpen && (
        <Modal
          title="Mulai semester / tahun ajaran baru"
          subtitle="Data semester ini akan diarsipkan otomatis"
          onClose={() => setNewOpen(false)}
          footer={
            <Button full size="lg" onClick={startNew}>
              Arsipkan & mulai
            </Button>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Tahun ajaran baru">
                <Input
                  value={newYear}
                  onChange={(e) => setNewYear(e.target.value)}
                  placeholder="2026/2027"
                />
              </Field>
              <Field label="Semester baru">
                <Select
                  value={newSemester}
                  onChange={(e) => setNewSemester(e.target.value)}
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </Select>
              </Field>
            </div>

            <div>
              <span className="eyebrow mb-1.5 block text-slate-500">
                Data kelas & siswa
              </span>
              <div className="grid grid-cols-1 gap-2">
                {(
                  [
                    {
                      value: "keep",
                      title: "Pertahankan kelas & siswa",
                      desc: "Cocok saat naik semester dalam tahun ajaran yang sama.",
                    },
                    {
                      value: "fresh",
                      title: "Mulai dari kosong",
                      desc: "Kelas, siswa, dan jadwal dikosongkan untuk tahun ajaran baru.",
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setKeepRoster(opt.value)}
                    className={cn(
 "rounded-xl border px-3.5 py-3 text-left transition",
                      keepRoster === opt.value
                        ? "border-slate-900 bg-slate-900 text-slate-50"
                        : "border-slate-200 bg-white text-slate-700",
                    )}
                  >
                    <p className="text-[13.5px] font-bold tracking-tight">{opt.title}</p>
                    <p
                      className={cn(
 "mt-0.5 text-[12px] leading-relaxed desc",
                        keepRoster === opt.value ? "text-white/60" : "text-slate-500",
                      )}
                    >
                      {opt.desc}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-amber-800 desc">
              Jurnal, absensi, nilai, remedial, kalender pendidikan, Prota/Prosem, dan modul ajar
              akan diarsipkan lalu dikosongkan untuk semester baru. Data lama tetap dapat
              dipulihkan dari daftar arsip.
            </p>
          </div>
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog
          title={
            confirm.kind === "restore"
              ? "Pulihkan arsip ini?"
              : "Hapus arsip ini?"
          }
          message={
            confirm.kind === "restore"
              ? `Data aktif saat ini akan diarsipkan dulu, lalu ${confirm.arc.label} dipulihkan menjadi data aktif (termasuk tahun ajaran & semesternya).`
              : `${confirm.arc.label} akan dihapus permanen dari arsip. Sebaiknya unduh berkasnya terlebih dahulu.`
          }
          confirmLabel={confirm.kind === "restore" ? "Pulihkan" : "Hapus"}
          onCancel={() => setConfirm(null)}
          onConfirm={() =>
            confirm.kind === "restore" ? restore(confirm.arc) : removeArchive(confirm.arc.id)
          }
        />
      )}
    </div>
  );
}
