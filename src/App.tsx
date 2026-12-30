import { useEffect, useRef, useState } from "react";
import {
  Archive as ArchiveIcon,
  BookMarked,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  Cloud,
  GraduationCap,
  Home,
  LayoutGrid,
  Settings as SettingsIcon,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { StoreProvider, useStore } from "./lib/store";
import { ToastProvider } from "./components/ui";
import ScheduleReminderHost from "./components/ScheduleReminder";
import { cn } from "./lib/utils";
import type { Page } from "./lib/types";
import Dashboard from "./pages/Dashboard";
import Attendance from "./pages/Attendance";
import Journal from "./pages/Journal";
import Grades from "./pages/Grades";
import Classes from "./pages/Classes";
import Schedule from "./pages/Schedule";
import Perangkat from "./pages/Perangkat";
import ArchivePage from "./pages/Archive";
import SettingsPage from "./pages/Settings";
import Donation from "./pages/Donation";
import SyncPage from "./pages/Sync";
import AuthScreen from "./components/AuthScreen";
import { SyncProvider, useSync } from "./lib/syncContext";

interface NavItem {
  page: Page;
  label: string;
  short: string;
  icon: LucideIcon;
}

const MAIN: NavItem[] = [
  { page: "beranda", label: "Beranda", short: "Beranda", icon: Home },
  { page: "absensi", label: "Absensi", short: "Absensi", icon: CalendarCheck },
  { page: "jurnal", label: "Jurnal Harian", short: "Jurnal", icon: BookOpen },
  { page: "nilai", label: "Nilai", short: "Nilai", icon: GraduationCap },
];

const MORE: NavItem[] = [
  { page: "kelas", label: "Kelas & Siswa", short: "Kelas", icon: Users },
  { page: "jadwal", label: "Jadwal Ajar", short: "Jadwal", icon: CalendarDays },
  { page: "perangkat", label: "Perangkat Ajar", short: "Perangkat", icon: BookMarked },
  { page: "arsip", label: "Arsip & Semester", short: "Arsip", icon: ArchiveIcon },
  { page: "sinkron", label: "Sinkronisasi Database", short: "Sinkron", icon: Cloud },
  { page: "pengaturan", label: "Pengaturan", short: "Atur", icon: SettingsIcon },
];

const PAGE_TITLES: Record<Page, string> = {
  beranda: "Beranda",
  absensi: "Absensi",
  jurnal: "Jurnal Harian",
  nilai: "Nilai",
  kelas: "Kelas & Siswa",
  jadwal: "Jadwal Ajar",
  perangkat: "Perangkat Ajar",
  arsip: "Arsip & Semester",
  pengaturan: "Pengaturan",
  donasi: "Donasi",
  sinkron: "Sinkronisasi",
};

const PAGE_KEYS = Object.keys(PAGE_TITLES) as Page[];

/** Penanda yang disimpan di riwayat peramban untuk setiap halaman */
interface HistoryNavState {
  siajarPage?: Page;
  payload?: { classId?: string };
  sheet?: "more";
}

/**
 * Baca halaman dari state riwayat peramban. Dipakai saat tombol kembali HP
 * (atau tombol Back peramban) ditekan.
 */
function pageFromState(state: unknown): { page: Page; payload: { classId?: string } } {
  const st = (state ?? {}) as HistoryNavState;
  const page = st.siajarPage && PAGE_KEYS.includes(st.siajarPage) ? st.siajarPage : "beranda";
  return { page, payload: st.payload ?? {} };
}

function Shell() {
  const { data } = useStore();
  const initial = useRef(pageFromState(window.history.state)).current;
  const [page, setPage] = useState<Page>(initial.page);
  const [payload, setPayload] = useState<{ classId?: string }>(initial.payload);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreOpenRef = useRef(false);
  moreOpenRef.current = moreOpen;
  const [backPage, setBackPage] = useState<Page>("beranda");
  const [online, setOnline] = useState(navigator.onLine);

  // Entri riwayat pertama diberi penanda supaya tombol kembali HP selalu
  // tahu halaman mana yang sedang dibuka.
  useEffect(() => {
    window.history.replaceState(
      { siajarPage: initial.page, payload: initial.payload } satisfies HistoryNavState,
      "",
    );
  }, [initial]);

  // Tombol kembali HP / tombol Back peramban: kembali ke halaman sebelumnya.
  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      // Bila lembar menu "Lainnya" sedang terbuka, kembali cukup menutupnya.
      if (moreOpenRef.current) {
        setMoreOpen(false);
        return;
      }
      const next = pageFromState(event.state);
      setPage(next.page);
      setPayload(next.payload);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    document.title = `${PAGE_TITLES[page]} — SiAjar`;
  }, [page]);

  const nav = (next: Page, nextPayload?: { classId?: string }) => {
    const nextP = nextPayload ?? {};
    const same = next === page && (nextP.classId ?? "") === (payload.classId ?? "");
    const sheetEntry =
      ((window.history.state as HistoryNavState | null)?.sheet ?? undefined) === "more";

    if (page !== "donasi") setBackPage(page);
    setPage(next);
    setPayload(nextP);
    setMoreOpen(false);

    // Setiap perpindahan halaman dicatat di riwayat peramban, sehingga tombol
    // kembali di HP mengembalikan ke halaman sebelumnya (bukan menutup aplikasi).
    if (sheetEntry) {
      // entri lembar "Lainnya" dipakai ulang agar riwayat tidak menyisakan
      // langkah kosong saat pengguna menekan kembali
      if (same) window.history.back();
      else window.history.replaceState({ siajarPage: next, payload: nextP }, "");
    } else if (!same) {
      window.history.pushState({ siajarPage: next, payload: nextP }, "");
    }
  };

  const openMore = () => {
    if (moreOpen) return;
    const current = (window.history.state as HistoryNavState | null) ?? {
      siajarPage: page,
      payload,
    };
    window.history.pushState({ ...current, sheet: "more" }, "");
    setMoreOpen(true);
  };

  const closeMore = () => {
    if (((window.history.state as HistoryNavState | null)?.sheet ?? undefined) === "more") {
      // buang entri lembar dari riwayat; popstate yang menutup lembarnya
      window.history.back();
    } else {
      setMoreOpen(false);
    }
  };

  const isMore = MORE.some((m) => m.page === page) || page === "donasi";

  return (
    <div className="min-h-dvh text-slate-900">
      <ScheduleReminderHost nav={nav} />
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-900/80 bg-white px-4 py-6 md:flex">
        <div className="mb-8 flex items-center gap-3 px-2">
          <img src="/logo.svg" alt="" className="h-10 w-10 shrink-0 rounded-[10px]" />
          <div className="min-w-0 flex-1">
            <p className="display text-[19px] text-slate-900">SiAjar</p>
            <p className="eyebrow truncate text-[9px] text-slate-400">Administrasi Pengajar</p>
          </div>
        </div>

        <p className="eyebrow mb-2 px-2 text-slate-400">Menu</p>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {[...MAIN, ...MORE].map((item) => {
            const active = page === item.page;
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => nav(item.page)}
                className={cn(
 "flex items-center gap-3 rounded-[10px] border px-4 py-2.5 text-left text-[13.5px] font-bold tracking-tight transition",
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-transparent text-slate-500 hover:border-slate-900/15 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                <item.icon size={17} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="mt-4 rounded-[12px] border border-slate-900/80 bg-slate-50 p-3.5">
          <p className="eyebrow text-[9px] text-slate-400">Profil</p>
          <p className="mt-1.5 truncate text-[13px] font-bold text-slate-900">
            {data.settings.teacherName || "Belum diisi"}
          </p>
          <p className="truncate text-[11px] text-slate-500">
            {data.settings.school || "Lengkapi di Pengaturan"}
          </p>
          <div className="mt-2.5 flex items-center gap-1.5 text-[10px] font-bold tracking-wide text-slate-500 uppercase">
            <span
              className={cn(
 "h-1.5 w-1.5 rounded-full",
                online ? "bg-emerald-500" : "bg-amber-500",
              )}
            />
            {online ? "Tersimpan di perangkat" : "Mode offline"}
          </div>
        </div>
      </aside>

      <div className="md:pl-64">
        <main className="mx-auto w-full max-w-4xl px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-32 md:px-8 md:pt-9 md:pb-14">
          {page === "beranda" && <Dashboard nav={nav} />}
          {page === "absensi" && <Attendance initialClassId={payload.classId} nav={nav} />}
          {page === "jurnal" && <Journal nav={nav} />}
          {page === "nilai" && <Grades initialClassId={payload.classId} nav={nav} />}
          {page === "kelas" && (
            <Classes initialClassId={payload.classId} clearInitial={() => setPayload({})} />
          )}
          {page === "jadwal" && <Schedule nav={nav} />}
          {page === "perangkat" && <Perangkat nav={nav} />}
          {page === "arsip" && <ArchivePage />}
          {page === "pengaturan" && <SettingsPage nav={nav} />}
          {page === "sinkron" && <SyncPage />}
          {page === "donasi" && <Donation onBack={() => nav(backPage)} />}
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-900/80 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="grid grid-cols-5 px-1.5 pt-1.5">
          {MAIN.map((item) => {
            const active = page === item.page;
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => nav(item.page)}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={cn(
 "flex flex-col items-center gap-1 pb-2 pt-1.5 text-[10px] font-bold tracking-tight transition",
                  active ? "text-slate-900" : "text-slate-400",
                )}
              >
                <span
                  className={cn(
 "flex h-8 w-12 items-center justify-center rounded-[8px] transition",
                    active ? "bg-slate-900 text-white" : "",
                  )}
                >
                  <item.icon size={19} />
                </span>
                {item.short}
              </button>
            );
          })}
          <button
            type="button"
            onClick={openMore}
            aria-label="Menu lainnya"
            className={cn(
 "flex flex-col items-center gap-1 pb-2 pt-1.5 text-[10px] font-bold tracking-tight transition",
              isMore ? "text-slate-900" : "text-slate-400",
            )}
          >
            <span
              className={cn(
 "flex h-8 w-12 items-center justify-center rounded-[8px] transition",
                isMore ? "bg-slate-900 text-white" : "",
              )}
            >
              <LayoutGrid size={19} />
            </span>
            Lainnya
          </button>
        </div>
      </nav>

      {/* More sheet */}
      {moreOpen && (
        <div className="fixed inset-0 z-40 flex items-end md:hidden">
          <div
            className="absolute inset-0 bg-slate-900/45 backdrop-blur-[3px]"
            onClick={closeMore}
            aria-hidden
          />
          <div className="relative w-full rounded-t-[16px] border-t border-slate-900/80 bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-8px_32px_rgba(21,20,15,0.2)]">
            <div className="mb-4 flex items-center justify-between px-1">
              <div>
                <p className="eyebrow text-slate-400">Menu</p>
                <h2 className="display text-[19px] text-slate-900">Lainnya</h2>
              </div>
              <button
                type="button"
                onClick={closeMore}
                aria-label="Tutup menu"
                className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-slate-100 text-slate-600"
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {MORE.map((item) => {
                const active = page === item.page;
                return (
                  <button
                    key={item.page}
                    type="button"
                    onClick={() => nav(item.page)}
                    className={cn(
 "press flex min-h-[112px] flex-col items-center justify-center gap-2.5 rounded-[12px] border px-2 py-4 text-[12px] font-bold tracking-tight transition active:translate-y-[1px]",
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-900/80 bg-slate-50 text-slate-900",
                    )}
                  >
                    <span
                      className={cn(
 "flex h-11 w-11 items-center justify-center rounded-[10px]",
                        active
                          ? "bg-white/10 text-white"
                          : "border border-slate-900/15 bg-white text-slate-600",
                      )}
                    >
                      <item.icon size={20} />
                    </span>
                    {item.short}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const GUEST_KEY = "siajar.guest.v1";

/** Halaman awal: form masuk/daftar guru (bila Supabase sudah diatur), lalu aplikasi */
function Gate() {
  const sync = useSync();
  const [guest, setGuest] = useState<boolean>(() => {
    try {
      return localStorage.getItem(GUEST_KEY) === "1";
    } catch {
      return false;
    }
  });

  // Selama ada akun yang masuk, data yang ditampilkan adalah data akun itu —
  // pilihan "tanpa akun" tidak berlaku lagi, dan setelah keluar akun layar
  // masuk ditampilkan kembali (bukan data akun yang tadi).
  useEffect(() => {
    if (!sync.user) return;
    setGuest(false);
    try {
      localStorage.removeItem(GUEST_KEY);
    } catch {
      /* abaikan */
    }
  }, [sync.user]);

  if (!sync.configured) return <Shell />;
  if (sync.authLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-paper">
        <p className="eyebrow text-slate-500">Memuat…</p>
      </div>
    );
  }
  if (!sync.user && !guest) {
    return (
      <AuthScreen
        onSkip={() => {
          try {
            localStorage.setItem(GUEST_KEY, "1");
          } catch {
            /* abaikan */
          }
          setGuest(true);
        }}
      />
    );
  }
  return <Shell />;
}

export default function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <SyncProvider>
          <Gate />
        </SyncProvider>
      </ToastProvider>
    </StoreProvider>
  );
}
