import {
  booleanValue,
  driveTransaction,
  entityId,
  nextNumericId,
  numberValue,
  numericId,
  text,
  type DriveBootstrapData,
  type DriveOperation,
  type SheetRow,
} from "../../../db/database";
import type { IncomingStudent } from "./bootstrap-types";

export function rowId(rows: SheetRow[], field: string, numeric: number) {
  return text(rows.find((row) => numericId(row[field]) === numeric)?.[field]);
}

export function operationContext(session: { userId: number }, currentPeriodId: string) {
  return { periodId: currentPeriodId, ptkId: entityId("PTK", session.userId) };
}

export function safeFragment(value: string) {
  return value.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 80);
}

export function periodReportLockState(data: DriveBootstrapData, currentPeriodId: string) {
  const row = (data.KUNCI_RAPOR ?? []).find((item) =>
    text(item.periode_id) === currentPeriodId
      && !text(item.peserta_id)
      && !text(item.rombel_id),
  );
  return {
    locked: booleanValue(row?.terkunci),
    lockedBy: text(row?.dikunci_oleh),
    lockedAt: text(row?.dikunci_pada),
    note: text(row?.catatan),
  };
}

export async function runOperations(operations: DriveOperation[], context: SheetRow) {
  for (let index = 0; index < operations.length; index += 100) {
    await driveTransaction(operations.slice(index, index + 100), context);
  }
}

export function upsertStudentOperations(student: IncomingStudent, data: DriveBootstrapData, currentPeriodId: string) {
  const existing = (data.PESERTA_DIDIK ?? []).find((row) =>
    (student.id && numericId(row.peserta_id) === student.id) || (student.nisn && text(row.nisn) === student.nisn),
  );
  const participantId = existing
    ? text(existing.peserta_id)
    : entityId("PD", nextNumericId(data.PESERTA_DIDIK ?? [], "peserta_id"), 4);
  const periodRow = (data.PESERTA_PERIODE ?? []).find((row) => text(row.peserta_id) === participantId);
  const attendanceRow = (data.KEHADIRAN_CATATAN ?? []).find((row) => text(row.peserta_id) === participantId);
  const participantPeriodId = text(periodRow?.peserta_periode_id) || `PP-${currentPeriodId}-${participantId}`;
  const attendanceId = text(attendanceRow?.kehadiran_id) || `HDR-${currentPeriodId}-${participantId}`;
  const now = new Date().toISOString();
  const sick = Math.max(0, Math.trunc(numberValue(student.sick ?? periodRow?.sakit)));
  const permit = Math.max(0, Math.trunc(numberValue(student.permit ?? periodRow?.izin)));
  const absent = Math.max(0, Math.trunc(numberValue(student.absent ?? periodRow?.alpa)));
  const note = student.note ?? text(periodRow?.catatan_wali);

  const operations: DriveOperation[] = [
    {
      action: "upsert",
      table: "PESERTA_DIDIK",
      keys: ["peserta_id"],
      record: {
        peserta_id: participantId,
        nisn: student.nisn,
        nama_lengkap: student.name,
        jenis_kelamin: student.gender,
        // Agama hanya berubah bila dikirim eksplisit (form Data Master /
        // impor CSV berkolom agama); simpan kehadiran dan payload lama
        // tanpa agama tidak menimpa agama tersimpan. Peserta baru tanpa
        // agama mendapat bawaan Islam.
        agama: student.religion || text(existing?.agama) || "Islam",
        sumber_data: text(existing?.sumber_data) || "E-RAPOR",
        aktif_global: true,
        diubah_pada: now,
      },
    },
    {
      action: "upsert",
      table: "PESERTA_PERIODE",
      keys: ["periode_id", "peserta_id"],
      record: {
        peserta_periode_id: participantPeriodId,
        periode_id: currentPeriodId,
        peserta_id: participantId,
        program: student.program,
        kelas_kelompok: student.className,
        rombel_id: student.rombelId || text(periodRow?.rombel_id) || null,
        fase: student.phase,
        status: student.status,
        sakit: sick,
        izin: permit,
        alpa: absent,
        catatan_wali: note,
        mapel_pilihan: student.electiveSubjectCodes?.join(",") ?? text(periodRow?.mapel_pilihan),
        // Deskripsi kokurikuler hanya ditulis bila diisi: kolomnya berasal
        // dari migrasi 20261209130000 dan belum tentu sudah diterapkan di
        // proyek Supabase — mengikutsertakan kunci ini akan menggagalkan
        // seluruh penyimpanan siswa bila kolomnya belum ada.
        ...(student.cocurricularDescription ? { deskripsi_kokurikuler: student.cocurricularDescription } : {}),
        diubah_pada: now,
      },
    },
    {
      action: "upsert",
      table: "KEHADIRAN_CATATAN",
      keys: ["periode_id", "peserta_id"],
      record: {
        kehadiran_id: attendanceId,
        periode_id: currentPeriodId,
        peserta_id: participantId,
        sakit: sick,
        izin: permit,
        alpa: absent,
        catatan_wali: note,
        diubah_pada: now,
      },
    },
  ];
  return { participantId, operations };
}

// Kegiatan ekstrakurikuler disimpan di tabel EKSTRAKURIKULER (satu baris
// per kegiatan). Bila daftar kegiatan dikirim (mis. dari modal editor
// peserta didik), kegiatan lama pada periode ini diganti seluruhnya dengan
// daftar baru. Bila tidak dikirim (mis. impor CSV atau kehadiran), kegiatan
// yang sudah ada dibiarkan apa adanya.
export function extracurricularOperations(
  student: IncomingStudent,
  participantId: string,
  data: DriveBootstrapData,
  currentPeriodId: string,
) {
  const operations: DriveOperation[] = [];
  if (student.extracurricular === undefined) return operations;
  const now = new Date().toISOString();
  for (const row of data.EKSTRAKURIKULER ?? []) {
    if (text(row.peserta_id) === participantId && text(row.periode_id) === currentPeriodId) {
      operations.push({
        action: "delete",
        table: "EKSTRAKURIKULER",
        where: { ekstrakurikuler_id: text(row.ekstrakurikuler_id) },
      });
    }
  }
  student.extracurricular.forEach((activity, index) => {
    const name = text(activity.name).trim();
    if (!name) return;
    operations.push({
      action: "upsert",
      table: "EKSTRAKURIKULER",
      keys: ["ekstrakurikuler_id"],
      record: {
        ekstrakurikuler_id: `EK-${safeFragment(currentPeriodId)}-${safeFragment(participantId)}-${index}`,
        periode_id: currentPeriodId,
        peserta_id: participantId,
        nama_kegiatan: name,
        predikat: text(activity.predicate),
        deskripsi: text(activity.description),
        diubah_pada: now,
      },
    });
  });
  return operations;
}
