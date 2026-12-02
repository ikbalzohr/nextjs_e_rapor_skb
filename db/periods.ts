import { driveList, periodId, text } from "./database";

export type SupportedPeriod = {
  periodId: string;
  academicYear: string;
  semester: 1 | 2;
  label: string;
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
