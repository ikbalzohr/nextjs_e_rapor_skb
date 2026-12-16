import { getAuthSession } from "../../../../db/auth";
import { driveBootstrap, periodId } from "../../../../db/database";
import { homeroomAssignmentDecision } from "../../../../db/homeroom-access";

const roleLabels = {
  admin: "Administrator",
  teacher: "Pamong / Tutor Pengampu",
  homeroom: "Wali Kelas",
};

export async function GET(request: Request) {
  const session = await getAuthSession(request);
  if (!session) return Response.json({ authenticated: false }, { status: 401 });
  if (session.role === "homeroom") {
    // Homeroom selalu membawa periode; bila tidak ada, sesi dianggap tidak valid.
    if (!session.academicYear || !session.semester) return Response.json({ authenticated: false }, { status: 401 });
    const { data } = await driveBootstrap(session.academicYear, session.semester);
    const decision = homeroomAssignmentDecision(
      data,
      periodId(session.academicYear, session.semester),
      session,
    );
    if (!decision.allowed) {
      return Response.json({ authenticated: false, code: decision.code, error: decision.message }, { status: 403 });
    }
  }
  return Response.json({
    authenticated: true,
    user: { id: session.userId, username: session.username, name: session.name, email: session.email, role: session.role, roleLabel: roleLabels[session.role] },
    // Admin global tidak terikat periode: periode sesi null, periode kerja
    // dipilih di dalam dashboard.
    period: session.role === "admin" ? null : { academicYear: session.academicYear, semester: session.semester },
  });
}
