"use client";

import {
  Activity,
  BookOpenCheck,
  Check,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  GraduationCap,
  LockKeyhole,
  PencilLine,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useState } from "react";
import type { StaffRecord } from "../../components/staff-master-table";
import { Badge, Button, Card, EmptyState } from "../../components/ui/primitives";
import { Field, TextInput } from "../../components/ui/controls";
import { Notice, PageHeader, Stack } from "../../components/ui/surfaces";
import type { AssignmentRecord, MasterTab, SchoolSettingsRecord } from "../types";

type AccessRole = "admin" | "teacher" | "homeroom";

type Props = {
  academicYear: string;
  semester: number;
  settings: SchoolSettingsRecord;
  saving: boolean;
  activeStaff: StaffRecord[];
  assignments: AssignmentRecord[];
  currentUserId: number;
  onSave: () => void | Promise<void>;
  onSettingsChange: (field: keyof SchoolSettingsRecord, value: string | number) => void;
  onEditStaff: (item: StaffRecord) => void;
  onHomeroomAccessChange: (item: StaffRecord, open: boolean) => void | Promise<void>;
  onOpenMasterTab: (tab: MasterTab) => void;
};

export default function SettingsView({
  academicYear,
  semester,
  settings,
  saving,
  activeStaff,
  assignments,
  currentUserId,
  onSave,
  onSettingsChange,
  onEditStaff,
  onHomeroomAccessChange,
  onOpenMasterTab,
}: Props) {
  const [openAccessRole, setOpenAccessRole] = useState<AccessRole | null>(null);

  const homeroomStaff = activeStaff.filter((item) => item.isHomeroom);
  const teacherAccessIds = new Set(assignments.map((item) => item.teacherId));
  const teacherAccessCount = activeStaff.filter((item) => teacherAccessIds.has(item.id)).length;
  const roleRows: Array<{
    key: AccessRole;
    role: string;
    desc: string;
    count: number;
    icon: typeof ShieldCheck;
  }> = [
    {
      key: "admin",
      role: "Administrator",
      desc: "Kelola data master, pengguna, verifikasi, dan pengaturan.",
      count: activeStaff.filter((item) => item.role === "admin").length,
      icon: ShieldCheck,
    },
    {
      key: "teacher",
      role: "Pamong / Tutor",
      desc: "Akses input nilai mengikuti penugasan mata pelajaran pada periode aktif.",
      count: teacherAccessCount,
      icon: BookOpenCheck,
    },
    {
      key: "homeroom",
      role: "Wali Kelas",
      desc: "Akses rekap, kehadiran, catatan, dan rapor mengikuti penugasan wali kelas.",
      count: homeroomStaff.length,
      icon: Users,
    },
  ];

  const accessPanel = (role: AccessRole) => {
    if (role === "admin") {
      return (
        <div className="mt-3 rounded-2xl border border-app-border bg-app-surface-muted/35 p-3">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11.5px] leading-5 text-app-muted">
              Peran Administrator berlaku untuk periode aktif. Gunakan Edit peran pada akun yang ingin diberi atau dicabut akses Administrator.
            </p>
            <Button size="sm" variant="ghost" onClick={() => onOpenMasterTab("Pamong/Tutor")}>
              Kelola semua PTK
            </Button>
          </div>
          <div className="space-y-2">
            {activeStaff.map((item) => {
              const isCurrent = item.id === currentUserId;
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-xl border border-app-border bg-white px-3 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <strong className="block truncate text-[12.5px] font-semibold text-app-ink">{item.name}</strong>
                    <span className="mt-1 block text-[11px] text-app-muted">{item.position || "PTK"}</span>
                  </div>
                  <Badge variant={item.role === "admin" ? "success" : "neutral"}>
                    {item.role === "admin" ? "Administrator" : item.role === "homeroom" ? "Pamong/Tutor + Wali Kelas" : "Pamong / Tutor"}
                  </Badge>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={isCurrent}
                    title={isCurrent ? "Peran akun yang sedang digunakan tidak diubah dari panel ini." : "Edit peran periode aktif"}
                    onClick={() => onEditStaff(item)}
                  >
                    <PencilLine size={15} />
                    Edit peran
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (role === "teacher") {
      return (
        <div className="mt-3 rounded-2xl border border-app-border bg-app-surface-muted/35 p-4">
          <div className="flex items-start gap-3">
            <BookOpenCheck size={18} className="mt-0.5 shrink-0 text-app-blue" />
            <div className="min-w-0 flex-1">
              <strong className="block text-[12.5px] font-semibold text-app-ink">Akses Pamong / Tutor mengikuti penugasan mapel</strong>
              <p className="mt-1 text-[11.5px] leading-5 text-app-muted">
                PTK dapat login sebagai Pamong / Tutor jika memiliki penugasan mata pelajaran aktif. Tambah, ganti, atau hapus penugasan melalui Data Master.
              </p>
            </div>
            <Button size="sm" variant="primary" onClick={() => onOpenMasterTab("Penugasan")}>
              Kelola penugasan
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="mt-3 rounded-2xl border border-app-border bg-app-surface-muted/35 p-3">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11.5px] leading-5 text-app-muted">
            Penugasan Wali Kelas ditetapkan pada rombel. Setelah ditugaskan, akses login Wali Kelas dapat dibuka atau dikunci di bawah ini.
          </p>
          <Button size="sm" variant="ghost" onClick={() => onOpenMasterTab("Rombel")}>
            Kelola wali kelas
          </Button>
        </div>

        {!homeroomStaff.length ? (
          <EmptyState
            title="Belum ada penugasan Wali Kelas"
            description="Tetapkan wali kelas pada Data Master - Rombel sebelum membuka akses."
            className="bg-white"
          />
        ) : (
          <div className="space-y-2">
            {homeroomStaff.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 rounded-xl border border-app-border bg-white px-3 py-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <strong className="block truncate text-[12.5px] font-semibold text-app-ink">{item.name}</strong>
                  <span className="mt-1 block text-[11px] text-app-muted">{item.position || "Wali Kelas"}</span>
                </div>
                <Badge variant={item.homeroomAccessOpen ? "success" : "warning"}>
                  {item.homeroomAccessOpen ? "Akses dibuka" : "Akses dikunci"}
                </Badge>
                <Button
                  size="sm"
                  variant={item.homeroomAccessOpen ? "secondary" : "primary"}
                  onClick={() => void onHomeroomAccessChange(item, !item.homeroomAccessOpen)}
                >
                  <LockKeyhole size={15} />
                  {item.homeroomAccessOpen ? "Kunci akses" : "Buka akses"}
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <Stack>
      <PageHeader
        eyebrow="KONFIGURASI PERIODE"
        title="Pengaturan E-Rapor"
        description={`Identitas, tanggal rapor, formula nilai dan hak akses untuk ${academicYear} - Semester ${semester}.`}
        actions={(
          <Button variant="primary" onClick={() => void onSave()} disabled={saving}>
            {saving ? <RefreshCw size={17} /> : <Check size={17} />}
            {saving ? "Menyimpan..." : "Simpan pengaturan"}
          </Button>
        )}
      />

      <section className="grid gap-5 xl:grid-cols-2">
        <Card className="p-5 md:p-6 xl:col-span-2">
          <div className="mb-5 flex items-start gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-app-accent-soft text-app-navy">
              <GraduationCap size={20} />
            </span>
            <div>
              <h3 className="font-serif text-lg font-semibold tracking-[-0.025em] text-app-ink">
                Identitas dan penerbitan rapor
              </h3>
              <p className="mt-1 text-[12.5px] leading-5 text-app-muted">
                Digunakan pada kop, tanda tangan, dan lembar rapor periode ini.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Nama satuan"><TextInput value={settings.schoolName} onChange={(event) => onSettingsChange("schoolName", event.target.value)} /></Field>
            <Field label="NPSN"><TextInput value={settings.npsn} onChange={(event) => onSettingsChange("npsn", event.target.value)} placeholder="Masukkan NPSN" /></Field>
            <Field label="Alamat" className="md:col-span-2"><TextInput value={settings.address} onChange={(event) => onSettingsChange("address", event.target.value)} /></Field>
            <Field label="Kepala satuan"><TextInput value={settings.principalName} onChange={(event) => onSettingsChange("principalName", event.target.value)} /></Field>
            <Field label="NIP"><TextInput value={settings.principalNip} onChange={(event) => onSettingsChange("principalNip", event.target.value)} /></Field>
            <Field label="Tanggal rapor"><TextInput type="date" value={settings.reportDate} onChange={(event) => onSettingsChange("reportDate", event.target.value)} /></Field>
            <Field label="Tempat penerbitan"><TextInput value={settings.reportPlace} onChange={(event) => onSettingsChange("reportPlace", event.target.value)} /></Field>
          </div>

          <Notice
            className="mt-5"
            icon={<ShieldCheck size={17} />}
            tone="gold"
            title={`Periode terkunci: ${academicYear} - Semester ${semester}`}
          >
            Untuk berpindah periode, keluar lalu pilih periode kembali sebelum login.
          </Notice>
        </Card>

        <Card className="p-5 md:p-6">
          <div className="mb-4 flex items-start gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-app-blue/10 text-app-blue">
              <ShieldCheck size={20} />
            </span>
            <div>
              <h3 className="font-serif text-lg font-semibold tracking-[-0.025em] text-app-ink">Hak akses</h3>
              <p className="mt-1 text-[12.5px] leading-5 text-app-muted">
                Kelola peran dan akses berdasarkan mekanisme login yang benar pada periode aktif.
              </p>
            </div>
          </div>

          <div className="divide-y divide-app-border">
            {roleRows.map((role) => {
              const Icon = role.icon;
              const expanded = openAccessRole === role.key;
              return (
                <div className="py-3" key={role.key}>
                  <div className="grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto] sm:items-center">
                    <span className="grid size-9 place-items-center rounded-xl bg-app-surface-muted text-app-blue">
                      <Icon size={17} />
                    </span>
                    <div>
                      <strong className="text-[13px] font-semibold text-app-ink">{role.role}</strong>
                      <small className="mt-1 block text-[11.5px] leading-5 text-app-muted">{role.desc}</small>
                    </div>
                    <span className="text-[12px] font-medium text-app-muted">{role.count} akun</span>
                    <Button
                      variant={expanded ? "secondary" : "ghost"}
                      size="sm"
                      aria-expanded={expanded}
                      data-access-role={role.key}
                      onClick={() => setOpenAccessRole((current) => current === role.key ? null : role.key)}
                    >
                      <PencilLine size={15} />
                      Atur
                      {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </Button>
                  </div>
                  {expanded ? accessPanel(role.key) : null}
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-5 md:p-6">
          <div className="mb-4 flex items-start gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-app-success/10 text-app-success">
              <Activity size={20} />
            </span>
            <div>
              <h3 className="font-serif text-lg font-semibold tracking-[-0.025em] text-app-ink">Formula nilai akhir</h3>
              <p className="mt-1 text-[12.5px] leading-5 text-app-muted">
                Formula dapat diatur per mapel tanpa mengubah nilai sumber.
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-app-border">
            <div className="flex items-center justify-between border-b border-app-border px-4 py-3 text-[13px]">
              <span className="text-app-muted">Asesmen formatif</span>
              <strong className="text-app-ink">40%</strong>
            </div>
            <div className="flex items-center justify-between border-b border-app-border px-4 py-3 text-[13px]">
              <span className="text-app-muted">Asesmen sumatif</span>
              <strong className="text-app-ink">60%</strong>
            </div>
            <div className="flex items-center justify-between bg-app-accent-soft px-4 py-3 text-[13px]">
              <span className="font-semibold text-app-navy">Total bobot</span>
              <strong className="text-app-navy">100%</strong>
            </div>
          </div>

          <p className="mt-4 flex items-start gap-2 text-[11.5px] leading-5 text-app-muted">
            <CircleAlert size={15} className="mt-0.5 shrink-0" />
            Penetapan nilai akhir tetap menjadi kewenangan pendidik dan satuan pendidikan.
          </p>
        </Card>
      </section>
    </Stack>
  );
}
