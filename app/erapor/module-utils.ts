// Helper murni penomoran Bab / Unit ATP per semester. Dipakai handler
// createModule (server) dan tes regresi supaya aturannya satu sumber:
// nomor bab urut 1, 2, 3, … di dalam lingkup mata pelajaran + fase +
// kelas + semester yang sama; Semester Genap mulai lagi dari Bab 1
// (keputusan Tuan 2026-12-14, menggantikan penomoran lintas semester
// yang membuat bab baru di Ganjil melompat, mis. 1, 2, lalu 4).

export type ModuleOrderRow = {
  subjectCode: string;
  phase: string;
  grade: string;
  semester: string;
  order: number;
};

export type ModuleOrderScope = {
  subjectCode: string;
  phase: string;
  grade: string;
  semester: string;
};

// Nomor bab berikutnya untuk bab baru pada lingkup tersebut: nomor
// terbesar dalam semester yang sama + 1. Bab semester lain tidak
// memengaruhi penomoran semester ini.
export function nextModuleOrder(modules: ModuleOrderRow[], scope: ModuleOrderScope): number {
  const sameScope = modules.filter(
    (module) =>
      module.subjectCode === scope.subjectCode
      && module.phase === scope.phase
      && module.grade === scope.grade
      && module.semester === scope.semester,
  );
  return Math.max(0, ...sameScope.map((module) => Number(module.order) || 0)) + 1;
}

// Penomoran ulang seluruh bab menjadi 1..n per lingkup (mata pelajaran +
// fase + kelas + semester), urutan relatif lama dipertahankan. Dipakai
// sebagai acuan aturan renumbering data yang sudah ada dan dites di
// scripts/test-description.mjs.
export function renumberedModuleOrders<T extends ModuleOrderRow & { moduleId: string }>(
  modules: T[],
): Map<string, number> {
  const groups = new Map<string, T[]>();
  for (const module of modules) {
    const key = [module.subjectCode, module.phase, module.grade, module.semester].join("|");
    const group = groups.get(key) ?? [];
    group.push(module);
    groups.set(key, group);
  }
  const result = new Map<string, number>();
  for (const group of groups.values()) {
    [...group]
      .sort((a, b) => a.order - b.order || a.moduleId.localeCompare(b.moduleId))
      .forEach((module, index) => result.set(module.moduleId, index + 1));
  }
  return result;
}

// Kode TP yang awalannya nomor bab mengikuti nomor bab baru, supaya
// Bab 1 tidak berisi "TP 4.1". Hanya pola yang terbukti memakai nomor
// bab yang ditulis ulang, dan hanya bila awalannya memang nomor bab
// lama: "TP {bab}.n", "TP {huruf}.{bab}.n" (mis. Ekonomi Fase E
// "TP E.4.1"), dan "TP {bab}.n-m". Pola lain (mis. "TP 10.11",
// "TP 10.A.1") adalah skema kode berbeda dan tidak disentuh. Kode TP
// hanya tampilan — keunikannya per bab dan tidak dirujuk nilai
// (nilai merujuk tp_id).
export function rewriteObjectiveCode(code: string, oldOrder: number, newOrder: number): string {
  if (oldOrder === newOrder) return code;
  let match = /^TP (\d+)\.(\d+)$/.exec(code);
  if (match && Number(match[1]) === oldOrder) return `TP ${newOrder}.${match[2]}`;
  match = /^TP ([A-Z])\.(\d+)\.(\d+)$/.exec(code);
  if (match && Number(match[2]) === oldOrder) return `TP ${match[1]}.${newOrder}.${match[3]}`;
  match = /^TP (\d+)\.(\d+-\d+)$/.exec(code);
  if (match && Number(match[1]) === oldOrder) return `TP ${newOrder}.${match[2]}`;
  return code;
}
