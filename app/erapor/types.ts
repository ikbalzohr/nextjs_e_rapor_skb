export type ViewId =
  | "dashboard"
  | "master"
  | "curriculum"
  | "grades"
  | "finalScores"
  | "homeroom"
  | "attendance"
  | "ledger"
  | "reports"
  | "settings";

export type Program = "Paket A" | "Paket B" | "Paket C";
export type AppRole = "admin" | "teacher" | "homeroom";

export type Student = {
  id: number;
  nisn: string;
  name: string;
  program: Program;
  className: string;
  rombelId?: string;
  phase: string;
  gender: "L" | "P";
  // Agama peserta didik (Islam/Kristen/Katolik/Hindu/Buddha/Khonghucu, bawaan
  // Islam); menentukan baris/mapel agama pada rapor, ledger, dan input
  // nilai. Diatur administrator di Data Master Peserta Didik.
  religion: string;
  status: "Aktif" | "Perlu dilengkapi";
  scores: number[];
  scoreMap?: Record<string, number>;
  // Nilai ASAS per mata pelajaran (kode_mapel -> nilai), komponen ke-7
  // nilai akhir mengikuti workbook Rapor SKB Buol.
  asasMap?: Record<string, number>;
  sick: number;
  permit: number;
  absent: number;
  note: string;
  electiveSubjectCodes?: string[];
  extracurricular?: Array<{ name: string; predicate: string; description: string }>;
  // Deskripsi capaian kokurikuler untuk bagian B rapor (kolom
  // deskripsi_kokurikuler pada peserta_periode).
  cocurricularDescription?: string;
};

export type AtpObjectiveRecord = {
  id: string;
  objectiveOrder: number;
  code: string;
  description: string;
  jp: number;
};

export type AtpModuleRecord = {
  phase: "A" | "B" | "C" | "D" | "E" | "F";
  subject: string;
  subjectCode: string;
  grade: string;
  semester: "Ganjil" | "Genap";
  moduleId: string;
  moduleOrder: number;
  moduleTitle: string;
  sourceFolder: string;
  sourceUrl: string;
  objectives: AtpObjectiveRecord[];
};

export type CurrentUser = {
  id: number;
  username: string;
  name: string;
  email: string;
  role: AppRole;
  roleLabel: string;
};

export type MasterTab = "Peserta Didik" | "Pamong/Tutor" | "Rombel" | "Mata Pelajaran" | "Penugasan" | "Periode";

export type PeriodRecord = {
  periodId: string;
  academicYear: string;
  semester: number;
  label: string;
  isActive: boolean;
};
export type MasterEditorKind = "student" | "staff" | "classGroup" | "subject" | "assignment";
export type MasterEditor = {
  kind: MasterEditorKind;
  data: Record<string, string | number | boolean | undefined>;
};

export type ClassGroupRecord = {
  id: number;
  // ID rombel apa adanya dari database (mis. "ROM-007"); dipakai untuk
  // mencocokkan peserta didik (Student.rombelId) dan pengaturan tampil
  // baris rapor per rombel.
  rombelId: string;
  code: string;
  program: Program;
  className: string;
  phase: string;
  isActive: boolean;
  homeroomUserId: number | null;
  homeroomTeacher: string;
};

export type SubjectRecord = {
  id: number;
  code: string;
  name: string;
  program: Program;
  phase: string;
  groupName: string;
  isActive: boolean;
};

export type AssignmentRecord = {
  id: number;
  teacher: string;
  teacherId: number;
  subject: string;
  subjectCode: string;
  subjectId: number;
  program: Program;
  className: string;
  academicYear: string;
  semester: number;
};

export type SchoolSettingsRecord = {
  schoolName: string;
  npsn: string;
  address: string;
  principalName: string;
  principalNip: string;
  academicYear: string;
  semester: number;
  reportDate: string;
  reportPlace: string;
};

// Pengaturan tampil satu baris rapor untuk satu rombel pada periode
// kerja. Tidak ada pengaturan berarti barisnya tampil (bawaan).
export type ReportRowVisibilityRecord = {
  rombelId: string;
  code: string;
  visible: boolean;
};

export type ReportLockState = {
  locked: boolean;
  lockedBy: string;
  lockedAt: string;
  note: string;
};

export type ScoreDraft = {
  studentId: number;
  subjectCode: string;
  objectiveOrder: number;
  tpId: string;
  score: number;
};
