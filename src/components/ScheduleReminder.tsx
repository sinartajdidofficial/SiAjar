import { useEffect, useRef, useState } from "react";
import { BellRing, X } from "lucide-react";
import { useStore } from "../lib/store";
import type { Page } from "../lib/types";
import {
  dueReminder,
  loadReminderPrefs,
  nextReminder,
  playAlarm,
  reminderBody,
  remindersOfDay,
  showScheduleNotification,
  type ScheduleReminder as ReminderItem,
} from "../lib/reminders";
import { Button } from "./ui";

/**
 * Menjalankan pengingat jadwal: memeriksa tiap 15 detik, lalu
 * menampilkan banner di layar, notifikasi HP, dan bunyi alarm.
 */
export default function ScheduleReminderHost({ nav }: { nav: (page: Page) => void }) {
  const { data } = useStore();
  const dataRef = useRef(data);
  dataRef.current = data;
  const [banner, setBanner] = useState<ReminderItem | null>(null);

  useEffect(() => {
    const announce = (item: ReminderItem) => {
      setBanner(item);
      const prefs = loadReminderPrefs();
      if (prefs.sound) playAlarm();
      void showScheduleNotification(
        item.minutesLeft > 0
          ? `Jam pelajaran ${item.subject} masuk`
          : `Sekarang jam ${item.subject}`,
        reminderBody(item),
      );
    };

    const tick = () => {
      const prefs = loadReminderPrefs();
      if (!prefs.enabled) return;
      const now = new Date();
      const due = dueReminder(dataRef.current, now, prefs);
      if (due) announce(due);
    };

    /** dipicu dari tombol "Uji pengingat" di Pengaturan */
    const onTest = () => {
      const now = new Date();
      const all = remindersOfDay(dataRef.current, now);
      const item =
        nextReminder(dataRef.current, now) ??
        all.find((r) => Date.now() - r.startsAt < 60 * 60000) ??
        ({
          key: "uji",
          scheduleId: "uji",
          className: dataRef.current.classes[0]?.name ?? "Contoh kelas",
          subject: dataRef.current.classes[0]?.subject ?? "Matematika",
          start: "07:30",
          end: "09:00",
          startsAt: now.getTime() + 5 * 60000,
          minutesLeft: 5,
        } satisfies ReminderItem);
      announce(item);
    };

    tick();
    const id = window.setInterval(tick, 15000);
    window.addEventListener("siajar:reminder-test", onTest);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("siajar:reminder-test", onTest);
    };
  }, []);

  if (!banner) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
      <div
        role="alert"
        aria-live="assertive"
        className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-[12px] border border-slate-900 bg-white p-3.5 shadow-[0_12px_30px_-12px_rgba(21,20,15,0.45)]"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-slate-900 bg-slate-900 text-white">
          <BellRing size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow text-slate-500">Pengingat jadwal</p>
          <p className="display mt-0.5 text-[15px] leading-tight break-words text-slate-900">
            {banner.subject} · {banner.className}
          </p>
          <p className="mt-1 font-mono text-[11.5px] text-slate-500">
            {banner.start}–{banner.end}
            {banner.minutesLeft > 0
              ? ` · mulai ${banner.minutesLeft} menit lagi`
              : banner.minutesLeft === 0
                ? " · dimulai sekarang"
                : " · sedang berlangsung"}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => {
                setBanner(null);
                nav("jadwal");
              }}
            >
              Lihat jadwal
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setBanner(null)}>
              Tutup
            </Button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setBanner(null)}
          aria-label="Tutup pengingat"
          className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
