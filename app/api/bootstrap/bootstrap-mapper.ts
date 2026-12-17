import { mustChangePasswordForStaff, type AppRole } from "../../../db/auth";
import { filterScoreMapsToSubjects } from "../../erapor/final-score-utils";
import {
  booleanValue,
  numberValue,
  numericId,
  periodId,
  text,
  type DriveBootstrapData,
  type SheetRow,
} from "../../../db/database";

export type Program = "Paket A" | "Paket B" | "Paket C";
export type Gender = "L" | "P";
export type StudentStatus = "Aktif" | "Perlu dilengkapi";
export type Period = { academicYear: string; semester: number };

export function normalizedScope(value: unknown) {
  return text(value).trim().toLocaleUpperCase("id-ID").replace(/\s+/g, " ");
}

export function assignmentCoversClass(assignmentClass: unknown, learnerClass: unknown, program: unknown) {
  const assigned = normalizedScope(assignmentClass);
  const learner = normalizedScope(learnerClass);
  const programName = normalizedScope(program);
  return Boolean(assigned) && (assigned === learner || assigned === programName);
}

export function teacherCanGrade(
  assignmentRows: SheetRow[],
  teacherId: string,
  subject: SheetRow,
  learner: SheetRow,
  currentPeriodId: string,
) {
  const subjectId = text(subject.mapel_id);
  const subjectProgram = normalizedScope(subject.program);
  const learnerProgram = normalizedScope(learner.program);
  if (!subjectId || !subjectProgram || subjectProgram !== learnerProgram) return false;
  return assignmentRows.some((row) =>
    booleanValue(row.aktif)
      && text(row.periode_id) === currentPeriodId
      && text(row.ptk_id) === teacherId
      && text(row.mapel_id) === subjectId
      && normalizedScope(row.program) === learnerProgram
      && assignmentCoversClass(row.kelas_kelompok, learner.kelas_kelompok, learner.program),
  );
}

// Guru pengampu boleh mengelola TP hanya pada bab yang mata pelajarannya
// tercakup penugasan aktifnya pada periode ini (mapel sama + kelas tercakup,
// mengikuti filter atpModules yang sama seperti di GET bootstrap).
export function teacherCanManageModule(
  assignmentRows: SheetRow[],
  teacherId: string,
  subject: SheetRow,
  moduleGrade: unknown,
  currentPeriodId: string,
) {
  const subjectId = text(subject.mapel_id);
  if (!subjectId) return false;
  return assignmentRows.some((row) =>
    booleanValue(row.aktif)
      && text(row.periode_id) === currentPeriodId
      && text(row.ptk_id) === teacherId
      && text(row.mapel_id) === subjectId
      && assignmentCoversClass(row.kelas_kelompok, moduleGrade, row.program),
  );
}

