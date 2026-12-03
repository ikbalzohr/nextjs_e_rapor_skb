"use client";

import { ArrowLeft, BookOpenCheck, LockKeyhole, LogIn, ShieldCheck, UserRoundCheck } from "lucide-react";
import type { FormEvent } from "react";
import { Button, Card } from "../components/ui/primitives";
import { Field, SelectInput, TextInput } from "../components/ui/controls";
import type { AppRole, LoginAccount, Period } from "./types";

// Tampilan saja, bukan pemilih peran: peran sudah dipilih pada langkah
// sebelumnya ("Masuk sebagai siapa?") dan tidak bisa diganti dari sini.
// Untuk ganti peran, pakai tombol "Ganti peran" / "Ganti periode" (onBack).
const roleInfo: Record<AppRole, { label: string; detail: string; icon: typeof ShieldCheck }> = {
  admin: { label: "Administrator", detail: "Kelola seluruh data master dan pengaturan", icon: ShieldCheck },
  teacher: { label: "Pamong / Tutor", detail: "Isi nilai mapel sesuai penugasan", icon: BookOpenCheck },
  homeroom: { label: "Wali Kelas", detail: "Rekap, catatan, kehadiran dan rapor", icon: UserRoundCheck },
};

type Props = {
  // null untuk admin: admin tidak memilih periode saat login.
  period: Period | null;
  stepLabel?: string;
  role: AppRole;
  username: string;
  password: string;
  accounts: LoginAccount[];
  loadingAccounts: boolean;
  submitting: boolean;
  error: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  onBack: () => void;
  onUsernameChange: (username: string) => void;
  onPasswordChange: (password: string) => void;
};

export default function LoginStep({
  period,
  stepLabel = "LANGKAH 2 DARI 2",
  role,
  username,
  password,
  accounts,
  loadingAccounts,
  submitting,
  error,
  onSubmit,
  onBack,
  onUsernameChange,
  onPasswordChange,
}: Props) {
  const selectedRole = roleInfo[role];
  const RoleIcon = selectedRole.icon;
  return (
    <Card className="w-full max-w-[545px] p-6 shadow-[0_24px_70px_rgba(0,8,20,.11)] sm:p-8">
      <form onSubmit={onSubmit}>
        <div className="mb-6 flex items-center justify-between gap-4">
          <span className="text-[11px] font-bold tracking-[0.12em] text-app-blue">{stepLabel}</span>
          <div className="h-1 w-28 overflow-hidden rounded-full bg-app-surface-muted">
            <div className="h-full w-full rounded-full bg-app-accent" />
          </div>
        </div>

        <button
          type="button"
          className="mb-5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-app-blue hover:text-app-ink"
          onClick={onBack}
        >
          <ArrowLeft size={15} /> {period ? "Ganti periode" : "Ganti peran"}
        </button>

        <div className="mb-6 flex items-start gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-app-accent-soft text-app-navy">
            <LockKeyhole size={22} />
          </span>
          <div>
            <h2 className="font-serif text-[26px] font-semibold tracking-[-0.035em] text-app-ink">Masuk ke E-Rapor</h2>
            <p className="mt-1.5 text-[12.5px] leading-5 text-app-muted">
              {period
                ? `${period.academicYear} | Semester ${period.semester} (${period.semester === 1 ? "Ganjil" : "Genap"})`
                : "Semua periode · Akses administrator tanpa memilih periode"}
            </p>
          </div>
        </div>

        <div className="mb-6 flex items-center gap-3 rounded-xl border border-app-border bg-app-surface-muted px-3 py-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-app-accent-soft text-app-navy">
            <RoleIcon size={18} />
          </span>
          <div className="min-w-0">
            <span className="block text-[10px] font-bold tracking-[0.1em] text-app-muted">MASUK SEBAGAI</span>
            <strong className="block text-[13px] font-semibold text-app-ink">{selectedRole.label}</strong>
            <small className="block text-[11px] leading-4 text-app-muted">{selectedRole.detail}</small>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          <Field label="Nama lengkap PTK">
            <SelectInput
              aria-label="Nama lengkap PTK"
              value={username}
              onChange={(event) => onUsernameChange(event.target.value)}
              required
              disabled={loadingAccounts}
            >
              <option value="">{loadingAccounts ? "Memuat daftar PTK..." : "Pilih nama lengkap"}</option>
              {accounts.map((account) => (
                <option
                  value={account.username}
                  disabled={!account.credentialReady}
                  key={account.username}
                >
                  {account.name}{account.credentialReady ? "" : " - tahun lahir belum diisi"}
                </option>
              ))}
            </SelectInput>
          </Field>

          <Field
            label="Kata sandi"
            hint="Password awal akun PTK adalah 1234 dan wajib diganti saat login pertama."
          >
            <TextInput
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoComplete="current-password"
              value={password}
              onChange={(event) => onPasswordChange(event.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="4 digit"
              required
            />
          </Field>
        </div>

        {error ? (
          <div className="mt-4 rounded-xl border border-app-danger/20 bg-app-danger/5 px-3 py-2.5 text-[12px] leading-5 text-app-danger">
            {error}
          </div>
        ) : null}

        <Button
          variant="primary"
          className="mt-5 w-full"
          type="submit"
          disabled={submitting || loadingAccounts || !username}
        >
          {submitting ? "Memeriksa akun..." : "Masuk ke ruang kerja"} <LogIn size={18} />
        </Button>

        <p className="mt-4 text-center text-[11px] leading-5 text-app-muted">
          {period
            ? "Akun dan peran dikelola oleh administrator berdasarkan SK pembagian tugas pada periode terpilih."
            : "Administrator dapat mengakses seluruh periode tanpa memilih periode saat login."}
        </p>
      </form>
    </Card>
  );
}
