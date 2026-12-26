import type { ReactNode } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Inbox, Info } from "lucide-react";

export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-subtle ${className}`.trim()} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = "",
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`empty-state flex flex-col items-center justify-center ${className}`.trim()}>
      <div className="w-10 h-10 rounded-full bg-subtle border border-line flex items-center justify-center text-ink-muted mb-3">
        {icon || <Inbox size={18} />}
      </div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {description && <p className="text-xs text-ink-muted mt-1 max-w-sm leading-5">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  description = "Please check your connection and try again.",
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="card p-8 text-center flex flex-col items-center justify-center">
      <div className="w-10 h-10 rounded-full bg-danger-bg border border-danger-border flex items-center justify-center text-danger-fg mb-3">
        <AlertCircle size={18} />
      </div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <p className="text-xs text-ink-muted mt-1 max-w-sm leading-5">{description}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary btn-sm mt-4">
          Retry
        </button>
      )}
    </div>
  );
}

export type AlertTone = "info" | "success" | "warning" | "danger";

const ALERT_STYLES: Record<AlertTone, { wrap: string; icon: typeof Info }> = {
  info: { wrap: "bg-info-bg border-info-border text-info-fg", icon: Info },
  success: { wrap: "bg-success-bg border-success-border text-success-fg", icon: CheckCircle2 },
  warning: { wrap: "bg-warning-bg border-warning-border text-warning-fg", icon: AlertTriangle },
  danger: { wrap: "bg-danger-bg border-danger-border text-danger-fg", icon: AlertCircle },
};

export function AlertBanner({
  tone = "info",
  title,
  children,
  action,
  className = "",
}: {
  tone?: AlertTone;
  title?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const cfg = ALERT_STYLES[tone];
  const Icon = cfg.icon;
  return (
    <div
      className={`rounded-lg border px-3.5 py-2.5 flex items-start gap-2.5 text-xs leading-5 ${cfg.wrap} ${className}`.trim()}
    >
      <Icon size={15} className="shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1">
        {title && <div className="font-semibold mb-0.5">{title}</div>}
        <div className="opacity-95">{children}</div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
