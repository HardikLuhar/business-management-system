"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Save, Trash2, Pencil, X, Calendar, FileDown, Check, Loader2, Wallet, ChevronDown } from "lucide-react";
import { PortalDropdown } from "@/components/PortalDropdown";
import { useConfirm } from "@/components/ui";
import {
  Employee,
  SalaryAdvance,
  formatCurrency,
  formatDisplayDate,
  formatMonth,
  toDateStr,
  toMonthStr,
} from "./types";

interface UpadTabProps {
  activeEmployees: Employee[];
  showToast: (message: string, type: "success" | "error") => void;
}

export function UpadTab({ activeEmployees, showToast }: UpadTabProps) {
  const confirm = useConfirm();
  const [upadMonth, setUpadMonth] = useState(toMonthStr(new Date()));
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [upadList, setUpadList] = useState<SalaryAdvance[]>([]);
  const [loading, setLoading] = useState(true);
  const [upadForm, setUpadForm] = useState({
    date: toDateStr(new Date()),
    employeeId: "",
    amount: "",
    notes: "",
  });
  const [editingUpad, setEditingUpad] = useState<SalaryAdvance | null>(null);
  const [editForm, setEditForm] = useState({
    date: "",
    employeeId: "",
    amount: "",
    notes: "",
  });
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportBtnRef = useRef<HTMLButtonElement>(null);

  const loadUpad = useCallback(async () => {
    let url = `/api/employees/upad?month=${upadMonth}`;
    if (employeeFilter) url += `&employeeId=${employeeFilter}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Failed");
    return (await res.json()) as SalaryAdvance[];
  }, [upadMonth, employeeFilter]);

  useEffect(() => {
    let active = true;
    loadUpad()
      .then((data) => {
        if (active) {
          setUpadList(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          showToast("Failed to load advances", "error");
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [loadUpad, showToast]);

  const refresh = async () => {
    setLoading(true);
    try {
      setUpadList(await loadUpad());
    } catch {
      showToast("Failed to load advances", "error");
    } finally {
      setLoading(false);
    }
  };

  const saveUpad = async () => {
    if (!upadForm.employeeId) {
      showToast("Select an employee", "error");
      return;
    }
    if (!upadForm.amount || parseFloat(upadForm.amount) <= 0) {
      showToast("Amount must be greater than zero", "error");
      return;
    }
    try {
      const res = await fetch("/api/employees/upad", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: parseInt(upadForm.employeeId),
          date: upadForm.date,
          amount: parseFloat(upadForm.amount),
          notes: upadForm.notes,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed");
      }
      showToast("Advance recorded", "success");
      setUpadForm({ date: toDateStr(new Date()), employeeId: "", amount: "", notes: "" });
      await refresh();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : "Failed to save", "error");
    }
  };

  const startEdit = (adv: SalaryAdvance) => {
    setEditingUpad(adv);
    setEditForm({
      date: adv.date,
      employeeId: String(adv.employeeId),
      amount: String(adv.amount),
      notes: adv.notes,
    });
  };

  const saveEdit = async () => {
    if (!editingUpad) return;
    if (!editForm.amount || parseFloat(editForm.amount) <= 0) {
      showToast("Amount must be greater than zero", "error");
      return;
    }
    try {
      const res = await fetch(`/api/employees/upad/${editingUpad.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: parseInt(editForm.employeeId),
          date: editForm.date,
          amount: parseFloat(editForm.amount),
          notes: editForm.notes,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      showToast("Advance updated", "success");
      setEditingUpad(null);
      await refresh();
    } catch {
      showToast("Failed to update advance", "error");
    }
  };

  const deleteUpad = async (id: number) => {
    const ok = await confirm({
      title: "Delete advance record",
      message: "Delete this advance (upad) record?",
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/employees/upad/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      showToast("Advance deleted", "success");
      await refresh();
    } catch {
      showToast("Failed to delete advance", "error");
    }
  };

  const doExport = (type: string, employeeId?: number) => {
    let url = `/api/employees/export?type=${type}&month=${upadMonth}`;
    if (employeeId) url += `&employeeId=${employeeId}`;
    window.open(url, "_blank");
    setShowExportMenu(false);
  };

  const upadTotals = upadList.reduce<Record<number, number>>((acc, adv) => {
    acc[adv.employeeId] = (acc[adv.employeeId] || 0) + adv.amount;
    return acc;
  }, {});

  return (
    <div className="animate-fade-in space-y-6">
      <div className="glass-card p-5" style={{ transform: "none" }}>
        <h2 className="text-base font-semibold text-ink flex items-center gap-2 mb-4">
          <Wallet size={16} className="text-forest" />
          Record Advance (ઉપાડ)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div>
            <label className="form-label">Date</label>
            <input
              type="date"
              value={upadForm.date}
              onChange={(e) => setUpadForm((p) => ({ ...p, date: e.target.value }))}
              className="form-input !rounded-lg !py-2.5 cursor-pointer"
            />
          </div>
          <div>
            <label className="form-label">Employee *</label>
            <select
              value={upadForm.employeeId}
              onChange={(e) => setUpadForm((p) => ({ ...p, employeeId: e.target.value }))}
              className="form-input !rounded-lg !py-2.5"
            >
              <option value="">Select employee</option>
              {activeEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label">Amount (₹) *</label>
            <input
              type="number"
              value={upadForm.amount}
              onChange={(e) => setUpadForm((p) => ({ ...p, amount: e.target.value }))}
              className="form-input !rounded-lg !py-2.5"
              placeholder="0.00"
              min="1"
            />
          </div>
          <div>
            <label className="form-label">Notes</label>
            <input
              value={upadForm.notes}
              onChange={(e) => setUpadForm((p) => ({ ...p, notes: e.target.value }))}
              className="form-input !rounded-lg !py-2.5"
              placeholder="Optional notes"
            />
          </div>
          <div className="flex items-end">
            <button onClick={saveUpad} className="btn-primary !py-2.5 w-full justify-center">
              <Save size={16} /> Save
            </button>
          </div>
        </div>
      </div>

      <div className="glass-card p-4" style={{ transform: "none" }}>
        <div className="flex flex-wrap items-center gap-3">
          <Calendar size={16} className="text-ink-secondary" />
          <input
            type="month"
            value={upadMonth}
            onChange={(e) => setUpadMonth(e.target.value)}
            className="form-input !w-auto !rounded-lg !py-2 !text-sm cursor-pointer"
          />
          <select
            value={employeeFilter}
            onChange={(e) => setEmployeeFilter(e.target.value)}
            className="form-input !w-auto !rounded-lg !py-2 !text-sm"
          >
            <option value="">All Employees</option>
            {activeEmployees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name}
              </option>
            ))}
          </select>
          <span className="text-ink font-medium text-sm ml-auto hidden sm:inline">
            {formatMonth(upadMonth)}
          </span>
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
                onClick={() => doExport("upad_all")}
                className="w-full text-left px-3 py-2 text-sm rounded-lg text-ink hover:bg-subtle/60 transition-colors cursor-pointer"
              >
                All Employees
              </button>
              <div className="border-t border-line my-1" />
              {activeEmployees.map((emp) => (
                <button
                  key={emp.id}
                  onClick={() => doExport("upad_single", emp.id)}
                  className="w-full text-left px-3 py-2 text-sm rounded-lg text-ink hover:bg-subtle/60 transition-colors cursor-pointer"
                >
                  {emp.name}
                </button>
              ))}
            </PortalDropdown>
          </div>
        </div>
      </div>

      {Object.keys(upadTotals).length > 0 && (
        <div className="glass-card p-4" style={{ transform: "none" }}>
          <h3 className="text-sm font-semibold text-ink mb-3">Monthly Upad Summary</h3>
          <div className="flex flex-wrap gap-3">
            {Object.entries(upadTotals).map(([empId, total]) => {
              const emp = activeEmployees.find((e) => e.id === parseInt(empId));
              return (
                <div key={empId} className="px-3 py-2 rounded-lg bg-subtle/60 border border-line">
                  <span className="text-xs text-ink-secondary">{emp?.name || `#${empId}`}</span>
                  <div className="text-sm font-semibold text-warning-fg tabular-nums">{formatCurrency(total)}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="glass-card overflow-hidden" style={{ transform: "none" }}>
        <div className="flex items-center justify-between p-4 border-b border-line">
          <h2 className="text-base font-semibold text-ink flex items-center gap-2">
            <Wallet size={16} className="text-forest" />
            Advance History
            <span className="text-ink-secondary text-sm font-normal ml-1">({upadList.length})</span>
          </h2>
        </div>
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 size={28} className="mx-auto mb-2 text-forest animate-spin" />
            <p className="text-ink-secondary text-sm">Loading…</p>
          </div>
        ) : upadList.length === 0 ? (
          <div className="p-12 text-center">
            <Wallet size={36} className="mx-auto mb-2 text-ink-muted" />
            <p className="text-ink-secondary text-sm">No advance records for this period</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[600px]">
              <thead>
                <tr>
                  <th style={{ width: "5%" }}>#</th>
                  <th style={{ width: "15%" }}>Date</th>
                  <th style={{ width: "25%" }}>Employee</th>
                  <th style={{ width: "15%" }}>Amount</th>
                  <th style={{ width: "25%" }}>Notes</th>
                  <th style={{ width: "10%" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {upadList.map((adv, i) => {
                  const isEditing = editingUpad?.id === adv.id;
                  if (isEditing) {
                    return (
                      <tr key={adv.id} className="bg-subtle/40">
                        <td className="text-ink-muted text-xs">{i + 1}</td>
                        <td>
                          <input
                            type="date"
                            value={editForm.date}
                            onChange={(e) => setEditForm((p) => ({ ...p, date: e.target.value }))}
                            className="form-input !py-1.5 !px-2 !text-xs !rounded-lg cursor-pointer"
                          />
                        </td>
                        <td>
                          <select
                            value={editForm.employeeId}
                            onChange={(e) => setEditForm((p) => ({ ...p, employeeId: e.target.value }))}
                            className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                          >
                            {activeEmployees.map((emp) => (
                              <option key={emp.id} value={emp.id}>
                                {emp.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            type="number"
                            value={editForm.amount}
                            onChange={(e) => setEditForm((p) => ({ ...p, amount: e.target.value }))}
                            className="form-input !py-1.5 !px-2 !text-xs !rounded-lg text-right"
                            min="1"
                          />
                        </td>
                        <td>
                          <input
                            value={editForm.notes}
                            onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))}
                            className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                          />
                        </td>
                        <td>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={saveEdit}
                              className="btn-icon !p-1.5 text-success-fg hover:!text-success-fg"
                              title="Save"
                            >
                              <Check size={14} />
                            </button>
                            <button
                              onClick={() => setEditingUpad(null)}
                              className="btn-icon !p-1.5 text-ink-muted hover:!text-danger-fg"
                              title="Cancel"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={adv.id} className="group">
                      <td className="text-ink-muted text-xs">{i + 1}</td>
                      <td className="text-ink-secondary text-xs">{formatDisplayDate(adv.date)}</td>
                      <td className="font-medium">{adv.employee.name}</td>
                      <td className="text-right font-semibold tabular-nums text-warning-fg">
                        {formatCurrency(adv.amount)}
                      </td>
                      <td className="text-ink-secondary text-xs">{adv.notes || "—"}</td>
                      <td>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => startEdit(adv)}
                            className="btn-icon !p-1.5 text-info-fg hover:!text-info-fg"
                            title="Edit"
                            disabled={editingUpad !== null}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => deleteUpad(adv.id)}
                            className="btn-icon !p-1.5 text-danger-fg hover:!text-danger-fg"
                            title="Delete"
                            disabled={editingUpad !== null}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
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
