import {
  createPasswordChangeSession,
  createSession,
  mustChangePasswordForStaff,
  type AppRole,
  verifyStaffPassword,
} from "../../../../db/auth";
import { booleanValue, driveList, numericId, periodId, text } from "../../../../db/database";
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
    const body = await request.json() as { username?: string; password?: string; academicYear?: string; semester?: number; role?: AppRole };
    const username = body.username?.trim().toLowerCase() ?? "";
    const semester = Number(body.semester);
    const academicYear = body.academicYear ?? "";
    const role = body.role;
    if (!username || !body.password || !role || !(await isSupportedPeriod(academicYear, semester))) {
      return Response.json({ error: "Periode, peran, nama pengguna, dan kata sandi wajib diisi." }, { status: 400 });
    }

    const currentPeriodId = periodId(academicYear, semester);
    const staffRows = await driveList("PTK", { username_internal: username });
    const user = staffRows[0];
    if (!user || !booleanValue(user.aktif_global)) {
      return Response.json({ error: "Nama pengguna atau kata sandi tidak sesuai." }, { status: 401 });
    }
    if (!(await verifyStaffPassword(body.password, user))) {
      return Response.json({ error: "Nama PTK atau kata sandi tidak sesuai." }, { status: 401 });
    }

    const ptkId = text(user.ptk_id);
    // Google Sheets can return checkbox values as the strings "TRUE"/"FALSE".
    // Filter boolean fields locally so login does not depend on the Apps Script
    // filter comparing a JSON boolean with a sheet string.
    const periodStaffRows = await driveList("PTK_PERIODE", { periode_id: currentPeriodId, ptk_id: ptkId });
    const periodStaff = periodStaffRows.find((row) => booleanValue(row.aktif));
    if (!periodStaff) return Response.json({ error: "Akun ini tidak aktif pada periode yang dipilih." }, { status: 403 });

    let eligible = role === "admin" && text(periodStaff.peran) === "admin";
    if (role === "teacher") {
      const assignments = await driveList("PENUGASAN", { periode_id: currentPeriodId, ptk_id: ptkId });
      eligible = assignments.some((row) => booleanValue(row.aktif));
    }
    if (role === "homeroom") {
      const homeroomAssignments = await driveList("WALI_KELAS", { periode_id: currentPeriodId, ptk_id: ptkId });
      eligible = homeroomAssignments.some((row) => booleanValue(row.aktif));
    }
    if (!eligible) return Response.json({ error: `Akun ini tidak memiliki tugas sebagai ${roleLabels[role]} pada periode tersebut.` }, { status: 403 });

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
        period: { academicYear, semester },
      }, { headers: { "set-cookie": pendingSession.cookie } });
    }
    const session = await createSession(sessionUser, academicYear, semester, role);
    return Response.json({
      user: { id: sessionUser.userId, username: sessionUser.username, name: sessionUser.name, email: sessionUser.email, role, roleLabel: roleLabels[role] },
      period: { academicYear, semester },
    }, { headers: { "set-cookie": session.cookie } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Login belum berhasil." }, { status: 500 });
  }
}