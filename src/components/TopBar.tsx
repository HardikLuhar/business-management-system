"use client";

import { usePathname } from "next/navigation";
import { Menu, CalendarDays, Home, UtensilsCrossed } from "lucide-react";
import { useBusiness } from "./BusinessContext";
import { useAppConfig } from "./AppConfigContext";
import { useAuth } from "./AuthContext";
import { useShell } from "./ShellContext";

function resolveSectionLabel(pathname: string): string {
  if (pathname === "/") return "Dashboard";
  if (pathname.startsWith("/calendar")) return "Calendar";
  if (pathname.startsWith("/clients")) return "Customers";
  if (pathname.startsWith("/quotations")) return "Quotations";
  if (pathname.startsWith("/catering-events")) return "Catering Events";
  if (pathname.startsWith("/bills")) return "Bills";
  if (pathname.startsWith("/food-items")) return "Food Items";
  if (pathname.startsWith("/categories")) return "Categories";
  if (pathname.startsWith("/farmhouse/quotations")) return "Farmhouse Quotations";
  if (pathname.startsWith("/farmhouse/events")) return "Farmhouse Events";
  if (pathname.startsWith("/farmhouse/bills")) return "Farmhouse Bills";
  if (pathname.startsWith("/farmhouse/properties")) return "Properties";
  if (pathname.startsWith("/farmhouse/availability")) return "Availability";
  if (pathname.startsWith("/farmhouse/deposits")) return "Security Deposits";
  if (pathname.startsWith("/cashbook")) return "Cash Book";
  if (pathname.startsWith("/employees")) return "Employees";
  if (pathname.startsWith("/reports")) return "Reports";
  if (pathname.startsWith("/settings")) return "Settings";
  return "CatNess";
}

export function TopBar() {
  const pathname = usePathname();
  const { config } = useAppConfig();
  const { user } = useAuth();
  const { businesses, activeBusiness, activeBusinessId, setActiveBusinessId } = useBusiness();
  const { setMobileNavOpen } = useShell();

  if (pathname === "/login" || pathname === "/setup") {
    return null;
  }

  const bothEnabled = config.cateringEnabled && config.farmhouseEnabled && businesses.length >= 2;
  const isCalendar = pathname === "/calendar" || pathname.startsWith("/calendar/");
  const sectionLabel = resolveSectionLabel(pathname);

  return (
    <header className="topbar no-print sticky top-0 z-30 h-14 px-4 sm:px-5 flex items-center justify-between gap-3 shrink-0">
      {/* Left: Mobile Menu Trigger + Section Context */}
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          className="btn-icon lg:hidden -ml-1.5"
          aria-label="Open navigation menu"
        >
          <Menu size={19} />
        </button>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-semibold text-ink truncate">{sectionLabel}</span>
          {!bothEnabled && activeBusiness && (
            <span
              className={`hidden sm:inline-flex badge ${
                activeBusiness.slug === "farmhouse" ? "badge-farmhouse" : "badge-catering"
              }`}
            >
              {activeBusiness.name}
            </span>
          )}
        </div>
      </div>

      {/* Centre: Dual-Business Switcher (ONLY when both enabled) */}
      {bothEnabled && (
        <div className="flex items-center justify-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Switch business workspace"
            className="inline-flex items-center rounded-lg bg-subtle border border-line p-0.5 gap-0.5"
          >
            {businesses.map((b) => {
              const active = b.id === activeBusinessId;
              const isFarmhouse = b.slug === "farmhouse";
              const Icon = isFarmhouse ? Home : UtensilsCrossed;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setActiveBusinessId(b.id)}
                  aria-pressed={active}
                  aria-label={b.name}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? isFarmhouse
                        ? "bg-farmhouse text-white shadow-[0_1px_2px_rgba(24,36,30,0.12)]"
                        : "bg-forest text-white shadow-[0_1px_2px_rgba(24,36,30,0.12)]"
                      : "text-ink-secondary hover:text-ink hover:bg-card/60"
                  }`}
                >
                  <Icon size={13} className="shrink-0" />
                  <span className="hidden xs:inline sm:inline">{b.name}</span>
                </button>
              );
            })}
          </div>
          {isCalendar && (
            <span className="hidden md:inline-flex items-center gap-1 badge badge-neutral">
              <CalendarDays size={12} />
              Shows both
            </span>
          )}
        </div>
      )}

      {/* Right: User Identity (mobile/collapsed only; sidebar footer displays it on desktop) */}
      <div className="flex items-center justify-end gap-2 flex-1 min-w-0">
        {user && (
          <div className="hidden sm:flex lg:hidden items-center gap-2 min-w-0">
            <span className="text-xs font-medium text-ink-secondary truncate max-w-[140px]">
              {user.displayName || user.username}
            </span>
            <span className="badge badge-neutral text-[11px]">{user.role}</span>
          </div>
        )}
      </div>
    </header>
  );
}
