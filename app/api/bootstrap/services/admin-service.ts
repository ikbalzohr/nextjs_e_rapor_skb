import {
  hashPassword,
  INITIAL_STAFF_PASSWORD,
  mustChangePasswordForStaff,
} from "../../../../db/auth";
import {
  booleanValue,
  driveDelete,
  driveUpsert,
  entityId,
  nextNumericId,
  numericId,
  text,
  type DriveOperation,
} from "../../../../db/database";
import {
  HOMEROOM_ACCESS_LOCKED_VALUE,
  HOMEROOM_ACCESS_OPEN_VALUE,
} from "../../../../db/homeroom-access";
import { rowId, runOperations } from "../bootstrap-shared";
import type { BootstrapBody, BootstrapServiceContext } from "../bootstrap-types";

export const ADMIN_ONLY_ACTIONS = new Set([
  "import",
  "sync",
  "settings",
  "staffPeriod",
  "homeroomAccess",
  "homeroom",
  "teachingAssignment",
  "upsertStaff",
  "resetStaffPassword",
  "deleteStaff",
  "deleteStudent",
  "upsertClassGroup",
  "deleteClassGroup",
  "upsertSubject",
  "deleteSubject",
  "upsertAssignment",
  "deleteAssignment",
  "reportLock",
]);

