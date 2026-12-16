"use client";

import { useMemo, useRef, useState } from "react";
import {
  Check,
  CircleAlert,
  Download,
  FileSpreadsheet,
  LockKeyhole,
  RefreshCw,
  Upload,
  Users,
} from "lucide-react";
import { planExcelImport, type ExcelImportPlan } from "../grade-import-utils";
import { Badge, Button, Card, EmptyState, cn } from "../../components/ui/primitives";
import { Field, SelectInput } from "../../components/ui/controls";
import { Notice, PageHeader, Stack } from "../../components/ui/surfaces";
import type { AtpObjectiveRecord, Student } from "../types";

export type GradeImportGroupOption = { rombelId: string; label: string };
export type GradeImportSubjectOption = { code: string; name: string };
export type GradeImportObjective = AtpObjectiveRecord & { moduleOrder: number; moduleTitle: string };
export type GradeImportSaveCell = {
  studentId: number;
  objective: GradeImportObjective | null; // null = ASAS
  value: number;
};
export type GradeImportSaveResult = { ok: boolean; savedCount: number; error?: string };

type Props = {
  groups: GradeImportGroupOption[];
  selectedRombelId: string;
  rombelLabel: string;
  onRombelChange: (rombelId: string) => void;
  gradeOptions: string[];
  selectedGrade: string;
  onGradeChange: (grade: string) => void;
  subjectOptions: GradeImportSubjectOption[];
  selectedSubjectCode: string;
  onSubjectChange: (subjectCode: string) => void;
  semesterLabel: "Ganjil" | "Genap";
  subjectName: string;
  students: Student[];
  objectives: GradeImportObjective[];
  scoreFor: (student: Student, objective: GradeImportObjective) => number;
  asasFor: (student: Student) => number;
  savingScores: boolean;
  reportLocked: boolean;
  canInput: boolean;
  scopeNote: string;
  onSaveImported: (cells: GradeImportSaveCell[]) => Promise<GradeImportSaveResult>;
};

type Preview = { scopeKey: string; fileName: string; plan: ExcelImportPlan };

function fileNamePart(value: string) {
  return value.trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "rombel";
}

