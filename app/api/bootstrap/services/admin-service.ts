import {
  hashPassword,
  INITIAL_STAFF_PASSWORD,
  mustChangePasswordForStaff,
} from "../../../../db/auth";
import {
  booleanValue,
  driveDelete,
  driveList,
  driveUpsert,
  entityId,
  nextNumericId,
  numberValue,
  numericId,
  text,
  type DriveOperation,
  type DriveTable,
  type SheetRow,
} from "../../../../db/database";
import { nextModuleOrder } from "../../../erapor/module-utils";
import {
  classesForProgram,
  isValidClassGroupScope,
  phaseForClassGroup,
} from "../../../erapor/student-utils";
import { validateNewPeriod } from "../../../erapor/period-utils";
import { teacherCanManageModule } from "../bootstrap-mapper";
import { rowId, runOperations } from "../bootstrap-shared";
import type { BootstrapBody, BootstrapServiceContext } from "../bootstrap-types";

export const ADMIN_ONLY_ACTIONS = new Set([
  "import",
  "sync",
  "settings",
  "staffPeriod",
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
  "createPeriod",
  "setActivePeriod",
]);
// upsertObjective TIDAK di sini: admin dan guru pengampu boleh menggunakannya.
// Guru dibatasi pada mapel penugasannya (diperiksa di handler di bawah);
// wali kelas tetap ditolak di sana. deleteObjective mengikuti hak yang
// sama. reportRowVisibility juga tidak di sini: admin dan wali kelas
// (hanya rombel binaannya) boleh menggunakannya; guru ditolak di handler.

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
    const currentYear = new Date().getFullYear();
    if (birthYear && (!/^\d{4}$/.test(birthYear) || Number(birthYear) < currentYear - 80 || Number(birthYear) > currentYear - 15)) {
      return Response.json({ error: `Tahun lahir harus antara ${currentYear - 80} dan ${currentYear - 15}, atau dikosongkan.` }, { status: 400 });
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
          paket_akses: text(periodStaff?.paket_akses),
          diubah_pada: new Date().toISOString(),
        },
      },
    ], operationContext);
    return Response.json({ ok: true, userId: numeric });
  }

  if (body.action === "resetStaffPassword") {
    if (!body.userId) return Response.json({ error: "Akun PTK tidak ditemukan." }, { status: 400 });
    if (body.userId === session.userId) {
      return Response.json({ error: "Kata sandi akun sendiri tidak dapat direset dari sini." }, { status: 400 });
    }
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
    // Tingkat rombel adalah dropdown (kelas program itu atau gabungan
    // program), bukan ketik bebas; fase diturunkan server dari tingkatnya.
    const groupProgram = text(body.classGroup.program).trim();
    const groupClass = text(body.classGroup.className).trim();
    if (!isValidClassGroupScope(groupProgram, groupClass)) {
      return Response.json({ error: `Tingkat "${groupClass || "-"}" tidak sah untuk ${groupProgram || "program ini"}. Pilihan tingkat yang benar: ${[...classesForProgram(groupProgram), `${groupProgram} (gabungan)`].join(", ")}.` }, { status: 400 });
    }
    body.classGroup.className = groupClass;
    body.classGroup.phase = phaseForClassGroup(groupProgram, groupClass);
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
    // Fase harus sah untuk programnya (Paket A: A-C; Paket B: D;
    // Paket C: E, F, E-F) agar kombinasi keliru seperti Paket C + "A-C"
    // tidak tersimpan. Semua fase mapel yang sudah ada termasuk himpunan ini.
    const subjectProgram = text(body.subject.program).trim();
    const subjectPhase = text(body.subject.phase).trim().toUpperCase();
    const validPhases = subjectProgram === "Paket A" ? ["A-C"] : subjectProgram === "Paket B" ? ["D"] : subjectProgram === "Paket C" ? ["E", "F", "E-F"] : [];
    if (!validPhases.includes(subjectPhase)) {
      return Response.json({ error: `Fase "${subjectPhase || "-"}" tidak sah untuk ${subjectProgram || "program ini"}. Pilihan fase yang benar: ${validPhases.join(", ") || "-"}.` }, { status: 400 });
    }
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
          program: subjectProgram,
          fase: subjectPhase,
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
    // Kelas penugasan harus kelas program mapelnya atau gabungan program
    // (penugasan satu program penuh), sama seperti dropdown di form.
    const assignmentProgram = text(subject.program).trim();
    const assignmentClass = text(body.assignment.className).trim();
    if (!isValidClassGroupScope(assignmentProgram, assignmentClass)) {
      return Response.json({ error: `Kelas penugasan "${assignmentClass || "-"}" tidak sah untuk ${assignmentProgram}. Pilihan kelas yang benar: ${[...classesForProgram(assignmentProgram), `${assignmentProgram} (gabungan)`].join(", ")}.` }, { status: 400 });
    }
    body.assignment.className = assignmentClass;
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

  // Buat satu Bab / Unit ATP baru pada sebuah mata pelajaran.
  // Dipakai dari alur Tambah ATP mandiri di Bank TP. Admin bebas; guru
  // pengampu hanya pada mapel penugasan aktifnya di periode ini; wali
  // kelas tidak.
  if (body.action === "createModule" && body.module) {
    if (session.role !== "admin" && session.role !== "teacher") {
      return Response.json({ error: "Wali kelas tidak dapat menambah ATP." }, { status: 403 });
    }
    const subjectCode = text(body.module.subjectCode).trim();
    const title = text(body.module.title).trim();
    const phase = text(body.module.phase).trim();
    const grade = text(body.module.grade).trim();
    const semester = text(body.module.semester).trim();
    if (!subjectCode) return Response.json({ error: "Mata pelajaran belum ditentukan." }, { status: 400 });
    if (!title) return Response.json({ error: "Nama ATP wajib diisi." }, { status: 400 });
    if (!phase || !grade) return Response.json({ error: "Fase dan kelas ATP belum ditentukan." }, { status: 400 });
    if (semester !== "Ganjil" && semester !== "Genap") {
      return Response.json({ error: "Semester ATP tidak valid." }, { status: 400 });
    }
    const subjectRow = (data.MAPEL ?? []).find((row) => text(row.kode_mapel) === subjectCode);
    if (!subjectRow) return Response.json({ error: "Mata pelajaran tidak ditemukan." }, { status: 400 });
    if (session.role === "teacher") {
      const teacherId = entityId("PTK", session.userId);
      if (!teacherCanManageModule(data.PENUGASAN ?? [], teacherId, subjectRow, grade, currentPeriodId)) {
        return Response.json({ error: "Mata pelajaran ini berada di luar penugasan Anda pada periode ini." }, { status: 403 });
      }
    }
    // Nama bab tidak boleh duplikat dalam lingkup mapel / fase / kelas /
    // semester yang sama.
    const titleClash = (data.ATP_MODUL ?? []).find((row) =>
      text(row.kode_mapel) === subjectCode
      && text(row.fase) === phase
      && text(row.kelas) === grade
      && text(row.semester) === semester
      && text(row.judul_modul).trim().toLowerCase() === title.toLowerCase(),
    );
    if (titleClash) return Response.json({ error: "Nama ATP sudah digunakan pada mata pelajaran, fase, kelas, dan semester ini." }, { status: 400 });
    // modul_id mengikuti pola data yang sudah ada: {kelas}-{urutan}-{slug},
    // mis. x-01-hakikat-ilmu-ekonomi-kebutuhan-dan-kelangkaan. Urutan
    // adalah nomor bab PER SEMESTER: nomor terbesar untuk mapel + fase +
    // kelas + semester yang sama + 1, jadi Semester Genap mulai lagi dari
    // Bab 1 dan bab baru di Ganjil tidak melompat karena bab Genap.
    const slug = title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60)
      .replace(/-+$/g, "") || "bab-baru";
    const taken = new Set((data.ATP_MODUL ?? []).map((row) => text(row.modul_id)));
    const gradeSlug = grade.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "x";
    const order = nextModuleOrder(
      (data.ATP_MODUL ?? []).map((row) => ({
        subjectCode: text(row.kode_mapel),
        phase: text(row.fase),
        grade: text(row.kelas),
        semester: text(row.semester),
        order: numberValue(row.urutan_modul),
      })),
      { subjectCode, phase, grade, semester },
    );
    // Nomor urut yang sama bisa muncul di semester lain; slug yang
    // membedakan modul_id. Bila slug-nya pun sama persis, tambahkan
    // akhiran angka pada slug — nomor babnya tidak ikut berubah.
    let moduleId = `${gradeSlug}-${String(order).padStart(2, "0")}-${slug}`;
    let suffix = 2;
    while (taken.has(moduleId)) {
      moduleId = `${gradeSlug}-${String(order).padStart(2, "0")}-${slug}-${suffix}`;
      suffix += 1;
    }
    await driveUpsert("ATP_MODUL", {
      modul_id: moduleId,
      fase: phase,
      nama_mapel: text(subjectRow.nama_mapel),
      kode_mapel: subjectCode,
      kelas: grade,
      semester,
      urutan_modul: order,
      judul_modul: title,
    }, ["modul_id"], operationContext);
    return Response.json({ ok: true, moduleId });
  }

  // Ubah judul satu Bab / Unit ATP yang sudah ada. Admin bebas; guru
  // pengampu hanya pada mapel penugasan aktifnya di periode ini; wali
  // kelas tidak. Judul tidak boleh duplikat dalam lingkup mapel / fase /
  // kelas / semester yang sama (bab yang diedit sendiri lolos).
  if (body.action === "updateModule") {
    if (session.role !== "admin" && session.role !== "teacher") {
      return Response.json({ error: "Wali kelas tidak dapat mengubah ATP." }, { status: 403 });
    }
    const moduleId = text(body.moduleId).trim();
    const title = text(body.moduleTitle).trim();
    if (!moduleId) return Response.json({ error: "Bab / unit ATP tidak ditemukan." }, { status: 400 });
    if (!title) return Response.json({ error: "Nama ATP wajib diisi." }, { status: 400 });
    const moduleRow = (data.ATP_MODUL ?? []).find((row) => text(row.modul_id) === moduleId);
    if (!moduleRow) return Response.json({ error: "Bab / unit ATP tidak ditemukan." }, { status: 404 });
    if (session.role === "teacher") {
      const teacherId = entityId("PTK", session.userId);
      const subjectRow = (data.MAPEL ?? []).find((row) => text(row.kode_mapel) === text(moduleRow.kode_mapel));
      if (!subjectRow || !teacherCanManageModule(data.PENUGASAN ?? [], teacherId, subjectRow, moduleRow.kelas, currentPeriodId)) {
        return Response.json({ error: "Bab / unit ATP ini berada di luar mata pelajaran penugasan Anda pada periode ini." }, { status: 403 });
      }
    }
    const titleClash = (data.ATP_MODUL ?? []).find((row) =>
      text(row.modul_id) !== moduleId
      && text(row.kode_mapel) === text(moduleRow.kode_mapel)
      && text(row.fase) === text(moduleRow.fase)
      && text(row.kelas) === text(moduleRow.kelas)
      && text(row.semester) === text(moduleRow.semester)
      && text(row.judul_modul).trim().toLowerCase() === title.toLowerCase(),
    );
    if (titleClash) return Response.json({ error: "Nama ATP sudah digunakan pada mata pelajaran, fase, kelas, dan semester ini." }, { status: 400 });
    await driveUpsert("ATP_MODUL", {
      ...moduleRow,
      judul_modul: title,
    }, ["modul_id"], operationContext);
    return Response.json({ ok: true, moduleId });
  }

  // Hapus satu Bab / Unit ATP beserta TP-TP di dalamnya.
  // PENGAMAN (wajib): bila ada TP di bab ini yang sudah punya nilai, hapus
  // DITOLAK — nilai yang sudah diinput tidak boleh ikut terhapus diam-diam.
  // Karena bab/TP berlaku lintas periode, penjaga memeriksa nilai di SEMUA
  // periode (bukan hanya periode aktif) lewat daftar nilai mapel itu.
  // Bila belum ada nilai, TP dihapus eksplisit berurutan baru babnya,
  // supaya perilaku sama di semua penyedia database (tanpa mengandalkan
  // cascade FK). Admin bebas; guru pengampu hanya pada mapel penugasan
  // aktifnya di periode ini; wali kelas tidak.
  if (body.action === "deleteModule") {
    if (session.role !== "admin" && session.role !== "teacher") {
      return Response.json({ error: "Wali kelas tidak dapat menghapus ATP." }, { status: 403 });
    }
    const moduleId = text(body.moduleId).trim();
    if (!moduleId) return Response.json({ error: "Bab / unit ATP tidak ditemukan." }, { status: 400 });
    const moduleRow = (data.ATP_MODUL ?? []).find((row) => text(row.modul_id) === moduleId);
    if (!moduleRow) return Response.json({ error: "Bab / unit ATP tidak ditemukan." }, { status: 404 });
    if (session.role === "teacher") {
      const teacherId = entityId("PTK", session.userId);
      const subjectRow = (data.MAPEL ?? []).find((row) => text(row.kode_mapel) === text(moduleRow.kode_mapel));
      if (!subjectRow || !teacherCanManageModule(data.PENUGASAN ?? [], teacherId, subjectRow, moduleRow.kelas, currentPeriodId)) {
        return Response.json({ error: "Bab / unit ATP ini berada di luar mata pelajaran penugasan Anda pada periode ini." }, { status: 403 });
      }
    }
    const moduleObjectives = (data.TUJUAN_PEMBELAJARAN ?? []).filter((row) => text(row.modul_id) === moduleId);
    const objectiveIds = new Set(moduleObjectives.map((row) => text(row.tp_id)));
    // Penjaga lintas periode: bila pengecekan ini gagal, penghapusan ikut
    // gagal (fail-closed) supaya nilai tidak terhapus tanpa penjaga.
    const subjectScores = await driveList("NILAI", { kode_mapel: text(moduleRow.kode_mapel) });
    const scoredCount = subjectScores.filter((row) => objectiveIds.has(text(row.tp_id))).length;
    if (scoredCount > 0) {
      return Response.json({
        error: `Bab / unit ATP ini tidak dapat dihapus karena sudah ada ${scoredCount} nilai tersimpan pada TP di dalamnya.`,
      }, { status: 400 });
    }
    const operations: DriveOperation[] = [
      ...moduleObjectives.map((row) => ({
        action: "delete" as const,
        table: "TUJUAN_PEMBELAJARAN" as const,
        where: { tp_id: text(row.tp_id) },
      })),
      { action: "delete", table: "ATP_MODUL", where: { modul_id: moduleId } },
    ];
    await runOperations(operations, operationContext);
    return Response.json({ ok: true, moduleId, deletedObjectives: moduleObjectives.length });
  }

  // Tambah / edit satu Tujuan Pembelajaran (TP) pada sebuah bab ATP.
  // TP tersimpan di tabel tujuan_pembelajaran; babnya harus sudah ada di
  // tabel atp_modul. Kode TP wajib unik dalam bab yang sama.
  // Admin bebas; guru pengampu hanya pada mapel penugasan aktifnya di
  // periode ini (cakupan yang sama dengan teacherCanGrade); wali kelas tidak.
  if (body.action === "upsertObjective" && body.objective) {
    if (session.role !== "admin" && session.role !== "teacher") {
      return Response.json({ error: "Wali kelas tidak dapat menambah atau mengubah TP." }, { status: 403 });
    }
    const moduleRow = (data.ATP_MODUL ?? []).find((row) => text(row.modul_id) === text(body.objective?.moduleId));
    if (!moduleRow) return Response.json({ error: "Bab / unit ATP tidak ditemukan." }, { status: 400 });
    if (session.role === "teacher") {
      const teacherId = entityId("PTK", session.userId);
      const subjectRow = (data.MAPEL ?? []).find((row) => text(row.kode_mapel) === text(moduleRow.kode_mapel));
      if (!subjectRow || !teacherCanManageModule(data.PENUGASAN ?? [], teacherId, subjectRow, moduleRow.kelas, currentPeriodId)) {
        return Response.json({ error: "Bab / unit ATP ini berada di luar mata pelajaran penugasan Anda pada periode ini." }, { status: 403 });
      }
    }
    const code = text(body.objective.code).trim();
    const description = text(body.objective.description).trim();
    if (!code) return Response.json({ error: "Kode TP wajib diisi." }, { status: 400 });
    if (!description) return Response.json({ error: "Tujuan pembelajaran wajib diisi." }, { status: 400 });
    const jp = Math.max(0, numberValue(body.objective.jp));
    const moduleObjectives = (data.TUJUAN_PEMBELAJARAN ?? []).filter((row) => text(row.modul_id) === text(moduleRow.modul_id));
    const codeClash = moduleObjectives.find((row) =>
      text(row.kode_tp).trim().toLowerCase() === code.toLowerCase()
      && text(row.tp_id) !== text(body.objective?.id),
    );
    if (codeClash) return Response.json({ error: "Kode TP sudah digunakan pada bab ini." }, { status: 400 });
    // TP yang diedit dicari di semua bab, bukan hanya di bab tujuan, agar
    // TP bisa dipindah ke bab lain (termasuk bab ATP yang baru dibuat).
    // Keunikan kode TP tetap diperiksa per bab tujuan di atas.
    const existing = body.objective.id
      ? (data.TUJUAN_PEMBELAJARAN ?? []).find((row) => text(row.tp_id) === text(body.objective?.id))
      : undefined;
    if (body.objective.id && !existing) {
      return Response.json({ error: "Tujuan pembelajaran tidak ditemukan." }, { status: 404 });
    }
    // tp_id mengikuti pola data yang sudah ada: {kode_mapel}-{nomor},
    // mis. A-BIND-16. Nomor diambil dari yang terbesar untuk mapel itu.
    let tpId = text(existing?.tp_id);
    if (!tpId) {
      const subjectCode = text(moduleRow.kode_mapel);
      const taken = new Set((data.TUJUAN_PEMBELAJARAN ?? []).map((row) => text(row.tp_id)));
      let suffix = Math.max(0, ...(data.TUJUAN_PEMBELAJARAN ?? [])
        .map((row) => text(row.tp_id))
        .filter((id) => id.startsWith(`${subjectCode}-`))
        .map((id) => Number(id.slice(subjectCode.length + 1)))
        .filter((n) => Number.isFinite(n)));
      do {
        suffix += 1;
        tpId = `${subjectCode}-${suffix}`;
      } while (taken.has(tpId));
    }
    const order = existing
      ? numberValue(existing.urutan_tp)
      : Math.max(0, ...moduleObjectives.map((row) => numberValue(row.urutan_tp))) + 1;
    await driveUpsert("TUJUAN_PEMBELAJARAN", {
      tp_id: tpId,
      modul_id: text(moduleRow.modul_id),
      urutan_tp: order,
      kode_tp: code,
      deskripsi_tp: description,
      jp,
    }, ["tp_id"], operationContext);
    return Response.json({ ok: true, tpId, moduleId: text(moduleRow.modul_id) });
  }

  // Hapus satu Tujuan Pembelajaran (TP) dari sebuah bab ATP.
  // Hak sama persis dengan tambah/edit TP: admin bebas; guru pengampu
  // hanya pada mapel penugasan aktifnya di periode ini; wali kelas tidak.
  // PENGAMAN (wajib): bila TP ini sudah punya nilai di periode mana pun,
  // hapus DITOLAK dengan menyebut jumlah nilainya — nilai yang sudah
  // diinput tidak boleh ikut terhapus diam-diam. Deskripsi rapor dihitung
  // langsung dari TP yang ada, jadi sesudah hapus deskripsi mengikuti.
  if (body.action === "deleteObjective") {
    if (session.role !== "admin" && session.role !== "teacher") {
      return Response.json({ error: "Wali kelas tidak dapat menghapus TP." }, { status: 403 });
    }
    const tpId = text(body.objectiveId).trim();
    if (!tpId) return Response.json({ error: "Tujuan pembelajaran tidak ditemukan." }, { status: 400 });
    const objectiveRow = (data.TUJUAN_PEMBELAJARAN ?? []).find((row) => text(row.tp_id) === tpId);
    if (!objectiveRow) return Response.json({ error: "Tujuan pembelajaran tidak ditemukan." }, { status: 404 });
    const moduleRow = (data.ATP_MODUL ?? []).find((row) => text(row.modul_id) === text(objectiveRow.modul_id));
    if (!moduleRow) return Response.json({ error: "Bab / unit ATP tujuan pembelajaran ini tidak ditemukan." }, { status: 404 });
    if (session.role === "teacher") {
      const teacherId = entityId("PTK", session.userId);
      const subjectRow = (data.MAPEL ?? []).find((row) => text(row.kode_mapel) === text(moduleRow.kode_mapel));
      if (!subjectRow || !teacherCanManageModule(data.PENUGASAN ?? [], teacherId, subjectRow, moduleRow.kelas, currentPeriodId)) {
        return Response.json({ error: "TP ini berada di luar mata pelajaran penugasan Anda pada periode ini." }, { status: 403 });
      }
    }
    // Penjaga lintas periode, sama seperti hapus bab: bila pengecekan ini
    // gagal, penghapusan ikut gagal (fail-closed).
    const subjectScores = await driveList("NILAI", { kode_mapel: text(moduleRow.kode_mapel) });
    const scoredCount = subjectScores.filter((row) => text(row.tp_id) === tpId).length;
    if (scoredCount > 0) {
      return Response.json({
        error: `TP ${text(objectiveRow.kode_tp)} tidak dapat dihapus karena sudah ada ${scoredCount} nilai tersimpan pada TP ini.`,
      }, { status: 400 });
    }
    await driveDelete("TUJUAN_PEMBELAJARAN", { tp_id: tpId }, operationContext);
    return Response.json({ ok: true, tpId, moduleId: text(moduleRow.modul_id) });
  }

  // Atur tampil/sembunyi satu baris mata pelajaran rapor untuk satu
  // rombel pada periode kerja. Berlaku di layar Rapor & PDF, cetakan PDF,
  // dan kolom ledger rombel itu. Menyembunyikan baris tidak menghapus
  // nilai. Admin bebas; wali kelas hanya rombel binaannya di periode ini;
  // guru pengampu ditolak.
  if (body.action === "reportRowVisibility" && body.reportRow) {
    if (session.role !== "admin" && session.role !== "homeroom") {
      return Response.json({ error: "Pengaturan tampil mata pelajaran rapor hanya dapat diubah administrator atau wali kelas." }, { status: 403 });
    }
    const rombelId = text(body.reportRow.rombelId).trim();
    const code = text(body.reportRow.code).trim().toUpperCase();
    const visible = body.reportRow.visible === true;
    if (!rombelId || !/^[A-Z]-[A-Z0-9]+$/.test(code)) {
      return Response.json({ error: "Rombel atau kode baris mata pelajaran tidak valid." }, { status: 400 });
    }
    const groupRow = (data.ROMBEL ?? []).find((row) => text(row.rombel_id) === rombelId);
    if (!groupRow) return Response.json({ error: "Rombel tidak ditemukan." }, { status: 404 });
    if (session.role === "homeroom") {
      const teacherId = entityId("PTK", session.userId);
      const ownsGroup = (data.WALI_KELAS ?? []).some((row) =>
        text(row.periode_id) === currentPeriodId
          && text(row.rombel_id) === rombelId
          && text(row.ptk_id) === teacherId
          && booleanValue(row.aktif),
      );
      if (!ownsGroup) {
        return Response.json({ error: "Rombel ini bukan rombel binaan Anda pada periode ini." }, { status: 403 });
      }
    }
    await driveUpsert("RAPOR_MAPEL_TAMPIL", {
      rapor_mapel_tampil_id: `RMT-${currentPeriodId}-${rombelId}-${code}`,
      periode_id: currentPeriodId,
      rombel_id: rombelId,
      kode_baris: code,
      tampil: visible,
      diubah_pada: new Date().toISOString(),
    }, ["periode_id", "rombel_id", "kode_baris"], operationContext);
    return Response.json({ ok: true, rombelId, code, visible });
  }

  // Tambah tahun ajaran / periode baru (khusus admin, dijaga
  // ADMIN_ONLY_ACTIONS). Periode baru tidak merebut status aktif
  // (aktif=false); periode aktif hanya berubah lewat setActivePeriod.
  // Salin struktur mengambil baris AKTIF dari periode sumber: mata
  // pelajaran, rombel, peran PTK, penugasan, wali kelas, dan pengaturan
  // satuan. Salin peserta mengambil peserta terdaftar apa adanya (kelas,
  // fase, rombel, status, mapel pilihan sama) tanpa nilai, kehadiran,
  // catatan, ekstrakurikuler, dan deskripsi kokurikuler.
  // Baris PERIODE ditulis PERTAMA: semua baris salinan ber-foreign-key ke
  // periode(periode_id), jadi menulis salinan sebelum baris periodenya
  // selalu ditolak database (23503) — itulah sebab tambah periode selalu
  // gagal sinkronisasi. Bila penulisan salinan gagal di tengah jalan,
  // baris periode dan salinan yang sempat tertulis dibersihkan kembali
  // di blok catch, jadi periode setengah jadi tidak tertinggal.
  if (body.action === "createPeriod" && body.newPeriod) {
    const existingPeriods = (data.PERIODE ?? []).map((row) => ({
      academicYear: text(row.tahun_ajaran),
      semester: numberValue(row.semester),
    }));
    const validation = validateNewPeriod({
      startYear: Number(body.newPeriod.startYear),
      semester: Number(body.newPeriod.semester),
      existing: existingPeriods,
    });
    if (!validation.ok) {
      return Response.json({ error: validation.error }, { status: 400 });
    }
    const sourcePeriodId = text(body.newPeriod.sourcePeriodId).trim() || currentPeriodId;
    const sourceExists = (data.PERIODE ?? []).some((row) => text(row.periode_id) === sourcePeriodId);
    if (!sourceExists) {
      return Response.json({ error: "Periode sumber salinan tidak ditemukan." }, { status: 400 });
    }
    const copyStructure = body.newPeriod.copyStructure !== false;
    const copyStudents = body.newPeriod.copyStudents === true;
    const newPeriodId = validation.periodId;
    const now = new Date().toISOString();
    const operations: DriveOperation[] = [{
      action: "upsert",
      table: "PERIODE",
      keys: ["periode_id"],
      record: {
        periode_id: newPeriodId,
        tahun_ajaran: validation.academicYear,
        semester: validation.semester,
        label: validation.label,
        aktif: false,
        diubah_pada: now,
      },
    }];
    const copied = { subjects: 0, classGroups: 0, staff: 0, assignments: 0, homerooms: 0, students: 0, reportRows: 0 };

    const activeOnly = (rows: SheetRow[]) => rows.filter((row) => booleanValue(row.aktif));

    if (copyStructure) {
      const [subjectRows, groupRows, staffRows, assignmentRows, homeroomRows, settingsRows, reportRowRows, allAssignments, allHomerooms] =
        await Promise.all([
          driveList("MAPEL_PERIODE", { periode_id: sourcePeriodId }),
          driveList("ROMBEL_PERIODE", { periode_id: sourcePeriodId }),
          driveList("PTK_PERIODE", { periode_id: sourcePeriodId }),
          driveList("PENUGASAN", { periode_id: sourcePeriodId }),
          driveList("WALI_KELAS", { periode_id: sourcePeriodId }),
          driveList("PENGATURAN", { periode_id: sourcePeriodId }),
          driveList("RAPOR_MAPEL_TAMPIL", { periode_id: sourcePeriodId }),
          driveList("PENUGASAN"),
          driveList("WALI_KELAS"),
        ]);

      for (const row of activeOnly(subjectRows)) {
        operations.push({
          action: "upsert",
          table: "MAPEL_PERIODE",
          keys: ["periode_id", "mapel_id"],
          record: {
            mapel_periode_id: `${newPeriodId}-${text(row.mapel_id)}`,
            periode_id: newPeriodId,
            mapel_id: text(row.mapel_id),
            aktif: true,
            diubah_pada: now,
          },
        });
        copied.subjects += 1;
      }
      for (const row of activeOnly(groupRows)) {
        operations.push({
          action: "upsert",
          table: "ROMBEL_PERIODE",
          keys: ["periode_id", "rombel_id"],
          record: {
            rombel_periode_id: `${newPeriodId}-${text(row.rombel_id)}`,
            periode_id: newPeriodId,
            rombel_id: text(row.rombel_id),
            aktif: true,
            diubah_pada: now,
          },
        });
        copied.classGroups += 1;
      }
      for (const row of activeOnly(staffRows)) {
        operations.push({
          action: "upsert",
          table: "PTK_PERIODE",
          keys: ["periode_id", "ptk_id"],
          record: {
            ptk_periode_id: `${newPeriodId}-${text(row.ptk_id)}`,
            periode_id: newPeriodId,
            ptk_id: text(row.ptk_id),
            peran: text(row.peran),
            aktif: true,
            paket_akses: text(row.paket_akses),
            diubah_pada: now,
          },
        });
        copied.staff += 1;
      }
      // ID penugasan dan wali kelas adalah kunci utama global: nomor baru
      // dihitung dari seluruh baris semua periode, bukan hanya periode ini.
      let assignmentNumeric = nextNumericId(allAssignments, "penugasan_id") - 1;
      for (const row of activeOnly(assignmentRows)) {
        assignmentNumeric += 1;
        operations.push({
          action: "upsert",
          table: "PENUGASAN",
          keys: ["penugasan_id"],
          record: {
            penugasan_id: entityId("TGS", assignmentNumeric),
            periode_id: newPeriodId,
            ptk_id: text(row.ptk_id),
            mapel_id: text(row.mapel_id),
            program: text(row.program),
            kelas_kelompok: text(row.kelas_kelompok),
            aktif: true,
            diubah_pada: now,
          },
        });
        copied.assignments += 1;
      }
      let homeroomNumeric = nextNumericId(allHomerooms, "wali_kelas_id") - 1;
      for (const row of activeOnly(homeroomRows)) {
        homeroomNumeric += 1;
        operations.push({
          action: "upsert",
          table: "WALI_KELAS",
          keys: ["periode_id", "rombel_id"],
          record: {
            wali_kelas_id: entityId("WK", homeroomNumeric),
            periode_id: newPeriodId,
            rombel_id: text(row.rombel_id),
            ptk_id: text(row.ptk_id),
            aktif: true,
            diubah_pada: now,
          },
        });
        copied.homerooms += 1;
      }
      // Pengaturan tampil baris rapor ikut disalin bersama struktur,
      // supaya rombel tidak kehilangan pengaturan tampilnya di periode
      // baru. Periode tanpa pengaturan tetap semua tampil (bawaan).
      for (const row of reportRowRows) {
        operations.push({
          action: "upsert",
          table: "RAPOR_MAPEL_TAMPIL",
          keys: ["periode_id", "rombel_id", "kode_baris"],
          record: {
            rapor_mapel_tampil_id: `RMT-${newPeriodId}-${text(row.rombel_id)}-${text(row.kode_baris)}`,
            periode_id: newPeriodId,
            rombel_id: text(row.rombel_id),
            kode_baris: text(row.kode_baris),
            tampil: booleanValue(row.tampil),
            diubah_pada: now,
          },
        });
        copied.reportRows += 1;
      }
      const settingsRow = settingsRows[0];
      if (settingsRow) {
        operations.push({
          action: "upsert",
          table: "PENGATURAN",
          keys: ["periode_id"],
          record: {
            pengaturan_id: `SET-${newPeriodId}`,
            periode_id: newPeriodId,
            nama_satuan: text(settingsRow.nama_satuan),
            npsn: text(settingsRow.npsn),
            alamat: text(settingsRow.alamat),
            kepala_satuan: text(settingsRow.kepala_satuan),
            nip_kepala: text(settingsRow.nip_kepala),
            tempat_rapor: text(settingsRow.tempat_rapor),
            tanggal_rapor: text(settingsRow.tanggal_rapor),
            fitur_aktif: booleanValue(settingsRow.fitur_aktif),
            diubah_pada: now,
          },
        });
      }
    }

    if (copyStudents) {
      const studentRows = await driveList("PESERTA_PERIODE", { periode_id: sourcePeriodId });
      for (const row of studentRows) {
        const participantId = text(row.peserta_id);
        if (!participantId) continue;
        operations.push(
          {
            action: "upsert",
            table: "PESERTA_PERIODE",
            keys: ["periode_id", "peserta_id"],
            record: {
              peserta_periode_id: `PP-${newPeriodId}-${participantId}`,
              periode_id: newPeriodId,
              peserta_id: participantId,
              rombel_id: text(row.rombel_id) || null,
              program: text(row.program),
              kelas_kelompok: text(row.kelas_kelompok),
              fase: text(row.fase),
              status: text(row.status),
              sakit: 0,
              izin: 0,
              alpa: 0,
              catatan_wali: "",
              mapel_pilihan: text(row.mapel_pilihan),
              diubah_pada: now,
            },
          },
          {
            action: "upsert",
            table: "KEHADIRAN_CATATAN",
            keys: ["periode_id", "peserta_id"],
            record: {
              kehadiran_id: `HDR-${newPeriodId}-${participantId}`,
              periode_id: newPeriodId,
              peserta_id: participantId,
              sakit: 0,
              izin: 0,
              alpa: 0,
              catatan_wali: "",
              diubah_pada: now,
            },
          },
        );
        copied.students += 1;
      }
    }

    try {
      await runOperations(operations, operationContext);
    } catch (error) {
      // Bersihkan baris salinan yang sempat tertulis supaya tidak ada sisa
      // periode setengah jadi; kegagalan pembersihan dilaporkan apa adanya.
      const cleanupTables: DriveTable[] = [
        "MAPEL_PERIODE", "ROMBEL_PERIODE", "PTK_PERIODE", "PENUGASAN",
        "WALI_KELAS", "PENGATURAN", "RAPOR_MAPEL_TAMPIL", "PESERTA_PERIODE", "KEHADIRAN_CATATAN", "PERIODE",
      ];
      const cleanupErrors: string[] = [];
      for (const table of cleanupTables) {
        try {
          await driveDelete(table, { periode_id: newPeriodId }, operationContext);
        } catch (cleanupError) {
          cleanupErrors.push(`${table}: ${cleanupError instanceof Error ? cleanupError.message : String(cleanupError)}`);
        }
      }
      const detail = error instanceof Error ? error.message : String(error);
      const cleanupNote = cleanupErrors.length
        ? ` Pembersihan sisa salinan tidak tuntas (${cleanupErrors.join(" | ")}); periksa data periode ${newPeriodId} di database.`
        : " Baris salinan yang sempat tertulis sudah dibersihkan.";
      return Response.json(
        { error: `Periode ${validation.label} belum berhasil dibuat: ${detail}.${cleanupNote}` },
        { status: 500 },
      );
    }

    return Response.json({
      ok: true,
      period: {
        periodId: newPeriodId,
        academicYear: validation.academicYear,
        semester: validation.semester,
        label: validation.label,
        isActive: false,
      },
      copied,
    });
  }

  // Jadikan satu periode sebagai periode aktif (bawaan login). Hanya satu
  // periode yang aktif: periode lain dimatikan dalam operasi yang sama.
  // Periode aktif saat ini tidak berubah kecuali admin mengklik aksi ini.
  if (body.action === "setActivePeriod") {
    const targetPeriodId = text(body.targetPeriodId).trim();
    const periodRows = data.PERIODE ?? [];
    const target = periodRows.find((row) => text(row.periode_id) === targetPeriodId);
    if (!target) {
      return Response.json({ error: "Periode tidak ditemukan." }, { status: 400 });
    }
    const now = new Date().toISOString();
    const operations: DriveOperation[] = periodRows
      .filter((row) => booleanValue(row.aktif) !== (text(row.periode_id) === targetPeriodId))
      .map((row) => ({
        action: "upsert" as const,
        table: "PERIODE" as const,
        keys: ["periode_id"],
        record: {
          ...row,
          aktif: text(row.periode_id) === targetPeriodId,
          diubah_pada: now,
        },
      }));
    await runOperations(operations, operationContext);
    return Response.json({ ok: true, activePeriodId: targetPeriodId });
  }

  return null;
}
