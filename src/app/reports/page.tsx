"use client";

import { useEffect, useState } from "react";
import {
  FileDown,
  FileText,
  Shield,
  ShieldAlert,
  Users,
  Wallet,
  Receipt,
  CalendarCheck2,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { useAppConfig } from "@/components/AppConfigContext";
import { useToast } from "@/components/Toast";
import { downloadElementAsPdf } from "@/lib/printAndPdf";
import {
  PageHeader,
  Tabs,
  Button,
  Input,
  Badge,
  AlertBanner,
  Skeleton,
} from "@/components/ui";

type Scope = "catering" | "farmhouse" | "combined";

interface ReportData {
  scope: Scope;
  from: string;
  to: string;
  generatedAt: string;
  billing: {
    billCount: number;
    billedAmount: number;
    advancesOnBills: number;
    pendingDues: number;
    paymentsReceivedInPeriod: number;
    paymentCount: number;
    paymentsByMethod: Record<string, number>;
    byBusiness?: {
      catering: { billCount: number; billedAmount: number; pendingDues: number; paymentsReceived: number };
      farmhouse: { billCount: number; billedAmount: number; pendingDues: number; paymentsReceived: number };
    };
  };
  cashBook: {
    entryCount: number;
    income: number;
    expense: number;
    net: number;
    byBusiness?: {
      catering: { income: number; expense: number; net: number };
      farmhouse: { income: number; expense: number; net: number };
    };
  };
  events: {
    total: number;
    cateringCount: number;
    farmhouseCount: number;
  };
  refundableDeposits: {
    collected: number;
    deducted: number;
    refunded: number;
    currentlyHeld: number;
  } | null;
  salary: {
    monthsCovered: string[];
    employeeCount: number;
    totalAttendanceSalary: number;
    totalAdvancesPaid: number;
    netSalaryPayable: number;
  } | null;
}

const fmt = (n: number) => `₹${(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

function getInitialMonthRange() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return {
    from: `${y}-${m}-01`,
    to: now.toISOString().slice(0, 10),
  };
}

export default function ReportsPage() {
  const { user, loading: authLoading, canViewReports } = useAuth();
  const { config } = useAppConfig();
  const { showToast } = useToast();

  const [scope, setScope] = useState<Scope>("combined");
  const [range, setRange] = useState(getInitialMonthRange);
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportingPdf, setExportingPdf] = useState(false);

  const effectiveScope: Scope =
    !config.farmhouseEnabled && config.cateringEnabled && scope === "farmhouse"
      ? "catering"
      : !config.cateringEnabled && config.farmhouseEnabled && scope === "catering"
      ? "farmhouse"
      : scope;

  useEffect(() => {
    if (authLoading || !canViewReports) return;
    let active = true;
    const params = new URLSearchParams({
      scope: effectiveScope,
      from: range.from,
      to: range.to,
    });
    fetch(`/api/reports?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        setReport(data);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, canViewReports, effectiveScope, range.from, range.to]);

  const applyPreset = (preset: "this_month" | "last_month" | "this_year") => {
    const now = new Date();
    setLoading(true);
    if (preset === "this_month") {
      setRange(getInitialMonthRange());
    } else if (preset === "last_month") {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      setRange({
        from: start.toISOString().slice(0, 10),
        to: end.toISOString().slice(0, 10),
      });
    } else {
      setRange({
        from: `${now.getFullYear()}-01-01`,
        to: now.toISOString().slice(0, 10),
      });
    }
  };

  const handleExportExcel = () => {
    window.open(
      `/api/reports/export?scope=${effectiveScope}&from=${range.from}&to=${range.to}`,
      "_blank"
    );
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      await downloadElementAsPdf(
        "reports-printable",
        `Report_${effectiveScope}_${range.from}_to_${range.to}.pdf`,
        0.4
      );
      showToast("Choose Save as PDF in the print dialog");
    } catch {
      showToast("Failed to export PDF", "error");
    } finally {
      setExportingPdf(false);
    }
  };

  if (!authLoading && user && !canViewReports) {
    return (
      <div className="p-8 max-w-lg mx-auto mt-10">
        <div className="card p-8 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-danger-bg border border-danger-border flex items-center justify-center mx-auto text-danger-fg">
            <ShieldAlert size={20} />
          </div>
          <h1 className="text-lg font-semibold text-ink">Access denied</h1>
          <p className="text-sm text-ink-secondary">
            Financial reports are available to <strong>Admin</strong> and <strong>Owner</strong> accounts only.
          </p>
        </div>
      </div>
    );
  }

  const scopeItems = [
    ...(config.cateringEnabled ? [{ key: "catering" as const, label: "Catering" }] : []),
    ...(config.farmhouseEnabled ? [{ key: "farmhouse" as const, label: "Farmhouse" }] : []),
    { key: "combined" as const, label: "Combined" },
  ];

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Financial Reports"
        description="Admin & Owner only · Excludes soft-deleted records and refundable deposits from income."
        actions={
          <>
            <Button variant="secondary" size="sm" icon={<FileDown size={14} />} onClick={handleExportExcel}>
              Excel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={exportingPdf}
              disabled={loading || !report}
              icon={<FileText size={14} />}
              onClick={handleExportPdf}
              title="Choose Save as PDF"
            >
              PDF
            </Button>
          </>
        }
      />

      {/* Filter Bar */}
      <div className="card p-4 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-ink-muted">Scope</div>
          <Tabs
            variant="segmented"
            items={scopeItems}
            active={effectiveScope}
            onChange={(next) => {
              setLoading(true);
              setScope(next);
            }}
          />
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label className="form-label text-xs">From</label>
            <Input
              type="date"
              value={range.from}
              onChange={(e) => {
                setLoading(true);
                setRange((r) => ({ ...r, from: e.target.value }));
              }}
              className="!w-auto !py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="form-label text-xs">To</label>
            <Input
              type="date"
              value={range.to}
              min={range.from}
              onChange={(e) => {
                setLoading(true);
                setRange((r) => ({ ...r, to: e.target.value }));
              }}
              className="!w-auto !py-1.5 text-sm"
            />
          </div>
          <div className="flex gap-1.5">
            <Button variant="secondary" size="sm" onClick={() => applyPreset("this_month")}>
              This Month
            </Button>
            <Button variant="secondary" size="sm" onClick={() => applyPreset("last_month")}>
              Last Month
            </Button>
            <Button variant="secondary" size="sm" onClick={() => applyPreset("this_year")}>
              This Year
            </Button>
          </div>
        </div>
      </div>

      <AlertBanner tone="warning" title="Important accounting note">
        Bill payments are <strong>not</strong> posted to the Cash Book automatically in CatNess.
        <strong> Billing / Bill Payments</strong> and <strong>Cash Book Income &amp; Expense</strong> are
        shown separately below and must <strong>never</strong> be added together. Refundable Farmhouse
        security deposits are excluded from income.
      </AlertBanner>

      {loading || !report ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : (
        <div id="reports-printable" className="space-y-5 bg-white/0">
          <div className="text-xs text-ink-muted flex flex-wrap justify-between gap-2 px-0.5 tabular-nums">
            <span>
              Scope: <strong className="text-ink uppercase">{report.scope}</strong>
            </span>
            <span>
              Period: <strong className="text-ink">{report.from}</strong> to{" "}
              <strong className="text-ink">{report.to}</strong>
            </span>
          </div>

          {/* Section 1: Billing */}
          <section className="card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-line flex items-center gap-2">
              <Receipt size={16} className="text-forest" />
              <h2 className="text-sm font-semibold text-ink">Billing &amp; Bill Payments</h2>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="rounded-lg bg-sidebar border border-line p-3.5">
                  <div className="text-xs text-ink-muted">Billed Amount ({report.billing.billCount} bills)</div>
                  <div className="text-xl font-semibold text-ink tabular-nums mt-1">
                    {fmt(report.billing.billedAmount)}
                  </div>
                </div>
                <div className="rounded-lg bg-sidebar border border-line p-3.5">
                  <div className="text-xs text-ink-muted">Payments Received ({report.billing.paymentCount})</div>
                  <div className="text-xl font-semibold text-success-fg tabular-nums mt-1">
                    {fmt(report.billing.paymentsReceivedInPeriod)}
                  </div>
                </div>
                <div className="rounded-lg bg-sidebar border border-line p-3.5">
                  <div className="text-xs text-ink-muted">Advances Deducted</div>
                  <div className="text-xl font-semibold text-info-fg tabular-nums mt-1">
                    {fmt(report.billing.advancesOnBills)}
                  </div>
                </div>
                <div className="rounded-lg bg-sidebar border border-line p-3.5">
                  <div className="text-xs text-ink-muted">Pending Dues</div>
                  <div className="text-xl font-semibold text-warning-fg tabular-nums mt-1">
                    {fmt(report.billing.pendingDues)}
                  </div>
                </div>
              </div>

              {Object.keys(report.billing.paymentsByMethod).length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-ink-muted">By method:</span>
                  {Object.entries(report.billing.paymentsByMethod).map(([m, amt]) => (
                    <Badge key={m} variant="neutral">
                      {m}: <strong className="tabular-nums">{fmt(amt)}</strong>
                    </Badge>
                  ))}
                </div>
              )}

              {report.billing.byBusiness && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-3 border-t border-line tabular-nums">
                  <div className="flex justify-between text-ink-secondary">
                    <span className="text-forest font-semibold">
                      Catering ({report.billing.byBusiness.catering.billCount} bills)
                    </span>
                    <span>
                      Billed: {fmt(report.billing.byBusiness.catering.billedAmount)} · Due:{" "}
                      {fmt(report.billing.byBusiness.catering.pendingDues)}
                    </span>
                  </div>
                  <div className="flex justify-between text-ink-secondary">
                    <span className="text-farmhouse font-semibold">
                      Farmhouse ({report.billing.byBusiness.farmhouse.billCount} bills)
                    </span>
                    <span>
                      Billed: {fmt(report.billing.byBusiness.farmhouse.billedAmount)} · Due:{" "}
                      {fmt(report.billing.byBusiness.farmhouse.pendingDues)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Section 2: Cash Book */}
          <section className="card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-line flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Wallet size={16} className="text-forest" />
                <h2 className="text-sm font-semibold text-ink">Cash Book (Separate Ledger)</h2>
              </div>
              <span className="text-xs text-ink-muted tabular-nums">
                {report.cashBook.entryCount} entries · Do NOT add to Bill Payments
              </span>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="rounded-lg bg-sidebar border border-line p-3.5">
                  <div className="text-xs text-ink-muted">Cash Book Income</div>
                  <div className="text-xl font-semibold text-success-fg tabular-nums mt-1">
                    {fmt(report.cashBook.income)}
                  </div>
                </div>
                <div className="rounded-lg bg-sidebar border border-line p-3.5">
                  <div className="text-xs text-ink-muted">Cash Book Expense</div>
                  <div className="text-xl font-semibold text-danger-fg tabular-nums mt-1">
                    {fmt(report.cashBook.expense)}
                  </div>
                </div>
                <div className="rounded-lg bg-sidebar border border-line p-3.5">
                  <div className="text-xs text-ink-muted">Net Cash Flow</div>
                  <div
                    className={`text-xl font-semibold tabular-nums mt-1 ${
                      report.cashBook.net >= 0 ? "text-ink" : "text-danger-fg"
                    }`}
                  >
                    {fmt(report.cashBook.net)}
                  </div>
                </div>
              </div>
              {report.cashBook.byBusiness && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-3 border-t border-line tabular-nums">
                  <div className="flex justify-between text-ink-secondary">
                    <span className="text-forest font-semibold">Catering Cash Book</span>
                    <span>
                      In: {fmt(report.cashBook.byBusiness.catering.income)} · Out:{" "}
                      {fmt(report.cashBook.byBusiness.catering.expense)}
                    </span>
                  </div>
                  <div className="flex justify-between text-ink-secondary">
                    <span className="text-farmhouse font-semibold">Farmhouse Cash Book</span>
                    <span>
                      In: {fmt(report.cashBook.byBusiness.farmhouse.income)} · Out:{" "}
                      {fmt(report.cashBook.byBusiness.farmhouse.expense)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Section 3: Events */}
          <section className="card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-line flex items-center gap-2">
              <CalendarCheck2 size={16} className="text-forest" />
              <h2 className="text-sm font-semibold text-ink">
                Events Count (Excludes Cancelled &amp; Deleted)
              </h2>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="rounded-lg bg-sidebar border border-line p-3.5">
                <div className="text-xs text-ink-muted">Total Events</div>
                <div className="text-2xl font-semibold text-ink tabular-nums mt-1">
                  {report.events.total}
                </div>
              </div>
              {effectiveScope !== "farmhouse" && (
                <div className="rounded-lg bg-forest-soft/50 border border-[#cbd8ce] p-3.5">
                  <div className="text-xs text-forest font-medium">Catering Events</div>
                  <div className="text-2xl font-semibold text-ink tabular-nums mt-1">
                    {report.events.cateringCount}
                  </div>
                </div>
              )}
              {effectiveScope !== "catering" && (
                <div className="rounded-lg bg-farmhouse-soft/70 border border-[#bddcd7] p-3.5">
                  <div className="text-xs text-farmhouse font-medium">Farmhouse Events</div>
                  <div className="text-2xl font-semibold text-ink tabular-nums mt-1">
                    {report.events.farmhouseCount}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Section 4: Salary (Combined only) */}
          {report.salary ? (
            <section className="card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-line flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Users size={16} className="text-forest" />
                  <h2 className="text-sm font-semibold text-ink">Shared Staff Salary &amp; Advances</h2>
                </div>
                <span className="text-xs text-ink-muted tabular-nums">
                  Combined only · {report.salary.employeeCount} active staff · {report.salary.monthsCovered.join(", ")}
                </span>
              </div>
              <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="rounded-lg bg-sidebar border border-line p-3.5">
                  <div className="text-xs text-ink-muted">Attendance Salary</div>
                  <div className="text-xl font-semibold text-ink tabular-nums mt-1">
                    {fmt(report.salary.totalAttendanceSalary)}
                  </div>
                </div>
                <div className="rounded-lg bg-sidebar border border-line p-3.5">
                  <div className="text-xs text-ink-muted">Advances (Upad) Paid</div>
                  <div className="text-xl font-semibold text-warning-fg tabular-nums mt-1">
                    {fmt(report.salary.totalAdvancesPaid)}
                  </div>
                </div>
                <div className="rounded-lg bg-sidebar border border-line p-3.5">
                  <div className="text-xs text-ink-muted">Net Salary Payable</div>
                  <div className="text-xl font-semibold text-success-fg tabular-nums mt-1">
                    {fmt(report.salary.netSalaryPayable)}
                  </div>
                </div>
              </div>
            </section>
          ) : (
            <p className="text-xs text-ink-muted px-0.5">
              Staff salary and advances are shared across both businesses, so they appear only in the <strong>Combined</strong> report.
            </p>
          )}

          {/* Section 5: Refundable Deposits */}
          {report.refundableDeposits && (
            <section className="card overflow-hidden border-[#bddcd7]">
              <div className="px-5 py-3.5 border-b border-[#bddcd7] bg-farmhouse-soft/45 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Shield size={16} className="text-farmhouse" />
                  <h2 className="text-sm font-semibold text-ink">Refundable Security Deposits</h2>
                </div>
                <Badge variant="farmhouse">Excluded from income &amp; billed amounts</Badge>
              </div>
              <div className="p-5 grid grid-cols-2 lg:grid-cols-4 gap-3.5 text-sm tabular-nums">
                <div>
                  <div className="text-xs text-ink-muted">Collected</div>
                  <div className="font-semibold text-ink mt-0.5">
                    {fmt(report.refundableDeposits.collected)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-ink-muted">Currently Held</div>
                  <div className="font-semibold text-farmhouse mt-0.5">
                    {fmt(report.refundableDeposits.currentlyHeld)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-ink-muted">Damage Deductions</div>
                  <div className="font-semibold text-warning-fg mt-0.5">
                    {fmt(report.refundableDeposits.deducted)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-ink-muted">Refunded</div>
                  <div className="font-semibold text-success-fg mt-0.5">
                    {fmt(report.refundableDeposits.refunded)}
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
