import type { AssignmentRecord, Program } from "./types";

export function normalizedScope(value: string) {
  return value.trim().toLocaleUpperCase("id-ID").replace(/\s+/g, " ");
}

export function assignmentCoversGrade(assignment: AssignmentRecord, program: Program, grade: string) {
  return assignment.program === program
    && (normalizedScope(assignment.className) === normalizedScope(grade)
      || normalizedScope(assignment.className) === normalizedScope(program));
}

export function average(values: number[]) {
  const assessedValues = values.filter((value) => Number.isFinite(value) && value > 0);
  if (!assessedValues.length) return 0;
  // Mengikuti workbook: tanpa pembulatan ke bilangan bulat, maksimal 1 desimal.
  return Math.round((assessedValues.reduce((sum, value) => sum + value, 0) / assessedValues.length) * 10) / 10;
}
