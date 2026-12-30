import { useState } from "react";
import {
  ArrowLeft,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useStore } from "../lib/store";
import { CLASS_COLORS, colorOf, demoData } from "../lib/seed";
import { classStudents } from "../lib/stats";
import type { ClassRoom, Student } from "../lib/types";
import { avatarColor, cn, initials, uid } from "../lib/utils";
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
  inputCls,
  useToast,
} from "../components/ui";

export default function Classes({
  initialClassId,
  clearInitial,
}: {
  initialClassId?: string;
  clearInitial: () => void;
}) {
  const { data, update, replaceAll } = useStore();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [openClassId, setOpenClassId] = useState<string | null>(initialClassId ?? null);
  const [classModal, setClassModal] = useState<{ mode: "new" } | { mode: "edit"; cls: ClassRoom } | null>(null);
  const [studentModal, setStudentModal] = useState<{ mode: "new"; classId: string } | { mode: "edit"; student: Student } | null>(null);
  const [confirm, setConfirm] = useState<null | { kind: "class"; id: string } | { kind: "student"; id: string } | { kind: "demo" }>(null);

  const selected = data.classes.find((c) => c.id === openClassId) ?? null;

  const closeDetail = () => {
    setOpenClassId(null);
    clearInitial();
  };

  const filteredClasses = data.classes.filter((c) =>
    `${c.name} ${c.subject} ${c.level}`.toLowerCase().includes(query.toLowerCase()),
  );

  const saveClass = (values: Omit<ClassRoom, "id">, id?: string) => {
    update((d) => {
      if (id) {
        const idx = d.classes.findIndex((c) => c.id === id);
        if (idx >= 0) d.classes[idx] = { ...d.classes[idx], ...values };
      } else {
        d.classes.push({ id: uid("cls"), ...values });
      }
    });
    toast(id ? "Kelas diperbarui" : "Kelas ditambahkan");
    setClassModal(null);
  };

  const saveStudent = (values: Omit<Student, "id">, id?: string) => {
    update((d) => {
      if (id) {
        const idx = d.students.findIndex((s) => s.id === id);
        if (idx >= 0) d.students[idx] = { ...d.students[idx], ...values };
      } else {
        d.students.push({ id: uid("std"), ...values });
      }
    });
    toast(id ? "Data siswa diperbarui" : "Siswa ditambahkan");
    setStudentModal(null);
  };

  const doDeleteClass = (id: string) => {
    update((d) => {
      const assessmentIds = d.assessments.filter((a) => a.classId === id).map((a) => a.id);
      d.classes = d.classes.filter((c) => c.id !== id);
      d.students = d.students.filter((s) => s.classId !== id);
      d.schedules = d.schedules.filter((s) => s.classId !== id);
      d.journals = d.journals.filter((j) => j.classId !== id);
      d.attendance = d.attendance.filter((a) => a.classId !== id);
      d.assessments = d.assessments.filter((a) => a.classId !== id);
      d.grades = d.grades.filter((g) => !assessmentIds.includes(g.assessmentId));
      d.programItems = d.programItems.filter((p) => p.classId !== id);
      d.lessonPlans = d.lessonPlans.filter((p) => p.classId !== id);
      d.remedialPlans = d.remedialPlans.filter((p) => p.classId !== id);
    });
    toast("Kelas dihapus");
    setConfirm(null);
    if (openClassId === id) closeDetail();
  };

  const doDeleteStudent = (id: string) => {
    update((d) => {
      d.students = d.students.filter((s) => s.id !== id);
      d.grades = d.grades.filter((g) => g.studentId !== id);
      d.attendance.forEach((a) => {
        if (a.records[id]) delete a.records[id];
      });
    });
    toast("Siswa dihapus");
    setConfirm(null);
  };

  const loadDemo = () => {
    replaceAll(demoData());
    setConfirm(null);
    toast("Data contoh dimuat");
  };

  // ---------- Detail view ----------
  if (selected) {
    const c = colorOf(selected.color);
    const students = classStudents(data, selected.id);
    const male = students.filter((s) => s.gender === "L").length;

    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={closeDetail}
          className="press flex h-9 items-center gap-1.5 rounded-[10px] border border-slate-900/80 bg-white px-3 text-[12.5px] font-bold tracking-tight text-slate-700 active:translate-y-[1px]"
        >
          <ArrowLeft size={15} /> Semua kelas
        </button>

        <Card className="overflow-hidden">
          <div className={cn("h-2.5", c.bar)} />
          <div className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="eyebrow text-slate-500">Kelas</p>
                <h1 className="display mt-1 text-[24px] text-slate-900">{selected.name}</h1>
                <p className="mt-1 text-[13px] text-slate-500">
                  {selected.subject}
                  {selected.level ? ` · ${selected.level}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 gap-1.5">
                <button
                  type="button"
                  onClick={() => setClassModal({ mode: "edit", cls: selected })}
                  aria-label="Ubah kelas"
                  className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-slate-100 text-slate-600 hover:bg-slate-200"
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirm({ kind: "class", id: selected.id })}
                  aria-label="Hapus kelas"
                  className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-rose-50 text-rose-500 hover:bg-rose-100"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>

            {selected.note && (
              <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[13px] text-slate-600">
                {selected.note}
              </p>
            )}

            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <MiniStat label="Siswa" value={String(students.length)} />
              <MiniStat label="Laki-laki" value={String(male)} />
              <MiniStat label="Perempuan" value={String(students.length - male)} />
            </div>
          </div>
        </Card>

        <div className="flex items-center justify-between gap-3">
          <h2 className="display text-[17px] text-slate-900">Daftar siswa</h2>
          <Button size="sm" onClick={() => setStudentModal({ mode: "new", classId: selected.id })}>
            <UserPlus size={15} /> Tambah siswa
          </Button>
        </div>

        {students.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Belum ada siswa di kelas ini"
            desc="Tambahkan nama siswa agar bisa diabsen dan diberi nilai."
            action={
              <Button onClick={() => setStudentModal({ mode: "new", classId: selected.id })}>
                <UserPlus size={16} /> Tambah siswa
              </Button>
            }
          />
        ) : (
          <Card className="divide-y divide-dashed divide-slate-200">
            {students.map((s, i) => (
              <div key={s.id} className="flex items-center gap-3 px-3.5 py-3">
                <span className="w-5 shrink-0 text-center font-mono text-[11px] font-bold text-slate-300">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span
                  className={cn(
 "flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] text-[11px] font-bold",
                    avatarColor(s.id),
                  )}
                >
                  {initials(s.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-bold tracking-tight text-slate-800">
                    {s.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    NIS {s.nis || "—"} · {s.gender === "L" ? "Laki-laki" : "Perempuan"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStudentModal({ mode: "edit", student: s })}
                  aria-label={`Ubah data ${s.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-[10px] text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirm({ kind: "student", id: s.id })}
                  aria-label={`Hapus ${s.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-[10px] text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </Card>
        )}

        {classModal && (
          <ClassForm
            initial={classModal.mode === "edit" ? classModal.cls : undefined}
            onClose={() => setClassModal(null)}
            onSave={saveClass}
          />
        )}
        {studentModal && (
          <StudentForm
            initial={studentModal.mode === "edit" ? studentModal.student : undefined}
            classId={selected.id}
            className_={selected.name}
            onClose={() => setStudentModal(null)}
            onSave={saveStudent}
          />
        )}
        {confirm && (
          <ConfirmDialog
            title={
              confirm.kind === "demo"
                ? "Muat data contoh?"
                : confirm.kind === "class"
                  ? "Hapus kelas ini?"
                  : "Hapus siswa ini?"
            }
            message={
              confirm.kind === "class"
                ? "Semua siswa, jadwal, jurnal, absensi, dan nilai di kelas ini akan ikut terhapus."
                : confirm.kind === "student"
                  ? "Data absensi dan nilai siswa ini juga akan dihapus. Tindakan ini tidak bisa dibatalkan."
                  : "Data contoh akan mengganti seluruh data yang sekarang ada di aplikasi."
            }
            onCancel={() => setConfirm(null)}
            onConfirm={() => {
              if (confirm.kind === "class") doDeleteClass(confirm.id);
              else if (confirm.kind === "student") doDeleteStudent(confirm.id);
              else loadDemo();
            }}
          />
        )}
      </div>
    );
  }

  // ---------- List view ----------
  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Data induk"
        title="Kelas"
        subtitle={`${data.classes.length} kelas · ${data.students.length} siswa`}
        action={
          <Button onClick={() => setClassModal({ mode: "new" })}>
            <Plus size={17} /> Kelas
          </Button>
        }
      />

      {data.classes.length > 3 && (
        <div className="relative">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari kelas atau mata pelajaran"
            aria-label="Cari kelas"
            className={cn(inputCls, "pl-10")}
          />
        </div>
      )}

      {data.classes.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="Belum ada kelas"
          desc="Buat kelas pertama Anda, misalnya “X IPA 1” dengan mata pelajaran Matematika."
          action={
            <div className="flex flex-col items-center gap-2">
              <Button onClick={() => setClassModal({ mode: "new" })}>
                <Plus size={16} /> Tambah kelas
              </Button>
              <button
                type="button"
                onClick={() => setConfirm({ kind: "demo" })}
                className="text-[13px] font-semibold text-indigo-600 hover:underline"
              >
                Atau muat data contoh
              </button>
            </div>
          }
        />
      ) : filteredClasses.length === 0 ? (
        <EmptyState icon={Search} title="Kelas tidak ditemukan" desc="Coba kata kunci lain." />
      ) : (
        <div className="space-y-2.5">
          {filteredClasses.map((c) => {
            const color = colorOf(c.color);
            const count = data.students.filter((s) => s.classId === c.id).length;
            return (
              <Card
                key={c.id}
                onClick={() => setOpenClassId(c.id)}
                className="flex items-center gap-3.5 p-3.5"
              >
                <span
                  className={cn(
 "flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] text-[15px] font-extrabold",
                    color.chip,
                  )}
                >
                  {c.name.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-bold tracking-tight text-slate-900">
                    {c.name}
                  </p>
                  <p className="truncate text-[13px] text-slate-500">
                    {c.subject}
                    {c.level ? ` · ${c.level}` : ""}
                  </p>
                </div>
                <Badge className={color.chip}>{count} siswa</Badge>
              </Card>
            );
          })}
        </div>
      )}

      {classModal && (
        <ClassForm
          initial={classModal.mode === "edit" ? classModal.cls : undefined}
          onClose={() => setClassModal(null)}
          onSave={saveClass}
        />
      )}
      {confirm && (
        <ConfirmDialog
          title={confirm.kind === "demo" ? "Muat data contoh?" : "Hapus?"}
          confirmLabel={confirm.kind === "demo" ? "Muat" : "Hapus"}
          message={
            confirm.kind === "demo"
              ? "Data contoh akan mengganti seluruh data yang sekarang ada di aplikasi."
              : "Data akan dihapus permanen."
          }
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            if (confirm.kind === "demo") loadDemo();
          }}
        />
      )}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center">
      <p className="display text-[20px] text-slate-900 tabular-nums">{value}</p>
      <p className="eyebrow mt-0.5 text-[9px] text-slate-400">{label}</p>
    </div>
  );
}

function ClassForm({
  initial,
  onClose,
  onSave,
}: {
  initial?: ClassRoom;
  onClose: () => void;
  onSave: (values: Omit<ClassRoom, "id">, id?: string) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [subject, setSubject] = useState(initial?.subject ?? "");
  const [level, setLevel] = useState(initial?.level ?? "Kelas 10");
  const [color, setColor] = useState(initial?.color ?? CLASS_COLORS[0]);
  const [note, setNote] = useState(initial?.note ?? "");

  const submit = () => {
    if (!name.trim() || !subject.trim()) return;
    onSave(
      {
        name: name.trim(),
        subject: subject.trim(),
        level,
        color,
        note: note.trim(),
      },
      initial?.id,
    );
  };

  return (
    <Modal
      title={initial ? "Ubah kelas" : "Kelas baru"}
      onClose={onClose}
      footer={
        <Button full size="lg" onClick={submit} disabled={!name.trim() || !subject.trim()}>
          Simpan
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Nama kelas">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: X IPA 1"
            autoFocus
          />
        </Field>
        <Field label="Mata pelajaran">
          <Input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Contoh: Matematika"
          />
        </Field>
        <Field label="Tingkat">
          <Select value={level} onChange={(e) => setLevel(e.target.value)}>
            {["Kelas 7", "Kelas 8", "Kelas 9", "Kelas 10", "Kelas 11", "Kelas 12"].map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Warna penanda">
          <div className="flex flex-wrap gap-2">
            {CLASS_COLORS.map((col) => {
              const c = colorOf(col);
              return (
                <button
                  key={col}
                  type="button"
                  onClick={() => setColor(col)}
                  aria-label={`Pilih warna ${col}`}
                  className={cn(
 "h-9 w-9 rounded-full transition",
                    c.bar,
                    color === col ? "ring-2 ring-slate-800 ring-offset-2" : "opacity-70",
                  )}
                />
              );
            })}
          </div>
        </Field>
        <Field label="Catatan (opsional)">
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Ruang 12, hari Senin jam pertama"
          />
        </Field>
      </div>
    </Modal>
  );
}

function StudentForm({
  initial,
  classId,
  className_,
  onClose,
  onSave,
}: {
  initial?: Student;
  classId: string;
  className_: string;
  onClose: () => void;
  onSave: (values: Omit<Student, "id">, id?: string) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [nis, setNis] = useState(initial?.nis ?? "");
  const [gender, setGender] = useState<"L" | "P">(initial?.gender ?? "L");

  const submit = () => {
    if (!name.trim()) return;
    onSave(
      { name: name.trim(), nis: nis.trim(), gender, classId: initial?.classId ?? classId },
      initial?.id,
    );
  };

  return (
    <Modal
      title={initial ? "Ubah data siswa" : "Tambah siswa"}
      subtitle={className_}
      onClose={onClose}
      footer={
        <Button full size="lg" onClick={submit} disabled={!name.trim()}>
          Simpan
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Nama lengkap">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama siswa"
            autoFocus
          />
        </Field>
        <Field label="NIS (opsional)">
          <Input
            value={nis}
            onChange={(e) => setNis(e.target.value)}
            placeholder="Nomor induk siswa"
            inputMode="numeric"
          />
        </Field>
        <Field label="Jenis kelamin">
          <div className="grid grid-cols-2 gap-2">
            {(["L", "P"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGender(g)}
                className={cn(
 "press h-11 rounded-[10px] border px-3 text-[13.5px] font-bold tracking-tight transition active:translate-y-[1px]",
                  gender === g
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-900/80 bg-white text-slate-600",
                )}
              >
                {g === "L" ? "Laki-laki" : "Perempuan"}
              </button>
            ))}
          </div>
        </Field>
      </div>
    </Modal>
  );
}
