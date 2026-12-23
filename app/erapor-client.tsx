"use client";

import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import type { StaffRecord } from "./components/staff-master-table";
import MasterEditorModal from "./components/master-editor-modal";
import ModuleEditorModal, { type ModuleEditorState } from "./components/module-editor-modal";
import PeriodEditorModal, { type PeriodEditorState } from "./components/period-editor-modal";
import TpEditorModal, { type TpEditorState } from "./components/tp-editor-modal";
import { AppLoadError, AppLoadingState } from "./components/ui/app-state";
import { ConfirmDialog, UnsavedChangesDialog } from "./components/ui/dialog";
import { average, assignmentCoversGrade } from "./erapor/assignment-utils";
import { buildCompetencyDescription, buildMergedCompetencyDescription, finalScore as computeFinalScore, type DescriptionPhase } from "./erapor/description";
import EraporShell, { type AppToast } from "./erapor/erapor-shell";
import { finalScoreScopes, finalScoreSubjects } from "./erapor/final-score-utils";
import { homeroomCanInputGradesInYear } from "./erapor/homeroom-utils";
import { suggestNextPeriod } from "./erapor/period-utils";
import {
  PACKAGE_C_CHOICE_CATALOG,
  curriculumForStudent,
  filterVisibleReportRows,
  hiddenReportRowCodes,
  ledgerAverage,
  ledgerColumnsForStudents,
  subjectDisplayName,
} from "./erapor/report-utils";
import {
  isValidProgramClass,
  normalizeReligion,
  phaseForClass,
  religionForSubjectCode,
  compareStudentsByName,
  sortStudentsByName,
} from "./erapor/student-utils";
import { defaultSettings, tpLabels } from "./erapor/static-data";
import AttendanceView from "./erapor/views/attendance-view";
import CurriculumView from "./erapor/views/curriculum-view";
import DashboardView from "./erapor/views/dashboard-view";
import FinalScoresView from "./erapor/views/final-scores-view";
import GradesView from "./erapor/views/grades-view";
import GradeImportView, { type GradeImportSaveCell } from "./erapor/views/grade-import-view";
import HomeroomView from "./erapor/views/homeroom-view";
import LedgerView from "./erapor/views/ledger-view";
import MasterView from "./erapor/views/master-view";
import ReportsView from "./erapor/views/reports-view";
import SettingsView from "./erapor/views/settings-view";
import type {
  AssignmentRecord,
  AtpModuleRecord,
  AtpObjectiveRecord,
  ClassGroupRecord,
  CurrentUser,
  MasterEditor,
  MasterEditorKind,
  MasterTab,
  PeriodRecord,
  Program,
  ReportLockState,
  ReportRowVisibilityRecord,
  SchoolSettingsRecord,
  ScoreDraft,
  Student,
  SubjectRecord,
  ViewId,
} from "./erapor/types";

type ConfirmRequest = {
  title: string;
  description: string;
  confirmLabel: string;
  tone: "danger" | "warning" | "default";
  onConfirm: () => Promise<void>;
};

type PendingScopeChange = {
  label: string;
  apply: () => void;
};

export type WorkingPeriodOption = { academicYear: string; semester: number; label?: string; periodId?: string; isActive?: boolean };

