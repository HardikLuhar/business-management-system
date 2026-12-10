"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  UtensilsCrossed,
  Layers,
  Settings,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Receipt,
  Wallet,
  Users,
  CalendarDays,
  LogOut,
} from "lucide-react";
import { useState, useEffect } from "react";
import Image from "next/image";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/calendar", label: "Event Calendar", icon: CalendarDays },
  { href: "/quotations/new", label: "New Quotation", icon: Sparkles },
  { href: "/quotations", label: "Quotations", icon: FileText },
  { href: "/bills", label: "Bills", icon: Receipt },
  { href: "/cashbook", label: "Cash Book", icon: Wallet },
  { href: "/employees", label: "Employees", icon: Users },
  { href: "/food-items", label: "Food Items", icon: UtensilsCrossed },
  { href: "/categories", label: "Categories", icon: Layers },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [companyName, setCompanyName] = useState("My Company");
  const [companyLogo, setCompanyLogo] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const isLoginPage = pathname === "/login";

  useEffect(() => {
    if (isLoginPage) return;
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
  }, [isLoginPage]);

  if (isLoginPage) {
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

  const logoInitial = companyName.charAt(0).toUpperCase() || "B";

  return (
    <aside
      className={`sidebar flex flex-col h-screen transition-all duration-300 ease-in-out ${
        collapsed ? "w-[72px]" : "w-[260px]"
      }`}
    >
      {/* Logo Area */}
      <div className="p-4 flex items-center gap-3 border-b border-white/5">
        {companyLogo ? (
          <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 relative">
            <Image src={companyLogo} alt="Logo" fill className="object-contain" />
          </div>
        ) : (
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-500 to-accent-500 flex items-center justify-center flex-shrink-0">
            <span className="text-white font-bold text-lg">{logoInitial}</span>
          </div>
        )}
        {!collapsed && (
          <div className="animate-fade-in overflow-hidden">
            <h1 className="text-sm font-bold text-white leading-tight truncate">{companyName}</h1>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href ||
                (item.href !== "/quotations/new" &&
                  pathname.startsWith(item.href) &&
                  !(item.href === "/quotations" && pathname.startsWith("/quotations/new")));
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`sidebar-link ${isActive ? "active" : ""} ${
                collapsed ? "justify-center px-0" : ""
              }`}
              title={collapsed ? item.label : undefined}
            >
              <Icon size={20} className="flex-shrink-0" />
              {!collapsed && (
                <span className="animate-fade-in">{item.label}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Logout & Collapse Toggle */}
      <div className="p-3 border-t border-white/5 space-y-1">
        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className={`sidebar-link w-full text-red-300 hover:text-red-200 ${
            collapsed ? "justify-center px-0" : ""
          }`}
          title={collapsed ? "Sign Out" : undefined}
        >
          <LogOut size={18} className="flex-shrink-0" />
          {!collapsed && <span>{loggingOut ? "Signing out..." : "Sign Out"}</span>}
        </button>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="btn-icon w-full flex items-center justify-center"
        >
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>
    </aside>
  );
}
