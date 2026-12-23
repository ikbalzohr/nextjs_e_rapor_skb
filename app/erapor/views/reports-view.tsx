"use client";

import Image from "next/image";
import {
  BookOpenCheck,
  Check,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  LockKeyhole,
  Printer,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { Fragment } from "react";
import { Badge, Button, Card, cn } from "../../components/ui/primitives";
import { Field, SelectInput } from "../../components/ui/controls";
import { Notice, PageHeader, Stack } from "../../components/ui/surfaces";
import {
  PACKAGE_C_CHOICE_CATALOG,
  subjectDisplayName,
  formatReportDate,
  type ReportSubjectDefinition,
} from "../report-utils";
import { formatPrintFinalScore } from "../description";
import type { Program, SchoolSettingsRecord, Student } from "../types";
import { PaperSizeField, printWithPaperSize, usePaperSize } from "../paper-size";

export type ReportScoreRow = {
  subject: string;
  code: string;
  groupName: string;
  score: number | null;
  description: string;
};

export type ReportPageItem = {
  id: string;
  label: string;
  detail: string;
};

export type ReportVisibilityRow = {
  code: string;
  name: string;
  groupName: string;
  visible: boolean;
  hasScore: boolean;
};

export type ReportVisibilityPanel = {
  rombelLabel: string;
  rows: ReportVisibilityRow[];
};

type Props = {
  students: Student[];
  reportProgram: Program;
  reportStudents: Student[];
  selectedStudent: Student;
  settings: SchoolSettingsRecord;
  academicYear: string;
  semester: number;
  reportIncomplete: boolean;
  reportNeedsElectives: boolean;
  missingReportScores: number;
  selectedElectiveCount: number;
  packageCChoiceValid: boolean;
  availablePackageCChoices: ReportSubjectDefinition[];
  canManageElectives: boolean;
  reportLocked: boolean;
  saving: boolean;
  reportFormatLabel: string;
  reportPageItems: ReportPageItem[];
  activeReportPage: string;
  equivalencyLabel: string;
  reportScorePages: ReportScoreRow[][];
  isFinalClass: boolean;
  selectedHomeroom: string;
  // Panel atur tampil baris rapor rombel peserta terpilih (wali kelas /
  // administrator). Null bila peran tidak boleh mengatur atau peserta
  // belum punya rombel.
  visibilityPanel: ReportVisibilityPanel | null;
  visibilitySaving: boolean;
  onToggleReportRow: (code: string, visible: boolean, hasScore: boolean, name: string) => void;
  onArchive: () => void;
  lastArchiveAt: string | null;
  onProgramChange: (program: Program) => void;
  onStudentChange: (studentId: number) => void;
  onToggleElective: (subjectCode: string) => void;
  onSaveElectives: () => void | Promise<void>;
  onPageChange: (pageId: string) => void;
};

export default function ReportsView({
  students,
  reportProgram,
  reportStudents,
  selectedStudent,
  settings,
  academicYear,
  semester,
  reportIncomplete,
  reportNeedsElectives,
  missingReportScores,
  selectedElectiveCount,
  packageCChoiceValid,
  availablePackageCChoices,
  canManageElectives,
  reportLocked,
  saving,
  reportFormatLabel,
  reportPageItems,
  activeReportPage,
  equivalencyLabel,
  reportScorePages,
  isFinalClass,
  selectedHomeroom,
  visibilityPanel,
  visibilitySaving,
  onToggleReportRow,
  onArchive,
  lastArchiveAt,
  onProgramChange,
  onStudentChange,
  onToggleElective,
  onSaveElectives,
  onPageChange,
}: Props) {
  const [paperSize, setPaperSize] = usePaperSize();
  return (
    <Stack className="report-view">
      <PageHeader
        eyebrow="OUTPUT SIAP CETAK"
        title="Rapor Paket A, Paket B, dan Paket C"
        description="Format dan mata pelajaran mengikuti program, fase, kelas, serta pilihan belajar setiap peserta didik."
        className="no-print"
        actions={(
          <>
            <span className="flex flex-col items-end gap-1">
              <Button onClick={onArchive} disabled={!reportStudents.length}><Download size={17} /> Arsipkan</Button>
              {lastArchiveAt ? (
                <small className="text-[11px] text-app-muted">
                  Terakhir diarsipkan {new Date(lastArchiveAt).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                </small>
              ) : null}
            </span>
            <Button variant="primary" onClick={() => printWithPaperSize(paperSize)} disabled={!reportStudents.length}><Printer size={17} /> Cetak / Simpan PDF</Button>
          </>
        )}
      />

      <section className="grid gap-3 sm:grid-cols-3 no-print" aria-label="Pilih program rapor">
        {(["Paket A", "Paket B", "Paket C"] as Program[]).map((item) => {
          const count = students.filter((student) => student.program === item).length;
          const detail = item === "Paket A" ? "Fase A-C - Setara SD" : item === "Paket B" ? "Fase D - Setara SMP" : "Fase E-F - Setara SMA";
          return (
            <button
              key={item}
              className={cn(
                "grid min-h-[92px] grid-cols-[42px_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-white p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent",
                reportProgram === item ? "border-app-accent bg-app-accent-soft shadow-sm" : "border-app-border hover:border-app-gold",
              )}
              onClick={() => onProgramChange(item)}
            >
              <span className={cn("grid size-10 place-items-center rounded-xl font-serif text-lg font-semibold", reportProgram === item ? "bg-app-accent text-app-ink" : "bg-app-blue/10 text-app-blue")}>{item.slice(-1)}</span>
              <div><strong className="block font-serif text-[14px] font-semibold text-app-ink">Rapor {item}</strong><small className="mt-1 block text-[11px] text-app-muted">{detail}</small></div>
              <Badge variant={reportProgram === item ? "gold" : "neutral"}>{count}</Badge>
            </button>
          );
        })}
      </section>

      {reportLocked ? (
        <Notice className="no-print" icon={<LockKeyhole size={17} />} tone="gold" title="Rapor periode telah dikunci">
          Rapor tetap dapat ditinjau dan dicetak, tetapi nilai, kehadiran, catatan, dan mata pelajaran pilihan tidak dapat diubah.
        </Notice>
      ) : null}

      <Card className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-[1.2fr_.85fr_.7fr_auto] no-print">
        <Field label={`Warga belajar ${reportProgram}`}>
          <SelectInput value={selectedStudent.id} onChange={(event) => onStudentChange(Number(event.target.value))}>
            {!reportStudents.length ? <option value={0}>Belum ada warga belajar {reportProgram}</option> : null}
            {reportStudents.map((student) => <option key={student.id} value={student.id}>{student.name} - Kelas {student.className} - Fase {student.phase}</option>)}
          </SelectInput>
        </Field>
        <PaperSizeField value={paperSize} onChange={setPaperSize} />
        <Field label="Semester - mengikuti periode aktif">
          <SelectInput value={semester} disabled icon={<LockKeyhole size={14} />}><option value={1}>Ganjil {academicYear}</option><option value={2}>Genap {academicYear}</option></SelectInput>
        </Field>
        <div className={cn("flex min-w-[220px] items-center gap-3 rounded-xl border px-4 py-3", reportIncomplete ? "border-app-gold/30 bg-app-accent-soft" : "border-app-success/20 bg-app-success/5")}>
          <CheckCircle2 size={18} className={reportIncomplete ? "text-app-navy" : "text-app-success"} />
          <div>
            <strong className="block text-[12.5px] font-semibold text-app-ink">{!reportStudents.length ? "Belum ada data" : reportIncomplete ? "Perlu dilengkapi" : "Siap dicetak"}</strong>
            <small className="mt-1 block text-[11px] leading-4 text-app-muted">{!reportStudents.length ? `Belum ada peserta didik ${reportProgram} pada periode aktif` : reportNeedsElectives ? "Tetapkan 4-5 mata pelajaran pilihan" : missingReportScores ? `${missingReportScores} mata pelajaran belum memiliki nilai` : "Seluruh nilai mata pelajaran tersedia"}</small>
          </div>
        </div>
      </Card>

      {selectedStudent.program === "Paket C" && selectedStudent.phase === "F" ? (
        <Card className="p-5 md:p-6 no-print">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <span className="text-[11px] font-bold tracking-[0.14em] text-app-blue">KHUSUS PAKET C FASE F</span>
              <h3 className="mt-1 font-serif text-lg font-semibold tracking-[-0.025em] text-app-ink">Mata pelajaran pilihan {selectedStudent.name}</h3>
              <p className="mt-1.5 text-[12px] leading-5 text-app-muted">Pilih 4-5 mata pelajaran sesuai minat. Kombinasi IPA dan IPS boleh berbeda untuk setiap peserta didik.</p>
            </div>
            <Badge variant={packageCChoiceValid ? "success" : "warning"}>{selectedElectiveCount}/4-5 dipilih</Badge>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {availablePackageCChoices.map((choice) => {
              const selected = (selectedStudent.electiveSubjectCodes ?? []).includes(choice.code);
              return (
                <label key={choice.code} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition", selected ? "border-app-accent bg-app-accent-soft" : "border-app-border bg-white hover:border-app-gold", (!canManageElectives || reportLocked) && "cursor-not-allowed opacity-70")}>
                  <input type="checkbox" className="mt-1 size-4 accent-app-blue" checked={selected} disabled={!canManageElectives || reportLocked} onChange={() => onToggleElective(choice.code)} />
                  <span><strong className="block text-[12.5px] text-app-ink">{choice.name}</strong><small className="mt-1 block text-[11px] text-app-muted">{choice.code}</small></span>
                </label>
              );
            })}
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-app-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex max-w-3xl items-start gap-2 text-[11.5px] leading-5 text-app-muted"><ShieldCheck size={16} className="mt-0.5 shrink-0" />{reportLocked ? "Periode rapor telah dikunci; mata pelajaran pilihan hanya dapat dilihat sampai administrator membuka kunci." : canManageElectives ? "Kurikulum Merdeka tidak memakai jurusan IPA/IPS yang kaku; rapor mencetak pilihan individual yang tersimpan untuk periode ini." : "Pilihan mata pelajaran ditetapkan oleh administrator atau wali kelas dan berlaku khusus untuk periode aktif."}</p>
            {canManageElectives ? <Button variant="primary" onClick={() => void onSaveElectives()} disabled={!packageCChoiceValid || saving || reportLocked}>{saving ? <RefreshCw size={16} /> : <Check size={16} />} Simpan pilihan</Button> : null}
          </div>
        </Card>
      ) : null}

      {visibilityPanel ? (
        <Card className="p-5 md:p-6 no-print">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <span className="text-[11px] font-bold tracking-[0.14em] text-app-blue">ATUR TAMPIL RAPOR ROMBEL</span>
              <h3 className="mt-1 font-serif text-lg font-semibold tracking-[-0.025em] text-app-ink">Mata pelajaran yang tampil di rapor {visibilityPanel.rombelLabel}</h3>
              <p className="mt-1.5 max-w-3xl text-[12px] leading-5 text-app-muted">
                Sakelar ini berlaku untuk seluruh peserta didik rombel tersebut pada periode ini, di layar rapor, cetakan PDF, dan ledger. Menyembunyikan mata pelajaran tidak menghapus nilai yang sudah tersimpan; tampilkan kembali kapan pun untuk memunculkannya lagi.
              </p>
            </div>
            <Badge variant={visibilityPanel.rows.some((row) => !row.visible) ? "warning" : "success"}>
              {visibilityPanel.rows.filter((row) => row.visible).length}/{visibilityPanel.rows.length} tampil
            </Badge>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visibilityPanel.rows.map((row) => (
              <div
                key={row.code}
                className={cn(
                  "flex items-start justify-between gap-3 rounded-xl border p-3 transition",
                  row.visible ? "border-app-border bg-white" : "border-app-gold/40 bg-app-accent-soft/60",
                )}
              >
                <span className="min-w-0">
                  <strong className={cn("block text-[12.5px]", row.visible ? "text-app-ink" : "text-app-muted line-through")}>{row.name}</strong>
                  <small className="mt-1 block text-[11px] text-app-muted">
                    {row.groupName}
                    {row.hasScore ? " · sudah ada nilai" : ""}
                    {row.visible ? "" : " · disembunyikan"}
                  </small>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={row.visible}
                  aria-label={`${row.visible ? "Sembunyikan" : "Tampilkan"} ${row.name} di rapor ${visibilityPanel.rombelLabel}`}
                  title={row.visible ? `Sembunyikan ${row.name}` : `Tampilkan ${row.name}`}
                  disabled={visibilitySaving}
                  onClick={() => onToggleReportRow(row.code, !row.visible, row.hasScore, row.name)}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent disabled:opacity-50",
                    row.visible
                      ? "border-app-success/30 bg-app-success/5 text-app-success hover:border-app-gold"
                      : "border-app-gold/50 bg-white text-app-navy hover:border-app-accent",
                  )}
                >
                  {row.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                  {row.visible ? "Tampil" : "Sembunyi"}
                </button>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Notice className="no-print" icon={<BookOpenCheck size={18} />} title={reportFormatLabel}>
        {selectedStudent.program === "Paket C" && selectedStudent.phase === "F" ? `${selectedElectiveCount} mata pelajaran pilihan individual` : "Daftar mata pelajaran otomatis sesuai struktur kurikulum"}
      </Notice>

      <div className="grid gap-5 xl:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="self-start rounded-2xl border border-app-border bg-white p-3 shadow-sm xl:sticky xl:top-24 no-print">
          <span className="mb-2 block px-2 text-[11px] font-bold tracking-[0.12em] text-app-blue">ISI BUKU RAPOR</span>
          <div className="space-y-1">
            {reportPageItems.map((item, index) => (
              <button key={item.id} className={cn("flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition", activeReportPage === item.id ? "bg-app-accent-soft text-app-ink" : "text-app-muted hover:bg-app-surface-muted")} onClick={() => onPageChange(item.id)} aria-current={activeReportPage === item.id ? "page" : undefined}>
                <i className={cn("grid size-8 shrink-0 place-items-center rounded-lg border text-[11px] not-italic", activeReportPage === item.id ? "border-app-accent bg-app-accent text-app-ink" : "border-app-border bg-white")}>{index + 1}</i>
                <div><strong className="block text-[12px] font-semibold">{item.label}</strong><small className="mt-0.5 block text-[11px]">{item.detail}</small></div>
              </button>
            ))}
          </div>
          <div className="mt-3 rounded-xl border border-app-border bg-app-surface-muted/50 p-3"><Printer size={17} className="text-app-blue" /><p className="mt-2 text-[11px] leading-4 text-app-muted">Semua halaman akan ikut dicetak. Pilih ukuran kertas A4 atau F4 di atas, gunakan skala 100%, dan samakan ukuran kertas pada dialog cetak printer.</p></div>
        </aside>

        <div className="report-book">
          <article className={`report-sheet report-cover-sheet ${activeReportPage === "cover" ? "active" : ""}`}>
            <div className="report-cover-frame">
              <div className="report-cover-government"><Image src="/logo-kabupaten-buol.png" alt="Lambang Kabupaten Buol" width={72} height={72} /><span>PEMERINTAH KABUPATEN BUOL<br />DINAS PENDIDIKAN DAN KEBUDAYAAN</span><Image src="/logo-tut-wuri-handayani.png" alt="Lambang Tut Wuri Handayani" width={72} height={72} /></div>
              <div className="report-cover-main"><span>BUKU RAPOR</span><h1>LAPORAN<br />HASIL BELAJAR</h1><p>PROGRAM {selectedStudent.program.toUpperCase()} - {equivalencyLabel}</p><small>FASE {selectedStudent.phase} - KELAS {selectedStudent.className}</small><i /></div>
              <div className="report-cover-student"><small>NAMA PESERTA DIDIK / WARGA BELAJAR</small><strong>{selectedStudent.name}</strong><span>NISN {selectedStudent.nisn}</span></div>
              <div className="report-cover-school"><strong>{settings.schoolName}</strong><span>NPSN {settings.npsn || "-"}</span><p>{settings.address}</p><b>TAHUN AJARAN {settings.academicYear}</b></div>
            </div>
          </article>

          <article className={`report-sheet report-identity-sheet ${activeReportPage === "identity" ? "active" : ""}`}>
            <header className="report-simple-header"><Image src="/logo-kabupaten-buol.png" alt="Lambang Kabupaten Buol" width={64} height={64} /><div><span>BUKU RAPOR PENDIDIKAN KESETARAAN</span><strong>{settings.schoolName}</strong></div><Image src="/logo-tut-wuri-handayani.png" alt="Lambang Tut Wuri Handayani" width={64} height={64} /></header>
            <h2 className="report-page-title">IDENTITAS SATUAN PENDIDIKAN</h2>
            <dl className="report-identity-list"><div><dt>Nama Satuan Pendidikan</dt><dd>{settings.schoolName}</dd></div><div><dt>NPSN</dt><dd>{settings.npsn || "-"}</dd></div><div><dt>Alamat</dt><dd>{settings.address}</dd></div><div><dt>Kabupaten / Provinsi</dt><dd>Kabupaten Buol / Sulawesi Tengah</dd></div><div><dt>Kepala Satuan Pendidikan</dt><dd>{settings.principalName || "-"}</dd></div><div><dt>NIP Kepala Satuan</dt><dd>{settings.principalNip || "-"}</dd></div></dl>
            <h2 className="report-page-title identity-second-title">IDENTITAS PESERTA DIDIK / WARGA BELAJAR</h2>
            <div className="report-student-profile"><dl className="report-identity-list"><div><dt>Nama Lengkap</dt><dd>{selectedStudent.name}</dd></div><div><dt>Nomor Induk Siswa Nasional</dt><dd>{selectedStudent.nisn}</dd></div><div><dt>Jenis Kelamin</dt><dd>{selectedStudent.gender === "L" ? "Laki-laki" : "Perempuan"}</dd></div><div><dt>Program Kesetaraan</dt><dd>{selectedStudent.program} - {equivalencyLabel}</dd></div><div><dt>Kelas / Rombel</dt><dd>{selectedStudent.className}</dd></div><div><dt>Fase</dt><dd>{selectedStudent.phase}</dd></div>{selectedStudent.program === "Paket C" && selectedStudent.phase === "F" && <div><dt>Mata Pelajaran Pilihan</dt><dd>{PACKAGE_C_CHOICE_CATALOG.filter((choice) => (selectedStudent.electiveSubjectCodes ?? []).includes(choice.code)).map((choice) => subjectDisplayName(choice.code, choice.name, "F", academicYear)).join(", ") || "Belum ditetapkan"}</dd></div>}<div><dt>Tahun Ajaran</dt><dd>{settings.academicYear}</dd></div><div><dt>Semester</dt><dd>{settings.semester} ({settings.semester === 1 ? "Ganjil" : "Genap"})</dd></div><div><dt>Status</dt><dd>{selectedStudent.status}</dd></div></dl><div className="report-photo-box"><span>Pas Foto</span><strong>3 x 4</strong></div></div>
            <footer className="report-page-footer"><span>E-Rapor SKB Buol</span><span>Identitas - {selectedStudent.nisn}</span></footer>
          </article>

          {reportScorePages.map((rows, pageIndex) => {
            const pageId = `scores-${pageIndex + 1}`;
            const startNumber = pageIndex * 8;
            return <article key={pageId} className={`report-sheet report-score-sheet ${activeReportPage === pageId ? "active" : ""}`}>
              <header className="report-header"><div className="report-logo-wrap"><Image className="report-logo report-logo-buol" src="/logo-kabupaten-buol.png" alt="Lambang Kabupaten Buol" width={72} height={72} /></div><div className="report-letterhead"><p>PEMERINTAH KABUPATEN BUOL</p><p>DINAS PENDIDIKAN DAN KEBUDAYAAN</p><h1>UPT SPNF SKB MOPANI BUOL</h1><address>Alamat : Jl. Y.A Lamaka No. 12 Kel. Kali Kec. Biau, Email : skb.buol@yahoo.com, Kode Pos 94563</address></div><div className="report-logo-wrap"><Image className="report-logo report-logo-tutwuri" src="/logo-tut-wuri-handayani.png" alt="Lambang Tut Wuri Handayani" width={72} height={72} /></div></header>
              <div className="report-rule" />
              <section className="report-title"><h2>LAPORAN HASIL BELAJAR (RAPOR)</h2><p>PROGRAM {selectedStudent.program.toUpperCase()} - {equivalencyLabel} - FASE {selectedStudent.phase}</p></section>
              <section className="student-identity"><div><span>Nama Warga Belajar</span><b>:</b><strong>{selectedStudent.name}</strong></div><div><span>Kelas / Fase</span><b>:</b><strong>{selectedStudent.className} / {selectedStudent.phase}</strong></div><div><span>NISN</span><b>:</b><strong>{selectedStudent.nisn}</strong></div><div><span>Semester</span><b>:</b><strong>{settings.semester} ({settings.semester === 1 ? "Ganjil" : "Genap"})</strong></div><div><span>Satuan Pendidikan</span><b>:</b><strong>{settings.schoolName}</strong></div><div><span>Tahun Ajaran</span><b>:</b><strong>{settings.academicYear}</strong></div></section>
              <h3 className="report-section-title">A. NILAI DAN CAPAIAN KOMPETENSI {reportScorePages.length > 1 ? `(BAGIAN ${pageIndex + 1})` : ""}</h3>
              <table className="report-table"><thead><tr><th>No.</th><th>Mata Pelajaran / Muatan</th><th>Nilai Akhir</th><th>Capaian Kompetensi</th></tr></thead><tbody>{!rows.length && <tr><td colSpan={4} className="report-empty-cell">Mata pelajaran pada rombel ini belum dipetakan.</td></tr>}{rows.map((row, index) => <Fragment key={row.code}>
                {(index === 0 || row.groupName !== rows[index - 1]?.groupName) && <tr className="report-group" key={`${row.code}-group`}><td colSpan={4}>{row.groupName === "Pemberdayaan dan Keterampilan" ? "Muatan Pemberdayaan dan Keterampilan (Kokurikuler)" : row.groupName}</td></tr>}
                <tr key={row.code}><td>{startNumber + index + 1}</td><td>{row.subject}</td><td className="report-score"><span className="report-score-screen">{row.score ?? "-"}</span><span className="report-score-print">{formatPrintFinalScore(row.score)}</span></td><td>{row.description}</td></tr>
              </Fragment>)}</tbody></table>
              <p className="report-guidance">Deskripsi disusun dari seluruh TP yang dinilai pada kelas dan semester aktif serta nilai ASAS: TP bernilai 85 ke atas, 71–84, dan 1–70 dikelompokkan dalam paragraf capaian, dan paragraf ASAS mengikuti nilai ASAS. Pembuka deskripsi mengikuti nilai akhir mata pelajaran.</p>
              <footer className="report-page-footer"><span>E-Rapor SKB Buol - Kurikulum Merdeka</span><span>{selectedStudent.name} - Halaman {pageIndex + 1} nilai</span></footer>
            </article>;
          })}

          <article className={`report-sheet report-activities-sheet ${activeReportPage === "activities" ? "active" : ""}`}>
            <header className="report-simple-header report-simple-header-plain"><div><span>LAPORAN HASIL BELAJAR - {settings.academicYear}</span><strong>{selectedStudent.name} - {selectedStudent.program} {selectedStudent.className}</strong></div></header>
            <h3 className="report-section-title large">B. CAPAIAN KOKURIKULER</h3><div className="report-description-box"><strong>Deskripsi capaian</strong><p>{selectedStudent.cocurricularDescription || "Belum ada deskripsi capaian kokurikuler yang disimpan untuk peserta didik pada periode ini."}</p></div>
            <h3 className="report-section-title large">C. EKSTRAKURIKULER</h3><table className="report-small-table activity-table"><thead><tr><th>No.</th><th>Kegiatan</th><th>Predikat</th><th>Keterangan</th></tr></thead><tbody>{selectedStudent.extracurricular?.length ? selectedStudent.extracurricular.map((activity, index) => <tr key={`${activity.name}-${index}`}><td>{index + 1}</td><td>{activity.name}</td><td>{activity.predicate || "-"}</td><td>{activity.description || "-"}</td></tr>) : <tr><td>1</td><td colSpan={3}>Belum ada kegiatan ekstrakurikuler yang diinput pada periode ini.</td></tr>}</tbody></table>
            <h3 className="report-section-title large">D. KEGIATAN PEMBERDAYAAN DAN KETERAMPILAN</h3><div className="report-description-box"><strong>Catatan perkembangan</strong><p>Capaian muatan pemberdayaan dan keterampilan tercantum pada tabel nilai sesuai mata pelajaran yang dipetakan pada program kesetaraan.</p></div>
            <div className="report-reference-note"><ShieldCheck size={18} /><p>Bagian kokurikuler, ekstrakurikuler, dan kegiatan lain hanya menampilkan data yang benar-benar tersedia pada periode aktif; sistem tidak membuat kegiatan contoh secara otomatis.</p></div>
            <footer className="report-page-footer"><span>E-Rapor SKB Buol - Kurikulum Merdeka</span><span>Kegiatan - {selectedStudent.nisn}</span></footer>
          </article>

          <article className={`report-sheet report-notes-sheet ${activeReportPage === "notes" ? "active" : ""}`}>
            <header className="report-simple-header report-simple-header-plain"><div><span>LAPORAN HASIL BELAJAR - {settings.academicYear}</span><strong>{selectedStudent.name} - {selectedStudent.program} {selectedStudent.className}</strong></div></header>
            <div className="report-bottom-grid notes-grid"><div><h3 className="report-section-title large">D. KETIDAKHADIRAN</h3><table className="report-small-table"><tbody><tr><td>Sakit</td><td>{selectedStudent.sick} hari</td></tr><tr><td>Izin</td><td>{selectedStudent.permit} hari</td></tr><tr><td>Tanpa keterangan</td><td>{selectedStudent.absent} hari</td></tr></tbody></table></div><div><h3 className="report-section-title large">RINGKASAN</h3><div className="attendance-summary"><strong>{selectedStudent.sick + selectedStudent.permit + selectedStudent.absent}</strong><span>Total hari tidak hadir</span></div></div></div>
            <h3 className="report-section-title large">E. CATATAN WALI KELAS</h3><div className="report-note expanded">{selectedStudent.note || "Belum ada catatan wali kelas pada periode ini."}</div>
            <h3 className="report-section-title large">F. TANGGAPAN ORANG TUA / WALI</h3><div className="report-note parent-response"><span>........................................................................................................................................................................................</span><span>........................................................................................................................................................................................</span><span>........................................................................................................................................................................................</span></div>
            <h3 className="report-section-title large">G. KEPUTUSAN</h3><div className="report-decision">{semester === 2 ? <><p>Berdasarkan hasil rapat dewan pendidik, peserta didik dinyatakan:</p><label><i /> {isFinalClass ? "Lulus dari program pendidikan kesetaraan" : "Naik ke tingkat/kelas berikutnya"}</label><label><i /> {isFinalClass ? "Belum lulus dari program pendidikan kesetaraan" : "Tinggal pada tingkat/kelas yang sama"}</label></> : <p>Keputusan kenaikan tingkat atau kelulusan ditetapkan pada akhir Semester 2.</p>}</div>
            <div className="signature-grid three-column"><div><span>Mengetahui,</span><span>Orang Tua/Wali</span><b>(........................................)</b></div><div><span>{settings.reportPlace}, {formatReportDate(settings.reportDate)}</span><span>Wali Kelas</span><b>({selectedHomeroom})</b></div><div><span>Mengetahui,</span><span>Kepala {settings.schoolName}</span><b>({settings.principalName || "........................................"})</b><small>NIP. {settings.principalNip || "................................"}</small></div></div>
            <footer className="report-page-footer"><span>E-Rapor SKB Buol - Kurikulum Merdeka</span><span>Pengesahan - {selectedStudent.nisn}</span></footer>
          </article>
        </div>
      </div>
    </Stack>
  );
}





