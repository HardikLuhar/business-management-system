"use client";

import Link from "next/link";
import {
  FileText,
  UtensilsCrossed,
  Layers,
  ChevronRight,
  Receipt,
  Wallet,
  Shield,
  Cloud,
  CloudOff,
  CloudUpload,
  HardDrive,
  CheckCircle2,
  CalendarDays,
  CalendarCheck2,
  CalendarOff,
  Contact,
  Home,
  Plus,
  Users,
  BarChart3,
  Settings,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useBusiness } from "@/components/BusinessContext";
import { useAppConfig } from "@/components/AppConfigContext";
import { useAuth } from "@/components/AuthContext";
import { PageHeader, Badge } from "@/components/ui";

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

interface QuickAction {
  href: string;
  label: string;
  description: string;
  icon: typeof FileText;
  moduleKey?: string;
  reportsOnly?: boolean;
  adminOnly?: boolean;
}

function formatCurrency(n: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
}

const CATERING_ACTIONS: QuickAction[] = [
  {
    href: "/quotations",
    label: "Quotations",
    description: "Review, edit, print PDF, and convert catering quotes",
    icon: FileText,
    moduleKey: "catering_quotations",
  },
  {
    href: "/catering-events",
    label: "Catering Events",
    description: "Track confirmed events, sessions, advances, and capacity",
    icon: CalendarCheck2,
    moduleKey: "catering_events",
  },
  {
    href: "/bills",
    label: "Bills",
    description: "Issue invoices, record part payments, and track dues",
    icon: Receipt,
    moduleKey: "catering_bills",
  },
  {
    href: "/food-items",
    label: "Food Items",
    description: "Maintain dish catalog across categories",
    icon: UtensilsCrossed,
    moduleKey: "catering_menu",
  },
  {
    href: "/categories",
    label: "Categories",
    description: "Organize menu sections and ordering",
    icon: Layers,
    moduleKey: "catering_menu",
  },
  {
    href: "/calendar",
    label: "Calendar",
    description: "Unified schedule of events and blocked dates",
    icon: CalendarDays,
    moduleKey: "calendar",
  },
  {
    href: "/clients",
    label: "Customers",
    description: "Shared directory, history, and duplicate checks",
    icon: Contact,
    moduleKey: "customers",
  },
  {
    href: "/cashbook",
    label: "Cash Book",
    description: "Daily cash income, expenses, and net balance",
    icon: Wallet,
    moduleKey: "cashbook",
  },
];

const FARMHOUSE_ACTIONS: QuickAction[] = [
  {
    href: "/farmhouse/quotations",
    label: "Quotations",
    description: "Prepare stay quotes with facilities and overlap checks",
    icon: FileText,
    moduleKey: "farmhouse_quotations",
  },
  {
    href: "/farmhouse/events",
    label: "Farmhouse Events",
    description: "Manage bookings, check-in/out, and advances",
    icon: CalendarCheck2,
    moduleKey: "farmhouse_events",
  },
  {
    href: "/farmhouse/bills",
    label: "Bills",
    description: "Create event or standalone invoices with deposits",
    icon: Receipt,
    moduleKey: "farmhouse_bills",
  },
  {
    href: "/farmhouse/properties",
    label: "Properties",
    description: "Manage farmhouses, photos, pricing, and facilities",
    icon: Home,
    moduleKey: "farmhouse_properties",
  },
  {
    href: "/farmhouse/availability",
    label: "Availability",
    description: "Block maintenance or personal dates per property",
    icon: CalendarOff,
    moduleKey: "farmhouse_availability",
  },
  {
    href: "/farmhouse/deposits",
    label: "Security Deposits",
    description: "Separate refundable deposit ledger and settlements",
    icon: Shield,
    moduleKey: "farmhouse_deposits",
  },
  {
    href: "/calendar",
    label: "Calendar",
    description: "Unified schedule of bookings and blocked dates",
    icon: CalendarDays,
    moduleKey: "calendar",
  },
  {
    href: "/clients",
    label: "Customers",
    description: "Shared directory, history, and pending dues",
    icon: Contact,
    moduleKey: "customers",
  },
];

