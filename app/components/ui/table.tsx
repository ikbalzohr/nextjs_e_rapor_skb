import type {
  HTMLAttributes,
  ReactNode,
  TableHTMLAttributes,
} from "react";
import { cn } from "./primitives";

export function TableShell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      {children}
    </div>
  );
}

type DataTableProps = TableHTMLAttributes<HTMLTableElement> & {
  stickyLastColumn?: boolean;
};

export function DataTable({
  className,
  stickyLastColumn = false,
  ...props
}: DataTableProps) {
  return (
    <table
      className={cn(
        "w-full min-w-[760px] border-collapse text-left",
        "[&_thead_tr]:border-b [&_thead_tr]:border-app-border [&_thead_tr]:bg-app-surface-muted/70",
        "[&_th]:px-4 [&_th]:py-3 [&_th]:text-[11px] [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-[0.06em] [&_th]:text-app-muted",
        "[&_td]:border-b [&_td]:border-app-border [&_td]:px-4 [&_td]:py-3.5 [&_td]:text-[12.5px] [&_td]:leading-5 [&_td]:text-app-muted",
        "[&_tbody_tr]:transition [&_tbody_tr:hover]:bg-app-accent-soft/40",
        "[&_td_strong]:text-app-ink",
        stickyLastColumn && "max-sm:[&_th:last-child]:sticky max-sm:[&_th:last-child]:right-0 max-sm:[&_th:last-child]:z-20 max-sm:[&_th:last-child]:bg-app-surface-muted max-sm:[&_th:last-child]:shadow-[-12px_0_18px_rgba(0,8,20,.06)] max-sm:[&_td:last-child]:sticky max-sm:[&_td:last-child]:right-0 max-sm:[&_td:last-child]:z-10 max-sm:[&_td:last-child]:bg-white max-sm:[&_td:last-child]:shadow-[-12px_0_18px_rgba(0,8,20,.06)]",
        className,
      )}
      {...props}
    />
  );
}

export function Toolbar({ children, className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 border-b border-app-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
