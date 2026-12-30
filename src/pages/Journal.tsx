import { useMemo, useState } from "react";
import { BookOpen, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { useStore } from "../lib/store";
import { findAttendance, presenceSummary } from "../lib/stats";
import { colorOf } from "../lib/seed";
import type { JournalEntry, Page } from "../lib/types";
import { cn, formatDateLong, formatDateShort, todayISO, uid } from "../lib/utils";
import { exportReport, type ExportFormat } from "../lib/export";
import { journalReport } from "../lib/reports";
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

export default function Journal({ nav }: { nav: (page: Page) => void }) {
  const { data, update } = useStore();
  const toast = useToast();
  const [filter, setFilter] = useState<"semua" | "kelas">("semua");
  const [classFilter, setClassFilter] = useState("");
  const [query, setQuery] = useState("");
  const [form, setForm] = useState<{ entry?: JournalEntry; presetDate?: string } | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...data.journals]
      .filter((j) => (filter === "kelas" && classFilter ? j.classId === classFilter : true))
      .filter((j) =>
        q
          ? `${j.topic} ${j.goal ?? ""} ${j.activity ?? ""} ${j.notes ?? ""}`.toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [data.journals, filter, classFilter, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, JournalEntry[]>();
    entries.forEach((j) => {
      const list = map.get(j.date) ?? [];
      list.push(j);
      map.set(j.date, list);
    });
    return [...map.entries()];
  }, [entries]);

  const saveEntry = (values: Omit<JournalEntry, "id">, id?: string) => {
    update((d) => {
      if (id) {
        const idx = d.journals.findIndex((j) => j.id === id);
        if (idx >= 0) d.journals[idx] = { ...d.journals[idx], ...values };
      } else {
        d.journals.push({ id: uid("jrn"), ...values });
      }
    });
    toast(id ? "Jurnal diperbarui" : "Jurnal tersimpan");
    setForm(null);
  };

  const remove = (id: string) => {
    update((d) => {
      d.journals = d.journals.filter((j) => j.id !== id);
    });
    toast("Jurnal dihapus");
    setConfirmId(null);
  };

  const exportJournals = async (format: ExportFormat) => {
    const filterLabel =
      filter === "kelas" && classFilter
        ? (data.classes.find((c) => c.id === classFilter)?.name ?? "Kelas")
        : "Semua kelas";
    try {
      await exportReport(format, journalReport(data, entries, filterLabel));
      toast(`Jurnal (${format === "xlsx" ? "Excel" : "PDF"}) diunduh`);
    } catch {
      toast("Gagal membuat file ekspor", "error");
    }
  };

  if (data.classes.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Catatan mengajar" title="Jurnal harian" />
        <EmptyState
          icon={BookOpen}
          title="Belum ada kelas"
          desc="Jurnal terhubung dengan kelas dan mata pelajaran yang Anda ajar."
          action={<Button onClick={() => nav("kelas")}>Buat kelas</Button>}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Catatan mengajar"
        title="Jurnal harian"
        subtitle={`${data.journals.length} catatan tersimpan`}
        action={
          <Button onClick={() => setForm({ presetDate: todayISO() })}>
            <Plus size={17} /> Jurnal
          </Button>
        }
      />

      <div className="relative">
        <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari topik atau kegiatan"
          aria-label="Cari jurnal"
          className={cn(inputCls, "pl-10")}
        />
      </div>

      <div className="space-y-2">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: "semua", label: "Semua kelas" },
            { value: "kelas", label: "Pilih kelas" },
          ]}
        />
        {filter === "kelas" && (
          <Select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter kelas"
          >
            <option value="">Semua kelas</option>
            {data.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} — {c.subject}
              </option>
            ))}
          </Select>
        )}
      </div>

      {entries.length > 0 && (
        <div className="flex justify-end">
          <ExportButtons
            onExcel={() => exportJournals("xlsx")}
            onPdf={() => exportJournals("pdf")}
          />
        </div>
      )}

      {entries.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={data.journals.length === 0 ? "Belum ada jurnal" : "Tidak ada yang cocok"}
          desc={
            data.journals.length === 0
              ? "Tulis topik yang diajarkan hari ini — cukup satu sentuhan, selesai."
              : "Coba ubah kata kunci atau filter kelas."
          }
          action={
            data.journals.length === 0 ? (
              <Button onClick={() => setForm({ presetDate: todayISO() })}>
                <Plus size={16} /> Tulis jurnal
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {grouped.map(([date, list]) => (
            <section key={date}>
              <div className="mb-2 flex items-center gap-2">
                <p className="eyebrow text-slate-500">{formatDateLong(date)}</p>
                {date === todayISO() && (
                  <Badge className="bg-amber-100 text-amber-700">Hari ini</Badge>
                )}
              </div>
              <div className="space-y-2.5">
                {list.map((j) => {
                  const cls = data.classes.find((c) => c.id === j.classId);
                  const cc = colorOf(cls?.color ?? "indigo");
                  const att = findAttendance(data, j.classId, j.date);
                  const sum = att ? presenceSummary(att) : null;
                  return (
                    <Card key={j.id} className="overflow-hidden">
                      <div className="p-3.5">
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge className={cc.chip}>{cls?.name ?? "Kelas"}</Badge>
                              <span className="text-[11px] font-medium text-slate-400">
                                {cls?.subject}
                              </span>
                            </div>
                            <h3 className="mt-2 text-[15px] leading-snug font-bold tracking-tight text-slate-900">
                              {j.topic}
                            </h3>
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <button
                              type="button"
                              onClick={() => setForm({ entry: j })}
                              aria-label="Ubah jurnal"
                              className="flex h-9 w-9 items-center justify-center rounded-[10px] text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmId(j.id)}
                              aria-label="Hapus jurnal"
                              className="flex h-9 w-9 items-center justify-center rounded-[10px] text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>

                        {j.goal && (
                          <p className="mt-2 text-[13px] leading-relaxed text-slate-600 desc">
                            <span className="font-semibold text-slate-500">Tujuan: </span>
                            {j.goal}
                          </p>
                        )}
                        {j.activity && (
                          <p className="mt-1 text-[13px] leading-relaxed text-slate-600 desc">
                            <span className="font-semibold text-slate-500">Kegiatan: </span>
                            {j.activity}
                          </p>
                        )}
                        {j.notes && (
                          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[13px] leading-relaxed text-amber-800 desc">
                            {j.notes}
                          </p>
                        )}

                        {sum && (
                          <div className="mt-3 flex items-center gap-1.5 border-t border-dashed border-slate-200 pt-2.5 text-[12px] font-bold text-slate-500">
                            <Users size={14} className="text-emerald-500" />
                            Kehadiran {sum.hadir}/{sum.total} siswa
                            <span className="font-mono text-emerald-600">{sum.pct}%</span>
                          </div>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {form && (
        <JournalForm
          initial={form.entry}
          presetDate={form.presetDate}
          onClose={() => setForm(null)}
          onSave={saveEntry}
        />
      )}
      {confirmId && (
        <ConfirmDialog
          title="Hapus jurnal?"
          message="Catatan jurnal ini akan dihapus permanen."
          onCancel={() => setConfirmId(null)}
          onConfirm={() => remove(confirmId)}
        />
      )}
    </div>
  );
}

function JournalForm({
  initial,
  presetDate,
  onClose,
  onSave,
}: {
  initial?: JournalEntry;
  presetDate?: string;
  onClose: () => void;
  onSave: (values: Omit<JournalEntry, "id">, id?: string) => void;
}) {
  const { data } = useStore();
  const [date, setDate] = useState(initial?.date ?? presetDate ?? todayISO());
  const [classId, setClassId] = useState(initial?.classId ?? data.classes[0]?.id ?? "");
  const [topic, setTopic] = useState(initial?.topic ?? "");
  const [goal, setGoal] = useState(initial?.goal ?? "");
  const [activity, setActivity] = useState(initial?.activity ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");

  const att = classId && date ? findAttendance(data, classId, date) : undefined;
  const sum = att ? presenceSummary(att) : null;

  const submit = () => {
    if (!topic.trim() || !classId) return;
    onSave(
      {
        classId,
        date,
        topic: topic.trim(),
        goal: goal.trim(),
        activity: activity.trim(),
        notes: notes.trim(),
      },
      initial?.id,
    );
  };

  return (
    <Modal
      title={initial ? "Ubah jurnal" : "Jurnal mengajar"}
      subtitle={formatDateShort(date)}
      onClose={onClose}
      footer={
        <Button full size="lg" onClick={submit} disabled={!topic.trim() || !classId}>
          Simpan jurnal
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Tanggal">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Kelas">
            <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Topik / materi">
          <Input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Contoh: Sifat-sifat eksponen"
            autoFocus
          />
        </Field>
        <Field label="Tujuan pembelajaran (opsional)">
          <TextArea
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Siswa mampu…"
          />
        </Field>
        <Field label="Kegiatan pembelajaran (opsional)">
          <TextArea
            value={activity}
            onChange={(e) => setActivity(e.target.value)}
            placeholder="Pembuka, inti, penutup…"
          />
        </Field>
        <Field label="Catatan / kendala (opsional)">
          <TextArea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: beberapa siswa belum memahami bentuk pangkat negatif"
          />
        </Field>
        {sum && (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-[13px] font-semibold text-emerald-700">
            <Users size={15} /> Kehadiran tercatat: {sum.hadir}/{sum.total} siswa ({sum.pct}%)
          </div>
        )}
      </div>
    </Modal>
  );
}
