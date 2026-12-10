"use client";

import { Check, X } from "lucide-react";
import { DialogFrame } from "./ui/dialog";
import { Button, Card } from "./ui/primitives";
import { Field, SelectInput, TextArea, TextInput } from "./ui/controls";

// Nilai khusus pada pemilih Bab: membuat Bab / Unit ATP baru dari form ini.
export const NEW_MODULE_VALUE = "__new__";

export type TpEditorState = {
  id?: string;
  moduleId: string;
  code: string;
  description: string;
  jp: number;
  // Judul Bab / Unit ATP baru; hanya dipakai bila moduleId bernilai
  // NEW_MODULE_VALUE.
  newModuleTitle?: string;
};

export type TpModuleOption = {
  moduleId: string;
  moduleOrder: number;
  moduleTitle: string;
  subject: string;
};

type Props = {
  editor: TpEditorState | null;
  academicYear: string;
  semester: number;
  saving: boolean;
  modules: TpModuleOption[];
  onClose: () => void;
  onFieldChange: (field: string, value: string | number) => void;
  onSave: () => void | Promise<void>;
};

export default function TpEditorModal({
  editor,
  academicYear,
  semester,
  saving,
  modules,
  onClose,
  onFieldChange,
  onSave,
}: Props) {
  if (!editor) return null;

  const title = `${editor.id ? "Edit" : "Tambah"} Tujuan Pembelajaran`;
  const selectedModule = modules.find((item) => item.moduleId === editor.moduleId);

  return (
    <DialogFrame
      open={Boolean(editor)}
      onClose={onClose}
      ariaLabelledBy="tp-editor-title"
      className="w-[min(94vw,672px)]"
    >
      <Card className="max-h-[90vh] w-full overflow-hidden shadow-2xl" aria-busy={saving}>
        <header className="flex items-start justify-between gap-4 border-b border-app-border px-5 py-4 md:px-6">
          <div>
            <span className="text-[11px] font-bold tracking-[0.12em] text-app-blue">KURIKULUM - {academicYear} - S{semester}</span>
            <h3 id="tp-editor-title" className="mt-1 font-serif text-xl font-semibold tracking-[-0.03em] text-app-ink">{title}</h3>
            {selectedModule ? (
              <span className="mt-1 block text-[11.5px] text-app-muted">{selectedModule.moduleOrder}. {selectedModule.moduleTitle} - {selectedModule.subject}</span>
            ) : editor.moduleId === NEW_MODULE_VALUE && modules.length ? (
              <span className="mt-1 block text-[11.5px] text-app-muted">ATP baru - {modules[0].subject}</span>
            ) : null}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Tutup"><X size={18} /></Button>
        </header>

        <div className="grid max-h-[calc(90vh-150px)] gap-4 overflow-y-auto p-5 md:grid-cols-2 md:p-6">
          <Field label="Bab / Unit ATP" className="md:col-span-2">
            <SelectInput
              value={editor.moduleId}
              onChange={(event) => {
                onFieldChange("moduleId", event.target.value);
                if (event.target.value !== NEW_MODULE_VALUE) onFieldChange("newModuleTitle", "");
              }}
            >
              {modules.map((item) => (
                <option value={item.moduleId} key={item.moduleId}>{item.moduleOrder}. {item.moduleTitle}</option>
              ))}
              <option value={NEW_MODULE_VALUE}>+ Tambah ATP baru…</option>
            </SelectInput>
          </Field>
          {editor.moduleId === NEW_MODULE_VALUE ? (
            <Field label="Nama ATP baru" className="md:col-span-2">
              <TextInput
                value={editor.newModuleTitle ?? ""}
                onChange={(event) => onFieldChange("newModuleTitle", event.target.value)}
                placeholder="Contoh: Fotosintesis dan respirasi"
              />
            </Field>
          ) : null}
          <Field label="Kode TP">
            <TextInput
              value={editor.code}
              onChange={(event) => onFieldChange("code", event.target.value)}
              placeholder="Contoh: 1.6"
            />
          </Field>
          <Field label="Alokasi (JP)">
            <TextInput
              type="number"
              inputMode="numeric"
              min="0"
              value={String(editor.jp)}
              onChange={(event) => onFieldChange("jp", Math.max(0, Math.trunc(Number(event.target.value) || 0)))}
              placeholder="Contoh: 5"
            />
          </Field>
          <Field label="Tujuan pembelajaran" className="md:col-span-2">
            <TextArea
              value={editor.description}
              onChange={(event) => onFieldChange("description", event.target.value)}
              placeholder="Tulis tujuan pembelajaran sesuai ATP, tanpa awalan kode TP."
            />
          </Field>
          <div className="text-[11.5px] leading-5 text-app-muted md:col-span-2">Kode TP harus unik dalam bab yang sama. Pilih &quot;+ Tambah ATP baru…&quot; untuk membuat bab baru pada mata pelajaran, fase, kelas, dan semester yang sedang dibuka. TP yang baru langsung tampil di Bank TP dan di kartu TP pada Input Nilai setelah disimpan.</div>
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-app-border px-5 py-4 md:px-6">
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" onClick={() => void onSave()} disabled={saving} aria-busy={saving}><Check size={16} /> {saving ? "Menyimpan..." : "Simpan data"}</Button>
        </footer>
      </Card>
    </DialogFrame>
  );
}
