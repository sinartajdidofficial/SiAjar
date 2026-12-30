import { useState } from "react";
import { CalendarDays, Clock, Pencil, Plus, Trash2 } from "lucide-react";
import { useStore } from "../lib/store";
import { colorOf } from "../lib/seed";
import type { Page, ScheduleItem } from "../lib/types";
import { cn, timeToMinutes, uid } from "../lib/utils";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  useToast,
} from "../components/ui";

const TEACHING_DAYS = [1, 2, 3, 4, 5, 6]; // Senin – Sabtu
const DAY_LABELS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export default function Schedule({ nav }: { nav: (page: Page) => void }) {
  const { data, update } = useStore();
  const toast = useToast();
  const todayDay = new Date().getDay();
  const [day, setDay] = useState(TEACHING_DAYS.includes(todayDay) ? todayDay : 1);
  const [form, setForm] = useState<{ item?: ScheduleItem } | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const items = data.schedules
    .filter((s) => s.day === day)
    .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

  const saveItem = (values: Omit<ScheduleItem, "id">, id?: string) => {
    update((d) => {
      if (id) {
        const idx = d.schedules.findIndex((s) => s.id === id);
        if (idx >= 0) d.schedules[idx] = { ...d.schedules[idx], ...values };
      } else {
        d.schedules.push({ id: uid("sch"), ...values });
      }
    });
    toast(id ? "Jadwal diperbarui" : "Jadwal ditambahkan");
    setForm(null);
  };

  const remove = (id: string) => {
    update((d) => {
      d.schedules = d.schedules.filter((s) => s.id !== id);
    });
    toast("Jadwal dihapus");
    setConfirmId(null);
  };

  if (data.classes.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Agenda mingguan" title="Jadwal ajar" />
        <EmptyState
          icon={CalendarDays}
          title="Belum ada kelas"
          desc="Jadwal terhubung dengan kelas yang Anda ajar."
          action={<Button onClick={() => nav("kelas")}>Buat kelas</Button>}
        />
      </div>
    );
  }

  const weekCount = TEACHING_DAYS.reduce(
    (acc, d) => acc + data.schedules.filter((s) => s.day === d).length,
    0,
  );

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Agenda mingguan"
        title="Jadwal ajar"
        subtitle={`${weekCount} jam pelajaran per minggu`}
        action={
          <Button
            onClick={() =>
              setForm({
                item: {
                  id: "",
                  classId: data.classes[0].id,
                  day,
                  start: "07:30",
                  end: "09:00",
                  note: "",
                },
              })
            }
          >
            <Plus size={17} /> Jadwal
          </Button>
        }
      />

      <div className="grid grid-cols-6 gap-1.5">
        {TEACHING_DAYS.map((d) => {
          const count = data.schedules.filter((s) => s.day === d).length;
          const active = d === day;
          return (
            <button
              key={d}
              type="button"
              onClick={() => setDay(d)}
              className={cn(
 "press flex flex-col items-center gap-1 rounded-xl border px-1 py-2.5",
                active
                  ? "border-slate-900 bg-slate-900 text-slate-50 shadow-none"
                  : "border-slate-200 bg-white text-slate-600 ",
              )}
            >
              <span className="text-[12px] font-bold tracking-tight">
                {DAY_LABELS[d].slice(0, 3)}
              </span>
              <span
                className={cn(
 "font-mono text-[9px] font-bold",
                  active ? "text-amber-300" : count ? "text-slate-500" : "text-slate-300",
                )}
              >
                {count ? `${count} jam` : "—"}
              </span>
            </button>
          );
        })}
      </div>

      <h2 className="eyebrow text-slate-500">{DAY_LABELS[day]}</h2>

      {items.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={`Belum ada jadwal hari ${DAY_LABELS[day]}`}
          desc="Tambahkan jam mengajar agar muncul di beranda dan pengingat harian."
          action={
            <Button onClick={() => setForm({ item: { id: "", classId: data.classes[0].id, day, start: "07:30", end: "09:00", note: "" } })}>
              <Plus size={16} /> Tambah jadwal
            </Button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((s) => {
            const cls = data.classes.find((c) => c.id === s.classId);
            const c = colorOf(cls?.color ?? "indigo");
            return (
              <Card key={s.id} className="flex items-center gap-3 p-3.5">
                <div
                  className={cn(
 "flex h-12 w-[64px] shrink-0 flex-col items-center justify-center rounded-[10px] border",
                    c.soft,
                    c.border,
                  )}
                >
                  <span className="font-mono text-[14px] leading-none font-bold text-slate-800">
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
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Badge className={c.chip}>{cls?.subject ?? "Mapel"}</Badge>
                    <span className="flex items-center gap-1 font-mono text-[10px] font-bold text-slate-400">
                      <Clock size={11} />
                      {Math.max(0, timeToMinutes(s.end) - timeToMinutes(s.start))} MENIT
                    </span>
                  </div>
                  {s.note && <p className="mt-1 truncate text-[12px] text-slate-500">{s.note}</p>}
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => setForm({ item: s })}
                    aria-label="Ubah jadwal"
                    className="flex h-9 w-9 items-center justify-center rounded-[10px] text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmId(s.id)}
                    aria-label="Hapus jadwal"
                    className="flex h-9 w-9 items-center justify-center rounded-[10px] text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {form && (
        <ScheduleForm
          initial={form.item}
          onClose={() => setForm(null)}
          onSave={saveItem}
        />
      )}
      {confirmId && (
        <ConfirmDialog
          title="Hapus jadwal?"
          message="Jam mengajar ini akan dihapus dari jadwal mingguan."
          onCancel={() => setConfirmId(null)}
          onConfirm={() => remove(confirmId)}
        />
      )}
    </div>
  );
}

