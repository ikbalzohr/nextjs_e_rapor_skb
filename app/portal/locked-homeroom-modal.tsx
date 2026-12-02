"use client";

import { LockKeyhole, X } from "lucide-react";
import { DialogFrame } from "../components/ui/dialog";
import { Button, Card } from "../components/ui/primitives";
import type { LockedHomeroomNotice } from "./types";

type Props = {
  notice: LockedHomeroomNotice | null;
  onClose: () => void;
  onUseTeacherAccess: () => void;
};

export default function LockedHomeroomModal({ notice, onClose, onUseTeacherAccess }: Props) {
  if (!notice) return null;
  return (
    <DialogFrame
      open={Boolean(notice)}
      onClose={onClose}
      ariaLabelledBy="access-offer-title"
      ariaDescribedBy="access-offer-description"
      className="w-[min(92vw,448px)]"
    >
      <Card className="relative w-full p-6 text-center shadow-2xl sm:p-7">
        <button type="button" className="absolute right-4 top-4 grid size-9 place-items-center rounded-xl text-app-muted transition hover:bg-app-surface-muted hover:text-app-ink" aria-label="Tutup pemberitahuan" onClick={onClose}><X size={18} /></button>
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-app-accent-soft text-app-navy"><LockKeyhole size={26} /></div>
        <span className="mt-4 block text-[11px] font-bold tracking-[0.14em] text-app-blue">AKSES WALI KELAS DIKUNCI</span>
        <h2 id="access-offer-title" className="mt-2 font-serif text-2xl font-semibold tracking-[-0.035em] text-app-ink">Akses Wali Kelas belum dibuka</h2>
        <p className="mt-3 text-[13px] font-semibold text-app-ink">{notice.name}</p>
        <p id="access-offer-description" className="mt-2 text-[12.5px] leading-5 text-app-muted">Akses Wali Kelas belum dibuka oleh Administrator. Silakan hubungi Administrator E-Rapor SKB Buol.</p>
        <Button data-dialog-initial="true" className="mt-5 w-full" onClick={onUseTeacherAccess}>Gunakan akses Pamong/Tutor</Button>
      </Card>
    </DialogFrame>
  );
}

