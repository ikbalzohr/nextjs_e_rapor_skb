"use client";

import {
  LockKeyhole,
  LockOpen,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ProgressBar,
  cn,
} from "../../components/ui/primitives";
import {
  buildAssignmentProgressMetrics,
  buildReportReadinessMetrics,
} from "../dashboard-metrics";
import { ProgramPill, StatusBadge } from "../status-ui";
import type {
  AssignmentRecord,
  AtpModuleRecord,
  Program,
  ReportLockState,
  Student,
} from "../types";

type Props = {
  reportLock: ReportLockState;
  canManageLock: boolean;
  saving: boolean;
  students: Student[];
  assignments: AssignmentRecord[];
  atpModules: AtpModuleRecord[];
  semester: number;
  onReportLockChange: (locked: boolean) => void | Promise<void>;
  onToast: (message: string) => void;
};

function lockTime(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

const programProgressClass: Record<Program, string> = {
  "Paket A": "bg-app-accent",
  "Paket B": "bg-app-blue",
  "Paket C": "bg-app-navy",
};

export default function HomeroomView({
  reportLock,
  canManageLock,
  saving,
  students,
  assignments,
  atpModules,
  semester,
  onReportLockChange,
  onToast,
}: Props) {
  const [query, setQuery] = useState("");

  const readiness = useMemo(
    () => buildReportReadinessMetrics(students, atpModules, semester),
    [atpModules, semester, students],
  );

  const submissionMetrics = useMemo(
    () => buildAssignmentProgressMetrics(assignments, students, atpModules, semester),
    [assignments, atpModules, semester, students],
  );

  const filteredSubmissions = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("id-ID");
    if (!normalized) return submissionMetrics;
    return submissionMetrics.filter((item) =>
      `${item.teacher} ${item.subject} ${item.subjectCode} ${item.program} ${item.className}`
        .toLocaleLowerCase("id-ID")
        .includes(normalized),
    );
  }, [query, submissionMetrics]);

  const verificationReady = readiness.totalReports > 0
    && readiness.missingScoreStudents === 0
    && readiness.missingNotes === 0
    && readiness.missingElectives === 0;

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="text-[11px] font-bold tracking-[0.14em] text-app-blue">
            KONTROL WALI KELAS
          </span>
          <h2 className="mt-1 font-serif text-2xl font-semibold tracking-[-0.035em] text-app-ink">
            Rekap kelengkapan periode aktif
          </h2>
          <p className="mt-2 max-w-2xl text-[13px] leading-6 text-app-muted">
            Kemajuan di bawah dihitung dari nilai TP, pilihan mata pelajaran, dan catatan
            yang benar-benar tersedia pada data periode aktif.
          </p>
        </div>
        <Badge variant={!students.length ? "neutral" : verificationReady ? "success" : "warning"} className="self-start lg:self-auto">
          <ShieldCheck size={14} />
          {!students.length ? "Belum ada peserta" : verificationReady ? "Siap diverifikasi" : "Masih perlu dilengkapi"}
        </Badge>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {readiness.programs.map((item) => (
          <Card key={item.program} className="p-5">
            <div className="flex items-center justify-between gap-3">
              <ProgramPill program={item.program} />
              <strong className="font-serif text-xl font-semibold text-app-ink">
                {item.studentCount ? `${item.progress}%` : "-"}
              </strong>
            </div>
            <ProgressBar
              value={item.progress}
              className="mt-4"
              indicatorClassName={programProgressClass[item.program]}
            />
            <p className="mt-3 text-[12px] leading-5 text-app-muted">
              {item.studentCount
                ? `${item.readyCount} dari ${item.studentCount} rapor siap; ${item.incompleteCount} masih perlu dilengkapi.`
                : "Belum ada warga belajar pada program ini."}
            </p>
          </Card>
        ))}
      </section>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-app-border px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6">
          <div>
            <span className="text-[11px] font-bold tracking-[0.14em] text-app-blue">
              STATUS PENGISIAN
            </span>
            <h3 className="mt-1 font-serif text-lg font-semibold tracking-[-0.025em] text-app-ink">
              Pamong, mata pelajaran, dan ruang lingkup
            </h3>
          </div>
          <label className="flex min-h-10 w-full items-center gap-2 rounded-xl border border-app-border bg-white px-3 text-app-muted focus-within:border-app-gold focus-within:ring-2 focus-within:ring-app-accent/25 md:w-[300px]">
            <Search size={16} />
            <input
              className="min-w-0 flex-1 border-0 bg-transparent text-[13px] text-app-ink outline-none placeholder:text-app-muted/70"
              placeholder="Cari pamong atau mapel..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        </div>

        {!students.length ? (
          <EmptyState
            icon={<Users size={22} />}
            title="Belum ada warga belajar"
            description="Status pengisian per pamong akan dihitung setelah peserta didik tersedia pada periode aktif."
            className="m-5 min-h-52"
          />
        ) : !submissionMetrics.length ? (
          <EmptyState
            icon={<Users size={22} />}
            title="Belum ada penugasan mengajar"
            description="Tabel kemajuan akan muncul setelah penugasan pamong/tutor tersedia pada periode aktif."
            className="m-5 min-h-52"
          />
        ) : !filteredSubmissions.length ? (
          <EmptyState
            icon={<Search size={22} />}
            title="Data tidak ditemukan"
            description="Tidak ada penugasan yang sesuai dengan kata kunci pencarian."
            className="m-5 min-h-44"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-app-border bg-app-surface-muted/70 text-[11px] uppercase tracking-[0.06em] text-app-muted">
                  <th className="px-5 py-3 font-semibold md:px-6">Pamong / Tutor</th>
                  <th className="px-4 py-3 font-semibold">Mata pelajaran</th>
                  <th className="px-4 py-3 font-semibold">Ruang lingkup</th>
                  <th className="px-4 py-3 font-semibold">Kemajuan TP</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-app-border">
                {filteredSubmissions.map((item) => (
                  <tr className="transition hover:bg-app-accent-soft/45" key={item.id}>
                    <td className="px-5 py-4 text-[13px] font-semibold text-app-ink md:px-6">
                      {item.teacher}
                    </td>
                    <td className="px-4 py-4">
                      <strong className="block text-[13px] font-semibold text-app-ink">
                        {item.subject}
                      </strong>
                      <span className="mt-1 block text-[11px] text-app-muted">{item.subjectCode}</span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <ProgramPill program={item.program} />
                        <span className="text-[11.5px] text-app-muted">{item.className}</span>
                      </div>
                      <span className="mt-1.5 block text-[11px] text-app-muted">
                        {item.studentCount} warga belajar
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex min-w-[180px] items-center gap-3">
                        <ProgressBar
                          value={item.progress}
                          className="flex-1"
                          indicatorClassName="bg-app-blue"
                        />
                        <span className="w-10 text-right text-[12px] font-semibold text-app-ink">
                          {item.totalCells ? `${item.progress}%` : "-"}
                        </span>
                      </div>
                      <span className="mt-1.5 block text-[11px] text-app-muted">
                        {item.totalCells
                          ? `${item.assessedCells}/${item.totalCells} nilai TP tersimpan`
                          : "ATP periode ini belum tersedia untuk lingkup tersebut"}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={item.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card
        className={cn(
          "grid gap-4 p-5 md:grid-cols-[44px_minmax(0,1fr)_auto] md:items-center md:p-6",
          reportLock.locked ? "border-app-success/30" : "border-app-gold/30",
        )}
      >
        <div
          className={cn(
            "grid size-11 place-items-center rounded-xl",
            reportLock.locked
              ? "bg-app-success/10 text-app-success"
              : "bg-app-accent-soft text-app-navy",
          )}
        >
          {reportLock.locked ? <LockKeyhole size={21} /> : <LockOpen size={21} />}
        </div>
        <div>
          <strong className="font-serif text-[16px] font-semibold text-app-ink">
            {reportLock.locked ? "Rapor periode telah dikunci" : "Rapor periode masih terbuka"}
          </strong>
          <p className="mt-1.5 text-[12.5px] leading-5 text-app-muted">
            {reportLock.locked
              ? "Nilai, kehadiran, catatan wali kelas, dan mata pelajaran pilihan hanya dapat dibaca sampai administrator membuka kunci."
              : verificationReady
                ? "Seluruh indikator kelengkapan yang dihitung sistem sudah terpenuhi. Administrator dapat mengunci periode."
                : "Periode belum siap dikunci karena masih ada data yang perlu dilengkapi."}
          </p>
          {reportLock.lockedAt ? (
            <small className="mt-2 block text-[11px] text-app-muted">
              Dikunci {lockTime(reportLock.lockedAt)}
              {reportLock.note ? ` - ${reportLock.note}` : ""}
            </small>
          ) : null}
        </div>
        {canManageLock ? (
          <Button
            variant={reportLock.locked ? "secondary" : "primary"}
            onClick={() => {
              if (!reportLock.locked && !verificationReady) {
                onToast("Periode belum dapat dikunci karena data rapor masih belum lengkap.");
                return;
              }
              void onReportLockChange(!reportLock.locked);
            }}
            disabled={saving || (!reportLock.locked && !verificationReady)}
            title={!reportLock.locked && !verificationReady ? "Lengkapi seluruh data rapor sebelum mengunci periode." : undefined}
          >
            {reportLock.locked ? <LockOpen size={16} /> : <LockKeyhole size={16} />}
            {saving
              ? "Memproses..."
              : reportLock.locked
                ? "Buka Kunci Rapor"
                : verificationReady
                  ? "Kunci Rapor"
                  : "Belum siap dikunci"}
          </Button>
        ) : (
          <StatusBadge status={reportLock.locked ? "Dikunci" : "Dibuka"} />
        )}
      </Card>
    </div>
  );
}



