import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  ReactNode,
} from "react";

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "icon";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "border-app-accent bg-app-accent text-app-ink shadow-[0_8px_20px_rgba(255,214,10,.18)] hover:bg-app-gold hover:border-app-gold",
  secondary:
    "border-app-border bg-white text-app-blue hover:border-app-gold hover:bg-app-accent-soft hover:text-app-ink",
  ghost:
    "border-transparent bg-transparent text-app-muted hover:bg-app-surface-muted hover:text-app-ink",
  danger:
    "border-app-danger/20 bg-app-danger/10 text-app-danger hover:bg-app-danger hover:text-white",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3 text-xs",
  md: "min-h-10 px-4 text-[13px]",
  icon: "size-10 p-0",
};

export function Button({
  className,
  variant = "secondary",
  size = "md",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl border font-semibold transition duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent focus-visible:ring-offset-2",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      {...props}
    />
  );
}

export function Card({
  className,
  ...props
}: HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-app-border bg-app-surface shadow-[0_10px_30px_rgba(0,8,20,.045)]",
        className,
      )}
      {...props}
    />
  );
}

type BadgeVariant = "neutral" | "success" | "warning" | "danger" | "blue" | "gold";

const badgeVariants: Record<BadgeVariant, string> = {
  neutral: "border-app-border bg-app-surface-muted text-app-muted",
  success: "border-app-success/20 bg-app-success/10 text-app-success",
  warning: "border-app-gold/30 bg-app-accent-soft text-app-navy",
  danger: "border-app-danger/20 bg-app-danger/10 text-app-danger",
  blue: "border-app-blue/15 bg-app-blue/10 text-app-blue",
  gold: "border-app-accent bg-app-accent text-app-ink",
};

export function Badge({
  children,
  className,
  variant = "neutral",
}: {
  children: ReactNode;
  className?: string;
  variant?: BadgeVariant;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none",
        badgeVariants[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ProgressBar({
  value,
  className,
  indicatorClassName = "bg-app-accent",
}: {
  value: number;
  className?: string;
  indicatorClassName?: string;
}) {
  const safeValue = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
  return (
    <div
      className={cn("h-2 overflow-hidden rounded-full bg-app-surface-muted", className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={safeValue}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-300", indicatorClassName)}
        style={{ width: `${safeValue}%` }}
      />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid min-h-48 place-items-center rounded-2xl border border-dashed border-app-border bg-app-surface-muted/50 px-6 py-10 text-center",
        className,
      )}
    >
      <div className="max-w-md">
        {icon ? (
          <div className="mx-auto mb-4 grid size-11 place-items-center rounded-xl bg-app-blue/10 text-app-blue">
            {icon}
          </div>
        ) : null}
        <h3 className="font-serif text-lg font-semibold tracking-[-0.025em] text-app-ink">
          {title}
        </h3>
        <p className="mt-2 text-[13px] leading-6 text-app-muted">{description}</p>
        {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
      </div>
    </div>
  );
}
