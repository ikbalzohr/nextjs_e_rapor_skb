"use client";

import {
  Check,
  CheckCircle2,
  CircleAlert,
  Database,
  FileSpreadsheet,
  FileText,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  UserRoundCheck,
  Users,
} from "lucide-react";
import { useMemo, type ReactNode } from "react";
import type { StaffRecord } from "../../components/staff-master-table";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ProgressBar,
  cn,
} from "../../components/ui/primitives";
import { buildReportReadinessMetrics, dedupeAssignments } from "../dashboard-metrics";
import { formatReportDate } from "../report-utils";
import type {
  AssignmentRecord,
  AtpModuleRecord,
  ClassGroupRecord,
  CurrentUser,
  Program,
  ReportLockState,
  SchoolSettingsRecord,
  Student,
  SubjectRecord,
  ViewId,
} from "../types";

type Props = {
  currentUser: CurrentUser;
  settings: SchoolSettingsRecord;
  databaseConnected: boolean;
  databaseProvider: string;
  students: Student[];
  classGroups: ClassGroupRecord[];
  activeStaff: StaffRecord[];
  assignments: AssignmentRecord[];
  subjects: SubjectRecord[];
  atpModules: AtpModuleRecord[];
  reportLock: ReportLockState;
  onNavigate: (view: ViewId) => void;
};

type PriorityItem = {
  icon: ReactNode;
  title: string;
  detail: string;
  action: string;
  view: ViewId;
  tone: "danger" | "warning" | "blue" | "success";
};

const programVisual: Record<Program, { badge: string; bar: string }> = {
  "Paket A": {
    badge: "bg-app-accent/15 text-app-ink ring-app-accent/30",
    bar: "bg-app-accent",
  },
  "Paket B": {
    badge: "bg-app-blue/10 text-app-blue ring-app-blue/20",
    bar: "bg-app-blue",
  },
  "Paket C": {
    badge: "bg-app-navy/10 text-app-navy ring-app-navy/20",
    bar: "bg-app-navy",
  },
};

function workflowState(done: boolean, active: boolean) {
  return done ? "done" : active ? "active" : "pending";
}

