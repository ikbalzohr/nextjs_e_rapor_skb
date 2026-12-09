"use client";

import { Check, LockKeyhole } from "lucide-react";
import { Button, Card, EmptyState } from "../../components/ui/primitives";
import { SearchInput, SelectInput, TextArea, TextInput } from "../../components/ui/controls";
import { Notice, PageHeader, Stack } from "../../components/ui/surfaces";
import { DataTable, TableShell, Toolbar } from "../../components/ui/table";
import { StatusBadge } from "../status-ui";
import type { Program, Student } from "../types";

type AttendanceKey = "sick" | "permit" | "absent";

type Props = {
  academicYear: string;
  semester: number;
  filteredStudents: Student[];
  search: string;
  program: Program;
  reportLocked: boolean;
  pendingCount: number;
  onSearchChange: (search: string) => void;
  onProgramChange: (program: Program) => void;
  onAttendanceChange: (studentId: number, key: AttendanceKey, value: number) => void;
  onNoteChange: (studentId: number, note: string) => void;
  onSave: () => void | Promise<void>;
};

export default function AttendanceView({
  academicYear,
  semester,
  filteredStudents,
  search,
  program,
  reportLocked,
  pendingCount,
  onSearchChange,
  onProgramChange,
  onAttendanceChange,
  onNoteChange,
  onSave,
}: Props) {
  const visibleStudents = filteredStudents.filter((student) => student.program === program);

  return (
    <Stack>
      <PageHeader
        eyebrow="WALI KELAS"
        title="Kehadiran dan catatan perkembangan"
        description={`Lengkapi data nonmapel untuk ${academicYear} - Semester ${semester}.`}
        actions={(
          <Button variant="primary" onClick={() => void onSave()} disabled={reportLocked || pendingCount === 0}>
            {reportLocked ? <LockKeyhole size={17} /> : <Check size={17} />}
            {reportLocked ? "Periode terkunci" : pendingCount > 0 ? `Simpan perubahan (${pendingCount})` : "Tidak ada perubahan"}
          </Button>
        )}
      />

      {reportLocked ? (
        <Notice icon={<LockKeyhole size={18} />} tone="gold" title="Periode rapor terkunci">
          Kehadiran dan catatan wali kelas dapat dilihat, tetapi tidak dapat diubah.
        </Notice>
      ) : null}

      <Card className="overflow-hidden">
        <Toolbar>
          <SearchInput
            value={search}
            onChange={onSearchChange}
            placeholder="Cari warga belajar..."
            className="w-full sm:max-w-sm"
          />
          <SelectInput
            aria-label="Program"
            value={program}
            onChange={(event) => onProgramChange(event.target.value as Program)}
            wrapperClassName="w-full sm:w-40"
          >
            <option>Paket A</option>
            <option>Paket B</option>
            <option>Paket C</option>
          </SelectInput>
        </Toolbar>

        {!visibleStudents.length ? (
          <EmptyState
            title="Belum ada warga belajar"
            description={`Tidak ada warga belajar ${program} yang sesuai dengan pencarian pada periode aktif.`}
            className="m-5"
          />
        ) : (
          <TableShell>
            <DataTable className="min-w-[980px]">
              <thead>
                <tr>
                  <th>Warga belajar</th>
                  <th>Sakit</th>
                  <th>Izin</th>
                  <th>Tanpa keterangan</th>
                  <th>Catatan wali kelas</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleStudents.map((student) => (
                  <tr key={student.id}>
                    <td>
                      <strong>{student.name}</strong>
                      <small className="mt-1 block text-[11.5px] text-app-muted">
                        {student.className} - Fase {student.phase}
                      </small>
                    </td>
                    {(["sick", "permit", "absent"] as const).map((key) => (
                      <td key={key}>
                        <TextInput
                          aria-label={`${key === "sick" ? "Sakit" : key === "permit" ? "Izin" : "Tanpa keterangan"} ${student.name}`}
                          className="w-20 text-center"
                          type="number"
                          min={0}
                          step={1}
                          value={student[key]}
                          disabled={reportLocked}
                          onChange={(event) => onAttendanceChange(student.id, key, Number(event.target.value))}
                        />
                      </td>
                    ))}
                    <td className="min-w-[320px]">
                      <TextArea
                        aria-label={`Catatan wali kelas ${student.name}`}
                        value={student.note}
                        disabled={reportLocked}
                        onChange={(event) => onNoteChange(student.id, event.target.value)}
                        placeholder="Catatan perkembangan warga belajar..."
                      />
                    </td>
                    <td><StatusBadge status={student.note ? "Lengkap" : "Berjalan"} /></td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </TableShell>
        )}
      </Card>
    </Stack>
  );
}


