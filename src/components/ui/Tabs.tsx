"use client";

import type { ReactNode } from "react";

export interface TabItem<T extends string = string> {
  key: T;
  label: ReactNode;
  count?: number;
  icon?: ReactNode;
}

export function Tabs<T extends string>({
  items,
  active,
  onChange,
  variant = "underline",
  className = "",
}: {
  items: TabItem<T>[];
  active: T;
  onChange: (key: T) => void;
  variant?: "underline" | "segmented";
  className?: string;
}) {
  if (variant === "segmented") {
    return (
      <div
        role="tablist"
        className={`inline-flex items-center rounded-lg bg-subtle border border-line p-0.5 gap-0.5 ${className}`.trim()}
      >
        {items.map((item) => {
          const isActive = item.key === active;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(item.key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                isActive
                  ? "bg-card text-ink shadow-[0_1px_2px_rgba(24,36,30,0.06)]"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {typeof item.count === "number" && (
                <span
                  className={`tabular-nums px-1.5 py-0.2 rounded-full text-[11px] ${
                    isActive ? "bg-forest-soft text-forest" : "bg-line text-ink-secondary"
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      className={`flex items-center gap-1 border-b border-line overflow-x-auto ${className}`.trim()}
    >
      {items.map((item) => {
        const isActive = item.key === active;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.key)}
            className={`relative inline-flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
              isActive
                ? "text-forest"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={`tabular-nums px-1.5 py-0.5 rounded-full text-[11px] leading-none ${
                  isActive ? "bg-forest-soft text-forest" : "bg-subtle text-ink-secondary"
                }`}
              >
                {item.count}
              </span>
            )}
            {isActive && (
              <span
                className="absolute left-0 right-0 bottom-0 h-[2px] bg-forest rounded-t-full"
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
