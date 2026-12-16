// Logika murni impor nilai Excel satu rombel: pemetaan baris/kolom
// file ke sel nilai (TP + ASAS). Dipisah dari komponen dan pustaka
// Excel supaya bisa dites tanpa browser/database.

export type ScoreCellParse =
  | { kind: "empty" }
  | { kind: "value"; value: number }
  | { kind: "invalid" };

// Satu sel nilai dari file: kosong berarti tidak diubah, angka 0–100
// (desimal koma atau titik, mengikuti Excel Indonesia) berarti nilai,
// selain itu tidak valid dan harus menghalangi simpan.
export function parseScoreCell(raw: string): ScoreCellParse {
  const trimmed = raw.trim();
  if (!trimmed) return { kind: "empty" };
  const normalized = trimmed.replace(/\s+/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(normalized)) return { kind: "invalid" };
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0 || value > 100) return { kind: "invalid" };
  return { kind: "value", value };
}

// Label kepala kolom format Excel. Kode TP yang sama bisa muncul lebih
// dari sekali dalam satu mapel/semester; kemunculan berikutnya diberi
// akhiran (2), (3), … supaya kolom tetap bisa dicocokkan satu-satu
// saat file diimpor kembali.
export function excelTemplateHeaders(objectiveCodes: string[]): string[] {
  const seen = new Map<string, number>();
  const headers = objectiveCodes.map((code) => {
    const count = (seen.get(code) ?? 0) + 1;
    seen.set(code, count);
    return count === 1 ? code : `${code} (${count})`;
  });
  return ["NISN", "Nama Peserta Didik", ...headers, "ASAS"];
}

// Pencocokan label kepala kolom tidak peka huruf besar/kecil dan spasi,
// supaya "TP1.1" dari file guru tetap cocok dengan "TP 1.1" format.
export function normalizeExcelHeader(label: string): string {
  return label.trim().toUpperCase().replace(/\s+/g, "");
}

export type ExcelImportStudent = { id: number; nisn: string };

export type ExcelImportCell = {
  studentId: number;
  nisn: string;
  // Indeks kolom nilai: 0..jumlahTP-1 untuk TP, jumlahTP untuk ASAS.
  column: number;
  columnLabel: string;
  raw: string;
  parse: ScoreCellParse;
};

export type ExcelImportPlan = {
  // Baris kepala kolom (NISN) ditemukan di file.
  headerFound: boolean;
  // Sel tidak kosong yang terpetakan ke peserta + kolom nilai.
  cells: ExcelImportCell[];
  // NISN peserta rombel yang cocok dengan baris file.
  matchedStudentIds: number[];
  // NISN di file yang tidak ada di rombel terpilih.
  unknownNisn: string[];
  // Label kolom file yang tidak dikenal (bukan NISN/Nama/TP/ASAS).
  unknownColumns: string[];
  // Sel kosong pada baris peserta yang cocok (tidak diubah).
  emptyCells: number;
};

// Petakan isi sheet (baris × kolom teks) ke sel nilai rombel terpilih.
// Baris kepala adalah baris pertama yang memuat sel "NISN"; baris di
// atasnya (judul dsb.) diabaikan. Baris peserta dicocokkan lewat NISN
// persis, atau tanpa nol di depan bila unik (NISN yang terketik sebagai
// angka di Excel kehilangan nol depannya).
export function planExcelImport(
  rows: string[][],
  students: ExcelImportStudent[],
  objectiveCodes: string[],
): ExcelImportPlan {
  const empty: ExcelImportPlan = {
    headerFound: false,
    cells: [],
    matchedStudentIds: [],
    unknownNisn: [],
    unknownColumns: [],
    emptyCells: 0,
  };
  const headerRowIndex = rows.findIndex((row) =>
    row.some((cell) => normalizeExcelHeader(cell) === "NISN"));
  if (headerRowIndex < 0) return empty;

  const header = rows[headerRowIndex];
  const expectedHeaders = excelTemplateHeaders(objectiveCodes);
  // Label ternormalisasi -> indeks kolom nilai (TP…, lalu ASAS terakhir).
  const valueColumnByLabel = new Map<string, number>();
  expectedHeaders.slice(2).forEach((label, index) => {
    valueColumnByLabel.set(normalizeExcelHeader(label), index);
  });

  let nisnColumn = -1;
  const fileValueColumns: Array<{ fileColumn: number; valueColumn: number; label: string }> = [];
  const unknownColumns: string[] = [];
  header.forEach((label, fileColumn) => {
    const normalized = normalizeExcelHeader(label);
    if (!normalized) return;
    if (normalized === "NISN") {
      nisnColumn = fileColumn;
      return;
    }
    if (normalized.startsWith("NAMA")) return;
    const valueColumn = valueColumnByLabel.get(normalized);
    if (valueColumn === undefined) {
      unknownColumns.push(label.trim());
      return;
    }
    fileValueColumns.push({ fileColumn, valueColumn, label: expectedHeaders[valueColumn + 2] });
  });

  const studentByNisn = new Map(students.map((student) => [student.nisn.trim(), student]));
  const studentByNisnNoLeadingZeros = new Map<string, ExcelImportStudent | null>();
  for (const student of students) {
    const key = student.nisn.trim().replace(/^0+/, "");
    studentByNisnNoLeadingZeros.set(key, studentByNisnNoLeadingZeros.has(key) ? null : student);
  }

  const cells: ExcelImportCell[] = [];
  const matchedStudentIds = new Set<number>();
  const unknownNisn: string[] = [];
  let emptyCells = 0;

  for (const row of rows.slice(headerRowIndex + 1)) {
    const nisn = (row[nisnColumn] ?? "").trim();
    if (!nisn) continue;
    const student = studentByNisn.get(nisn)
      ?? studentByNisnNoLeadingZeros.get(nisn.replace(/^0+/, ""))
      ?? undefined;
    if (!student) {
      if (!unknownNisn.includes(nisn)) unknownNisn.push(nisn);
      continue;
    }
    matchedStudentIds.add(student.id);
    for (const { fileColumn, valueColumn, label } of fileValueColumns) {
      const raw = (row[fileColumn] ?? "").trim();
      if (!raw) {
        emptyCells += 1;
        continue;
      }
      cells.push({
        studentId: student.id,
        nisn: student.nisn,
        column: valueColumn,
        columnLabel: label,
        raw,
        parse: parseScoreCell(raw),
      });
    }
  }

  return {
    headerFound: true,
    cells,
    matchedStudentIds: [...matchedStudentIds],
    unknownNisn,
    unknownColumns,
    emptyCells,
  };
}