export default function EraporClient({ currentUser, selectedPeriod, availablePeriods, onLogout }: { currentUser: CurrentUser; selectedPeriod: { academicYear: string; semester: number }; availablePeriods?: WorkingPeriodOption[]; onLogout: () => Promise<void> }) {
  const [view, setView] = useState<ViewId>("dashboard");


  const [students, setStudents] = useState<Student[]>([]);
  const [staff, setStaff] = useState<StaffRecord[]>([]);
  const [classGroups, setClassGroups] = useState<ClassGroupRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRecord[]>([]);
  const [atpModules, setAtpModules] = useState<AtpModuleRecord[]>([]);
  const [databaseConnected, setDatabaseConnected] = useState(false);
  const [databaseProvider, setDatabaseProvider] = useState("Database");
  const [settings, setSettings] = useState<SchoolSettingsRecord>({ ...defaultSettings, ...selectedPeriod });
  const [reportLock, setReportLock] = useState<ReportLockState>({ locked: false, lockedBy: "", lockedAt: "", note: "" });
  // Pengaturan tampil baris rapor per rombel pada periode kerja. Tidak ada
  // pengaturan berarti barisnya tampil (bawaan).
  const [reportRowVisibility, setReportRowVisibility] = useState<ReportRowVisibilityRecord[]>([]);
  const [visibilitySaving, setVisibilitySaving] = useState(false);
  const [ledgerRombelId, setLedgerRombelId] = useState("");
  const [finalScoreScopeKey, setFinalScoreScopeKey] = useState("");
  // Mode Input Nilai: per bab (bawaan lama) atau impor nilai Excel
  // satu rombel (unduh format, isi, unggah, pratinjau, simpan).
  const [gradesMode, setGradesMode] = useState<"bab" | "impor">("bab");
  const [importRombelId, setImportRombelId] = useState("");
  const [importGrade, setImportGrade] = useState("");
  const [importSubjectCode, setImportSubjectCode] = useState("");
  // Periode kerja yang sedang ditampilkan. Untuk teacher / homeroom nilainya
  // tetap sama dengan periode sesi (terkunci). Untuk admin nilainya bisa
  // diganti lewat dropdown periode tanpa login ulang.
  const [loadedPeriod, setLoadedPeriod] = useState(selectedPeriod);
  // Periode terakhir yang berhasil dimuat. Dipakai untuk mengembalikan
  // pemilih periode bila pemuatan periode baru gagal.
  const previousPeriodRef = useRef(selectedPeriod);
  const [program, setProgram] = useState<Program>("Paket B");
  const [phase, setPhase] = useState("D");
  const [grade, setGrade] = useState("VIII");
  const [subjectCode, setSubjectCode] = useState("B-IPA");
  const [semesterLabel, setSemesterLabel] = useState<"Ganjil" | "Genap">("Ganjil");
  const [moduleId, setModuleId] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState(1);
  const [reportProgram, setReportProgram] = useState<Program>("Paket A");
  const [activeReportPage, setActiveReportPage] = useState("cover");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<AppToast | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  // Pesan error terakhir dari server (mis. NISN duplikat), supaya penolakan
  // server bisa ditampilkan apa adanya, bukan hanya "belum berhasil".
  const lastPersistErrorRef = useRef<string | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [pendingScopeChange, setPendingScopeChange] = useState<PendingScopeChange | null>(null);
  const [scopeChangeBusy, setScopeChangeBusy] = useState(false);
  const [masterTab, setMasterTab] = useState<MasterTab>("Peserta Didik");
  const [saving, setSaving] = useState(false);
  const [savingScores, setSavingScores] = useState(false);
  const [scoreSaveStatus, setScoreSaveStatus] = useState<"saved" | "dirty" | "error">("saved");
  // Pesan error simpan terakhir — ditampilkan menetap di Input Nilai supaya
  // penyebab kegagalan tetap terlihat setelah toast 3 detik hilang.
  const [scoreSaveError, setScoreSaveError] = useState<string | null>(null);
  const [pendingScores, setPendingScores] = useState<Record<string, ScoreDraft>>({});
  const [pendingAsas, setPendingAsas] = useState<Record<string, number>>({});
  // Potret kehadiran terakhir yang tersimpan di server, untuk menandai
  // perubahan kehadiran yang belum disimpan (temuan 12).
  const [attendanceBaseline, setAttendanceBaseline] = useState<Record<number, { sick: number; permit: number; absent: number; note: string }>>({});
  const [masterEditor, setMasterEditor] = useState<MasterEditor | null>(null);
  // Editor tambah / edit Tujuan Pembelajaran (khusus admin).
  const [tpEditor, setTpEditor] = useState<TpEditorState | null>(null);
  // Editor tambah / edit Bab / Unit ATP yang berdiri sendiri.
  const [moduleEditor, setModuleEditor] = useState<ModuleEditorState | null>(null);
  // Daftar periode untuk pemilih periode admin dan tab Periode. Dimulai
  // dari daftar yang dimuat portal, lalu diperbarui setempat saat admin
  // menambah periode atau mengganti periode aktif (tanpa muat ulang).
  const [periodOptions, setPeriodOptions] = useState<WorkingPeriodOption[]>(availablePeriods ?? []);
  const [periodEditor, setPeriodEditor] = useState<PeriodEditorState | null>(null);
  const [loadingPeriodData, setLoadingPeriodData] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [syncState, setSyncState] = useState<"loading" | "saving" | "saved" | "error">("loading");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);



  useEffect(() => () => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
  }, []);

  useEffect(() => {
    let active = true;
    // Setiap pemuatan periode (awal, ganti periode, coba lagi) harus
    // menampilkan status loading dan membersihkan error sebelumnya,
    // supaya aplikasi tidak terasa diam saat datanya sedang dimuat.
    setLoadError(null);
    setLoadingPeriodData(true);
    setSyncState("loading");
    fetch(`/api/bootstrap?academicYear=${encodeURIComponent(loadedPeriod.academicYear)}&semester=${loadedPeriod.semester}`)
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Gagal memuat data periode.");
        return payload;
      })
      .then((payload) => {
        if (!active || !payload) return;
        // Daftar peserta selalu urut abjad A-Z (nama sama urut NISN)
        // di semua tampilan: Input Nilai, Nilai Akhir, ledger, format
        // impor Excel, Rapor & PDF, dan Data Master.
        setStudents(sortStudentsByName(payload.students ?? []));
        setAttendanceBaseline(snapshotAttendance(payload.students ?? []));
        setStaff(payload.staff ?? []);
        setClassGroups(payload.classGroups ?? []);
        setSubjects(payload.subjects ?? []);
        setAssignments(payload.assignments ?? []);
        setReportLock(payload.reportLock ?? { locked: false, lockedBy: "", lockedAt: "", note: "" });
        setReportRowVisibility(payload.reportRowVisibility ?? []);
        setDatabaseConnected(Boolean(payload.database?.connected));
        setDatabaseProvider(payload.database?.provider ?? "Database");
        const firstAssignment = payload.assignments?.[0] as AssignmentRecord | undefined;
        const firstGroup = payload.classGroups?.[0] as ClassGroupRecord | undefined;
        const firstStudent = payload.students?.[0] as Student | undefined;
        if (currentUser.role === "teacher" && firstAssignment) {
          setProgram(firstAssignment.program);
          setGrade(firstAssignment.className === "Paket A" ? "I" : firstAssignment.className);
          setPhase(firstAssignment.program === "Paket A" ? "A" : firstAssignment.program === "Paket B" ? "D" : firstAssignment.className === "X" ? "E" : "F");
          setSubjectCode(firstAssignment.subjectCode);
        } else if (currentUser.role === "homeroom" && firstGroup) {
          setProgram(firstGroup.program);
          setGrade(firstGroup.className === "Paket A" ? "I" : firstGroup.className);
          setPhase(firstGroup.program === "Paket A" ? "A" : firstGroup.program === "Paket B" ? "D" : firstGroup.className === "X" ? "E" : "F");
          setReportProgram(firstStudent?.program ?? firstGroup.program);
          if (firstStudent) setSelectedStudentId(firstStudent.id);
        }
        if (payload.atpModules) setAtpModules(payload.atpModules);
        if (payload.settings) {
          const nextSettings = { ...defaultSettings, ...payload.settings, ...loadedPeriod };
          setSettings(nextSettings);
          setSemesterLabel(loadedPeriod.semester === 1 ? "Ganjil" : "Genap");
        }
        const syncedAt = new Date().toISOString();
        setLastSyncedAt(syncedAt);
        previousPeriodRef.current = loadedPeriod;
        setSyncState("saved");
      })
      .catch((error) => {
        if (!active) return;
        const message = error instanceof Error ? error.message : "Gagal memuat data periode.";
        setLoadError(message);
        setSyncState("error");
        setToast({ message, tone: "danger" });
        // Bila pemuatan periode baru gagal, kembalikan pemilih ke periode
        // terakhir yang berhasil dimuat supaya data lama tetap tampil.
        // Bila periode lama pun gagal dimuat, tidak ada yang dikembalikan
        // dan layar error tetap tampil bersama tombol coba lagi.
        if (loadedPeriod.academicYear !== previousPeriodRef.current.academicYear
          || loadedPeriod.semester !== previousPeriodRef.current.semester) {
          setLoadedPeriod(previousPeriodRef.current);
        }
      })
      .finally(() => {
        if (active) setLoadingPeriodData(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser.role, reloadKey, loadedPeriod]);

  const reportStudents = useMemo(() => students.filter((student) => student.program === reportProgram), [reportProgram, students]);
  const selectedStudent = useMemo(() => reportStudents.find((student) => student.id === selectedStudentId) ?? reportStudents[0] ?? {
    id: 0,
    nisn: "-",
    name: "Belum ada warga belajar",
    program: reportProgram,
    className: "-",
    phase: reportProgram === "Paket A" ? "A" : reportProgram === "Paket B" ? "D" : "E",
    gender: "L" as const,
    religion: "Islam",
    status: "Perlu dilengkapi" as const,
    scores: [0, 0, 0, 0],
    sick: 0,
    permit: 0,
    absent: 0,
    note: "Data peserta didik pada periode ini belum tersedia.",
    electiveSubjectCodes: [],
    extracurricular: [],
  }, [reportProgram, reportStudents, selectedStudentId]);
  const selectedHomeroom = classGroups.find((group) => group.program === selectedStudent.program && group.className === selectedStudent.className)?.homeroomTeacher ?? "Belum ditetapkan";
  const allPrograms: Program[] = ["Paket A", "Paket B", "Paket C"];
  const programOptions = currentUser.role === "teacher"
    ? allPrograms.filter((item) => assignments.some((assignment) => assignment.program === item))
    : currentUser.role === "homeroom"
      ? allPrograms.filter((item) => classGroups.some((group) => group.program === item))
      : allPrograms;
  const effectiveProgram = programOptions.includes(program) ? program : programOptions[0] ?? program;
  const phaseOptions = effectiveProgram === "Paket A" ? ["A", "B", "C"] : effectiveProgram === "Paket B" ? ["D"] : ["E", "F"];
  const effectivePhase = phaseOptions.includes(phase) ? phase : phaseOptions[0];
  const gradesByPhase: Record<string, string[]> = {
    A: ["I", "II"],
    B: ["III", "IV"],
    C: ["V", "VI"],
    D: ["VII", "VIII", "IX"],
    E: ["X"],
    F: ["XI", "XII"],
  };
  const configuredGradeOptions = gradesByPhase[effectivePhase] ?? [];
  const gradeOptions = currentUser.role === "teacher"
    ? configuredGradeOptions.filter((item) => assignments.some((assignment) => assignmentCoversGrade(assignment, effectiveProgram, item)))
    : currentUser.role === "homeroom"
      ? configuredGradeOptions.filter((item) => classGroups.some((group) =>
          group.program === effectiveProgram
            && (group.className === item || group.className === group.program),
        ))
      : configuredGradeOptions;
  const effectiveGrade = gradeOptions.includes(grade) ? grade : gradeOptions[0];
  const atpSubjectOptions = Array.from(
    new Map(
      atpModules
        .filter((item) => item.phase === effectivePhase && item.grade === effectiveGrade)
        .filter((item) => currentUser.role !== "teacher" || assignments.some((assignment) =>
          assignment.subjectCode === item.subjectCode && assignmentCoversGrade(assignment, effectiveProgram, effectiveGrade),
        ))
        .map((item) => [item.subjectCode, { code: item.subjectCode, name: subjectDisplayName(item.subjectCode, item.subject, effectiveGrade, loadedPeriod.academicYear) }]),
    ).values(),
  );
  const masterSubjectOptions = subjects
    .filter((item) => item.program === effectiveProgram && item.phase.includes(effectivePhase))
    .filter((item) => currentUser.role !== "teacher" || assignments.some((assignment) =>
      assignment.subjectCode === item.code && assignmentCoversGrade(assignment, effectiveProgram, effectiveGrade),
    ))
    .map((item) => ({ code: item.code, name: subjectDisplayName(item.code, item.name, effectiveGrade, loadedPeriod.academicYear) }));
  const subjectOptions = atpSubjectOptions.length ? atpSubjectOptions : masterSubjectOptions;
  const effectiveSubjectCode = subjectOptions.some((item) => item.code === subjectCode)
    ? subjectCode
    : subjectOptions[0]?.code ?? "DEMO";
  // Daftar bab selalu satu semester dan diurutkan menurut nomor bab
  // per semester (1, 2, 3, …), bukan urutan baris dari database.
  const moduleOptions = atpModules
    .filter(
      (item) =>
        item.phase === effectivePhase &&
        item.grade === effectiveGrade &&
        item.subjectCode === effectiveSubjectCode &&
        item.semester === semesterLabel,
    )
    .sort((a, b) => a.moduleOrder - b.moduleOrder || a.moduleId.localeCompare(b.moduleId));
  const activeModule = moduleOptions.find((item) => item.moduleId === moduleId) ?? moduleOptions[0];
  const activeObjectives: AtpObjectiveRecord[] = activeModule?.objectives ?? tpLabels.map((description, index) => ({
    id: `${effectiveSubjectCode}-${index + 1}`,
    objectiveOrder: index + 1,
    code: `TP ${index + 1}`,
    description,
    jp: 0,
  }));
  const activeSubjectName = subjectDisplayName(effectiveSubjectCode, activeModule?.subject ?? subjectOptions.find((item) => item.code === effectiveSubjectCode)?.name ?? "Mata Pelajaran", effectiveGrade, loadedPeriod.academicYear);
  const teacherCanInputActiveScope = assignments.some((assignment) =>
    assignment.subjectCode === effectiveSubjectCode
      && assignmentCoversGrade(assignment, effectiveProgram, effectiveGrade),
  );
  const canManageTp = currentUser.role === "admin"
    || (currentUser.role === "teacher" && teacherCanInputActiveScope);
  // Input nilai wali kelas dibatasi tahun pelajaran 2024/2025 dan
  // 2025/2026 (pengisian nilai lama); di periode lain wali kelas hanya
  // melihat nilai rombelnya, pengisian lewat guru pengampu.
  const homeroomGradeYearAllowed = homeroomCanInputGradesInYear(loadedPeriod.academicYear);
  const canInputActiveScope = canManageTp
    || (currentUser.role === "homeroom" && homeroomGradeYearAllowed && classGroups.some((group) =>
      group.program === effectiveProgram
        && (group.className === effectiveGrade || group.className === group.program),
    ));
  const ownRombelIds = new Set(classGroups.map((group) => group.rombelId));
  // Mata pelajaran agama hanya menampilkan peserta didik beragama itu:
  // peserta agama lain tidak dipaksa mengisi nilai agama yang bukan
  // agamanya, dan rapornya memakai mapel agamanya sendiri.
  const activeSubjectReligion = religionForSubjectCode(effectiveSubjectCode);
  const programStudents = students.filter(
    (student) =>
      student.program === effectiveProgram &&
      (student.className === effectiveGrade ||
        (effectiveProgram === "Paket A" && student.className === "Paket A" && student.phase === effectivePhase)) &&
      (!activeSubjectReligion || (student.religion || "Islam") === activeSubjectReligion) &&
      // Wali kelas hanya menginput nilai peserta rombel binaannya.
      // Peserta belum berombel tetapi program + kelasnya sama dengan
      // rombel binaan tetap tampil (peserta periode lama 2024/2025
      // rombelnya kosong); server memeriksa batas yang sama.
      (currentUser.role !== "homeroom" || (student.rombelId
        ? ownRombelIds.has(student.rombelId)
        : classGroups.some((group) =>
            group.program === student.program
              && (group.className === student.className || group.className === group.program)))),
  );
  const scoresForModule = (student: Student) =>
    activeObjectives.map((objective, index) =>
      student.scoreMap?.[`${effectiveSubjectCode}:${objective.id}`] ??
      student.scoreMap?.[`${effectiveSubjectCode}:${objective.objectiveOrder}`] ??
      (activeModule ? 0 : student.scores[index] ?? 0),
    );
  // Rerata kelas memakai rumus yang sama dengan rapor: rata-rata TP yang
  // dinilai ditambah ASAS sebagai komponen ke-7 bila ASAS terisi.
  const programAverage = average(programStudents.map((student) =>
    computeFinalScore(scoresForModule(student), student.asasMap?.[effectiveSubjectCode] ?? null) ?? 0,
  ));
  const pendingScoreCount = Object.keys(pendingScores).length + Object.keys(pendingAsas).length;
  const pendingAttendanceCount = useMemo(
    () => students.filter((student) => {
      const baseline = attendanceBaseline[student.id];
      return !baseline
        || baseline.sick !== student.sick
        || baseline.permit !== student.permit
        || baseline.absent !== student.absent
        || baseline.note !== student.note;
    }).length,
    [students, attendanceBaseline],
  );
  const snapshotAttendance = (list: Student[]) => Object.fromEntries(
    list.map((student) => [student.id, { sick: student.sick, permit: student.permit, absent: student.absent, note: student.note }]),
  );
  const filteredStudents = students.filter((student) =>
    `${student.name} ${student.nisn} ${student.program} ${student.className} ${student.religion ?? ""}`.toLowerCase().includes(search.toLowerCase()),
  );
  const query = search.toLowerCase();
  const filteredStaff = staff.filter((item) => `${item.name} ${item.nip} ${item.position}`.toLowerCase().includes(query));
  const filteredGroups = classGroups.filter((item) => `${item.code} ${item.program} ${item.className} ${item.phase}`.toLowerCase().includes(query));
  const filteredSubjects = subjects.filter((item) => `${item.code} ${item.name} ${item.program} ${item.groupName}`.toLowerCase().includes(query));
  const filteredAssignments = assignments.filter((item) => `${item.teacher} ${item.subject} ${item.program} ${item.className}`.toLowerCase().includes(query));
  const assignmentScopeCounts = assignments.reduce<Record<string, number>>((counts, item) => {
    const key = `${item.subjectCode}|${item.className}`;
    counts[key] = (counts[key] ?? 0) + 1;
    return counts;
  }, {});
  const activeStaff = staff.filter((item) => item.isActive);
  const inferToastTone = (message: string): AppToast["tone"] => {
    if (/gagal|belum berhasil|error/i.test(message)) return "danger";
    if (/tidak dapat|hanya dapat|dikunci|maksimal|belum memiliki|belum lengkap|belum dapat/i.test(message)) return "warning";
    if (/diperiksa|terverifikasi|ditandai|informasi/i.test(message)) return "info";
    return "success";
  };

  const showToast = (message: string, tone?: AppToast["tone"]) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ message, tone: tone ?? inferToastTone(message) });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3200);
  };

  const runConfirmRequest = async () => {
    if (!confirmRequest || confirmBusy) return;
    setConfirmBusy(true);
    try {
      await confirmRequest.onConfirm();
      setConfirmRequest(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const requestScopeChange = (label: string, apply: () => void) => {
    if (!pendingScoreCount) {
      apply();
      return;
    }
    setPendingScopeChange({ label, apply });
  };

  const changeProgram = (nextProgram: Program) => {
    if (nextProgram === effectiveProgram) return;
    requestScopeChange("program", () => {
      const nextPhase = nextProgram === "Paket A" ? "A" : nextProgram === "Paket B" ? "D" : "E";
      setProgram(nextProgram);
      setPhase(nextPhase);
      setGrade(gradesByPhase[nextPhase][0]);
      setSubjectCode("");
      setModuleId("");
    });
  };

  const changePhase = (value: string) => {
    if (value === effectivePhase) return;
    requestScopeChange("fase", () => {
      setPhase(value);
      setGrade(gradesByPhase[value][0]);
      setSubjectCode("");
      setModuleId("");
    });
  };

  const changeGrade = (value: string) => {
    if (value === effectiveGrade) return;
    requestScopeChange("kelas", () => {
      setGrade(value);
      setSubjectCode("");
      setModuleId("");
    });
  };

  const changeSubject = (value: string) => {
    if (value === effectiveSubjectCode) return;
    requestScopeChange("mata pelajaran", () => {
      setSubjectCode(value);
      setModuleId("");
    });
  };

  const changeModule = (value: string) => {
    if (value === (activeModule?.moduleId ?? "")) return;
    requestScopeChange("bab / unit ATP", () => setModuleId(value));
  };

  const persist = async (payload: Record<string, unknown>) => {
    setSyncState("saving");
    lastPersistErrorRef.current = null;
    try {
      const response = await fetch("/api/bootstrap", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.ok) {
        setLastSyncedAt(new Date().toISOString());
        setSyncState("saved");
      } else {
        setSyncState("error");
        try {
          const data = await response.json();
          lastPersistErrorRef.current = typeof data?.error === "string" && data.error ? data.error : null;
        } catch {
          lastPersistErrorRef.current = null;
        }
      }
      return response.ok;
    } catch (error) {
      setSyncState("error");
      lastPersistErrorRef.current = error instanceof Error && error.message
        ? `Koneksi ke server gagal: ${error.message}`
        : "Koneksi ke server gagal. Periksa jaringan lalu coba lagi.";
      return false;
    }
  };

  // Varian persist yang mengembalikan isi respons JSON (mis. modul_id yang
  // baru dibuat server); dipakai saat membuat ATP baru dari form TP.
  const persistJson = async (payload: Record<string, unknown>): Promise<{ ok: boolean; data: Record<string, unknown> | null }> => {
    setSyncState("saving");
    lastPersistErrorRef.current = null;
    try {
      const response = await fetch("/api/bootstrap", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => null)) as Record<string, unknown> | null;
      if (response.ok) {
        setLastSyncedAt(new Date().toISOString());
        setSyncState("saved");
      } else {
        setSyncState("error");
        lastPersistErrorRef.current = typeof data?.error === "string" && data.error ? data.error : null;
      }
      return { ok: response.ok, data };
    } catch (error) {
      setSyncState("error");
      lastPersistErrorRef.current = error instanceof Error && error.message
        ? `Koneksi ke server gagal: ${error.message}`
        : "Koneksi ke server gagal. Periksa jaringan lalu coba lagi.";
      return { ok: false, data: null };
    }
  };

  // Ganti periode kerja (khusus admin). Perubahan nilai yang belum disimpan
  // harus dibereskan dulu supaya tidak tertukar antar periode.
  const changeWorkingPeriod = (next: { academicYear: string; semester: number }) => {
    if (currentUser.role !== "admin") return;
    if (next.academicYear === loadedPeriod.academicYear && next.semester === loadedPeriod.semester) return;
    // Jangan terima pergantian lain selagi periode sedang dimuat
    // (pemilih periode sudah nonaktif saat loading; ini pengaman saja).
    if (loadingPeriodData) return;
    if (Object.keys(pendingScores).length > 0 || scoreSaveStatus === "dirty") {
      showToast("Simpan atau buang perubahan nilai terlebih dahulu sebelum mengganti periode.");
      return;
    }
    setLoadedPeriod(next);
  };

  const refreshPeriodData = async () => {
    try {
      const response = await fetch(`/api/bootstrap?academicYear=${encodeURIComponent(loadedPeriod.academicYear)}&semester=${loadedPeriod.semester}`);
      if (!response.ok) {
        setSyncState("error");
        return false;
      }
      const payload = await response.json();
      // Daftar peserta selalu urut abjad A-Z (nama sama urut NISN)
        // di semua tampilan: Input Nilai, Nilai Akhir, ledger, format
        // impor Excel, Rapor & PDF, dan Data Master.
        setStudents(sortStudentsByName(payload.students ?? []));
      setAttendanceBaseline(snapshotAttendance(payload.students ?? []));
      setStaff(payload.staff ?? []);
      setClassGroups(payload.classGroups ?? []);
      setSubjects(payload.subjects ?? []);
      setAssignments(payload.assignments ?? []);
      // Bank TP ikut dimuat ulang supaya TP yang baru ditambah atau diubah
      // langsung tampil di Kurikulum dan di kartu TP Input Nilai.
      if (payload.atpModules) setAtpModules(payload.atpModules);
      setReportLock(payload.reportLock ?? { locked: false, lockedBy: "", lockedAt: "", note: "" });
      setReportRowVisibility(payload.reportRowVisibility ?? []);
      setDatabaseConnected(Boolean(payload.database?.connected));
      setDatabaseProvider(payload.database?.provider ?? "Database");
      setLastSyncedAt(new Date().toISOString());
      setSyncState("saved");
      return true;
    } catch {
      setSyncState("error");
      return false;
    }
  };

  const openNewEditor = () => {
    if (masterTab === "Peserta Didik") setMasterEditor({ kind: "student", data: { nisn: "", name: "", program: "Paket A", className: "I", phase: "A", gender: "L", religion: "Islam", status: "Aktif", extracurricularText: "", cocurricularDescription: "" } });
    if (masterTab === "Pamong/Tutor") setMasterEditor({ kind: "staff", data: { name: "", nip: "", birthYear: "", position: "Pamong / Tutor", role: "teacher" } });
    if (masterTab === "Rombel") setMasterEditor({ kind: "classGroup", data: { code: "", program: "Paket A", className: "I", phase: "A", isActive: true } });
    if (masterTab === "Mata Pelajaran") setMasterEditor({ kind: "subject", data: { code: "", name: "", program: "Paket A", phase: "A-C", groupName: "Umum", isActive: true } });
    if (masterTab === "Penugasan") setMasterEditor({ kind: "assignment", data: { userId: staff.find((item) => item.isActive)?.id ?? 0, subjectId: subjects[0]?.id ?? 0, className: classGroups[0]?.className ?? "Paket A" } });
    if (masterTab === "Periode") {
      const suggestion = suggestNextPeriod(periodOptions);
      const source = periodOptions.find((item) => item.isActive)
        ?? periodOptions.find((item) => item.academicYear === loadedPeriod.academicYear && item.semester === loadedPeriod.semester)
        ?? periodOptions[periodOptions.length - 1];
      setPeriodEditor({
        startYear: String(suggestion.startYear),
        semester: suggestion.semester,
        sourcePeriodId: source?.periodId ?? "",
        copyStructure: true,
        copyStudents: false,
      });
    }
  };

  const setEditorField = (field: string, value: string | number | boolean) => setMasterEditor((current) => current ? ({ ...current, data: { ...current.data, [field]: value } }) : current);

  const saveMasterEditor = async () => {
    if (!masterEditor) return;
    if (masterEditor.kind === "student") {
      // NISN harus unik di periode aktif: tambah baru atau edit dengan NISN
      // milik siswa lain ditolak sebelum ada data yang dikirim ke server.
      // Edit siswa yang sama dengan NISN tak berubah tetap lolos.
      const nisn = String(masterEditor.data.nisn ?? "").trim();
      if (nisn) {
        const clash = students.find((item) => item.nisn.trim() === nisn && item.id !== masterEditor.data.id);
        if (clash) {
          showToast(`NISN sudah terdaftar atas nama ${clash.name}.`, "danger");
          return;
        }
      }
    }
    setSaving(true);
    let payload: Record<string, unknown>;
    if (masterEditor.kind === "student") {
      const { extracurricularText, cocurricularDescription, ...studentData } = masterEditor.data;
      const extracurricular = String(extracurricularText ?? "").split(",").map((name) => name.trim()).filter(Boolean)
        .map((name) => ({ name, predicate: "", description: "" }));
      payload = {
        action: "sync",
        student: {
          ...studentData,
          nisn: String(masterEditor.data.nisn ?? "").trim(),
          id: masterEditor.data.id || undefined,
          scores: [0, 0, 0, 0],
          sick: masterEditor.data.sick ?? 0,
          permit: masterEditor.data.permit ?? 0,
          absent: masterEditor.data.absent ?? 0,
          note: masterEditor.data.note ?? "",
          extracurricular,
          // Deskripsi kokurikuler hanya dikirim bila diisi: kolomnya berasal
          // dari migrasi 20261209130000 yang belum tentu sudah diterapkan.
          ...(typeof cocurricularDescription === "string" && cocurricularDescription.trim()
            ? { cocurricularDescription: cocurricularDescription.trim() }
            : {}),
        },
        ...loadedPeriod,
      };
    }
    else if (masterEditor.kind === "staff") payload = { action: "upsertStaff", staff: masterEditor.data, ...loadedPeriod };
    else if (masterEditor.kind === "classGroup") payload = { action: "upsertClassGroup", classGroup: masterEditor.data, ...loadedPeriod };
    else if (masterEditor.kind === "subject") payload = { action: "upsertSubject", subject: masterEditor.data, ...loadedPeriod };
    else payload = { action: "upsertAssignment", assignment: masterEditor.data, ...loadedPeriod };
    const ok = await persist(payload);
    if (ok) await refreshPeriodData();
    setSaving(false);
    if (ok) {
      setMasterEditor(null);
      showToast("Data master berhasil disimpan pada periode ini.");
    } else {
      // Tampilkan pesan penolakan server apa adanya (mis. NISN duplikat);
      // bila server tidak memberi pesan, pakai pesan umum.
      showToast(lastPersistErrorRef.current ?? "Data belum berhasil disimpan. Periksa kembali isian atau data ganda.", "danger");
    }
  };

  const periodRecords: PeriodRecord[] = periodOptions.map((option) => ({
    periodId: option.periodId ?? "",
    academicYear: option.academicYear,
    semester: option.semester,
    label: option.label ?? `${option.academicYear} · Semester ${option.semester}`,
    isActive: Boolean(option.isActive),
  }));

  const setPeriodEditorField = (field: keyof PeriodEditorState, value: string | number | boolean) =>
    setPeriodEditor((current) => current ? ({ ...current, [field]: value }) : current);

  const savePeriod = async () => {
    if (!periodEditor) return;
    setSaving(true);
    const result = await persistJson({
      action: "createPeriod",
      newPeriod: {
        startYear: Number(periodEditor.startYear),
        semester: periodEditor.semester,
        sourcePeriodId: periodEditor.sourcePeriodId || undefined,
        copyStructure: periodEditor.copyStructure,
        copyStudents: periodEditor.copyStudents,
      },
      ...loadedPeriod,
    });
    setSaving(false);
    if (!result.ok || !result.data) {
      showToast(lastPersistErrorRef.current ?? "Periode belum berhasil dibuat. Periksa kembali isian formulir.", "danger");
      return;
    }
    const created = result.data.period as PeriodRecord;
    const copied = (result.data.copied ?? {}) as Record<string, number>;
    setPeriodOptions((current) => [...current, created]
      .sort((a, b) => a.academicYear.localeCompare(b.academicYear) || a.semester - b.semester));
    setPeriodEditor(null);
    const copiedParts = [
      copied.subjects ? `${copied.subjects} mata pelajaran` : "",
      copied.assignments ? `${copied.assignments} penugasan` : "",
      copied.students ? `${copied.students} peserta didik` : "",
    ].filter(Boolean).join(", ");
    showToast(`Periode ${created.label} berhasil dibuat${copiedParts ? ` (${copiedParts} disalin)` : ""}. Periode aktif tidak berubah.`);
  };

  const setActivePeriod = (period: PeriodRecord) => {
    setConfirmRequest({
      title: `Jadikan ${period.label} periode aktif?`,
      description: "Periode aktif menjadi pilihan awal saat pamong/tutor dan wali kelas login, dan periode kerja awal administrator. Data periode lain tidak berubah.",
      confirmLabel: "Jadikan aktif",
      tone: "default",
      onConfirm: async () => {
        const ok = await persist({ action: "setActivePeriod", targetPeriodId: period.periodId, ...loadedPeriod });
        if (ok) {
          setPeriodOptions((current) => current.map((option) => ({
            ...option,
            isActive: option.periodId === period.periodId,
          })));
        }
        showToast(
          ok ? `${period.label} sekarang periode aktif.` : (lastPersistErrorRef.current ?? "Periode aktif belum berhasil diubah."),
          ok ? "success" : "danger",
        );
      },
    });
  };

  const setTpEditorField = (field: string, value: string | number) => setTpEditor((current) => current ? ({ ...current, [field]: value }) : current);

  const openNewObjective = () => {
    if (!activeModule) return;
    // Kode awal mengikuti pola yang sudah ada: TP {bab}.{nomor berikut}.
    setTpEditor({
      moduleId: activeModule.moduleId,
      code: `TP ${activeModule.moduleOrder}.${activeModule.objectives.length + 1}`,
      description: "",
      jp: 0,
    });
  };

  const openEditObjective = (objective: AtpObjectiveRecord) => {
    if (!activeModule) return;
    setTpEditor({
      id: objective.id,
      moduleId: activeModule.moduleId,
      code: objective.code,
      description: objective.description,
      jp: objective.jp,
    });
  };

  const saveTpObjective = async () => {
    if (!tpEditor) return;
    const code = tpEditor.code.trim();
    const description = tpEditor.description.trim();
    if (!code) {
      showToast("Kode TP wajib diisi.", "danger");
      return;
    }
    if (!description) {
      showToast("Tujuan pembelajaran wajib diisi.", "danger");
      return;
    }
    const moduleId = tpEditor.moduleId.trim();
    if (!moduleId) {
      showToast("Pilih bab / unit ATP terlebih dahulu.", "danger");
      return;
    }
    const targetModule = atpModules.find((item) => item.moduleId === moduleId);
    if (!targetModule) {
      showToast("Bab / unit ATP tidak ditemukan.", "danger");
      return;
    }
    // Kode TP harus unik dalam bab yang sama (edit TP yang sama lolos).
    const clash = targetModule.objectives.find((item) =>
      item.code.trim().toLowerCase() === code.toLowerCase() && item.id !== tpEditor.id,
    );
    if (clash) {
      showToast("Kode TP sudah digunakan pada bab ini.", "danger");
      return;
    }
    setSaving(true);
    const ok = await persist({
      action: "upsertObjective",
      objective: {
        id: tpEditor.id,
        moduleId,
        code,
        description,
        jp: Math.max(0, Math.trunc(Number(tpEditor.jp) || 0)),
      },
      ...loadedPeriod,
    });
    if (ok) {
      await refreshPeriodData();
      // Pindah ke bab TP yang disimpan supaya hasilnya langsung terlihat.
      setModuleId(moduleId);
      setTpEditor(null);
      showToast(tpEditor.id ? "Tujuan pembelajaran berhasil diperbarui." : "Tujuan pembelajaran berhasil ditambahkan.");
    } else {
      showToast(lastPersistErrorRef.current ?? "Tujuan pembelajaran belum berhasil disimpan.", "danger");
    }
    setSaving(false);
  };

  const setModuleEditorField = (field: string, value: string | number) => setModuleEditor((current) => current ? ({ ...current, [field]: value }) : current);

  // Tambah Bab / Unit ATP mandiri (tanpa harus menambah TP dulu).
  // Bab baru memakai mata pelajaran / fase / kelas / semester yang sedang
  // dibuka di Bank TP.
  const openNewModule = () => {
    setModuleEditor({ title: "" });
  };

  const openEditModule = () => {
    if (!activeModule) return;
    setModuleEditor({ moduleId: activeModule.moduleId, title: activeModule.moduleTitle });
  };

  const saveModule = async () => {
    if (!moduleEditor) return;
    const title = moduleEditor.title.trim();
    if (!title) {
      showToast("Nama ATP wajib diisi.", "danger");
      return;
    }
    // Nama bab tidak boleh duplikat dalam lingkup yang sedang tampil
    // (bab yang diedit sendiri lolos); server memeriksa ulang.
    const clash = moduleOptions.find((item) =>
      item.moduleId !== moduleEditor.moduleId
      && item.moduleTitle.trim().toLowerCase() === title.toLowerCase(),
    );
    if (clash) {
      showToast("Nama ATP sudah digunakan pada mata pelajaran, fase, kelas, dan semester ini.", "danger");
      return;
    }
    setSaving(true);
    const created = await persistJson(
      moduleEditor.moduleId
        ? { action: "updateModule", moduleId: moduleEditor.moduleId, moduleTitle: title, ...loadedPeriod }
        : {
          action: "createModule",
          module: {
            subjectCode: effectiveSubjectCode,
            title,
            phase: effectivePhase,
            grade: effectiveGrade,
            semester: semesterLabel,
          },
          ...loadedPeriod,
        },
    );
    if (created.ok) {
      await refreshPeriodData();
      // Bab baru langsung dipilih supaya hasilnya terlihat.
      if (typeof created.data?.moduleId === "string" && created.data.moduleId) setModuleId(created.data.moduleId);
      setModuleEditor(null);
      showToast(moduleEditor.moduleId ? "Bab / unit ATP berhasil diperbarui." : "Bab / unit ATP berhasil ditambahkan.");
    } else {
      showToast(lastPersistErrorRef.current ?? "Bab / unit ATP belum berhasil disimpan.", "danger");
    }
    setSaving(false);
  };

  // Hapus Bab / Unit ATP beserta TP-TP di dalamnya. Dialog menampilkan
  // jumlah TP; bila ada TP yang sudah dinilai, server menolak penghapusan
  // dan penolakan itu ditampilkan apa adanya.
  const removeModule = () => {
    if (!activeModule) return;
    const moduleTitle = `${activeModule.moduleOrder}. ${activeModule.moduleTitle}`;
    const objectiveCount = activeModule.objectives.length;
    setConfirmRequest({
      title: `Hapus Bab "${moduleTitle}"?`,
      description: objectiveCount
        ? `Bab ini berisi ${objectiveCount} tujuan pembelajaran yang ikut terhapus. Bila ada TP di dalamnya yang sudah dinilai, penghapusan ditolak dan tidak ada data yang berubah.`
        : "Bab ini belum berisi tujuan pembelajaran.",
      confirmLabel: "Hapus bab",
      tone: "danger",
      onConfirm: async () => {
        setSaving(true);
        const removed = await persistJson({ action: "deleteModule", moduleId: activeModule.moduleId, ...loadedPeriod });
        if (removed.ok) {
          await refreshPeriodData();
          setModuleId("");
          const deletedCount = typeof removed.data?.deletedObjectives === "number" ? removed.data.deletedObjectives : 0;
          showToast(deletedCount > 0 ? `Bab "${moduleTitle}" dihapus beserta ${deletedCount} tujuan pembelajaran.` : `Bab "${moduleTitle}" dihapus.`);
        } else {
          showToast(lastPersistErrorRef.current ?? "Bab / unit ATP belum berhasil dihapus.", "danger");
        }
        setSaving(false);
      },
    });
  };

  // Hapus satu TP dari bab yang sedang dibuka. Dialog menyebut kode dan
  // bunyi TP; bila TP itu sudah ada nilainya, server menolak penghapusan
  // dan penolakan itu ditampilkan apa adanya.
  const removeObjective = (objective: AtpObjectiveRecord) => {
    setConfirmRequest({
      title: `Hapus ${objective.code}?`,
      description: `“${objective.description}” akan dihapus dari bab ini. Bila TP ini sudah ada nilainya, penghapusan ditolak dan tidak ada data yang berubah.`,
      confirmLabel: "Hapus TP",
      tone: "danger",
      onConfirm: async () => {
        setSaving(true);
        const removed = await persistJson({ action: "deleteObjective", objectiveId: objective.id, ...loadedPeriod });
        if (removed.ok) {
          await refreshPeriodData();
          showToast(`${objective.code} berhasil dihapus.`);
        } else {
          showToast(lastPersistErrorRef.current ?? "Tujuan pembelajaran belum berhasil dihapus.", "danger");
        }
        setSaving(false);
      },
    });
  };

  const removeMasterRecord = (kind: MasterEditorKind, id: number, label: string, extra?: Record<string, unknown>) => {
    setConfirmRequest({
      title: `Hapus ${label}?`,
      description: `Data ini akan dihapus dari ${loadedPeriod.academicYear} Semester ${loadedPeriod.semester}. Tindakan ini tidak dapat dibatalkan dari layar ini.`,
      confirmLabel: "Hapus data",
      tone: "danger",
      onConfirm: async () => {
        const action = kind === "student" ? "deleteStudent" : kind === "staff" ? "deleteStaff" : kind === "classGroup" ? "deleteClassGroup" : kind === "subject" ? "deleteSubject" : "deleteAssignment";
        const ids = kind === "student" ? { studentId: id } : kind === "staff" ? { userId: id } : kind === "classGroup" ? { classGroupId: id } : kind === "subject" ? { subject: { id } } : { assignmentId: id };
        const ok = await persist({ action, ...ids, ...extra, ...loadedPeriod });
        if (ok) await refreshPeriodData();
        showToast(ok ? `${label} dihapus dari periode aktif.` : `${label} belum berhasil dihapus.`, ok ? "success" : "danger");
      },
    });
  };

  const saveSettings = async () => {
    setSaving(true);
    const ok = await persist({
      action: "settings",
      settings: { ...settings, ...loadedPeriod },
      ...loadedPeriod,
    });
    setSaving(false);
    showToast(ok ? `Pengaturan ${loadedPeriod.academicYear} Semester ${loadedPeriod.semester} berhasil disimpan.` : "Pengaturan belum berhasil disimpan.");
  };

  const updateReportLock = async (nextLocked: boolean) => {
    if (currentUser.role !== "admin") {
      showToast("Penguncian rapor hanya dapat dilakukan administrator.", "warning");
      return;
    }

    setConfirmRequest({
      title: nextLocked ? "Kunci rapor periode aktif?" : "Buka kembali rapor periode aktif?",
      description: nextLocked
        ? "Nilai, kehadiran, catatan, dan pilihan mata pelajaran pada periode ini tidak dapat diubah setelah dikunci."
        : "Periode akan dibuka kembali sehingga nilai, kehadiran, catatan, dan pilihan mata pelajaran dapat diedit.",
      confirmLabel: nextLocked ? "Kunci rapor" : "Buka kunci",
      tone: "warning",
      onConfirm: async () => {
        setSaving(true);
        const ok = await persist({
          action: "reportLock",
          reportLocked: nextLocked,
          reportLockNote: nextLocked ? "Periode dikunci melalui E-Rapor." : "Periode dibuka kembali melalui E-Rapor.",
          ...loadedPeriod,
        });
        if (ok) {
          await refreshPeriodData();
          if (nextLocked) {
            setPendingScores({});
            setScoreSaveStatus("saved");
          }
        }
        setSaving(false);
        showToast(
          ok
            ? nextLocked ? "Rapor periode aktif berhasil dikunci." : "Kunci rapor periode aktif berhasil dibuka."
            : "Status penguncian rapor belum berhasil diubah.",
          ok ? "success" : "danger",
        );
      },
    });
  };

  const updateHomeroom = async (classGroupId: number, userId: number) => {
    const teacher = staff.find((item) => item.id === userId);
    setClassGroups((items) => items.map((item) => item.id === classGroupId ? { ...item, homeroomUserId: userId, homeroomTeacher: teacher?.name ?? "Belum ditetapkan" } : item));
    const ok = await persist({ action: "homeroom", classGroupId, userId, ...loadedPeriod });
    showToast(ok ? "Wali kelas periode aktif diperbarui." : "Wali kelas belum berhasil disimpan.");
  };

  const updateStaffStatus = async (userId: number, isActive: boolean) => {
    setStaff((items) => items.map((item) => item.id === userId ? { ...item, isActive } : item));
    const ok = await persist({ action: "staffPeriod", userId, isActive, ...loadedPeriod });
    showToast(ok ? "Status PTK pada periode aktif diperbarui." : "Status PTK belum berhasil disimpan.");
  };

  const resetStaffPassword = (item: StaffRecord) => {
    setConfirmRequest({
      title: `Reset kata sandi ${item.name}?`,
      description: "Kata sandi akan kembali menjadi 1234 dan akun wajib membuat kata sandi baru saat login berikutnya.",
      confirmLabel: "Reset kata sandi",
      tone: "warning",
      onConfirm: async () => {
        const ok = await persist({ action: "resetStaffPassword", userId: item.id, ...loadedPeriod });
        if (ok) {
          setStaff((items) => items.map((staffItem) => staffItem.id === item.id ? { ...staffItem, mustChangePassword: true } : staffItem));
        }
        showToast(ok ? `Kata sandi ${item.name} direset menjadi 1234.` : "Kata sandi belum berhasil direset.", ok ? "success" : "danger");
      },
    });
  };

  const updateTeachingAssignment = async (assignmentId: number, userId: number) => {
    const teacher = staff.find((item) => item.id === userId);
    setAssignments((items) => items.map((item) => item.id === assignmentId ? { ...item, teacherId: userId, teacher: teacher?.name ?? item.teacher } : item));
    const ok = await persist({ action: "teachingAssignment", assignmentId, userId, ...loadedPeriod });
    showToast(ok ? "Pengampu mata pelajaran diperbarui." : "Pengampu belum berhasil disimpan.");
  };

  const updateScoreFor = (studentId: number, subjectCodeValue: string, objective: AtpObjectiveRecord, value: number) => {
    if (reportLock.locked) {
      showToast("Rapor periode ini sudah dikunci. Nilai tidak dapat diubah.");
      return;
    }
    const normalizedScore = Math.min(100, Math.max(0, value || 0));
    const scoreKey = `${subjectCodeValue}:${objective.id}`;
    const draftKey = `${studentId}:${subjectCodeValue}:${objective.id}`;
    setStudents((current) =>
      current.map((student) => {
        if (student.id !== studentId) return student;
        return {
          ...student,
          scoreMap: { ...(student.scoreMap ?? {}), [scoreKey]: normalizedScore },
        };
      }),
    );
    setPendingScores((current) => ({
      ...current,
      [draftKey]: {
        studentId,
        subjectCode: subjectCodeValue,
        objectiveOrder: objective.objectiveOrder,
        tpId: objective.id,
        score: normalizedScore,
      },
    }));
    setScoreSaveStatus("dirty");
    setScoreSaveError(null);
  };

  const updateScore = (studentId: number, objective: AtpObjectiveRecord, value: number) =>
    updateScoreFor(studentId, effectiveSubjectCode, objective, value);

  const updateAsasFor = (studentId: number, subjectCodeValue: string, value: number) => {
    if (reportLock.locked) {
      showToast("Rapor periode ini sudah dikunci. Nilai tidak dapat diubah.");
      return;
    }
    const normalizedAsas = Math.min(100, Math.max(0, value || 0));
    const asasKey = `${studentId}:${subjectCodeValue}`;
    setStudents((current) =>
      current.map((student) => {
        if (student.id !== studentId) return student;
        return {
          ...student,
          asasMap: { ...(student.asasMap ?? {}), [subjectCodeValue]: normalizedAsas },
        };
      }),
    );
    setPendingAsas((current) => ({ ...current, [asasKey]: normalizedAsas }));
    setScoreSaveStatus("dirty");
    setScoreSaveError(null);
  };

  const updateAsas = (studentId: number, value: number) =>
    updateAsasFor(studentId, effectiveSubjectCode, value);

  const saveScores = async (): Promise<boolean> => {
    if (reportLock.locked) {
      showToast("Rapor periode ini sudah dikunci. Buka kunci sebelum menyimpan nilai.");
      return false;
    }
    const scoreItems = Object.values(pendingScores);
    const asasItems = Object.entries(pendingAsas).map(([key, score]) => {
      const separatorIndex = key.indexOf(":");
      return {
        studentId: Number(key.slice(0, separatorIndex)),
        subjectCode: key.slice(separatorIndex + 1),
        score,
      };
    });
    if (!scoreItems.length && !asasItems.length) {
      showToast("Tidak ada perubahan nilai yang perlu disimpan.");
      return true;
    }
    setSavingScores(true);
    setSyncState("saving");
    try {
      let savedCount = 0;
      if (scoreItems.length) {
        const response = await fetch("/api/bootstrap", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "scores", scoreItems, ...loadedPeriod }),
        });
        const payload = await response.json().catch(() => ({})) as { error?: string; count?: number };
        if (!response.ok) throw new Error(payload.error || "Nilai belum berhasil disimpan.");
        setPendingScores({});
        savedCount += payload.count ?? scoreItems.length;
      }
      if (asasItems.length) {
        const asasResponse = await fetch("/api/bootstrap", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "asas", asasItems, ...loadedPeriod }),
        });
        const asasPayload = await asasResponse.json().catch(() => ({})) as { error?: string; count?: number };
        if (!asasResponse.ok) throw new Error(asasPayload.error || "Nilai ASAS belum berhasil disimpan.");
        setPendingAsas({});
        savedCount += asasPayload.count ?? asasItems.length;
      }
      setScoreSaveStatus("saved");
      setScoreSaveError(null);
      setLastSyncedAt(new Date().toISOString());
      setSyncState("saved");
      showToast(`${savedCount} perubahan nilai berhasil disimpan ke database.`);
      return true;
    } catch (error) {
      setScoreSaveStatus("error");
      setScoreSaveError(error instanceof Error ? error.message : "Nilai belum berhasil disimpan.");
      setSyncState("error");
      showToast(error instanceof Error ? error.message : "Nilai belum berhasil disimpan.");
      return false;
    } finally {
      setSavingScores(false);
    }
  };

  // Simpan nilai hasil impor Excel yang sudah diperiksa di pratinjau.
  // Memakai aksi "scores"/"asas" yang sama dengan Input Nilai per bab,
  // jadi pemeriksaan hak di server (wali kelas hanya rombel binaannya,
  // guru hanya mapel penugasannya) berlaku persis sama.
  const saveImportedGradeCells = async (
    subjectCodeValue: string,
    cells: GradeImportSaveCell[],
  ): Promise<{ ok: boolean; savedCount: number; error?: string }> => {
    if (reportLock.locked) {
      return { ok: false, savedCount: 0, error: "Rapor periode ini sudah dikunci. Buka kunci sebelum menyimpan nilai." };
    }
    const scoreItems = cells.flatMap((cell) => cell.objective
      ? [{
          studentId: cell.studentId,
          subjectCode: subjectCodeValue,
          objectiveOrder: cell.objective.objectiveOrder,
          tpId: cell.objective.id,
          score: cell.value,
        }]
      : []);
    const asasItems = cells.flatMap((cell) => cell.objective
      ? []
      : [{ studentId: cell.studentId, subjectCode: subjectCodeValue, score: cell.value }]);
    if (!scoreItems.length && !asasItems.length) {
      return { ok: false, savedCount: 0, error: "Tidak ada nilai yang perlu disimpan dari file itu." };
    }
    setSavingScores(true);
    setSyncState("saving");
    try {
      let savedCount = 0;
      if (scoreItems.length) {
        const response = await fetch("/api/bootstrap", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "scores", scoreItems, ...loadedPeriod }),
        });
        const payload = await response.json().catch(() => ({})) as { error?: string; count?: number };
        if (!response.ok) throw new Error(payload.error || "Nilai hasil impor belum berhasil disimpan.");
        savedCount += payload.count ?? scoreItems.length;
      }
      if (asasItems.length) {
        const asasResponse = await fetch("/api/bootstrap", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "asas", asasItems, ...loadedPeriod }),
        });
        const asasPayload = await asasResponse.json().catch(() => ({})) as { error?: string; count?: number };
        if (!asasResponse.ok) throw new Error(asasPayload.error || "Nilai ASAS hasil impor belum berhasil disimpan.");
        savedCount += asasPayload.count ?? asasItems.length;
      }
      // Cerminkan nilai tersimpan ke data lokal dan buang draf pending
      // sel yang sama supaya tidak tersimpan ulang sebagai perubahan lama.
      setStudents((current) => current.map((student) => {
        const own = cells.filter((cell) => cell.studentId === student.id);
        if (!own.length) return student;
        const scoreMap = { ...(student.scoreMap ?? {}) };
        const asasMap = { ...(student.asasMap ?? {}) };
        for (const cell of own) {
          if (cell.objective) scoreMap[`${subjectCodeValue}:${cell.objective.id}`] = cell.value;
          else asasMap[subjectCodeValue] = cell.value;
        }
        return { ...student, scoreMap, asasMap };
      }));
      setPendingScores((current) => {
        const next = { ...current };
        for (const cell of cells) {
          if (cell.objective) delete next[`${cell.studentId}:${subjectCodeValue}:${cell.objective.id}`];
        }
        return next;
      });
      setPendingAsas((current) => {
        const next = { ...current };
        for (const cell of cells) {
          if (!cell.objective) delete next[`${cell.studentId}:${subjectCodeValue}`];
        }
        return next;
      });
      setScoreSaveStatus("saved");
      setScoreSaveError(null);
      setLastSyncedAt(new Date().toISOString());
      setSyncState("saved");
      showToast(`${savedCount} nilai hasil impor berhasil disimpan ke database.`);
      return { ok: true, savedCount };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nilai hasil impor belum berhasil disimpan.";
      setScoreSaveStatus("error");
      setScoreSaveError(message);
      setSyncState("error");
      showToast(message);
      return { ok: false, savedCount: 0, error: message };
    } finally {
      setSavingScores(false);
    }
  };

  const importCsv = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const text = String(reader.result ?? "");
      const rows = text.split(/\r?\n/).filter(Boolean);
      if (rows.length < 2) {
        showToast("CSV belum memiliki baris data.");
        event.target.value = "";
        return;
      }
      const separator = rows[0].includes(";") ? ";" : ",";
      // Baris dengan NISN yang sudah terdaftar di periode aktif dilewati,
      // supaya impor tidak pernah menimpa siswa lama beserta kehadiran dan
      // catatannya. Duplikat di dalam file yang sama juga dilewati.
      const existingNisn = new Set(students.map((student) => student.nisn).filter(Boolean));
      const seenNisn = new Set<string>();
      const additions: Array<Record<string, unknown>> = [];
      let skipped = 0;
      // Kolom keenam "Agama" opsional (format lama lima kolom tetap
      // jalan, agama kosong berarti Islam). Kelas harus sah untuk
      // programnya dan agama harus dikenal; satu baris keliru membatalkan
      // seluruh impor dengan pesan yang menyebut barisnya, supaya tidak
      // ada data setengah masuk.
      let importError = "";
      rows.slice(1).forEach((row, index) => {
        if (importError) return;
        const [nisn = "", name = "", rawProgram = "Paket A", rawClassName = "I", gender = "L", rawReligion = ""] = row.split(separator).map((cell) => cell.trim());
        const cleanNisn = nisn || `IMP${Date.now()}${index}`;
        if (existingNisn.has(cleanNisn) || seenNisn.has(cleanNisn)) {
          skipped += 1;
          return;
        }
        const normalizedProgram: Program = rawProgram.includes("C") ? "Paket C" : rawProgram.includes("B") ? "Paket B" : "Paket A";
        const className = rawClassName.trim().toUpperCase();
        if (!isValidProgramClass(normalizedProgram, className)) {
          importError = `Baris ${index + 2}: kelas "${rawClassName}" tidak sah untuk ${normalizedProgram}. Impor dibatalkan, perbaiki file lalu coba lagi.`;
          return;
        }
        const religion = normalizeReligion(rawReligion);
        if (religion === null) {
          importError = `Baris ${index + 2}: agama "${rawReligion}" tidak dikenal. Pilihan agama: Islam, Kristen, Katolik, Hindu, Buddha, Khonghucu. Impor dibatalkan, perbaiki file lalu coba lagi.`;
          return;
        }
        seenNisn.add(cleanNisn);
        additions.push({
          nisn: cleanNisn,
          name: name || `Peserta Didik ${index + 1}`,
          program: normalizedProgram,
          className,
          phase: phaseForClass(normalizedProgram, className),
          gender: (gender.toUpperCase() === "P" ? "P" : "L") as "P" | "L",
          religion,
          status: "Aktif" as const,
          scores: [0, 0, 0, 0],
        });
      });
      if (importError) {
        showToast(importError, "danger");
        event.target.value = "";
        return;
      }
      if (!additions.length) {
        showToast(skipped ? `${skipped} baris dilewati karena NISN sudah terdaftar di periode ini.` : "CSV belum memiliki baris data.");
        event.target.value = "";
        return;
      }
      // Pesan sukses hanya bila server benar-benar menyimpan; kehadiran
      // dan catatan tidak dikirim di sini supaya nilai lama tidak tertimpa.
      setSyncState("saving");
      try {
        const response = await fetch("/api/bootstrap", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "import", students: additions, ...loadedPeriod }),
        });
        const payload = await response.json().catch(() => ({})) as { error?: string; saved?: number; skipped?: number };
        if (!response.ok) throw new Error(payload.error || "Impor CSV belum berhasil disimpan.");
        const saved = payload.saved ?? additions.length;
        const skippedTotal = skipped + (payload.skipped ?? 0);
        await refreshPeriodData();
        setSyncState("saved");
        showToast(saved
          ? `${saved} peserta didik berhasil diimpor${skippedTotal ? `, ${skippedTotal} dilewati (NISN sudah ada)` : ""}.`
          : `${skippedTotal} baris dilewati karena NISN sudah ada; tidak ada peserta baru yang diimpor.`);
      } catch (error) {
        setSyncState("error");
        showToast(error instanceof Error ? error.message : "Impor CSV belum berhasil disimpan.", "danger");
      } finally {
        event.target.value = "";
      }
    };
    reader.readAsText(file);
  };

  const renderDashboard = () => (
    <DashboardView
      currentUser={currentUser}
      settings={settings}
      databaseConnected={databaseConnected}
      databaseProvider={databaseProvider}
      students={students}
      classGroups={classGroups}
      activeStaff={activeStaff}
      assignments={assignments}
      subjects={subjects}
      atpModules={atpModules}
      reportLock={reportLock}
      onNavigate={setView}
    />
  );

  const renderMasterEditor = () => (
    <MasterEditorModal
      editor={masterEditor}
      academicYear={loadedPeriod.academicYear}
      semester={loadedPeriod.semester}
      saving={saving}
      staff={staff}
      subjects={subjects}
      classGroups={classGroups}
      onClose={() => setMasterEditor(null)}
      onFieldChange={setEditorField}
      onSave={saveMasterEditor}
    />
  );

  const renderMaster = () => (
    <MasterView
      academicYear={loadedPeriod.academicYear}
      semester={loadedPeriod.semester}
      masterTab={masterTab}
      search={search}
      filteredStudents={filteredStudents}
      filteredStaff={filteredStaff}
      filteredGroups={filteredGroups}
      filteredSubjects={filteredSubjects}
      filteredAssignments={filteredAssignments}
      staff={staff}
      classGroups={classGroups}
      subjects={subjects}
      assignments={assignments}
      assignmentScopeCounts={assignmentScopeCounts}
      periods={periodRecords}
      currentUserId={currentUser.id}
      onTabChange={(tab) => {
        setMasterTab(tab);
        setSearch("");
      }}
      onSearchChange={setSearch}
      onAdd={openNewEditor}
      onLogout={onLogout}
      onImportCsv={importCsv}
      onEdit={(kind, data) => setMasterEditor({ kind, data })}
      onDelete={removeMasterRecord}
      onResetStaffPassword={resetStaffPassword}
      onStaffStatusChange={updateStaffStatus}
      onHomeroomChange={updateHomeroom}
      onTeachingAssignmentChange={updateTeachingAssignment}
      onSetActivePeriod={setActivePeriod}
    />
  );

  const renderPeriodEditor = () => (
    <PeriodEditorModal
      editor={periodEditor}
      periods={periodRecords}
      saving={saving}
      onClose={() => setPeriodEditor(null)}
      onFieldChange={setPeriodEditorField}
      onSave={savePeriod}
    />
  );

  const renderCurriculum = () => (
    <CurriculumView
      atpModules={atpModules}
      activeObjectives={activeObjectives}
      activeModule={activeModule}
      activeSubjectName={activeSubjectName}
      effectiveProgram={effectiveProgram}
      programOptions={programOptions}
      effectivePhase={effectivePhase}
      phaseOptions={phaseOptions}
      effectiveGrade={effectiveGrade}
      gradeOptions={gradeOptions}
      effectiveSubjectCode={effectiveSubjectCode}
      subjectOptions={subjectOptions}
      semesterLabel={semesterLabel}
      moduleOptions={moduleOptions}
      canManageTp={canManageTp}
      onAddObjective={openNewObjective}
      onEditObjective={openEditObjective}
      onDeleteObjective={removeObjective}
      onAddModule={openNewModule}
      onEditModule={openEditModule}
      onDeleteModule={removeModule}
      onProgramChange={changeProgram}
      onPhaseChange={changePhase}
      onGradeChange={changeGrade}
      onSubjectChange={changeSubject}
      onModuleChange={changeModule}
    />
  );

  const renderTpEditor = () => (
    <TpEditorModal
      editor={tpEditor}
      academicYear={loadedPeriod.academicYear}
      semester={loadedPeriod.semester}
      saving={saving}
      modules={moduleOptions.map((item) => ({ moduleId: item.moduleId, moduleOrder: item.moduleOrder, moduleTitle: item.moduleTitle, subject: activeSubjectName }))}
      onClose={() => setTpEditor(null)}
      onFieldChange={setTpEditorField}
      onSave={saveTpObjective}
    />
  );

  const renderModuleEditor = () => (
    <ModuleEditorModal
      editor={moduleEditor}
      academicYear={loadedPeriod.academicYear}
      semester={loadedPeriod.semester}
      subjectName={activeSubjectName}
      phase={effectivePhase}
      grade={effectiveGrade}
      semesterLabel={semesterLabel}
      saving={saving}
      onClose={() => setModuleEditor(null)}
      onFieldChange={setModuleEditorField}
      onSave={saveModule}
    />
  );


  // --- Impor nilai Excel satu rombel ---
  // Daftar rombel mengikuti payload per peran: admin semua rombel,
  // wali kelas rombel binaannya, guru rombel dalam lingkup penugasannya.
  const importGroups = classGroups
    .filter((group) => group.isActive)
    .sort((a, b) => a.program.localeCompare(b.program)
      || a.className.localeCompare(b.className)
      || a.code.localeCompare(b.code));
  const effectiveImportGroup = importGroups.find((group) => group.rombelId === importRombelId)
    ?? importGroups.find((group) => students.some((student) => student.rombelId === group.rombelId))
    ?? importGroups[0];
  const importGradeOptions = effectiveImportGroup
    ? Array.from(new Set(
        students
          .filter((student) => student.rombelId === effectiveImportGroup.rombelId)
          .map((student) => student.className)
          .filter((className) => className && className !== effectiveImportGroup.program),
      )).sort()
    : [];
  const effectiveImportGrade = importGradeOptions.includes(importGrade)
    ? importGrade
    : importGradeOptions[0]
      ?? (effectiveImportGroup && effectiveImportGroup.className !== effectiveImportGroup.program
        ? effectiveImportGroup.className
        : "");
  const phaseForGrade = (gradeValue: string) =>
    Object.entries(gradesByPhase).find(([, grades]) => grades.includes(gradeValue))?.[0] ?? "";
  const importPhase = phaseForGrade(effectiveImportGrade);
  const importSubjectOptions = Array.from(
    new Map(
      atpModules
        .filter((item) => item.phase === importPhase && item.grade === effectiveImportGrade && item.semester === semesterLabel)
        .filter((item) => currentUser.role !== "teacher" || assignments.some((assignment) =>
          assignment.subjectCode === item.subjectCode
            && effectiveImportGroup
            && assignmentCoversGrade(assignment, effectiveImportGroup.program, effectiveImportGrade),
        ))
        .map((item) => [item.subjectCode, { code: item.subjectCode, name: subjectDisplayName(item.subjectCode, item.subject, effectiveImportGrade, loadedPeriod.academicYear) }]),
    ).values(),
  );
  const effectiveImportSubjectCode = importSubjectOptions.some((item) => item.code === importSubjectCode)
    ? importSubjectCode
    : importSubjectOptions[0]?.code ?? "";
  const importObjectives = atpModules
    .filter((item) =>
      item.phase === importPhase
      && item.grade === effectiveImportGrade
      && item.subjectCode === effectiveImportSubjectCode
      && item.semester === semesterLabel)
    .sort((a, b) => a.moduleOrder - b.moduleOrder || a.moduleId.localeCompare(b.moduleId))
    .flatMap((module) => [...module.objectives]
      .sort((a, b) => a.objectiveOrder - b.objectiveOrder)
      .map((objective) => ({ ...objective, moduleOrder: module.moduleOrder, moduleTitle: module.moduleTitle })));
  const importSubjectReligion = religionForSubjectCode(effectiveImportSubjectCode);
  const importStudents = effectiveImportGroup
    ? students
        .filter((student) => student.rombelId === effectiveImportGroup.rombelId
          && student.className === effectiveImportGrade
          // Format Excel mapel agama hanya memuat peserta beragama itu.
          && (!importSubjectReligion || (student.religion || "Islam") === importSubjectReligion))
        .sort(compareStudentsByName)
    : [];
  const canInputImport = Boolean(effectiveImportGroup && effectiveImportSubjectCode) && (
    currentUser.role === "admin"
    || (currentUser.role === "homeroom" && homeroomGradeYearAllowed)
    || (currentUser.role === "teacher" && assignments.some((assignment) =>
      assignment.subjectCode === effectiveImportSubjectCode
        && effectiveImportGroup
        && assignmentCoversGrade(assignment, effectiveImportGroup.program, effectiveImportGrade),
    ))
  );

  const renderGrades = () => (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Mode input nilai">
        {([
          { id: "bab" as const, label: "Per Bab / Unit ATP" },
          { id: "impor" as const, label: "Impor Nilai Excel" },
        ]).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={gradesMode === tab.id}
            onClick={() => setGradesMode(tab.id)}
            className={gradesMode === tab.id
              ? "rounded-full bg-app-navy px-4 py-2 text-[12.5px] font-semibold text-white"
              : "rounded-full border border-app-border bg-white px-4 py-2 text-[12.5px] font-semibold text-app-muted hover:text-app-ink"}
          >
            {tab.label}
          </button>
        ))}
        <span className="text-[11.5px] text-app-muted">
          {gradesMode === "impor"
            ? "Unduh format Excel, isi nilai satu rombel dan satu mata pelajaran, lalu impor."
            : "Input nilai per bab seperti sebelumnya."}
        </span>
      </div>
      {gradesMode === "impor" ? (
        <GradeImportView
          groups={importGroups.map((group) => ({ rombelId: group.rombelId, label: groupLabel(group) }))}
          selectedRombelId={effectiveImportGroup?.rombelId ?? ""}
          rombelLabel={effectiveImportGroup ? groupLabel(effectiveImportGroup) : ""}
          onRombelChange={(rombelId) => { setImportRombelId(rombelId); setImportGrade(""); setImportSubjectCode(""); }}
          gradeOptions={importGradeOptions.length ? importGradeOptions : [effectiveImportGrade].filter(Boolean)}
          selectedGrade={effectiveImportGrade}
          onGradeChange={(value) => { setImportGrade(value); setImportSubjectCode(""); }}
          subjectOptions={importSubjectOptions}
          selectedSubjectCode={effectiveImportSubjectCode}
          onSubjectChange={setImportSubjectCode}
          semesterLabel={semesterLabel}
          subjectName={importSubjectOptions.find((item) => item.code === effectiveImportSubjectCode)?.name ?? "Mata Pelajaran"}
          students={importStudents}
          objectives={importObjectives}
          scoreFor={(student, objective) => student.scoreMap?.[`${effectiveImportSubjectCode}:${objective.id}`] ?? 0}
          asasFor={(student) => student.asasMap?.[effectiveImportSubjectCode] ?? 0}
          savingScores={savingScores}
          reportLocked={reportLock.locked}
          canInput={canInputImport}
          scopeNote={currentUser.role === "homeroom"
            ? homeroomGradeYearAllowed
              ? "Wali kelas dapat menginput semua mata pelajaran untuk peserta didik rombel binaannya pada tahun pelajaran 2024/2025 dan 2025/2026."
              : "Input nilai wali kelas hanya untuk tahun pelajaran 2024/2025 dan 2025/2026. Pada periode ini wali kelas hanya dapat melihat nilai; pengisian nilai dilakukan guru pengampu mata pelajaran."
            : currentUser.role === "teacher"
              ? "Guru pengampu hanya dapat menyimpan nilai mata pelajaran penugasannya."
              : "Administrator dapat menginput nilai rombel mana pun pada periode kerja."}
          onSaveImported={(cells) => saveImportedGradeCells(effectiveImportSubjectCode, cells)}
        />
      ) : (
    <GradesView
      pendingScoreCount={pendingScoreCount}
      savingScores={savingScores}
      scoreSaveStatus={scoreSaveStatus}
      scoreSaveError={scoreSaveError}
      effectiveProgram={effectiveProgram}
      programOptions={programOptions}
      effectivePhase={effectivePhase}
      phaseOptions={phaseOptions}
      effectiveGrade={effectiveGrade}
      gradeOptions={gradeOptions}
      effectiveSubjectCode={effectiveSubjectCode}
      subjectOptions={subjectOptions}
      semesterLabel={semesterLabel}
      activeModule={activeModule}
      moduleOptions={moduleOptions}
      activeSubjectName={activeSubjectName}
      programStudents={programStudents}
      programAverage={programAverage}
      currentUserRole={currentUser.role}
      canInputActiveScope={canInputActiveScope}
      homeroomGradeYearRestricted={currentUser.role === "homeroom" && !homeroomGradeYearAllowed}
      reportLocked={reportLock.locked}
      scopeNote={activeSubjectReligion
        ? `Daftar hanya menampilkan peserta didik beragama ${activeSubjectReligion}; peserta didik agama lain mengisi nilai pada mata pelajaran agamanya masing-masing.`
        : undefined}
      activeObjectives={activeObjectives}
      scoresForModule={scoresForModule}
      asasForStudent={(student) => student.asasMap?.[effectiveSubjectCode] ?? 0}
      onProgramChange={changeProgram}
      onPhaseChange={changePhase}
      onGradeChange={changeGrade}
      onSubjectChange={changeSubject}
      onModuleChange={changeModule}
      onScoreChange={updateScore}
      onAsasChange={updateAsas}
      onSaveScores={saveScores}
    />
      )}
    </div>
  );

  const renderHomeroom = () => (
    <HomeroomView
      reportLock={reportLock}
      canManageLock={currentUser.role === "admin"}
      saving={saving}
      students={students}
      assignments={assignments}
      atpModules={atpModules}
      semester={loadedPeriod.semester}
      academicYear={loadedPeriod.academicYear}
      onReportLockChange={updateReportLock}
    />
  );

  const renderAttendance = () => (
    <AttendanceView
      academicYear={loadedPeriod.academicYear}
      semester={loadedPeriod.semester}
      filteredStudents={filteredStudents}
      search={search}
      program={program}
      reportLocked={reportLock.locked}
      pendingCount={pendingAttendanceCount}
      onSearchChange={setSearch}
      onProgramChange={setProgram}
      onAttendanceChange={(studentId, key, value) => setStudents((items) => items.map((item) => item.id === studentId ? { ...item, [key]: Math.max(0, Math.trunc(Number.isFinite(value) ? value : 0)) } : item))}
      onNoteChange={(studentId, note) => setStudents((items) => items.map((item) => item.id === studentId ? { ...item, note } : item))}
      onSave={async () => {
        if (reportLock.locked) {
          showToast("Rapor periode ini sudah dikunci. Kehadiran dan catatan tidak dapat diubah.");
          return;
        }
        const ok = await persist({ action: "attendance", students, ...loadedPeriod });
        if (ok) setAttendanceBaseline(snapshotAttendance(students));
        showToast(ok ? "Catatan dan kehadiran periode aktif berhasil disimpan." : "Catatan dan kehadiran belum berhasil disimpan.");
      }}
    />
  );

  // Nilai akhir dan deskripsi capaian mengikuti narasi workbook Rapor
  // SKB Buol (lihat app/erapor/description.ts): rata-rata TP yang dinilai
  // ditambah ASAS sebagai komponen ke-7, tanpa pembulatan ke bilangan
  // bulat; deskripsi disusun per banda TP (85 / 71-84 / 1-70) ditambah
  // paragraf ASAS, dengan pembuka mengikuti nilai akhir.
  const buildReportScoresFor = (student: Student, applyVisibility = true) => {
    // Baris yang disembunyikan wali kelas untuk rombel peserta ini tidak
    // tampil di rapor/PDF. Peserta tanpa rombel menampilkan semua baris
    // seperti semula. Arsip dan panel pengaturan memakai daftar lengkap
    // (applyVisibility=false) supaya tidak ada data yang hilang dari arsip.
    const hiddenCodes = applyVisibility
      ? hiddenReportRowCodes(reportRowVisibility, student.rombelId)
      : new Set<string>();
    const sourceSubjects = filterVisibleReportRows(
      curriculumForStudent(
        student,
        subjects.filter((subject) => subject.isActive).map((subject) => subject.code),
        loadedPeriod.academicYear,
      ),
      hiddenCodes,
    );
    const semesterLabel = loadedPeriod.semester === 1 ? "Ganjil" : "Genap";
    // TP untuk satu kode mapel pada fase / kelas / semester siswa.
    const objectivesForCode = (code: string) =>
      atpModules
        .filter((module) => module.subjectCode === code
          && module.phase === student.phase
          && module.grade === student.className
          && module.semester === semesterLabel)
        .sort((a, b) => a.moduleOrder - b.moduleOrder || a.moduleId.localeCompare(b.moduleId))
        .flatMap((module) => module.objectives.map((objective) => ({ objective, subjectCode: module.subjectCode })))
        .filter((item, index, items) => items.findIndex((candidate) => candidate.objective.id === item.objective.id && candidate.subjectCode === item.subjectCode) === index)
        .map((item) => ({
          description: item.objective.description,
          score: student.scoreMap?.[`${item.subjectCode}:${item.objective.id}`] ?? 0,
        }));

    return sourceSubjects.map((subject) => {
      const sourceCodes = subject.sourceCodes ?? [subject.code];
      // Mata pelajaran gabungan (IPA/IPS Fase E): nilai akhir adalah
      // rata-rata nilai akhir komponennya (hanya komponen yang sudah
      // punya nilai yang dihitung); deskripsi disusun dari TP gabungan
      // dengan pembuka mengikuti nilai akhir gabungan.
      if (sourceCodes.length > 1) {
        const { score, description } = buildMergedCompetencyDescription({
          phase: student.phase as DescriptionPhase,
          components: sourceCodes.map((code) => ({
            objectives: objectivesForCode(code),
            asas: student.asasMap?.[code] ?? null,
          })),
        });
        if (score === null) {
          return { subject: subject.name, code: subject.code, groupName: subject.groupName, score, description: "Nilai dan deskripsi capaian belum diinput oleh pamong/tutor pengampu." };
        }
        return { subject: subject.name, code: subject.code, groupName: subject.groupName, score, description };
      }
      const objectives = objectivesForCode(sourceCodes[0]);
      const asas = student.asasMap?.[sourceCodes[0]] ?? null;
      const { score, description } = buildCompetencyDescription({
        phase: student.phase as DescriptionPhase,
        objectives,
        asas: asas !== null && asas > 0 ? asas : null,
        empowerment: subject.groupName === "Pemberdayaan dan Keterampilan",
        empowermentLabel: subject.name === "Keterampilan" ? "keterampilan" : "pemberdayaan",
      });

      if (score === null) {
        return { subject: subject.name, code: subject.code, groupName: subject.groupName, score, description: "Nilai dan deskripsi capaian belum diinput oleh pamong/tutor pengampu." };
      }

      return { subject: subject.name, code: subject.code, groupName: subject.groupName, score, description };
    });
  };

  const reportScores = useMemo(
    () => buildReportScoresFor(selectedStudent),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [atpModules, loadedPeriod.semester, selectedStudent, reportRowVisibility, subjects],
  );

  // Arsip rapor periode aktif: unduh snapshot JSON berisi daftar peserta
  // didik, nilai akhir dan deskripsi capaian per mapel, kehadiran, serta
  // status kunci rapor. File dibuat di perangkat pengguna, bukan sekadar
  // pesan.
  const [lastArchiveAt, setLastArchiveAt] = useState<string | null>(null);
  const downloadReportArchive = () => {
    const generatedAt = new Date().toISOString();
    const snapshot = {
      aplikasi: "E-Rapor SKB Buol",
      dibuatPada: generatedAt,
      dibuatOleh: currentUser.name,
      periode: {
        tahunAjaran: loadedPeriod.academicYear,
        semester: loadedPeriod.semester,
        label: loadedPeriod.semester === 1 ? "Ganjil" : "Genap",
      },
      raporTerkunci: {
        terkunci: reportLock.locked,
        dikunciOleh: reportLock.lockedBy,
        dikunciPada: reportLock.lockedAt,
        catatan: reportLock.note,
      },
      pesertaDidik: students.map((student) => ({
        nisn: student.nisn,
        nama: student.name,
        program: student.program,
        kelas: student.className,
        fase: student.phase,
        jenisKelamin: student.gender,
        agama: student.religion || "Islam",
        status: student.status,
        kehadiran: { sakit: student.sick, izin: student.permit, tanpaKeterangan: student.absent },
        catatanWaliKelas: student.note,
        deskripsiKokurikuler: student.cocurricularDescription ?? "",
        ekstrakurikuler: student.extracurricular ?? [],
        mataPelajaranPilihan: student.electiveSubjectCodes ?? [],
        // Arsip menyimpan seluruh baris termasuk yang disembunyikan dari
        // cetakan, supaya arsip tetap menjadi potret data yang lengkap.
        nilai: buildReportScoresFor(student, false),
      })),
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `arsip-rapor-${loadedPeriod.academicYear.replace("/", "-")}-semester-${loadedPeriod.semester}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setLastArchiveAt(generatedAt);
    showToast(`Arsip rapor ${loadedPeriod.academicYear} Semester ${loadedPeriod.semester} berhasil diunduh.`);
  };

  const reportScorePages = useMemo(() => {
    const chunks: typeof reportScores[] = [];
    for (let index = 0; index < reportScores.length; index += 8) chunks.push(reportScores.slice(index, index + 8));
    return chunks.length ? chunks : [[]];
  }, [reportScores]);

  const reportPageItems = [
    { id: "cover", label: "Sampul rapor", detail: "Halaman depan" },
    { id: "identity", label: "Identitas", detail: "Peserta didik & satuan" },
    ...reportScorePages.map((_, index) => ({ id: `scores-${index + 1}`, label: `Nilai & capaian${reportScorePages.length > 1 ? ` ${index + 1}` : ""}`, detail: "Capaian akademik" })),
    { id: "activities", label: "Kegiatan", detail: "Kokurikuler & ekstrakurikuler" },
    { id: "notes", label: "Catatan & pengesahan", detail: "Kehadiran dan tanda tangan" },
  ];

  const missingReportScores = reportScores.filter((row) => row.score === null).length;
  const equivalencyLabel = selectedStudent.program === "Paket A" ? "SETARA SD" : selectedStudent.program === "Paket B" ? "SETARA SMP" : "SETARA SMA";
  const isFinalClass = /^(VI|IX|XII)(?:-|$)/.test(selectedStudent.className);
  const availablePackageCChoices = PACKAGE_C_CHOICE_CATALOG.filter((choice) =>
    subjects.some((subject) => subject.isActive && subject.code === choice.code)
      || atpModules.some((module) => module.phase === "F" && module.subjectCode === choice.code),
  ).map((choice) => ({
    ...choice,
    name: subjectDisplayName(choice.code, choice.name, "F", loadedPeriod.academicYear),
  }));
  const selectedElectiveCount = selectedStudent.electiveSubjectCodes?.length ?? 0;
  const packageCChoiceValid = selectedElectiveCount >= 4 && selectedElectiveCount <= 5;
  const reportNeedsElectives = selectedStudent.program === "Paket C" && selectedStudent.phase === "F" && !packageCChoiceValid;
  const reportIncomplete = missingReportScores > 0 || reportNeedsElectives;
  const reportFormatLabel = `${selectedStudent.program} - Fase ${selectedStudent.phase} - Kelas ${selectedStudent.className}`;
  const canManageElectives = currentUser.role === "admin" || currentUser.role === "homeroom";

  // --- Atur tampil baris rapor per rombel + Ledger wali kelas ---
  const canManageReportVisibility = currentUser.role === "admin" || currentUser.role === "homeroom";
  const groupLabel = (group: ClassGroupRecord) =>
    group.className === group.program
      ? `${group.code} — ${group.program}`
      : `${group.code} — ${group.program} Kelas ${group.className}`;
  // Peserta satu rombel untuk ledger: yang terdaftar di rombel itu,
  // ditambah peserta seprogram/sekelas yang belum ditetapkan rombelnya
  // (mis. Kelas IX yang belum dibagi A/B) supaya ledger wali kelasnya
  // tidak kosong. Rapor peserta tanpa rombel tetap menampilkan semua
  // baris seperti semula.
  const ledgerStudentsOf = (group: ClassGroupRecord) => students
    .filter((student) => student.rombelId
      ? student.rombelId === group.rombelId
      : student.program === group.program
        && (student.className === group.className || group.className === group.program))
    .sort(compareStudentsByName);

  const selectedGroup = classGroups.find(
    (group) => group.rombelId && group.rombelId === selectedStudent.rombelId,
  );
  const visibilityPanel = useMemo(() => {
    if (!canManageReportVisibility || !selectedGroup) return null;
    const enrolled = students.filter((student) => student.rombelId === selectedGroup.rombelId);
    const offeredCodes = subjects.filter((subject) => subject.isActive).map((subject) => subject.code);
    const columns = ledgerColumnsForStudents(
      enrolled.map((student) => curriculumForStudent(student, offeredCodes, loadedPeriod.academicYear)),
    );
    const scoredCodes = new Set<string>();
    for (const student of enrolled) {
      for (const row of buildReportScoresFor(student, false)) {
        if (row.score !== null) scoredCodes.add(row.code);
      }
    }
    const hiddenCodes = hiddenReportRowCodes(reportRowVisibility, selectedGroup.rombelId);
    return {
      rombelLabel: groupLabel(selectedGroup),
      rows: columns.map((column) => ({
        code: column.code,
        name: column.name,
        groupName: column.groupName,
        visible: !hiddenCodes.has(column.code),
        hasScore: scoredCodes.has(column.code),
      })),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManageReportVisibility, selectedGroup?.rombelId, students, subjects, atpModules, reportRowVisibility, loadedPeriod.semester]);

  const toggleReportRow = (code: string, visible: boolean, hasScore: boolean, name: string) => {
    if (!selectedGroup) return;
    const rombelId = selectedGroup.rombelId;
    const label = groupLabel(selectedGroup);
    const apply = async () => {
      const previous = reportRowVisibility;
      setReportRowVisibility([
        ...previous.filter((item) => !(item.rombelId === rombelId && item.code === code)),
        { rombelId, code, visible },
      ]);
      setVisibilitySaving(true);
      const ok = await persist({
        action: "reportRowVisibility",
        reportRow: { rombelId, code, visible },
        ...loadedPeriod,
      });
      setVisibilitySaving(false);
      if (!ok) {
        setReportRowVisibility(previous);
        showToast(lastPersistErrorRef.current ?? "Pengaturan tampil mata pelajaran belum berhasil disimpan.", "danger");
        return;
      }
      showToast(visible
        ? `${name} ditampilkan kembali di rapor ${label}.`
        : `${name} disembunyikan dari rapor ${label}. Nilai yang tersimpan tidak terhapus.`);
    };
    if (!visible && hasScore) {
      setConfirmRequest({
        title: `Sembunyikan ${name}?`,
        description: `Mata pelajaran ini sudah ada nilainya pada rombel ${label}. Barisnya tidak akan tampil di rapor, PDF, dan ledger rombel ini, tetapi nilainya tetap tersimpan dan bisa ditampilkan kembali kapan pun.`,
        confirmLabel: "Sembunyikan",
        tone: "warning",
        onConfirm: apply,
      });
      return;
    }
    void apply();
  };

  const ledgerGroups = classGroups
    .filter((group) => group.isActive)
    .sort((a, b) => a.program.localeCompare(b.program)
      || a.className.localeCompare(b.className)
      || a.code.localeCompare(b.code));
  const effectiveLedgerGroup = ledgerGroups.find((group) => group.rombelId === ledgerRombelId)
    ?? ledgerGroups.find((group) => students.some((student) => student.rombelId === group.rombelId))
    ?? ledgerGroups[0];
  const ledgerData = useMemo(() => {
    if (!effectiveLedgerGroup) return { columns: [], rows: [], hiddenCount: 0, unassignedCount: 0 };
    const groupStudents = ledgerStudentsOf(effectiveLedgerGroup);
    const offeredCodes = subjects.filter((subject) => subject.isActive).map((subject) => subject.code);
    const hiddenCodes = hiddenReportRowCodes(reportRowVisibility, effectiveLedgerGroup.rombelId);
    const allColumns = ledgerColumnsForStudents(
      groupStudents.map((student) => curriculumForStudent(student, offeredCodes, loadedPeriod.academicYear)),
    );
    const columns = ledgerColumnsForStudents(
      groupStudents.map((student) => curriculumForStudent(student, offeredCodes, loadedPeriod.academicYear)),
      hiddenCodes,
    );
    const rows = groupStudents.map((student) => {
      const scoreByCode = new Map(
        buildReportScoresFor(student, false).map((row) => [row.code, row.score]),
      );
      const scores = columns.map((column) => scoreByCode.get(column.code) ?? null);
      return {
        studentId: student.id,
        nisn: student.nisn,
        name: student.name,
        scores,
        average: ledgerAverage(scores),
      };
    });
    return {
      columns,
      rows,
      hiddenCount: allColumns.length - columns.length,
      unassignedCount: groupStudents.filter((student) => !student.rombelId).length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveLedgerGroup?.rombelId, students, subjects, atpModules, reportRowVisibility, loadedPeriod.semester]);

  const renderLedger = () => (
    <LedgerView
      groups={ledgerGroups.map((group) => ({ rombelId: group.rombelId, label: groupLabel(group) }))}
      selectedRombelId={effectiveLedgerGroup?.rombelId ?? ""}
      onRombelChange={setLedgerRombelId}
      schoolName={settings.schoolName}
      academicYear={loadedPeriod.academicYear}
      semester={loadedPeriod.semester}
      rombelLabel={effectiveLedgerGroup ? groupLabel(effectiveLedgerGroup) : "-"}
      homeroomTeacher={effectiveLedgerGroup?.homeroomTeacher ?? ""}
      homeroomNip={staff.find((item) => item.id === effectiveLedgerGroup?.homeroomUserId)?.nip ?? ""}
      principalName={settings.principalName}
      principalNip={settings.principalNip}
      reportPlace={settings.reportPlace}
      reportDate={settings.reportDate}
      columns={ledgerData.columns}
      rows={ledgerData.rows}
      hiddenCount={ledgerData.hiddenCount}
      unassignedCount={ledgerData.unassignedCount}
    />
  );

  // --- Nilai Akhir pamong/tutor ---
  // Lingkup guru adalah kelas/mapel penugasannya di periode sesi
  // (penugasan yang diterima klien teacher sudah hanya miliknya, dan
  // nilai peserta sudah disaring server ke mapel penugasan itu).
  // Administrator melihat lingkup yang sama dari seluruh penugasan.
  // Wali kelas tidak memakai menu ini; ia sudah punya Ledger rombel.
  const finalScoreScopeOptions = useMemo(
    () => finalScoreScopes(assignments),
    [assignments],
  );
  const studentsInFinalScoreScope = (scope: { program: Program; grade: string }) => students
    .filter((student) => student.program === scope.program
      && (student.className === scope.grade
        || (scope.program === "Paket A" && student.className === "Paket A"
          && student.phase === phaseForClass(scope.program, scope.grade))))
    .sort(compareStudentsByName);
  const effectiveFinalScoreScope = finalScoreScopeOptions.find((scope) => scope.key === finalScoreScopeKey)
    ?? finalScoreScopeOptions.find((scope) => studentsInFinalScoreScope(scope).length > 0)
    ?? finalScoreScopeOptions[0];
  const finalScoreData = useMemo(() => {
    if (!effectiveFinalScoreScope) return { columns: [], rows: [] };
    const { program: scopeProgram, grade: scopeGrade } = effectiveFinalScoreScope;
    const columns = finalScoreSubjects(assignments, scopeProgram, scopeGrade, loadedPeriod.academicYear);
    const semesterName = loadedPeriod.semester === 1 ? "Ganjil" : "Genap";
    const scopePhase = phaseForClass(scopeProgram, scopeGrade);
    const objectivesForSubject = (code: string) => atpModules
      .filter((module) => module.subjectCode === code
        && module.phase === scopePhase
        && module.grade === scopeGrade
        && module.semester === semesterName)
      .sort((a, b) => a.moduleOrder - b.moduleOrder || a.moduleId.localeCompare(b.moduleId))
      .flatMap((module) => module.objectives)
      .filter((objective, index, items) => items.findIndex((candidate) => candidate.id === objective.id) === index);
    const rows = studentsInFinalScoreScope(effectiveFinalScoreScope).map((student) => {
      const detail = columns.map((column) => {
        const subjectReligion = religionForSubjectCode(column.code);
        if (subjectReligion && (student.religion || "Islam") !== subjectReligion) {
          return { score: null, tpAverage: null, asas: null };
        }
        const tpValues = objectivesForSubject(column.code)
          .map((objective) => student.scoreMap?.[`${column.code}:${objective.id}`] ?? 0);
        const asas = student.asasMap?.[column.code] ?? null;
        const assessedTp = tpValues.filter((value) => value > 0);
        return {
          score: computeFinalScore(tpValues, asas),
          tpAverage: assessedTp.length
            ? Math.round((assessedTp.reduce((sum, value) => sum + value, 0) / assessedTp.length) * 10) / 10
            : null,
          asas,
        };
      });
      const scores = detail.map((item) => item.score);
      return {
        studentId: student.id,
        nisn: student.nisn,
        name: student.name,
        scores,
        tpAverage: detail[0]?.tpAverage ?? null,
        asas: detail[0]?.asas ?? null,
        average: ledgerAverage(scores),
      };
    });
    return { columns, rows };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveFinalScoreScope?.key, assignments, students, atpModules, loadedPeriod.semester]);

  const renderFinalScores = () => (
    <FinalScoresView
      scopes={finalScoreScopeOptions}
      selectedScopeKey={effectiveFinalScoreScope?.key ?? ""}
      onScopeChange={setFinalScoreScopeKey}
      schoolName={settings.schoolName}
      academicYear={loadedPeriod.academicYear}
      semester={loadedPeriod.semester}
      scopeLabel={effectiveFinalScoreScope?.label ?? "-"}
      teacherName={currentUser.name}
      teacherNip={staff.find((item) => item.id === currentUser.id)?.nip ?? ""}
      principalName={settings.principalName}
      principalNip={settings.principalNip}
      reportPlace={settings.reportPlace}
      reportDate={settings.reportDate}
      isAdmin={currentUser.role === "admin"}
      columns={finalScoreData.columns}
      rows={finalScoreData.rows}
    />
  );

  const changeReportProgram = (nextProgram: Program) => {
    setReportProgram(nextProgram);
    const firstStudent = students.find((student) => student.program === nextProgram);
    setSelectedStudentId(firstStudent?.id ?? 0);
    setActiveReportPage("cover");
  };

  const toggleElectiveSubject = (subjectCode: string) => {
    if (reportLock.locked) {
      showToast("Rapor periode ini sudah dikunci. Pilihan mata pelajaran tidak dapat diubah.");
      return;
    }
    if (!canManageElectives) {
      showToast("Pilihan mata pelajaran hanya dapat diatur administrator atau wali kelas.");
      return;
    }
    const selected = selectedStudent.electiveSubjectCodes ?? [];
    if (!selected.includes(subjectCode) && selected.length >= 5) {
      showToast("Maksimal 5 mata pelajaran pilihan untuk Fase F.");
      return;
    }
    setStudents((items) => items.map((student) => student.id === selectedStudent.id
      ? { ...student, electiveSubjectCodes: selected.includes(subjectCode) ? selected.filter((code) => code !== subjectCode) : [...selected, subjectCode] }
      : student));
  };

  const saveElectiveSubjects = async () => {
    if (reportLock.locked) {
      showToast("Rapor periode ini sudah dikunci. Buka kunci sebelum menyimpan pilihan mata pelajaran.");
      return;
    }
    if (!packageCChoiceValid) {
      showToast("Pilih 4 sampai 5 mata pelajaran untuk peserta didik Fase F.");
      return;
    }
    setSaving(true);
    const ok = await persist({
      action: "studentElectives",
      studentId: selectedStudent.id,
      electiveSubjectCodes: selectedStudent.electiveSubjectCodes ?? [],
      ...loadedPeriod,
    });
    setSaving(false);
    showToast(ok ? "Mata pelajaran pilihan peserta didik berhasil disimpan." : "Pilihan mata pelajaran gagal disimpan.");
  };

  const renderReports = () => (
    <ReportsView
      students={students}
      reportProgram={reportProgram}
      reportStudents={reportStudents}
      selectedStudent={selectedStudent}
      settings={settings}
      academicYear={loadedPeriod.academicYear}
      semester={loadedPeriod.semester}
      reportIncomplete={reportIncomplete}
      reportNeedsElectives={reportNeedsElectives}
      missingReportScores={missingReportScores}
      selectedElectiveCount={selectedElectiveCount}
      packageCChoiceValid={packageCChoiceValid}
      availablePackageCChoices={availablePackageCChoices}
      canManageElectives={canManageElectives}
      reportLocked={reportLock.locked}
      saving={saving}
      reportFormatLabel={reportFormatLabel}
      reportPageItems={reportPageItems}
      activeReportPage={activeReportPage}
      equivalencyLabel={equivalencyLabel}
      reportScorePages={reportScorePages}
      isFinalClass={isFinalClass}
      selectedHomeroom={selectedHomeroom}
      visibilityPanel={visibilityPanel}
      visibilitySaving={visibilitySaving}
      onToggleReportRow={toggleReportRow}
      onArchive={downloadReportArchive}
      lastArchiveAt={lastArchiveAt}
      onProgramChange={changeReportProgram}
      onStudentChange={(studentId) => {
        setSelectedStudentId(studentId);
        setActiveReportPage("cover");
      }}
      onToggleElective={toggleElectiveSubject}
      onSaveElectives={saveElectiveSubjects}
      onPageChange={setActiveReportPage}
    />
  );

  const renderSettings = () => (
    <SettingsView
      academicYear={loadedPeriod.academicYear}
      semester={loadedPeriod.semester}
      settings={settings}
      saving={saving}
      activeStaff={activeStaff}
      assignments={assignments}
      currentUserId={currentUser.id}
      onSave={saveSettings}
      onSettingsChange={(field, value) => setSettings((current) => ({ ...current, [field]: value }))}
      onEditStaff={(item) => setMasterEditor({
        kind: "staff",
        data: {
          id: item.id,
          name: item.name,
          nip: item.nip,
          birthYear: item.birthYear,
          position: item.position,
          role: item.role,
        },
      })}
      onOpenMasterTab={(tab) => {
        setMasterTab(tab);
        setSearch("");
        setView("master");
      }}
    />
  );

  const renderView = () => {
    if (view === "dashboard") return renderDashboard();
    if (view === "master") return renderMaster();
    if (view === "curriculum") return renderCurriculum();
    if (view === "grades") return renderGrades();
    if (view === "finalScores") return renderFinalScores();
    if (view === "homeroom") return renderHomeroom();
    if (view === "attendance") return renderAttendance();
    if (view === "ledger") return renderLedger();
    if (view === "reports") return renderReports();
    return renderSettings();
  };

  return (
    <EraporShell
      currentUser={currentUser}
      academicYear={loadedPeriod.academicYear}
      semester={loadedPeriod.semester}
      periodOptions={currentUser.role === "admin" ? periodOptions : undefined}
      onPeriodChange={currentUser.role === "admin" ? changeWorkingPeriod : undefined}
      view={view}
      onViewChange={setView}
      onLogout={onLogout}
      overlay={(
        <>
          {renderMasterEditor()}
          {renderTpEditor()}
          {renderModuleEditor()}
          {renderPeriodEditor()}
          <ConfirmDialog
            open={Boolean(confirmRequest)}
            title={confirmRequest?.title ?? ""}
            description={confirmRequest?.description ?? ""}
            confirmLabel={confirmRequest?.confirmLabel}
            tone={confirmRequest?.tone}
            busy={confirmBusy}
            onCancel={() => {
              if (!confirmBusy) setConfirmRequest(null);
            }}
            onConfirm={runConfirmRequest}
          />
          <UnsavedChangesDialog
            open={Boolean(pendingScopeChange)}
            count={pendingScoreCount}
            busy={savingScores || scopeChangeBusy}
            onCancel={() => {
              if (!savingScores && !scopeChangeBusy) setPendingScopeChange(null);
            }}
            onDiscard={async () => {
              const action = pendingScopeChange?.apply;
              setScopeChangeBusy(true);
              setPendingScores({});
              setScoreSaveStatus("saved");
              try {
                const refreshed = await refreshPeriodData();
                if (!refreshed) {
                  showToast("Perubahan lokal sudah dibuang, tetapi data server belum berhasil dimuat ulang.", "danger");
                  return;
                }
                setPendingScopeChange(null);
                showToast("Perubahan nilai dibuang.", "info");
                action?.();
              } finally {
                setScopeChangeBusy(false);
              }
            }}
            onSave={async () => {
              const action = pendingScopeChange?.apply;
              const saved = await saveScores();
              if (!saved) return;
              setPendingScopeChange(null);
              action?.();
            }}
          />
        </>
      )}
      toast={toast}
      onToastDismiss={() => setToast(null)}
      syncState={loadingPeriodData ? "loading" : loadError ? "error" : (saving || savingScores || confirmBusy || scopeChangeBusy) ? "saving" : syncState}
      lastSyncedAt={lastSyncedAt}
    >
      {loadingPeriodData ? (
        <AppLoadingState />
      ) : loadError ? (
        <AppLoadError
          message={loadError}
          onRetry={() => {
            // Status loading dibersihkan di awal efek pemuatan.
            setToast(null);
            setReloadKey((current) => current + 1);
          }}
        />
      ) : renderView()}
    </EraporShell>
  );
}







