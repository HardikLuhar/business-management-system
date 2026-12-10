"use client";

import { useState, useEffect, useRef } from "react";
import { Save, Calendar, FileDown, Loader2, ClipboardList, ChevronDown } from "lucide-react";
import { PortalDropdown } from "@/components/PortalDropdown";
import { AttendanceRow, formatMonth, getDaysInMonth, toMonthStr } from "./types";

interface AttendanceTabProps {
  showToast: (message: string, type: "success" | "error") => void;
}

export function AttendanceTab({ showToast }: AttendanceTabProps) {
  const [attMonth, setAttMonth] = useState(toMonthStr(new Date()));
  const [attData, setAttData] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/employees/attendance?month=${attMonth}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed");
        return res.json();
      })
      .then((data: AttendanceRow[]) => {
        if (active) {
          setAttData(data);
          setDirty(false);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          showToast("Failed to load attendance", "error");
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [attMonth, showToast]);

  const toggleAbsent = (employeeId: number, day: number) => {
    setAttData((prev) =>
      prev.map((row) => {
        if (row.employeeId !== employeeId) return row;
        const has = row.absentDays.includes(day);
        const newAbsent = has
          ? row.absentDays.filter((d) => d !== day)
          : [...row.absentDays, day].sort((a, b) => a - b);
        return { ...row, absentDays: newAbsent };
      })
    );
    setDirty(true);
  };

  const saveAttendance = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/employees/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month: attMonth,
          records: attData.map((row) => ({
            employeeId: row.employeeId,
            absentDays: row.absentDays,
          })),
        }),
      });
      if (!res.ok) throw new Error("Failed");
      showToast("Attendance saved successfully", "success");
      setDirty(false);
    } catch {
      showToast("Failed to save attendance", "error");
    } finally {
      setSaving(false);
    }
  };

  const doExport = (type: string, employeeId?: number) => {
    let url = `/api/employees/export?type=${type}&month=${attMonth}`;
    if (employeeId) url += `&employeeId=${employeeId}`;
    window.open(url, "_blank");
    setShowExportMenu(false);
  };

  const totalDays = getDaysInMonth(attMonth);

  return (
    <div className="animate-fade-in space-y-6">
      <div className="glass-card p-4" style={{ transform: "none" }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Calendar size={16} className="text-brand-400" />
            <input
              type="month"
              value={attMonth}
              onChange={(e) => {
                setLoading(true);
                setAttMonth(e.target.value);
              }}
              className="form-input !w-auto !rounded-lg !py-2 !text-sm cursor-pointer"
            />
            <span className="text-base font-medium text-white hidden sm:inline">
              {formatMonth(attMonth)} ({totalDays} days)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={saveAttendance}
              disabled={saving || !dirty}
              className="btn-primary !py-2 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Saving…
                </>
              ) : (
                <>
                  <Save size={16} /> Save Attendance
                </>
              )}
            </button>
            <div>
              <button
                ref={exportBtnRef}
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="btn-secondary !py-2 cursor-pointer"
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
                  onClick={() => doExport("attendance_all")}
                  className="w-full text-left px-3 py-2 text-sm rounded-lg text-surface-100 hover:bg-surface-600/60 transition-colors cursor-pointer"
                >
                  All Employees
                </button>
                <div className="border-t border-surface-500/30 my-1" />
                {attData.map((row) => (
                  <button
                    key={row.employeeId}
                    onClick={() => doExport("attendance_single", row.employeeId)}
                    className="w-full text-left px-3 py-2 text-sm rounded-lg text-surface-100 hover:bg-surface-600/60 transition-colors cursor-pointer"
                  >
                    {row.employeeName}
                  </button>
                ))}
              </PortalDropdown>
            </div>
          </div>
        </div>
      </div>

      <div className="glass-card overflow-hidden" style={{ transform: "none" }}>
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 size={28} className="mx-auto mb-2 text-brand-400 animate-spin" />
            <p className="text-surface-200 text-sm">Loading attendance…</p>
          </div>
        ) : attData.length === 0 ? (
          <div className="p-12 text-center">
            <ClipboardList size={36} className="mx-auto mb-2 text-surface-300" />
            <p className="text-surface-200 text-sm">No active employees found. Add employees first.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 !bg-surface-800" style={{ minWidth: "140px" }}>
                    Employee
                  </th>
                  {Array.from({ length: totalDays }, (_, i) => (
                    <th
                      key={i + 1}
                      style={{ minWidth: "36px", padding: "0.5rem 0.25rem" }}
                      className="text-center"
                    >
                      {i + 1}
                    </th>
                  ))}
                  <th style={{ minWidth: "55px" }} className="text-center">
                    P
                  </th>
                  <th style={{ minWidth: "55px" }} className="text-center">
                    A
                  </th>
                </tr>
              </thead>
              <tbody>
                {attData.map((row) => {
                  const absentSet = new Set(row.absentDays);
                  const presentCount = totalDays - row.absentDays.length;

                  return (
                    <tr key={row.employeeId}>
                      <td className="sticky left-0 z-10 bg-surface-800/90 backdrop-blur-sm font-medium text-sm whitespace-nowrap">
                        {row.employeeName}
                      </td>
                      {Array.from({ length: totalDays }, (_, i) => {
                        const day = i + 1;
                        const isAbsent = absentSet.has(day);
                        return (
                          <td key={day} className="text-center !p-0">
                            <button
                              onClick={() => toggleAbsent(row.employeeId, day)}
                              className={`w-full h-full py-2 px-1 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                                isAbsent
                                  ? "bg-red-500/20 text-red-400 hover:bg-red-500/30"
                                  : "text-emerald-400/60 hover:bg-emerald-500/10"
                              }`}
                              title={isAbsent ? "Mark Present" : "Mark Absent"}
                            >
                              {isAbsent ? "✗" : "✓"}
                            </button>
                          </td>
                        );
                      })}
                      <td className="text-center text-sm font-semibold text-emerald-400">
                        {presentCount}
                      </td>
                      <td className="text-center text-sm font-semibold text-red-400">
                        {row.absentDays.length}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
