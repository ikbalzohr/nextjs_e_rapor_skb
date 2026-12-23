"use client";

import { BookOpenText, Printer } from "lucide-react";
import { Button, Card, EmptyState, cn } from "../../components/ui/primitives";
import { Field, SelectInput } from "../../components/ui/controls";
import { PageHeader, Stack } from "../../components/ui/surfaces";
import { formatPrintFinalScore } from "../description";
import { ledgerAbbreviationLegend, ledgerShortLabel } from "../report-utils";
import SignatureBlock from "../signature-block";
import { PaperSizeField, printWithPaperSize, usePaperSize } from "../paper-size";
import type { FinalScoreScope, FinalScoreSubject } from "../final-score-utils";

export type FinalScoreStudentRow = {
  studentId: number;
  nisn: string;
  name: string;
  // Nilai akhir per kolom mapel (null = belum ada nilai / bukan agama
  // peserta untuk mapel agama).
  scores: Array<number | null>;
  // Asal nilai akhir bila hanya satu mapel yang diampu pada lingkup ini.
  tpAverage: number | null;
  asas: number | null;
  average: number | null;
};

type Props = {
  scopes: FinalScoreScope[];
  selectedScopeKey: string;
  onScopeChange: (key: string) => void;
  schoolName: string;
  academicYear: string;
  semester: number;
  scopeLabel: string;
  teacherName: string;
  teacherNip?: string;
  principalName?: string;
  principalNip?: string;
  reportPlace?: string;
  reportDate?: string;
  isAdmin: boolean;
  columns: FinalScoreSubject[];
  rows: FinalScoreStudentRow[];
};