// Impor nilai Excel satu rombel: unduh format .xlsx terisi peserta dan
// kolom TP + ASAS, isi di Excel, unggah kembali, periksa pratinjau
// ringkas, lalu simpan. Impor tidak menulis langsung ke database;
// simpan memakai aksi nilai/ASAS yang sama dengan Input Nilai per bab.
export default function GradeImportView({
  groups,
  selectedRombelId,
  rombelLabel,
  onRombelChange,
  gradeOptions,
  selectedGrade,
  onGradeChange,
  subjectOptions,
  selectedSubjectCode,
  onSubjectChange,
  semesterLabel,
  subjectName,
  students,
  objectives,
  scoreFor,
  asasFor,
  savingScores,
  reportLocked,
  canInput,
  scopeNote,
  onSaveImported,
}: Props) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<"download" | "import" | "save" | null>(null);
  const [errorNote, setErrorNote] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const scopeKey = `${selectedRombelId}|${selectedGrade}|${selectedSubjectCode}|${semesterLabel}`;
  const activePreview = preview?.scopeKey === scopeKey ? preview : null;
  const plan = activePreview?.plan ?? null;

  const summary = useMemo(() => {
    if (!plan) return null;
    const studentById = new Map(students.map((student) => [student.id, student]));
    let newCount = 0;
    let overwriteCount = 0;
    const invalidCells = plan.cells.filter((cell) => cell.parse.kind === "invalid");
    const validCells = plan.cells.filter((cell) => cell.parse.kind === "value");
    for (const cell of validCells) {
      const student = studentById.get(cell.studentId);
      if (!student || cell.parse.kind !== "value") continue;
      const stored = cell.column < objectives.length
        ? scoreFor(student, objectives[cell.column])
        : asasFor(student);
      if (stored > 0 && stored !== cell.parse.value) overwriteCount += 1;
      else if (stored === 0 && cell.parse.value > 0) newCount += 1;
    }
    return { validCells, invalidCells, newCount, overwriteCount };
  }, [plan, students, objectives, scoreFor, asasFor]);

  const downloadFormat = async () => {
    setBusy("download");
    setErrorNote(null);
    try {
      const { buildGradeExcelTemplate } = await import("../grade-excel");
      const blob = await buildGradeExcelTemplate({
        rombelLabel,
        grade: selectedGrade,
        subjectCode: selectedSubjectCode,
        subjectName,
        semesterLabel,
        students: students.map((student) => ({ nisn: student.nisn, name: student.name })),
        objectives: objectives.map((objective) => ({
          code: objective.code,
          moduleOrder: objective.moduleOrder,
          moduleTitle: objective.moduleTitle,
          description: objective.description,
        })),
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `format-nilai-${fileNamePart(rombelLabel)}-${selectedSubjectCode}-semester-${semesterLabel.toLowerCase()}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setErrorNote("Format Excel gagal dibuat. Coba lagi; bila tetap gagal, kabari administrator.");
    } finally {
      setBusy(null);
    }
  };

  const importFile = async (file: File) => {
    setErrorNote(null);
    setSavedNote(null);
    if (!/\.xlsx$/i.test(file.name)) {
      setErrorNote("File harus berformat .xlsx. Unduh formatnya dari tombol Unduh Format Excel, isi, lalu unggah file itu.");
      return;
    }
    setBusy("import");
    try {
      const { readGradeExcelRows } = await import("../grade-excel");
      const rows = await readGradeExcelRows(file);
      const nextPlan = planExcelImport(
        rows,
        students.map((student) => ({ id: student.id, nisn: student.nisn })),
        objectives.map((objective) => objective.code),
      );
      if (!nextPlan.headerFound) {
        setPreview(null);
        setErrorNote("Kepala kolom NISN tidak ditemukan di file itu. Pakai file hasil Unduh Format Excel dan jangan mengubah baris pertamanya.");
        return;
      }
      setPreview({ scopeKey, fileName: file.name, plan: nextPlan });
    } catch {
      setPreview(null);
      setErrorNote("File Excel tidak dapat dibaca. Pastikan file .xlsx hasil Unduh Format Excel yang sudah diisi, lalu coba lagi.");
    } finally {
      setBusy(null);
    }
  };

  const savePreview = async () => {
    if (!plan || !summary || summary.invalidCells.length) return;
    const cells: GradeImportSaveCell[] = summary.validCells.flatMap((cell) =>
      cell.parse.kind === "value"
        ? [{
            studentId: cell.studentId,
            objective: cell.column < objectives.length ? objectives[cell.column] : null,
            value: cell.parse.value,
          }]
        : []);
    if (!cells.length) return;
    setBusy("save");
    setErrorNote(null);
    try {
      const result = await onSaveImported(cells);
      if (result.ok) {
        setPreview(null);
        setSavedNote(`${result.savedCount} nilai dari file ${activePreview?.fileName ?? ""} berhasil disimpan ke database.`);
      } else {
        setErrorNote(result.error ?? "Nilai hasil impor belum berhasil disimpan.");
      }
    } finally {
      setBusy(null);
    }
  };

  const saveBlocked = !canInput || reportLocked || savingScores || busy !== null
    || !summary || !summary.validCells.length || summary.invalidCells.length > 0;

  return (
    <Stack>
      <PageHeader
        eyebrow="INPUT NILAI MASSAL"
        title="Impor nilai Excel satu rombel"
        description="Unduh format Excel, isi nilainya, unggah kembali, periksa pratinjaunya, lalu simpan."
        actions={(
          <Badge variant={summary?.invalidCells.length ? "danger" : plan ? "warning" : "success"}>
            {busy || savingScores
              ? <RefreshCw size={14} />
              : summary?.invalidCells.length
                ? <CircleAlert size={14} />
                : plan
                  ? <FileSpreadsheet size={14} />
                  : <Check size={14} />}
            {busy === "download"
              ? "Membuat format..."
              : busy === "import"
                ? "Membaca file..."
                : busy === "save" || savingScores
                  ? "Menyimpan..."
                  : summary?.invalidCells.length
                    ? `${summary.invalidCells.length} sel tidak valid`
                    : plan
                      ? "Pratinjau belum disimpan"
                      : "Belum ada file diimpor"}
          </Badge>
        )}
      />

      <Card className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-4">
        <Field label="Rombel">
          <SelectInput value={selectedRombelId} onChange={(event) => onRombelChange(event.target.value)}>
            {!groups.length ? <option value="">Belum ada rombel</option> : null}
            {groups.map((group) => (
              <option key={group.rombelId} value={group.rombelId}>{group.label}</option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Tingkat / Kelas">
          <SelectInput value={selectedGrade} onChange={(event) => onGradeChange(event.target.value)}>
            {gradeOptions.map((item) => <option key={item}>{item}</option>)}
          </SelectInput>
        </Field>
        <Field label="Mata pelajaran">
          <SelectInput value={selectedSubjectCode} onChange={(event) => onSubjectChange(event.target.value)}>
            {!subjectOptions.length ? <option value="">Belum ada mata pelajaran</option> : null}
            {subjectOptions.map((item) => <option value={item.code} key={item.code}>{item.name}</option>)}
          </SelectInput>
        </Field>
        <Field label="Semester - mengikuti periode">
          <SelectInput value={semesterLabel} disabled icon={<LockKeyhole size={14} />}>
            <option>Ganjil</option><option>Genap</option>
          </SelectInput>
        </Field>
      </Card>

      <Notice icon={<FileSpreadsheet size={17} />} title="Alur impor nilai Excel">
        1. Klik <strong>Unduh Format Excel</strong> — file berisi peserta didik rombel ini dan kolom TP sampai ASAS, sel nilainya kosong untuk diisi.
        2. Isi nilai 0–100 di Excel (desimal boleh koma atau titik); sel kosong berarti nilai yang sudah ada tidak diubah.
        3. Klik <strong>Impor Excel</strong> dan unggah file itu; periksa pratinjaunya, lalu simpan.
        Jangan mengubah NISN dan nama kolom pada baris pertama. {scopeNote}
      </Notice>

      {reportLocked ? (
        <Notice icon={<LockKeyhole size={17} />} tone="gold" title="Periode rapor terkunci">
          Nilai dapat dilihat, tetapi tidak dapat diubah sampai administrator membuka kunci.
        </Notice>
      ) : null}
      {errorNote ? (
        <Notice icon={<CircleAlert size={17} />} tone="gold" title="Impor belum bisa dilanjutkan">
          {errorNote}
        </Notice>
      ) : null}
      {savedNote ? (
        <Notice icon={<Check size={17} />} title="Nilai tersimpan">
          {savedNote}
        </Notice>
      ) : null}

      {!canInput ? (
        <EmptyState
          icon={<LockKeyhole size={22} />}
          title="Di luar lingkup input akun ini"
          description="Pilih rombel dan mata pelajaran yang termasuk penugasan atau rombel binaan akun ini."
          className="m-5"
        />
      ) : !students.length ? (
        <EmptyState
          icon={<Users size={22} />}
          title="Belum ada peserta didik pada rombel dan kelas ini"
          description="Peserta didik yang belum ditetapkan rombelnya tidak ikut format impor; tetapkan rombelnya melalui Data Master terlebih dahulu."
          className="m-5"
        />
      ) : (
        <Card className="p-5 md:p-6">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="font-serif text-lg font-semibold tracking-[-0.025em] text-app-ink">{subjectName}</h3>
              <p className="mt-1 text-[12px] text-app-muted">
                {rombelLabel} · Kelas {selectedGrade} · Semester {semesterLabel} · {objectives.length} TP + ASAS · {students.length} peserta didik
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => void downloadFormat()} disabled={busy !== null || savingScores}>
                <Download size={16} /> Unduh Format Excel
              </Button>
              <Button
                variant="primary"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy !== null || savingScores || reportLocked}
              >
                <Upload size={16} /> Impor Excel
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void importFile(file);
                }}
              />
            </div>
          </div>

          {plan && summary ? (
            <div className="mt-5 rounded-2xl border border-app-border bg-app-surface-muted/40 p-4">
              <h4 className="text-[13px] font-semibold text-app-ink">
                Pratinjau impor — {activePreview?.fileName}
              </h4>
              <ul className="mt-2 grid gap-1 text-[12.5px] leading-5 text-app-muted">
                <li>
                  {plan.matchedStudentIds.length} dari {students.length} peserta didik cocok;
                  {" "}{summary.validCells.length} nilai akan disimpan
                  {" "}({summary.newCount} nilai baru, {summary.overwriteCount} menimpa nilai lama);
                  {" "}{plan.emptyCells} sel kosong tidak diubah.
                </li>
                {plan.unknownNisn.length ? (
                  <li className="text-app-danger">
                    {plan.unknownNisn.length} baris NISN tidak ditemukan di rombel ini dan dilewati:{" "}
                    {plan.unknownNisn.slice(0, 5).join(", ")}{plan.unknownNisn.length > 5 ? ", …" : ""}
                  </li>
                ) : null}
                {plan.unknownColumns.length ? (
                  <li className="text-app-danger">
                    {plan.unknownColumns.length} kolom tidak dikenal dan dilewati:{" "}
                    {plan.unknownColumns.slice(0, 5).join(", ")}{plan.unknownColumns.length > 5 ? ", …" : ""}
                  </li>
                ) : null}
                {summary.invalidCells.length ? (
                  <li className="text-app-danger">
                    {summary.invalidCells.length} sel tidak valid (harus angka 0–100), contoh:{" "}
                    {summary.invalidCells.slice(0, 5)
                      .map((cell) => `NISN ${cell.nisn} kolom ${cell.columnLabel} berisi “${cell.raw}”`)
                      .join("; ")}
                    {summary.invalidCells.length > 5 ? "; …" : ""}.
                    {" "}<strong>Simpan terhalang</strong> — perbaiki file-nya lalu unggah ulang lewat Impor Excel.
                  </li>
                ) : null}
              </ul>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button variant="primary" onClick={() => void savePreview()} disabled={saveBlocked}>
                  {busy === "save" || savingScores ? <RefreshCw size={16} /> : <Check size={16} />}
                  {busy === "save" || savingScores
                    ? "Menyimpan nilai..."
                    : `Simpan Nilai (${summary.validCells.length})`}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setPreview(null)}
                  disabled={busy !== null || savingScores}
                  className={cn(!summary.validCells.length && "hidden")}
                >
                  Batalkan pratinjau
                </Button>
                {summary.invalidCells.length ? (
                  <span className="text-[12px] font-medium text-app-danger">
                    Perbaiki sel tidak valid di file, lalu impor ulang.
                  </span>
                ) : null}
              </div>
            </div>
          ) : (
            <p className="mt-5 text-[12.5px] leading-5 text-app-muted">
              Belum ada file diimpor untuk rombel, kelas, dan mata pelajaran ini.
              Unduh formatnya, isi di Excel, lalu impor untuk melihat pratinjau sebelum menyimpan.
            </p>
          )}
        </Card>
      )}
    </Stack>
  );
}
