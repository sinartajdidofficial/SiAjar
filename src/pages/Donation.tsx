import { useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  HandCoins,
  Landmark,
  Send,
  Sparkles,
} from "lucide-react";
import {
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  TextArea,
  useToast,
} from "../components/ui";
import { cn } from "../lib/utils";

const QUICK = [10000, 25000, 50000, 100000];

const BANK_NAME = "Blu by BCA (BCA Digital)";
const ACCOUNT_NUMBER = "0071-7765-7054";
const ACCOUNT_OWNER = "Hudan Miftahurroji";
const WA_NUMBER = "6288224597479";

function rupiah(n: number): string {
  return `Rp ${new Intl.NumberFormat("id-ID").format(Math.max(0, Math.round(n)))}`;
}

/** 50000 -> "50.000" */
function thousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Kode unik 3 angka agar nominal mudah diverifikasi */
function uniqueCode(): number {
  return 100 + Math.floor(Math.random() * 900);
}

interface PendingDonation {
  name: string;
  phone: string;
  amount: number;
  note?: string;
  code: number;
}

function waLink(d: PendingDonation): string {
  const lines = [
 "Assalamualaikum, saya sudah transfer donasi untuk pengembangan aplikasi SiAjar.",
 "",
    `Nama: ${d.name}`,
    `No WhatsApp: ${d.phone || "-"}`,
    `Nominal Donasi: ${rupiah(d.amount)}`,
    `Catatan: ${d.note || "-"}`,
  ];
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export default function Donation({ onBack }: { onBack: () => void }) {
  const toast = useToast();

  const [amountText, setAmountText] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState<PendingDonation | null>(null);
  const [copied, setCopied] = useState(false);

  const amount = Number(amountText || 0);

  const copyAccount = async () => {
    try {
      await navigator.clipboard.writeText(ACCOUNT_NUMBER.replace(/-/g, ""));
      setCopied(true);
      toast("Nomor rekening disalin");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Gagal menyalin nomor rekening", "error");
    }
  };

  const submit = () => {
    if (!name.trim()) {
      toast("Nama donatur belum diisi", "error");
      return;
    }
    if (!amount || amount <= 0) {
      toast("Nominal donasi belum diisi", "error");
      return;
    }
    const code = uniqueCode();
    setPending({
      name: name.trim(),
      phone: phone.trim(),
      amount: amount + code,
      note: note.trim() || undefined,
      code,
    });
    setAmountText("");
    setName("");
    setPhone("");
    setNote("");
  };

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="press flex h-9 items-center gap-1.5 rounded-[10px] border border-slate-900/80 bg-white px-3 text-[12.5px] font-bold tracking-tight text-slate-700 active:translate-y-[1px]"
      >
        <ArrowLeft size={15} /> Kembali
      </button>

      <PageHeader
        eyebrow="Dukung Pengembangan"
        title="Donasi Aplikasi"
        subtitle="SiAjar tumbuh dari dukungan para guru. Terima kasih sudah membantu."
      />

      {/* Form donasi */}
      <Card className="p-4">
        <div className="mb-4 flex items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-amber-200 bg-amber-50 text-amber-600">
            <HandCoins size={18} />
          </span>
          <div>
            <p className="eyebrow text-slate-500">Formulir</p>
            <h2 className="display text-[17px] text-slate-900">Catat donasi Anda</h2>
            <p className="text-[12px] text-slate-500">
              Transfer ke rekening {BANK_NAME} setelah menekan tombol Donasi.
            </p>
          </div>
        </div>

        <div className="space-y-3.5">
          <Field
            label="Nominal"
            hint={
              amount > 0
                ? `${rupiah(amount)} + kode unik 3 angka (mis. ${rupiah(amount + 821)})`
                : "Masukkan angka, misal 50000"
            }
          >
            <Input
              value={thousands(amountText)}
              onChange={(e) => setAmountText(e.target.value.replace(/\D/g, "").slice(0, 12))}
              inputMode="numeric"
              placeholder="50.000"
            />
          </Field>

          <div className="flex flex-wrap gap-2">
            {QUICK.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setAmountText(String(q))}
                className={cn(
 "press rounded-full border px-3.5 py-1.5 font-mono text-[12px] font-bold transition active:translate-y-[1px]",
                  amount === q
                    ? "border-slate-900 bg-slate-900 text-amber-300"
                    : "border-slate-200 bg-white text-slate-600",
                )}
              >
                {rupiah(q)}
              </button>
            ))}
          </div>

          <Field label="Nama">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama donatur"
              autoComplete="name"
            />
          </Field>

          <Field label="No WhatsApp" hint="Opsional — agar pengurus bisa mengucapkan terima kasih.">
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              placeholder="08xxxxxxxxxx"
              autoComplete="tel"
            />
          </Field>

          <Field label="Catatan" hint="Pesan, doa, atau saran untuk pengembangan aplikasi.">
            <TextArea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Semoga bermanfaat untuk para guru…"
            />
          </Field>

          <Button full size="lg" onClick={submit} disabled={!name.trim() || !amount}>
            <Sparkles size={17} /> Donasi
          </Button>
        </div>
      </Card>

      {pending && (
        <Modal
          title="Pembayaran Donasi"
          subtitle="Transfer ke rekening berikut, lalu kirim konfirmasinya."
          onClose={() => setPending(null)}
          footer={
            <div className="space-y-2">
              <Button
                full
                size="lg"
                onClick={() =>
                  window.open(waLink(pending), "_blank", "noopener,noreferrer")
                }
              >
                <Send size={17} /> Kirim ke WhatsApp
              </Button>
              <Button variant="secondary" full onClick={() => setPending(null)}>
                Selesai
              </Button>
            </div>
          }
        >
          <div className="space-y-3.5">
            <p className="text-[12.5px] leading-relaxed hyphens-auto text-justify text-slate-600">
              Silakan transfer tepat sesuai nominal di bawah ini ke rekening {BANK_NAME} agar
              donasi Anda mudah diverifikasi. Nominal sudah termasuk kode unik tiga angka,
              sehingga jumlahnya berbeda dari donatur lain.
            </p>

            {/* Rekening tujuan */}
            <div className="rounded-[12px] border border-slate-900 bg-slate-900 p-4 text-slate-50">
              <div className="flex items-center gap-2 text-[11px] font-bold tracking-wide text-amber-300 uppercase">
                <Landmark size={14} /> {BANK_NAME}
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="font-mono text-[21px] font-bold tracking-tight text-slate-50 tabular-nums">
                  {ACCOUNT_NUMBER}
                </p>
                <button
                  type="button"
                  onClick={copyAccount}
                  aria-label="Salin nomor rekening"
                  className="press flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-white/15 px-3 text-[12px] font-bold text-white/75 transition hover:bg-white/10 active:translate-y-[1px]"
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? "Tersalin" : "Salin"}
                </button>
              </div>
              <p className="mt-2 text-[12.5px] text-white/55">
                a.n <span className="font-bold text-slate-50">{ACCOUNT_OWNER}</span>
              </p>
            </div>

            {/* Nominal */}
            <div className="flex items-center justify-between gap-3 rounded-[12px] border border-amber-200 bg-amber-50 px-4 py-3">
              <div className="min-w-0">
                <p className="eyebrow text-[8.5px] text-amber-700">Nominal donasi</p>
                <p className="display mt-1 text-[22px] leading-none text-slate-900 tabular-nums">
                  {rupiah(pending.amount)}
                </p>
                <p className="mt-1.5 text-[11.5px] leading-none font-semibold tracking-tight text-amber-700">
                  termasuk kode unik {pending.code}
                </p>
              </div>
              <HandCoins size={22} className="shrink-0 text-amber-600" />
            </div>

            {/* Pesan WhatsApp */}
            <div>
              <p className="eyebrow mb-1.5 text-slate-500">Pesan WhatsApp</p>
              <div className="rounded-[10px] border border-slate-200 bg-slate-50 px-3.5 py-3 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap text-slate-600 desc">
                {[
 "Assalamualaikum, saya sudah transfer donasi untuk pengembangan aplikasi SiAjar.",
 "",
                  `Nama: ${pending.name}`,
                  `No WhatsApp: ${pending.phone || "-"}`,
                  `Nominal Donasi: ${rupiah(pending.amount)}`,
                  `Catatan: ${pending.note || "-"}`,
                ].join("\n")}
              </div>
              <p className="mt-2 text-[12px] leading-relaxed hyphens-auto text-justify text-slate-500">
                Tekan tombol di bawah agar pesan konfirmasi terkirim ke WhatsApp{" "}
                <span className="font-bold text-slate-700">0882-2459-7479</span>. Setelah pesan
                terkirim, donasi Anda akan diverifikasi oleh pengurus.
              </p>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
