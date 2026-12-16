"use client";

import { useMemo, useRef, useState } from "react";
import {
  Check,
  CircleAlert,
  ClipboardPaste,
  LockKeyhole,
  RefreshCw,
  Table2,
  Users,
} from "lucide-react";
import { finalScore as computeFinalScore } from "../description";
import { parsePastedGrid, parseScoreCell, planPaste } from "../grade-grid-utils";
import { SCORE_MASTERY_THRESHOLD } from "../static-data";
import { Badge, Button, Card, EmptyState, cn } from "../../components/ui/primitives";
import { Field, SelectInput } from "../../components/ui/controls";
import { Notice, PageHeader, Stack } from "../../components/ui/surfaces";
import { DataTable, TableShell } from "../../components/ui/table";
import type { AtpObjectiveRecord, Student } from "../types";

export type GradeGridGroupOption = { rombelId: string; label: string };
export type GradeGridSubjectOption = { code: string; name: string };
export type GradeGridObjective = AtpObjectiveRecord & { moduleOrder: number; moduleTitle: string };

type Props = {
  groups: GradeGridGroupOption[];
  selectedRombelId: string;
  onRombelChange: (rombelId: string) => void;
  gradeOptions: string[];
  selectedGrade: string;
  onGradeChange: (grade: string) => void;
  subjectOptions: GradeGridSubjectOption[];
  selectedSubjectCode: string;
  onSubjectChange: (subjectCode: string) => void;
  semesterLabel: "Ganjil" | "Genap";
  subjectName: string;
  students: Student[];
  objectives: GradeGridObjective[];
  scoreFor: (student: Student, objective: GradeGridObjective) => number;
  asasFor: (student: Student) => number;
  pendingScoreKeys: Set<string>;
  pendingAsasKeys: Set<string>;
  pendingScoreCount: number;
  savingScores: boolean;
  scoreSaveStatus: "saved" | "dirty" | "error";
  scoreSaveError: string | null;
  reportLocked: boolean;
  canInput: boolean;
  scopeNote: string;
  onScoreChange: (studentId: number, objective: GradeGridObjective, value: number) => void;
  onAsasChange: (studentId: number, value: number) => void;
  onSaveScores: () => void | Promise<unknown>;
};

