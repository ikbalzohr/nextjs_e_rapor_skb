import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./primitives";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        <span className="text-[11px] font-bold tracking-[0.14em] text-app-blue">
          {eyebrow}
        </span>
        <h2 className="mt-1 font-serif text-2xl font-semibold tracking-[-0.035em] text-app-ink md:text-[28px]">
          {title}
        </h2>
        {description ? (
          <p className="mt-2 max-w-3xl text-[13px] leading-6 text-app-muted">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          {actions}
        </div>
      ) : null}
    </section>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  meta,
  className,
}: {
  eyebrow?: string;
  title: string;
  meta?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-b border-app-border px-5 py-4 md:px-6",
        className,
      )}
    >
      <div>
        {eyebrow ? (
          <span className="text-[11px] font-bold tracking-[0.14em] text-app-blue">
            {eyebrow}
          </span>
        ) : null}
        <h3 className="mt-1 font-serif text-lg font-semibold tracking-[-0.025em] text-app-ink">
          {title}
        </h3>
      </div>
      {meta}
    </div>
  );
}

export function Notice({
  icon,
  title,
  children,
  tone = "blue",
  className,
}: {
  icon?: ReactNode;
  title?: string;
  children: ReactNode;
  tone?: "blue" | "gold" | "success" | "danger";
  className?: string;
}) {
  const toneClass = {
    blue: "border-app-blue/15 bg-app-blue/5 text-app-blue",
    gold: "border-app-gold/25 bg-app-accent-soft text-app-navy",
    success: "border-app-success/20 bg-app-success/5 text-app-success",
    danger: "border-app-danger/20 bg-app-danger/5 text-app-danger",
  }[tone];

  return (
    <section
      className={cn(
        "grid gap-3 rounded-2xl border px-4 py-4 md:grid-cols-[auto_minmax(0,1fr)] md:items-start",
        toneClass,
        className,
      )}
    >
      {icon ? <div className="mt-0.5">{icon}</div> : null}
      <div>
        {title ? <strong className="block text-[13px] font-semibold text-app-ink">{title}</strong> : null}
        <div className="text-[12.5px] leading-5 text-app-muted">{children}</div>
      </div>
    </section>
  );
}

export function Stack({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("space-y-5", className)} {...props} />;
}

