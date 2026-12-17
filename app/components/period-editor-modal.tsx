"use client";

import { Check, X } from "lucide-react";
import { DialogFrame } from "./ui/dialog";
import { Button, Card } from "./ui/primitives";
import { Field, SelectInput } from "./ui/controls";
import { startYearOptions, validateNewPeriod } from "../erapor/period-utils";
import type { PeriodRecord } from "../erapor/types";

// Formulir Tambah Periode (tahun ajaran + semester baru). Periode baru
// tidak merebut status aktif; struktur dan peserta bisa disalin dari
// periode yang sudah ada supaya tidak perlu mengisi ulang dari nol.
export type PeriodEditorState = {
  startYear: string;
  semester: number;
  sourcePeriodId: string;
  copyStructure: boolean;
  copyStudents: boolean;
};

type Props = {
  editor: PeriodEditorState | null;
  periods: PeriodRecord[];
  saving: boolean;
  onClose: () => void;
  onFieldChange: (field: keyof PeriodEditorState, value: string | number | boolean) => void;
  onSave: () => void | Promise<void>;
};

export default function PeriodEditorModal({
  editor,
  periods,
  saving,
  onClose,
  onFieldChange,
  onSave,
}: Props) {
  if (!editor) return null;

  const startYear = Number(editor.startYear);
  const validation = validateNewPeriod({
    startYear,
    semester: editor.semester,
    existing: periods,
  });
  const preview = Number.isInteger(startYear) && editor.startYear.length === 4
    ? `${startYear}/${startYear + 1} · Semester ${editor.semester} (${editor.semester === 1 ? "Ganjil" : "Genap"})`
    : "";

  return (
    <DialogFrame
      open={Boolean(editor)}
      onClose={onClose}
      ariaLabelledBy="period-editor-title"
      className="w-[min(94vw,560px)]"
    >
      <Card className="max-h-[90vh] w-full overflow-hidden shadow-2xl" aria-busy={saving}>
        <header className="flex items-start justify-between gap-4 border-b border-app-border px-5 py-4 md:px-6">
          <div>
            <span className="text-[11px] font-bold tracking-[0.12em] text-app-blue">DATA MASTER - PERIODE</span>
            <h3 id="period-editor-title" className="mt-1 font-serif text-xl font-semibold tracking-[-0.03em] text-app-ink">Tambah Periode</h3>
            {preview ? <span className="mt-1 block text-[11.5px] text-app-muted">{preview}</span> : null}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Tutup"><X size={18} /></Button>
        </header>

        <div className="grid max-h-[calc(90vh-150px)] gap-4 overflow-y-auto p-5 md:grid-cols-2 md:p-6">
          <Field
            label="Tahun ajaran"
            hint="Pilih tahun ajaran; periode berikutnya yang belum ada menjadi pilihan awal."
          >
            <SelectInput
              value={editor.startYear}
              onChange={(event) => onFieldChange("startYear", event.target.value)}
              aria-invalid={!validation.ok}
            >
              {startYearOptions(periods).map((year) => (
                <option key={year} value={year}>{year}/{year + 1}</option>
              ))}
            </SelectInput>
          </Field>
          <Field label="Semester">
            <SelectInput
              value={editor.semester}
              onChange={(event) => onFieldChange("semester", Number(event.target.value))}
            >
              <option value={1}>1 (Ganjil)</option>
              <option value={2}>2 (Genap)</option>
            </SelectInput>
          </Field>
          <Field label="Salin dari periode" className="md:col-span-2">
            <SelectInput
              value={editor.sourcePeriodId}
              onChange={(event) => onFieldChange("sourcePeriodId", event.target.value)}
            >
              {periods.map((period) => (
                <option value={period.periodId} key={period.periodId}>
                  {period.label}{period.isActive ? " (aktif)" : ""}
                </option>
              ))}
            </SelectInput>
          </Field>

          <label className="flex items-start gap-3 rounded-xl border border-app-border px-4 py-3 md:col-span-2">
            <input
              type="checkbox"
              className="mt-0.5 size-4 shrink-0 accent-app-blue"
              checked={editor.copyStructure}
              onChange={(event) => onFieldChange("copyStructure", event.target.checked)}
            />
            <span>
              <strong className="block text-[13px] text-app-ink">Salin struktur periode</strong>
              <small className="mt-0.5 block text-[11.5px] leading-5 text-app-muted">
                Mata pelajaran aktif, rombel, peran pamong/tutor, penugasan, wali kelas, dan pengaturan satuan disalin dari periode sumber.
              </small>
            </span>
          </label>

          <label className="flex items-start gap-3 rounded-xl border border-app-border px-4 py-3 md:col-span-2">
            <input
              type="checkbox"
              className="mt-0.5 size-4 shrink-0 accent-app-blue"
              checked={editor.copyStudents}
              onChange={(event) => onFieldChange("copyStudents", event.target.checked)}
            />
            <span>
              <strong className="block text-[13px] text-app-ink">Salin peserta didik terdaftar</strong>
              <small className="mt-0.5 block text-[11.5px] leading-5 text-app-muted">
                Peserta disalin apa adanya (kelas, fase, dan rombel sama) tanpa nilai dan kehadiran. Kelasnya bisa diubah sesudah periode dibuat.
              </small>
            </span>
          </label>

          {!validation.ok ? (
            <div className="rounded-xl border border-app-danger/20 bg-app-danger/5 px-4 py-3 text-[11.5px] leading-5 text-app-danger md:col-span-2">
              {validation.error}
            </div>
          ) : (
            <p className="text-[11.5px] leading-5 text-app-muted md:col-span-2">
              Periode baru tidak langsung menjadi periode aktif. Periode aktif (bawaan login) hanya berubah lewat tombol &ldquo;Jadikan aktif&rdquo; di tab Periode.
            </p>
          )}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-app-border px-5 py-4 md:px-6">
          <Button onClick={onClose}>Batal</Button>
          <Button
            variant="primary"
            onClick={() => void onSave()}
            disabled={saving || !validation.ok}
            aria-busy={saving}
          >
            <Check size={16} /> {saving ? "Menyimpan..." : "Simpan data"}
          </Button>
        </footer>
      </Card>
    </DialogFrame>
  );
}
