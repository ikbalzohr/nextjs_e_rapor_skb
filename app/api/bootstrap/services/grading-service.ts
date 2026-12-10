import {
  driveBootstrap,
  driveUpsert,
  entityId,
  numberValue,
  text,
  type DriveBootstrapData,
  type DriveOperation,
} from "../../../../db/database";
import { teacherCanGrade } from "../bootstrap-mapper";
import { rowId, runOperations, safeFragment } from "../bootstrap-shared";
import type { BootstrapBody, BootstrapServiceContext } from "../bootstrap-types";

// ID peserta di klien berbentuk numerik (numericId) sehingga nol di depan
// NISN hilang — mis. PD-0023252223 menjadi 23252223. Membangun kembali
// peserta_id dari angka itu ("PD-23252223") tidak cocok dengan baris
// aslinya, sehingga simpan nilai gagal 404 untuk peserta dengan NISN
// berawalan 0 (185 dari 388 peserta). Selesaikan selalu ke peserta_id
// asli dari data yang sudah dimuat — pola rowId yang sama dipakai
// student-service untuk elektif dan kehadiran.
function resolveParticipantId(data: DriveBootstrapData, studentId: number): string {
  if (!studentId) return "";
  return rowId(data.PESERTA_PERIODE ?? [], "peserta_id", studentId)
    || rowId(data.PESERTA_DIDIK ?? [], "peserta_id", studentId);
}

