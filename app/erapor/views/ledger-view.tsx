"use client";

import { BookOpenText, Printer } from "lucide-react";
import { Button, Card, EmptyState, cn } from "../../components/ui/primitives";
import { Field, SelectInput } from "../../components/ui/controls";
import { Notice, PageHeader, Stack } from "../../components/ui/surfaces";
import { formatPrintFinalScore } from "../description";
import { ledgerAbbreviationLegend, ledgerShortLabel } from "../report-utils";
import SignatureBlock from "../signature-block";
import { PaperSizeField, printWithPaperSize, usePaperSize } from "../paper-size";

export type LedgerGroupOption = {
  rombelId: string;
  label: string;
};

export type LedgerColumn = {
  code: string;
  name: string;
  groupName: string;
};

export type LedgerStudentRow = {
  studentId: number;
  nisn: string;
  name: string;
  scores: Array<number | null>;
  average: number | null;
};

type Props = {
  groups: LedgerGroupOption[];
  selectedRombelId: string;
  onRombelChange: (rombelId: string) => void;
  schoolName: string;
  academicYear: string;
  semester: number;
  rombelLabel: string;
  homeroomTeacher: string;
  homeroomNip?: string;
  principalName?: string;
  principalNip?: string;
  reportPlace?: string;
  reportDate?: string;
  columns: LedgerColumn[];
  rows: LedgerStudentRow[];
  hiddenCount: number;
  unassignedCount: number;
};

