"use client";

import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  CloudOff,
  GraduationCap,
  Info,
  LockKeyhole,
  LogOut,
  Menu,
  PanelLeftClose,
  RefreshCw,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import HelpDialog from "../components/help-dialog";
import { Button, cn } from "../components/ui/primitives";
import { navSections, titleForView } from "./navigation";
import type { CurrentUser, ViewId } from "./types";

export type AppToast = {
  message: string;
  tone: "success" | "warning" | "danger" | "info";
};

type Props = {
  currentUser: CurrentUser;
  academicYear: string;
  semester: number;
  // Bila diisi (khusus admin), periode kerja bisa diganti dari header tanpa
  // login ulang. Bila tidak diisi, periode tampil terkunci seperti semula.
  periodOptions?: Array<{ academicYear: string; semester: number; label?: string }>;
  onPeriodChange?: (period: { academicYear: string; semester: number }) => void;
  view: ViewId;
  onViewChange: (view: ViewId) => void;
  onLogout: () => void | Promise<void>;
  children: ReactNode;
  overlay?: ReactNode;
  toast?: AppToast | null;
  onToastDismiss?: () => void;
  syncState?: "loading" | "saving" | "saved" | "error";
  lastSyncedAt?: string | null;
};

export default function EraporShell({
  currentUser,
  academicYear,
  semester,
  periodOptions,
  onPeriodChange,
  view,
  onViewChange,
  onLogout,
  children,
  overlay,
  toast,
  onToastDismiss,
  syncState = "saved",
  lastSyncedAt,
}: Props) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const visibleNavSections = useMemo(() => navSections.map((section) => ({
    ...section,
    items: section.items.filter((item) => currentUser.role === "admin"
      ? true
      : currentUser.role === "teacher"
        ? ["dashboard", "curriculum", "grades", "finalScores"].includes(item.id)
        : ["dashboard", "grades", "homeroom", "attendance", "ledger", "reports"].includes(item.id)),
  })).filter((section) => section.items.length > 0), [currentUser.role]);

  const initials = currentUser.name.split(" ").map((part) => part[0]).slice(0, 2).join("");
  const toastIcon = toast?.tone === "danger" || toast?.tone === "warning"
    ? <AlertTriangle size={17} />
    : toast?.tone === "info"
      ? <Info size={17} />
      : <CheckCircle2 size={17} />;

  // Selama data periode sedang dimuat, pemilih periode dan navigasi
  // utama dikunci supaya tidak bisa diklik dua kali atau pindah halaman
  // di tengah jalan. Indikator "Memuat data" di header sudah menunjukkan
  // status ini lewat syncState.
  const isPeriodLoading = syncState === "loading";
  const syncedTime = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
    : null;
  const syncLabel = syncState === "loading"
    ? "Memuat data"
    : syncState === "saving"
      ? "Menyimpan..."
      : syncState === "error"
        ? "Sinkronisasi gagal"
        : syncedTime
          ? `Sinkron ${syncedTime}`
          : "Siap";

  return (
    <div className="min-h-screen bg-app-bg text-app-ink lg:flex">
      <a
        href="#main-content"
        className="fixed left-4 top-3 z-[200] -translate-y-24 rounded-xl bg-app-ink px-4 py-2 text-sm font-semibold text-white shadow-xl transition-transform focus:translate-y-0"
      >
        Lewati ke konten utama
      </a>
      {mobileOpen ? (
        <button className="fixed inset-0 z-40 bg-app-ink/45 lg:hidden" aria-label="Tutup menu" onClick={() => setMobileOpen(false)} />
      ) : null}

      <aside
        aria-label="Navigasi aplikasi E-Rapor"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[250px] flex-col border-r border-white/5 bg-gradient-to-b from-app-ink via-app-navy to-app-blue text-white shadow-[12px_0_36px_rgba(0,8,20,.14)] transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:transition-[width]",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          sidebarOpen ? "lg:w-[250px]" : "lg:w-[78px]",
        )}
      >
        <div className="flex min-h-[78px] items-center gap-3 border-b border-white/10 px-4">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-app-accent text-app-ink shadow-[0_10px_24px_rgba(255,214,10,.16)]"><GraduationCap size={23} /></div>
          <div className={cn("min-w-0 flex-1", !sidebarOpen && "lg:hidden")}>
            <strong className="block font-serif text-[17px] font-semibold tracking-[-0.03em]">E-Rapor</strong>
            <span className="mt-0.5 block text-[11px] font-bold tracking-[0.18em] text-app-accent">SKB BUOL</span>
          </div>
          <button className="grid size-9 place-items-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Tutup menu"><X size={20} /></button>
        </div>

        <div className={cn("mx-3 mt-4 flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3", !sidebarOpen && "lg:justify-center lg:px-2")}>
          <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-app-accent/15 text-[11px] font-bold text-app-accent">TA</div>
          <div className={cn("min-w-0 flex-1", !sidebarOpen && "lg:hidden")}>
            <strong className="block text-[12px] font-semibold">{academicYear}</strong>
            <span className="mt-0.5 block text-[11px] text-white/55">Semester {semester === 1 ? "Ganjil" : "Genap"}</span>
          </div>
          <LockKeyhole className={cn("text-white/40", !sidebarOpen && "lg:hidden")} size={14} />
        </div>

        <nav className="mt-5 flex-1 overflow-y-auto px-3 pb-4" aria-label="Menu utama E-Rapor">
          {visibleNavSections.map((section) => (
            <div className="mb-5" key={section.label}>
              <span className={cn("mb-2 block px-2 text-[11px] font-bold tracking-[0.16em] text-app-accent/55", !sidebarOpen && "lg:hidden")}>{section.label}</span>
              <div className="space-y-1">
                {section.items.map((item) => (
                  <button
                    key={item.id}
                    className={cn(
                      "flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[12.5px] font-medium text-white/70 transition hover:bg-white/[0.07] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent",
                      view === item.id && "border-l-[3px] border-app-accent bg-app-accent/15 text-white",
                      !sidebarOpen && "lg:justify-center lg:px-0",
                      isPeriodLoading && "opacity-45",
                    )}
                    onClick={() => { onViewChange(item.id); setMobileOpen(false); }}
                    disabled={isPeriodLoading}
                    title={isPeriodLoading ? "Menunggu data periode selesai dimuat" : item.label}
                    aria-current={view === item.id ? "page" : undefined}
                  >
                    <span className={cn("shrink-0 text-white/65", view === item.id && "text-app-accent")}>{item.icon}</span>
                    <span className={cn("truncate", !sidebarOpen && "lg:hidden")}>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="flex items-center gap-3 border-t border-white/10 px-3 py-4">
          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-app-accent text-[11px] font-bold text-app-ink">{initials}</div>
          <div className={cn("min-w-0 flex-1", !sidebarOpen && "lg:hidden")}>
            <strong className="block truncate text-[12px] font-semibold">{currentUser.name}</strong>
            <span className="mt-0.5 block text-[11px] text-white/55">{currentUser.roleLabel}</span>
          </div>
          <button className={cn("grid size-9 place-items-center rounded-xl text-white/65 transition hover:bg-white/10 hover:text-white", !sidebarOpen && "lg:hidden")} aria-label="Keluar" title="Keluar dan ganti periode" onClick={() => void onLogout()}><LogOut size={17} /></button>
        </div>
      </aside>

      <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 outline-none">
        <header className="sticky top-0 z-30 flex min-h-[76px] items-center justify-between gap-4 border-b border-app-border bg-white/95 px-4 shadow-[0_4px_18px_rgba(0,8,20,.035)] backdrop-blur md:px-6 no-print">
          <div className="flex min-w-0 items-center gap-3">
            <button className="hidden size-10 place-items-center rounded-xl border border-app-border bg-white text-app-blue transition hover:border-app-gold hover:bg-app-accent-soft lg:grid" onClick={() => setSidebarOpen((open) => !open)} aria-label={sidebarOpen ? "Perkecil menu samping" : "Perbesar menu samping"} aria-expanded={sidebarOpen}>{sidebarOpen ? <PanelLeftClose size={20} /> : <PanelLeftOpen size={20} />}</button>
            <button className="grid size-10 place-items-center rounded-xl border border-app-border bg-white text-app-blue lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Buka menu" aria-expanded={mobileOpen}><Menu size={21} /></button>
            <div className="min-w-0">
              <span className="block text-[11px] font-semibold text-app-blue">E-Rapor SKB Buol</span>
              <h1 className="truncate font-serif text-[20px] font-semibold tracking-[-0.035em] text-app-ink md:text-[22px]">{titleForView(view)}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              className={cn(
                "hidden items-center gap-2 rounded-xl border px-3 py-2 lg:flex",
                syncState === "error"
                  ? "border-app-danger/20 bg-app-danger/5 text-app-danger"
                  : "border-app-border bg-app-surface-muted/55 text-app-muted",
              )}
              role="status"
              aria-live="polite"
              aria-atomic="true"
              aria-label={`Status sinkronisasi: ${syncLabel}`}
            >
              {syncState === "error" ? (
                <CloudOff size={14} />
              ) : syncState === "loading" || syncState === "saving" ? (
                <RefreshCw size={14} className="animate-spin" />
              ) : (
                <CheckCircle2 size={14} className="text-app-success" />
              )}
              <span className="text-[11px] font-semibold">{syncLabel}</span>
            </div>
            {periodOptions && onPeriodChange ? (
              <div className="hidden items-center gap-2 rounded-xl border border-app-border bg-app-surface-muted/55 px-3 py-2 md:flex">
                <span className="size-2 rounded-full bg-app-success" />
                <div>
                  <label htmlFor="periode-kerja" className="block text-[11px] text-app-muted">Periode kerja</label>
                  <select
                    id="periode-kerja"
                    className="block bg-transparent text-[11.5px] font-semibold text-app-ink focus:outline-none disabled:opacity-45"
                    value={`${academicYear}|${semester}`}
                    disabled={isPeriodLoading}
                    onChange={(event) => {
                      const [nextYear, nextSemester] = event.target.value.split("|");
                      onPeriodChange({ academicYear: nextYear, semester: Number(nextSemester) });
                    }}
                  >
                    {periodOptions.map((option) => (
                      <option key={`${option.academicYear}|${option.semester}`} value={`${option.academicYear}|${option.semester}`}>
                        {option.label ?? `${option.academicYear} · Semester ${option.semester}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="hidden items-center gap-2 rounded-xl border border-app-border bg-app-surface-muted/55 px-3 py-2 md:flex">
                <span className="size-2 rounded-full bg-app-success" />
                <div><small className="block text-[11px] text-app-muted">Periode login</small><strong className="block text-[11.5px] font-semibold text-app-ink">{semester === 1 ? "Ganjil" : "Genap"} {academicYear}</strong></div>
                <LockKeyhole size={13} className="text-app-muted" />
              </div>
            )}
            <Button variant="ghost" size="icon" className="sm:hidden" onClick={() => setHelpOpen(true)} aria-haspopup="dialog" aria-label="Panduan" title="Panduan"><CircleHelp size={18} /></Button>
            <Button variant="ghost" size="sm" className="hidden sm:inline-flex" onClick={() => setHelpOpen(true)} aria-haspopup="dialog">Panduan</Button>
            <div className="grid size-10 place-items-center rounded-xl bg-app-accent text-[11px] font-bold text-app-ink">{initials}</div>
          </div>
        </header>

        <div className="mx-auto w-full max-w-[1500px] px-4 py-5 md:px-6 md:py-7">{children}</div>
      </main>

      {overlay}

      <HelpDialog
        open={helpOpen}
        currentUser={currentUser}
        academicYear={academicYear}
        semester={semester}
        onClose={() => setHelpOpen(false)}
      />

      {toast ? (
        <div
          className={cn(
            "fixed bottom-5 right-5 z-[100] flex max-w-sm items-start gap-3 rounded-xl border bg-white px-4 py-3 text-[12.5px] font-medium shadow-[0_14px_38px_rgba(0,8,20,.12)]",
            toast.tone === "danger" && "border-app-danger/25 text-app-danger",
            toast.tone === "warning" && "border-app-gold/35 text-app-navy",
            toast.tone === "info" && "border-app-blue/20 text-app-blue",
            toast.tone === "success" && "border-app-success/20 text-app-success",
          )}
          role={toast.tone === "danger" ? "alert" : "status"}
          aria-live={toast.tone === "danger" ? "assertive" : "polite"}
          aria-atomic="true"
        >
          <span className="mt-0.5 shrink-0" aria-hidden="true">{toastIcon}</span>
          <span className="min-w-0 flex-1 leading-5">{toast.message}</span>
          {onToastDismiss ? (
            <button
              type="button"
              className="grid size-7 shrink-0 place-items-center rounded-lg text-current/65 transition hover:bg-app-surface-muted hover:text-current"
              aria-label="Tutup notifikasi"
              onClick={onToastDismiss}
            >
              <X size={14} />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}


