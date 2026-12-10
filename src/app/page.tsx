"use client";

import Link from "next/link";
import {
  Sparkles,
  FileText,
  UtensilsCrossed,
  Layers,
  Settings,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Receipt,
  Wallet,
  Shield,
  Cloud,
  CloudOff,
  CloudUpload,
  HardDrive,
  CheckCircle2,
  CalendarDays,
  AlertCircle,
} from "lucide-react";
import { useEffect, useState } from "react";

interface Stats {
  totalQuotations: number;
  totalFoodItems: number;
  totalCategories: number;
  totalClients: number;
  totalBills: number;
  pendingDuesTotal: number;
  pendingBillsCount: number;
  cashBookToday: {
    totalIncome: number;
    totalExpense: number;
    netAmount: number;
  };
}

interface BackupStatus {
  local: { status: string; date: string; filename: string; sizeBytes: number } | null;
  cloud: { status: string; date: string; filename: string } | null;
  cloudEnabled: boolean;
  googleConnected: boolean;
  pendingUploads: number;
  nextBackup: string | null;
  backupFrequency: string;
}

function formatCurrency(n: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
}

const dashboardCards = [
  {
    href: "/quotations/new",
    label: "Create New Quotation",
    description: "Generate a professional quotation in minutes",
    icon: Sparkles,
    gradient: "from-brand-600 to-brand-400",
    iconBg: "bg-brand-500/20",
  },
  {
    href: "/calendar",
    label: "Event Calendar",
    description: "View booked event dates and guest counts",
    icon: CalendarDays,
    gradient: "from-violet-600 to-violet-400",
    iconBg: "bg-violet-500/20",
  },
  {
    href: "/quotations",
    label: "Previous Quotations",
    description: "View, search, convert to bill, and manage quotations",
    icon: FileText,
    gradient: "from-blue-600 to-blue-400",
    iconBg: "bg-blue-500/20",
  },
  {
    href: "/bills/new",
    label: "Create New Bill",
    description: "Generate an invoice and track part payments",
    icon: Receipt,
    gradient: "from-cyan-600 to-cyan-400",
    iconBg: "bg-cyan-500/20",
  },
  {
    href: "/cashbook",
    label: "Cash Book",
    description: "Track daily income, expenses & event profit",
    icon: Wallet,
    gradient: "from-teal-600 to-teal-400",
    iconBg: "bg-teal-500/20",
  },
  {
    href: "/food-items",
    label: "Food Management",
    description: "Manage your complete food item database",
    icon: UtensilsCrossed,
    gradient: "from-emerald-600 to-emerald-400",
    iconBg: "bg-emerald-500/20",
  },
  {
    href: "/categories",
    label: "Categories",
    description: "Organize food items into categories",
    icon: Layers,
    gradient: "from-amber-600 to-amber-400",
    iconBg: "bg-amber-500/20",
  },
  {
    href: "/settings",
    label: "Company Settings",
    description: "Update company info, backups & account security",
    icon: Settings,
    gradient: "from-purple-600 to-purple-400",
    iconBg: "bg-purple-500/20",
  },
];

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats>({
    totalQuotations: 0,
    totalFoodItems: 0,
    totalCategories: 0,
    totalClients: 0,
    totalBills: 0,
    pendingDuesTotal: 0,
    pendingBillsCount: 0,
    cashBookToday: { totalIncome: 0, totalExpense: 0, netAmount: 0 },
  });
  const [companyName, setCompanyName] = useState("Your Business");
  const [backupStatus, setBackupStatus] = useState<BackupStatus | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/stats")
      .then((res) => res.json())
      .then((data) => {
        if (active) setStats(data);
      })
      .catch(() => {});
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (active && data.companyName) setCompanyName(data.companyName);
      })
      .catch(() => {});
    fetch("/api/backup/status")
      .then((res) => res.json())
      .then((data) => {
        if (active) setBackupStatus(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const cb = stats.cashBookToday || { totalIncome: 0, totalExpense: 0, netAmount: 0 };

  return (
    <div className="p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-10">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-2 h-8 rounded-full bg-gradient-to-b from-brand-400 to-accent-400" />
          <h1 className="text-3xl font-bold text-white">
            Welcome to <span className="gradient-text">{companyName}</span>
          </h1>
        </div>
        <p className="text-surface-200 ml-5 text-sm">
          Your complete business management system
        </p>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        {[
          { label: "Quotations", value: stats.totalQuotations, icon: FileText },
          { label: "Bills", value: stats.totalBills, icon: Receipt },
          { label: "Food Items", value: stats.totalFoodItems, icon: UtensilsCrossed },
          { label: "Categories", value: stats.totalCategories, icon: Layers },
          { label: "Clients", value: stats.totalClients, icon: TrendingUp },
        ].map((stat) => (
          <div key={stat.label} className="glass-card p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-surface-200 text-xs font-medium uppercase tracking-wider">
                {stat.label}
              </span>
              <stat.icon size={16} className="text-surface-300" />
            </div>
            <p className="text-2xl font-bold text-white">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Pending Bill Dues + Overall Cash Book */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
        <Link href="/bills" className="block group">
          <div className="glass-card p-5 h-full relative overflow-hidden transition-all duration-300 hover:border-amber-500/40" style={{ transform: "none" }}>
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 to-orange-400" />
            <div className="flex items-center gap-2 mb-4">
              <AlertCircle size={18} className="text-amber-400" />
              <h3 className="text-sm font-semibold text-white">Pending Bill Dues</h3>
              <ArrowRight size={14} className="text-surface-300 ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <p className={`text-2xl font-bold tabular-nums ${stats.pendingDuesTotal > 0 ? "text-amber-400" : "text-emerald-400"}`}>
              {formatCurrency(stats.pendingDuesTotal || 0)}
            </p>
            <p className="text-xs text-surface-200 mt-1">
              {stats.pendingBillsCount > 0
                ? `${stats.pendingBillsCount} ${stats.pendingBillsCount === 1 ? "bill" : "bills"} awaiting payment`
                : "All bills are fully paid"}
            </p>
          </div>
        </Link>

        <Link href="/cashbook" className="block lg:col-span-2 group">
          <div className="glass-card p-5 h-full relative overflow-hidden transition-all duration-300 hover:border-teal-500/40 hover:shadow-lg hover:shadow-teal-500/5" style={{ transform: "none" }}>
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400" />
            <div className="flex items-center gap-2 mb-4">
              <Wallet size={18} className="text-teal-400" />
              <h3 className="text-sm font-semibold text-white">Overall Cash Book</h3>
              <ArrowRight size={14} className="text-surface-300 ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <div className="grid grid-cols-3 gap-6">
              <div>
                <span className="text-xs text-surface-200 uppercase tracking-wider flex items-center gap-1.5">
                  <TrendingUp size={12} className="text-emerald-400" /> Income
                </span>
                <p className="text-xl font-bold text-emerald-400 mt-1 tabular-nums">
                  {formatCurrency(cb.totalIncome)}
                </p>
              </div>
              <div>
                <span className="text-xs text-surface-200 uppercase tracking-wider flex items-center gap-1.5">
                  <TrendingDown size={12} className="text-red-400" /> Expense
                </span>
                <p className="text-xl font-bold text-red-400 mt-1 tabular-nums">
                  {formatCurrency(cb.totalExpense)}
                </p>
              </div>
              <div>
                <span className="text-xs text-surface-200 uppercase tracking-wider flex items-center gap-1.5">
                  <Wallet size={12} className="text-brand-400" /> Net
                </span>
                <p className={`text-xl font-bold mt-1 tabular-nums ${cb.netAmount >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                  {formatCurrency(cb.netAmount)}
                </p>
              </div>
            </div>
          </div>
        </Link>
      </div>

      {/* Backup Status Widget */}
      {backupStatus && (
        <Link href="/settings" className="block mb-10 group">
          <div className="glass-card p-5 relative overflow-hidden transition-all duration-300 hover:border-brand-500/40 hover:shadow-lg hover:shadow-brand-500/5" style={{ transform: "none" }}>
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-brand-500 via-purple-400 to-sky-400" />
            <div className="flex items-center gap-2 mb-4">
              <Shield size={18} className="text-brand-400" />
              <h3 className="text-sm font-semibold text-white">Backup Status</h3>
              <ArrowRight size={14} className="text-surface-300 ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <div className="grid grid-cols-3 gap-6">
              <div>
                <span className="text-xs text-surface-200 uppercase tracking-wider flex items-center gap-1.5">
                  <HardDrive size={12} className="text-green-400" /> Local Backup
                </span>
                {backupStatus.local ? (
                  <div className="mt-1">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 size={14} className="text-green-400" />
                      <span className="text-green-400 font-semibold text-sm">Success</span>
                    </div>
                    <p className="text-surface-200 text-xs mt-0.5">
                      {new Date(backupStatus.local.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                      {" · "}
                      {new Date(backupStatus.local.date).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
                    </p>
                  </div>
                ) : (
                  <p className="text-surface-300 text-sm mt-1">No backup</p>
                )}
              </div>

              <div>
                <span className="text-xs text-surface-200 uppercase tracking-wider flex items-center gap-1.5">
                  <Cloud size={12} className="text-sky-400" /> Cloud Backup
                </span>
                {!backupStatus.cloudEnabled ? (
                  <p className="text-surface-300 text-sm mt-1">Not enabled</p>
                ) : !backupStatus.googleConnected ? (
                  <div className="flex items-center gap-1.5 mt-1">
                    <CloudOff size={14} className="text-surface-300" />
                    <span className="text-surface-300 text-sm">Not connected</span>
                  </div>
                ) : backupStatus.cloud ? (
                  <div className="mt-1">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 size={14} className="text-sky-400" />
                      <span className="text-sky-400 font-semibold text-sm">Uploaded</span>
                    </div>
                    <p className="text-surface-200 text-xs mt-0.5">
                      {new Date(backupStatus.cloud.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                      {" · "}
                      {new Date(backupStatus.cloud.date).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
                    </p>
                  </div>
                ) : backupStatus.pendingUploads > 0 ? (
                  <div className="flex items-center gap-1.5 mt-1">
                    <CloudUpload size={14} className="text-amber-400" />
                    <span className="text-amber-400 font-semibold text-sm">{backupStatus.pendingUploads} Pending</span>
                  </div>
                ) : (
                  <p className="text-surface-300 text-sm mt-1">No uploads</p>
                )}
              </div>

              <div>
                <span className="text-xs text-surface-200 uppercase tracking-wider flex items-center gap-1.5">
                  <Shield size={12} className="text-brand-400" /> Next Backup
                </span>
                {backupStatus.nextBackup ? (
                  <div className="mt-1">
                    <p className="text-white font-semibold text-sm">
                      {new Date(backupStatus.nextBackup).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                    </p>
                    <p className="text-surface-200 text-xs mt-0.5">
                      {new Date(backupStatus.nextBackup).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
                      {" · "}{backupStatus.backupFrequency}
                    </p>
                  </div>
                ) : (
                  <p className="text-surface-300 text-sm mt-1">Manual only</p>
                )}
              </div>
            </div>
          </div>
        </Link>
      )}

      {/* Main Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {dashboardCards.map((card, i) => (
          <Link key={card.href} href={card.href} className="block group">
            <div
              className="dashboard-card h-full"
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <div className={`w-14 h-14 rounded-2xl ${card.iconBg} flex items-center justify-center mb-5`}>
                <card.icon
                  size={26}
                  className={`bg-gradient-to-r ${card.gradient} bg-clip-text`}
                  style={{
                    color: card.gradient.includes("brand")
                      ? "#f472b6"
                      : card.gradient.includes("violet")
                      ? "#a78bfa"
                      : card.gradient.includes("blue")
                      ? "#60a5fa"
                      : card.gradient.includes("emerald")
                      ? "#34d399"
                      : card.gradient.includes("amber")
                      ? "#fbbf24"
                      : card.gradient.includes("cyan")
                      ? "#22d3ee"
                      : card.gradient.includes("teal")
                      ? "#2dd4bf"
                      : "#a78bfa",
                  }}
                />
              </div>
              <h2 className="text-lg font-semibold text-white mb-1.5 group-hover:text-brand-300 transition-colors">
                {card.label}
              </h2>
              <p className="text-surface-200 text-sm leading-relaxed mb-4">
                {card.description}
              </p>
              <div className="flex items-center text-brand-400 text-sm font-medium opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-x-0 group-hover:translate-x-1">
                Open <ArrowRight size={14} className="ml-1" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
