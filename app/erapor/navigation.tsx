import {
  BookOpenCheck,
  BookOpenText,
  CalendarDays,
  ClipboardCheck,
  Database,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  ListChecks,
  Settings,
} from "lucide-react";
import type { ReactNode } from "react";
import type { ViewId } from "./types";

export const navSections: { label: string; items: { id: ViewId; label: string; icon: ReactNode }[] }[] = [
  {
    label: "UTAMA",
    items: [
      { id: "dashboard", label: "Ringkasan", icon: <LayoutDashboard size={18} /> },
      { id: "master", label: "Data Master", icon: <Database size={18} /> },
      { id: "curriculum", label: "Kurikulum & CP", icon: <BookOpenCheck size={18} /> },
    ],
  },
  {
    label: "PENILAIAN",
    items: [
      { id: "grades", label: "Input Nilai", icon: <FileSpreadsheet size={18} /> },
      { id: "finalScores", label: "Nilai Akhir", icon: <ListChecks size={18} /> },
      { id: "homeroom", label: "Rekap Wali Kelas", icon: <ClipboardCheck size={18} /> },
      { id: "attendance", label: "Catatan & Kehadiran", icon: <CalendarDays size={18} /> },
    ],
  },
  {
    label: "PELAPORAN",
    items: [
      { id: "ledger", label: "Ledger", icon: <BookOpenText size={18} /> },
      { id: "reports", label: "Rapor & PDF", icon: <FileText size={18} /> },
      { id: "settings", label: "Pengaturan", icon: <Settings size={18} /> },
    ],
  },
];

export function titleForView(view: ViewId) {
  const item = navSections.flatMap((section) => section.items).find((nav) => nav.id === view);
  return item?.label ?? "E-Rapor";
}
