import {
  booleanValue,
  numericId,
  text,
  type DriveBootstrapData,
  type SheetRow,
} from "./database";

export const HOMEROOM_ACCESS_OPEN_VALUE = "homeroom_open";
export const HOMEROOM_ACCESS_LOCKED_VALUE = "homeroom_locked";
export const HOMEROOM_ACCESS_LOCKED_CODE = "HOMEROOM_ACCESS_LOCKED";
export const HOMEROOM_ACCESS_LOCKED_MESSAGE =
  "Akses Wali Kelas belum dibuka oleh Administrator. Silakan hubungi Administrator E-Rapor SKB Buol.";

type HomeroomIdentity = {
  nip?: string;
  name?: string;
};

type HomeroomSessionIdentity = HomeroomIdentity & {
  userId: number;
};

export function isHomeroomAccessOpen(_identity: HomeroomIdentity, periodStaff?: SheetRow) {
  return text(periodStaff?.paket_akses).trim().toLowerCase() === HOMEROOM_ACCESS_OPEN_VALUE;
}

export function homeroomAccessDecision(
  data: DriveBootstrapData,
  currentPeriodId: string,
  identity: HomeroomSessionIdentity,
) {
  const staff = (data.PTK ?? []).find((row) => numericId(row.ptk_id) === identity.userId);
  const ptkId = text(staff?.ptk_id);
  const periodStaff = (data.PTK_PERIODE ?? []).find((row) =>
    text(row.periode_id) === currentPeriodId && text(row.ptk_id) === ptkId,
  );
  const hasAssignment = (data.WALI_KELAS ?? []).some((row) =>
    text(row.periode_id) === currentPeriodId
      && text(row.ptk_id) === ptkId
      && booleanValue(row.aktif),
  );

  if (!staff || !booleanValue(staff.aktif_global) || !periodStaff || !booleanValue(periodStaff.aktif)) {
    return {
      allowed: false,
      code: "HOMEROOM_ACCOUNT_INACTIVE",
      message: "Akun ini tidak aktif pada periode yang dipilih.",
    };
  }
  if (!hasAssignment) {
    return {
      allowed: false,
      code: "HOMEROOM_ASSIGNMENT_REQUIRED",
      message: "Akun ini tidak memiliki tugas sebagai Wali Kelas pada periode tersebut.",
    };
  }
  if (!isHomeroomAccessOpen({
    nip: text(staff.nip) || identity.nip,
    name: text(staff.nama_lengkap) || identity.name,
  }, periodStaff)) {
    return {
      allowed: false,
      code: HOMEROOM_ACCESS_LOCKED_CODE,
      message: HOMEROOM_ACCESS_LOCKED_MESSAGE,
    };
  }
  return { allowed: true, code: "HOMEROOM_ACCESS_OPEN", message: "" };
}