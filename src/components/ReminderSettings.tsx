import { useCallback, useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { useStore } from "../lib/store";
import { cn } from "../lib/utils";
import {
  MINUTE_CHOICES,
  askNotificationPermission,
  loadReminderPrefs,
  nextReminder,
  notificationPermission,
  saveReminderPrefs,
  type NotifPermission,
  type ReminderPrefs,
} from "../lib/reminders";
import { Button, Card, Select, useToast } from "./ui";

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-7 w-12 shrink-0 rounded-full border transition",
        checked ? "border-slate-900 bg-slate-900" : "border-slate-900/25 bg-slate-200",
      )}
    >
      <span
        className={cn(
          "absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-white transition-all",
          checked ? "left-[calc(100%-1.4rem)]" : "left-[3px]",
        )}
      />
    </button>
  );
}

export default function ReminderSettings() {
  const { data } = useStore();
  const toast = useToast();
  const [prefs, setPrefs] = useState<ReminderPrefs>(() => loadReminderPrefs());
  const [permission, setPermission] = useState<NotifPermission>(() =>
    notificationPermission(),
  );

  useEffect(() => {
    const sync = () => setPrefs(loadReminderPrefs());
    window.addEventListener("siajar:reminder-prefs", sync);
    return () => window.removeEventListener("siajar:reminder-prefs", sync);
  }, []);

  const patch = useCallback((next: Partial<ReminderPrefs>) => {
    const merged = { ...loadReminderPrefs(), ...next };
    saveReminderPrefs(merged);
    setPrefs(merged);
  }, []);

  const enableReminder = (value: boolean) => {
    patch({ enabled: value });
    if (value) {
      toast("Pengingat jadwal aktif");
      if (permission === "default") void requestPermission();
    } else {
      toast("Pengingat jadwal dimatikan");
    }
  };

  const requestPermission = async () => {
    const result = await askNotificationPermission();
    setPermission(result);
    if (result === "granted") toast("Notifikasi HP diizinkan");
    else if (result === "denied") toast("Izin notifikasi ditolak", "error");
  };

  const upcoming = nextReminder(data, new Date());

  return (
    <Card className="p-4">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-emerald-200 bg-emerald-50 text-emerald-600">
          <BellRing size={18} />
        </span>
        <div className="min-w-0">
          <p className="eyebrow text-slate-500">Notifikasi HP</p>
          <h2 className="display text-[17px] text-slate-900">Pengingat jadwal</h2>
          <p className="desc text-[12px] text-slate-500">
            Beri tanda saat jam pelajaran masuk lewat banner, notifikasi HP, dan bunyi alarm.
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-[10px] border border-slate-200 bg-slate-50">
        <div className="flex items-center justify-between gap-3 border-b border-dashed border-slate-200 px-3.5 py-3">
          <div className="min-w-0">
            <p className="text-[13.5px] font-bold tracking-tight text-slate-900">
              Aktifkan pengingat
            </p>
            <p className="mt-0.5 text-[11.5px] text-slate-500">
              Banner, notifikasi, dan alarm saat jam pelajaran masuk
            </p>
          </div>
          <Switch
            checked={prefs.enabled}
            onChange={enableReminder}
            label="Aktifkan pengingat jadwal"
          />
        </div>

        <div className="flex items-center justify-between gap-3 border-b border-dashed border-slate-200 px-3.5 py-3">
          <p className="min-w-0 text-[13.5px] font-bold tracking-tight text-slate-900">
            Ingatkan sebelum
          </p>
          <div className="w-[8.5rem] shrink-0">
            <Select
              value={String(prefs.minutesBefore)}
              aria-label="Waktu pengingat sebelum pelajaran"
              onChange={(e) => patch({ minutesBefore: Number(e.target.value) })}
            >
              {MINUTE_CHOICES.map((m) => (
                <option key={m} value={m}>
                  {m === 0 ? "Tepat saat mulai" : `${m} menit`}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 px-3.5 py-3">
          <div className="min-w-0">
            <p className="text-[13.5px] font-bold tracking-tight text-slate-900">
              Bunyi alarm &amp; getar
            </p>
            <p className="mt-0.5 text-[11.5px] text-slate-500">
              Nada pendek tiga kali, tanpa berkas suara
            </p>
          </div>
          <Switch
            checked={prefs.sound}
            onChange={(v) => patch({ sound: v })}
            label="Bunyikan alarm dan getar"
          />
        </div>
      </div>

      <div className="mt-3 space-y-2">
        {permission === "granted" && (
          <p className="flex items-center gap-2 rounded-[10px] border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12.5px] font-semibold text-emerald-800">
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-600" />
            Notifikasi HP sudah diizinkan untuk SiAjar.
          </p>
        )}
        {permission === "default" && (
          <Button variant="secondary" full onClick={() => void requestPermission()}>
            Izinkan notifikasi HP
          </Button>
        )}
        {permission === "denied" && (
          <p className="desc rounded-[10px] border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-amber-800">
            Notifikasi HP sedang diblokir. Buka pengaturan situs/aplikasi di peramban lalu
            izinkan notifikasi agar banner juga muncul di luar SiAjar.
          </p>
        )}
        {permission === "unsupported" && (
          <p className="desc rounded-[10px] border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-slate-600">
            Peramban ini belum mendukung notifikasi HP. Banner dan bunyi alarm tetap berfungsi
            selama SiAjar terbuka.
          </p>
        )}

        <Button
          variant="secondary"
          full
          onClick={() => window.dispatchEvent(new CustomEvent("siajar:reminder-test"))}
        >
          Uji pengingat sekarang
        </Button>

        <p className="desc rounded-[10px] border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-slate-600">
          {upcoming
            ? `Jadwal berikutnya hari ini: ${upcoming.subject} (${upcoming.className}) pukul ${upcoming.start}–${upcoming.end}.`
            : "Tidak ada jadwal lagi hari ini."}
        </p>

        <p className="desc px-1 text-[12px] leading-relaxed text-slate-400">
          Pengingat berbunyi selama SiAjar terbuka, termasuk saat sudah dipasang sebagai
          aplikasi di layar utama HP. Bila aplikasi ditutup sepenuhnya, pengingat berhenti
          sampai SiAjar dibuka lagi.
        </p>
      </div>
    </Card>
  );
}
