import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
  badge,
  className = "",
}: {
  title: ReactNode;
  description?: ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  actions?: ReactNode;
  badge?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between ${className}`.trim()}>
      <div className="min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-ink-muted mb-1">
            {breadcrumbs.map((crumb, idx) => (
              <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1 min-w-0">
                {idx > 0 && <ChevronRight size={12} className="shrink-0 opacity-60" />}
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:text-forest transition-colors truncate">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-ink-secondary font-medium truncate">{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl font-semibold tracking-tight text-ink leading-7">{title}</h1>
          {badge}
        </div>
        {description && (
          <p className="text-sm text-ink-muted mt-0.5 leading-5">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>
      )}
    </header>
  );
}
