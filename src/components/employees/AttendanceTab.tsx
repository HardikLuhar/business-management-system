"use client";

import { useState, useEffect, useRef } from "react";
import { Save, Calendar, FileDown, Loader2, ClipboardList, ChevronDown } from "lucide-react";
import { PortalDropdown } from "@/components/PortalDropdown";
import {
  ATTENDANCE_STATUS_CYCLE,
  buildAbsentDaysFromStatus,
  parseAttendanceStatusMap,
  summarizeAttendance,
  type AttendanceStatus,
} from "@/lib/attendance";
import { AttendanceRow, formatMonth, getDaysInMonth, toMonthStr } from "./types";

interface AttendanceTabProps {
  showToast: (message: string, type: "success" | "error") => void;
}

const STATUS_STYLE: Record<AttendanceStatus, { label: string; cls: string; title: string }> = {
  Present: {
    label: "✓",
    cls: "text-success-fg/75 hover:bg-success-bg",
    title: "Present (click for Absent)",
  },
  Absent: {
    label: "A",
    cls: "bg-danger-bg text-danger-fg hover:bg-[#fee2e2]",
    title: "Absent — unpaid (click for Half Day)",
  },
  HalfDay: {
    label: "HD",
    cls: "bg-warning-bg text-warning-fg hover:bg-amber-500/30",
    title: "Half Day — 0.5 day paid (click for Leave)",
  },
  Leave: {
    label: "L",
    cls: "bg-info-bg text-info-fg hover:bg-blue-500/30",
    title: "Leave — paid (click for Present)",
  },
};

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
          setAttData(
            data.map((row) => ({
              ...row,
              statusJson: parseAttendanceStatusMap(row.statusJson, row.absentDays),
            }))
          );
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

  const cycleDayStatus = (employeeId: number, day: number) => {
    setAttData((prev) =>
      prev.map((row) => {
        if (row.employeeId !== employeeId) return row;
        const map = { ...row.statusJson };
        const key = String(day);
        const current = (map[key] as AttendanceStatus) || "Present";
        const nextIdx = (ATTENDANCE_STATUS_CYCLE.indexOf(current) + 1) % ATTENDANCE_STATUS_CYCLE.length;
        const next = ATTENDANCE_STATUS_CYCLE[nextIdx];
        if (next === "Present") delete map[key];
        else map[key] = next;
        return {
          ...row,
          statusJson: map,
          absentDays: buildAbsentDaysFromStatus(map),
        };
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
            statusJson: row.statusJson,
            absentDays: buildAbsentDaysFromStatus(row.statusJson),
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
          <div className="flex items-center gap-3 flex-wrap">
            <Calendar size={16} className="text-forest" />
            <input
              type="month"
              value={attMonth}
              onChange={(e) => {
                setLoading(true);
                setAttMonth(e.target.value);
              }}
              className="form-input !w-auto !rounded-lg !py-2 !text-sm cursor-pointer"
            />
            <span className="text-base font-medium text-ink hidden sm:inline">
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
                  className="w-full text-left px-3 py-2 text-sm rounded-lg text-ink hover:bg-subtle/60 transition-colors cursor-pointer"
                >
                  All Employees
                </button>
                <div className="border-t border-line my-1" />
                {attData.map((row) => (
                  <button
                    key={row.employeeId}
                    onClick={() => doExport("attendance_single", row.employeeId)}
                    className="w-full text-left px-3 py-2 text-sm rounded-lg text-ink hover:bg-subtle/60 transition-colors cursor-pointer"
                  >
                    {row.employeeName}
                  </button>
                ))}
              </PortalDropdown>
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 mt-3 pt-3 border-t border-line text-xs text-ink-secondary">
          <span>Click any cell to cycle:</span>
          <span className="text-success-fg font-semibold">✓ Present (paid)</span>
          <span className="text-danger-fg font-semibold">A Absent (unpaid)</span>
          <span className="text-warning-fg font-semibold">HD Half Day (0.5 paid)</span>
          <span className="text-info-fg font-semibold">L Leave (paid)</span>
        </div>
      </div>

      <div className="glass-card overflow-hidden" style={{ transform: "none" }}>
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 size={28} className="mx-auto mb-2 text-forest animate-spin" />
            <p className="text-ink-secondary text-sm">Loading attendance…</p>
          </div>
        ) : attData.length === 0 ? (
          <div className="p-12 text-center">
            <ClipboardList size={36} className="mx-auto mb-2 text-ink-muted" />
            <p className="text-ink-secondary text-sm">No active employees found. Add employees first.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 !bg-card" style={{ minWidth: "150px" }}>
                    Employee
                  </th>
                  {Array.from({ length: totalDays }, (_, i) => (
                    <th
                      key={i + 1}
                      style={{ minWidth: "34px", padding: "0.5rem 0.2rem" }}
                      className="text-center"
                    >
                      {i + 1}
                    </th>
                  ))}
                  <th style={{ minWidth: "42px" }} className="text-center">P</th>
                  <th style={{ minWidth: "42px" }} className="text-center">A</th>
                  <th style={{ minWidth: "42px" }} className="text-center">HD</th>
                  <th style={{ minWidth: "42px" }} className="text-center">L</th>
                  <th style={{ minWidth: "52px" }} className="text-center">Paid</th>
                </tr>
              </thead>
              <tbody>
                {attData.map((row) => {
                  const summary = summarizeAttendance(row.statusJson, totalDays);

                  return (
                    <tr key={row.employeeId}>
                      <td className="sticky left-0 z-10 bg-card backdrop-blur-sm text-sm whitespace-nowrap">
                        <div className="font-medium">{row.employeeName}</div>
                        {row.employeeRole && (
                          <div className="text-[10px] text-ink-muted">{row.employeeRole}</div>
                        )}
                      </td>
                      {Array.from({ length: totalDays }, (_, i) => {
                        const day = i + 1;
                        const status = (row.statusJson[String(day)] as AttendanceStatus) || "Present";
                        const style = STATUS_STYLE[status] || STATUS_STYLE.Present;
                        return (
                          <td key={day} className="text-center !p-0">
                            <button
                              onClick={() => cycleDayStatus(row.employeeId, day)}
                              className={`w-full h-full py-2 px-1 text-[11px] font-bold transition-all duration-150 cursor-pointer ${style.cls}`}
                              title={style.title}
                            >
                              {style.label}
                            </button>
                          </td>
                        );
                      })}
                      <td className="text-center text-xs font-semibold text-success-fg">
                        {summary.presentDays}
                      </td>
                      <td className="text-center text-xs font-semibold text-danger-fg">
                        {summary.absentDays}
                      </td>
                      <td className="text-center text-xs font-semibold text-warning-fg">
                        {summary.halfDays}
                      </td>
                      <td className="text-center text-xs font-semibold text-info-fg">
                        {summary.leaveDays}
                      </td>
                      <td className="text-center text-xs font-bold text-ink">
                        {summary.paidDays}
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