export default function DashboardView({
  currentUser,
  settings,
  databaseConnected,
  databaseProvider,
  students,
  classGroups,
  activeStaff,
  assignments,
  subjects,
  atpModules,
  reportLock,
  onNavigate,
}: Props) {
  const isTeacher = currentUser.role === "teacher";
  const isHomeroom = currentUser.role === "homeroom";
  const readiness = useMemo(
    () => buildReportReadinessMetrics(students, atpModules, settings.semester, settings.academicYear),
    [atpModules, settings.semester, settings.academicYear, students],
  );

  // Angka "Mapel Dipantau" di Ringkasan wali kelas harus sama dengan jumlah
  // baris Rekap: penugasan ganda (satu pamong + mapel + kelas tercatat dua
  // kali di database) dihitung sekali, seperti di buildAssignmentProgressMetrics.
  const monitoredAssignmentCount = useMemo(
    () => dedupeAssignments(assignments).length,
    [assignments],
  );

  const priorities = useMemo(() => {
    const items: PriorityItem[] = [];

    if (!students.length) {
      if (currentUser.role === "admin") {
        items.push({
          icon: <Users size={18} />,
          title: "Belum ada warga belajar pada periode aktif",
          detail: "Tambahkan atau impor data peserta didik agar proses penilaian dapat dimulai.",
          action: "Buka Data Master",
          view: "master",
          tone: "blue",
        });
      }
      return items;
    }

    if (readiness.missingScoreStudents > 0) {
      items.push({
        icon: <CircleAlert size={18} />,
        title: `${readiness.missingScoreStudents} rapor belum memiliki nilai lengkap`,
        detail: `${readiness.missingSubjectSlots} slot mata pelajaran masih belum memiliki nilai pada periode aktif.`,
        action: isTeacher ? "Input nilai" : isHomeroom ? "Pantau pengisian" : "Tinjau rapor",
        view: isTeacher ? "grades" : isHomeroom ? "homeroom" : "reports",
        tone: "danger",
      });
    }

    if (currentUser.role !== "teacher" && readiness.missingNotes > 0) {
      items.push({
        icon: <UserRoundCheck size={18} />,
        title: `${readiness.missingNotes} catatan wali kelas masih kosong`,
        detail: "Lengkapi catatan perkembangan sebelum rapor dicetak.",
        action: "Lengkapi",
        view: "attendance",
        tone: "warning",
      });
    }

    if (currentUser.role !== "teacher" && readiness.missingElectives > 0) {
      items.push({
        icon: <FileSpreadsheet size={18} />,
        title: `${readiness.missingElectives} peserta Paket C belum lengkap pilihan mapelnya`,
        detail: "Fase F membutuhkan 4-5 mata pelajaran pilihan per peserta didik.",
        action: "Atur pilihan",
        view: "reports",
        tone: "warning",
      });
    }

    if (currentUser.role !== "teacher" && items.length === 0 && !reportLock.locked) {
      items.push({
        icon: <ShieldCheck size={18} />,
        title: isHomeroom ? "Rapor kelas siap ditinjau" : "Data periode siap masuk tahap verifikasi",
        detail: settings.reportDate
          ? `Tanggal rapor: ${formatReportDate(settings.reportDate)}`
          : "Tanggal rapor belum ditetapkan pada pengaturan.",
        action: isHomeroom ? "Tinjau rapor" : "Buka verifikasi",
        view: isHomeroom ? "reports" : "homeroom",
        tone: "success",
      });
    }

    return items.slice(0, 4);
  }, [
    currentUser.role,
    isHomeroom,
    isTeacher,
    readiness.missingElectives,
    readiness.missingNotes,
    readiness.missingScoreStudents,
    readiness.missingSubjectSlots,
    reportLock.locked,
    settings.reportDate,
    students.length,
  ]);

  const dataMasterReady = students.length > 0
    && classGroups.length > 0
    && subjects.length > 0
    && assignments.length > 0;
  const scoresStarted = readiness.completedSubjectSlots > 0;
  const scoresDone = readiness.totalSubjectSlots > 0
    && readiness.completedSubjectSlots === readiness.totalSubjectSlots;
  const homeroomDone = students.length > 0 && readiness.missingNotes === 0;
  const verificationReady = scoresDone && homeroomDone && readiness.missingElectives === 0;

  const workflow = isTeacher
    ? [
        { number: "1", title: "Cek ATP & TP", description: "Pastikan tujuan pembelajaran dan bab yang akan dinilai sesuai penugasan aktif.", state: workflowState(atpModules.length > 0, atpModules.length === 0) },
        { number: "2", title: "Input nilai per TP", description: "Isi nilai hanya pada kelas dan mata pelajaran yang menjadi penugasan Anda.", state: workflowState(scoresDone, scoresStarted && !scoresDone) },
        { number: "3", title: "Pastikan tersimpan", description: "Pastikan seluruh perubahan nilai berhasil tersimpan sebelum berpindah ruang lingkup.", state: workflowState(scoresDone, scoresStarted && !scoresDone) },
      ]
    : isHomeroom
      ? [
          { number: "1", title: "Pantau nilai tutor", description: "Periksa kemajuan pengisian nilai setiap mata pelajaran pada rombel binaan.", state: workflowState(scoresDone, scoresStarted && !scoresDone) },
          { number: "2", title: "Kehadiran & catatan", description: "Lengkapi ketidakhadiran dan catatan perkembangan setiap warga belajar.", state: workflowState(homeroomDone, students.length > 0 && !homeroomDone) },
          { number: "3", title: "Tinjau rapor", description: "Periksa identitas, nilai, catatan, dan susunan rapor sebelum finalisasi.", state: workflowState(verificationReady, scoresDone && homeroomDone && !verificationReady) },
          { number: "4", title: "Finalisasi administrator", description: "Administrator mengunci periode setelah seluruh data kelas dinyatakan lengkap.", state: workflowState(reportLock.locked, verificationReady && !reportLock.locked) },
        ]
      : [
          { number: "1", title: "Data master", description: "Peserta, rombel, mata pelajaran, dan penugasan periode aktif tersedia.", state: workflowState(dataMasterReady, !dataMasterReady) },
          { number: "2", title: "Nilai per TP", description: "Kemajuan dihitung dari nilai TP yang benar-benar tersimpan.", state: workflowState(scoresDone, scoresStarted && !scoresDone) },
          { number: "3", title: "Rekap wali kelas", description: "Kehadiran dan catatan wali kelas dilengkapi sebelum finalisasi.", state: workflowState(homeroomDone, scoresDone && !homeroomDone) },
          { number: "4", title: "Verifikasi", description: "Administrator mengunci data setelah seluruh elemen dinyatakan lengkap.", state: workflowState(reportLock.locked, verificationReady && !reportLock.locked) },
          { number: "5", title: "Cetak PDF", description: "Rapor dapat ditinjau dan dicetak dari data periode yang telah final.", state: workflowState(false, reportLock.locked) },
        ];

  const ringValue = isTeacher ? readiness.subjectCompletionPercent : readiness.totalReports ? readiness.readinessPercent : 0;

  const metricCards = isTeacher
    ? [
        { label: "Warga Belajar", value: students.length, detail: `${classGroups.length} kelas berada dalam penugasan Anda`, icon: <Users size={20} />, iconClass: "bg-app-blue/10 text-app-blue" },
        { label: "Penugasan", value: assignments.length, detail: `${subjects.length} mata pelajaran aktif`, icon: <FileSpreadsheet size={20} />, iconClass: "bg-app-accent-soft text-app-navy" },
        { label: "Nilai Terisi", value: readiness.completedSubjectSlots, detail: `${readiness.totalSubjectSlots} slot mata pelajaran pada ruang kerja`, icon: <CheckCircle2 size={20} />, iconClass: "bg-app-success/10 text-app-success" },
        { label: "Kelengkapan Nilai", value: `${readiness.subjectCompletionPercent}%`, detail: "Kemajuan nilai pada penugasan aktif", icon: <FileText size={20} />, iconClass: "bg-app-navy/10 text-app-navy" },
      ]
    : isHomeroom
      ? [
          { label: "Warga Belajar", value: students.length, detail: `${classGroups.length} rombel binaan aktif`, icon: <Users size={20} />, iconClass: "bg-app-blue/10 text-app-blue" },
          { label: "Mapel Dipantau", value: monitoredAssignmentCount, detail: `${subjects.length} mata pelajaran pada rombel binaan`, icon: <FileSpreadsheet size={20} />, iconClass: "bg-app-accent-soft text-app-navy" },
          { label: "Nilai Terisi", value: readiness.completedSubjectSlots, detail: `${readiness.totalSubjectSlots} slot mata pelajaran pada rapor kelas`, icon: <CheckCircle2 size={20} />, iconClass: "bg-app-success/10 text-app-success" },
          { label: "Rapor Siap", value: readiness.readyReports, detail: readiness.totalReports ? `${readiness.totalReports - readiness.readyReports} masih perlu dilengkapi` : "Belum ada rapor pada rombel binaan", icon: <FileText size={20} />, iconClass: "bg-app-navy/10 text-app-navy" },
        ]
      : [
          { label: "Warga Belajar", value: students.length, detail: `${classGroups.length} rombongan belajar pada ruang kerja aktif`, icon: <Users size={20} />, iconClass: "bg-app-blue/10 text-app-blue" },
          { label: "PTK Aktif", value: activeStaff.length, detail: `${new Set(assignments.map((item) => item.teacherId)).size} memiliki penugasan mengajar`, icon: <UserRoundCheck size={20} />, iconClass: "bg-app-success/10 text-app-success" },
          { label: "Penugasan", value: assignments.length, detail: `${subjects.length} mata pelajaran / muatan aktif`, icon: <FileSpreadsheet size={20} />, iconClass: "bg-app-accent-soft text-app-navy" },
          { label: "Rapor Siap", value: readiness.readyReports, detail: readiness.totalReports ? `${readiness.totalReports - readiness.readyReports} masih perlu dilengkapi` : "Belum ada rapor pada periode aktif", icon: <FileText size={20} />, iconClass: "bg-app-navy/10 text-app-navy" },
        ];

  return (
    <div className="space-y-5">
      <section
        className="relative overflow-hidden rounded-[24px] border border-app-accent/15 bg-gradient-to-br from-app-ink via-app-navy to-app-blue px-6 py-6 text-white shadow-[0_18px_42px_rgba(0,8,20,.16)] md:px-7 md:py-7"
      >
        <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="gold">
                <Sparkles size={13} />
                Semester {settings.semester === 1 ? "Ganjil" : "Genap"} {settings.academicYear}
              </Badge>
              <Badge
                variant={databaseConnected ? "success" : "neutral"}
                className={cn(
                  databaseConnected
                    ? "border-white/15 bg-white/10 text-white"
                    : "border-white/15 bg-white/5 text-white/70",
                )}
              >
                <Database size={12} />
                {databaseConnected ? `${databaseProvider} tersambung` : `${databaseProvider} belum tersambung`}
              </Badge>
              {reportLock.locked ? (
                <Badge className="border-white/15 bg-white/10 text-white">
                  <LockKeyhole size={12} />
                  Rapor dikunci
                </Badge>
              ) : null}
            </div>

            <h2 className="mt-5 max-w-3xl font-serif text-[clamp(28px,3vw,40px)] font-semibold leading-[1.08] tracking-[-0.045em] text-white">
              Selamat datang, {currentUser.name.split(",")[0]}
            </h2>
            <p className="mt-3 max-w-2xl text-[13px] leading-6 text-white/72 md:text-sm">
              {isTeacher
                ? "Pantau penugasan mengajar, sumber ATP/TP, dan kemajuan input nilai pada periode aktif."
                : isHomeroom
                  ? "Pantau warga belajar binaan, kemajuan nilai dari tutor, kehadiran, catatan, dan kesiapan rapor kelas Anda."
                  : "Pantau data master, kemajuan nilai, kelengkapan wali kelas, dan kesiapan rapor berdasarkan data periode aktif."}
            </p>
          </div>

          <div className="flex min-w-0 items-center gap-4 lg:min-w-[300px]">
            <div
              className="grid size-[92px] shrink-0 place-items-center rounded-full p-[8px]"
              style={{
                background: `conic-gradient(var(--color-app-accent) ${ringValue}%, rgba(255,255,255,.14) 0)`,
              }}
              role="progressbar"
              aria-label={isTeacher ? "Kelengkapan nilai" : "Kesiapan rapor"}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={ringValue}
            >
              <div className="grid size-full place-items-center rounded-full bg-app-navy">
                <span className="font-serif text-xl font-semibold">
                  {readiness.totalReports ? `${readiness.readinessPercent}%` : "-"}
                </span>
              </div>
            </div>
            <div>
              <strong className="block font-serif text-base font-semibold">{isTeacher ? "Kelengkapan nilai" : "Kesiapan rapor"}</strong>
              <span className="mt-1 block text-xs leading-5 text-white/68">
                {isTeacher
                  ? readiness.totalSubjectSlots
                    ? `${readiness.completedSubjectSlots} dari ${readiness.totalSubjectSlots} slot mata pelajaran telah memiliki nilai.`
                    : "Belum ada slot penilaian pada penugasan aktif."
                  : readiness.totalReports
                    ? `${readiness.readyReports} dari ${readiness.totalReports} rapor memenuhi kelengkapan nilai dan pilihan mapel.`
                    : "Belum ada warga belajar pada ruang kerja periode aktif."}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metricCards.map((metric) => (
          <Card key={metric.label} className="p-5">
            <div className="flex items-start gap-4">
              <div className={cn("grid size-10 shrink-0 place-items-center rounded-xl", metric.iconClass)}>
                {metric.icon}
              </div>
              <div className="min-w-0">
                <span className="text-xs font-medium text-app-muted">{metric.label}</span>
                <strong className="mt-1 block font-serif text-2xl font-semibold tracking-[-0.03em] text-app-ink">
                  {metric.value}
                </strong>
                <small className="mt-1.5 block text-[11.5px] leading-5 text-app-muted">
                  {metric.detail}
                </small>
              </div>
            </div>
          </Card>
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.08fr_.92fr]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-app-border px-5 py-4 md:px-6">
            <div>
              <span className="text-[11px] font-bold tracking-[0.14em] text-app-blue">
                {isTeacher ? "KEMAJUAN PENILAIAN" : isHomeroom ? "KEMAJUAN RAPOR KELAS" : "KEMAJUAN PER PROGRAM"}
              </span>
              <h3 className="mt-1 font-serif text-lg font-semibold tracking-[-0.025em] text-app-ink">
                {isTeacher ? "Nilai pada penugasan Anda" : isHomeroom ? "Kelengkapan nilai rombel binaan" : "Kelengkapan nilai rapor"}
              </h3>
            </div>
            <Badge variant="blue">
              {readiness.totalSubjectSlots
                ? `${readiness.subjectCompletionPercent}% terisi`
                : "Belum ada data"}
            </Badge>
          </div>

          {!students.length ? (
            <EmptyState
              icon={<Users size={21} />}
              title="Belum ada data program"
              description="Kemajuan Paket A, B, dan C akan muncul setelah peserta didik periode aktif tersedia."
              className="m-5 min-h-52"
            />
          ) : (
            <div className="divide-y divide-app-border">
              {readiness.programs.map((item) => {
                const visual = programVisual[item.program];
                return (
                  <div
                    className="grid gap-4 px-5 py-5 md:grid-cols-[44px_minmax(0,1fr)_auto] md:items-center md:px-6"
                    key={item.program}
                  >
                    <div
                      className={cn(
                        "grid size-11 place-items-center rounded-xl font-serif text-lg font-semibold ring-1",
                        visual.badge,
                      )}
                    >
                      {item.program.slice(-1)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="font-serif text-[15px] font-semibold text-app-ink">
                          {item.program}
                        </strong>
                        <span className="text-xs text-app-muted">
                          {isTeacher ? `${item.studentCount} warga belajar` : `${item.studentCount} warga belajar - ${item.readyCount} rapor siap`}
                        </span>
                      </div>
                      <p className="mt-1 text-[11.5px] text-app-muted">{item.phaseLabel}</p>
                      <ProgressBar
                        value={item.progress}
                        className="mt-3"
                        indicatorClassName={visual.bar}
                      />
                    </div>
                    <strong className="font-serif text-lg font-semibold text-app-ink">
                      {item.studentCount ? `${item.progress}%` : "-"}
                    </strong>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-app-border px-5 py-4 md:px-6">
            <div>
              <span className="text-[11px] font-bold tracking-[0.14em] text-app-blue">
                PERLU TINDAKAN
              </span>
              <h3 className="mt-1 font-serif text-lg font-semibold tracking-[-0.025em] text-app-ink">
                Prioritas periode aktif
              </h3>
            </div>
            <Badge variant={priorities.length ? "warning" : "success"}>
              {priorities.length ? `${priorities.length} item` : "Tidak ada isu"}
            </Badge>
          </div>

          {priorities.length ? (
            <div className="divide-y divide-app-border">
              {priorities.map((item) => {
                const toneClass = {
                  danger: "bg-app-danger/10 text-app-danger",
                  warning: "bg-app-accent-soft text-app-navy",
                  blue: "bg-app-blue/10 text-app-blue",
                  success: "bg-app-success/10 text-app-success",
                }[item.tone];

                return (
                  <div
                    className="grid gap-3 px-5 py-4 sm:grid-cols-[40px_minmax(0,1fr)_auto] sm:items-center md:px-6"
                    key={item.title}
                  >
                    <div className={cn("grid size-10 place-items-center rounded-xl", toneClass)}>
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <strong className="block text-[13px] font-semibold text-app-ink">
                        {item.title}
                      </strong>
                      <small className="mt-1 block text-[11.5px] leading-5 text-app-muted">
                        {item.detail}
                      </small>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="justify-self-start sm:justify-self-end"
                      onClick={() => onNavigate(item.view)}
                    >
                      {item.action}
                    </Button>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={<CheckCircle2 size={21} />}
              title={reportLock.locked ? "Periode sudah dikunci" : "Tidak ada prioritas mendesak"}
              description={
                reportLock.locked
                  ? "Rapor periode aktif telah dikunci dan tersedia untuk ditinjau atau dicetak."
                  : "Data yang tersedia pada ruang kerja ini tidak memiliki isu kelengkapan yang perlu ditindaklanjuti."
              }
              className="m-5 min-h-52"
            />
          )}
        </Card>
      </section>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-app-border px-5 py-4 md:px-6">
          <div>
            <span className="text-[11px] font-bold tracking-[0.14em] text-app-blue">
              {isTeacher ? "ALUR KERJA PAMONG/TUTOR" : isHomeroom ? "ALUR KERJA WALI KELAS" : "ALUR SEMESTER"}
            </span>
            <h3 className="mt-1 font-serif text-lg font-semibold tracking-[-0.025em] text-app-ink">
              {isTeacher ? "Dari ATP ke nilai tersimpan" : isHomeroom ? "Dari pemantauan nilai hingga rapor siap" : "Dari data master hingga rapor"}
            </h3>
          </div>
          <Badge variant={reportLock.locked ? "success" : "blue"}>
            <ShieldCheck size={13} />
            {reportLock.locked ? "Periode dikunci" : "Status dihitung dari data aktual"}
          </Badge>
        </div>

        <div className={cn("grid gap-0 px-5 py-5 md:px-6", isTeacher ? "md:grid-cols-3" : isHomeroom ? "md:grid-cols-4" : "md:grid-cols-5")}>
          {workflow.map((step, index) => {
            const done = step.state === "done";
            const active = step.state === "active";
            return (
              <div className="relative min-h-[118px] pr-5 md:pr-6" key={step.title}>
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      "relative z-10 grid size-8 shrink-0 place-items-center rounded-full border text-xs font-bold",
                      done && "border-app-success bg-app-success text-white",
                      active && "border-app-accent bg-app-accent text-app-ink",
                      !done && !active && "border-app-border bg-white text-app-muted",
                    )}
                  >
                    {done ? <Check size={15} /> : step.number}
                  </div>
                  {index < workflow.length - 1 ? (
                    <div className="absolute left-8 right-0 top-4 hidden h-px bg-app-border md:block" />
                  ) : null}
                </div>
                <strong className="mt-3 block font-serif text-[14px] font-semibold text-app-ink">
                  {step.title}
                </strong>
                <p className="mt-1.5 text-[11.5px] leading-5 text-app-muted">{step.description}</p>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}







