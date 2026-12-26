"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Save,
  Trash2,
  Pencil,
  X,
  Search,
  Users,
  Loader2,
  UserPlus,
  Phone,
  MapPin,
  IndianRupee,
  CalendarDays,
} from "lucide-react";
import { Employee, formatCurrency, formatDisplayDate, toDateStr } from "./types";
import { useConfirm } from "@/components/ui";

interface EmployeesTabProps {
  showToast: (message: string, type: "success" | "error") => void;
}

export function EmployeesTab({ showToast }: EmployeesTabProps) {
  const confirm = useConfirm();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingEmp, setEditingEmp] = useState<Employee | null>(null);
  const [form, setForm] = useState({
    name: "",
    role: "",
    mobile: "",
    address: "",
    joiningDate: toDateStr(new Date()),
    monthlySalary: "",
    status: "Active",
  });

  const loadEmployees = useCallback(async () => {
    let url = "/api/employees?";
    if (search) url += `search=${encodeURIComponent(search)}&`;
    if (statusFilter !== "all") url += `status=${statusFilter}&`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Failed");
    return (await res.json()) as Employee[];
  }, [search, statusFilter]);

  useEffect(() => {
    let active = true;
    loadEmployees()
      .then((data) => {
        if (active) {
          setEmployees(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          showToast("Failed to load employees", "error");
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [loadEmployees, showToast]);

  const refresh = async () => {
    setLoading(true);
    try {
      setEmployees(await loadEmployees());
    } catch {
      showToast("Failed to load employees", "error");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setForm({
      name: "",
      role: "",
      mobile: "",
      address: "",
      joiningDate: toDateStr(new Date()),
      monthlySalary: "",
      status: "Active",
    });
    setShowAddForm(false);
    setEditingEmp(null);
  };

  const saveEmployee = async () => {
    if (!form.name.trim()) {
      showToast("Employee name is required", "error");
      return;
    }
    if (form.monthlySalary && parseFloat(form.monthlySalary) < 0) {
      showToast("Salary cannot be negative", "error");
      return;
    }

    try {
      const payload = {
        name: form.name.trim(),
        role: form.role.trim(),
        mobile: form.mobile,
        address: form.address,
        joiningDate: form.joiningDate,
        monthlySalary: form.monthlySalary ? parseFloat(form.monthlySalary) : 0,
        status: form.status,
      };

      const res = editingEmp
        ? await fetch(`/api/employees/${editingEmp.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/employees", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed");
      }

      showToast(editingEmp ? "Employee updated" : "Employee added", "success");
      resetForm();
      await refresh();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : "Failed to save", "error");
    }
  };

  const deleteEmployee = async (id: number) => {
    const ok = await confirm({
      title: "Delete employee",
      message: "Delete this employee? This will also delete their attendance and advance records.",
      confirmLabel: "Delete employee",
      tone: "danger",
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/employees/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      showToast("Employee deleted", "success");
      await refresh();
    } catch {
      showToast("Failed to delete employee", "error");
    }
  };

  const startEdit = (emp: Employee) => {
    setEditingEmp(emp);
    setForm({
      name: emp.name,
      role: emp.role || "",
      mobile: emp.mobile,
      address: emp.address,
      joiningDate: emp.joiningDate,
      monthlySalary: String(emp.monthlySalary),
      status: emp.status,
    });
    setShowAddForm(true);
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div className="glass-card p-4" style={{ transform: "none" }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-secondary" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="form-input !pl-9 !w-[220px] !rounded-lg !py-2 !text-sm"
                placeholder="Search employees…"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="form-input !w-auto !rounded-lg !py-2 !text-sm"
            >
              <option value="all">All Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <button
            onClick={() => {
              resetForm();
              setShowAddForm(true);
            }}
            className="btn-primary !py-2"
          >
            <Plus size={16} /> Add Employee
          </button>
        </div>
      </div>

      {showAddForm && (
        <div className="glass-card p-5 animate-fade-in" style={{ transform: "none" }}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-ink flex items-center gap-2">
              <UserPlus size={16} className="text-forest" />
              {editingEmp ? "Edit Employee" : "Add New Employee"}
            </h2>
            <button onClick={resetForm} className="btn-icon !p-1.5">
              <X size={16} />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="form-label flex items-center gap-1.5">
                <Users size={13} className="text-forest" />
                Name *
              </label>
              <input
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="form-input !rounded-lg !py-2.5"
                placeholder="Employee name"
              />
            </div>
            <div>
              <label className="form-label">Job Role (not login role)</label>
              <input
                list="employee-job-roles"
                value={form.role}
                onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                className="form-input !rounded-lg !py-2.5"
                placeholder="e.g. Cook, Waiter, Caretaker"
              />
              <datalist id="employee-job-roles">
                <option value="Cook" />
                <option value="Waiter" />
                <option value="Manager" />
                <option value="Caretaker" />
                <option value="Helper" />
                <option value="Driver" />
                <option value="Decorator" />
              </datalist>
            </div>
            <div>
              <label className="form-label flex items-center gap-1.5">
                <Phone size={13} className="text-forest" />
                Mobile
              </label>
              <input
                value={form.mobile}
                onChange={(e) => setForm((p) => ({ ...p, mobile: e.target.value }))}
                className="form-input !rounded-lg !py-2.5"
                placeholder="Mobile number"
              />
            </div>
            <div>
              <label className="form-label flex items-center gap-1.5">
                <MapPin size={13} className="text-forest" />
                Address
              </label>
              <input
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                className="form-input !rounded-lg !py-2.5"
                placeholder="Address"
              />
            </div>
            <div>
              <label className="form-label flex items-center gap-1.5">
                <CalendarDays size={13} className="text-forest" />
                Joining Date
              </label>
              <input
                type="date"
                value={form.joiningDate}
                onChange={(e) => setForm((p) => ({ ...p, joiningDate: e.target.value }))}
                className="form-input !rounded-lg !py-2.5 cursor-pointer"
              />
            </div>
            <div>
              <label className="form-label flex items-center gap-1.5">
                <IndianRupee size={13} className="text-forest" />
                Monthly Salary (₹)
              </label>
              <input
                type="number"
                value={form.monthlySalary}
                onChange={(e) => setForm((p) => ({ ...p, monthlySalary: e.target.value }))}
                className="form-input !rounded-lg !py-2.5"
                placeholder="0"
                min="0"
              />
            </div>
            <div>
              <label className="form-label">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="form-input !rounded-lg !py-2.5"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button onClick={saveEmployee} className="btn-primary !py-2.5">
              <Save size={16} />
              {editingEmp ? "Update Employee" : "Save Employee"}
            </button>
          </div>
        </div>
      )}

      <div className="glass-card overflow-hidden" style={{ transform: "none" }}>
        <div className="flex items-center justify-between p-4 border-b border-line">
          <h2 className="text-base font-semibold text-ink flex items-center gap-2">
            <Users size={16} className="text-forest" />
            Employees
            <span className="text-ink-secondary text-sm font-normal ml-1">({employees.length})</span>
          </h2>
        </div>
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 size={28} className="mx-auto mb-2 text-forest animate-spin" />
            <p className="text-ink-secondary text-sm">Loading…</p>
          </div>
        ) : employees.length === 0 ? (
          <div className="p-12 text-center">
            <Users size={36} className="mx-auto mb-2 text-ink-muted" />
            <p className="text-ink-secondary text-sm">No employees found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[800px]">
              <thead>
                <tr>
                  <th style={{ width: "4%" }}>#</th>
                  <th style={{ width: "17%" }}>Name</th>
                  <th style={{ width: "12%" }}>Job Role</th>
                  <th style={{ width: "12%" }}>Mobile</th>
                  <th style={{ width: "17%" }}>Address</th>
                  <th style={{ width: "10%" }}>Joining</th>
                  <th style={{ width: "11%" }}>Salary</th>
                  <th style={{ width: "9%" }}>Status</th>
                  <th style={{ width: "8%" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp, i) => (
                  <tr key={emp.id} className="group">
                    <td className="text-ink-muted text-xs">{i + 1}</td>
                    <td className="font-medium">{emp.name}</td>
                    <td className="text-ink-secondary text-xs">{emp.role || "—"}</td>
                    <td className="text-ink-secondary text-xs">{emp.mobile || "—"}</td>
                    <td className="text-ink-secondary text-xs">{emp.address || "—"}</td>
                    <td className="text-ink-secondary text-xs">{formatDisplayDate(emp.joiningDate)}</td>
                    <td className="text-right font-semibold tabular-nums text-success-fg">
                      {formatCurrency(emp.monthlySalary)}
                    </td>
                    <td>
                      <span
                        className={`badge text-xs ${
                          emp.status === "Active"
                            ? "bg-success-bg text-success-fg border border-success-border"
                            : "bg-danger-bg text-danger-fg border border-danger-border"
                        }`}
                      >
                        {emp.status}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => startEdit(emp)}
                          className="btn-icon !p-1.5 text-info-fg hover:!text-info-fg"
                          title="Edit"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => deleteEmployee(emp.id)}
                          className="btn-icon !p-1.5 text-danger-fg hover:!text-danger-fg"
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
