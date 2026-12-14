import type { AuthSession } from "./auth";
import { booleanValue, driveList, periodId, text } from "./database";

export type SupportedPeriod = {
  periodId: string;
  academicYear: string;
  semester: 1 | 2;
  label: string;
  // Kolom periode.aktif: penentu periode bawaan saat login (hanya satu
  // yang aktif). Admin mengubahnya lewat tab Periode di Data Master.
  isActive: boolean;
};

export function isPeriodFormatValid(academicYear: string, semester: number) {
  return /^\d{4}\/\d{4}$/.test(academicYear) && (semester === 1 || semester === 2);
}

export async function listSupportedPeriods(): Promise<SupportedPeriod[]> {
  const rows = await driveList("PERIODE");
  return rows
    .map((row) => ({
      periodId: text(row.periode_id),
      academicYear: text(row.tahun_ajaran),
      semester: Number(row.semester) as 1 | 2,
      label: text(row.label) || `${text(row.tahun_ajaran)} · Semester ${Number(row.semester)}`,
      isActive: booleanValue(row.aktif),
    }))
    .filter((row) => row.periodId && isPeriodFormatValid(row.academicYear, row.semester))
    .sort((a, b) => a.academicYear.localeCompare(b.academicYear) || a.semester - b.semester);
}

export async function isSupportedPeriod(academicYear: string, semester: number) {
  if (!isPeriodFormatValid(academicYear, semester)) return false;
  const expectedId = periodId(academicYear, semester);
  const rows = await driveList("PERIODE", { periode_id: expectedId });
  return rows.some((row) =>
    text(row.periode_id) === expectedId
      && text(row.tahun_ajaran) === academicYear
      && Number(row.semester) === semester,
  );
}

export type RequestedPeriod = { academicYear?: unknown; semester?: unknown };

export type EffectivePeriodResult =
  | { ok: true; period: { academicYear: string; semester: number } }
  | { ok: false; status: 400 | 401 | 403; error: string };

function parseRequestedPeriod(requested: RequestedPeriod | null | undefined) {
  if (!requested) return null;
  const academicYear = typeof requested.academicYear === "string" ? requested.academicYear : "";
  const semester = Number(requested.semester);
  if (!academicYear || !Number.isInteger(semester)) return null;
  return { academicYear, semester };
}

/**
 * Menentukan periode kerja yang berlaku untuk satu request data.
 *
 * - Admin (scope global): boleh memakai periode apa pun yang didukung dan
 *   dikirim eksplisit oleh klien. Tanpa periode eksplisit, pakai periode
 *   sesi lama bila ada; bila tidak ada, request ditolak supaya query tidak
 *   pernah berjalan tanpa filter periode.
 * - Teacher / homeroom: wajib memakai periode sesi. Periode yang diminta
 *   berbeda dari periode sesi ditolak, jadi periode tidak bisa diganti
 *   lewat parameter request.
 */
export async function resolveEffectivePeriod(
  session: AuthSession,
  requested: RequestedPeriod | null | undefined,
): Promise<EffectivePeriodResult> {
  const parsed = parseRequestedPeriod(requested);
  if (session.role === "admin") {
    const candidate = parsed
      ?? (session.academicYear && session.semester ? { academicYear: session.academicYear, semester: session.semester } : null);
    if (!candidate) {
      return { ok: false, status: 400, error: "Periode kerja wajib dipilih." };
    }
    if (!(await isSupportedPeriod(candidate.academicYear, candidate.semester))) {
      return { ok: false, status: 400, error: "Periode kerja tidak valid." };
    }
    return { ok: true, period: candidate };
  }

  if (!session.academicYear || !session.semester) {
    return { ok: false, status: 401, error: "Sesi login tidak ditemukan. Silakan login kembali." };
  }
  const sessionPeriod = { academicYear: session.academicYear, semester: session.semester };
  if (parsed && (parsed.academicYear !== sessionPeriod.academicYear || parsed.semester !== sessionPeriod.semester)) {
    return { ok: false, status: 403, error: "Periode sesi tidak dapat diubah. Silakan login kembali untuk mengganti periode." };
  }
  return { ok: true, period: sessionPeriod };
}
