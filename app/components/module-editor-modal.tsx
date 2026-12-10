"use client";

import { Check, X } from "lucide-react";
import { DialogFrame } from "./ui/dialog";
import { Button, Card } from "./ui/primitives";
import { Field, TextInput } from "./ui/controls";

// Editor Bab / Unit ATP yang berdiri sendiri (tambah atau edit judul).
// Dipakai dari Bank TP di Kurikulum & CP; lingkup mapel / fase / kelas /
// semester diambil dari tampilan yang sedang dibuka.
export type ModuleEditorState = {
  moduleId?: string;
  title: string;
};

type Props = {
  editor: ModuleEditorState | null;
  academicYear: string;
  semester: number;
  subjectName: string;
  phase: string;
  grade: string;
  semesterLabel: "Ganjil" | "Genap";
  saving: boolean;
  onClose: () => void;
  onFieldChange: (field: string, value: string | number) => void;
  onSave: () => void | Promise<void>;
};

export default function ModuleEditorModal({
  editor,
  academicYear,
  semester,
  subjectName,
  phase,
  grade,
  semesterLabel,
  saving,
  onClose,
  onFieldChange,
  onSave,
}: Props) {
  if (!editor) return null;

  const title = `${editor.moduleId ? "Edit" : "Tambah"} Bab / Unit ATP`;

  return (
    <DialogFrame
      open={Boolean(editor)}
      onClose={onClose}
      ariaLabelledBy="module-editor-title"
      className="w-[min(94vw,560px)]"
    >
      <Card className="max-h-[90vh] w-full overflow-hidden shadow-2xl" aria-busy={saving}>
        <header className="flex items-start justify-between gap-4 border-b border-app-border px-5 py-4 md:px-6">
          <div>
            <span className="text-[11px] font-bold tracking-[0.12em] text-app-blue">KURIKULUM - {academicYear} - S{semester}</span>
            <h3 id="module-editor-title" className="mt-1 font-serif text-xl font-semibold tracking-[-0.03em] text-app-ink">{title}</h3>
            <span className="mt-1 block text-[11.5px] text-app-muted">{subjectName} - Fase {phase} - Kelas {grade} - {semesterLabel}</span>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Tutup"><X size={18} /></Button>
        </header>

        <div className="grid gap-4 p-5 md:p-6">
          <Field label="Nama Bab / Unit ATP">
            <TextInput
              value={editor.title}
              onChange={(event) => onFieldChange("title", event.target.value)}
              placeholder="Contoh: Fotosintesis dan respirasi"
            />
          </Field>
          <p className="text-[11.5px] leading-5 text-app-muted">
            {editor.moduleId
              ? "Judul bab berubah di Bank TP, Input Nilai, dan rapor. Isi TP di dalam bab ini tidak berubah."
              : "Bab baru langsung tampil di Bank TP dan bisa langsung diisi TP. Nama bab tidak boleh sama dengan bab lain pada mata pelajaran, fase, kelas, dan semester ini."}
          </p>
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-app-border px-5 py-4 md:px-6">
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" onClick={() => void onSave()} disabled={saving} aria-busy={saving}><Check size={16} /> {saving ? "Menyimpan..." : "Simpan data"}</Button>
        </footer>
      </Card>
    </DialogFrame>
  );
}
