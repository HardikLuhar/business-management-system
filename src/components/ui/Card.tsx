import type { HTMLAttributes, ReactNode } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  subtle?: boolean;
  hover?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
}

const PADDING_MAP = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6",
};

export function Card({
  subtle = false,
  hover = false,
  padding = "none",
  className = "",
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={`${subtle ? "card-subtle" : "card"} ${hover ? "card-hover" : ""} ${PADDING_MAP[padding]} ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
  className = "",
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`px-5 py-4 border-b border-line flex items-start justify-between gap-4 ${className}`.trim()}>
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-ink leading-5">{title}</h2>
        {description && <p className="text-xs text-ink-muted mt-0.5">{description}</p>}
      </div>
      {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
    </div>
  );
}

export function CardContent({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`p-5 ${className}`.trim()}>{children}</div>;
}

export function CardFooter({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`px-5 py-3.5 border-t border-line bg-sidebar/60 rounded-b-xl flex items-center justify-end gap-2 ${className}`.trim()}>
      {children}
    </div>
  );
}
