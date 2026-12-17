// Helper murni untuk tambah tahun ajaran / periode. Dipakai formulir
// Tambah Periode (klien), handler createPeriod (server), dan tes regresi
// supaya aturan validasinya satu sumber: tahun mulai + semester menjadi
// tahun ajaran "2028/2029", label, dan periode_id pola PER-2829-1
// (sama dengan periodId() di db/drive-api.ts).

export type ExistingPeriod = { academicYear: string; semester: number };

export type NewPeriodInput = {
  startYear: number;
  semester: number;
  existing: ExistingPeriod[];
};

export type NewPeriodValidation =
  | { ok: true; academicYear: string; semester: 1 | 2; periodId: string; label: string }
  | { ok: false; error: string };

export function academicYearFromStartYear(startYear: number) {
  return `${startYear}/${startYear + 1}`;
}

export function periodIdFromStartYear(startYear: number, semester: number) {
  const start = String(startYear).slice(2);
  const end = String(startYear + 1).slice(2);
  return `PER-${start}${end}-${semester}`;
}

export function periodLabel(academicYear: string, semester: number) {
  return `${academicYear} · Semester ${semester}`;
}

// Tahun mulai yang masuk akal untuk satuan pendidikan: empat digit dalam
// rentang wajar, bukan tahun lampau jauh atau masa depan jauh.
const MIN_START_YEAR = 2000;
const MAX_START_YEAR = 2100;

export function validateNewPeriod(input: NewPeriodInput): NewPeriodValidation {
  const { startYear, semester, existing } = input;
  if (!Number.isInteger(startYear) || startYear < MIN_START_YEAR || startYear > MAX_START_YEAR) {
    return { ok: false, error: `Tahun ajaran harus diisi tahun mulai empat digit antara ${MIN_START_YEAR} dan ${MAX_START_YEAR}, contoh 2028 untuk 2028/2029.` };
  }
  if (semester !== 1 && semester !== 2) {
    return { ok: false, error: "Semester harus 1 (Ganjil) atau 2 (Genap)." };
  }
  const academicYear = academicYearFromStartYear(startYear);
  const duplicate = existing.some(
    (period) => period.academicYear === academicYear && Number(period.semester) === semester,
  );
  if (duplicate) {
    return { ok: false, error: `Periode ${academicYear} Semester ${semester} sudah ada.` };
  }
  return {
    ok: true,
    academicYear,
    semester,
    periodId: periodIdFromStartYear(startYear, semester),
    label: periodLabel(academicYear, semester),
  };
}

// Usulan periode berikutnya sesudah periode terakhir yang ada, untuk nilai
// awal formulir: Semester 1 dilanjutkan Semester 2 tahun yang sama,
// Semester 2 dilanjutkan Semester 1 tahun ajaran berikutnya.
export function suggestNextPeriod(existing: ExistingPeriod[]): { startYear: number; semester: 1 | 2 } {
  const parsed = existing
    .map((period) => {
      const match = /^(\d{4})\/(\d{4})$/.exec(period.academicYear);
      return match ? { startYear: Number(match[1]), semester: Number(period.semester) } : null;
    })
    .filter((period): period is { startYear: number; semester: number } => period !== null)
    .sort((a, b) => a.startYear - b.startYear || a.semester - b.semester);
  const latest = parsed[parsed.length - 1];
  if (!latest) return { startYear: new Date().getFullYear(), semester: 1 };
  return latest.semester === 1
    ? { startYear: latest.startYear, semester: 2 }
    : { startYear: latest.startYear + 1, semester: 1 };
}

// Pilihan tahun mulai untuk dropdown formulir Tambah Periode (bukan
// ketik bebas): dari dua tahun sebelum periode/tahun berjalan paling
// awal sampai enam tahun sesudah yang paling akhir, supaya tahun ajaran
// berikutnya selalu tersedia tanpa membuka rentang yang tidak masuk akal.
export function startYearOptions(existing: ExistingPeriod[], currentYear = new Date().getFullYear()): number[] {
  const years = existing
    .map((period) => /^\d{4}/.exec(period.academicYear)?.[0])
    .filter((year): year is string => Boolean(year))
    .map(Number);
  const earliest = Math.min(currentYear, ...years);
  const latest = Math.max(currentYear, ...years);
  const options: number[] = [];
  for (let year = earliest - 2; year <= latest + 6; year += 1) options.push(year);
  return options;
}