export default function DashboardPage() {
  const { activeBusinessId, activeBusiness } = useBusiness();
  const { isModuleEnabled } = useAppConfig();
  const { user, canManageSettings, canViewReports, canWrite } = useAuth();
  const isFarmhouse = activeBusiness?.slug === "farmhouse";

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
  const [companyName, setCompanyName] = useState("CatNess");
  const [backupStatus, setBackupStatus] = useState<BackupStatus | null>(null);
  const [fhCounts, setFhCounts] = useState<{ properties: number; events: number }>({
    properties: 0,
    events: 0,
  });

  useEffect(() => {
    let active = true;
    fetch(`/api/stats?businessId=${activeBusinessId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setStats(data);
      })
      .catch(() => {});
    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.companyName) setCompanyName(data.companyName);
      })
      .catch(() => {});
    fetch("/api/backup/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setBackupStatus(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeBusinessId]);

  useEffect(() => {
    if (!isFarmhouse) return;
    let active = true;
    Promise.all([
      fetch("/api/farmhouse/properties").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/farmhouse/events").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([propData, evData]) => {
        if (!active) return;
        const propCount = Array.isArray(propData?.properties)
          ? propData.properties.length
          : Array.isArray(propData)
          ? propData.length
          : 0;
        const evCount = Array.isArray(evData?.events)
          ? evData.events.length
          : Array.isArray(evData)
          ? evData.length
          : 0;
        setFhCounts({ properties: propCount, events: evCount });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isFarmhouse]);

  const cb = stats.cashBookToday || { totalIncome: 0, totalExpense: 0, netAmount: 0 };

  const metrics = isFarmhouse
    ? [
        { label: "Quotations", value: stats.totalQuotations, href: "/farmhouse/quotations" },
        { label: "Farmhouse Events", value: fhCounts.events, href: "/farmhouse/events" },
        { label: "Bills", value: stats.totalBills, href: "/farmhouse/bills" },
        { label: "Properties", value: fhCounts.properties, href: "/farmhouse/properties" },
      ]
    : [
        { label: "Quotations", value: stats.totalQuotations, href: "/quotations" },
        { label: "Bills", value: stats.totalBills, href: "/bills" },
        { label: "Food Items", value: stats.totalFoodItems, href: "/food-items" },
        { label: "Customers", value: stats.totalClients, href: "/clients" },
      ];

  const baseActions = isFarmhouse ? FARMHOUSE_ACTIONS : CATERING_ACTIONS;
  const visibleActions = baseActions.filter((a) => {
    if (a.moduleKey && !isModuleEnabled(a.moduleKey)) return false;
    if (a.adminOnly && user && !canManageSettings) return false;
    if (a.reportsOnly && user && !canViewReports) return false;
    return true;
  });

  const newQuotationHref = isFarmhouse ? "/farmhouse/quotations/new" : "/quotations/new";
  const newBillHref = isFarmhouse ? "/farmhouse/bills/new" : "/bills/new";
  const billsHref = isFarmhouse ? "/farmhouse/bills" : "/bills";
  const showNewQuote = isFarmhouse
    ? isModuleEnabled("farmhouse_quotations")
    : isModuleEnabled("catering_quotations");
  const showNewBill = isFarmhouse
    ? isModuleEnabled("farmhouse_bills")
    : isModuleEnabled("catering_bills");

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title={companyName}
        description={`Overview of your ${isFarmhouse ? "Farmhouse" : "Catering"} workspace operations`}
        badge={
          <Badge variant={isFarmhouse ? "farmhouse" : "catering"} dot>
            {activeBusiness?.name || (isFarmhouse ? "Farmhouse" : "Catering")}
          </Badge>
        }
        actions={
          canWrite ? (
            <>
              {showNewBill && (
                <Link href={newBillHref} className="btn-secondary btn-sm">
                  <Receipt size={14} />
                  New Bill
                </Link>
              )}
              {showNewQuote && (
                <Link href={newQuotationHref} className="btn-primary btn-sm">
                  <Plus size={15} />
                  New Quotation
                </Link>
              )}
            </>
          ) : undefined
        }
      />

      {/* Compact 4-metric strip */}
      <section aria-label="Workspace metrics" className="card overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4">
          {metrics.map((m, idx) => (
            <Link
              key={m.label}
              href={m.href}
              className={`px-5 py-4 hover:bg-subtle/45 transition-colors flex flex-col justify-between ${
                idx < 2 ? "border-b border-line lg:border-b-0" : ""
              } ${idx % 2 === 1 ? "border-l border-line" : ""} ${
                idx === 2 ? "lg:border-l lg:border-line" : ""
              }`}
            >
              <span className="text-xs font-medium text-ink-muted">{m.label}</span>
              <span className="text-2xl font-semibold text-ink tabular-nums mt-1.5 leading-tight">
                {m.value}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Financial Snapshot */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Link href={billsHref} className="card card-hover p-5 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-ink">Pending Bill Dues</span>
            <ChevronRight
              size={15}
              className="text-ink-muted group-hover:text-forest group-hover:translate-x-0.5 transition-all"
            />
          </div>
          <div className="mt-3">
            <div
              className={`text-2xl font-semibold tabular-nums ${
                stats.pendingDuesTotal > 0 ? "text-warning-fg" : "text-success-fg"
              }`}
            >
              {formatCurrency(stats.pendingDuesTotal || 0)}
            </div>
            <p className="text-xs text-ink-muted mt-1">
              {stats.pendingBillsCount > 0
                ? `${stats.pendingBillsCount} ${
                    stats.pendingBillsCount === 1 ? "bill" : "bills"
                  } awaiting payment`
                : "All active bills are settled"}
            </p>
          </div>
        </Link>

        <Link
          href="/cashbook"
          className="card card-hover p-5 lg:col-span-2 flex flex-col justify-between group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-ink">Overall Cash Book</span>
            <span className="inline-flex items-center gap-1 text-xs text-ink-muted group-hover:text-forest transition-colors">
              Open Cash Book <ChevronRight size={14} />
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-3.5 pt-3 border-t border-line">
            <div>
              <span className="text-xs text-ink-muted">Income</span>
              <p className="text-lg font-semibold text-success-fg tabular-nums mt-0.5">
                {formatCurrency(cb.totalIncome)}
              </p>
            </div>
            <div>
              <span className="text-xs text-ink-muted">Expense</span>
              <p className="text-lg font-semibold text-danger-fg tabular-nums mt-0.5">
                {formatCurrency(cb.totalExpense)}
              </p>
            </div>
            <div>
              <span className="text-xs text-ink-muted">Net Balance</span>
              <p
                className={`text-lg font-semibold tabular-nums mt-0.5 ${
                  cb.netAmount >= 0 ? "text-ink" : "text-danger-fg"
                }`}
              >
                {formatCurrency(cb.netAmount)}
              </p>
            </div>
          </div>
        </Link>
      </section>

      {/* Workspace Navigation List */}
      <section className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">
            {isFarmhouse ? "Farmhouse Modules" : "Catering Modules"}
          </h2>
          <div className="flex items-center gap-3 text-xs text-ink-muted">
            {isModuleEnabled("employees") && (
              <Link href="/employees" className="hover:text-forest inline-flex items-center gap-1">
                <Users size={13} /> Employees
              </Link>
            )}
            {canViewReports && isModuleEnabled("reports") && (
              <Link href="/reports" className="hover:text-forest inline-flex items-center gap-1">
                <BarChart3 size={13} /> Reports
              </Link>
            )}
            {canManageSettings && (
              <Link href="/settings" className="hover:text-forest inline-flex items-center gap-1">
                <Settings size={13} /> Settings
              </Link>
            )}
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y divide-line md:divide-y-0">
          {visibleActions.map((item, idx) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-5 py-3.5 flex items-center gap-3.5 hover:bg-subtle/45 transition-colors group ${
                  idx % 2 === 1 ? "md:border-l md:border-line" : ""
                } ${idx >= 2 ? "md:border-t md:border-line" : ""}`}
              >
                <div
                  className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                    isFarmhouse
                      ? "bg-farmhouse-soft border-[#bddcd7] text-farmhouse"
                      : "bg-forest-soft border-[#cbd8ce] text-forest"
                  }`}
                >
                  <Icon size={16} strokeWidth={1.85} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-ink group-hover:text-forest transition-colors truncate">
                    {item.label}
                  </div>
                  <div className="text-xs text-ink-muted truncate">{item.description}</div>
                </div>
                <ChevronRight
                  size={15}
                  className="text-ink-muted shrink-0 group-hover:text-forest group-hover:translate-x-0.5 transition-all"
                />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Compact Backup Status Strip */}
      {backupStatus && (
        <Link
          href="/settings"
          className="card card-hover px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-sm font-medium text-ink">
            <Shield size={16} className="text-forest shrink-0" />
            <span>Backup Status</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <div className="flex items-center gap-1.5 text-ink-secondary">
              <HardDrive size={13} className="text-ink-muted" />
              <span>Local:</span>
              {backupStatus.local ? (
                <span className="inline-flex items-center gap-1 font-medium text-success-fg tabular-nums">
                  <CheckCircle2 size={12} />
                  {new Date(backupStatus.local.date).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                  })}
                </span>
              ) : (
                <span className="text-ink-muted">None</span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-ink-secondary">
              <Cloud size={13} className="text-ink-muted" />
              <span>Cloud:</span>
              {!backupStatus.cloudEnabled ? (
                <span className="text-ink-muted">Off</span>
              ) : !backupStatus.googleConnected ? (
                <span className="inline-flex items-center gap-1 text-ink-muted">
                  <CloudOff size={12} /> Not connected
                </span>
              ) : backupStatus.cloud ? (
                <span className="inline-flex items-center gap-1 font-medium text-info-fg tabular-nums">
                  <CheckCircle2 size={12} />
                  {new Date(backupStatus.cloud.date).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                  })}
                </span>
              ) : backupStatus.pendingUploads > 0 ? (
                <span className="inline-flex items-center gap-1 font-medium text-warning-fg tabular-nums">
                  <CloudUpload size={12} /> {backupStatus.pendingUploads} pending
                </span>
              ) : (
                <span className="text-ink-muted">No uploads</span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-ink-secondary">
              <span>Next:</span>
              <span className="font-medium text-ink tabular-nums">
                {backupStatus.nextBackup
                  ? `${new Date(backupStatus.nextBackup).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                    })} · ${backupStatus.backupFrequency}`
                  : "Manual"}
              </span>
            </div>
          </div>
        </Link>
      )}
    </div>
  );
}
