"use client";

import {
  Activity,
  BookOpenCheck,
  CheckCircle2,
  ChevronRight,
  FileText,
  GraduationCap,
  LockKeyhole,
  PencilLine,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { bookSources, cpRows } from "../static-data";
import { ProgramPill, StatusBadge } from "../status-ui";
import { Badge, Button, Card, EmptyState } from "../../components/ui/primitives";
import { Field, SelectInput, TextInput } from "../../components/ui/controls";
import { Notice, PageHeader, SectionHeader, Stack } from "../../components/ui/surfaces";
import { DataTable, TableShell } from "../../components/ui/table";
import type { AtpModuleRecord, AtpObjectiveRecord, Program } from "../types";

type SubjectOption = { code: string; name: string };

type Props = {
  atpModules: AtpModuleRecord[];
  activeObjectives: AtpObjectiveRecord[];
  activeModule: AtpModuleRecord | undefined;
  activeSubjectName: string;
  effectiveProgram: Program;
  programOptions: Program[];
  effectivePhase: string;
  phaseOptions: string[];
  effectiveGrade: string;
  gradeOptions: string[];
  effectiveSubjectCode: string;
  subjectOptions: SubjectOption[];
  semesterLabel: "Ganjil" | "Genap";
  moduleOptions: AtpModuleRecord[];
  // Admin dan guru pengampu: tambah dan edit TP (guru hanya pada mapel
  // penugasannya). Wali kelas hanya melihat. Kelola ATP (tambah / edit /
  // hapus bab) mengikuti cakupan yang sama.
  canManageTp: boolean;
  onAddObjective: () => void;
  onEditObjective: (objective: AtpObjectiveRecord) => void;
  onDeleteObjective: (objective: AtpObjectiveRecord) => void;
  onAddModule: () => void;
  onEditModule: () => void;
  onDeleteModule: () => void;
  onProgramChange: (program: Program) => void;
  onPhaseChange: (phase: string) => void;
  onGradeChange: (grade: string) => void;
  onSubjectChange: (subjectCode: string) => void;
  onModuleChange: (moduleId: string) => void;
};

export default function CurriculumView({
  atpModules,
  activeObjectives,
  activeModule,
  activeSubjectName,
  effectiveProgram,
  programOptions,
  effectivePhase,
  phaseOptions,
  effectiveGrade,
  gradeOptions,
  effectiveSubjectCode,
  subjectOptions,
  semesterLabel,
  moduleOptions,
  canManageTp,
  onAddObjective,
  onEditObjective,
  onDeleteObjective,
  onAddModule,
  onEditModule,
  onDeleteModule,
  onProgramChange,
  onPhaseChange,
  onGradeChange,
  onSubjectChange,
  onModuleChange,
}: Props) {
  const uniqueSources = new Set(atpModules.map((item) => item.sourceUrl).filter(Boolean)).size;
  const objectiveCount = atpModules.reduce((total, item) => total + item.objectives.length, 0);
  const [bookQuery, setBookQuery] = useState("");
  const filteredBooks = bookSources.filter((book) =>
    book.subject.toLowerCase().includes(bookQuery.trim().toLowerCase()),
  );

  return (
    <Stack>
      <PageHeader
        eyebrow="SUMBER TERKENDALI"
        title="Kurikulum, CP dan buku rujukan"
        description="Bank CP dan sumber deskripsi rapor dipetakan menurut program, fase, mapel dan kelas."
        actions={(
          <span className="text-[12px] text-app-muted">CP 2026 adalah versi yang dipakai aplikasi ini.</span>
        )}
      />

      <Notice icon={<ShieldCheck size={20} />} tone="gold" title="CP 2026 telah dipasang sebagai sumber utama">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <p>Keputusan Kepala BKPDM Nomor 020 Tahun 2026 memperbarui CP Agama dan Budi Pekerti. Mata pelajaran lain tetap mengacu pada Keputusan Kepala BSKAP Nomor 046/H/KR/2025.</p>
          <a className="inline-flex shrink-0 items-center gap-1 font-semibold text-app-blue hover:text-app-ink" href="https://drive.google.com/file/d/1kX0uWj6pxlQTBBKVFPbJ_xLJPnvkps1s/view" target="_blank" rel="noreferrer">
            Buka CP di Drive <ChevronRight size={16} />
          </a>
        </div>
      </Notice>

      <section className="grid gap-5 xl:grid-cols-[1.08fr_.92fr]">
        <Card className="overflow-hidden">
          <SectionHeader eyebrow="PEMETAAN CP" title="Program dan fase" meta={<Badge variant="blue">3 program</Badge>} />
          <TableShell>
            <DataTable className="min-w-[620px]">
              <thead><tr><th>Program</th><th>Fase</th><th>Kelas</th><th>Mapel</th><th>Status</th></tr></thead>
              <tbody>
                {cpRows.map((row) => (
                  <tr key={row.program}>
                    <td><ProgramPill program={row.program as Program} /></td>
                    <td>{row.phases}</td>
                    <td>{row.grades}</td>
                    <td>{row.subjects}</td>
                    <td><StatusBadge status={row.status} /></td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </TableShell>
        </Card>

        <Card className="overflow-hidden">
          <SectionHeader eyebrow="VALIDASI SUMBER" title="Dokumen terhubung" />
          <div className="grid gap-3 p-5 sm:grid-cols-2">
            {[
              { icon: FileText, value: uniqueSources, label: "Sumber perangkat ajar" },
              { icon: BookOpenCheck, value: atpModules.length, label: "Bab / unit ATP terpetakan" },
              { icon: GraduationCap, value: objectiveCount, label: "Tujuan pembelajaran" },
              { icon: Activity, value: 6, label: "Fase aktif A sampai F" },
            ].map(({ icon: Icon, value, label }) => (
              <div className="flex items-center gap-3 rounded-xl border border-app-border bg-app-surface-muted/35 p-4" key={label}>
                <span className="grid size-9 place-items-center rounded-xl bg-app-blue/10 text-app-blue"><Icon size={18} /></span>
                <div className="min-w-0 flex-1"><strong className="block font-serif text-xl text-app-ink">{value}</strong><small className="mt-1 block text-[11.5px] text-app-muted">{label}</small></div>
                <CheckCircle2 size={17} className="text-app-success" />
              </div>
            ))}
          </div>
        </Card>
      </section>

      <Card className="overflow-hidden">
        <SectionHeader
          eyebrow="BUKU TERBARU DI GOOGLE DRIVE"
          title="Pasangan buku siswa dan buku panduan guru"
          meta={<TextInput className="w-56" placeholder="Cari mapel..." aria-label="Cari mapel" value={bookQuery} onChange={(event) => setBookQuery(event.target.value)} />}
        />
        <TableShell>
          <DataTable>
            <thead><tr><th>Mata pelajaran</th><th>Fase</th><th>Buku siswa</th><th>Buku guru</th><th>Versi</th></tr></thead>
            <tbody>
              {filteredBooks.length ? filteredBooks.map((book) => (
                <tr key={book.subject}>
                  <td><strong>{book.subject}</strong></td>
                  <td><Badge variant="blue">Fase {book.phases}</Badge></td>
                  <td>{book.student} dokumen</td>
                  <td>{book.teacher} dokumen</td>
                  <td><StatusBadge status={book.updated === "Revisi" ? "Siap" : "Lengkap"} /></td>
                </tr>
              )) : (
                <tr><td colSpan={5}>Tidak ada buku yang cocok dengan pencarian “{bookQuery}”.</td></tr>
              )}
            </tbody>
          </DataTable>
        </TableShell>
      </Card>

      <Card className="overflow-hidden">
        <SectionHeader
          eyebrow="ATP E-PERANGKAT TERHUBUNG"
          title="Bank tujuan pembelajaran Fase A-F"
          meta={(
            <span className="flex items-center gap-2">
              <Badge variant="blue">{activeObjectives.length} TP pada bab terpilih</Badge>
              {canManageTp ? (
                <>
                  <Button size="sm" onClick={onAddModule}><Plus size={15} /> Tambah ATP</Button>
                  {activeModule ? (
                    <Button size="sm" variant="primary" onClick={onAddObjective}><Plus size={15} /> Tambah TP</Button>
                  ) : null}
                </>
              ) : null}
            </span>
          )}
        />

        <div className="grid gap-4 border-b border-app-border p-5 md:grid-cols-2 xl:grid-cols-3">
          <Field label="Program"><SelectInput value={effectiveProgram} onChange={(event) => onProgramChange(event.target.value as Program)}>{programOptions.map((item) => <option key={item}>{item}</option>)}</SelectInput></Field>
          <Field label="Fase"><SelectInput value={effectivePhase} onChange={(event) => onPhaseChange(event.target.value)}>{phaseOptions.map((item) => <option key={item}>{item}</option>)}</SelectInput></Field>
          <Field label="Tingkat / Kelas"><SelectInput value={effectiveGrade} onChange={(event) => onGradeChange(event.target.value)}>{gradeOptions.map((item) => <option key={item}>{item}</option>)}</SelectInput></Field>
          <Field label="Mata pelajaran"><SelectInput value={effectiveSubjectCode} onChange={(event) => onSubjectChange(event.target.value)}>{subjectOptions.map((item) => <option value={item.code} key={item.code}>{item.name}</option>)}</SelectInput></Field>
          <Field label="Semester - mengikuti periode aktif"><SelectInput value={semesterLabel} disabled icon={<LockKeyhole size={14} />}><option>Ganjil</option><option>Genap</option></SelectInput></Field>
          <Field label="Bab / Unit ATP" hint="Penomoran bab per semester — Semester Genap mulai lagi dari Bab 1."><SelectInput value={activeModule?.moduleId ?? ""} onChange={(event) => onModuleChange(event.target.value)}>{moduleOptions.map((item) => <option value={item.moduleId} key={`${item.subjectCode}-${item.grade}-${item.moduleId}`}>{item.moduleOrder}. {item.moduleTitle}</option>)}</SelectInput></Field>
        </div>

        {activeModule ? (
          <>
            <div className="flex flex-col gap-3 border-b border-app-border bg-app-surface-muted/35 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <strong className="block text-[13px] font-semibold text-app-ink">{activeModule.moduleOrder}. {activeModule.moduleTitle}</strong>
                <span className="mt-1 block text-[11.5px] text-app-muted">{activeSubjectName} - Fase {effectivePhase} - Kelas {effectiveGrade} - {semesterLabel}</span>
              </div>
              <span className="flex items-center gap-2">
                {canManageTp ? (
                  <>
                    <Button variant="ghost" size="icon" onClick={onEditModule} aria-label={`Edit ${activeModule.moduleTitle}`} title={`Edit ${activeModule.moduleTitle}`}>
                      <PencilLine size={16} />
                    </Button>
                    <Button variant="danger" size="icon" onClick={onDeleteModule} aria-label={`Hapus ${activeModule.moduleTitle}`} title={`Hapus ${activeModule.moduleTitle}`}>
                      <Trash2 size={15} />
                    </Button>
                  </>
                ) : null}
                <a className="inline-flex items-center gap-1 text-[12px] font-semibold text-app-blue hover:text-app-ink" href={activeModule.sourceUrl} target="_blank" rel="noreferrer">Buka perangkat ajar <ChevronRight size={15} /></a>
              </span>
            </div>
            <TableShell>
              <DataTable>
                <thead><tr><th>Kode TP</th><th>Tujuan pembelajaran sesuai ATP</th><th>Alokasi</th>{canManageTp ? <th>Aksi</th> : null}</tr></thead>
                <tbody>
                  {activeObjectives.map((objective) => (
                    <tr key={objective.id}>
                      <td><strong>{objective.code}</strong></td>
                      <td>{objective.description}</td>
                      <td>{objective.jp ? `${objective.jp} JP` : "-"}</td>
                      {canManageTp ? (
                        <td>
                          <span className="flex items-center gap-1">
                            <Button variant="ghost" size="icon" onClick={() => onEditObjective(objective)} aria-label={`Edit ${objective.code}`} title={`Edit ${objective.code}`}>
                              <PencilLine size={16} />
                            </Button>
                            <Button variant="danger" size="icon" onClick={() => onDeleteObjective(objective)} aria-label={`Hapus ${objective.code}`} title={`Hapus ${objective.code}`}>
                              <Trash2 size={15} />
                            </Button>
                          </span>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </TableShell>
          </>
        ) : (
          <EmptyState icon={<BookOpenCheck size={22} />} title="ATP belum tersedia" description="Belum ada tujuan pembelajaran untuk kombinasi fase, kelas, mata pelajaran, dan semester yang dipilih." className="m-5" />
        )}
      </Card>

      <Notice icon={<BookOpenCheck size={18} />} title="Aturan penyusunan deskripsi">
        Deskripsi capaian rapor mengikuti narasi workbook Rapor SKB Buol: TP bernilai 85 ke atas, 71–84, dan 1–70 dikelompokkan menjadi paragraf capaian, penguatan, dan penilaian ASAS. Pembuka deskripsi mengikuti nilai akhir. Nilai 0 dianggap belum dinilai, bukan nilai capaian.
      </Notice>
    </Stack>
  );
}



