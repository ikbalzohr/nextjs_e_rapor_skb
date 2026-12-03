import { driveList, booleanValue, periodId, text } from "../../../../db/database";
import { type AppRole } from "../../../../db/auth";
import { isSupportedPeriod } from "../../../../db/periods";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const academicYear = url.searchParams.get("academicYear") ?? "";
    const semester = Number(url.searchParams.get("semester"));
    const role = url.searchParams.get("role") as AppRole | null;
    if (!role || !["admin", "teacher", "homeroom"].includes(role)) {
      return Response.json({ error: "Peran login tidak valid." }, { status: 400 });
    }

    // Admin bersifat global: daftar akun admin diambil dari PTK_PERIODE di
    // periode mana pun, tanpa membutuhkan periode yang dipilih.
    if (role === "admin") {
      const [allPeriodStaff, staffRows] = await Promise.all([
        driveList("PTK_PERIODE"),
        driveList("PTK"),
      ]);
      const adminIds = new Set(
        allPeriodStaff
          .filter((row) => booleanValue(row.aktif) && text(row.peran) === "admin")
          .map((row) => text(row.ptk_id)),
      );
      const accounts = staffRows
        .filter((row) => adminIds.has(text(row.ptk_id)) && booleanValue(row.aktif_global))
        .map((row) => ({
          username: text(row.username_internal),
          name: text(row.nama_lengkap),
          credentialReady: true,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, "id"));
      return Response.json({ accounts });
    }

    if (!(await isSupportedPeriod(academicYear, semester))) {
      return Response.json({ error: "Periode dan peran login tidak valid." }, { status: 400 });
    }

    const currentPeriodId = periodId(academicYear, semester);
    const [periodStaffRows, staffRows, roleRows] = await Promise.all([
      driveList("PTK_PERIODE", { periode_id: currentPeriodId }),
      driveList("PTK"),
      role === "teacher"
        ? driveList("PENUGASAN", { periode_id: currentPeriodId })
        : driveList("WALI_KELAS", { periode_id: currentPeriodId }),
    ]);
    const activePeriodStaff = periodStaffRows.filter((row) => booleanValue(row.aktif));
    const eligibleIds = new Set(roleRows.filter((row) => booleanValue(row.aktif)).map((row) => text(row.ptk_id)));

    const periodIds = new Set(activePeriodStaff.map((row) => text(row.ptk_id)));
    const accounts = staffRows
      .filter((row) => periodIds.has(text(row.ptk_id)) && eligibleIds.has(text(row.ptk_id)) && booleanValue(row.aktif_global))
      .map((row) => ({
        username: text(row.username_internal),
        name: text(row.nama_lengkap),
        credentialReady: true,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "id"));

    return Response.json({ accounts });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Daftar akun belum dapat dimuat." }, { status: 500 });
  }
}
