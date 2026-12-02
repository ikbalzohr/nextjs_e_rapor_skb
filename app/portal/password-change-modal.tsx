"use client";

import { LockKeyhole } from "lucide-react";
import type { FormEvent } from "react";
import { DialogFrame } from "../components/ui/dialog";
import { Button, Card } from "../components/ui/primitives";
import { Field, TextInput } from "../components/ui/controls";
import type { PasswordChangeNotice } from "./types";

type Props = {
  notice: PasswordChangeNotice | null;
  newPassword: string;
  confirmPassword: string;
  error: string;
  changing: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  onNewPasswordChange: (password: string) => void;
  onConfirmPasswordChange: (password: string) => void;
  onCancel: () => void | Promise<void>;
};

export default function PasswordChangeModal({
  notice,
  newPassword,
  confirmPassword,
  error,
  changing,
  onSubmit,
  onNewPasswordChange,
  onConfirmPasswordChange,
  onCancel,
}: Props) {
  if (!notice) return null;
  return (
    <DialogFrame
      open={Boolean(notice)}
      onClose={() => void onCancel()}
      ariaLabelledBy="password-change-title"
      ariaDescribedBy="password-change-description"
      className="w-[min(92vw,448px)]"
      closeOnEscape={!changing}
    >
      <Card className="w-full p-6 shadow-2xl sm:p-7" aria-busy={changing}>
        <form onSubmit={onSubmit}>
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-app-accent-soft text-app-navy"><LockKeyhole size={26} /></div>
          <span className="mt-4 block text-center text-[11px] font-bold tracking-[0.14em] text-app-blue">LOGIN PERTAMA - WAJIB</span>
          <h2 id="password-change-title" className="mt-2 text-center font-serif text-2xl font-semibold tracking-[-0.035em] text-app-ink">Buat kata sandi baru</h2>
          <p id="password-change-description" className="mt-3 text-center text-[12.5px] leading-5 text-app-muted">Halo <strong>{notice.name}</strong>. Sebelum membuka ruang kerja {notice.roleLabel}, ganti password awal <strong>1234</strong> dengan 4 digit pilihan Anda.</p>
          <div className="mt-5 space-y-4">
            <Field label="Kata sandi baru"><TextInput data-dialog-initial="true" type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} value={newPassword} onChange={(event) => onNewPasswordChange(event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="4 digit baru" required aria-invalid={Boolean(error)} aria-describedby={error ? "password-change-error" : undefined} /></Field>
            <Field label="Ulangi kata sandi"><TextInput type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} value={confirmPassword} onChange={(event) => onConfirmPasswordChange(event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="Ulangi 4 digit" required aria-invalid={Boolean(error)} aria-describedby={error ? "password-change-error" : undefined} /></Field>
          </div>
          {error ? <div id="password-change-error" role="alert" className="mt-4 rounded-xl border border-app-danger/20 bg-app-danger/5 px-3 py-2.5 text-[12px] leading-5 text-app-danger">{error}</div> : null}
          <Button variant="primary" className="mt-5 w-full" type="submit" disabled={changing} aria-busy={changing}>{changing ? "Menyimpan kata sandi..." : "Simpan & masuk ke E-Rapor"}</Button>
          <Button variant="ghost" className="mt-2 w-full" type="button" onClick={() => void onCancel()}>Kembali ke halaman login</Button>
          <small className="mt-3 block text-center text-[11px] leading-5 text-app-muted">Administrator dapat membantu mereset kata sandi melalui Data Master - Pamong/Tutor.</small>
        </form>
      </Card>
    </DialogFrame>
  );
}

