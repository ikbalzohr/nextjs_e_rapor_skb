import { assignmentCoversGrade, normalizedScope } from "./assignment-utils";
import { curriculumForStudent, type ReportSubjectDefinition } from "./report-utils";
import type { AssignmentRecord, AtpModuleRecord, Program, Student } from "./types";

type StudentReportAnalysis = {
  ready: boolean;
  completion: number;
  completedSubjects: number;
  totalSubjects: number;
  missingSubjects: ReportSubjectDefinition[];
  electivesValid: boolean;
};

export type ProgramReportMetric = {
  program: Program;
  phaseLabel: string;
  studentCount: number;
  readyCount: number;
  incompleteCount: number;
  completedSubjectSlots: number;
  totalSubjectSlots: number;
  progress: number;
};

export type ReportReadinessMetrics = {
  totalReports: number;
  readyReports: number;
  readinessPercent: number;
  completedSubjectSlots: number;
  totalSubjectSlots: number;
  subjectCompletionPercent: number;
  missingScoreStudents: number;
  missingSubjectSlots: number;
  missingNotes: number;
  missingElectives: number;
  programs: ProgramReportMetric[];
};

export type AssignmentProgressMetric = {
  id: number;
  teacher: string;
  subject: string;
  subjectCode: string;
  program: Program;
  className: string;
  studentCount: number;
  assessedCells: number;
  totalCells: number;
  progress: number;
  status: "Lengkap" | "Berjalan" | "Belum mulai" | "ATP belum tersedia";
};

const programPhaseLabels: Record<Program, string> = {
  "Paket A": "Fase A-C - Kelas I-VI",
  "Paket B": "Fase D - Kelas VII-IX",
  "Paket C": "Fase E-F - Kelas X-XII",
};

function semesterLabel(semester: number): "Ganjil" | "Genap" {
  return semester === 2 ? "Genap" : "Ganjil";
}

