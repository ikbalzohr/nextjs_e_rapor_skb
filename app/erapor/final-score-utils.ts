import { assignmentCoversGrade } from "./assignment-utils.ts";
import { subjectDisplayName } from "./report-utils.ts";
import { classesForProgram } from "./student-utils.ts";
import type { AssignmentRecord, Program } from "./types";

// Lingkup tampilan Nilai Akhir pamong/tutor: satu program + satu kelas
// dari penugasannya pada periode sesi. Penugasan gabungan satu program
// (kelas_kelompok = nama program, mis. "Paket B") diuraikan menjadi
// kelas-kelas program itu supaya tutor memilih kelas yang konkret.
export type FinalScoreScope = {
  key: string;
  program: Program;
  grade: string;
  label: string;
};

const PROGRAM_ORDER: Program[] = ["Paket A", "Paket B", "Paket C"];

export function finalScoreScopes(assignments: AssignmentRecord[]): FinalScoreScope[] {
  const scopes = new Map<string, FinalScoreScope>();
  for (const assignment of assignments) {
    for (const grade of classesForProgram(assignment.program)) {
      if (!assignmentCoversGrade(assignment, assignment.program, grade)) continue;
      const key = `${assignment.program}|${grade}`;
      if (!scopes.has(key)) {
        scopes.set(key, {
          key,
          program: assignment.program,
          grade,
          label: `${assignment.program} Kelas ${grade}`,
        });
      }
    }
  }
  return [...scopes.values()].sort((a, b) =>
    PROGRAM_ORDER.indexOf(a.program) - PROGRAM_ORDER.indexOf(b.program)
    || classesForProgram(a.program).indexOf(a.grade) - classesForProgram(b.program).indexOf(b.grade));
}

export type FinalScoreSubject = {
  code: string;
  name: string;
};

/**
 * Mata pelajaran yang diampu pada satu lingkup program+kelas, unik per
 * kode, nama mengikuti aturan lingkup kelas dan tahun ajaran (Kelas X
 * C-SEJMIN tampil "Sejarah Wajib", tahun ajaran lama "Sejarah
 * Peminatan"). Untuk administrator daftar penugasan yang masuk
 * adalah seluruh penugasan, jadi kolomnya seluruh mapel yang diampu
 * pada kelas itu.
 */
export function finalScoreSubjects(
  assignments: AssignmentRecord[],
  program: Program,
  grade: string,
  academicYear?: string,
): FinalScoreSubject[] {
  const subjects = new Map<string, FinalScoreSubject>();
  for (const assignment of assignments) {
    if (!assignmentCoversGrade(assignment, program, grade)) continue;
    if (!subjects.has(assignment.subjectCode)) {
      subjects.set(assignment.subjectCode, {
        code: assignment.subjectCode,
        name: subjectDisplayName(assignment.subjectCode, assignment.subject, grade, academicYear),
      });
    }
  }
  return [...subjects.values()].sort((a, b) => a.name.localeCompare(b.name, "id-ID"));
}

/**
 * Saring peta nilai peserta hanya ke mata pelajaran yang boleh dilihat
 * peran teacher (mapel penugasannya). Bootstrap sebelumnya mengirim
 * scoreMap/asasMap seluruh mapel untuk peserta dalam lingkup kelas
 * guru; penyaringan ini menutup kebocoran nilai mapel guru lain.
 */
export function filterScoreMapsToSubjects<T extends {
  scoreMap?: Record<string, number>;
  asasMap?: Record<string, number>;
}>(student: T, subjectCodes: Set<string>): T {
  const scoreMap = Object.fromEntries(
    Object.entries(student.scoreMap ?? {}).filter(([key]) => subjectCodes.has(key.split(":")[0])),
  );
  const asasMap = Object.fromEntries(
    Object.entries(student.asasMap ?? {}).filter(([code]) => subjectCodes.has(code)),
  );
  return { ...student, scoreMap, asasMap };
}
