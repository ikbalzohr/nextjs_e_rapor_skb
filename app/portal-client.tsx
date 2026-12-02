"use client";

import { GraduationCap } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import EraporClient from "./erapor-client";
import LockedHomeroomModal from "./portal/locked-homeroom-modal";
import LoginStep from "./portal/login-step";
import PasswordChangeModal from "./portal/password-change-modal";
import PeriodStep from "./portal/period-step";
import PortalStory from "./portal/portal-story";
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

export default function PortalClient() {
  const [step, setStep] = useState<"period" | "login">("period");
  const [period, setPeriod] = useState<Period>({ academicYear: "2026/2027", semester: 1 });
  const [availablePeriods, setAvailablePeriods] = useState<PeriodOption[]>([]);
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
        if (payload?.authenticated) setSession({ user: payload.user, period: payload.period });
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
          if (!periods.length || periods.some((item) => item.academicYear === current.academicYear && item.semester === current.semester)) return current;
          const preferred = periods.find((item) => item.academicYear === "2026/2027" && item.semester === 1) ?? periods[0];
          return { academicYear: preferred.academicYear, semester: preferred.semester };
        });
      })
      .catch((periodError) => {
        if (active) setError(periodError instanceof Error ? periodError.message : "Periode E-Rapor belum dapat dimuat.");
      });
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
        const response = await fetch(`/api/auth/accounts?academicYear=${encodeURIComponent(period.academicYear)}&semester=${period.semester}&role=${role}`, { signal: controller.signal });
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
        body: JSON.stringify({ ...period, role, username, password }),
      });
      const payload = await response.json() as {
        user?: SignedInUser;
        period?: Period;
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
      if (payload.mustChangePassword && payload.period) {
        setPasswordChangeNotice({
          name: payload.name ?? accounts.find((account) => account.username === username)?.name ?? "Akun PTK",
          roleLabel: payload.roleLabel ?? ROLE_LABELS[role],
          period: payload.period,
        });
        setPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setPasswordChangeError("");
        return;
      }
      if (!payload.user || !payload.period) throw new Error("Data sesi login belum lengkap.");
      setSession({ user: payload.user, period: payload.period });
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
      const payload = await response.json() as { user?: SignedInUser; period?: Period; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Kata sandi belum berhasil diubah.");
      if (!payload.user || !payload.period) throw new Error("Sesi login belum berhasil dibuat.");
      setSession({ user: payload.user, period: payload.period });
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
    setStep("period");
  };

  const changeRole = (nextRole: AppRole) => {
    setRole(nextRole);
    setUsername("");
    setPassword("");
    setLockedHomeroomNotice(null);
  };

  const changeAcademicYear = (academicYear: string) => {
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

  if (session) return <EraporClient currentUser={session.user} selectedPeriod={session.period} onLogout={logout} />;

  return (
    <main className="min-h-screen bg-app-bg lg:grid lg:grid-cols-[minmax(420px,.92fr)_minmax(560px,1.08fr)]">
      <PortalStory />

      <section className="grid min-h-screen place-items-center bg-app-bg p-4 sm:p-6 lg:p-10">
        {step === "period" ? (
          <PeriodStep
            period={period}
            academicYears={academicYears}
            semestersForYear={semestersForYear}
            onAcademicYearChange={changeAcademicYear}
            onSemesterChange={(semester) => setPeriod((current) => ({ ...current, semester }))}
            onContinue={() => { setError(""); setStep("login"); }}
          />
        ) : (
          <LoginStep
            period={period}
            role={role}
            username={username}
            password={password}
            accounts={accounts}
            loadingAccounts={loadingAccounts}
            submitting={submitting}
            error={error}
            onSubmit={submitLogin}
            onBack={() => { setError(""); setStep("period"); }}
            onRoleChange={changeRole}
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

