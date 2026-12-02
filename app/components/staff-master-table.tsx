"use client";

import { LockKeyhole, PencilLine, Trash2 } from "lucide-react";
import { Button } from "./ui/primitives";
import { SelectInput } from "./ui/controls";
import { DataTable, TableShell } from "./ui/table";
import { StatusBadge } from "../erapor/status-ui";

export type StaffRecord = {
  id: number;
  username: string;
  name: string;
  nip: string;
  birthYear: string;
  position: string;
  role: "admin" | "teacher" | "homeroom";
  isActive: boolean;
  isHomeroom: boolean;
  homeroomAccessOpen: boolean;
  mustChangePassword: boolean;
};

type Props = {
  staff: StaffRecord[];
  currentUserId: number;
  onEdit: (item: StaffRecord) => void;
  onResetPassword: (item: StaffRecord) => void;
  onDelete: (item: StaffRecord) => void;
  onStatusChange: (userId: number, isActive: boolean) => void;
  onHomeroomAccessChange: (item: StaffRecord, open: boolean) => void;
};

export default function StaffMasterTable({
  staff,
  currentUserId,
  onEdit,
  onResetPassword,
  onDelete,
  onStatusChange,
  onHomeroomAccessChange,
}: Props) {
  return (
    <TableShell>
      <DataTable stickyLastColumn className="min-w-[1180px]">
        <thead>
          <tr>
            <th>Nama / NIP</th>
            <th>Status Sandi</th>
            <th>Jabatan / Tugas</th>
            <th>Peran Sistem</th>
            <th>Akses Wali Kelas</th>
            <th>Status pada Periode</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody>
          {staff.map((item) => (
            <tr key={item.id}>
              <td>
                <div className="flex min-w-[230px] items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-app-blue/10 text-[11px] font-bold text-app-blue">
                    {item.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
                  </span>
                  <div>
                    <strong className="block">{item.name}</strong>
                    <small className="mt-1 block text-[11px] text-app-muted">{item.nip || "NIP belum tercantum pada SK"}</small>
                  </div>
                </div>
              </td>
              <td><StatusBadge status={item.mustChangePassword ? "Wajib ganti saat login" : "Sudah diganti"} /></td>
              <td>{item.position}</td>
              <td>{item.role === "admin" ? "Administrator" : item.role === "homeroom" ? "Pamong/Tutor + Wali Kelas" : "Pamong / Tutor"}</td>
              <td>
                <div className="flex min-w-[185px] items-center gap-2">
                  <StatusBadge status={item.isHomeroom ? (item.homeroomAccessOpen ? "Dibuka" : "Dikunci") : "Bukan wali kelas"} />
                  <Button
                    size="sm"
                    variant={item.homeroomAccessOpen ? "secondary" : "ghost"}
                    disabled={!item.isHomeroom}
                    aria-label={`${item.homeroomAccessOpen ? "Kunci" : "Buka"} akses Wali Kelas ${item.name}`}
                    onClick={() => onHomeroomAccessChange(item, !item.homeroomAccessOpen)}
                  >
                    {item.isHomeroom ? (item.homeroomAccessOpen ? "Kunci Akses" : "Buka Akses") : "Tidak ditugaskan"}
                  </Button>
                </div>
              </td>
              <td>
                <SelectInput
                  aria-label={`Status ${item.name}`}
                  value={item.isActive ? "active" : "inactive"}
                  disabled={item.id === currentUserId}
                  onChange={(event) => onStatusChange(item.id, event.target.value === "active")}
                  wrapperClassName="min-w-[180px]"
                >
                  <option value="active">Aktif pada periode ini</option>
                  <option value="inactive">Tidak aktif</option>
                </SelectInput>
              </td>
              <td>
                <div className="flex items-center gap-1">
                  <Button size="icon" variant="ghost" aria-label={`Edit ${item.name}`} onClick={() => onEdit(item)}><PencilLine size={16} /></Button>
                  <Button size="icon" variant="ghost" disabled={item.id === currentUserId} aria-label={`Reset kata sandi ${item.name}`} title="Reset kata sandi menjadi 1234" onClick={() => onResetPassword(item)}><LockKeyhole size={15} /></Button>
                  <Button size="icon" variant="danger" disabled={item.id === currentUserId} aria-label={`Hapus ${item.name}`} onClick={() => onDelete(item)}><Trash2 size={15} /></Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
    </TableShell>
  );
}

