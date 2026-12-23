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

// Batas tahun ajaran input nilai wali kelas (permintaan tutor
// 2026-12-17): hak menginput nilai semua mapel rombelnya hanya untuk
// pengisian nilai tahun pelajaran 2024/2025 dan 2025/2026. Di periode
// lain (termasuk tahun berjalan) wali kelas hanya melihat nilai;
// pengisian nilai lewat guru pengampu mapelnya.
export const HOMEROOM_GRADE_ACADEMIC_YEARS = ["2024/2025", "2025/2026"] as const;

export function homeroomCanInputGradesInYear(academicYear: string): boolean {
  return (HOMEROOM_GRADE_ACADEMIC_YEARS as readonly string[]).includes(String(academicYear ?? "").trim());
}

// Wali kelas boleh menginput nilai semua mata pelajaran, tetapi hanya
// untuk peserta didik yang terdaftar pada rombel binaannya di periode
// sesi. Peserta yang belum ditetapkan rombelnya (mis. peserta salinan
// periode lama 2024/2025 yang rombel_id-nya kosong, keluhan tutor
// 2026-12-23) tetap boleh diinput wali kelas yang membina rombel
// program + kelas yang sama, supaya daftarnya tidak kosong dan nilai
// lama tetap bisa diisi; peserta rombel wali kelas lain tetap ditolak.
// Rombel Paket A kelas_kelompok-nya "Paket A" sedangkan peserta
// kelasnya I-VI, jadi kesamaan dengan nama program ikut diterima.
export function homeroomCanGradeStudent(
  homeroomRows: Row[],
  homeroomPtkId: string,
  currentPeriodId: string,
  learner: Row,
  rombelRows: Row[] = [],
): boolean {
  if (!homeroomPtkId) return false;
  const learnerPeriodId = textValue(learner.periode_id);
  if (learnerPeriodId && learnerPeriodId !== currentPeriodId) return false;
  const ownRombelIds = new Set(
    homeroomRows
      .filter((row) =>
        booleanFlag(row.aktif)
          && textValue(row.periode_id) === currentPeriodId
          && textValue(row.ptk_id) === homeroomPtkId)
      .map((row) => textValue(row.rombel_id)),
  );
  const learnerRombelId = textValue(learner.rombel_id);
  if (learnerRombelId) return ownRombelIds.has(learnerRombelId);
  const learnerProgram = textValue(learner.program);
  const learnerClass = textValue(learner.kelas_kelompok);
  if (!learnerProgram || !learnerClass) return false;
  return rombelRows.some((row) =>
    ownRombelIds.has(textValue(row.rombel_id))
      && textValue(row.program) === learnerProgram
      && (textValue(row.kelas_kelompok) === learnerClass
        || textValue(row.kelas_kelompok) === learnerProgram),
  );
}
