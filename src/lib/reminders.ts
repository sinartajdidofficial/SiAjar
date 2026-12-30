import type { AppData } from "./types";

/* ------------------------------------------------------------------ *
 *  Pengingat jadwal pelajaran (notifikasi HP + banner + alarm)
 * ------------------------------------------------------------------ */

export interface ReminderPrefs {
  enabled: boolean;
  /** berapa menit sebelum jam pelajaran dimulai */
  minutesBefore: number;
  /** bunyikan alarm dan getarkan HP */
  sound: boolean;
}

export const MINUTE_CHOICES = [0, 5, 10, 15, 30];

export const DEFAULT_REMINDER_PREFS: ReminderPrefs = {
  enabled: false,
  minutesBefore: 5,
  sound: true,
};

const PREFS_KEY = "siajar.reminder.v1";
const FIRED_KEY = "siajar.reminder.fired.v1";

export function loadReminderPrefs(): ReminderPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_REMINDER_PREFS };
    const p = JSON.parse(raw) as Partial<ReminderPrefs>;
    const minutes = Number(p.minutesBefore);
    return {
      enabled: Boolean(p.enabled),
      minutesBefore: MINUTE_CHOICES.includes(minutes) ? minutes : 5,
      sound: p.sound !== false,
    };
  } catch {
    return { ...DEFAULT_REMINDER_PREFS };
  }
}

export function saveReminderPrefs(prefs: ReminderPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* penyimpanan penuh — abaikan */
  }
  window.dispatchEvent(new CustomEvent("siajar:reminder-prefs"));
}

export interface ScheduleReminder {
  key: string;
  scheduleId: string;
  className: string;
  subject: string;
  start: string;
  end: string;
  /** epoch ms waktu mulai pelajaran */
  startsAt: number;
  /** sisa menit sebelum mulai (boleh negatif) */
  minutesLeft: number;
}

function minutesOf(hhmm: string): number {
  const [h, m] = String(hhmm || "0:0").split(":").map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

/** Semua jadwal pada hari `now` yang diurutkan dari yang paling awal */
export function remindersOfDay(data: AppData, now: Date): ScheduleReminder[] {
  const dayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0,
  ).getTime();

  return data.schedules
    .filter((s) => s.day === now.getDay())
    .map((s) => {
      const cls = data.classes.find((c) => c.id === s.classId);
      if (!cls) return null;
      const startsAt = dayStart + minutesOf(s.start) * 60000;
      return {
        key: `${startsAt}-${s.id}`,
        scheduleId: s.id,
        className: cls.name,
        subject: cls.subject,
        start: s.start,
        end: s.end,
        startsAt,
        minutesLeft: Math.round((startsAt - now.getTime()) / 60000),
      } satisfies ScheduleReminder;
    })
    .filter((r): r is ScheduleReminder => r !== null)
    .sort((a, b) => a.startsAt - b.startsAt);
}

/** Jadwal berikutnya yang belum dimulai (untuk tampilan di Pengaturan) */
export function nextReminder(data: AppData, now: Date): ScheduleReminder | undefined {
  return remindersOfDay(data, now).find((r) => r.startsAt > now.getTime());
}

type FiredMap = Record<string, number>;

function loadFired(): FiredMap {
  try {
    const raw = localStorage.getItem(FIRED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as FiredMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveFired(map: FiredMap): void {
  try {
    localStorage.setItem(FIRED_KEY, JSON.stringify(map));
  } catch {
    /* abaikan */
  }
}

/**
 * Pengingat yang sudah masuk waktunya dan belum pernah dibunyikan.
 * Jendela 10 menit supaya pengingat yang terlewat tidak menumpuk.
 */
export function dueReminder(
  data: AppData,
  now: Date,
  prefs: ReminderPrefs,
): ScheduleReminder | undefined {
  const lead = prefs.minutesBefore * 60000;
  const nowMs = now.getTime();
  const fired = loadFired();
  const due = remindersOfDay(data, now).find((r) => {
    const at = r.startsAt - lead;
    const key = `${r.key}|${lead}`;
    // tetap berbunyi bila aplikasi baru dibuka, selama pelajaran belum lewat 5 menit
    return nowMs >= at && nowMs <= r.startsAt + 5 * 60000 && !fired[key];
  });
  if (!due) return undefined;
  const key = `${due.key}|${lead}`;
  fired[key] = nowMs;
  // bersihkan catatan lama (lebih dari 2 hari)
  Object.keys(fired).forEach((k) => {
    if (nowMs - fired[k] > 2 * 24 * 60 * 60 * 1000) delete fired[k];
  });
  saveFired(fired);
  return due;
}

/* ---------- bunyi alarm + getar ---------- */

export function playAlarm(): void {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    [0, 0.28, 0.56].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      const at = ctx.currentTime + offset;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.22, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.25);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 1400);
  } catch {
    /* perangkat tanpa audio — abaikan */
  }
  try {
    if (typeof navigator.vibrate === "function") navigator.vibrate([250, 120, 250]);
  } catch {
    /* abaikan */
  }
}

/* ---------- notifikasi HP ---------- */

export type NotifPermission = "granted" | "denied" | "default" | "unsupported";

export function notificationPermission(): NotifPermission {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission as NotifPermission;
}

export async function askNotificationPermission(): Promise<NotifPermission> {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  if (Notification.permission !== "default") {
    return Notification.permission as NotifPermission;
  }
  try {
    const result = await Notification.requestPermission();
    return result as NotifPermission;
  } catch {
    return "denied";
  }
}

/** Tampilkan notifikasi HP: utamakan lewat service worker (Android & iPhone) */
export async function showScheduleNotification(
  title: string,
  body: string,
): Promise<void> {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  const options: NotificationOptions = {
    body,
    icon: "/apple-touch-icon.png",
    badge: "/favicon.png",
    tag: "siajar-jadwal",
  };
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    if (reg) {
      await reg.showNotification(title, options);
      return;
    }
  } catch {
    /* lanjut ke cara biasa */
  }
  try {
    new Notification(title, options);
  } catch {
    /* peramban ini butuh service worker */
  }
}

export function reminderBody(r: ScheduleReminder): string {
  const when =
    r.minutesLeft > 0
      ? `mulai ${r.minutesLeft} menit lagi`
      : r.minutesLeft === 0
        ? "dimulai sekarang"
        : "sedang berlangsung";
  return `${r.className} · ${r.start}–${r.end} · ${when}`;
}
