"use client";

import { ArrowLeft, CalendarDays, LogIn } from "lucide-react";
import { Button, Card } from "../components/ui/primitives";
import { Field, SelectInput } from "../components/ui/controls";
import type { Period } from "./types";

type Props = {
  period: Period;
  academicYears: string[];
  semestersForYear: number[];
  onAcademicYearChange: (academicYear: string) => void;
  onSemesterChange: (semester: number) => void;
  onContinue: () => void;
  onBack: () => void;
};

export default function PeriodStep({
  period,
  academicYears,
  semestersForYear,
  onAcademicYearChange,
  onSemesterChange,
  onContinue,
  onBack,
}: Props) {
  return (
    <Card className="w-full max-w-[545px] p-6 shadow-[0_24px_70px_rgba(0,8,20,.11)] sm:p-8">
      <button
        type="button"
        className="mb-5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-app-blue hover:text-app-ink"
        onClick={onBack}
      >
        <ArrowLeft size={15} /> Ganti peran
      </button>

      <div className="mb-7 flex items-center justify-between gap-4">
        <span className="text-[11px] font-bold tracking-[0.12em] text-app-blue">LANGKAH 1 DARI 2</span>
        <div className="h-1 w-28 overflow-hidden rounded-full bg-app-surface-muted">
          <div className="h-full w-1/2 rounded-full bg-app-accent" />
        </div>
      </div>

      <div className="mb-6 flex items-start gap-3">
        <span className="grid size-11 place-items-center rounded-xl bg-app-accent-soft text-app-navy">
          <CalendarDays size={22} />
        </span>
        <div>
          <h2 className="font-serif text-[26px] font-semibold tracking-[-0.035em] text-app-ink">Pilih periode kerja</h2>
          <p className="mt-1.5 text-[12.5px] leading-5 text-app-muted">
            Semua data setelah login akan mengikuti pilihan ini.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tahun ajaran">
          <SelectInput value={period.academicYear} onChange={(event) => onAcademicYearChange(event.target.value)}>
            {academicYears.length
              ? academicYears.map((year) => <option key={year}>{year}</option>)
              : <option>{period.academicYear}</option>}
          </SelectInput>
        </Field>
        <Field label="Semester">
          <SelectInput value={period.semester} onChange={(event) => onSemesterChange(Number(event.target.value))}>
            {(semestersForYear.length ? semestersForYear : [1, 2]).map((semester) => (
              <option value={semester} key={semester}>
                Semester {semester} - {semester === 1 ? "Ganjil" : "Genap"}
              </option>
            ))}
          </SelectInput>
        </Field>
      </div>

      <div className="mt-5 rounded-xl border border-app-accent/55 bg-app-accent-soft px-4 py-3">
        <span className="block text-[11px] font-bold tracking-[0.1em] text-app-blue">PERIODE YANG DIPILIH</span>
        <strong className="mt-1 block text-[13px] font-semibold text-app-navy">
          {period.academicYear} | Semester {period.semester} ({period.semester === 1 ? "Ganjil" : "Genap"})
        </strong>
        <small className="mt-1 block text-[11.5px] text-app-muted">Data periode lain tidak akan tercampur.</small>
      </div>

      <Button variant="primary" className="mt-6 w-full" onClick={onContinue}>
        Lanjut ke login <LogIn size={18} />
      </Button>
    </Card>
  );
}
