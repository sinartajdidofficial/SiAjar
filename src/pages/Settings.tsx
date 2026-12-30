import { useEffect, useRef, useState } from "react";
import {
  Database,
  Download,
  FileCheck2,
  FilePlus2,
  FolderOpen,
  HandCoins,
  HardDrive,
  ImagePlus,
  Info,
  RefreshCw,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import { useStore } from "../lib/store";
import { demoData, emptyData } from "../lib/seed";
import type { AppData, Page } from "../lib/types";
import { downloadFile, todayISO } from "../lib/utils";
import ReminderSettings from "../components/ReminderSettings";
import {
  Button,
  Card,
  ConfirmDialog,
  Field,
  Input,
  PageHeader,
  Select,
  useToast,
} from "../components/ui";

async function fileToLogo(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("read"));
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("image"));
    image.src = dataUrl;
  });
  const scale = Math.min(1, 200 / img.height, 260 / img.width);
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL("image/png");
}

export default function Settings({ nav }: { nav: (page: Page) => void }) {
  const { data, update, replaceAll, file } = useStore();
  const toast = useToast();
  const s = data.settings;
  const [form, setForm] = useState(s);
  const [confirm, setConfirm] = useState<null | "demo" | "reset">(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setForm(s);
  }, [s]);


  const dirty = JSON.stringify(form) !== JSON.stringify(s);

  const saveProfile = () => {
    update((d) => {
      d.settings = {
        ...form,
        teacherName: form.teacherName.trim(),
        nip: form.nip.trim(),
        school: form.school.trim(),
        npsn: form.npsn.trim(),
        address: form.address.trim(),
        headmaster: form.headmaster.trim(),
        headmasterNip: form.headmasterNip.trim(),
        kktp: Math.max(0, Math.min(100, Number(form.kktp) || 75)),
      };
    });
    toast("Profil tersimpan");
  };

  const onLogoFile = async (logo: File) => {
    try {
      const dataUrl = await fileToLogo(logo);
      setForm((prev) => ({ ...prev, logo: dataUrl }));
      toast("Logo sekolah ditambahkan — jangan lupa simpan profil");
    } catch {
      toast("Gambar logo tidak dapat dibaca", "error");
    }
  };

  const backup = () => {
    downloadFile(
      `cadangan-siajar-${todayISO()}.json`,
      JSON.stringify(data, null, 2),
 "application/json",
    );
    toast("Cadangan diunduh");
  };

  const onRestoreFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppData;
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.classes)) {
        throw new Error("format");
      }
      replaceAll(parsed);
      toast("Data berhasil dipulihkan");
    } catch {
      toast("File cadangan tidak dikenali", "error");
    }
  };


  const counts = [
    { label: "Kelas", value: data.classes.length },
    { label: "Siswa", value: data.students.length },
    { label: "Jadwal", value: data.schedules.length },
    { label: "Jurnal", value: data.journals.length },
    { label: "Absensi", value: data.attendance.length },
    { label: "Nilai", value: data.grades.length },
  ];


  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Preferensi"
        title="Pengaturan"
        subtitle="Profil guru, cadangan data, dan aplikasi HP."
      />

      {/* Profile */}
      <Card className="p-4">
        <div className="mb-4 flex items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-indigo-100 bg-indigo-50 text-indigo-600">
            <UserRound size={18} />
          </span>
          <div className="min-w-0">
            <p className="eyebrow text-slate-500">Identitas</p>
            <h2 className="display text-[17px] text-slate-900">Profil guru</h2>
          </div>
        </div>
        <div className="space-y-3.5">
          <Field label="Nama guru">
            <Input
              value={form.teacherName}
              onChange={(e) => setForm({ ...form, teacherName: e.target.value })}
              placeholder="Contoh: Ibu Sari Dewi"
            />
          </Field>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Field label="NIP (opsional)">
              <Input
                value={form.nip}
                onChange={(e) => setForm({ ...form, nip: e.target.value })}
                placeholder="Nomor induk pegawai"
                inputMode="numeric"
              />
            </Field>
            <Field label="Nama sekolah">
              <Input
                value={form.school}
                onChange={(e) => setForm({ ...form, school: e.target.value })}
                placeholder="Contoh: SMAN 1 Sukamerang"
              />
            </Field>
          </div>
          <div className="rounded-[10px] border border-dashed border-slate-200 bg-slate-50/60 p-3.5">
            <p className="eyebrow text-slate-500">Kop laporan resmi</p>
            <p className="mt-1 text-[12px] leading-relaxed text-slate-500 desc">
              Dipakai otomatis pada kop laporan PDF dan blok tanda tangan kepala sekolah.
            </p>
            <div className="mt-3 space-y-3.5">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Field label="NPSN (opsional)">
                  <Input
                    value={form.npsn}
                    onChange={(e) => setForm({ ...form, npsn: e.target.value })}
                    placeholder="Nomor pokok sekolah"
                    inputMode="numeric"
                  />
                </Field>
                <Field label="Alamat sekolah">
                  <Input
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Jl. Pendidikan No. 12, Sukamerang"
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Field label="Kepala sekolah (opsional)">
                  <Input
                    value={form.headmaster}
                    onChange={(e) => setForm({ ...form, headmaster: e.target.value })}
                    placeholder="Nama kepala sekolah"
                  />
                </Field>
                <Field label="NIP kepala sekolah">
                  <Input
                    value={form.headmasterNip}
                    onChange={(e) => setForm({ ...form, headmasterNip: e.target.value })}
                    placeholder="NIP kepala sekolah"
                    inputMode="numeric"
                  />
                </Field>
              </div>
              <div>
                <span className="eyebrow mb-1.5 block text-slate-500">Logo sekolah</span>
                <div className="flex items-center gap-3">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                    {form.logo ? (
                      <img src={form.logo} alt="Logo sekolah" className="h-full w-full object-contain p-1" />
                    ) : (
                      <ImagePlus size={20} className="text-slate-300" />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => logoRef.current?.click()}
                      className="w-full"
                    >
                      <Upload size={14} /> {form.logo ? "Ganti logo" : "Unggah logo"}
                    </Button>
                    {form.logo && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setForm({ ...form, logo: "" })}
                        className="w-full text-rose-600"
                      >
                        Hapus logo
                      </Button>
                    )}
                  </div>
                  <input
                    ref={logoRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void onLogoFile(f);
                      e.target.value = "";
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Field label="Tahun ajaran">
              <Input
                value={form.academicYear}
                onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                placeholder="2025/2026"
              />
            </Field>
            <Field label="Semester">
              <Select
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </Select>
            </Field>
          </div>
          <Field label="KKTP / KKM" hint="Batas ketuntasan nilai, dipakai untuk menandai siswa yang perlu bimbingan.">
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              value={form.kktp}
              onChange={(e) => setForm({ ...form, kktp: Number(e.target.value) })}
            />
          </Field>
          <Button full size="lg" onClick={saveProfile} disabled={!dirty}>
            {dirty ? "Simpan profil" : "Profil tersimpan"}
          </Button>
        </div>
      </Card>

      {/* Pengingat jadwal */}
      <ReminderSettings />

      {/* Backup */}
      <Card className="p-4">
        <div className="mb-4 flex items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-sky-200 bg-sky-50 text-sky-600">
            <Database size={18} />
          </span>
          <div className="min-w-0">
            <p className="eyebrow text-slate-500">Keamanan data</p>
            <h2 className="display text-[17px] text-slate-900">Cadangan data</h2>
            <p className="desc text-[12px] text-slate-500">
              Data tersimpan di HP ini. Unduh cadangan agar aman saat ganti HP.
            </p>
          </div>
        </div>
        <div className="mb-4 grid grid-cols-3 gap-2">
          {counts.map((c) => (
            <div key={c.label} className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 text-center">
              <p className="display text-[18px] text-slate-900 tabular-nums">{c.value}</p>
              <p className="eyebrow mt-0.5 text-[9px] text-slate-400">{c.label}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="secondary" full onClick={backup}>
            <Download size={16} /> Unduh cadangan
          </Button>
          <Button variant="secondary" full onClick={() => fileRef.current?.click()}>
            <Upload size={16} /> Pulihkan cadangan
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onRestoreFile(f);
              e.target.value = "";
            }}
          />
        </div>
      </Card>

      {/* Berkas data di HP */}
      <Card className="p-4">
        <div className="mb-4 flex items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-violet-200 bg-violet-50 text-violet-600">
            <HardDrive size={18} />
          </span>
          <div className="min-w-0">
            <p className="eyebrow text-slate-500">Tahan hapus cache</p>
            <h2 className="display text-[17px] text-slate-900">Berkas data di HP</h2>
            <p className="desc text-[12px] text-slate-500">
              Data ditulis ke satu berkas di folder HP, jadi tetap ada walau data browser terhapus.
            </p>
          </div>
        </div>

        {file.status === "unsupported" ? (
          <p className="rounded-xl bg-slate-50 px-3.5 py-3 text-[12.5px] leading-relaxed text-slate-600 desc">
            Browser ini belum mendukung penyimpanan berkas otomatis (Safari di iPhone). Gunakan
            Chrome di Android atau komputer, atau unduh cadangan manual pada kartu di atas.
          </p>
        ) : file.status === "connected" ? (
          <>
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12.5px] text-emerald-800">
              <FileCheck2 size={16} className="mt-0.5 shrink-0" />
              <span className="min-w-0 break-words">
                Terhubung ke <span className="font-bold">{file.name}</span>
                {file.lastSync
                  ? ` · tersimpan ${new Date(file.lastSync).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}`
                  : ""}
              </span>
            </div>
            <Button variant="secondary" full className="mt-2.5" onClick={file.disconnect}>
              Putuskan berkas
            </Button>
          </>
        ) : file.status === "needs-permission" ? (
          <>
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-amber-800 desc">
              Berkas <span className="font-bold">{file.name}</span> sudah pernah dipilih. Sambungkan
              lagi agar data dari berkas itu bisa dipakai dan diperbarui.
            </div>
            <Button full size="lg" className="mt-2.5" onClick={file.resume}>
              <FileCheck2 size={16} /> Sambungkan berkas
            </Button>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button variant="secondary" full onClick={file.connectNew}>
                <FilePlus2 size={16} /> Buat berkas data
              </Button>
              <Button variant="secondary" full onClick={file.connectExisting}>
                <FolderOpen size={16} /> Buka berkas yang ada
              </Button>
            </div>
            <p className="mt-2.5 text-[12px] leading-relaxed text-slate-500 desc">
              Pilih folder yang mudah diingat, misalnya <span className="font-semibold">Documents</span>{" "}
              atau <span className="font-semibold">Download</span>. Setiap perubahan langsung
              ditulis ke berkas tersebut.
            </p>
          </>
        )}

        {file.error && (
          <p className="mt-2.5 rounded-xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-700 desc">
            {file.error}
          </p>
        )}
      </Card>

      {/* Danger zone */}
      <Card className="p-4">
        <div className="mb-4 flex items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-amber-200 bg-amber-50 text-amber-600">
            <RefreshCw size={18} />
          </span>
          <div className="min-w-0">
            <p className="eyebrow text-slate-500">Kelola</p>
            <h2 className="display text-[17px] text-slate-900">Data aplikasi</h2>
          </div>
        </div>
        <div className="space-y-2">
          <Button variant="secondary" full onClick={() => setConfirm("demo")}>
            <RefreshCw size={16} /> Muat data contoh
          </Button>
          <Button variant="secondary" full onClick={() => setConfirm("reset")} className="text-rose-600">
            <Trash2 size={16} /> Hapus semua data
          </Button>
        </div>
      </Card>

      {/* Tentang aplikasi */}
      <Card className="p-4">
        <div className="mb-4 flex items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-slate-900/15 bg-slate-100 text-slate-700">
            <Info size={19} />
          </span>
          <div className="min-w-0">
            <p className="eyebrow text-slate-500">Tentang</p>
            <h2 className="display text-[17px] text-slate-900">Tentang aplikasi</h2>
            <p className="desc text-[12px] text-slate-500">
              SiAjar membantu guru mengelola administrasi mengajar, langsung dari HP maupun
              komputer, tanpa perlu internet.
            </p>
          </div>
        </div>

        <dl className="overflow-hidden rounded-[10px] border border-slate-200 bg-slate-50">
          {[
            { label: "Developer", value: "Hudan Miftahurroji" },
            { label: "Versi aplikasi", value: "1.0" },
          ].map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-3 border-b border-dashed border-slate-200 px-3.5 py-2.5 last:border-b-0"
            >
              <dt className="eyebrow text-slate-500">{row.label}</dt>
              <dd className="truncate text-[13.5px] font-bold text-slate-900">{row.value}</dd>
            </div>
          ))}
        </dl>

        <Button full size="lg" className="mt-3" onClick={() => nav("donasi")}>
          <HandCoins size={17} /> Donasi pengembangan aplikasi
        </Button>
      </Card>

      <div className="flex items-start gap-2 px-1 pb-2 text-[12px] leading-relaxed text-slate-400 desc">
        <Info size={14} className="mt-0.5 shrink-0" />
        <p>
          Data administrasi Anda tersimpan di perangkat ini dan tidak dikirim ke
          mana pun. Bila memori perangkat penuh, unduh cadangan lalu hapus data lama.
        </p>
      </div>

      {confirm && (
        <ConfirmDialog
          title={confirm === "demo" ? "Muat data contoh?" : "Hapus semua data?"}
          message={
            confirm === "demo"
              ? "Seluruh data yang ada sekarang akan diganti dengan data contoh (2 kelas, siswa, jadwal, jurnal, dan nilai)."
              : "Semua kelas, siswa, absensi, jurnal, dan nilai di perangkat ini akan terhapus permanen. Sebaiknya unduh cadangan dulu."
          }
          confirmLabel={confirm === "demo" ? "Muat" : "Hapus semua"}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            if (confirm === "demo") {
              replaceAll(demoData());
              toast("Data contoh dimuat");
            } else {
              replaceAll(emptyData());
              toast("Semua data dihapus");
            }
            setConfirm(null);
          }}
        />
      )}
    </div>
  );
}
