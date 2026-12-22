"use client";

import {
  CalendarDays,
  ChevronRight,
  Download,
  FileSpreadsheet,
  PencilLine,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { useRef, type ChangeEvent } from "react";
import StaffMasterTable, { type StaffRecord } from "../../components/staff-master-table";
import { Badge, Button, Card, EmptyState, cn } from "../../components/ui/primitives";
import { SearchInput, SelectInput } from "../../components/ui/controls";
import { Notice, PageHeader, Stack } from "../../components/ui/surfaces";
import { DataTable, TableShell, Toolbar } from "../../components/ui/table";
import { isSejarahPeminatanYear, subjectDisplayName } from "../report-utils";
import { ProgramPill, StatusBadge } from "../status-ui";
import type {
  AssignmentRecord,
  ClassGroupRecord,
  MasterEditorKind,
  MasterTab,
  PeriodRecord,
  Student,
  SubjectRecord,
} from "../types";

type EditorData = Record<string, string | number | boolean | undefined>;

type Props = {
  academicYear: string;
  semester: number;
  masterTab: MasterTab;
  search: string;
  filteredStudents: Student[];
  filteredStaff: StaffRecord[];
  filteredGroups: ClassGroupRecord[];
  filteredSubjects: SubjectRecord[];
  filteredAssignments: AssignmentRecord[];
  staff: StaffRecord[];
  classGroups: ClassGroupRecord[];
  subjects: SubjectRecord[];
  assignments: AssignmentRecord[];
  assignmentScopeCounts: Record<string, number>;
  periods: PeriodRecord[];
  currentUserId: number;
  onTabChange: (tab: MasterTab) => void;
  onSearchChange: (value: string) => void;
  onAdd: () => void;
  onLogout: () => void | Promise<void>;
  onImportCsv: (event: ChangeEvent<HTMLInputElement>) => void;
  onEdit: (kind: MasterEditorKind, data: EditorData) => void;
  onDelete: (kind: MasterEditorKind, id: number, label: string, extra?: Record<string, unknown>) => void | Promise<void>;
  onResetStaffPassword: (item: StaffRecord) => void | Promise<void>;
  onStaffStatusChange: (userId: number, active: boolean) => void | Promise<void>;
  onHomeroomChange: (classGroupId: number, userId: number) => void | Promise<void>;
  onTeachingAssignmentChange: (assignmentId: number, userId: number) => void | Promise<void>;
  onSetActivePeriod: (period: PeriodRecord) => void | Promise<void>;
};

const tabs: MasterTab[] = ["Peserta Didik", "Pamong/Tutor", "Rombel", "Mata Pelajaran", "Penugasan", "Periode"];

function PersonCell({ name, detail }: { name: string; detail: string }) {
  return (
    <div className="flex min-w-[210px] items-center gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-app-blue/10 text-[11px] font-bold text-app-blue">
        {name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
      </span>
      <div>
        <strong className="block text-app-ink">{name}</strong>
        <small className="mt-1 block text-[11px] text-app-muted">{detail}</small>
      </div>
    </div>
  );
}

export default function MasterView({
  academicYear,
  semester,
  masterTab,
  search,
  filteredStudents,
  filteredStaff,
  filteredGroups,
  filteredSubjects,
  filteredAssignments,
  staff,
  classGroups,
  subjects,
  assignments,
  assignmentScopeCounts,
  periods,
  currentUserId,
  onTabChange,
  onSearchChange,
  onAdd,
  onLogout,
  onImportCsv,
  onEdit,
  onDelete,
  onResetStaffPassword,
  onStaffStatusChange,
  onHomeroomChange,
  onTeachingAssignmentChange,
  onSetActivePeriod,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const downloadStudentTemplate = () => {
    const lines = [
      "NISN,Nama,Program,Kelas,Jenis Kelamin,Agama",
      "3191234567,Fajrin,Paket A,VI,L,Islam",
      "3191234568,Nurlin,Paket A,VI,P,Kristen",
    ];
    const blob = new Blob([`${lines.join("\n")}\n`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "template-impor-peserta-didik.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };
  const filteredPeriods = periods.filter((period) =>
    `${period.label} ${period.academicYear} semester ${period.semester}`.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const count = masterTab === "Peserta Didik"
    ? filteredStudents.length
    : masterTab === "Pamong/Tutor"
      ? filteredStaff.length
      : masterTab === "Rombel"
        ? filteredGroups.length
        : masterTab === "Mata Pelajaran"
          ? filteredSubjects.length
          : masterTab === "Periode"
            ? filteredPeriods.length
            : filteredAssignments.length;

  const addLabel = masterTab === "Peserta Didik"
    ? "peserta"
    : masterTab === "Pamong/Tutor"
      ? "PTK"
      : masterTab === "Rombel"
        ? "rombel"
        : masterTab === "Mata Pelajaran"
          ? "mapel"
          : masterTab === "Periode"
            ? "periode"
            : "penugasan";

  const emptyAction = search ? (
    <Button onClick={() => onSearchChange("")}>Tampilkan semua data</Button>
  ) : masterTab === "Peserta Didik" ? (
    <div className="flex flex-wrap justify-center gap-2">
      <Button variant="primary" onClick={onAdd}><Plus size={16} /> Tambah peserta</Button>
      <Button onClick={() => fileInputRef.current?.click()}><Upload size={16} /> Impor CSV</Button>
    </div>
  ) : (
    <Button variant="primary" onClick={onAdd}><Plus size={16} /> Tambah {addLabel}</Button>
  );

  return (
    <Stack>
      <PageHeader
        eyebrow="PENGELOLAAN OLEH ADMIN"
        title="Data master satuan pendidikan"
        description={`Setiap tabel hanya menampilkan data Tahun Pelajaran ${academicYear}, Semester ${semester}.`}
        actions={(
          <>
            {masterTab === "Peserta Didik" ? (
              <Button onClick={() => fileInputRef.current?.click()}><Upload size={17} /> Impor CSV</Button>
            ) : null}
            <Button variant="primary" onClick={onAdd}><Plus size={17} /> Tambah {addLabel}</Button>
          </>
        )}
      />

      <Notice icon={<CalendarDays size={18} />} tone="gold" title={`Periode data: ${academicYear} - Semester ${semester} (${semester === 1 ? "Ganjil" : "Genap"})`}>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span>Perubahan wali kelas, pengampu, peserta didik, nilai, dan kehadiran tidak memengaruhi periode lain.</span>
          <button className="inline-flex shrink-0 items-center gap-1 font-semibold text-app-blue hover:text-app-ink" onClick={() => void onLogout()}>Keluar & ganti periode <ChevronRight size={15} /></button>
        </div>
      </Notice>

      <input ref={fileInputRef} type="file" accept=".csv,text/csv" onChange={onImportCsv} hidden />

      <Card className="overflow-hidden">
        <div className="flex gap-1 overflow-x-auto border-b border-app-border px-4 pt-3">
          {tabs.map((tab) => (
            <button
              className={cn(
                "relative shrink-0 px-3 py-3 text-[12px] font-semibold text-app-muted transition hover:text-app-ink",
                masterTab === tab && "text-app-blue after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-app-accent",
              )}
              key={tab}
              onClick={() => onTabChange(tab)}
            >
              {tab}
            </button>
          ))}
        </div>

        <Toolbar>
          <SearchInput
            value={search}
            onChange={onSearchChange}
            placeholder={`Cari ${masterTab.toLowerCase()}...`}
            className="w-full sm:max-w-sm"
          />
          <div className="flex items-center gap-2">
            <Badge variant="neutral">{count} data</Badge>
            <Button variant="ghost" size="icon" onClick={() => onSearchChange("")} aria-label="Bersihkan pencarian"><RefreshCw size={17} /></Button>
          </div>
        </Toolbar>

        {masterTab === "Peserta Didik" ? (
          filteredStudents.length ? (
            <TableShell>
              <DataTable stickyLastColumn>
                <thead><tr><th>Nama / NISN</th><th>Program</th><th>Kelas</th><th>Fase</th><th>JK</th><th>Agama</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody>
                  {filteredStudents.map((student) => (
                    <tr key={student.id}>
                      <td><PersonCell name={student.name} detail={student.nisn} /></td>
                      <td><ProgramPill program={student.program} /></td>
                      <td>{student.className}</td>
                      <td><Badge variant="blue">Fase {student.phase}</Badge></td>
                      <td>{student.gender}</td>
                      <td>{student.religion || "Islam"}</td>
                      <td><StatusBadge status={student.status} /></td>
                      <td>
                        <div className="flex items-center gap-1">
                          <Button size="icon" variant="ghost" aria-label={`Edit ${student.name}`} onClick={() => onEdit("student", { id: student.id, nisn: student.nisn, name: student.name, program: student.program, className: student.className, phase: student.phase, gender: student.gender, religion: student.religion || "Islam", status: student.status, sick: student.sick, permit: student.permit, absent: student.absent, note: student.note, extracurricularText: (student.extracurricular ?? []).map((activity) => activity.name).join(", "), cocurricularDescription: student.cocurricularDescription ?? "" })}><PencilLine size={16} /></Button>
                          <Button size="icon" variant="danger" aria-label={`Hapus ${student.name}`} onClick={() => void onDelete("student", student.id, student.name)}><Trash2 size={15} /></Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </TableShell>
          ) : <EmptyState title="Data peserta tidak ditemukan" description="Belum ada peserta didik atau tidak ada data yang sesuai pencarian." action={emptyAction} className="m-5" />
        ) : null}

        {masterTab === "Pamong/Tutor" ? (
          filteredStaff.length ? (
            <StaffMasterTable
              staff={filteredStaff}
              currentUserId={currentUserId}
              onEdit={(item) => onEdit("staff", { id: item.id, name: item.name, nip: item.nip, birthYear: item.birthYear, position: item.position, role: item.role })}
              onResetPassword={(item) => void onResetStaffPassword(item)}
              onDelete={(item) => void onDelete("staff", item.id, item.name)}
              onStatusChange={(userId, isActive) => void onStaffStatusChange(userId, isActive)}
            />
          ) : <EmptyState title="Data PTK tidak ditemukan" description="Belum ada PTK atau tidak ada data yang sesuai pencarian." action={emptyAction} className="m-5" />
        ) : null}

        {masterTab === "Rombel" ? (
          filteredGroups.length ? (
            <TableShell>
              <DataTable stickyLastColumn className="min-w-[980px]">
                <thead><tr><th>Kode Rombel</th><th>Program</th><th>Tingkat / Kelompok</th><th>Fase</th><th>Wali Kelas Periode Aktif</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody>
                  {filteredGroups.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.code}</strong></td>
                      <td><ProgramPill program={item.program} /></td>
                      <td>{item.className}</td>
                      <td><Badge variant="blue">Fase {item.phase}</Badge></td>
                      <td>
                        <SelectInput aria-label={`Wali kelas ${item.code}`} value={item.homeroomUserId ?? ""} onChange={(event) => void onHomeroomChange(item.id, Number(event.target.value))} wrapperClassName="min-w-[230px]">
                          <option value="" disabled>Belum ditetapkan</option>
                          {staff.filter((person) => person.isActive || person.id === item.homeroomUserId).map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}
                        </SelectInput>
                      </td>
                      <td><StatusBadge status={item.isActive ? "Aktif" : "Tidak aktif"} /></td>
                      <td><div className="flex items-center gap-1"><Button size="icon" variant="ghost" aria-label={`Edit ${item.code}`} onClick={() => onEdit("classGroup", { id: item.id, code: item.code, program: item.program, className: item.className, phase: item.phase, isActive: item.isActive })}><PencilLine size={16} /></Button><Button size="icon" variant="danger" aria-label={`Hapus ${item.code}`} onClick={() => void onDelete("classGroup", item.id, `rombel ${item.code}`)}><Trash2 size={15} /></Button></div></td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </TableShell>
          ) : <EmptyState title="Data rombel tidak ditemukan" description="Belum ada rombel atau tidak ada data yang sesuai pencarian." action={emptyAction} className="m-5" />
        ) : null}

        {masterTab === "Mata Pelajaran" ? (
          filteredSubjects.length ? (
            <TableShell>
              <DataTable stickyLastColumn>
                <thead><tr><th>Kode</th><th>Mata Pelajaran / Muatan</th><th>Program</th><th>Fase</th><th>Kelompok</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody>
                  {filteredSubjects.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.code}</strong></td>
                      <td><strong>{item.name}</strong>{item.code === "C-SEJMIN" || item.code === "C-SEJIND" ? <small className="mt-1 block text-[11px] text-app-muted">{isSejarahPeminatanYear(academicYear) ? `Tampil sebagai ${item.code === "C-SEJIND" ? "Sejarah Indonesia" : "Sejarah Peminatan"} pada ${academicYear}` : item.code === "C-SEJMIN" ? "Kelas X tampil sebagai Sejarah Wajib" : null}</small> : null}</td>
                      <td><ProgramPill program={item.program} /></td>
                      <td><Badge variant="blue">Fase {item.phase}</Badge></td>
                      <td>{item.groupName}</td>
                      <td><StatusBadge status={item.isActive ? "Aktif" : "Tidak aktif"} /></td>
                      <td><div className="flex items-center gap-1"><Button size="icon" variant="ghost" aria-label={`Edit ${item.name}`} onClick={() => onEdit("subject", { id: item.id, code: item.code, name: item.name, program: item.program, phase: item.phase, groupName: item.groupName, isActive: item.isActive })}><PencilLine size={16} /></Button><Button size="icon" variant="danger" aria-label={`Hapus ${item.name}`} onClick={() => void onDelete("subject", item.id, item.name)}><Trash2 size={15} /></Button></div></td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </TableShell>
          ) : <EmptyState title="Data mata pelajaran tidak ditemukan" description="Belum ada mata pelajaran atau tidak ada data yang sesuai pencarian." action={emptyAction} className="m-5" />
        ) : null}

        {masterTab === "Penugasan" ? (
          filteredAssignments.length ? (
            <TableShell>
              <DataTable stickyLastColumn className="min-w-[1040px]">
                <thead><tr><th>Pengampu Periode Aktif</th><th>Mata Pelajaran</th><th>Program</th><th>Kelas / Kelompok</th><th>Periode</th><th>Keterangan</th><th>Aksi</th></tr></thead>
                <tbody>
                  {filteredAssignments.map((item) => {
                    const shared = assignmentScopeCounts[`${item.subjectCode}|${item.className}`] > 1;
                    return (
                      <tr key={item.id}>
                        <td>
                          <SelectInput aria-label={`Pengampu ${item.subject} ${item.className}`} value={item.teacherId} onChange={(event) => void onTeachingAssignmentChange(item.id, Number(event.target.value))} wrapperClassName="min-w-[230px]">
                            {staff.filter((person) => person.isActive || person.id === item.teacherId).map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}
                          </SelectInput>
                        </td>
                        <td>{subjectDisplayName(item.subjectCode, item.subject, item.className, item.academicYear)}</td>
                        <td><ProgramPill program={item.program} /></td>
                        <td>{item.className}</td>
                        <td>{item.academicYear} - S{item.semester}</td>
                        <td><StatusBadge status={shared ? "Dua pengampu" : "Aktif"} /></td>
                        <td><div className="flex items-center gap-1"><Button size="icon" variant="ghost" aria-label={`Edit penugasan ${item.subject}`} onClick={() => onEdit("assignment", { id: item.id, userId: item.teacherId, subjectId: item.subjectId, className: item.className })}><PencilLine size={16} /></Button><Button size="icon" variant="danger" aria-label={`Hapus penugasan ${item.subject}`} onClick={() => void onDelete("assignment", item.id, `penugasan ${item.subject} ${item.className}`)}><Trash2 size={15} /></Button></div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </DataTable>
            </TableShell>
          ) : <EmptyState title="Data penugasan tidak ditemukan" description="Belum ada penugasan atau tidak ada data yang sesuai pencarian." action={emptyAction} className="m-5" />
        ) : null}

        {masterTab === "Periode" ? (
          filteredPeriods.length ? (
            <TableShell>
              <DataTable stickyLastColumn>
                <thead><tr><th>Tahun Ajaran</th><th>Semester</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody>
                  {filteredPeriods.map((period) => (
                    <tr key={period.periodId}>
                      <td><strong>{period.academicYear}</strong></td>
                      <td>Semester {period.semester} ({period.semester === 1 ? "Ganjil" : "Genap"})</td>
                      <td><StatusBadge status={period.isActive ? "Aktif" : "Tidak aktif"} /></td>
                      <td>
                        {period.isActive ? (
                          <span className="text-[12px] text-app-muted">Periode bawaan login</span>
                        ) : (
                          <Button size="sm" variant="ghost" onClick={() => void onSetActivePeriod(period)}>Jadikan aktif</Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </TableShell>
          ) : <EmptyState title="Data periode tidak ditemukan" description="Belum ada periode atau tidak ada data yang sesuai pencarian." action={emptyAction} className="m-5" />
        ) : null}
      </Card>

      {masterTab === "Peserta Didik" ? (
        <Notice icon={<FileSpreadsheet size={20} />} title={`Format impor peserta didik untuk ${academicYear} - Semester ${semester}`}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>Kolom: NISN, Nama, Program, Kelas, Jenis Kelamin, Agama (opsional; kosong berarti Islam). Kelas memakai angka Romawi sesuai program. Pemisah koma atau titik koma didukung.</span>
            <Button size="sm" variant="ghost" onClick={downloadStudentTemplate}><Download size={16} /> Unduh template</Button>
          </div>
        </Notice>
      ) : masterTab === "Periode" ? (
        <Notice icon={<CalendarDays size={20} />} title="Periode aktif adalah bawaan login">
          Periode aktif menjadi pilihan awal saat pamong/tutor dan wali kelas login, dan periode kerja awal administrator. Menambah periode baru tidak mengubah periode aktif; gunakan tombol &ldquo;Jadikan aktif&rdquo; bila tahun ajaran berganti. Data tiap periode terpisah dan tidak saling memengaruhi.
        </Notice>
      ) : (
        <Notice icon={<ShieldCheck size={20} />} title="Data master terpisah menurut periode">
          Periode ini memuat {staff.length} PTK, {classGroups.length} rombel, {subjects.length} mata pelajaran atau muatan, dan {assignments.length} penugasan. Wali kelas dan pengampu dapat diubah tanpa mengubah data tahun sebelumnya.
        </Notice>
      )}
    </Stack>
  );
}




