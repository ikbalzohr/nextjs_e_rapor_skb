"use client";

import { BookOpenCheck, GraduationCap, ShieldCheck, UserRoundCheck } from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import EraporClient from "./erapor-client";
import LockedHomeroomModal from "./portal/locked-homeroom-modal";
import LoginStep from "./portal/login-step";
import PasswordChangeModal from "./portal/password-change-modal";
import PeriodStep from "./portal/period-step";
import PortalStory from "./portal/portal-story";
import { Card, cn } from "./components/ui/primitives";
import {
  ROLE_LABELS,
  type AppRole,
  type LoginAccount,
  type LockedHomeroomNotice,
  type PasswordChangeNotice,
  type Period,
  type PeriodOption,
  type SessionState,
  type SignedInUser,
} from "./portal/types";

const roleOptions = [
  { id: "admin" as const, label: "Administrator", detail: "Kelola seluruh data master dan pengaturan", icon: ShieldCheck },
  { id: "teacher" as const, label: "Pamong / Tutor", detail: "Isi nilai mapel sesuai penugasan", icon: BookOpenCheck },
  { id: "homeroom" as const, label: "Wali Kelas", detail: "Rekap, catatan, kehadiran dan rapor", icon: UserRoundCheck },
];

function preferredPeriod(periods: PeriodOption[]): Period | null {
  if (!periods.length) return null;
  // Periode bawaan login adalah periode aktif (kolom periode.aktif, diatur
  // admin di Data Master tab Periode). Cadangan lama 2026/2027 Semester 1
  // hanya dipakai bila belum ada periode yang ditandai aktif.
  return periods.find((item) => item.isActive)
    ?? periods.find((item) => item.academicYear === "2026/2027" && item.semester === 1)
    ?? periods[0];
}

