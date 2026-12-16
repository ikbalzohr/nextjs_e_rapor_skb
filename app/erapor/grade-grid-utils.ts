// Logika murni tabel input nilai massal (baris peserta didik × kolom
// TP + ASAS) dengan tempel blok sel dari Excel/Google Sheets.
// Dipisah dari komponen supaya bisa dites tanpa browser/database.

export type ScoreCellParse =
  | { kind: "empty" }
  | { kind: "value"; value: number }
  | { kind: "invalid" };

// Satu sel nilai: kosong berarti tidak diubah (khusus hasil tempel),
// angka 0–100 (desimal koma atau titik, mengikuti Excel Indonesia)
// berarti nilai, selain itu tidak valid dan harus menghalangi simpan.
export function parseScoreCell(raw: string): ScoreCellParse {
  const trimmed = raw.trim();
  if (!trimmed) return { kind: "empty" };
  const normalized = trimmed.replace(/\s+/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(normalized)) return { kind: "invalid" };
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0 || value > 100) return { kind: "invalid" };
  return { kind: "value", value };
}

// Teks tempelan spreadsheet: baris dipisah newline, kolom dipisah tab.
// Baris kosong di akhir (artefak salin Excel) dibuang; baris kosong di
// tengah dipertahankan supaya posisi baris tidak bergeser.
export function parsePastedGrid(text: string): string[][] {
  const rows = text.replace(/\r\n?/g, "\n").split("\n").map((row) => row.split("\t"));
  while (rows.length > 1 && rows[rows.length - 1].every((cell) => cell.trim() === "")) {
    rows.pop();
  }
  return rows;
}

export type PasteApplication = {
  // Sel yang benar-benar diterapkan: [baris, kolom, teks mentah].
  applied: Array<{ row: number; column: number; raw: string }>;
  // Sel tempelan yang jatuh di luar tabel (baris/kolom berlebih).
  skippedOutside: number;
};

// Petakan blok tempelan ke posisi tabel mulai dari sel fokus, seperti
// spreadsheet. Sel kosong pada tempelan dilewati (tidak mengubah nilai
// yang sudah ada); sel di luar batas tabel dihitung sebagai terlewat.
export function planPaste(
  paste: string[][],
  startRow: number,
  startColumn: number,
  rowCount: number,
  columnCount: number,
): PasteApplication {
  const applied: PasteApplication["applied"] = [];
  let skippedOutside = 0;
  paste.forEach((pasteRow, rowOffset) => {
    pasteRow.forEach((raw, columnOffset) => {
      const row = startRow + rowOffset;
      const column = startColumn + columnOffset;
      if (row < 0 || column < 0 || row >= rowCount || column >= columnCount) {
        if (raw.trim() !== "") skippedOutside += 1;
        return;
      }
      if (raw.trim() === "") return;
      applied.push({ row, column, raw });
    });
  });
  return { applied, skippedOutside };
}
