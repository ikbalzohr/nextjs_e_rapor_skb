"use client";

import { useState } from "react";
import {
  BookOpenCheck,
  Check,
  CircleAlert,
  FileSpreadsheet,
  LockKeyhole,
  RefreshCw,
  Users,
} from "lucide-react";
import { finalScore as computeFinalScore } from "../description";
import { StatusBadge } from "../status-ui";
import { SCORE_MASTERY_THRESHOLD } from "../static-data";
import { Badge, Button, Card, EmptyState, cn } from "../../components/ui/primitives";
import { Field, SelectInput, TextInput } from "../../components/ui/controls";
import { Notice, PageHeader, Stack } from "../../components/ui/surfaces";
import { DataTable, TableShell } from "../../components/ui/table";
import type { AppRole, AtpModuleRecord, AtpObjectiveRecord, Program, Student } from "../types";

type SubjectOption = { code: string; name: string };

type Props = {
  pendingScoreCount: number;
  savingScores: boolean;
  scoreSaveStatus: "saved" | "dirty" | "error";
  scoreSaveError: string | null;
  effectiveProgram: Program;
  programOptions: Program[];
  effectivePhase: string;
  phaseOptions: string[];
  effectiveGrade: string;
  gradeOptions: string[];
  effectiveSubjectCode: string;
  subjectOptions: SubjectOption[];
  semesterLabel: "Ganjil" | "Genap";
  activeModule: AtpModuleRecord | undefined;
  moduleOptions: AtpModuleRecord[];
  activeSubjectName: string;
  programStudents: Student[];
  programAverage: number;
  currentUserRole: AppRole;
  canInputActiveScope: boolean;
  // Wali kelas di luar tahun pelajaran 2024/2025 dan 2025/2026 hanya
  // melihat nilai rombelnya (kotak nilai nonaktif), tidak menginput.
  homeroomGradeYearRestricted?: boolean;
  reportLocked: boolean;
  // Keterangan lingkup tambahan, mis. daftar peserta disaring mengikuti
  // agama pada mata pelajaran agama.
  scopeNote?: string;
  activeObjectives: AtpObjectiveRecord[];
  scoresForModule: (student: Student) => number[];
  asasForStudent: (student: Student) => number;
  onProgramChange: (program: Program) => void;
  onPhaseChange: (phase: string) => void;
  onGradeChange: (grade: string) => void;
  onSubjectChange: (subjectCode: string) => void;
  onModuleChange: (moduleId: string) => void;
  onScoreChange: (studentId: number, objective: AtpObjectiveRecord, value: number) => void;
  onAsasChange: (studentId: number, value: number) => void;
  onSaveScores: () => void | Promise<unknown>;
};