// Tabel input nilai massal: baris peserta didik satu rombel, kolom
// seluruh TP mata pelajaran pada semester ini (berurutan bab + TP)
// ditambah ASAS. Blok sel dari Excel/Google Sheets dapat ditempel
// mulai dari sel yang dipilih, seperti spreadsheet.
export default function GradeGridView({
  groups,
  selectedRombelId,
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
  pendingScoreKeys,
  pendingAsasKeys,
  pendingScoreCount,
  savingScores,
  scoreSaveStatus,
  scoreSaveError,
  reportLocked,
  canInput,
  scopeNote,
  onScoreChange,
  onAsasChange,
  onSaveScores,
}: Props) {
  // Teks sel yang sedang diketik/ditempel, per lingkup rombel+kelas+
  // mapel, supaya sel tidak valid tetap terlihat dan menghalangi simpan
  // tanpa masuk ke data nilai.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [pasteNote, setPasteNote] = useState<string | null>(null);
  const focusCellRef = useRef<{ row: number; column: number } | null>(null);

  const scopeKey = `${selectedRombelId}|${selectedGrade}|${selectedSubjectCode}`;
  const columnCount = objectives.length + 1; // TP… + ASAS

  const draftKey = (studentId: number, columnKey: string) => `${scopeKey}|${studentId}|${columnKey}`;

  const invalidCount = useMemo(
    () => Object.entries(drafts)
      .filter(([key, raw]) => key.startsWith(`${scopeKey}|`) && parseScoreCell(raw).kind === "invalid")
      .length,
    [drafts, scopeKey],
  );

  const applyCellText = (student: Student, column: number, raw: string) => {
    const objective = column < objectives.length ? objectives[column] : null;
    const columnKey = objective ? objective.id : "ASAS";
    setDrafts((current) => ({ ...current, [draftKey(student.id, columnKey)]: raw }));
    const parsed = parseScoreCell(raw);
    if (parsed.kind === "invalid") return;
    // Mengosongkan sel secara manual mengikuti semantik Input Nilai per
    // bab: nilai menjadi 0 (belum dinilai, tidak masuk rata-rata).
    const value = parsed.kind === "value" ? parsed.value : 0;
    if (objective) onScoreChange(student.id, objective, value);
    else onAsasChange(student.id, value);
  };

  const handlePaste = (event: React.ClipboardEvent) => {
    if (!canInput || reportLocked || savingScores) return;
    const text = event.clipboardData.getData("text/plain");
    if (!text) return;
    const paste = parsePastedGrid(text);
    const isBlock = paste.length > 1 || (paste[0]?.length ?? 0) > 1;
    if (!isBlock) return; // tempel satu nilai: biarkan perilaku bawaan input
    event.preventDefault();
    const start = focusCellRef.current ?? { row: 0, column: 0 };
    const plan = planPaste(paste, start.row, start.column, students.length, columnCount);
    for (const cell of plan.applied) {
      const student = students[cell.row];
      if (student) applyCellText(student, cell.column, cell.raw.trim());
    }
    setPasteNote(plan.skippedOutside
      ? `${plan.applied.length} sel ditempel; ${plan.skippedOutside} sel di luar tabel dilewati karena baris/kolom tempelan melebihi tabel.`
      : `${plan.applied.length} sel ditempel. Periksa tanda perubahan, lalu simpan.`);
  };

  const cellInput = (student: Student, row: number, column: number) => {
    const objective = column < objectives.length ? objectives[column] : null;
    const columnKey = objective ? objective.id : "ASAS";
    const stored = objective ? scoreFor(student, objective) : asasFor(student);
    const draft = drafts[draftKey(student.id, columnKey)];
    const raw = draft ?? (stored > 0 ? String(stored) : "");
    const invalid = parseScoreCell(raw).kind === "invalid";
    const changed = objective
      ? pendingScoreKeys.has(`${student.id}:${selectedSubjectCode}:${objective.id}`)
      : pendingAsasKeys.has(`${student.id}:${selectedSubjectCode}`);
    const numeric = parseScoreCell(raw);
    const belowMastery = numeric.kind === "value" && numeric.value > 0 && numeric.value < SCORE_MASTERY_THRESHOLD;
    return (
      <input
        aria-label={`Nilai ${objective ? objective.code : "ASAS"} ${student.name}`}
        title={invalid ? "Nilai harus angka 0–100" : objective ? `${objective.code} — ${objective.description}` : "Nilai ASAS"}
        className={cn(
          "h-9 w-[68px] rounded-lg border bg-white px-1 text-center text-[12.5px] font-semibold text-app-ink outline-none transition focus:border-app-blue focus:ring-2 focus:ring-app-blue/25 disabled:opacity-50",
          invalid
            ? "border-app-danger bg-app-danger/5 text-app-danger"
            : changed
              ? "border-amber-400 bg-amber-50"
              : "border-app-border",
          belowMastery && !invalid && "text-app-danger",
        )}
        inputMode="decimal"
        value={raw}
        disabled={!canInput || reportLocked || savingScores}
        onFocus={() => { focusCellRef.current = { row, column }; }}
        onChange={(event) => applyCellText(student, column, event.target.value)}
      />
    );
  };

  const saveBlocked = !canInput || reportLocked || savingScores || !pendingScoreCount || invalidCount > 0;

  return (
    <Stack className={cn(Boolean(pendingScoreCount || savingScores || scoreSaveStatus === "error") && "pb-24")}>
      <PageHeader
        eyebrow="INPUT NILAI MASSAL"
        title="Tabel nilai satu rombel"
        description="Baris peserta didik, kolom seluruh TP mata pelajaran semester ini ditambah ASAS. Salin blok nilai dari Excel lalu tempel mulai dari sel yang dipilih."
        actions={(
          <Badge variant={scoreSaveStatus === "error" || invalidCount ? "danger" : pendingScoreCount ? "warning" : "success"}>
            {savingScores ? <RefreshCw size={14} /> : scoreSaveStatus === "error" || invalidCount ? <CircleAlert size={14} /> : pendingScoreCount ? <Table2 size={14} /> : <Check size={14} />}
            {savingScores
              ? "Menyimpan..."
              : invalidCount
                ? `${invalidCount} sel tidak valid`
                : pendingScoreCount
                  ? `${pendingScoreCount} perubahan belum disimpan`
                  : "Semua nilai tersimpan"}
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

      <Notice icon={<ClipboardPaste size={17} />} title="Cara menempel dari Excel">
        Di Excel, salin blok nilai saja (tanpa nama peserta), klik sel awal di tabel ini, lalu tekan Ctrl+V.
        Kolom berurutan mengikuti TP di kepala tabel dan ASAS di kolom terakhir; baris mengikuti urutan nama di tabel.
        Sel kosong pada tempelan tidak mengubah nilai yang sudah ada. Mengosongkan sel secara manual membuat nilai menjadi 0 (belum dinilai).
        Sel berubah berwarna kuning; sel merah harus diperbaiki sebelum bisa menyimpan. {scopeNote}
      </Notice>

      {reportLocked ? (
        <Notice icon={<LockKeyhole size={17} />} tone="gold" title="Periode rapor terkunci">
          Nilai dapat dilihat, tetapi tidak dapat diubah sampai administrator membuka kunci.
        </Notice>
      ) : null}
      {pasteNote ? (
        <Notice icon={<ClipboardPaste size={17} />} title="Tempelan diterapkan">
          {pasteNote}
        </Notice>
      ) : null}
      {scoreSaveStatus === "error" && scoreSaveError ? (
        <Notice icon={<CircleAlert size={17} />} tone="gold" title="Penyimpanan gagal">
          {scoreSaveError}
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
          description="Peserta didik yang belum ditetapkan rombelnya tidak tampil di tabel ini; tetapkan rombelnya melalui Data Master terlebih dahulu."
          className="m-5"
        />
      ) : !objectives.length ? (
        <EmptyState
          icon={<Table2 size={22} />}
          title="Mata pelajaran ini belum memiliki TP pada semester ini"
          description="Tambahkan ATP dan TP melalui Kurikulum & CP, atau pilih mata pelajaran lain. Nilai ASAS tetap dapat diisi pada kolom ASAS bila tabel ditampilkan."
          className="m-5"
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-2 border-b border-app-border px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6">
            <div>
              <h3 className="font-serif text-lg font-semibold tracking-[-0.025em] text-app-ink">{subjectName}</h3>
              <p className="mt-1 text-[12px] text-app-muted">
                Kelas {selectedGrade} · Semester {semesterLabel} · {objectives.length} TP + ASAS · {students.length} peserta didik
              </p>
            </div>
            <span className="text-[11.5px] text-app-muted">
              {pendingScoreCount} sel berubah{invalidCount ? ` · ${invalidCount} sel tidak valid` : ""}
            </span>
          </div>
          <div onPaste={handlePaste}>
            <TableShell>
              <DataTable className="min-w-[900px]">
                <thead>
                  <tr>
                    <th className="w-10">No.</th>
                    <th>Peserta didik</th>
                    {objectives.map((objective) => (
                      <th key={objective.id} title={`Bab ${objective.moduleOrder}. ${objective.moduleTitle} — ${objective.description}`}>
                        {objective.code}
                      </th>
                    ))}
                    <th>ASAS</th>
                    <th>Nilai akhir</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student, row) => {
                    const tpScores = objectives.map((objective) => scoreFor(student, objective));
                    const finalScore = computeFinalScore(tpScores, asasFor(student) || null);
                    return (
                      <tr key={student.id}>
                        <td>{row + 1}</td>
                        <td>
                          <div className="min-w-[200px]">
                            <strong className="block">{student.name}</strong>
                            <small className="mt-1 block text-[11px] text-app-muted">{student.nisn}</small>
                          </div>
                        </td>
                        {objectives.map((objective, column) => (
                          <td key={objective.id}>{cellInput(student, row, column)}</td>
                        ))}
                        <td>{cellInput(student, row, objectives.length)}</td>
                        <td><strong className="font-serif text-base text-app-ink">{finalScore ?? "-"}</strong></td>
                      </tr>
                    );
                  })}
                </tbody>
              </DataTable>
            </TableShell>
          </div>
        </Card>
      )}

      {(pendingScoreCount > 0 || savingScores || scoreSaveStatus === "error") ? (
        <div className="fixed bottom-4 left-1/2 z-40 flex w-[min(92vw,620px)] -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-app-border bg-white p-3 shadow-[0_16px_48px_rgba(0,8,20,.18)]" role="status" aria-live="polite">
          <span className="text-[12px] font-medium text-app-muted">
            {invalidCount
              ? `${invalidCount} sel tidak valid — perbaiki atau kosongkan dulu`
              : scoreSaveStatus === "error"
                ? (scoreSaveError ?? "Nilai belum tersimpan")
                : savingScores
                  ? "Sedang menyimpan"
                  : `${pendingScoreCount} perubahan`}
          </span>
          <Button variant="primary" onClick={() => void onSaveScores()} disabled={saveBlocked}>
            {savingScores ? <RefreshCw size={17} /> : <Check size={17} />}
            {savingScores ? "Menyimpan nilai..." : `Simpan Nilai (${pendingScoreCount})`}
          </Button>
        </div>
      ) : null}
    </Stack>
  );
}
