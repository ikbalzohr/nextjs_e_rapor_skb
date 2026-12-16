// Logika murni hak wali kelas menginput nilai. Dipisah dari lapisan
// database supaya bisa dites tanpa koneksi (pola period-utils dan
// module-utils). Server tetap memeriksa ulang setiap penyimpanan.

type Row = Record<string, unknown>;

function textValue(value: unknown): string {
  return value === null || value === undefined ? "" : String(value);
}

function booleanFlag(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  const normalized = textValue(value).trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "ya";
}

// Wali kelas boleh menginput nilai semua mata pelajaran, tetapi hanya
// untuk peserta didik yang terdaftar pada rombel binaannya di periode
// sesi. Peserta tanpa rombel atau rombel wali kelas lain ditolak.
export function homeroomCanGradeStudent(
  homeroomRows: Row[],
  homeroomPtkId: string,
  currentPeriodId: string,
  learner: Row,
): boolean {
  const learnerRombelId = textValue(learner.rombel_id);
  if (!homeroomPtkId || !learnerRombelId) return false;
  const learnerPeriodId = textValue(learner.periode_id);
  if (learnerPeriodId && learnerPeriodId !== currentPeriodId) return false;
  return homeroomRows.some((row) =>
    booleanFlag(row.aktif)
      && textValue(row.periode_id) === currentPeriodId
      && textValue(row.ptk_id) === homeroomPtkId
      && textValue(row.rombel_id) === learnerRombelId,
  );
}