export default function GradesView({
  pendingScoreCount,
  savingScores,
  scoreSaveStatus,
  scoreSaveError,
  effectiveProgram,
  programOptions,
  effectivePhase,
  phaseOptions,
  effectiveGrade,
  gradeOptions,
  effectiveSubjectCode,
  subjectOptions,
  semesterLabel,
  activeModule,
  moduleOptions,
  activeSubjectName,
  programStudents,
  programAverage,
  currentUserRole,
  canInputActiveScope,
  homeroomGradeYearRestricted = false,
  reportLocked,
  scopeNote,
  activeObjectives,
  scoresForModule,
  asasForStudent,
  onProgramChange,
  onPhaseChange,
  onGradeChange,
  onSubjectChange,
  onModuleChange,
  onScoreChange,
  onAsasChange,
  onSaveScores,
}: Props) {
  const saveLabel = savingScores
    ? "Menyimpan..."
    : scoreSaveStatus === "error"
      ? "Penyimpanan gagal - coba lagi"
      : pendingScoreCount
        ? `${pendingScoreCount} perubahan belum disimpan`
        : "Semua nilai tersimpan";

  const [studentQuery, setStudentQuery] = useState("");
  // Pencarian nama / NISN di sisi klien; hanya memfilter baris yang
  // ditampilkan, tidak mengubah data maupun alur simpan nilai.
  const query = studentQuery.trim().toLowerCase();
  const canViewStudents = canInputActiveScope || homeroomGradeYearRestricted;
  const visibleStudents = query
    ? programStudents.filter((student) =>
        student.name.toLowerCase().includes(query) || student.nisn.toLowerCase().includes(query),
      )
    : programStudents;

  return (
    <Stack className={cn(Boolean(pendingScoreCount || savingScores || scoreSaveStatus === "error") && "pb-24")}>
      <PageHeader
        eyebrow="PENILAIAN"
        title="Input nilai per tujuan pembelajaran"
        description="Nilai akhir mata pelajaran dihitung dari rata-rata TP yang dinilai ditambah nilai ASAS. Nilai 0 tidak masuk perhitungan rata-rata."
        actions={(
          <Badge variant={scoreSaveStatus === "error" ? "danger" : pendingScoreCount ? "warning" : "success"}>
            {savingScores ? <RefreshCw size={14} /> : scoreSaveStatus === "error" ? <CircleAlert size={14} /> : pendingScoreCount ? <FileSpreadsheet size={14} /> : <Check size={14} />}
            {saveLabel}
          </Badge>
        )}
      />

      <Card className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
        <Field label="Program">
          <SelectInput value={effectiveProgram} onChange={(event) => onProgramChange(event.target.value as Program)}>
            {programOptions.map((item) => <option key={item}>{item}</option>)}
          </SelectInput>
        </Field>
        <Field label="Fase">
          <SelectInput value={effectivePhase} onChange={(event) => onPhaseChange(event.target.value)}>
            {phaseOptions.map((item) => <option key={item}>{item}</option>)}
          </SelectInput>
        </Field>
        <Field label="Tingkat / Kelas">
          <SelectInput id="grade-scope-select" value={effectiveGrade} onChange={(event) => onGradeChange(event.target.value)}>
            {gradeOptions.map((item) => <option key={item}>{item}</option>)}
          </SelectInput>
        </Field>
        <Field label="Mata pelajaran">
          <SelectInput value={effectiveSubjectCode} onChange={(event) => onSubjectChange(event.target.value)}>
            {subjectOptions.map((item) => <option value={item.code} key={item.code}>{item.name}</option>)}
          </SelectInput>
        </Field>
        <Field label="Semester - mengikuti periode aktif">
          <SelectInput value={semesterLabel} disabled icon={<LockKeyhole size={14} />}>
            <option>Ganjil</option><option>Genap</option>
          </SelectInput>
        </Field>
        <Field label="Bab / Unit ATP">
          <SelectInput value={activeModule?.moduleId ?? ""} onChange={(event) => onModuleChange(event.target.value)}>
            {moduleOptions.map((item) => <option value={item.moduleId} key={`${item.subjectCode}-${item.grade}-${item.moduleId}`}>{item.moduleOrder}. {item.moduleTitle}</option>)}
          </SelectInput>
        </Field>
      </Card>

      {reportLocked ? (
        <Notice icon={<LockKeyhole size={17} />} tone="gold" title="Periode rapor terkunci">
          Nilai dapat dilihat, tetapi tidak dapat diubah sampai administrator membuka kunci.
        </Notice>
      ) : null}

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-app-border px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-app-blue/10 text-app-blue"><BookOpenCheck size={20} /></span>
            <div>
              <h3 className="font-serif text-lg font-semibold tracking-[-0.025em] text-app-ink">{activeSubjectName}</h3>
              <p className="mt-1 text-[12px] text-app-muted">{effectiveProgram} - Fase {effectivePhase} / Kelas {effectiveGrade} - {activeModule ? `${activeModule.moduleOrder}. ${activeModule.moduleTitle}` : "TP umum"}</p>
            </div>
          </div>
          <div className="flex gap-4 text-right">
            <span className="text-[11px] text-app-muted"><b className="block font-serif text-lg text-app-ink">{programStudents.length}</b>warga belajar</span>
            <span className="text-[11px] text-app-muted"><b className="block font-serif text-lg text-app-ink">{programAverage || "-"}</b>rerata</span>
          </div>
        </div>

        {homeroomGradeYearRestricted ? (
          <Notice icon={<LockKeyhole size={17} />} tone="gold" title="Wali kelas hanya melihat nilai pada periode ini" className="m-5">
            Input nilai wali kelas hanya untuk tahun pelajaran 2024/2025 dan 2025/2026. Pada periode ini nilai rombel binaan dapat dilihat, dan pengisian nilai dilakukan guru pengampu mata pelajaran.
          </Notice>
        ) : currentUserRole !== "admin" && !canInputActiveScope ? (
          <EmptyState
            icon={<LockKeyhole size={22} />}
            title={currentUserRole === "homeroom" ? "Kelas di luar rombel binaan" : "Mapel tidak termasuk penugasan"}
            description={currentUserRole === "homeroom"
              ? "Wali kelas dapat menginput nilai semua mata pelajaran, tetapi hanya untuk peserta didik rombel binaannya pada periode ini."
              : "Akun ini tidak dapat membuka atau menyimpan nilai pada kombinasi program, kelas, dan mata pelajaran tersebut."}
            className="m-5"
          />
        ) : null}

        {activeObjectives.length ? (
          <div className="grid gap-3 border-b border-app-border bg-app-surface-muted/35 p-4 md:grid-cols-2">
            {activeObjectives.map((objective) => (
              <div className="rounded-xl border border-app-border bg-white px-3 py-3" key={objective.id}>
                <span className="text-[11px] font-bold tracking-[0.06em] text-app-blue">{objective.code}{objective.jp ? ` - ${objective.jp} JP` : ""}</span>
                <p className="mt-1.5 text-[11.5px] leading-5 text-app-muted">{objective.description}</p>
              </div>
            ))}
          </div>
        ) : null}

        {canViewStudents && programStudents.length ? (
          <div className="flex flex-col gap-2 border-b border-app-border px-5 py-3 md:flex-row md:items-center md:justify-between md:px-6">
            <Field label="Cari warga belajar" className="w-full md:max-w-sm">
              <TextInput
                value={studentQuery}
                onChange={(event) => setStudentQuery(event.target.value)}
                placeholder="Cari nama atau NISN…"
                aria-label="Cari warga belajar berdasarkan nama atau NISN"
              />
            </Field>
            {query ? (
              <span className="text-[11.5px] text-app-muted">
                Menampilkan {visibleStudents.length} dari {programStudents.length} warga belajar
              </span>
            ) : null}
          </div>
        ) : null}

        {canViewStudents && programStudents.length ? (
          <TableShell>
            {/* Lebar minimum tabel mengikuti jumlah TP: kotak input nilai
                dipertahankan besar (kolom TP/ASAS min. 104px) dan tabel
                bergeser horizontal bila TP dalam satu bab banyak, alih-alih
                kotak mengecil sampai tidak nyaman diisi (keluhan tutor
                2026-12-16). */}
            <DataTable style={{ minWidth: `${300 + (activeObjectives.length + 1) * 104 + 220}px` }}>
              <thead>
                <tr>
                  <th>Warga belajar</th>
                  {activeObjectives.map((objective) => <th key={objective.id} className="min-w-[104px]">{objective.code}</th>)}
                  <th className="min-w-[104px]">ASAS</th>
                  <th>Nilai akhir</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleStudents.map((student) => {
                  const moduleScores = scoresForModule(student);
                  const assessedCount = moduleScores.filter((score) => score > 0).length;
                  // Nilai akhir grid memakai rumus yang sama dengan rapor:
                  // rata-rata TP yang dinilai ditambah ASAS sebagai
                  // komponen ke-7 (hanya bila ASAS terisi), maks. 1 desimal.
                  const finalScore = computeFinalScore(moduleScores, asasForStudent(student)) ?? 0;
                  return (
                    <tr key={student.id}>
                      <td>
                        <div className="flex min-w-[210px] items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-app-blue/10 text-[11px] font-bold text-app-blue">{student.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span>
                          <div><strong className="block">{student.name}</strong><small className="mt-1 block text-[11px] text-app-muted">{student.nisn}</small></div>
                        </div>
                      </td>
                      {activeObjectives.map((objective, index) => {
                        const score = moduleScores[index] ?? 0;
                        return (
                          <td key={objective.id}>
                            <TextInput
                              aria-label={`Nilai ${objective.code} ${student.name}`}
                              className={cn("w-[76px] min-w-[76px] text-center font-semibold", score > 0 && score < SCORE_MASTERY_THRESHOLD && "border-app-danger/45 text-app-danger")}
                              type="number"
                              min="0"
                              max="100"
                              step="1"
                              value={score > 0 ? score : ""}
                              disabled={savingScores || !canInputActiveScope || reportLocked}
                              onChange={(event) => onScoreChange(student.id, objective, Number(event.target.value))}
                            />
                          </td>
                        );
                      })}
                      <td>
                        <TextInput
                          aria-label={`Nilai ASAS ${student.name}`}
                          className="w-[76px] min-w-[76px] text-center font-semibold"
                          type="number"
                          min="0"
                          max="100"
                          step="1"
                          value={asasForStudent(student) > 0 ? asasForStudent(student) : ""}
                          disabled={savingScores || !canInputActiveScope || reportLocked}
                          onChange={(event) => onAsasChange(student.id, Number(event.target.value))}
                        />
                      </td>
                      <td><strong className="font-serif text-base text-app-ink">{finalScore || "-"}</strong></td>
                      <td><StatusBadge status={assessedCount === activeObjectives.length && assessedCount > 0 ? "Lengkap" : assessedCount > 0 ? "Berjalan" : "Belum mulai"} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </DataTable>
          </TableShell>
        ) : null}

        {canViewStudents && programStudents.length > 0 && !visibleStudents.length ? (
          <EmptyState
            icon={<Users size={22} />}
            title="Tidak ada warga belajar yang cocok"
            description={`Tidak ada nama atau NISN yang cocok dengan "${studentQuery.trim()}".`}
            action={<Button onClick={() => setStudentQuery("")}>Hapus pencarian</Button>}
            className="m-5"
          />
        ) : null}

        {!programStudents.length ? (
          <EmptyState icon={<Users size={22} />} title="Belum ada warga belajar pada kelas ini" description={currentUserRole === "teacher"
            ? "Pilih kelas lain atau hubungi Administrator untuk melengkapi data peserta didik pada penugasan ini."
            : currentUserRole === "homeroom"
              ? "Peserta didik rombel binaan pada kelas ini belum ada, atau peserta didiknya belum ditetapkan rombelnya. Hubungi Administrator untuk melengkapinya."
              : "Pilih kelas lain atau lengkapi data peserta didik melalui menu Data Master."} action={<Button onClick={() => document.getElementById("grade-scope-select")?.focus()}>Pilih kelas lain</Button>} className="m-5" />
        ) : null}

        <div className="flex items-start gap-2 border-t border-app-border px-5 py-4 text-[11.5px] leading-5 text-app-muted md:px-6">
          <CircleAlert size={16} className="mt-0.5 shrink-0" />
          Isi 0 untuk TP yang belum dinilai atau tidak diajarkan. Nilai 0 tidak dihitung dalam nilai akhir maupun rata-rata kelas. Nilai ASAS ikut menghitung nilai akhir mata pelajaran pada rapor dan menentukan paragraf ASAS pada deskripsi capaian.{scopeNote ? ` ${scopeNote}` : ""}
        </div>
      </Card>

      {(pendingScoreCount > 0 || savingScores || scoreSaveStatus === "error") ? (
        <div className="fixed bottom-4 left-1/2 z-40 flex w-[min(92vw,620px)] -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-app-border bg-white p-3 shadow-[0_16px_48px_rgba(0,8,20,.18)]" role="status" aria-live="polite">
          <span className="text-[12px] font-medium text-app-muted">{scoreSaveStatus === "error" ? (scoreSaveError ?? "Nilai belum tersimpan") : savingScores ? "Sedang menyimpan" : `${pendingScoreCount} perubahan`}</span>
          <Button variant="primary" onClick={() => void onSaveScores()} disabled={savingScores || !pendingScoreCount || !canInputActiveScope || reportLocked}>
            {savingScores ? <RefreshCw size={17} /> : <Check size={17} />}
            {savingScores ? "Menyimpan nilai..." : pendingScoreCount ? `Simpan Nilai (${pendingScoreCount})` : "Nilai sudah tersimpan"}
          </Button>
        </div>
      ) : null}
    </Stack>
  );
}









