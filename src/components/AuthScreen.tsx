import { CloudOff } from "lucide-react";
import AuthForm from "./AuthForm";

export default function AuthScreen({ onSkip }: { onSkip: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-paper px-4 py-10 text-slate-900">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <img src="/logo.svg" alt="" className="h-12 w-12" />
          <p className="display mt-3 text-[24px] text-slate-900">SiAjar</p>
          <p className="eyebrow mt-1 text-[9px] text-slate-500">Sistem Administrasi Pengajar</p>
          <p className="desc mt-3 max-w-[38ch] text-[13px] leading-relaxed text-slate-600">
            Masuk atau daftar agar administrasi mengajar Anda tersimpan aman dan bisa
            disinkronkan ke database online.
          </p>
        </div>

        <div className="rounded-[14px] border border-slate-900/80 bg-white p-5 shadow-[0_1px_2px_rgba(21,20,15,0.05)]">
          <AuthForm />
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="press mt-4 flex w-full items-center justify-center gap-2 rounded-[10px] px-3 py-3 text-[12.5px] font-bold tracking-tight text-slate-500 transition hover:bg-white hover:text-slate-900"
        >
          <CloudOff size={15} /> Lanjut tanpa akun — data tetap tersimpan di HP
        </button>
      </div>
    </div>
  );
}
