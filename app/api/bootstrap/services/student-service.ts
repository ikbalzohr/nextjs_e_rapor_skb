import {
  booleanValue,
  driveUpsert,
  numericId,
  text,
  type DriveOperation,
} from "../../../../db/database";
import {
  classifyNisnSave,
  isValidProgramClass,
  normalizeReligion,
  phaseForClass,
  validateStudentScope,
} from "../../../erapor/student-utils";
import { extracurricularOperations, rowId, runOperations, upsertStudentOperations } from "../bootstrap-shared";
import type { BootstrapBody, BootstrapServiceContext } from "../bootstrap-types";

export async function handleStudentAction(
  body: BootstrapBody,
  context: BootstrapServiceContext,
): Promise<Response | null> {
  const { session, currentPeriodId, operationContext, data } = context;
  if (!data) throw new Error("Data bootstrap belum dimuat untuk operasi peserta didik.");

  if (body.action === "studentElectives") {
    if (!body.studentId || !Array.isArray(body.electiveSubjectCodes)) {
      return Response.json({ error: "Pilihan mata pelajaran tidak lengkap." }, { status: 400 });
    }
    if (session.role !== "admin" && session.role !== "homeroom") {
      return Response.json({ error: "Pilihan mata pelajaran hanya dapat diatur admin atau wali kelas." }, { status: 403 });
    }

    const participantId = rowId(data.PESERTA_DIDIK ?? [], "peserta_id", body.studentId);
    const periodStudent = (data.PESERTA_PERIODE ?? []).find((row) => text(row.peserta_id) === participantId);
    if (!participantId || !periodStudent) {
      return Response.json({ error: "Peserta didik tidak ditemukan pada periode ini." }, { status: 404 });
    }
    if (text(periodStudent.program) !== "Paket C" || text(periodStudent.fase) !== "F") {
      return Response.json({ error: "Mata pelajaran pilihan hanya berlaku untuk Paket C Fase F." }, { status: 400 });
    }

    const allowedCodes = new Set([
      "C-ANT", "C-BARB", "C-BINDL", "C-BINGL", "C-BJPG", "C-BJRM", "C-BKOR", "C-BMAN", "C-BPRC",
      "C-BIO", "C-EKO", "C-FIS", "C-GEO", "C-INF", "C-KIM", "C-MTKL", "C-SEJMIN", "C-SOS",
    ]);
    const selectedCodes = Array.from(new Set(
      body.electiveSubjectCodes.map((code) => text(code).trim()).filter((code) => allowedCodes.has(code)),
    ));
    if (selectedCodes.length < 4 || selectedCodes.length > 5) {
      return Response.json({ error: "Paket C Fase F wajib memilih 4 sampai 5 mata pelajaran pilihan." }, { status: 400 });
    }

    if (session.role === "homeroom") {
      const ownedRombels = new Set(
        (data.WALI_KELAS ?? [])
          .filter((row) => numericId(row.ptk_id) === session.userId && booleanValue(row.aktif))
          .map((row) => text(row.rombel_id)),
      );
      const studentRombel = text(periodStudent.rombel_id);
      const hasOwnedFallbackScope = (data.ROMBEL ?? []).some((row) =>
        ownedRombels.has(text(row.rombel_id))
          && text(row.program) === text(periodStudent.program)
          && text(row.kelas_kelompok) === text(periodStudent.kelas_kelompok),
      );
      if (studentRombel ? !ownedRombels.has(studentRombel) : !hasOwnedFallbackScope) {
        return Response.json({ error: "Peserta didik berada di luar rombel wali kelas." }, { status: 403 });
      }
    }

    await driveUpsert("PESERTA_PERIODE", {
      ...periodStudent,
      periode_id: currentPeriodId,
      peserta_id: participantId,
      mapel_pilihan: selectedCodes.join(","),
      diubah_pada: new Date().toISOString(),
    }, ["periode_id", "peserta_id"], operationContext);
    return Response.json({ ok: true, saved: selectedCodes.length });
  }

  if (body.action === "deleteStudent") {
    const participantId = body.studentId ? rowId(data.PESERTA_DIDIK ?? [], "peserta_id", body.studentId) : "";
    if (!participantId) return Response.json({ error: "Peserta didik tidak ditemukan." }, { status: 400 });
    const operations: DriveOperation[] = [
      ...(data.NILAI ?? []).filter((row) => text(row.peserta_id) === participantId).map((row) => ({
        action: "delete" as const,
        table: "NILAI" as const,
        where: { nilai_id: row.nilai_id },
      })),
      ...(data.KEHADIRAN_CATATAN ?? []).filter((row) => text(row.peserta_id) === participantId).map((row) => ({
        action: "delete" as const,
        table: "KEHADIRAN_CATATAN" as const,
        where: { kehadiran_id: row.kehadiran_id },
      })),
      ...(data.PESERTA_PERIODE ?? []).filter((row) => text(row.peserta_id) === participantId).map((row) => ({
        action: "delete" as const,
        table: "PESERTA_PERIODE" as const,
        where: { peserta_periode_id: row.peserta_periode_id },
      })),
    ];
    await runOperations(operations, operationContext);
    return Response.json({ ok: true });
  }

  const incoming = body.students ?? (body.student ? [body.student] : []);
  if (!incoming.length) return null;

  if (body.action === "attendance") {
    if (session.role !== "homeroom" && session.role !== "admin") {
      return Response.json({ error: "Akses kehadiran tidak tersedia." }, { status: 403 });
    }
    if (session.role === "homeroom") {
      const ownedRombels = new Set(
        (data.WALI_KELAS ?? [])
          .filter((row) => numericId(row.ptk_id) === session.userId && booleanValue(row.aktif))
          .map((row) => text(row.rombel_id)),
      );
      const ownedScopes = new Set(
        (data.ROMBEL ?? [])
          .filter((row) => ownedRombels.has(text(row.rombel_id)))
          .map((row) => text(row.program) + "|" + text(row.kelas_kelompok)),
      );
      const hasUnauthorizedStudent = incoming.some((item) => {
        const participantId = item.id
          ? rowId(data.PESERTA_DIDIK ?? [], "peserta_id", item.id)
          : text((data.PESERTA_DIDIK ?? []).find((row) => text(row.nisn) === item.nisn)?.peserta_id);
        const periodStudent = (data.PESERTA_PERIODE ?? []).find((row) => text(row.peserta_id) === participantId);
        if (!periodStudent) return true;
        const studentRombel = item.rombelId || text(periodStudent.rombel_id);
        if (studentRombel) return !ownedRombels.has(studentRombel);
        return !ownedScopes.has(item.program + "|" + item.className);
      });
      if (hasUnauthorizedStudent) {
        return Response.json({ error: "Ada data di luar rombel wali kelas." }, { status: 403 });
      }
    }
  } else if (session.role !== "admin") {
    return Response.json({ error: "Perubahan data master hanya dapat dilakukan administrator." }, { status: 403 });
  }

  // Penyimpanan manual ("sync") tidak boleh menimpa siswa lain lewat NISN:
  // tambah baru dengan NISN yang sudah terdaftar, atau edit yang mengubah
  // NISN menjadi milik siswa lain, ditolak dengan 409. Edit siswa yang sama
  // dengan NISN tak berubah tetap lolos. Ini penjaga sisi server untuk
  // pemeriksaan yang sama di klien — data klien bisa kedaluwarsa, dan
  // upsert di bawah mencocokkan berdasarkan id ATAU NISN sehingga tanpa
  // penjaga ini satu NISN bisa menimpa siswa lain secara diam-diam.
  // Impor CSV ("import") tidak disentuh: dedup-nya sudah ditangani sendiri.
  if (body.action === "sync") {
    for (const student of incoming) {
      const nisn = text(student.nisn).trim();
      if (!nisn) continue;
      const owner = (data.PESERTA_DIDIK ?? []).find((row) => text(row.nisn).trim() === nisn);
      const ownerEnrolled = owner
        ? (data.PESERTA_PERIODE ?? []).some((row) => text(row.peserta_id) === text(owner.peserta_id))
        : false;
      const kind = classifyNisnSave({
        ownerExists: Boolean(owner),
        ownerEnrolledInPeriod: ownerEnrolled,
        sameStudent: Boolean(owner && student.id && numericId(owner.peserta_id) === student.id),
      });
      if (kind === "duplicate" && owner) {
        return Response.json({ error: `NISN sudah terdaftar atas nama ${text(owner.nama_lengkap)} pada periode ini.` }, { status: 409 });
      }
      if (kind === "enroll" && owner) {
        // Peserta sudah ada di data master (mis. dari Dapodik tahun lalu)
        // tetapi belum terdaftar pada periode kerja: daftarkan peserta
        // yang sama ke periode ini, jangan buat duplikat dan jangan
        // ditolak. Identitas master yang tersimpan dipertahankan;
        // program/kelas/status mengikuti isian formulir.
        student.id = numericId(owner.peserta_id);
        student.name = text(owner.nama_lengkap) || student.name;
        student.gender = (text(owner.jenis_kelamin) === "P" ? "P" : "L") as typeof student.gender;
        student.religion = student.religion ?? text(owner.agama) ?? undefined;
      }
    }
  }

  // Validasi lingkup peserta didik pada simpan manual dan impor CSV:
  // program + kelas harus pasangan yang sah (kelas dropdown di form,
  // bukan ketik bebas) dan agama harus dikenal. Fase diturunkan server
  // dari kelasnya supaya selalu konsisten. Data lama dengan kelas di
  // luar pilihan tetap bisa diedit selama program + kelasnya tidak
  // berubah. Kehadiran tidak divalidasi di sini agar simpan kehadiran
  // tidak pernah terhalang data lama.
  if (body.action === "sync" || body.action === "import") {
    for (const student of incoming) {
      const program = text(student.program).trim();
      const className = text(student.className).trim().toUpperCase();
      const existing = (data.PESERTA_DIDIK ?? []).find((row) =>
        (student.id && numericId(row.peserta_id) === student.id)
          || (student.nisn && text(row.nisn) === student.nisn),
      );
      const existingPeriod = existing
        ? (data.PESERTA_PERIODE ?? []).find((row) => text(row.peserta_id) === text(existing.peserta_id))
        : undefined;
      const unchangedLegacyScope = body.action === "sync" && existingPeriod
        && text(existingPeriod.program) === program
        && text(existingPeriod.kelas_kelompok).trim().toUpperCase() === className;
      if (!unchangedLegacyScope) {
        const scopeError = validateStudentScope({ program, className, religion: student.religion });
        if (scopeError) {
          return Response.json({ error: scopeError }, { status: 400 });
        }
      } else if (student.religion !== undefined && normalizeReligion(student.religion) === null) {
        return Response.json({ error: `Agama "${text(student.religion).trim()}" tidak dikenal. Pilihan agama: Islam, Kristen, Katolik, Hindu, Buddha, Khonghucu.` }, { status: 400 });
      }
      student.program = program as typeof student.program;
      student.className = className;
      if (isValidProgramClass(program, className)) {
        student.phase = phaseForClass(program, className);
      }
      if (student.religion !== undefined) {
        student.religion = normalizeReligion(student.religion) ?? undefined;
      }
    }
  }

  const operations: DriveOperation[] = [];
  // Impor CSV tidak boleh menimpa siswa yang sudah terdaftar pada periode
  // ini: barisnya dilewati, supaya kehadiran dan catatan wali kelas siswa
  // lama tidak pernah tertimpa nilai kosong dari payload impor.
  // Pemeriksaan ganda (data periode + batch ini) menangani duplikat di
  // dalam file yang sama.
  let skipped = 0;
  const seenNisn = new Set<string>();
  const enrolledIds = new Set((data.PESERTA_PERIODE ?? []).map((row) => text(row.peserta_id)));
  for (const student of incoming) {
    if (body.action === "import" && student.nisn) {
      const owner = (data.PESERTA_DIDIK ?? []).find((row) => text(row.nisn) === student.nisn);
      // Dilewati hanya bila sudah terdaftar pada periode ini; peserta
      // lama dari periode lain didaftarkan ke periode ini (identitas
      // master dipertahankan), bukan dilewati diam-diam.
      if ((owner && enrolledIds.has(text(owner.peserta_id))) || seenNisn.has(student.nisn)) {
        skipped += 1;
        continue;
      }
      seenNisn.add(student.nisn);
      if (owner) {
        student.id = numericId(owner.peserta_id);
        student.name = text(owner.nama_lengkap) || student.name;
        student.gender = (text(owner.jenis_kelamin) === "P" ? "P" : "L") as typeof student.gender;
        student.religion = student.religion ?? text(owner.agama) ?? undefined;
      }
    }
    const result = upsertStudentOperations(student, data, currentPeriodId);
    operations.push(...result.operations);
    // Kegiatan ekstrakurikuler hanya diganti lewat penyimpanan modal Data
    // Master ("sync"); impor CSV dan kehadiran tidak menyentuh kegiatan lama.
    if (body.action === "sync") {
      operations.push(...extracurricularOperations(student, result.participantId, data, currentPeriodId));
    }
  }
  await runOperations(operations, operationContext);
  return Response.json({ ok: true, saved: incoming.length - skipped, skipped });
}
