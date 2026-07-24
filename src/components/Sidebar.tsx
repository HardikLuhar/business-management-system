"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
} from "lucide-react";
import { useState, useEffect } from "react";
import Image from "next/image";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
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
  const [collapsed, setCollapsed] = useState(false);
  const [companyName, setCompanyName] = useState("My Company");
  const [companyLogo, setCompanyLogo] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.companyName) setCompanyName(data.companyName);
        if (data.logo) setCompanyLogo(data.logo);
      })
      .catch(() => {});
  }, []);

  // Get first letter for the logo icon fallback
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
      <nav className="flex-1 p-3 space-y-1">
        {navItems.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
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

      {/* Collapse Toggle */}
      <div className="p-3 border-t border-white/5">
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