export default function PortalClient() {
  // Alur login: pilih peran dulu. Admin langsung ke login tanpa memilih
  // periode; teacher / wali kelas tetap memilih periode dulu.
  const [step, setStep] = useState<"role" | "period" | "login">("role");
  const [period, setPeriod] = useState<Period>({ academicYear: "2026/2027", semester: 1 });
  // Pilihan periode awal mengikuti periode aktif begitu daftar periode
  // termuat, kecuali pengguna sudah menggantinya sendiri.
  const periodTouchedRef = useRef(false);
  const [availablePeriods, setAvailablePeriods] = useState<PeriodOption[]>([]);
  const [periodsLoaded, setPeriodsLoaded] = useState(false);
  const [role, setRole] = useState<AppRole>("admin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [accounts, setAccounts] = useState<LoginAccount[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [session, setSession] = useState<SessionState | null>(null);
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [lockedHomeroomNotice, setLockedHomeroomNotice] = useState<LockedHomeroomNotice | null>(null);
  const [passwordChangeNotice, setPasswordChangeNotice] = useState<PasswordChangeNotice | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordChangeError, setPasswordChangeError] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    fetch("/api/auth/session")
      .then(async (response) => response.ok ? response.json() : null)
      .then((payload) => {
        if (payload?.authenticated) setSession({ user: payload.user, period: payload.period ?? null });
      })
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/periods", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json() as { periods?: PeriodOption[]; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Periode E-Rapor belum dapat dimuat.");
        return payload.periods ?? [];
      })
      .then((periods) => {
        if (!active) return;
        setAvailablePeriods(periods);
        setPeriod((current) => {
          if (!periods.length) return current;
          const preferred = preferredPeriod(periods) ?? periods[0];
          if (!periodTouchedRef.current) {
            return { academicYear: preferred.academicYear, semester: preferred.semester };
          }
          if (periods.some((item) => item.academicYear === current.academicYear && item.semester === current.semester)) return current;
          return { academicYear: preferred.academicYear, semester: preferred.semester };
        });
      })
      .catch((periodError) => {
        if (active) setError(periodError instanceof Error ? periodError.message : "Periode E-Rapor belum dapat dimuat.");
      })
      .finally(() => { if (active) setPeriodsLoaded(true); });
    return () => { active = false; };
  }, []);

  const academicYears = useMemo(
    () => [...new Set(availablePeriods.map((item) => item.academicYear))],
    [availablePeriods],
  );
  const semestersForYear = useMemo(
    () => availablePeriods.filter((item) => item.academicYear === period.academicYear).map((item) => item.semester),
    [availablePeriods, period.academicYear],
  );

  useEffect(() => {
    if (step !== "login" || session) return;
    const controller = new AbortController();
    let active = true;
    async function loadAccounts() {
      setLoadingAccounts(true);
      setError("");
      try {
        // Admin tidak membutuhkan periode: daftar akun admin diambil dari
        // seluruh periode. Teacher / wali kelas tetap per periode.
        const query = role === "admin"
          ? `role=${role}`
          : `academicYear=${encodeURIComponent(period.academicYear)}&semester=${period.semester}&role=${role}`;
        const response = await fetch(`/api/auth/accounts?${query}`, { signal: controller.signal });
        const payload = await response.json() as { accounts?: LoginAccount[]; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Daftar akun belum dapat dimuat.");
        const nextAccounts = payload.accounts ?? [];
        if (!active) return;
        setAccounts(nextAccounts);
        setUsername((current) => nextAccounts.some((item) => item.username === current && item.credentialReady)
          ? current
          : nextAccounts.find((item) => item.credentialReady)?.username ?? "");
      } catch (accountError) {
        if (!active || (accountError instanceof DOMException && accountError.name === "AbortError")) return;
        setAccounts([]);
        setUsername("");
        setError(accountError instanceof Error ? accountError.message : "Daftar akun belum dapat dimuat.");
      } finally {
        if (active) setLoadingAccounts(false);
      }
    }
    void loadAccounts();
    return () => { active = false; controller.abort(); };
  }, [period.academicYear, period.semester, role, session, step]);

  const submitLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(role === "admin"
          ? { role, username, password }
          : { ...period, role, username, password }),
      });
      const payload = await response.json() as {
        user?: SignedInUser;
        period?: Period | null;
        error?: string;
        code?: string;
        mustChangePassword?: boolean;
        name?: string;
        roleLabel?: string;
      };
      if (!response.ok) {
        if (payload.code === "HOMEROOM_ACCESS_LOCKED") {
          setLockedHomeroomNotice({
            name: accounts.find((account) => account.username === username)?.name ?? "Akun wali kelas",
          });
          return;
        }
        throw new Error(payload.error ?? "Login belum berhasil.");
      }
      if (payload.mustChangePassword) {
        setPasswordChangeNotice({
          name: payload.name ?? accounts.find((account) => account.username === username)?.name ?? "Akun PTK",
          roleLabel: payload.roleLabel ?? ROLE_LABELS[role],
          period: payload.period ?? null,
        });
        setPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setPasswordChangeError("");
        return;
      }
      if (!payload.user || payload.period === undefined) throw new Error("Data sesi login belum lengkap.");
      setSession({ user: payload.user, period: payload.period ?? null });
      setPassword("");
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "Login belum berhasil.");
    } finally {
      setSubmitting(false);
    }
  };

  const submitPasswordChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordChangeError("");
    if (!/^\d{4}$/.test(newPassword)) {
      setPasswordChangeError("Kata sandi baru harus terdiri dari tepat 4 digit.");
      return;
    }
    if (newPassword === "1234") {
      setPasswordChangeError("Kata sandi baru tidak boleh sama dengan kata sandi awal 1234.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordChangeError("Konfirmasi kata sandi belum sama.");
      return;
    }
    setChangingPassword(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });
      const payload = await response.json() as { user?: SignedInUser; period?: Period | null; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Kata sandi belum berhasil diubah.");
      if (!payload.user || payload.period === undefined) throw new Error("Sesi login belum berhasil dibuat.");
      setSession({ user: payload.user, period: payload.period ?? null });
      setPasswordChangeNotice(null);
      setNewPassword("");
      setConfirmPassword("");
    } catch (changeError) {
      setPasswordChangeError(changeError instanceof Error ? changeError.message : "Kata sandi belum berhasil diubah.");
    } finally {
      setChangingPassword(false);
    }
  };

  const cancelPasswordChange = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setPasswordChangeNotice(null);
    setNewPassword("");
    setConfirmPassword("");
    setPasswordChangeError("");
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setSession(null);
    setUsername("");
    setPassword("");
    setError("");
    setStep("role");
  };

  const changeRole = (nextRole: AppRole) => {
    setRole(nextRole);
    setUsername("");
    setPassword("");
    setLockedHomeroomNotice(null);
    // Teacher / wali kelas wajib memilih periode; admin langsung login.
    if (nextRole !== "admin") setStep("period");
  };

  const selectRole = (nextRole: AppRole) => {
    changeRole(nextRole);
    if (nextRole === "admin") {
      setError("");
      setStep("login");
    }
  };

  const changeAcademicYear = (academicYear: string) => {
    periodTouchedRef.current = true;
    const semester = availablePeriods.find((item) => item.academicYear === academicYear)?.semester ?? 1;
    setPeriod({ academicYear, semester });
  };

  if (checking) {
    return (
      <main className="grid min-h-screen place-items-center bg-app-bg p-6">
        <div className="text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-app-accent text-app-ink shadow-[0_12px_28px_rgba(255,214,10,.18)]">
            <GraduationCap size={30} />
          </div>
          <strong className="mt-4 block font-serif text-lg font-semibold text-app-ink">
            Menyiapkan E-Rapor SKB Buol...
          </strong>
          <span className="mt-1 block text-[12px] text-app-muted">Memuat sesi dan periode kerja</span>
        </div>
      </main>
    );
  }

  // Periode kerja: teacher / wali kelas memakai periode sesi. Admin memakai
  // periode sesi lama bila ada, jika tidak memakai periode aktif terbaru
  // sebagai periode kerja awal (bisa diganti di dalam dashboard). Bila daftar
  // periode gagal dimuat, pakai periode default supaya admin tidak terjebak
  // di layar pemuatan; server tetap memvalidasi periode saat memuat data.
  const workingPeriod = session?.period ?? (session?.user.role === "admin"
    ? (preferredPeriod(availablePeriods) ?? (periodsLoaded ? period : null))
    : null);

  if (session) {
    if (!workingPeriod) {
      return (
        <main className="grid min-h-screen place-items-center bg-app-bg p-6">
          <div className="text-center">
            <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-app-accent text-app-ink shadow-[0_12px_28px_rgba(255,214,10,.18)]">
              <GraduationCap size={30} />
            </div>
            <strong className="mt-4 block font-serif text-lg font-semibold text-app-ink">
              Menyiapkan E-Rapor SKB Buol...
            </strong>
            <span className="mt-1 block text-[12px] text-app-muted">Memuat sesi dan periode kerja</span>
          </div>
        </main>
      );
    }
    return <EraporClient currentUser={session.user} selectedPeriod={workingPeriod} availablePeriods={availablePeriods} onLogout={logout} />;
  }

  return (
    <main className="min-h-screen bg-app-bg lg:grid lg:grid-cols-[minmax(420px,.92fr)_minmax(560px,1.08fr)]">
      <PortalStory />

      <section className="grid min-h-screen place-items-center bg-app-bg p-4 sm:p-6 lg:p-10">
        {step === "role" ? (
          <Card className="w-full max-w-[545px] p-6 shadow-[0_24px_70px_rgba(0,8,20,.11)] sm:p-8">
            <div className="mb-6 flex items-start gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-app-accent-soft text-app-navy">
                <GraduationCap size={22} />
              </span>
              <div>
                <h2 className="font-serif text-[26px] font-semibold tracking-[-0.035em] text-app-ink">Masuk sebagai siapa?</h2>
                <p className="mt-1.5 text-[12.5px] leading-5 text-app-muted">
                  Administrator tidak perlu memilih periode. Pamong / Tutor dan Wali Kelas memilih periode kerja sebelum login.
                </p>
              </div>
            </div>
            <div className="grid gap-2">
              {roleOptions.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    type="button"
                    className={cn(
                      "rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent",
                      "border-app-border bg-white hover:border-app-gold",
                    )}
                    onClick={() => selectRole(item.id)}
                    key={item.id}
                  >
                    <Icon className="text-app-muted" size={18} />
                    <strong className="mt-2 block text-[13px] font-semibold text-app-ink">{item.label}</strong>
                    <small className="mt-1 block text-[11px] leading-4 text-app-muted">{item.detail}</small>
                  </button>
                );
              })}
            </div>
            {error ? (
              <div className="mt-4 rounded-xl border border-app-danger/20 bg-app-danger/5 px-3 py-2.5 text-[12px] leading-5 text-app-danger">
                {error}
              </div>
            ) : null}
          </Card>
        ) : step === "period" ? (
          <PeriodStep
            period={period}
            academicYears={academicYears}
            semestersForYear={semestersForYear}
            onAcademicYearChange={changeAcademicYear}
            onSemesterChange={(semester) => { periodTouchedRef.current = true; setPeriod((current) => ({ ...current, semester })); }}
            onContinue={() => { setError(""); setStep("login"); }}
            onBack={() => { setError(""); setStep("role"); }}
          />
        ) : (
          <LoginStep
            period={role === "admin" ? null : period}
            stepLabel={role === "admin" ? "LANGKAH 1 DARI 1" : "LANGKAH 2 DARI 2"}
            role={role}
            username={username}
            password={password}
            accounts={accounts}
            loadingAccounts={loadingAccounts}
            submitting={submitting}
            error={error}
            onSubmit={submitLogin}
            onBack={() => { setError(""); setStep(role === "admin" ? "role" : "period"); }}
            onUsernameChange={setUsername}
            onPasswordChange={setPassword}
          />
        )}
      </section>

      <LockedHomeroomModal
        notice={lockedHomeroomNotice}
        onClose={() => setLockedHomeroomNotice(null)}
        onUseTeacherAccess={() => changeRole("teacher")}
      />

      <PasswordChangeModal
        notice={passwordChangeNotice}
        newPassword={newPassword}
        confirmPassword={confirmPassword}
        error={passwordChangeError}
        changing={changingPassword}
        onSubmit={submitPasswordChange}
        onNewPasswordChange={setNewPassword}
        onConfirmPasswordChange={setConfirmPassword}
        onCancel={cancelPasswordChange}
      />
    </main>
  );
}
