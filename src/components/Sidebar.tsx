"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  UtensilsCrossed,
  Layers,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Wallet,
  Users,
  CalendarDays,
  LogOut,
  Contact,
  CalendarCheck2,
  Home,
  CalendarOff,
  Shield,
  BarChart3,
  X,
} from "lucide-react";
import { useState, useEffect } from "react";
import Image from "next/image";
import { useBusiness } from "@/components/BusinessContext";
import { useAuth } from "@/components/AuthContext";
import { useAppConfig } from "@/components/AppConfigContext";
import { useShell } from "@/components/ShellContext";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  moduleKey?: string;
  scope?: "common" | "catering" | "farmhouse";
  group: "overview" | "workspace" | "operations" | "admin";
  reportsOnly?: boolean;
  adminOnly?: boolean;
}

/**
 * Navigation reflects actual CatNess modules only.
 * "New Quotation" lives on the Dashboard and Quotations page, NOT as a permanent sidebar link.
 */
const ALL_NAV_ITEMS: NavItem[] = [
  // Overview
  { href: "/", label: "Dashboard", icon: LayoutDashboard, scope: "common", group: "overview" },
  { href: "/calendar", label: "Calendar", icon: CalendarDays, moduleKey: "calendar", scope: "common", group: "overview" },

  // Catering workspace
  { href: "/quotations", label: "Quotations", icon: FileText, moduleKey: "catering_quotations", scope: "catering", group: "workspace" },
  { href: "/catering-events", label: "Catering Events", icon: CalendarCheck2, moduleKey: "catering_events", scope: "catering", group: "workspace" },
  { href: "/bills", label: "Bills", icon: Receipt, moduleKey: "catering_bills", scope: "catering", group: "workspace" },
  { href: "/food-items", label: "Food Items", icon: UtensilsCrossed, moduleKey: "catering_menu", scope: "catering", group: "workspace" },
  { href: "/categories", label: "Categories", icon: Layers, moduleKey: "catering_menu", scope: "catering", group: "workspace" },

  // Farmhouse workspace
  { href: "/farmhouse/quotations", label: "Quotations", icon: FileText, moduleKey: "farmhouse_quotations", scope: "farmhouse", group: "workspace" },
  { href: "/farmhouse/events", label: "Farmhouse Events", icon: CalendarCheck2, moduleKey: "farmhouse_events", scope: "farmhouse", group: "workspace" },
  { href: "/farmhouse/bills", label: "Bills", icon: Receipt, moduleKey: "farmhouse_bills", scope: "farmhouse", group: "workspace" },
  { href: "/farmhouse/properties", label: "Properties", icon: Home, moduleKey: "farmhouse_properties", scope: "farmhouse", group: "workspace" },
  { href: "/farmhouse/availability", label: "Availability", icon: CalendarOff, moduleKey: "farmhouse_availability", scope: "farmhouse", group: "workspace" },
  { href: "/farmhouse/deposits", label: "Security Deposits", icon: Shield, moduleKey: "farmhouse_deposits", scope: "farmhouse", group: "workspace" },

  // Shared operations
  { href: "/clients", label: "Customers", icon: Contact, moduleKey: "customers", scope: "common", group: "operations" },
  { href: "/cashbook", label: "Cash Book", icon: Wallet, moduleKey: "cashbook", scope: "common", group: "operations" },
  { href: "/employees", label: "Employees", icon: Users, moduleKey: "employees", scope: "common", group: "operations" },

  // Admin & analytics
  { href: "/reports", label: "Reports", icon: BarChart3, moduleKey: "reports", scope: "common", group: "admin", reportsOnly: true },
  { href: "/settings", label: "Settings", icon: Settings, scope: "common", group: "admin", adminOnly: true },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { activeBusiness } = useBusiness();
  const { user, canManageSettings, canViewReports } = useAuth();
  const { isModuleEnabled } = useAppConfig();
  const { mobileNavOpen, setMobileNavOpen, sidebarCollapsed, toggleSidebarCollapsed } = useShell();
  const [companyName, setCompanyName] = useState("CatNess");
  const [companyLogo, setCompanyLogo] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const isHiddenRoute = pathname === "/login" || pathname === "/setup";

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname, setMobileNavOpen]);

  useEffect(() => {
    if (isHiddenRoute) return;
    let active = true;
    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.companyName) setCompanyName(data.companyName);
        if (data.logo) setCompanyLogo(data.logo);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isHiddenRoute]);

  if (isHiddenRoute) {
    return null;
  }

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const isFarmhouse = activeBusiness?.slug === "farmhouse";
  const activeScope = isFarmhouse ? "farmhouse" : "catering";

  const visibleItems = ALL_NAV_ITEMS.filter((item) => {
    if (item.scope && item.scope !== "common" && item.scope !== activeScope) return false;
    if (item.moduleKey && !isModuleEnabled(item.moduleKey)) return false;
    if (item.adminOnly && user && !canManageSettings) return false;
    if (item.reportsOnly && user && !canViewReports) return false;
    return true;
  });

  const allGroups: { key: NavItem["group"]; label: string; items: NavItem[] }[] = [
    { key: "overview", label: "Overview", items: visibleItems.filter((i) => i.group === "overview") },
    {
      key: "workspace",
      label: isFarmhouse ? "Farmhouse" : "Catering",
      items: visibleItems.filter((i) => i.group === "workspace"),
    },
    { key: "operations", label: "Operations", items: visibleItems.filter((i) => i.group === "operations") },
    { key: "admin", label: "Management", items: visibleItems.filter((i) => i.group === "admin") },
  ];
  const groups = allGroups.filter((g) => g.items.length > 0);

  const renderNavContent = (isCompact: boolean, isMobile = false) => (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className={`h-14 px-3.5 flex items-center gap-2.5 border-b border-line shrink-0 ${isCompact ? "justify-center px-2" : ""}`}>
        <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 relative border border-line bg-white">
          <Image
            src={companyLogo || "/images/catness-logo.png"}
            alt={companyName}
            fill
            sizes="32px"
            className="object-contain p-0.5"
          />
        </div>
        {!isCompact && (
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-ink leading-tight truncate">{companyName}</div>
            <div className="text-[11px] text-ink-muted leading-tight truncate mt-0.5">
              {activeBusiness?.name || "Catering"} workspace
            </div>
          </div>
        )}
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="btn-icon -mr-1"
            aria-label="Close navigation menu"
          >
            <X size={17} />
          </button>
        )}
      </div>

      {/* Grouped Navigation Links */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {groups.map((group) => (
          <div key={group.key}>
            {!isCompact && (
              <div className="px-2.5 pb-1.5 text-[11px] font-medium text-ink-muted">
                {group.label}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                const activeClass = isActive
                  ? isFarmhouse
                    ? "active-farmhouse"
                    : "active"
                  : "";

                return (
                  <Link
                    key={`${item.scope}-${item.href}`}
                    href={item.href}
                    title={isCompact ? item.label : undefined}
                    aria-current={isActive ? "page" : undefined}
                    className={`sidebar-link ${activeClass} ${
                      isCompact ? "justify-center !px-0 !py-2" : ""
                    }`}
                  >
                    <Icon size={17} strokeWidth={isActive ? 2.1 : 1.75} className="shrink-0" />
                    {!isCompact && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Actions */}
      <div className="p-2.5 border-t border-line space-y-1 shrink-0">
        {!isCompact && user && (
          <div className="px-2.5 py-1.5 rounded-lg bg-subtle/70 flex items-center justify-between gap-2 mb-1">
            <span className="text-xs font-medium text-ink truncate">
              {user.displayName || user.username}
            </span>
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-card border border-line text-ink-secondary shrink-0">
              {user.role}
            </span>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          title={isCompact ? "Sign Out" : undefined}
          className={`sidebar-link w-full text-danger-fg hover:!bg-danger-bg hover:!text-danger-fg ${
            isCompact ? "justify-center !px-0 !py-2" : ""
          }`}
        >
          <LogOut size={16} className="shrink-0" />
          {!isCompact && <span>{loggingOut ? "Signing out..." : "Sign Out"}</span>}
        </button>
        {!isMobile && (
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            aria-label={isCompact ? "Expand sidebar" : "Collapse sidebar"}
            title={isCompact ? "Expand sidebar" : "Collapse sidebar"}
            className={`sidebar-link w-full text-ink-muted ${
              isCompact ? "justify-center !px-0 !py-2" : ""
            }`}
          >
            {isCompact ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            {!isCompact && <span className="text-xs">Collapse</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Rail */}
      <aside
        className={`sidebar no-print hidden lg:flex flex-col h-screen shrink-0 transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? "w-[64px]" : "w-[236px]"
        }`}
      >
        {renderNavContent(sidebarCollapsed, false)}
      </aside>

      {/* Mobile Slide-over Drawer */}
      {mobileNavOpen && (
        <div
          className="no-print fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#18241e]/35 animate-fade-in"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="sidebar relative z-10 w-[264px] max-w-[82vw] h-full shadow-[8px_0_32px_rgba(24,36,30,0.14)] animate-slide-left">
            {renderNavContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