function ScheduleForm({
  initial,
  onClose,
  onSave,
}: {
  initial?: ScheduleItem;
  onClose: () => void;
  onSave: (values: Omit<ScheduleItem, "id">, id?: string) => void;
}) {
  const { data } = useStore();
  const [day, setDay] = useState(initial?.day ?? 1);
  const [classId, setClassId] = useState(initial?.classId ?? data.classes[0]?.id ?? "");
  const [start, setStart] = useState(initial?.start ?? "07:30");
  const [end, setEnd] = useState(initial?.end ?? "09:00");
  const [note, setNote] = useState(initial?.note ?? "");

  const valid = start && end && timeToMinutes(end) > timeToMinutes(start) && classId;

  const conflict = data.schedules.find(
    (s) =>
      s.id !== initial?.id &&
      s.day === day &&
      timeToMinutes(s.start) < timeToMinutes(end) &&
      timeToMinutes(s.end) > timeToMinutes(start),
  );

  const submit = () => {
    if (!valid) return;
    onSave(
      { classId, day, start, end, note: note.trim() },
      initial?.id || undefined,
    );
  };

  return (
    <Modal
      title={initial?.id ? "Ubah jadwal" : "Tambah jadwal"}
      subtitle={`${DAY_LABELS[day]}, ${start} – ${end}`}
      onClose={onClose}
      footer={
        <Button full size="lg" onClick={submit} disabled={!valid}>
          Simpan jadwal
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Hari">
          <div className="grid grid-cols-3 gap-2">
            {TEACHING_DAYS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDay(d)}
                className={cn(
 "rounded-xl border px-2 py-2.5 text-[13px] font-semibold transition",
                  day === d
                    ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 bg-white text-slate-600",
                )}
              >
                {DAY_LABELS[d]}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Kelas">
          <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
            {data.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} — {c.subject}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Jam mulai">
            <Input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Jam selesai">
            <Input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        {!valid && start && end && timeToMinutes(end) <= timeToMinutes(start) && (
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[13px] font-semibold text-rose-600">
            Jam selesai harus lebih besar dari jam mulai.
          </p>
        )}
        {valid && conflict && (
          <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-[13px] font-semibold text-amber-700">
            Perhatian: bentrok dengan jadwal{" "}
            {data.classes.find((c) => c.id === conflict.classId)?.name ?? "lain"} pada {DAY_LABELS[conflict.day]}{" "}
            {conflict.start}–{conflict.end}.
          </p>
        )}
        <Field label="Catatan (opsional)">
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Bab 1 — Eksponen"
          />
        </Field>
      </div>
    </Modal>
  );
}
