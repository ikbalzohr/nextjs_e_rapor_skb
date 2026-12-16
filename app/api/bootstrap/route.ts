import { getAuthSession } from "../../../db/auth";
import {
  atpFromSheets,
  databaseProviderLabel,
  driveBootstrap,
  periodId,
} from "../../../db/database";
import { homeroomAssignmentDecision } from "../../../db/homeroom-access";
import { resolveEffectivePeriod } from "../../../db/periods";
import {
  assignmentCoversClass,
  mapDriveData,
  type Period,
} from "./bootstrap-mapper";
import { operationContext, periodReportLockState } from "./bootstrap-shared";
import type { BootstrapBody, BootstrapServiceContext } from "./bootstrap-types";
import { ADMIN_ONLY_ACTIONS, handleAdminAction } from "./services/admin-service";
import { handleGradingAction } from "./services/grading-service";
import { handleStudentAction } from "./services/student-service";

export async function GET(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session) return Response.json({ error: "Sesi login tidak ditemukan. Silakan login kembali." }, { status: 401 });

    // Periode kerja efektif: admin memakai periode yang diminta eksplisit
    // (misalnya dari dropdown ganti periode), teacher/homeroom wajib memakai
    // periode sesi. Query tanpa periode untuk admin ditolak bila sesi admin
    // tidak membawa periode, supaya data tidak pernah dimuat tanpa filter.
    const url = new URL(request.url);
    const effective = await resolveEffectivePeriod(session, {
      academicYear: url.searchParams.get("academicYear") ?? undefined,
      semester: url.searchParams.get("semester") ?? undefined,
    });
    if (!effective.ok) return Response.json({ error: effective.error }, { status: effective.status });

    const period = effective.period;
    const { data } = await driveBootstrap(period.academicYear, period.semester);

    if (session.role === "homeroom") {
      const decision = homeroomAssignmentDecision(data, periodId(period.academicYear, period.semester), session);
      if (!decision.allowed) return Response.json({ code: decision.code, error: decision.message }, { status: 403 });
    }

    const mapped = mapDriveData(data, period, session.role, session.userId);
    const allAtpModules = atpFromSheets(data);
    const atpModules = session.role === "teacher"
      ? allAtpModules.filter((module) => mapped.assignments.some((assignment) =>
        assignment.subjectCode === module.subjectCode
          && assignmentCoversClass(assignment.className, module.grade, assignment.program),
      ))
      : allAtpModules;

    return Response.json({
      ...mapped,
      periods: data.PERIODE ?? [],
      atpModules,
      database: {
        provider: databaseProviderLabel(),
        connected: true,
        loadedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Gagal memuat database E-Rapor." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session) return Response.json({ error: "Sesi login tidak ditemukan. Silakan login kembali." }, { status: 401 });

    const body = await request.json() as BootstrapBody;
    const effective = await resolveEffectivePeriod(session, {
      academicYear: body.academicYear,
      semester: body.semester,
    });
    if (!effective.ok) return Response.json({ error: effective.error }, { status: effective.status });
    const period: Period = effective.period;
    const currentPeriodId = periodId(period.academicYear, period.semester);

    let verifiedHomeroomData;
    if (session.role === "homeroom") {
      verifiedHomeroomData = (await driveBootstrap(period.academicYear, period.semester)).data;
      const decision = homeroomAssignmentDecision(verifiedHomeroomData, currentPeriodId, session);
      if (!decision.allowed) return Response.json({ code: decision.code, error: decision.message }, { status: 403 });
    }

    const data = verifiedHomeroomData ?? (await driveBootstrap(period.academicYear, period.semester)).data;
    const context: BootstrapServiceContext = {
      session,
      period,
      currentPeriodId,
      operationContext: operationContext(session, currentPeriodId),
      data,
    };

    const reportLock = periodReportLockState(data, currentPeriodId);
    const lockedActions = new Set(["score", "scores", "asas", "attendance", "studentElectives"]);
    if (reportLock.locked && body.action && lockedActions.has(body.action)) {
      return Response.json({
        code: "REPORT_PERIOD_LOCKED",
        error: "Rapor periode ini sudah dikunci. Buka kunci terlebih dahulu untuk mengubah nilai, kehadiran, catatan, atau mata pelajaran pilihan.",
      }, { status: 423 });
    }

    const gradingResponse = await handleGradingAction(body, context);
    if (gradingResponse) return gradingResponse;

    if (body.action && ADMIN_ONLY_ACTIONS.has(body.action) && session.role !== "admin") {
      return Response.json({ error: "Tindakan ini hanya dapat dilakukan administrator." }, { status: 403 });
    }

    const adminResponse = await handleAdminAction(body, context);
    if (adminResponse) return adminResponse;

    const studentResponse = await handleStudentAction(body, context);
    if (studentResponse) return studentResponse;

    return Response.json({ error: "Tidak ada data untuk disimpan." }, { status: 400 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Gagal menyimpan data E-Rapor." },
      { status: 500 },
    );
  }
}
