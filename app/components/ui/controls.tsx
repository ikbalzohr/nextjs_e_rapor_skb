"use client";

import { ChevronDown, Search } from "lucide-react";
import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "./primitives";

export const fieldLabelClass =
  "mb-2 block text-[11px] font-semibold tracking-[0.025em] text-app-muted";

export const controlClass =
  "min-h-10 w-full rounded-xl border border-app-border bg-white px-3 text-[13px] text-app-ink outline-none transition placeholder:text-app-muted/65 focus:border-app-gold focus:ring-2 focus:ring-app-accent/25 aria-invalid:border-app-danger aria-invalid:ring-2 aria-invalid:ring-app-danger/15 disabled:cursor-not-allowed disabled:bg-app-surface-muted disabled:text-app-muted";

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className={fieldLabelClass}>{label}</span>
      {children}
      {hint ? <small className="mt-1.5 block text-[11.5px] leading-5 text-app-muted">{hint}</small> : null}
    </label>
  );
}

export function TextInput({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(controlClass, className)} {...props} />;
}

export function TextArea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        controlClass,
        "min-h-24 resize-y py-2.5 leading-5",
        className,
      )}
      {...props}
    />
  );
}

export function SelectInput({
  className,
  wrapperClassName,
  icon,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  wrapperClassName?: string;
  icon?: ReactNode;
}) {
  return (
    <div className={cn("relative min-w-0", wrapperClassName)}>
      <select
        className={cn(
          controlClass,
          "appearance-none pr-9",
          className,
        )}
        {...props}
      />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-app-muted">
        {icon ?? <ChevronDown size={15} />}
      </span>
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Cari...",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "flex min-h-10 min-w-0 items-center gap-2 rounded-xl border border-app-border bg-white px-3 text-app-muted transition focus-within:border-app-gold focus-within:ring-2 focus-within:ring-app-accent/25",
        className,
      )}
    >
      <Search size={16} />
      <input
        className="min-w-0 flex-1 border-0 bg-transparent text-[13px] text-app-ink outline-none placeholder:text-app-muted/65"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
    </label>
  );
}
