import { useState } from "react";
import {
  Cloud,
  CloudOff,
  Database,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import AuthForm from "../components/AuthForm";
import { useSync, type SyncStatus } from "../lib/syncContext";
import { cn, formatDateShort, toISO } from "../lib/utils";
import { Button, Card, ConfirmDialog, PageHeader, useToast } from "../components/ui";

const STATUS_TEXT: Record<SyncStatus, string> = {
  unconfigured: "Belum diatur",
  "signed-out": "Belum masuk",
  idle: "Siap",
  syncing: "Mengirim…",
  synced: "Tersinkron",
  offline: "Menunggu sinyal",
  error: "Gagal",
};

function formatWhen(ms: number): string {
  const d = new Date(ms);
  const time = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  return `${formatDateShort(toISO(d))} · ${time}`;
}

export default function SyncPage() {
  const sync = useSync();
  const toast = useToast();
  const [confirmOut, setConfirmOut] = useState(false);
  const [busy, setBusy] = useState(false);

  const runNow = async () => {
    if (busy || sync.status === "syncing") return;
    setBusy(true);
    const ok = await sync.syncNow();
    setBusy(false);
    if (ok) toast("Data berhasil disinkronkan");
    else if (!sync.online) toast("Sedang offline — perubahan disimpan dulu di HP", "error");
    else toast("Sinkronisasi belum berhasil", "error");
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Database online"
        title="Sinkronisasi"
        subtitle="Data tetap tersimpan di HP — perubahan dikirim otomatis saat ada internet."
      />

      {!sync.configured ? (
        <Card className="p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-amber-200 bg-amber-50 text-amber-600">
              <Database size={18} />
            </span>
            <div className="min-w-0">
              <p className="eyebrow text-slate-500">Belum diatur</p>
              <h2 className="display text-[17px] text-slate-900">Hubungkan Supabase</h2>
              <p className="desc mt-1.5 text-[12.5px] leading-relaxed text-slate-600">
                Aplikasi tetap berjalan offline seperti biasa. Untuk menyalakan sinkronisasi database
                online, jalankan berkas <span className="font-mono text-[11.5px]">supabase/schema.sql</span>{" "}
                di proyek Supabase Anda, isi{" "}
                <span className="font-mono text-[11.5px]">VITE_SUPABASE_URL</span> dan{" "}
                <span className="font-mono text-[11.5px]">VITE_SUPABASE_ANON_KEY</span> di berkas{" "}
                <span className="font-mono text-[11.5px]">.env</span>, lalu bangun ulang aplikasi.
              </p>
            </div>
          </div>
        </Card>
      ) : !sync.user ? (
        <>
          <Card className="p-4">
            <div className="mb-4 flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-sky-200 bg-sky-50 text-sky-700">
                <Cloud size={18} />
              </span>
              <div className="min-w-0">
                <p className="eyebrow text-slate-500">Akun guru</p>
                <h2 className="display text-[17px] text-slate-900">Masuk atau daftar</h2>
                <p className="desc mt-1 text-[12px] leading-relaxed text-slate-500">
                  Cukup nama, email, dan password. Setelah masuk, data di HP ini otomatis dikirim
                  ke database online dan bisa dipulihkan di perangkat lain.
                </p>
              </div>
            </div>
            <AuthForm onSuccess={() => toast("Berhasil masuk — sinkronisasi dimulai")} />
          </Card>

          <Card className="flex items-start gap-3 bg-slate-50 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-slate-900/15 bg-white text-slate-600">
              <CloudOff size={18} />
            </span>
            <p className="desc text-[12.5px] leading-relaxed text-slate-600">
              Tanpa akun pun aplikasi tetap bisa dipakai penuh secara offline. Akun hanya diperlukan
              bila Anda ingin mencadangkan data ke database online (PostgreSQL Supabase).
            </p>
          </Card>
        </>
      ) : (
        <>
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-emerald-200 bg-emerald-50 text-emerald-700">
                <UserRound size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="eyebrow text-slate-500">Akun guru</p>
                <p className="truncate text-[15px] font-bold tracking-tight text-slate-900">
                  {sync.user.name || "Guru"}
                </p>
                <p className="truncate font-mono text-[11.5px] text-slate-500">{sync.user.email}</p>
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <p className="eyebrow text-slate-500">Status sinkronisasi</p>
            <div className="mt-2 flex items-center gap-2">
              <span
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full",
                  sync.online ? "bg-emerald-500" : "bg-amber-500",
                )}
              />
              <p className="text-[14px] font-bold tracking-tight text-slate-900">
                {sync.online ? "Terhubung ke internet" : "Sedang offline"}
              </p>
            </div>

            <dl className="mt-3 overflow-hidden rounded-[10px] border border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between gap-3 border-b border-dashed border-slate-200 px-3.5 py-2.5">
                <dt className="eyebrow text-slate-500">Status</dt>
                <dd className="truncate text-[13px] font-bold text-slate-900">
                  {STATUS_TEXT[sync.status]}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-b border-dashed border-slate-200 px-3.5 py-2.5">
                <dt className="eyebrow text-slate-500">Sinkron terakhir</dt>
                <dd className="truncate text-[13px] font-bold text-slate-900">
                  {sync.lastSyncAt ? formatWhen(sync.lastSyncAt) : "Belum pernah"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <dt className="eyebrow text-slate-500">Menunggu dikirim</dt>
                <dd className="truncate text-[13px] font-bold text-slate-900">
                  {sync.pendingCount} perubahan
                </dd>
              </div>
            </dl>

            {sync.lastError && (
              <p
                role="alert"
                className="desc mt-3 rounded-[10px] border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-700"
              >
                {sync.lastError}
              </p>
            )}

            <Button
              full
              size="lg"
              className="mt-3.5"
              onClick={() => void runNow()}
              disabled={busy || sync.status === "syncing" || !sync.online}
            >
              <RefreshCw size={17} />{" "}
              {busy || sync.status === "syncing" ? "Menyinkronkan…" : "Sinkronkan sekarang"}
            </Button>
            <Button
              variant="secondary"
              full
              className="mt-2 text-rose-600"
              onClick={() => setConfirmOut(true)}
            >
              <LogOut size={16} /> Keluar dari akun
            </Button>
          </Card>

          <Card className="flex items-start gap-3 bg-slate-50 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-slate-900/15 bg-white text-slate-600">
              <ShieldCheck size={18} />
            </span>
            <p className="desc text-[12.5px] leading-relaxed text-slate-600">
              Data akun Anda disimpan di HP ini dan di database online, terpisah dari akun lain yang
              dipakai di perangkat yang sama. Setiap perubahan — termasuk penghapusan — dikirim
              otomatis ke database saat ada sinyal, sehingga HP dan komputer Anda berisi data yang
              sama.
            </p>
          </Card>
        </>
      )}

      {confirmOut && (
        <ConfirmDialog
          title="Keluar dari akun?"
          message="Data akun ini tetap tersimpan di perangkat dan di database online — masuk lagi untuk membukanya. Akun lain yang masuk di perangkat ini akan mulai dengan datanya sendiri."
          confirmLabel="Keluar"
          onCancel={() => setConfirmOut(false)}
          onConfirm={() => {
            setConfirmOut(false);
            void sync.signOut().then(() => toast("Anda telah keluar dari akun"));
          }}
        />
      )}
    </div>
  );
}