export function mapDriveData(data: DriveBootstrapData, period: Period, role: AppRole, currentUserId: number) {
  const currentPeriodId = periodId(period.academicYear, period.semester);
  const staffById = new Map((data.PTK ?? []).map((row) => [text(row.ptk_id), row]));
  const groupsById = new Map((data.ROMBEL ?? []).map((row) => [text(row.rombel_id), row]));
  const subjectsById = new Map((data.MAPEL ?? []).map((row) => [text(row.mapel_id), row]));
  const studentsById = new Map((data.PESERTA_DIDIK ?? []).map((row) => [text(row.peserta_id), row]));
  const homeroomByGroup = new Map((data.WALI_KELAS ?? []).filter((row) =>
    text(row.periode_id) === currentPeriodId && booleanValue(row.aktif),
  ).map((row) => [text(row.rombel_id), row]));
  const homeroomStaffIds = new Set((data.WALI_KELAS ?? []).filter((row) =>
    text(row.periode_id) === currentPeriodId && booleanValue(row.aktif),
  ).map((row) => text(row.ptk_id)));
  const attendanceByStudent = new Map((data.KEHADIRAN_CATATAN ?? []).map((row) => [text(row.peserta_id), row]));
  const extracurricularByStudent = new Map<string, Array<{ name: string; predicate: string; description: string }>>();
  for (const row of data.EKSTRAKURIKULER ?? []) {
    const participantId = text(row.peserta_id);
    const activities = extracurricularByStudent.get(participantId) ?? [];
    activities.push({
      name: text(row.nama_kegiatan),
      predicate: text(row.predikat),
      description: text(row.deskripsi),
    });
    extracurricularByStudent.set(participantId, activities);
  }
  const objectiveById = new Map((data.TUJUAN_PEMBELAJARAN ?? []).map((row) => [text(row.tp_id), row]));

  // Nilai ASAS per peserta per mata pelajaran (komponen ke-7 nilai akhir).
  const asasMaps = new Map<string, Record<string, number>>();
  for (const row of data.NILAI_ASAS ?? []) {
    const participantId = text(row.peserta_id);
    const subjectCode = text(row.kode_mapel);
    const value = numberValue(row.nilai);
    if (!participantId || !subjectCode || !(value > 0)) continue;
    const map = asasMaps.get(participantId) ?? {};
    map[subjectCode] = value;
    asasMaps.set(participantId, map);
  }

  const scoreArrays = new Map<string, number[]>();
  const scoreMaps = new Map<string, Record<string, number>>();
  for (const score of data.NILAI ?? []) {
    const participantId = text(score.peserta_id);
    const subjectCode = text(score.kode_mapel) || "DEMO";
    const tpIdValue = text(score.tp_id);
    const objective = objectiveById.get(tpIdValue);
    const order = numberValue(objective?.urutan_tp) || numericId(tpIdValue);
    const value = numberValue(score.nilai);
    if (subjectCode === "DEMO") {
      const items = scoreArrays.get(participantId) ?? [0, 0, 0, 0];
      if (order > 0 && order <= 4) items[order - 1] = value;
      scoreArrays.set(participantId, items);
    }
    const map = scoreMaps.get(participantId) ?? {};
    map[`${subjectCode}:${tpIdValue}`] = value;
    if (order > 0) map[`${subjectCode}:${order}`] = value;
    scoreMaps.set(participantId, map);
  }

  const staff = (data.PTK_PERIODE ?? []).filter((periodRow) =>
    text(periodRow.periode_id) === currentPeriodId,
  ).map((periodRow) => {
    const row = staffById.get(text(periodRow.ptk_id));
    if (!row) return null;
    return {
      id: numericId(row.ptk_id),
      username: text(row.username_internal),
      name: text(row.nama_lengkap),
      nip: text(row.nip),
      birthYear: text(row.tahun_lahir),
      position: text(row.jabatan),
      role: text(periodRow.peran) as AppRole,
      isActive: booleanValue(periodRow.aktif) && booleanValue(row.aktif_global),
      isHomeroom: homeroomStaffIds.has(text(row.ptk_id)),
      mustChangePassword: role === "admin" ? mustChangePasswordForStaff(row) : false,
    };
  }).filter(Boolean);

  const classGroups = (data.ROMBEL_PERIODE ?? []).map((periodRow) => {
    const row = groupsById.get(text(periodRow.rombel_id));
    if (!row) return null;
    const homeroom = homeroomByGroup.get(text(row.rombel_id));
    const teacher = homeroom ? staffById.get(text(homeroom.ptk_id)) : undefined;
    return {
      id: numericId(row.rombel_id),
      rombelId: text(row.rombel_id),
      code: text(row.kode_rombel),
      program: text(row.program) as Program,
      className: text(row.kelas_kelompok),
      phase: text(row.fase),
      isActive: booleanValue(periodRow.aktif) && booleanValue(row.aktif_global),
      homeroomUserId: teacher ? numericId(teacher.ptk_id) : null,
      homeroomTeacher: teacher ? text(teacher.nama_lengkap) : "Belum ditetapkan",
    };
  }).filter(Boolean);

  const subjects = (data.MAPEL_PERIODE ?? []).map((periodRow) => {
    const row = subjectsById.get(text(periodRow.mapel_id));
    if (!row) return null;
    return {
      id: numericId(row.mapel_id),
      code: text(row.kode_mapel),
      name: text(row.nama_mapel),
      program: text(row.program) as Program,
      phase: text(row.fase),
      groupName: text(row.kelompok_mapel),
      isActive: booleanValue(periodRow.aktif) && booleanValue(row.aktif_global),
    };
  }).filter(Boolean);

  const assignments = (data.PENUGASAN ?? []).filter((row) =>
    text(row.periode_id) === currentPeriodId && booleanValue(row.aktif),
  ).map((row) => {
    const teacher = staffById.get(text(row.ptk_id));
    const subject = subjectsById.get(text(row.mapel_id));
    if (!teacher || !subject) return null;
    return {
      id: numericId(row.penugasan_id),
      teacher: text(teacher.nama_lengkap),
      teacherId: numericId(teacher.ptk_id),
      subject: text(subject.nama_mapel),
      subjectCode: text(subject.kode_mapel),
      subjectId: numericId(subject.mapel_id),
      program: text(row.program) as Program,
      className: text(row.kelas_kelompok),
      academicYear: period.academicYear,
      semester: period.semester,
    };
  }).filter(Boolean);

  const students = (data.PESERTA_PERIODE ?? []).map((periodRow) => {
    const row = studentsById.get(text(periodRow.peserta_id));
    if (!row) return null;
    const attendance = attendanceByStudent.get(text(row.peserta_id));
    return {
      id: numericId(row.peserta_id),
      nisn: text(row.nisn),
      name: text(row.nama_lengkap),
      gender: text(row.jenis_kelamin) as Gender,
      // Agama peserta didik; data lama sebelum kolom agama ada (atau
      // kosong) dianggap Islam, sesuai bawaan migrasi agama.
      religion: text(row.agama) || "Islam",
      program: text(periodRow.program) as Program,
      className: text(periodRow.kelas_kelompok),
      rombelId: text(periodRow.rombel_id),
      phase: text(periodRow.fase),
      status: text(periodRow.status) as StudentStatus,
      sick: numberValue(attendance?.sakit ?? periodRow.sakit),
      permit: numberValue(attendance?.izin ?? periodRow.izin),
      absent: numberValue(attendance?.alpa ?? periodRow.alpa),
      note: text(attendance?.catatan_wali ?? periodRow.catatan_wali),
      electiveSubjectCodes: text(periodRow.mapel_pilihan).split(",").map((code) => code.trim()).filter(Boolean),
      extracurricular: extracurricularByStudent.get(text(row.peserta_id)) ?? [],
      cocurricularDescription: text(periodRow.deskripsi_kokurikuler),
      scores: scoreArrays.get(text(row.peserta_id)) ?? [0, 0, 0, 0],
      scoreMap: scoreMaps.get(text(row.peserta_id)) ?? {},
      asasMap: asasMaps.get(text(row.peserta_id)) ?? {},
    };
  }).filter(Boolean);

  const reportLockRow = (data.KUNCI_RAPOR ?? []).find((row) =>
    text(row.periode_id) === currentPeriodId
      && !text(row.peserta_id)
      && !text(row.rombel_id),
  );
  const reportLock = {
    locked: booleanValue(reportLockRow?.terkunci),
    lockedBy: text(reportLockRow?.dikunci_oleh),
    lockedAt: text(reportLockRow?.dikunci_pada),
    note: text(reportLockRow?.catatan),
  };

  // Pengaturan tampil baris rapor per rombel pada periode ini. Tidak ada
  // baris pengaturan berarti baris rapornya tampil (bawaan).
  const reportRowVisibility = (data.RAPOR_MAPEL_TAMPIL ?? [])
    .filter((row) => text(row.periode_id) === currentPeriodId)
    .map((row) => ({
      rombelId: text(row.rombel_id),
      code: text(row.kode_baris),
      visible: booleanValue(row.tampil),
    }))
    .filter((item) => item.rombelId && item.code);

  const settingsRow = (data.PENGATURAN ?? [])[0] ?? {};
  const settings = {
    schoolName: text(settingsRow.nama_satuan) || "UPT SPNF SKB Mopani Buol",
    npsn: text(settingsRow.npsn),
    address: text(settingsRow.alamat),
    principalName: text(settingsRow.kepala_satuan),
    principalNip: text(settingsRow.nip_kepala),
    academicYear: period.academicYear,
    semester: period.semester,
    reportDate: text(settingsRow.tanggal_rapor),
    reportPlace: text(settingsRow.tempat_rapor) || "Buol",
  };

  const typedStaff = staff as NonNullable<(typeof staff)[number]>[];
  const typedGroups = classGroups as NonNullable<(typeof classGroups)[number]>[];
  const typedSubjects = subjects as NonNullable<(typeof subjects)[number]>[];
  const typedAssignments = assignments as NonNullable<(typeof assignments)[number]>[];
  const typedStudents = students as NonNullable<(typeof students)[number]>[];
  if (role === "teacher") {
    const ownAssignments = typedAssignments.filter((item) => item.teacherId === currentUserId);
    const subjectIds = new Set(ownAssignments.map((item) => item.subjectId));
    const isInTeacherScope = (program: Program, className: string) =>
      ownAssignments.some((assignment) =>
        assignment.program === program
          && assignmentCoversClass(assignment.className, className, program),
      );
    const ownSubjectCodes = new Set(ownAssignments.map((item) => item.subjectCode));
    return {
      // Nilai peserta disaring ke mata pelajaran penugasan guru ini saja:
      // nilai mapel guru lain tidak dikirim ke klien peran teacher.
      students: typedStudents
        .filter((item) => isInTeacherScope(item.program, item.className))
        .map((item) => filterScoreMapsToSubjects(item, ownSubjectCodes)),
      staff: typedStaff.filter((item) => item.id === currentUserId),
      classGroups: typedGroups.filter((item) => isInTeacherScope(item.program, item.className)),
      subjects: typedSubjects.filter((item) => subjectIds.has(item.id)),
      assignments: ownAssignments,
      settings,
      reportLock,
      reportRowVisibility: [],
    };
  }
  if (role === "homeroom") {
    const ownGroups = typedGroups.filter((item) => item.homeroomUserId === currentUserId);
    const ownedRombelIds = new Set((data.WALI_KELAS ?? [])
      .filter((row) => text(row.periode_id) === currentPeriodId && numericId(row.ptk_id) === currentUserId && booleanValue(row.aktif))
      .map((row) => text(row.rombel_id)));
    const scopes = new Set(ownGroups.map((item) => `${item.program}|${item.className}`));
    const ownAssignments = typedAssignments.filter((item) => scopes.has(`${item.program}|${item.className}`));
    const subjectIds = new Set(ownAssignments.map((item) => item.subjectId));
    return {
      students: typedStudents.filter((item) => item.rombelId ? ownedRombelIds.has(item.rombelId) : scopes.has(`${item.program}|${item.className}`)),
      staff: typedStaff,
      classGroups: ownGroups,
      subjects: typedSubjects.filter((item) => subjectIds.has(item.id)),
      assignments: ownAssignments,
      settings,
      reportLock,
      reportRowVisibility: reportRowVisibility.filter((item) => ownedRombelIds.has(item.rombelId)),
    };
  }
  return { students: typedStudents, staff: typedStaff, classGroups: typedGroups, subjects: typedSubjects, assignments: typedAssignments, settings, reportLock, reportRowVisibility };
}
