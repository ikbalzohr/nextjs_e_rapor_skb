import {
  booleanValue,
  numericId,
  text,
  type DriveBootstrapData,
} from "./database";

// Kunci akses Wali Kelas (paket_akses homeroom_open/homeroom_locked)
// dihapus 2026-12-16 atas permintaan tutor: aplikasi sudah dibayar dan
// status kunci tidak mengikuti perubahan penugasan wali kelas. Login
// Wali Kelas kini cukup mensyaratkan akun aktif pada periode yang
// dipilih dan penugasan WALI_KELAS aktif pada periode itu. Kolom
// paket_akses di database dibiarkan apa adanya dan tidak lagi dibaca
// sebagai gerbang.

type HomeroomSessionIdentity = {
  userId: number;
};

export function homeroomAssignmentDecision(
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
  return { allowed: true, code: "HOMEROOM_ASSIGNED", message: "" };
}

