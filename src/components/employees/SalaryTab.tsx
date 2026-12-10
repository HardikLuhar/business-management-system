"use client";

import { useState, useEffect, useRef } from "react";
import { Calendar, FileDown, Loader2, BarChart3, ChevronDown } from "lucide-react";
import { PortalDropdown } from "@/components/PortalDropdown";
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
          const absentCount = att.absentDays.length;
          const presentDays = totalDays - absentCount;
          const perDaySalary = att.monthlySalary / totalDays;
          const attendanceSalary = Math.round(perDaySalary * presentDays * 100) / 100;
          const totalUpad = upadMap.get(att.employeeId) || 0;
          const finalPayable = Math.round((attendanceSalary - totalUpad) * 100) / 100;

          return {
            employeeId: att.employeeId,
            employeeName: att.employeeName,
            monthlySalary: att.monthlySalary,
            presentDays,
            absentDays: absentCount,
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
          <div className="flex items-center gap-3">
            <Calendar size={16} className="text-brand-400" />
            <input
              type="month"
              value={salaryMonth}
              onChange={(e) => {
                setLoading(true);
                setSalaryMonth(e.target.value);
              }}
              className="form-input !w-auto !rounded-lg !py-2 !text-sm cursor-pointer"
            />
            <span className="text-base font-medium text-white hidden sm:inline">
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
                className="w-full text-left px-3 py-2 text-sm rounded-lg text-surface-100 hover:bg-surface-600/60 transition-colors cursor-pointer"
              >
                All Employees
              </button>
              <div className="border-t border-surface-500/30 my-1" />
              {salaryData.map((row) => (
                <button
                  key={row.employeeId}
                  onClick={() => doExport("salary_single", row.employeeId)}
                  className="w-full text-left px-3 py-2 text-sm rounded-lg text-surface-100 hover:bg-surface-600/60 transition-colors cursor-pointer"
                >
                  {row.employeeName}
                </button>
              ))}
            </PortalDropdown>
          </div>
        </div>
      </div>

      <div className="glass-card overflow-hidden" style={{ transform: "none" }}>
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 size={28} className="mx-auto mb-2 text-brand-400 animate-spin" />
            <p className="text-surface-200 text-sm">Generating salary report…</p>
          </div>
        ) : salaryData.length === 0 ? (
          <div className="p-12 text-center">
            <BarChart3 size={36} className="mx-auto mb-2 text-surface-300" />
            <p className="text-surface-200 text-sm">No active employees found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[900px]">
              <thead>
                <tr>
                  <th style={{ width: "5%" }}>#</th>
                  <th style={{ width: "18%" }}>Employee</th>
                  <th style={{ width: "12%" }}>Monthly Salary</th>
                  <th style={{ width: "8%" }}>Present</th>
                  <th style={{ width: "8%" }}>Absent</th>
                  <th style={{ width: "12%" }}>Per Day</th>
                  <th style={{ width: "13%" }}>Att. Salary</th>
                  <th style={{ width: "11%" }}>Total Upad</th>
                  <th style={{ width: "13%" }}>Final Payable</th>
                </tr>
              </thead>
              <tbody>
                {salaryData.map((row, i) => (
                  <tr key={row.employeeId}>
                    <td className="text-surface-300 text-xs">{i + 1}</td>
                    <td className="font-medium">{row.employeeName}</td>
                    <td className="text-right tabular-nums">{formatCurrency(row.monthlySalary)}</td>
                    <td className="text-center font-semibold text-emerald-400">{row.presentDays}</td>
                    <td className="text-center font-semibold text-red-400">{row.absentDays}</td>
                    <td className="text-right tabular-nums text-surface-200 text-xs">
                      {formatCurrency(row.perDaySalary)}
                    </td>
                    <td className="text-right tabular-nums font-medium">{formatCurrency(row.attendanceSalary)}</td>
                    <td className="text-right tabular-nums text-amber-400 font-medium">
                      {row.totalUpad > 0 ? `- ${formatCurrency(row.totalUpad)}` : "—"}
                    </td>
                    <td
                      className={`text-right tabular-nums font-bold ${
                        row.finalPayable >= 0 ? "text-emerald-400" : "text-red-400"
                      }`}
                    >
                      {formatCurrency(row.finalPayable)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex items-center justify-end p-4 border-t border-surface-500/20 bg-surface-800/40">
              <div className="text-right">
                <span className="text-surface-200 text-sm mr-4">Grand Total Payable:</span>
                <span
                  className={`text-xl font-bold tabular-nums ${
                    grandTotalPayable >= 0 ? "text-emerald-400" : "text-red-400"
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
