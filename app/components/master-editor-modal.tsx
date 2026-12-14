"use client";

import { Check, X } from "lucide-react";
import { DialogFrame } from "./ui/dialog";
import { Button, Card } from "./ui/primitives";
import { Field, SelectInput, TextArea, TextInput } from "./ui/controls";
import type { StaffRecord } from "./staff-master-table";

export type MasterEditorKind = "student" | "staff" | "classGroup" | "subject" | "assignment";
export type MasterEditorState = {
  kind: MasterEditorKind;
  data: Record<string, string | number | boolean | undefined>;
};

type SubjectOption = {
  id: number;
  code: string;
  name: string;
  program: string;
  isActive: boolean;
};

type ClassGroupOption = {
  className: string;
  program: string;
};

type Props = {
  editor: MasterEditorState | null;
  academicYear: string;
  semester: number;
  saving: boolean;
  staff: Array<Pick<StaffRecord, "id" | "name" | "isActive">>;
  subjects: SubjectOption[];
  classGroups: ClassGroupOption[];
  onClose: () => void;
  onFieldChange: (field: string, value: string | number | boolean) => void;
  onSave: () => void | Promise<void>;
};

export default function MasterEditorModal({
  editor,
  academicYear,
  semester,
  saving,
  staff,
  subjects,
  classGroups,
  onClose,
  onFieldChange,
  onSave,
}: Props) {
  if (!editor) return null;

  const data = editor.data;
  const value = (field: string) => String(data[field] ?? "");
  const title = `${data.id ? "Edit" : "Tambah"} ${editor.kind === "student" ? "Peserta Didik" : editor.kind === "staff" ? "Pamong / Tutor" : editor.kind === "classGroup" ? "Rombel" : editor.kind === "subject" ? "Mata Pelajaran" : "Penugasan"}`;
  const selectedAssignmentSubject = subjects.find((item) => item.id === Number(data.subjectId));
  const assignmentClasses = Array.from(
    new Set(
      classGroups
        .filter((item) => !selectedAssignmentSubject || item.program === selectedAssignmentSubject.program)
        .map((item) => item.className),
    ),
  );
  // Fase mata pelajaran mengikuti program: Paket A fase A-C, Paket B fase D,
  // Paket C fase E, F, atau E-F. Nilai tersimpan di luar opsi (data lama)
  // tetap ditampilkan sebagai pilihan agar tidak hilang diam-diam saat edit.
  const subjectPhaseOptionsFor = (program: string) =>
    program === "Paket A" ? ["A-C"] : program === "Paket B" ? ["D"] : ["E", "F", "E-F"];
  const subjectPhaseOptions = subjectPhaseOptionsFor(value("program"));
  const subjectPhaseValue = value("phase");
  const subjectPhaseChoices =
    !subjectPhaseValue || subjectPhaseOptions.includes(subjectPhaseValue)
      ? subjectPhaseOptions
      : [...subjectPhaseOptions, subjectPhaseValue];

  return (
    <DialogFrame
      open={Boolean(editor)}
      onClose={onClose}
      ariaLabelledBy="master-editor-title"
      className="w-[min(94vw,672px)]"
    >
      <Card className="max-h-[90vh] w-full overflow-hidden shadow-2xl" aria-busy={saving}>
        <header className="flex items-start justify-between gap-4 border-b border-app-border px-5 py-4 md:px-6">
          <div>
            <span className="text-[11px] font-bold tracking-[0.12em] text-app-blue">DATA MASTER - {academicYear} - S{semester}</span>
            <h3 id="master-editor-title" className="mt-1 font-serif text-xl font-semibold tracking-[-0.03em] text-app-ink">{title}</h3>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Tutup"><X size={18} /></Button>
        </header>

        <div className="grid max-h-[calc(90vh-150px)] gap-4 overflow-y-auto p-5 md:grid-cols-2 md:p-6">
          {editor.kind === "student" ? (
            <>
              <Field label="NISN"><TextInput value={value("nisn")} onChange={(event) => onFieldChange("nisn", event.target.value)} /></Field>
              <Field label="Nama lengkap"><TextInput value={value("name")} onChange={(event) => onFieldChange("name", event.target.value)} /></Field>
              <Field label="Program"><SelectInput value={value("program")} onChange={(event) => onFieldChange("program", event.target.value)}><option>Paket A</option><option>Paket B</option><option>Paket C</option></SelectInput></Field>
              <Field label="Kelas / kelompok"><TextInput value={value("className")} onChange={(event) => onFieldChange("className", event.target.value)} placeholder="Contoh: VIII" /></Field>
              <Field label="Fase"><SelectInput value={value("phase")} onChange={(event) => onFieldChange("phase", event.target.value)}>{["A", "B", "C", "D", "E", "F"].map((item) => <option key={item}>{item}</option>)}</SelectInput></Field>
              <Field label="Jenis kelamin"><SelectInput value={value("gender")} onChange={(event) => onFieldChange("gender", event.target.value)}><option value="L">Laki-laki</option><option value="P">Perempuan</option></SelectInput></Field>
              <Field label="Status"><SelectInput value={value("status")} onChange={(event) => onFieldChange("status", event.target.value)}><option>Aktif</option><option>Perlu dilengkapi</option></SelectInput></Field>
              <Field label="Ekstrakurikuler"><TextInput value={value("extracurricularText")} onChange={(event) => onFieldChange("extracurricularText", event.target.value)} placeholder="Contoh: Pramuka, Sepak Bola" /></Field>
              <div className="text-[11.5px] leading-5 text-app-muted">Pisahkan beberapa kegiatan dengan koma. Kegiatan tampil pada bagian C rapor.</div>
              <Field label="Deskripsi capaian kokurikuler" className="md:col-span-2"><TextArea value={value("cocurricularDescription")} onChange={(event) => onFieldChange("cocurricularDescription", event.target.value)} placeholder="Deskripsi capaian kokurikuler untuk bagian B rapor. Kosongkan bila belum ada." /></Field>
            </>
          ) : null}

          {editor.kind === "staff" ? (
            <>
              <Field label="Nama lengkap dan gelar"><TextInput value={value("name")} onChange={(event) => onFieldChange("name", event.target.value)} /></Field>
              <Field label="NIP (opsional)"><TextInput value={value("nip")} onChange={(event) => onFieldChange("nip", event.target.value)} /></Field>
              <Field label="Tahun lahir (opsional)"><TextInput inputMode="numeric" maxLength={4} value={value("birthYear")} onChange={(event) => onFieldChange("birthYear", event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="Contoh: 1990" /></Field>
              <Field label="Jabatan / tugas"><TextInput value={value("position")} onChange={(event) => onFieldChange("position", event.target.value)} /></Field>
              <Field label="Peran dasar sistem" className="md:col-span-2"><SelectInput value={value("role")} onChange={(event) => onFieldChange("role", event.target.value)}><option value="teacher">Pamong / Tutor</option><option value="homeroom">Pamong / Tutor + Wali Kelas</option><option value="admin">Administrator</option></SelectInput></Field>
              <div className="rounded-xl border border-app-blue/15 bg-app-blue/5 px-4 py-3 text-[11.5px] leading-5 text-app-muted md:col-span-2">Login memakai nama lengkap. Akun baru mendapat password awal 1234 dan wajib menggantinya saat login pertama.</div>
            </>
          ) : null}

          {editor.kind === "classGroup" ? (
            <>
              <Field label="Kode rombel"><TextInput value={value("code")} onChange={(event) => onFieldChange("code", event.target.value.toUpperCase())} placeholder="Contoh: PB-VIII" /></Field>
              <Field label="Program"><SelectInput value={value("program")} onChange={(event) => onFieldChange("program", event.target.value)}><option>Paket A</option><option>Paket B</option><option>Paket C</option></SelectInput></Field>
              <Field label="Tingkat / kelompok"><TextInput value={value("className")} onChange={(event) => onFieldChange("className", event.target.value)} placeholder="Contoh: VIII" /></Field>
              <Field label="Fase"><TextInput value={value("phase")} onChange={(event) => onFieldChange("phase", event.target.value)} placeholder="Contoh: D" /></Field>
              <Field label="Status periode"><SelectInput value={data.isActive === false ? "false" : "true"} onChange={(event) => onFieldChange("isActive", event.target.value === "true")}><option value="true">Aktif</option><option value="false">Tidak aktif</option></SelectInput></Field>
            </>
          ) : null}

          {editor.kind === "subject" ? (
            <>
              <Field label="Kode mapel"><TextInput value={value("code")} onChange={(event) => onFieldChange("code", event.target.value.toUpperCase())} placeholder="Contoh: B-IPA" /></Field>
              <Field label="Nama mata pelajaran / muatan"><TextInput value={value("name")} onChange={(event) => onFieldChange("name", event.target.value)} /></Field>
              <Field label="Program"><SelectInput value={value("program")} onChange={(event) => {
                const program = event.target.value;
                onFieldChange("program", program);
                const options = subjectPhaseOptionsFor(program);
                if (!options.includes(value("phase"))) {
                  onFieldChange("phase", program === "Paket C" ? "E-F" : options[0]);
                }
              }}><option>Paket A</option><option>Paket B</option><option>Paket C</option></SelectInput></Field>
              <Field label="Fase"><SelectInput value={subjectPhaseValue} onChange={(event) => onFieldChange("phase", event.target.value)}>{subjectPhaseChoices.map((item) => <option key={item}>{item}</option>)}</SelectInput></Field>
              <Field label="Kelompok"><SelectInput value={value("groupName")} onChange={(event) => onFieldChange("groupName", event.target.value)}><option>Umum</option><option>Peminatan</option><option>Muatan Khusus</option><option>Pemberdayaan dan Keterampilan</option></SelectInput></Field>
              <Field label="Status periode"><SelectInput value={data.isActive === false ? "false" : "true"} onChange={(event) => onFieldChange("isActive", event.target.value === "true")}><option value="true">Aktif</option><option value="false">Tidak aktif</option></SelectInput></Field>
              <div className="text-[11.5px] leading-5 text-app-muted md:col-span-2">Kelas tidak dipilih di sini: mata pelajaran melekat ke program dan fase. Kelas ditentukan lewat penugasan guru dan ATP.</div>
            </>
          ) : null}

          {editor.kind === "assignment" ? (
            <>
              <Field label="Pengampu">
                <SelectInput value={value("userId")} onChange={(event) => onFieldChange("userId", Number(event.target.value))}>
                  {staff.filter((item) => item.isActive).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
                </SelectInput>
              </Field>
              <Field label="Mata pelajaran">
                <SelectInput value={value("subjectId")} onChange={(event) => {
                  const id = Number(event.target.value);
                  onFieldChange("subjectId", id);
                  const nextSubject = subjects.find((item) => item.id === id);
                  const nextClass = classGroups.find((item) => item.program === nextSubject?.program)?.className;
                  if (nextClass) onFieldChange("className", nextClass);
                }}>
                  {subjects.filter((item) => item.isActive).map((item) => <option value={item.id} key={item.id}>{item.code} - {item.name}</option>)}
                </SelectInput>
              </Field>
              <Field label="Kelas / kelompok" className="md:col-span-2">
                <SelectInput value={value("className")} onChange={(event) => onFieldChange("className", event.target.value)}>
                  {assignmentClasses.map((item) => <option key={item}>{item}</option>)}
                </SelectInput>
              </Field>
            </>
          ) : null}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-app-border px-5 py-4 md:px-6">
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" onClick={() => void onSave()} disabled={saving} aria-busy={saving}><Check size={16} /> {saving ? "Menyimpan..." : "Simpan data"}</Button>
        </footer>
      </Card>
    </DialogFrame>
  );
}

