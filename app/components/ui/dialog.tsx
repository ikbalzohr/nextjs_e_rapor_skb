"use client";

import { AlertTriangle, Info, X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button, cn } from "./primitives";

type DialogFrameProps = {
  open: boolean;
  onClose: () => void;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  children: ReactNode;
  className?: string;
  closeOnEscape?: boolean;
};

export function DialogFrame({
  open,
  onClose,
  ariaLabelledBy,
  ariaDescribedBy,
  children,
  className,
  closeOnEscape = true,
}: DialogFrameProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;

    previousFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

    if (!dialog.open) dialog.showModal();

    const frame = window.requestAnimationFrame(() => {
      const preferred = dialog.querySelector<HTMLElement>("[data-dialog-initial='true']");
      const fallback = dialog.querySelector<HTMLElement>(
        "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
      );
      (preferred ?? fallback ?? dialog).focus();
    });

    return () => {
      window.cancelAnimationFrame(frame);
      if (dialog.open) dialog.close();
      window.requestAnimationFrame(() => previousFocusRef.current?.focus());
    };
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      className={cn(
        "m-auto w-[min(94vw,720px)] max-w-none overflow-visible border-0 bg-transparent p-0 text-app-ink outline-none",
        "backdrop:bg-app-ink/55 backdrop:backdrop-blur-sm",
        className,
      )}
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      onCancel={(event) => {
        if (!closeOnEscape) {
          event.preventDefault();
          return;
        }
        event.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "warning" | "default";
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
};

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Lanjutkan",
  cancelLabel = "Batal",
  tone = "default",
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const isDanger = tone === "danger";
  const isWarning = tone === "warning";

  return (
    <DialogFrame
      open={open}
      onClose={() => {
        if (!busy) onCancel();
      }}
      ariaLabelledBy={titleId}
      ariaDescribedBy={descriptionId}
      className="w-[min(92vw,470px)]"
      closeOnEscape={!busy}
    >
      <section
        className="overflow-hidden rounded-2xl border border-app-border bg-white shadow-[0_24px_80px_rgba(0,8,20,.24)]"
        aria-busy={busy}
      >
        <div className="flex items-start gap-4 p-5 sm:p-6">
          <div
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-2xl",
              isDanger
                ? "bg-app-danger/10 text-app-danger"
                : isWarning
                  ? "bg-app-accent-soft text-app-navy"
                  : "bg-app-blue/10 text-app-blue",
            )}
          >
            {isDanger || isWarning ? <AlertTriangle size={22} /> : <Info size={22} />}
          </div>

          <div className="min-w-0 flex-1">
            <span className="text-[11px] font-bold tracking-[0.12em] text-app-blue">
              KONFIRMASI TINDAKAN
            </span>
            <h2
              id={titleId}
              className="mt-1.5 font-serif text-xl font-semibold tracking-[-0.03em] text-app-ink"
            >
              {title}
            </h2>
            <p id={descriptionId} className="mt-2 text-[13px] leading-6 text-app-muted">
              {description}
            </p>
          </div>

          <button
            type="button"
            className="grid size-9 shrink-0 place-items-center rounded-xl text-app-muted transition hover:bg-app-surface-muted hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent"
            aria-label="Tutup dialog konfirmasi"
            onClick={onCancel}
            disabled={busy}
          >
            <X size={18} />
          </button>
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-app-border bg-app-surface-muted/35 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <Button
            data-dialog-initial="true"
            onClick={onCancel}
            disabled={busy}
            className="sm:min-w-24"
          >
            {cancelLabel}
          </Button>
          <Button
            variant={isDanger ? "danger" : "primary"}
            onClick={() => void onConfirm()}
            disabled={busy}
            aria-busy={busy}
            className="sm:min-w-32"
          >
            {busy ? "Memproses..." : confirmLabel}
          </Button>
        </footer>
      </section>
    </DialogFrame>
  );
}

type UnsavedChangesDialogProps = {
  open: boolean;
  count: number;
  busy?: boolean;
  onCancel: () => void;
  onDiscard: () => void;
  onSave: () => void | Promise<void>;
};

export function UnsavedChangesDialog({
  open,
  count,
  busy = false,
  onCancel,
  onDiscard,
  onSave,
}: UnsavedChangesDialogProps) {
  const titleId = useId();
  const descriptionId = useId();

  return (
    <DialogFrame
      open={open}
      onClose={() => {
        if (!busy) onCancel();
      }}
      ariaLabelledBy={titleId}
      ariaDescribedBy={descriptionId}
      className="w-[min(92vw,520px)]"
      closeOnEscape={!busy}
    >
      <section className="overflow-hidden rounded-2xl border border-app-border bg-white shadow-[0_24px_80px_rgba(0,8,20,.24)]" aria-busy={busy}>
        <div className="flex items-start gap-4 p-5 sm:p-6">
          <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-app-accent-soft text-app-navy">
            <AlertTriangle size={22} />
          </div>
          <div className="min-w-0 flex-1">
            <span className="text-[11px] font-bold tracking-[0.12em] text-app-blue">PERUBAHAN BELUM DISIMPAN</span>
            <h2 id={titleId} className="mt-1.5 font-serif text-xl font-semibold tracking-[-0.03em] text-app-ink">
              Simpan nilai sebelum berpindah?
            </h2>
            <p id={descriptionId} className="mt-2 text-[13px] leading-6 text-app-muted">
              Ada {count} perubahan nilai pada ruang lingkup saat ini. Simpan perubahan, buang perubahan, atau batalkan perpindahan.
            </p>
          </div>
          <button
            type="button"
            className="grid size-9 shrink-0 place-items-center rounded-xl text-app-muted transition hover:bg-app-surface-muted hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent"
            aria-label="Tutup dialog perubahan nilai"
            onClick={onCancel}
            disabled={busy}
          >
            <X size={18} />
          </button>
        </div>
        <footer className="flex flex-col-reverse gap-2 border-t border-app-border bg-app-surface-muted/35 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <Button data-dialog-initial="true" onClick={onCancel} disabled={busy}>Batal pindah</Button>
          <Button variant="danger" onClick={onDiscard} disabled={busy}>Buang perubahan</Button>
          <Button variant="primary" onClick={() => void onSave()} disabled={busy} aria-busy={busy}>
            {busy ? "Menyimpan..." : "Simpan & lanjut"}
          </Button>
        </footer>
      </section>
    </DialogFrame>
  );
}
