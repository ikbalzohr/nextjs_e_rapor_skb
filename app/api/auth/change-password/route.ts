import {
  clearPasswordChangeCookie,
  createSession,
  getPasswordChangeSession,
  hashPassword,
  INITIAL_STAFF_PASSWORD,
} from "../../../../db/auth";
import { driveBootstrap, driveList, driveUpsert, numericId, periodId, text } from "../../../../db/database";
import { homeroomAssignmentDecision } from "../../../../db/homeroom-access";

const roleLabels = {
  admin: "Administrator",
  teacher: "Pamong / Tutor Pengampu",
  homeroom: "Wali Kelas",
} as const;

export async function POST(request: Request) {
  try {
    const pending = await getPasswordChangeSession(request);
    if (!pending) return Response.json({ error: "Sesi penggantian kata sandi telah berakhir. Silakan login kembali." }, { status: 401 });
    if (pending.role === "homeroom") {
      if (!pending.academicYear || !pending.semester) return Response.json({ error: "Sesi penggantian kata sandi telah berakhir. Silakan login kembali." }, { status: 401 });
      const { data } = await driveBootstrap(pending.academicYear, pending.semester);
      const decision = homeroomAssignmentDecision(
        data,
        periodId(pending.academicYear, pending.semester),
        pending,
      );
      if (!decision.allowed) {
        return Response.json({ code: decision.code, error: decision.message }, { status: 403 });
      }
    }

    const body = await request.json() as { newPassword?: string };
    const newPassword = body.newPassword?.trim() ?? "";
    if (!/^\d{4}$/.test(newPassword)) {
      return Response.json({ error: "Kata sandi baru harus terdiri dari tepat 4 digit." }, { status: 400 });
    }
    if (newPassword === INITIAL_STAFF_PASSWORD) {
      return Response.json({ error: "Kata sandi baru tidak boleh sama dengan kata sandi awal 1234." }, { status: 400 });
    }

    const rows = await driveList("PTK", { username_internal: pending.username });
    const user = rows.find((row) => numericId(row.ptk_id) === pending.userId);
    if (!user) return Response.json({ error: "Akun PTK tidak ditemukan." }, { status: 404 });

    const passwordHash = await hashPassword(newPassword);
    await driveUpsert("PTK", {
      ...user,
      password_hash: passwordHash,
      wajib_ganti_sandi: false,
      sandi_diubah_pada: new Date().toISOString(),
      diubah_pada: new Date().toISOString(),
    }, ["ptk_id"], { periodId: pending.academicYear && pending.semester ? `${pending.academicYear}-S${pending.semester}` : "ADMIN-GLOBAL", ptkId: text(user.ptk_id) });

    const sessionUser = {
      userId: pending.userId,
      username: pending.username,
      name: pending.name,
      email: pending.email,
      nip: pending.nip,
    };
    const session = await createSession(sessionUser, pending.academicYear, pending.semester, pending.role);
    const headers = new Headers({ "content-type": "application/json" });
    headers.append("set-cookie", session.cookie);
    headers.append("set-cookie", clearPasswordChangeCookie);
    return new Response(JSON.stringify({
      user: {
        id: sessionUser.userId,
        username: sessionUser.username,
        name: sessionUser.name,
        email: sessionUser.email,
        role: pending.role,
        roleLabel: roleLabels[pending.role],
      },
      period: pending.role === "admin" ? null : { academicYear: pending.academicYear, semester: pending.semester },
    }), { status: 200, headers });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Kata sandi belum berhasil diubah." }, { status: 500 });
  }
}