export async function handleAdminAction(
  body: BootstrapBody,
  context: BootstrapServiceContext,
): Promise<Response | null> {
  const { session, period, currentPeriodId, operationContext, data } = context;
  if (!data) throw new Error("Data bootstrap belum dimuat untuk operasi administrator.");

  if (body.action === "reportLock") {
    if (body.reportLocked === undefined) {
      return Response.json({ error: "Status penguncian rapor tidak lengkap." }, { status: 400 });
    }
    const existing = (data.KUNCI_RAPOR ?? []).find((row) =>
      text(row.periode_id) === currentPeriodId
        && !text(row.peserta_id)
        && !text(row.rombel_id),
    );
    const now = new Date().toISOString();
    await driveUpsert("KUNCI_RAPOR", {
      kunci_rapor_id: text(existing?.kunci_rapor_id) || `KR-${currentPeriodId}`,
      periode_id: currentPeriodId,
      peserta_id: null,
      rombel_id: null,
      terkunci: body.reportLocked,
      dikunci_oleh: body.reportLocked ? entityId("PTK", session.userId) : "",
      dikunci_pada: body.reportLocked ? now : "",
      catatan: body.reportLockNote ?? text(existing?.catatan),
      diubah_pada: now,
    }, ["kunci_rapor_id"], operationContext);
    return Response.json({ ok: true, reportLocked: body.reportLocked });
  }

  if (body.action === "settings" && body.settings) {
    const existing = (data.PENGATURAN ?? [])[0];
    await driveUpsert("PENGATURAN", {
      pengaturan_id: text(existing?.pengaturan_id) || `SET-${currentPeriodId}`,
      periode_id: currentPeriodId,
      nama_satuan: body.settings.schoolName ?? text(existing?.nama_satuan),
      npsn: body.settings.npsn ?? text(existing?.npsn),
      alamat: body.settings.address ?? text(existing?.alamat),
      kepala_satuan: body.settings.principalName ?? text(existing?.kepala_satuan),
      nip_kepala: body.settings.principalNip ?? text(existing?.nip_kepala),
      tempat_rapor: body.settings.reportPlace ?? (text(existing?.tempat_rapor) || "Buol"),
      tanggal_rapor: body.settings.reportDate ?? text(existing?.tanggal_rapor),
      fitur_aktif: true,
      diubah_pada: new Date().toISOString(),
    }, ["periode_id"], operationContext);
    return Response.json({ ok: true, period });
  }

  if (body.action === "upsertStaff" && body.staff) {
    const nip = (body.staff.nip ?? "").replace(/\s/g, "");
    const birthYear = (body.staff.birthYear ?? "").trim();
    if (birthYear && !/^\d{4}$/.test(birthYear)) {
      return Response.json({ error: "Tahun lahir harus terdiri dari 4 digit atau dikosongkan." }, { status: 400 });
    }
    const existingId = body.staff.id ? rowId(data.PTK ?? [], "ptk_id", body.staff.id) : "";
    const numeric = existingId ? numericId(existingId) : nextNumericId(data.PTK ?? [], "ptk_id");
    const ptkIdValue = existingId || entityId("PTK", numeric);
    const existing = (data.PTK ?? []).find((row) => text(row.ptk_id) === ptkIdValue);
    const username = text(existing?.username_internal) || `ptk${String(numeric).padStart(2, "0")}`;
    const periodStaff = (data.PTK_PERIODE ?? []).find((row) =>
      text(row.periode_id) === currentPeriodId && text(row.ptk_id) === ptkIdValue,
    );
    const existingPasswordHash = text(existing?.password_hash);
    const passwordHash = existingPasswordHash || await hashPassword(INITIAL_STAFF_PASSWORD);

    await runOperations([
      {
        action: "upsert",
        table: "PTK",
        keys: ["ptk_id"],
        record: {
          ptk_id: ptkIdValue,
          username_internal: username,
          nama_lengkap: body.staff.name,
          nip,
          tahun_lahir: birthYear,
          jabatan: body.staff.position,
          peran_default: body.staff.role,
          aktif_global: true,
          email_internal: text(existing?.email_internal) || `${username}@skb-mopani.local`,
          password_hash: passwordHash,
          wajib_ganti_sandi: existing ? mustChangePasswordForStaff(existing) : true,
          sandi_diubah_pada: text(existing?.sandi_diubah_pada),
          diubah_pada: new Date().toISOString(),
        },
      },
      {
        action: "upsert",
        table: "PTK_PERIODE",
        keys: ["periode_id", "ptk_id"],
        record: {
          ptk_periode_id: text(periodStaff?.ptk_periode_id) || `${currentPeriodId}-${ptkIdValue}`,
          periode_id: currentPeriodId,
          ptk_id: ptkIdValue,
          peran: body.staff.role,
          aktif: true,
          paket_akses: text(periodStaff?.paket_akses) || HOMEROOM_ACCESS_LOCKED_VALUE,
          diubah_pada: new Date().toISOString(),
        },
      },
    ], operationContext);
    return Response.json({ ok: true, userId: numeric });
  }

  if (body.action === "resetStaffPassword") {
    if (!body.userId) return Response.json({ error: "Akun PTK tidak ditemukan." }, { status: 400 });
    const ptkIdValue = rowId(data.PTK ?? [], "ptk_id", body.userId);
    const existing = (data.PTK ?? []).find((row) => text(row.ptk_id) === ptkIdValue);
    if (!existing) return Response.json({ error: "Akun PTK tidak ditemukan." }, { status: 404 });
    const passwordHash = await hashPassword(INITIAL_STAFF_PASSWORD);
    await driveUpsert("PTK", {
      ...existing,
      password_hash: passwordHash,
      wajib_ganti_sandi: true,
      sandi_diubah_pada: "",
      diubah_pada: new Date().toISOString(),
    }, ["ptk_id"], operationContext);
    return Response.json({ ok: true, resetToInitial: true });
  }

  if (body.action === "deleteStaff") {
    if (!body.userId) return Response.json({ error: "Akun PTK tidak ditemukan." }, { status: 400 });
    if (body.userId === session.userId) {
      return Response.json({ error: "Akun yang sedang digunakan tidak dapat dihapus dari periode aktif." }, { status: 400 });
    }
    const ptkIdValue = rowId(data.PTK ?? [], "ptk_id", body.userId);
    const operations: DriveOperation[] = [
      ...(data.PENUGASAN ?? []).filter((row) => text(row.ptk_id) === ptkIdValue).map((row) => ({
        action: "delete" as const,
        table: "PENUGASAN" as const,
        where: { penugasan_id: row.penugasan_id },
      })),
      ...(data.WALI_KELAS ?? []).filter((row) => text(row.ptk_id) === ptkIdValue).map((row) => ({
        action: "delete" as const,
        table: "WALI_KELAS" as const,
        where: { wali_kelas_id: row.wali_kelas_id },
      })),
      { action: "delete", table: "PTK_PERIODE", where: { periode_id: currentPeriodId, ptk_id: ptkIdValue } },
    ];
    await runOperations(operations, operationContext);
    return Response.json({ ok: true });
  }

  if (body.action === "upsertClassGroup" && body.classGroup) {
    const existingId = body.classGroup.id ? rowId(data.ROMBEL ?? [], "rombel_id", body.classGroup.id) : "";
    const numeric = existingId ? Number(existingId.replace(/\D/g, "")) : nextNumericId(data.ROMBEL ?? [], "rombel_id");
    const rombelId = existingId || entityId("ROM", numeric);
    const existingPeriod = (data.ROMBEL_PERIODE ?? []).find((row) => text(row.rombel_id) === rombelId);
    await runOperations([
      {
        action: "upsert",
        table: "ROMBEL",
        keys: ["rombel_id"],
        record: {
          rombel_id: rombelId,
          kode_rombel: body.classGroup.code,
          program: body.classGroup.program,
          kelas_kelompok: body.classGroup.className,
          fase: body.classGroup.phase,
          aktif_global: true,
          diubah_pada: new Date().toISOString(),
        },
      },
      {
        action: "upsert",
        table: "ROMBEL_PERIODE",
        keys: ["periode_id", "rombel_id"],
        record: {
          rombel_periode_id: text(existingPeriod?.rombel_periode_id) || `${currentPeriodId}-${rombelId}`,
          periode_id: currentPeriodId,
          rombel_id: rombelId,
          aktif: body.classGroup.isActive ?? true,
          diubah_pada: new Date().toISOString(),
        },
      },
    ], operationContext);
    return Response.json({ ok: true, classGroupId: numeric });
  }

  if (body.action === "deleteClassGroup") {
    const rombelId = body.classGroupId ? rowId(data.ROMBEL ?? [], "rombel_id", body.classGroupId) : "";
    if (!rombelId) return Response.json({ error: "Rombel tidak ditemukan." }, { status: 400 });
    const group = (data.ROMBEL ?? []).find((row) => text(row.rombel_id) === rombelId);
    const operations: DriveOperation[] = [
      ...(data.WALI_KELAS ?? []).filter((row) => text(row.rombel_id) === rombelId).map((row) => ({
        action: "delete" as const,
        table: "WALI_KELAS" as const,
        where: { wali_kelas_id: row.wali_kelas_id },
      })),
      ...(data.PENUGASAN ?? []).filter((row) =>
        text(row.kelas_kelompok) === text(group?.kelas_kelompok) && text(row.program) === text(group?.program),
      ).map((row) => ({
        action: "delete" as const,
        table: "PENUGASAN" as const,
        where: { penugasan_id: row.penugasan_id },
      })),
      { action: "delete", table: "ROMBEL_PERIODE", where: { periode_id: currentPeriodId, rombel_id: rombelId } },
    ];
    await runOperations(operations, operationContext);
    return Response.json({ ok: true });
  }

  if (body.action === "upsertSubject" && body.subject) {
    const existingId = body.subject.id ? rowId(data.MAPEL ?? [], "mapel_id", body.subject.id) : "";
    const numeric = existingId ? Number(existingId.replace(/\D/g, "")) : nextNumericId(data.MAPEL ?? [], "mapel_id");
    const mapelId = existingId || entityId("MAP", numeric);
    const existingPeriod = (data.MAPEL_PERIODE ?? []).find((row) => text(row.mapel_id) === mapelId);
    await runOperations([
      {
        action: "upsert",
        table: "MAPEL",
        keys: ["mapel_id"],
        record: {
          mapel_id: mapelId,
          kode_mapel: body.subject.code,
          nama_mapel: body.subject.name,
          program: body.subject.program,
          fase: body.subject.phase,
          kelompok_mapel: body.subject.groupName,
          aktif_global: true,
          diubah_pada: new Date().toISOString(),
        },
      },
      {
        action: "upsert",
        table: "MAPEL_PERIODE",
        keys: ["periode_id", "mapel_id"],
        record: {
          mapel_periode_id: text(existingPeriod?.mapel_periode_id) || `${currentPeriodId}-${mapelId}`,
          periode_id: currentPeriodId,
          mapel_id: mapelId,
          aktif: body.subject.isActive ?? true,
          diubah_pada: new Date().toISOString(),
        },
      },
    ], operationContext);
    return Response.json({ ok: true, subjectId: numeric });
  }

  if (body.action === "deleteSubject") {
    const numeric = body.subject?.id ?? body.assignment?.subjectId;
    const mapelId = numeric ? rowId(data.MAPEL ?? [], "mapel_id", numeric) : "";
    if (!mapelId) return Response.json({ error: "Mata pelajaran tidak ditemukan." }, { status: 400 });
    const operations: DriveOperation[] = [
      ...(data.PENUGASAN ?? []).filter((row) => text(row.mapel_id) === mapelId).map((row) => ({
        action: "delete" as const,
        table: "PENUGASAN" as const,
        where: { penugasan_id: row.penugasan_id },
      })),
      { action: "delete", table: "MAPEL_PERIODE", where: { periode_id: currentPeriodId, mapel_id: mapelId } },
    ];
    await runOperations(operations, operationContext);
    return Response.json({ ok: true });
  }

  if (body.action === "upsertAssignment" && body.assignment) {
    const existingId = body.assignment.id ? rowId(data.PENUGASAN ?? [], "penugasan_id", body.assignment.id) : "";
    const numeric = existingId ? Number(existingId.replace(/\D/g, "")) : nextNumericId(data.PENUGASAN ?? [], "penugasan_id");
    const assignmentId = existingId || entityId("TGS", numeric);
    const ptkIdValue = rowId(data.PTK ?? [], "ptk_id", body.assignment.userId);
    const mapelId = rowId(data.MAPEL ?? [], "mapel_id", body.assignment.subjectId);
    const subject = (data.MAPEL ?? []).find((row) => text(row.mapel_id) === mapelId);
    if (!ptkIdValue || !mapelId || !subject) {
      return Response.json({ error: "PTK atau mata pelajaran penugasan tidak ditemukan." }, { status: 400 });
    }
    await driveUpsert("PENUGASAN", {
      penugasan_id: assignmentId,
      periode_id: currentPeriodId,
      ptk_id: ptkIdValue,
      mapel_id: mapelId,
      program: text(subject.program),
      kelas_kelompok: body.assignment.className,
      aktif: true,
      diubah_pada: new Date().toISOString(),
    }, ["penugasan_id"], operationContext);
    return Response.json({ ok: true, assignmentId: numeric });
  }

  if (body.action === "deleteAssignment") {
    const assignmentId = body.assignmentId ? rowId(data.PENUGASAN ?? [], "penugasan_id", body.assignmentId) : "";
    if (!assignmentId) return Response.json({ error: "Penugasan tidak ditemukan." }, { status: 400 });
    await driveDelete("PENUGASAN", { penugasan_id: assignmentId }, operationContext);
    return Response.json({ ok: true });
  }

  if (body.action === "staffPeriod") {
    const ptkIdValue = body.userId ? rowId(data.PTK ?? [], "ptk_id", body.userId) : "";
    const row = (data.PTK_PERIODE ?? []).find((item) =>
      text(item.periode_id) === currentPeriodId && text(item.ptk_id) === ptkIdValue,
    );
    if (!ptkIdValue || body.isActive === undefined || !row) {
      return Response.json({ error: "Status PTK tidak lengkap." }, { status: 400 });
    }
    await driveUpsert("PTK_PERIODE", {
      ...row,
      periode_id: currentPeriodId,
      ptk_id: ptkIdValue,
      aktif: body.isActive,
      diubah_pada: new Date().toISOString(),
    }, ["periode_id", "ptk_id"], operationContext);
    return Response.json({ ok: true });
  }

  if (body.action === "homeroomAccess") {
    const ptkIdValue = body.userId ? rowId(data.PTK ?? [], "ptk_id", body.userId) : "";
    const staffRow = (data.PTK ?? []).find((row) => text(row.ptk_id) === ptkIdValue);
    const periodStaff = (data.PTK_PERIODE ?? []).find((row) =>
      text(row.periode_id) === currentPeriodId && text(row.ptk_id) === ptkIdValue,
    );
    const hasHomeroomAssignment = (data.WALI_KELAS ?? []).some((row) =>
      text(row.periode_id) === currentPeriodId
        && text(row.ptk_id) === ptkIdValue
        && booleanValue(row.aktif),
    );
    if (!ptkIdValue || !staffRow || !periodStaff || body.homeroomAccessOpen === undefined) {
      return Response.json({ error: "Pengaturan akses Wali Kelas tidak lengkap." }, { status: 400 });
    }
    if (!hasHomeroomAssignment) {
      return Response.json({ error: "PTK ini belum memiliki penugasan Wali Kelas pada periode aktif." }, { status: 400 });
    }
    await driveUpsert("PTK_PERIODE", {
      ...periodStaff,
      periode_id: currentPeriodId,
      ptk_id: ptkIdValue,
      paket_akses: body.homeroomAccessOpen ? HOMEROOM_ACCESS_OPEN_VALUE : HOMEROOM_ACCESS_LOCKED_VALUE,
      diubah_pada: new Date().toISOString(),
    }, ["periode_id", "ptk_id"], operationContext);
    return Response.json({ ok: true, homeroomAccessOpen: body.homeroomAccessOpen });
  }

  if (body.action === "homeroom") {
    const rombelId = body.classGroupId ? rowId(data.ROMBEL ?? [], "rombel_id", body.classGroupId) : "";
    const ptkIdValue = body.userId ? rowId(data.PTK ?? [], "ptk_id", body.userId) : "";
    if (!rombelId || !ptkIdValue) return Response.json({ error: "Data wali kelas tidak lengkap." }, { status: 400 });
    const existing = (data.WALI_KELAS ?? []).find((row) => text(row.rombel_id) === rombelId);
    await driveUpsert("WALI_KELAS", {
      wali_kelas_id: text(existing?.wali_kelas_id) || entityId("WK", nextNumericId(data.WALI_KELAS ?? [], "wali_kelas_id")),
      periode_id: currentPeriodId,
      rombel_id: rombelId,
      ptk_id: ptkIdValue,
      aktif: true,
      diubah_pada: new Date().toISOString(),
    }, ["periode_id", "rombel_id"], operationContext);
    return Response.json({ ok: true });
  }

  if (body.action === "teachingAssignment") {
    const assignmentId = body.assignmentId ? rowId(data.PENUGASAN ?? [], "penugasan_id", body.assignmentId) : "";
    const ptkIdValue = body.userId ? rowId(data.PTK ?? [], "ptk_id", body.userId) : "";
    const existing = (data.PENUGASAN ?? []).find((row) => text(row.penugasan_id) === assignmentId);
    if (!assignmentId || !ptkIdValue || !existing) {
      return Response.json({ error: "Data pengampu tidak lengkap." }, { status: 400 });
    }
    await driveUpsert("PENUGASAN", {
      ...existing,
      ptk_id: ptkIdValue,
      diubah_pada: new Date().toISOString(),
    }, ["penugasan_id"], operationContext);
    return Response.json({ ok: true });
  }

  return null;
}
