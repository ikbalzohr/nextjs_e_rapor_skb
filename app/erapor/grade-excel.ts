// Baca/tulis file Excel format nilai satu rombel memakai ExcelJS.
// Pustakanya dimuat dinamis saat tombol dipakai supaya tidak membebani
// bundle awal aplikasi.

import { excelTemplateHeaders } from "./grade-import-utils";

export type GradeExcelObjective = {
  code: string;
  moduleOrder: number;
  moduleTitle: string;
  description: string;
};

export type GradeExcelTemplateInput = {
  rombelLabel: string;
  grade: string;
  subjectCode: string;
  subjectName: string;
  semesterLabel: string;
  students: Array<{ nisn: string; name: string }>;
  objectives: GradeExcelObjective[];
};

// Format .xlsx: sheet "Nilai" berisi kepala kolom NISN, Nama Peserta
// Didik, satu kolom per TP (label kode TP), terakhir ASAS; baris
// peserta terisi NISN (teks, nol di depan utuh) dan nama, sel nilai
// kosong untuk diisi. Sheet "Keterangan" memuat petunjuk dan daftar
// TP (bab + deskripsi) supaya pengisi tahu tiap kolom TP apa.
export async function buildGradeExcelTemplate(input: GradeExcelTemplateInput): Promise<Blob> {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Nilai");
  const headers = excelTemplateHeaders(input.objectives.map((objective) => objective.code));

  sheet.columns = headers.map((header, index) => ({
    header,
    width: index === 0 ? 16 : index === 1 ? 34 : 11,
  }));
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCE9F5" } };
  headerRow.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  headerRow.height = 30;

  input.students.forEach((student) => {
    const row = sheet.addRow([student.nisn, student.name]);
    row.getCell(1).numFmt = "@";
  });

  // Bekukan kepala kolom dan kolom NISN+Nama saat digeser.
  sheet.views = [{ state: "frozen", xSplit: 2, ySplit: 1 }];
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } };

  // Petunjuk pengisian nilai 0–100 pada sel nilai (tidak mengunci file).
  for (let rowIndex = 2; rowIndex <= input.students.length + 1; rowIndex += 1) {
    for (let column = 3; column <= headers.length; column += 1) {
      sheet.getRow(rowIndex).getCell(column).dataValidation = {
        type: "decimal",
        operator: "between",
        formulae: [0, 100],
        allowBlank: true,
        showErrorMessage: true,
        errorTitle: "Nilai tidak valid",
        error: "Nilai harus angka 0 sampai 100. Sel kosong berarti tidak diubah.",
        promptTitle: "Nilai 0–100",
        prompt: "Isi nilai 0 sampai 100. Sel kosong berarti nilai lama tidak diubah.",
        showInputMessage: true,
      };
    }
  }

  const notes = workbook.addWorksheet("Keterangan");
  notes.columns = [{ width: 22 }, { width: 110 }];
  const noteRows: Array<[string, string]> = [
    ["Format nilai", `${input.subjectName} (${input.subjectCode})`],
    ["Rombel / Kelas", `${input.rombelLabel} · Kelas ${input.grade} · Semester ${input.semesterLabel}`],
    ["Cara mengisi", "Isi nilai pada sheet Nilai, kolom TP sampai ASAS. Nilai 0–100, desimal boleh koma atau titik. Sel kosong berarti nilai yang sudah ada tidak diubah."],
    ["Penting", "Jangan mengubah NISN dan nama kolom (TP …, ASAS) pada baris pertama sheet Nilai, supaya file bisa diimpor kembali."],
    ["Sesudah diisi", "Simpan file, lalu di E-Rapor klik Impor Excel pada rombel, kelas, dan mata pelajaran yang sama. Nilai tampil sebagai pratinjau dulu sebelum disimpan."],
    ["", ""],
    ["Kolom", "Tujuan pembelajaran"],
    ...input.objectives.map((objective, index): [string, string] => [
      headers[index + 2],
      `Bab ${objective.moduleOrder}. ${objective.moduleTitle} — ${objective.description}`,
    ]),
    ["ASAS", "Asesmen Sumatif Akhir Semester"],
  ];
  noteRows.forEach(([label, text]) => {
    const row = notes.addRow([label, text]);
    row.getCell(1).font = { bold: true };
    row.getCell(2).alignment = { wrapText: true, vertical: "top" };
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return value;
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    if ("result" in record) return cellText(record.result);
    if ("text" in record) return cellText(record.text);
    if (Array.isArray(record.richText)) {
      return record.richText
        .map((part) => cellText((part as Record<string, unknown>)?.text))
        .join("");
    }
  }
  return String(value);
}

// Baca file .xlsx menjadi baris × kolom teks dari sheet pertama yang
// memuat kepala kolom NISN (sheet Nilai pada format unduhan). Bila tidak
// ada sheet seperti itu, sheet pertama yang dipakai supaya pemetaan
// dapat melaporkan kepala kolom tidak ditemukan.
export async function readGradeExcelRows(file: File): Promise<string[][]> {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());

  const sheetRows = workbook.worksheets.map((sheet) => {
    const rows: string[][] = [];
    sheet.eachRow({ includeEmpty: true }, (row) => {
      const values = Array.isArray(row.values) ? row.values : [];
      // row.values ExcelJS berindeks mulai 1; indeks 0 selalu kosong.
      rows.push(Array.from(values.slice(1), (value) => cellText(value)));
    });
    return rows;
  });

  const withNisnHeader = sheetRows.find((rows) =>
    rows.some((row) => row.some((cell) => cell.trim().toUpperCase().replace(/\s+/g, "") === "NISN")));
  return withNisnHeader ?? sheetRows[0] ?? [];
}