function formatAverage(value: number | null) {
  if (value === null) return "-";
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export default function LedgerView({
  groups,
  selectedRombelId,
  onRombelChange,
  schoolName,
  academicYear,
  semester,
  rombelLabel,
  homeroomTeacher,
  homeroomNip,
  principalName,
  principalNip,
  reportPlace,
  reportDate,
  columns,
  rows,
  hiddenCount,
  unassignedCount,
}: Props) {
  // Lebar kolom dikunci (table-layout: fixed di globals.css) supaya kolom
  // mapel berbagi rata sisa lebar dan tidak terdesak kolom Nama/NISN,
  // berapa pun jumlah mapelnya. No 3%, Nama 16%, NISN 9% (cukup untuk
  // 10 digit tanpa terpotong), Rata-rata 6%, sisanya dibagi rata mapel.
  // Ledger padat (>14 mapel, mis. Fase F banyak pilihan) mengecilkan
  // kolom tetap dan huruf kepala kolom agar mapel kebagian ruang lebih.
  const dense = columns.length > 14;
  const fixedWidths = dense
    ? { no: "2.5%", name: "13%", nisn: "8%", average: "5%", subjects: 71.5 }
    : { no: "3%", name: "16%", nisn: "9%", average: "6%", subjects: 66 };
  const subjectColumnWidth = columns.length
    ? `${fixedWidths.subjects / columns.length}%`
    : undefined;
  const abbreviationLegend = ledgerAbbreviationLegend(columns);
  const [paperSize, setPaperSize] = usePaperSize();

  const classAverages = columns.map((_, columnIndex) => {
    const filled = rows
      .map((row) => row.scores[columnIndex])
      .filter((score): score is number => score !== null);
    if (!filled.length) return null;
    return Math.round((filled.reduce((sum, score) => sum + score, 0) / filled.length) * 10) / 10;
  });

  return (
    <Stack className="ledger-view">
      <PageHeader
        eyebrow="REKAP NILAI AKHIR"
        title="Ledger Wali Kelas"
        description="Nilai akhir seluruh peserta didik rombel dalam satu tabel, sama dengan nilai pada rapor. Nilai tampil bulat seperti cetakan PDF; kolom Rata-rata memakai satu desimal."
        className="no-print"
        actions={(
          <Button variant="primary" onClick={() => printWithPaperSize(paperSize, "landscape")} disabled={!rows.length}>
            <Printer size={17} /> Cetak / Simpan PDF
          </Button>
        )}
      />

      <Card className="grid gap-4 p-5 md:grid-cols-2 lg:grid-cols-3 no-print">
        <Field label="Rombel">
          <SelectInput value={selectedRombelId} onChange={(event) => onRombelChange(event.target.value)}>
            {!groups.length ? <option value="">Belum ada rombel pada periode ini</option> : null}
            {groups.map((group) => (
              <option key={group.rombelId} value={group.rombelId}>{group.label}</option>
            ))}
          </SelectInput>
        </Field>
        <PaperSizeField value={paperSize} onChange={setPaperSize} />
        <div className="flex items-center gap-3 rounded-xl border border-app-border bg-app-surface-muted/40 px-4 py-3">
          <BookOpenText size={18} className="shrink-0 text-app-blue" />
          <p className="text-[12px] leading-5 text-app-muted">
            {rows.length} peserta didik · {columns.length} mata pelajaran
            {hiddenCount ? ` · ${hiddenCount} mata pelajaran disembunyikan dari rapor rombel ini (tidak jadi kolom ledger)` : ""}
            {unassignedCount ? ` · termasuk ${unassignedCount} peserta yang belum ditetapkan rombelnya` : ""}
          </p>
        </div>
      </Card>

      {hiddenCount ? (
        <Notice className="no-print" icon={<BookOpenText size={18} />} title="Ada mata pelajaran yang disembunyikan">
          Mata pelajaran yang disembunyikan untuk rombel ini tidak tampil di rapor, PDF, maupun ledger. Pengaturannya ada di menu Rapor &amp; PDF; nilai yang sudah tersimpan tidak terhapus.
        </Notice>
      ) : null}

      {!rows.length ? (
        <EmptyState
          icon={<BookOpenText size={22} />}
          title="Belum ada peserta didik pada rombel ini"
          description="Ledger terisi otomatis begitu peserta didik terdaftar pada rombel ini di periode aktif."
          className="no-print"
        />
      ) : (
        <div className="ledger-book">
          <article className="ledger-sheet">
            <header className="ledger-header">
              <p>{schoolName}</p>
              <h2>LEDGER NILAI AKHIR</h2>
              <p>
                {rombelLabel} · Tahun Ajaran {academicYear} · Semester {semester} ({semester === 1 ? "Ganjil" : "Genap"})
                {homeroomTeacher ? ` · Wali Kelas: ${homeroomTeacher}` : ""}
              </p>
            </header>
            <div className="ledger-table-wrap">
              <table className={cn("ledger-table", dense && "ledger-table-dense")}>
                <colgroup>
                  <col style={{ width: fixedWidths.no }} />
                  <col style={{ width: fixedWidths.name }} />
                  <col style={{ width: fixedWidths.nisn }} />
                  {columns.map((column) => (
                    <col key={column.code} style={{ width: subjectColumnWidth }} />
                  ))}
                  <col style={{ width: fixedWidths.average }} />
                </colgroup>
                <thead>
                  <tr>
                    <th>No.</th>
                    <th className="ledger-col-name">Nama Peserta Didik</th>
                    <th>NISN</th>
                    {columns.map((column) => (
                      <th key={column.code} title={`${column.name} (${column.groupName})`}>
                        {ledgerShortLabel(column)}
                      </th>
                    ))}
                    <th>Rata-rata</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={row.studentId}>
                      <td>{index + 1}</td>
                      <td className="ledger-student-name">{row.name}</td>
                      <td className="ledger-nisn">{row.nisn}</td>
                      {row.scores.map((score, columnIndex) => (
                        <td key={columns[columnIndex].code} className={cn(score === null && "ledger-empty-cell")}>
                          {formatPrintFinalScore(score)}
                        </td>
                      ))}
                      <td className="ledger-average-cell">{formatAverage(row.average)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3}>Rata-rata kelas</td>
                    {classAverages.map((value, columnIndex) => (
                      <td key={columns[columnIndex].code}>{formatAverage(value)}</td>
                    ))}
                    <td className="ledger-average-cell">
                      {formatAverage(
                        rows.some((row) => row.average !== null)
                          ? Math.round(
                              (rows.reduce((sum, row) => sum + (row.average ?? 0), 0)
                                / rows.filter((row) => row.average !== null).length) * 10,
                            ) / 10
                          : null,
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="ledger-footnote">
              Nilai akhir adalah rata-rata nilai TP yang dinilai ditambah ASAS sebagai komponen ke-7, dibulatkan seperti cetakan rapor. Tanda “-” berarti belum ada nilai atau mata pelajaran pilihan itu tidak diambil peserta didik.
              {abbreviationLegend ? ` ${abbreviationLegend}` : ""}
            </p>
            <SignatureBlock
              leftLabel="Wali Kelas"
              leftName={homeroomTeacher && homeroomTeacher !== "Belum ditetapkan" ? homeroomTeacher : ""}
              leftNip={homeroomNip}
              schoolName={schoolName}
              principalName={principalName}
              principalNip={principalNip}
              reportPlace={reportPlace}
              reportDate={reportDate}
            />
          </article>
        </div>
      )}
    </Stack>
  );
}
