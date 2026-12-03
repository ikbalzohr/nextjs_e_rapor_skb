import {
  createPasswordChangeSession,
  createSession,
  mustChangePasswordForStaff,
  type AppRole,
  verifyStaffPassword,
} from "../../../../db/auth";
import { booleanValue, driveList, numericId, periodId, text, type SheetRow } from "../../../../db/database";
import {
  HOMEROOM_ACCESS_LOCKED_CODE,
  HOMEROOM_ACCESS_LOCKED_MESSAGE,
  isHomeroomAccessOpen,
} from "../../../../db/homeroom-access";
import { isSupportedPeriod } from "../../../../db/periods";

const roleLabels: Record<AppRole, string> = {
  admin: "Administrator",
  teacher: "Pamong / Tutor Pengampu",
  homeroom: "Wali Kelas",
};

export async function POST(request: Request) {
  try {
    const body = await request.json() as { username?: string; password?: string; academicYear?: string | null; semester?: number | null; role?: AppRole };
    const username = body.username?.trim().toLowerCase() ?? "";
    const role = body.role;
    if (!username || !body.password || !role) {
      return Response.json({ error: "Peran, nama pengguna, dan kata sandi wajib diisi." }, { status: 400 });
    }

    // Admin bersifat global: login tidak membutuhkan periode. Peran admin
    // dicek dari PTK_PERIODE di periode mana pun, bukan dari satu periode
    // yang dipilih saat login.
    const isAdmin = role === "admin";
    const academicYear = isAdmin ? null : (body.academicYear ?? "");
    const semester = isAdmin ? null : Number(body.semester);
    if (!isAdmin) {
      if (!academicYear || semester === null || !(await isSupportedPeriod(academicYear, semester))) {
        return Response.json({ error: "Periode, peran, nama pengguna, dan kata sandi wajib diisi." }, { status: 400 });
      }
    }

    const staffRows = await driveList("PTK", { username_internal: username });
    const user = staffRows[0];
    if (!user || !booleanValue(user.aktif_global)) {
      return Response.json({ error: "Nama pengguna atau kata sandi tidak sesuai." }, { status: 401 });
    }
    if (!(await verifyStaffPassword(body.password, user))) {
      return Response.json({ error: "Nama PTK atau kata sandi tidak sesuai." }, { status: 401 });
    }

    const ptkId = text(user.ptk_id);
    let periodStaff: SheetRow | undefined;
    let eligible = false;

    if (isAdmin) {
      // Google Sheets can return checkbox values as the strings "TRUE"/"FALSE".
      // Filter boolean fields locally so login does not depend on the Apps Script
      // filter comparing a JSON boolean with a sheet string.
      const allPeriodStaff = await driveList("PTK_PERIODE", { ptk_id: ptkId });
      periodStaff = allPeriodStaff.find((row) => booleanValue(row.aktif) && text(row.peran) === "admin");
      eligible = Boolean(periodStaff);
    } else {
      const currentPeriodId = periodId(academicYear as string, semester as number);
      const periodStaffRows = await driveList("PTK_PERIODE", { periode_id: currentPeriodId, ptk_id: ptkId });
      periodStaff = periodStaffRows.find((row) => booleanValue(row.aktif));
      if (!periodStaff) return Response.json({ error: "Akun ini tidak aktif pada periode yang dipilih." }, { status: 403 });

      if (role === "teacher") {
        const assignments = await driveList("PENUGASAN", { periode_id: currentPeriodId, ptk_id: ptkId });
        eligible = assignments.some((row) => booleanValue(row.aktif));
      }
      if (role === "homeroom") {
        const homeroomAssignments = await driveList("WALI_KELAS", { periode_id: currentPeriodId, ptk_id: ptkId });
        eligible = homeroomAssignments.some((row) => booleanValue(row.aktif));
      }
    }
    if (!eligible) {
      return Response.json({ error: isAdmin
        ? `Akun ini tidak memiliki tugas sebagai ${roleLabels[role]} pada periode mana pun.`
        : `Akun ini tidak memiliki tugas sebagai ${roleLabels[role]} pada periode tersebut.` }, { status: 403 });
    }

    const identity = { nip: text(user.nip), name: text(user.nama_lengkap) };
    if (role === "homeroom" && !isHomeroomAccessOpen(identity, periodStaff)) {
      return Response.json({
        code: HOMEROOM_ACCESS_LOCKED_CODE,
        error: HOMEROOM_ACCESS_LOCKED_MESSAGE,
      }, { status: 403 });
    }

    const sessionUser = {
      userId: numericId(ptkId),
      username: text(user.username_internal),
      name: text(user.nama_lengkap),
      email: text(user.email_internal),
      nip: text(user.nip),
    };
    if (mustChangePasswordForStaff(user)) {
      const pendingSession = await createPasswordChangeSession(sessionUser, academicYear, semester, role);
      return Response.json({
        mustChangePassword: true,
        name: sessionUser.name,
        roleLabel: roleLabels[role],
        period: isAdmin ? null : { academicYear, semester },
      }, { headers: { "set-cookie": pendingSession.cookie } });
    }
    const session = await createSession(sessionUser, academicYear, semester, role);
    return Response.json({
      user: { id: sessionUser.userId, username: sessionUser.username, name: sessionUser.name, email: sessionUser.email, role, roleLabel: roleLabels[role] },
      period: isAdmin ? null : { academicYear, semester },
    }, { headers: { "set-cookie": session.cookie } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Login belum berhasil." }, { status: 500 });
  }
}
