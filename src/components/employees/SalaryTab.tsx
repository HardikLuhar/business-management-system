"use client";

import { useState, useEffect, useRef } from "react";
import { Calendar, FileDown, Loader2, BarChart3, ChevronDown } from "lucide-react";
import { PortalDropdown } from "@/components/PortalDropdown";
import { parseAttendanceStatusMap, summarizeAttendance } from "@/lib/attendance";
import {
  AttendanceRow,
  SalaryAdvance,
  SalaryRow,
  formatCurrency,
  formatMonth,
  getDaysInMonth,
  toMonthStr,
} from "./types";

interface SalaryTabProps {
  showToast: (message: string, type: "success" | "error") => void;
}

export function SalaryTab({ showToast }: SalaryTabProps) {
  const [salaryMonth, setSalaryMonth] = useState(toMonthStr(new Date()));
  const [salaryData, setSalaryData] = useState<SalaryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    const totalDays = getDaysInMonth(salaryMonth);

    Promise.all([
      fetch(`/api/employees/attendance?month=${salaryMonth}`).then((r) => {
        if (!r.ok) throw new Error("Failed");
        return r.json();
      }),
      fetch(`/api/employees/upad?month=${salaryMonth}`).then((r) => {
        if (!r.ok) throw new Error("Failed");
        return r.json();
      }),
    ])
      .then(([attRows, upadRows]: [AttendanceRow[], SalaryAdvance[]]) => {
        if (!active) return;
        const upadMap = new Map<number, number>();
        for (const u of upadRows) {
          upadMap.set(u.employeeId, (upadMap.get(u.employeeId) || 0) + u.amount);
        }
        const rows: SalaryRow[] = attRows.map((att) => {
          const statusMap = parseAttendanceStatusMap(att.statusJson, att.absentDays);
          const summary = summarizeAttendance(statusMap, totalDays);
          const perDaySalary = att.monthlySalary / totalDays;
          const attendanceSalary = Math.round(perDaySalary * summary.paidDays * 100) / 100;
          const totalUpad = upadMap.get(att.employeeId) || 0;
          const finalPayable = Math.round((attendanceSalary - totalUpad) * 100) / 100;

          return {
            employeeId: att.employeeId,
            employeeName: att.employeeName,
            employeeRole: att.employeeRole || "",
            monthlySalary: att.monthlySalary,
            presentDays: summary.presentDays,
            absentDays: summary.absentDays,
            halfDays: summary.halfDays,
            leaveDays: summary.leaveDays,
            paidDays: summary.paidDays,
            perDaySalary: Math.round(perDaySalary * 100) / 100,
            attendanceSalary,
            totalUpad,
            finalPayable,
          };
        });
        setSalaryData(rows);
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          showToast("Failed to generate salary report", "error");
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [salaryMonth, showToast]);

  const doExport = (type: string, employeeId?: number) => {
    let url = `/api/employees/export?type=${type}&month=${salaryMonth}`;
    if (employeeId) url += `&employeeId=${employeeId}`;
    window.open(url, "_blank");
    setShowExportMenu(false);
  };

  const totalDays = getDaysInMonth(salaryMonth);
  const grandTotalPayable = salaryData.reduce((s, r) => s + r.finalPayable, 0);

  return (
    <div className="animate-fade-in space-y-6">
      <div className="glass-card p-4" style={{ transform: "none" }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <Calendar size={16} className="text-forest" />
            <input
              type="month"
              value={salaryMonth}
              onChange={(e) => {
                setLoading(true);
                setSalaryMonth(e.target.value);
              }}
              className="form-input !w-auto !rounded-lg !py-2 !text-sm cursor-pointer"
            />
            <span className="text-base font-medium text-ink hidden sm:inline">
              {formatMonth(salaryMonth)} ({totalDays} days)
            </span>
          </div>
          <div>
            <button
              ref={exportBtnRef}
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="btn-primary !py-2 cursor-pointer"
            >
              <FileDown size={16} /> Export
              <ChevronDown size={14} />
            </button>
            <PortalDropdown
              isOpen={showExportMenu}
              onClose={() => setShowExportMenu(false)}
              triggerRef={exportBtnRef}
              width={224}
            >
              <button
                onClick={() => doExport("salary_all")}
                className="w-full text-left px-3 py-2 text-sm rounded-lg text-ink hover:bg-subtle/60 transition-colors cursor-pointer"
              >
                All Employees
              </button>
              <div className="border-t border-line my-1" />
              {salaryData.map((row) => (
                <button
                  key={row.employeeId}
                  onClick={() => doExport("salary_single", row.employeeId)}
                  className="w-full text-left px-3 py-2 text-sm rounded-lg text-ink hover:bg-subtle/60 transition-colors cursor-pointer"
                >
                  {row.employeeName}
                </button>
              ))}
            </PortalDropdown>
          </div>
        </div>
        <p className="text-xs text-ink-muted mt-2">
          Salary rule: Leave = paid · Half Day = 0.5 day paid · Absent = unpaid.
        </p>
      </div>

      <div className="glass-card overflow-hidden" style={{ transform: "none" }}>
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 size={28} className="mx-auto mb-2 text-forest animate-spin" />
            <p className="text-ink-secondary text-sm">Generating salary report…</p>
          </div>
        ) : salaryData.length === 0 ? (
          <div className="p-12 text-center">
            <BarChart3 size={36} className="mx-auto mb-2 text-ink-muted" />
            <p className="text-ink-secondary text-sm">No active employees found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[1000px]">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Employee</th>
                  <th>Role</th>
                  <th className="text-right">Monthly Salary</th>
                  <th className="text-center">P</th>
                  <th className="text-center">A</th>
                  <th className="text-center">HD</th>
                  <th className="text-center">L</th>
                  <th className="text-center">Paid</th>
                  <th className="text-right">Att. Salary</th>
                  <th className="text-right">Total Upad</th>
                  <th className="text-right">Final Payable</th>
                </tr>
              </thead>
              <tbody>
                {salaryData.map((row, i) => (
                  <tr key={row.employeeId}>
                    <td className="text-ink-muted text-xs">{i + 1}</td>
                    <td className="font-medium">{row.employeeName}</td>
                    <td className="text-ink-secondary text-xs">{row.employeeRole || "—"}</td>
                    <td className="text-right tabular-nums">{formatCurrency(row.monthlySalary)}</td>
                    <td className="text-center font-semibold text-success-fg">{row.presentDays}</td>
                    <td className="text-center font-semibold text-danger-fg">{row.absentDays}</td>
                    <td className="text-center font-semibold text-warning-fg">{row.halfDays}</td>
                    <td className="text-center font-semibold text-info-fg">{row.leaveDays}</td>
                    <td className="text-center font-bold text-ink">{row.paidDays}</td>
                    <td className="text-right tabular-nums font-medium">{formatCurrency(row.attendanceSalary)}</td>
                    <td className="text-right tabular-nums text-warning-fg font-medium">
                      {row.totalUpad > 0 ? `- ${formatCurrency(row.totalUpad)}` : "—"}
                    </td>
                    <td
                      className={`text-right tabular-nums font-bold ${
                        row.finalPayable >= 0 ? "text-success-fg" : "text-danger-fg"
                      }`}
                    >
                      {formatCurrency(row.finalPayable)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex items-center justify-end p-4 border-t border-line bg-sidebar/60">
              <div className="text-right">
                <span className="text-ink-secondary text-sm mr-4">Grand Total Payable:</span>
                <span
                  className={`text-xl font-bold tabular-nums ${
                    grandTotalPayable >= 0 ? "text-success-fg" : "text-danger-fg"
                  }`}
                >
                  {formatCurrency(grandTotalPayable)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
