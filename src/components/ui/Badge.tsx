import type { ReactNode } from "react";

export type BadgeVariant =
  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "catering"
  | "farmhouse";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: "badge-neutral",
  success: "badge-success",
  warning: "badge-warning",
  danger: "badge-danger",
  info: "badge-info",
  catering: "badge-catering",
  farmhouse: "badge-farmhouse",
};

export function Badge({
  variant = "neutral",
  dot = false,
  className = "",
  children,
}: {
  variant?: BadgeVariant;
  dot?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={`badge ${VARIANT_CLASSES[variant]} ${className}`.trim()}>
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" aria-hidden="true" />}
      {children}
    </span>
  );
}

const STATUS_VARIANT_MAP: Record<string, BadgeVariant> = {
  paid: "success",
  accepted: "success",
  confirmed: "success",
  completed: "success",
  refunded: "success",
  present: "success",
  active: "success",
  held: "info",
  sent: "info",
  partial: "info",
  "checked-in": "info",
  checked_in: "info",
  checkedin: "info",
  leave: "info",
  "partially refunded": "warning",
  partially_refunded: "warning",
  partiallyrefunded: "warning",
  tentative: "warning",
  pending: "warning",
  draft: "warning",
  "half day": "warning",
  half_day: "warning",
  halfday: "warning",
  maintenance: "warning",
  cancelled: "danger",
  canceled: "danger",
  rejected: "danger",
  overdue: "danger",
  unpaid: "danger",
  absent: "danger",
  forfeited: "danger",
  inactive: "neutral",
  deleted: "danger",
  catering: "catering",
  farmhouse: "farmhouse",
};

export function getStatusVariant(status: string | null | undefined): BadgeVariant {
  if (!status) return "neutral";
  return STATUS_VARIANT_MAP[status.trim().toLowerCase()] || "neutral";
}

export function StatusBadge({
  status,
  label,
  dot = false,
  className = "",
}: {
  status: string;
  label?: string;
  dot?: boolean;
  className?: string;
}) {
  const formatted = label || status.replace(/[_-]+/g, " ");
  return (
    <Badge variant={getStatusVariant(status)} dot={dot} className={`capitalize ${className}`.trim()}>
      {formatted}
    </Badge>
  );
}
