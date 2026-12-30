import { useState } from "react";
import { Eye, EyeOff, LogIn, UserPlus } from "lucide-react";
import { cn } from "../lib/utils";
import { useSync } from "../lib/syncContext";
import { Button, Field, Input, inputCls } from "./ui";

/** Kolom password dengan tombol ikon mata untuk melihat isinya */
export function PasswordInput({
  value,
  onChange,
  placeholder,
  autoComplete,
  ariaLabel = "Password",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  ariaLabel?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-label={ariaLabel}
        className={cn(inputCls, "pr-12")}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Sembunyikan password" : "Tampilkan password"}
        aria-pressed={show}
        title={show ? "Sembunyikan password" : "Tampilkan password"}
        className="press absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[8px] text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
      >
        {show ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}

export type AuthMode = "masuk" | "daftar";

/**
 * Formulir masuk / daftar guru. Dipakai di halaman awal (AuthScreen)
 * dan di menu Sinkronisasi.
 */
export default function AuthForm({
  initialMode = "masuk",
  onSuccess,
}: {
  initialMode?: AuthMode;
  onSuccess?: () => void;
}) {
  const sync = useSync();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const submit = async () => {
    setError(null);
    setNotice(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Email belum diisi dengan benar.");
      return;
    }
    if (password.length < 6) {
      setError("Password minimal 6 karakter.");
      return;
    }
    if (mode === "daftar" && !name.trim()) {
      setError("Nama belum diisi.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "masuk") {
        const res = await sync.signIn(cleanEmail, password);
        if (res.error) setError(res.error);
        else {
          setPassword("");
          onSuccess?.();
        }
      } else {
        const res = await sync.signUp(name, cleanEmail, password);
        if (res.error) setError(res.error);
        else if (res.needsConfirm) {
          setNotice(
            "Pendaftaran berhasil. Buka tautan konfirmasi di email Anda, lalu masuk di sini.",
          );
          setMode("masuk");
          setPassword("");
        } else {
          setPassword("");
          onSuccess?.();
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="grid grid-cols-2 gap-1.5 rounded-[10px] border border-slate-900/80 bg-slate-50 p-1">
        {(["masuk", "daftar"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => switchMode(m)}
            className={cn(
              "press h-10 rounded-[8px] text-[13px] font-bold tracking-tight transition",
              mode === m
                ? "bg-slate-900 text-white"
                : "text-slate-500 hover:bg-white hover:text-slate-900",
            )}
          >
            {m === "masuk" ? "Masuk" : "Daftar"}
          </button>
        ))}
      </div>

      {mode === "daftar" && (
        <Field label="Nama guru">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Ibu Sari Dewi"
            autoComplete="name"
            autoFocus
          />
        </Field>
      )}

      <Field label="Email">
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="nama@sekolah.id"
          autoComplete="email"
          inputMode="email"
        />
      </Field>

      <Field label="Password">
        <PasswordInput
          value={password}
          onChange={setPassword}
          placeholder="Minimal 6 karakter"
          autoComplete={mode === "masuk" ? "current-password" : "new-password"}
        />
      </Field>

      {error && (
        <p
          role="alert"
          className="desc rounded-[10px] border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed font-semibold text-rose-700"
        >
          {error}
        </p>
      )}
      {notice && (
        <p className="desc rounded-[10px] border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed font-semibold text-emerald-800">
          {notice}
        </p>
      )}

      <Button type="submit" full size="lg" disabled={busy || !sync.configured}>
        {busy ? (
          "Memproses…"
        ) : mode === "masuk" ? (
          <>
            <LogIn size={17} /> Masuk
          </>
        ) : (
          <>
            <UserPlus size={17} /> Daftar
          </>
        )}
      </Button>

      <p className="desc text-center text-[12px] leading-relaxed text-slate-500">
        {mode === "daftar"
          ? "Nama yang Anda daftarkan otomatis mengisi kolom Nama guru di menu Pengaturan. Data tetap tersimpan di HP walau tanpa internet."
          : "Akun dipakai untuk mencadangkan data mengajar ke database online Supabase."}
      </p>
    </form>
  );
}