function moduleObjectivesForStudent(
  student: Student,
  subjectCode: string,
  atpModules: AtpModuleRecord[],
  semester: number,
) {
  const candidates = atpModules.filter((module) =>
    module.subjectCode === subjectCode
    && module.phase === student.phase
    && module.semester === semesterLabel(semester),
  );

  const exactGrade = candidates.filter(
    (module) => normalizedScope(module.grade) === normalizedScope(student.className),
  );
  const relevantModules = exactGrade.length ? exactGrade : candidates;

  const seen = new Set<string>();
  return relevantModules.flatMap((module) =>
    module.objectives
      .filter((objective) => {
        const key = `${module.subjectCode}:${objective.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((objective) => ({
        subjectCode: module.subjectCode,
        objectiveId: objective.id,
      })),
  );
}

function reportSubjectHasScore(
  student: Student,
  subject: ReportSubjectDefinition,
  atpModules: AtpModuleRecord[],
  semester: number,
) {
  const sourceCodes = subject.sourceCodes ?? [subject.code];
  const objectives = sourceCodes.flatMap((subjectCode) =>
    moduleObjectivesForStudent(student, subjectCode, atpModules, semester),
  );

  if (!objectives.length) return false;

  return objectives.some(
    (objective) => (student.scoreMap?.[`${objective.subjectCode}:${objective.objectiveId}`] ?? 0) > 0,
  );
}

export function analyzeStudentReport(
  student: Student,
  atpModules: AtpModuleRecord[],
  semester: number,
): StudentReportAnalysis {
  const subjects = curriculumForStudent(student);
  const missingSubjects = subjects.filter(
    (subject) => !reportSubjectHasScore(student, subject, atpModules, semester),
  );
  const completedSubjects = subjects.length - missingSubjects.length;
  const electivesCount = student.electiveSubjectCodes?.length ?? 0;
  const electivesValid = student.program !== "Paket C"
    || student.phase !== "F"
    || (electivesCount >= 4 && electivesCount <= 5);

  return {
    ready: subjects.length > 0 && missingSubjects.length === 0 && electivesValid,
    completion: subjects.length ? Math.round((completedSubjects / subjects.length) * 100) : 0,
    completedSubjects,
    totalSubjects: subjects.length,
    missingSubjects,
    electivesValid,
  };
}

export function buildReportReadinessMetrics(
  students: Student[],
  atpModules: AtpModuleRecord[],
  semester: number,
): ReportReadinessMetrics {
  const analyses = new Map(
    students.map((student) => [student.id, analyzeStudentReport(student, atpModules, semester)]),
  );

  const totalReports = students.length;
  const readyReports = students.filter((student) => analyses.get(student.id)?.ready).length;
  const completedSubjectSlots = students.reduce(
    (total, student) => total + (analyses.get(student.id)?.completedSubjects ?? 0),
    0,
  );
  const totalSubjectSlots = students.reduce(
    (total, student) => total + (analyses.get(student.id)?.totalSubjects ?? 0),
    0,
  );

  const programs = (["Paket A", "Paket B", "Paket C"] as Program[]).map((program) => {
    const programStudents = students.filter((student) => student.program === program);
    const completed = programStudents.reduce(
      (total, student) => total + (analyses.get(student.id)?.completedSubjects ?? 0),
      0,
    );
    const required = programStudents.reduce(
      (total, student) => total + (analyses.get(student.id)?.totalSubjects ?? 0),
      0,
    );
    const readyCount = programStudents.filter((student) => analyses.get(student.id)?.ready).length;

    return {
      program,
      phaseLabel: programPhaseLabels[program],
      studentCount: programStudents.length,
      readyCount,
      incompleteCount: Math.max(programStudents.length - readyCount, 0),
      completedSubjectSlots: completed,
      totalSubjectSlots: required,
      progress: required ? Math.round((completed / required) * 100) : 0,
    };
  });

  return {
    totalReports,
    readyReports,
    readinessPercent: totalReports ? Math.round((readyReports / totalReports) * 100) : 0,
    completedSubjectSlots,
    totalSubjectSlots,
    subjectCompletionPercent: totalSubjectSlots
      ? Math.round((completedSubjectSlots / totalSubjectSlots) * 100)
      : 0,
    missingScoreStudents: students.filter(
      (student) => (analyses.get(student.id)?.missingSubjects.length ?? 0) > 0,
    ).length,
    missingSubjectSlots: Math.max(totalSubjectSlots - completedSubjectSlots, 0),
    missingNotes: students.filter((student) => !student.note.trim()).length,
    missingElectives: students.filter(
      (student) => !analyses.get(student.id)?.electivesValid,
    ).length,
    programs,
  };
}

export function buildAssignmentProgressMetrics(
  assignments: AssignmentRecord[],
  students: Student[],
  atpModules: AtpModuleRecord[],
  semester: number,
): AssignmentProgressMetric[] {
  return assignments.map((assignment) => {
    const scopedStudents = students.filter((student) =>
      assignmentCoversGrade(assignment, student.program, student.className),
    );

    let assessedCells = 0;
    let totalCells = 0;

    for (const student of scopedStudents) {
      const objectives = moduleObjectivesForStudent(
        student,
        assignment.subjectCode,
        atpModules,
        semester,
      );
      totalCells += objectives.length;
      assessedCells += objectives.filter(
        (objective) => (student.scoreMap?.[`${objective.subjectCode}:${objective.objectiveId}`] ?? 0) > 0,
      ).length;
    }

    const progress = totalCells ? Math.round((assessedCells / totalCells) * 100) : 0;
    const status: AssignmentProgressMetric["status"] = totalCells === 0
      ? "ATP belum tersedia"
      : progress === 100
        ? "Lengkap"
        : progress > 0
          ? "Berjalan"
          : "Belum mulai";

    return {
      id: assignment.id,
      teacher: assignment.teacher,
      subject: assignment.subject,
      subjectCode: assignment.subjectCode,
      program: assignment.program,
      className: assignment.className,
      studentCount: scopedStudents.length,
      assessedCells,
      totalCells,
      progress,
      status,
    };
  });
}
