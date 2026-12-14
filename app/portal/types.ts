export type AppRole = "admin" | "teacher" | "homeroom";
export type Period = { academicYear: string; semester: number };
export type SignedInUser = { id: number; username: string; name: string; email: string; role: AppRole; roleLabel: string };
// Admin bersifat global: periode sesi null, periode kerja dipilih di dalam
// dashboard. Teacher / homeroom selalu membawa satu periode.
export type SessionState = { user: SignedInUser; period: Period | null };
export type LoginAccount = { username: string; name: string; credentialReady: boolean };
export type LockedHomeroomNotice = { name: string };
export type PasswordChangeNotice = { name: string; roleLabel: string; period: Period | null };
export type PeriodOption = Period & { periodId: string; label: string; isActive?: boolean };

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Administrator",
  teacher: "Pamong / Tutor",
  homeroom: "Wali Kelas",
};