export async function handleGradingAction(
  body: BootstrapBody,
  context: BootstrapServiceContext,
): Promise<Response | null> {
  const { session, period, currentPeriodId, operationContext } = context;

  if (body.action === "scores") {
    const scoreItems = body.scoreItems ?? [];
    if (!scoreItems.length) return Response.json({ error: "Tidak ada perubahan nilai untuk disimpan." }, { status: 400 });
    if (scoreItems.length > 2000) return Response.json({ error: "Perubahan nilai terlalu banyak untuk satu kali penyimpanan." }, { status: 400 });
    if (session.role === "homeroom") return Response.json({ error: "Wali kelas tidak memiliki akses input nilai mapel." }, { status: 403 });

    const data = context.data ?? (await driveBootstrap(period.academicYear, period.semester)).data;
    const normalizedItems = scoreItems.map((item) => ({
      studentId: numberValue(item.studentId),
      participantId: resolveParticipantId(data, numberValue(item.studentId)),
      subjectCode: text(item.subjectCode),
      objectiveOrder: numberValue(item.objectiveOrder),
      tpId: text(item.tpId),
      score: Math.max(0, Math.min(100, numberValue(item.score))),
    }));
    if (normalizedItems.some((item) => !item.studentId || !item.subjectCode || !item.tpId)) {
      return Response.json({ error: "Terdapat data nilai yang tidak lengkap." }, { status: 400 });
    }
    if (normalizedItems.some((item) => !item.participantId)) {
      return Response.json({ error: "Peserta didik atau mata pelajaran tidak ditemukan." }, { status: 404 });
    }

    if (session.role === "teacher") {
      const teacherId = entityId("PTK", session.userId);
      const learners = data.PESERTA_PERIODE ?? [];
      const subjectRows = data.MAPEL ?? [];
      const assignmentRows = data.PENUGASAN ?? [];
      const learnerById = new Map(learners.map((row) => [text(row.peserta_id), row]));
      const subjectByCode = new Map(subjectRows.map((row) => [text(row.kode_mapel), row]));
      for (const item of normalizedItems) {
        const learner = learnerById.get(item.participantId);
        const subject = subjectByCode.get(item.subjectCode);
        if (!learner || !subject) return Response.json({ error: "Peserta didik atau mata pelajaran tidak ditemukan." }, { status: 404 });
        if (!teacherCanGrade(assignmentRows, teacherId, subject, learner, currentPeriodId)) {
          return Response.json({ error: "Terdapat nilai di luar penugasan aktif akun ini." }, { status: 403 });
        }
      }
    }

    const changedAt = new Date().toISOString();
    const operations: DriveOperation[] = normalizedItems.map((item) => ({
      action: "upsert",
      table: "NILAI",
      keys: ["periode_id", "peserta_id", "kode_mapel", "tp_id"],
      record: {
        nilai_id: `NIL-${safeFragment(currentPeriodId)}-${safeFragment(item.participantId)}-${safeFragment(item.subjectCode)}-${safeFragment(item.tpId)}`,
        periode_id: currentPeriodId,
        peserta_id: item.participantId,
        kode_mapel: item.subjectCode,
        tp_id: item.tpId,
        nilai: item.score,
        keterangan: item.score > 0 ? "Input E-Rapor" : "TP belum dinilai/tidak diajarkan",
        diubah_pada: changedAt,
      },
    }));
    await runOperations(operations, operationContext);
    return Response.json({ ok: true, count: operations.length });
  }

  // Nilai ASAS: satu nilai per peserta per mata pelajaran per periode,
  // komponen ke-7 nilai akhir mengikuti workbook Rapor SKB Buol. Disimpan
  // lewat upsert tunggal (seperti aksi "score"), bukan lewat RPC atomik —
  // daftar tabel yang diizinkan RPC belum mencakup nilai_asas.
  if (body.action === "asas") {
    const asasItems = body.asasItems ?? [];
    if (!asasItems.length) return Response.json({ error: "Tidak ada nilai ASAS untuk disimpan." }, { status: 400 });
    if (asasItems.length > 2000) return Response.json({ error: "Perubahan nilai ASAS terlalu banyak untuk satu kali penyimpanan." }, { status: 400 });
    if (session.role === "homeroom") return Response.json({ error: "Wali kelas tidak memiliki akses input nilai mapel." }, { status: 403 });

    const data = context.data ?? (await driveBootstrap(period.academicYear, period.semester)).data;
    const normalizedItems = asasItems.map((item) => ({
      studentId: numberValue(item.studentId),
      participantId: resolveParticipantId(data, numberValue(item.studentId)),
      subjectCode: text(item.subjectCode),
      score: Math.max(0, Math.min(100, numberValue(item.score))),
    }));
    if (normalizedItems.some((item) => !item.studentId || !item.subjectCode)) {
      return Response.json({ error: "Terdapat data nilai ASAS yang tidak lengkap." }, { status: 400 });
    }
    if (normalizedItems.some((item) => !item.participantId)) {
      return Response.json({ error: "Peserta didik atau mata pelajaran tidak ditemukan." }, { status: 404 });
    }

    if (session.role === "teacher") {
      const teacherId = entityId("PTK", session.userId);
      const learners = data.PESERTA_PERIODE ?? [];
      const subjectRows = data.MAPEL ?? [];
      const assignmentRows = data.PENUGASAN ?? [];
      const learnerById = new Map(learners.map((row) => [text(row.peserta_id), row]));
      const subjectByCode = new Map(subjectRows.map((row) => [text(row.kode_mapel), row]));
      for (const item of normalizedItems) {
        const learner = learnerById.get(item.participantId);
        const subject = subjectByCode.get(item.subjectCode);
        if (!learner || !subject) return Response.json({ error: "Peserta didik atau mata pelajaran tidak ditemukan." }, { status: 404 });
        if (!teacherCanGrade(assignmentRows, teacherId, subject, learner, currentPeriodId)) {
          return Response.json({ error: "Terdapat nilai ASAS di luar penugasan aktif akun ini." }, { status: 403 });
        }
      }
    }

    const changedAt = new Date().toISOString();
    for (const item of normalizedItems) {
      await driveUpsert("NILAI_ASAS", {
        nilai_asas_id: `ASA-${safeFragment(currentPeriodId)}-${safeFragment(item.participantId)}-${safeFragment(item.subjectCode)}`,
        periode_id: currentPeriodId,
        peserta_id: item.participantId,
        kode_mapel: item.subjectCode,
        nilai: item.score,
        keterangan: item.score > 0 ? "Input E-Rapor" : "ASAS belum dinilai",
        diubah_pada: changedAt,
      }, ["periode_id", "peserta_id", "kode_mapel"], operationContext);
    }
    return Response.json({ ok: true, count: normalizedItems.length });
  }

  if (body.action === "score") {
    const data = context.data ?? (await driveBootstrap(period.academicYear, period.semester)).data;
    const studentId = numberValue(body.studentId);
    const participantId = resolveParticipantId(data, studentId);
    const subjectCode = body.subjectCode ?? "DEMO";
    const objectiveOrder = body.objectiveOrder ?? (body.scoreIndex === undefined ? 0 : body.scoreIndex + 1);
    const tpIdValue = body.tpId || `DEMO-TP-${objectiveOrder}`;
    if (!studentId || !tpIdValue || body.score === undefined) return Response.json({ error: "Data nilai tidak lengkap." }, { status: 400 });
    if (!participantId) return Response.json({ error: "Peserta didik atau mata pelajaran tidak ditemukan." }, { status: 404 });
    if (session.role === "homeroom") return Response.json({ error: "Wali kelas tidak memiliki akses input nilai mapel." }, { status: 403 });

    if (session.role === "teacher") {
      const learner = (data.PESERTA_PERIODE ?? []).find((row) => text(row.peserta_id) === participantId);
      const subject = (data.MAPEL ?? []).find((row) => text(row.kode_mapel) === subjectCode);
      if (!learner || !subject) return Response.json({ error: "Peserta didik atau mata pelajaran tidak ditemukan." }, { status: 404 });
      const teacherId = entityId("PTK", session.userId);
      if (!teacherCanGrade(data.PENUGASAN ?? [], teacherId, subject, learner, currentPeriodId)) {
        return Response.json({ error: "Nilai berada di luar penugasan aktif akun ini." }, { status: 403 });
      }
    }

    const nilaiId = `NIL-${safeFragment(currentPeriodId)}-${safeFragment(participantId)}-${safeFragment(subjectCode)}-${safeFragment(tpIdValue)}`;
    await driveUpsert("NILAI", {
      nilai_id: nilaiId,
      periode_id: currentPeriodId,
      peserta_id: participantId,
      kode_mapel: subjectCode,
      tp_id: tpIdValue,
      nilai: Math.max(0, Math.min(100, numberValue(body.score))),
      keterangan: "Input E-Rapor",
      diubah_pada: new Date().toISOString(),
    }, ["periode_id", "peserta_id", "kode_mapel", "tp_id"], operationContext);
    return Response.json({ ok: true });
  }

  return null;
}
