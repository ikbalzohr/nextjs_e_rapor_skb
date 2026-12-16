import type { AppRole, AuthSession } from "../../../db/auth";
import type { DriveBootstrapData, SheetRow } from "../../../db/database";
import type { Gender, Period, Program, StudentStatus } from "./bootstrap-mapper";

export type IncomingStudent = {
  id?: number;
  nisn: string;
  name: string;
  program: Program;
  className: string;
  rombelId?: string;
  phase: string;
  gender: Gender;
  // Agama peserta didik (opsional: tidak dikirim berarti tidak diubah,
  // peserta baru mendapat bawaan Islam).
  religion?: string;
  status: StudentStatus;
  sick?: number;
  permit?: number;
  absent?: number;
  note?: string;
  scores?: number[];
  electiveSubjectCodes?: string[];
  extracurricular?: Array<{ name: string; predicate?: string; description?: string }>;
  cocurricularDescription?: string;
};

export type IncomingScore = {
  studentId: number;
  subjectCode: string;
  objectiveOrder: number;
  tpId: string;
  score: number;
};

export type IncomingAsas = {
  studentId: number;
  subjectCode: string;
  score: number;
};

export type BootstrapAction =
  | "import"
  | "sync"
  | "attendance"
  | "score"
  | "scores"
  | "asas"
  | "settings"
  | "staffPeriod"
  | "homeroom"
  | "teachingAssignment"
  | "studentElectives"
  | "upsertStaff"
  | "resetStaffPassword"
  | "deleteStaff"
  | "deleteStudent"
  | "upsertClassGroup"
  | "deleteClassGroup"
  | "upsertSubject"
  | "deleteSubject"
  | "upsertAssignment"
  | "deleteAssignment"
  | "upsertObjective"
  | "deleteObjective"
  | "reportRowVisibility"
  | "createModule"
  | "updateModule"
  | "deleteModule"
  | "reportLock"
  | "createPeriod"
  | "setActivePeriod";

export type BootstrapBody = {
  action?: BootstrapAction;
  // Periode kerja yang diminta klien. Server memvalidasinya lewat
  // resolveEffectivePeriod: admin boleh memakai periode apa pun yang
  // didukung, teacher/homeroom wajib memakai periode sesi.
  academicYear?: string;
  semester?: number;
  students?: IncomingStudent[];
  student?: IncomingStudent;
  studentId?: number;
  scoreIndex?: number;
  subjectCode?: string;
  objectiveOrder?: number;
  tpId?: string;
  score?: number;
  scoreItems?: IncomingScore[];
  asasItems?: IncomingAsas[];
  electiveSubjectCodes?: string[];
  classGroupId?: number;
  userId?: number;
  assignmentId?: number;
  isActive?: boolean;
  reportLocked?: boolean;
  reportLockNote?: string;
  staff?: { id?: number; name: string; nip?: string; birthYear?: string; position: string; role: AppRole; username?: string };
  classGroup?: { id?: number; code: string; program: Program; className: string; phase: string; isActive?: boolean };
  subject?: { id?: number; code: string; name: string; program: Program; phase: string; groupName: string; isActive?: boolean };
  assignment?: { id?: number; userId: number; subjectId: number; className: string };
  objective?: { id?: string; moduleId: string; code: string; description: string; jp?: number };
  // Hapus satu TP (deleteObjective) memakai objectiveId = tp_id.
  objectiveId?: string;
  // Atur tampil baris rapor per rombel (reportRowVisibility): kode_baris
  // rapor (termasuk C-IPAE/C-IPSE) untuk rombel itu pada periode kerja.
  reportRow?: { rombelId: string; code: string; visible: boolean };
  module?: { subjectCode: string; title: string; phase: string; grade: string; semester: string };
  // Kelola Bab / Unit ATP mandiri: updateModule memakai moduleId +
  // moduleTitle; deleteModule memakai moduleId.
  moduleId?: string;
  moduleTitle?: string;
  // Tambah tahun ajaran / periode (admin): tahun mulai + semester periode
  // baru, periode sumber salinan, dan pilihan salin struktur / peserta.
  // setActivePeriod memakai targetPeriodId.
  newPeriod?: {
    startYear: number;
    semester: number;
    sourcePeriodId?: string;
    copyStructure?: boolean;
    copyStudents?: boolean;
  };
  targetPeriodId?: string;
  settings?: {
    schoolName?: string;
    npsn?: string;
    address?: string;
    principalName?: string;
    principalNip?: string;
    reportDate?: string;
    reportPlace?: string;
  };
};

export type BootstrapServiceContext = {
  session: AuthSession;
  period: Period;
  currentPeriodId: string;
  operationContext: SheetRow;
  data?: DriveBootstrapData;
};
