import { Badge } from "../components/ui/primitives";
import type { Program } from "./types";

export function StatusBadge({ status }: { status: string }) {
  const variant = status === "Lengkap"
    || status === "Siap"
    || status === "Aktif"
    || status === "Sudah diganti"
    || status === "Dibuka"
      ? "success"
      : status === "Belum mulai"
        || status === "Perlu dilengkapi"
        || status === "Dikunci"
          ? "danger"
          : status === "ATP belum tersedia"
            ? "neutral"
            : "warning";

  return <Badge variant={variant}>{status}</Badge>;
}

export function ProgramPill({ program }: { program: Program }) {
  const className = program === "Paket A"
    ? "border-app-accent/40 bg-app-accent/15 text-app-ink"
    : program === "Paket B"
      ? "border-app-blue/20 bg-app-blue/10 text-app-blue"
      : "border-app-navy/20 bg-app-navy/10 text-app-navy";

  return (
    <Badge variant="neutral" className={className}>
      {program}
    </Badge>
  );
}