function formatAverage(value: number | null) {
  if (value === null) return "-";
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export default function FinalScoresView({
  scopes,
  selectedScopeKey,
  onScopeChange,
  schoolName,
  academicYear,
  semester,
  scopeLabel,
  teacherName,
  teacherNip,
  principalName,
  principalNip,
  reportPlace,
  reportDate,
  isAdmin,
  columns,
  rows,
}: Props) {
  // Satu mapel ampuan: tampilkan asal nilai akhirnya (rata-rata TP dan
  // ASAS) supaya tabel tetap berguna. Banyak mapel: satu kolom nilai
  // akhir per mapel plus rata-rata mapel ampuan.
  const singleSubject = columns.length === 1;
  const valueColumnCount = singleSubject ? 3 : columns.length + 1;
  const fixedWidths = { no: 3, name: 22, nisn: 11 };
  const valueColumnWidth = `${(100 - fixedWidths.no - fixedWidths.name - fixedWidths.nisn) / Math.max(valueColumnCount, 1)}%`;
  const abbreviationLegend = ledgerAbbreviationLegend(
    columns.map((column) => ({ code: column.code, name: column.name })),
  );
  const [paperSize, setPaperSize] = usePaperSize();

  const columnAverages = columns.map((_, columnIndex) => {
    const filled = rows
      .map((row) => row.scores[columnIndex])
      .filter((score): score is number => score !== null);
    if (!filled.length) return null;
    return Math.round((filled.reduce((sum, score) => sum + score, 0) / filled.length) * 10) / 10;
  });
  const tpAverageOfClass = (() => {
    const filled = rows.map((row) => row.tpAverage).filter((value): value is number => value !== null);
    if (!filled.length) return null;
    return Math.round((filled.reduce((sum, value) => sum + value, 0) / filled.length) * 10) / 10;
  })();
  const asasAverageOfClass = (() => {
    const filled = rows.map((row) => row.asas).filter((value): value is number => value !== null && value > 0);
    if (!filled.length) return null;
    return Math.round((filled.reduce((sum, value) => sum + value, 0) / filled.length) * 10) / 10;
  })();
  const overallAverage = (() => {
    const filled = rows.map((row) => row.average).filter((value): value is number => value !== null);
    if (!filled.length) return null;
    return Math.round((filled.reduce((sum, value) => sum + value, 0) / filled.length) * 10) / 10;
  })();

  return (
    <Stack className="ledger-view">
      <PageHeader
        eyebrow="REKAP NILAI AKHIR"
        title="Nilai Akhir"
        description={isAdmin
          ? "Nilai akhir peserta didik per kelas untuk mata pelajaran yang diampu pada kelas itu. Nilai tampil bulat seperti cetakan rapor; kolom rata-rata memakai satu desimal."
          : "Nilai akhir peserta didik untuk mata pelajaran yang Anda ampu pada kelas penugasan Anda. Nilai tampil bulat seperti cetakan rapor; kolom rata-rata memakai satu desimal."}
        className="no-print"
        actions={(
          <Button variant="primary" onClick={() => printWithPaperSize(paperSize, "landscape")} disabled={!rows.length}>
            <Printer size={17} /> Cetak / Simpan PDF
          </Button>
        )}
      />

      <Card className="grid gap-4 p-5 md:grid-cols-2 lg:grid-cols-3 no-print">
        <Field label="Kelas penugasan">
          <SelectInput value={selectedScopeKey} onChange={(event) => onScopeChange(event.target.value)}>
            {!scopes.length ? <option value="">Belum ada penugasan pada periode ini</option> : null}
            {scopes.map((scope) => (
              <option key={scope.key} value={scope.key}>{scope.label}</option>
            ))}
          </SelectInput>
        </Field>
        <PaperSizeField value={paperSize} onChange={setPaperSize} />
        <div className="flex items-center gap-3 rounded-xl border border-app-border bg-app-surface-muted/40 px-4 py-3">
          <BookOpenText size={18} className="shrink-0 text-app-blue" />
          <p className="text-[12px] leading-5 text-app-muted">
            {rows.length} peserta didik · {columns.length} mata pelajaran
            {columns.length ? `: ${columns.map((column) => column.name).join(", ")}` : ""}
          </p>
        </div>
      </Card>

      {!scopes.length ? (
        <EmptyState
          icon={<BookOpenText size={22} />}
          title="Belum ada penugasan pada periode ini"
          description="Nilai akhir tampil begitu Anda mempunyai penugasan mata pelajaran pada periode sesi ini."
          className="no-print"
        />
      ) : !rows.length ? (
        <EmptyState
          icon={<BookOpenText size={22} />}
          title="Belum ada peserta didik pada kelas ini"
          description="Nilai akhir terisi otomatis begitu peserta didik terdaftar pada kelas penugasan ini di periode sesi."
          className="no-print"
        />
      ) : (
        <div className="ledger-book">
          <article className="ledger-sheet">
            <header className="ledger-header">
              <p>{schoolName}</p>
              <h2>NILAI AKHIR MATA PELAJARAN</h2>
              <p>
                {scopeLabel} · Tahun Ajaran {academicYear} · Semester {semester} ({semester === 1 ? "Ganjil" : "Genap"})
                {!isAdmin && teacherName ? ` · Pamong/Tutor: ${teacherName}` : ""}
              </p>
            </header>
            <div className="ledger-table-wrap">
              <table className="ledger-table">
                <colgroup>
                  <col style={{ width: `${fixedWidths.no}%` }} />
                  <col style={{ width: `${fixedWidths.name}%` }} />
                  <col style={{ width: `${fixedWidths.nisn}%` }} />
                  {Array.from({ length: valueColumnCount }, (_, index) => (
                    <col key={index} style={{ width: valueColumnWidth }} />
                  ))}
                </colgroup>
                <thead>
                  <tr>
                    <th>No.</th>
                    <th className="ledger-col-name">Nama Peserta Didik</th>
                    <th>NISN</th>
                    {singleSubject ? (
                      <>
                        <th>Rata-rata TP</th>
                        <th>ASAS</th>
                        <th title={columns[0].name}>Nilai Akhir {ledgerShortLabel(columns[0])}</th>
                      </>
                    ) : (
                      <>
                        {columns.map((column) => (
                          <th key={column.code} title={column.name}>
                            {ledgerShortLabel(column)}
                          </th>
                        ))}
                        <th>Rata-rata</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={row.studentId}>
                      <td>{index + 1}</td>
                      <td className="ledger-student-name">{row.name}</td>
                      <td className="ledger-nisn">{row.nisn}</td>
                      {singleSubject ? (
                        <>
                          <td className={cn(row.tpAverage === null && "ledger-empty-cell")}>{formatAverage(row.tpAverage)}</td>
                          <td className={cn(!(row.asas && row.asas > 0) && "ledger-empty-cell")}>
                            {row.asas && row.asas > 0 ? formatAverage(row.asas) : "-"}
                          </td>
                          <td className={cn("ledger-average-cell", row.scores[0] === null && "ledger-empty-cell")}>
                            {formatPrintFinalScore(row.scores[0] ?? null)}
                          </td>
                        </>
                      ) : (
                        <>
                          {row.scores.map((score, columnIndex) => (
                            <td key={columns[columnIndex].code} className={cn(score === null && "ledger-empty-cell")}>
                              {formatPrintFinalScore(score)}
                            </td>
                          ))}
                          <td className="ledger-average-cell">{formatAverage(row.average)}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3}>Rata-rata kelas</td>
                    {singleSubject ? (
                      <>
                        <td>{formatAverage(tpAverageOfClass)}</td>
                        <td>{formatAverage(asasAverageOfClass)}</td>
                        <td className="ledger-average-cell">{formatAverage(columnAverages[0] ?? null)}</td>
                      </>
                    ) : (
                      <>
                        {columnAverages.map((value, columnIndex) => (
                          <td key={columns[columnIndex].code}>{formatAverage(value)}</td>
                        ))}
                        <td className="ledger-average-cell">{formatAverage(overallAverage)}</td>
                      </>
                    )}
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="ledger-footnote">
              Nilai akhir adalah rata-rata nilai TP yang dinilai ditambah ASAS sebagai komponen ke-7, dibulatkan seperti cetakan rapor. Tanda “-” berarti belum ada nilai, atau mata pelajaran agama itu bukan agama peserta didik.
              {abbreviationLegend ? ` ${abbreviationLegend}` : ""}
            </p>
            <SignatureBlock
              leftLabel="Pengampu Mata Pelajaran"
              leftName={isAdmin ? "" : teacherName}
              leftNip={isAdmin ? "" : teacherNip}
              schoolName={schoolName}
              principalName={principalName}
              principalNip={principalNip}
              reportPlace={reportPlace}
              reportDate={reportDate}
              mengetahui
            />
          </article>
        </div>
      )}
    </Stack>
  );
}
