"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { PortalDropdown } from "@/components/PortalDropdown";
import {
  Plus,
  Save,
  Trash2,
  Pencil,
  X,
  Search,
  Users,
  Calendar,
  FileDown,
  Check,
  Loader2,
  UserPlus,
  ClipboardList,
  Wallet,
  BarChart3,
  ChevronDown,
  Phone,
  MapPin,
  IndianRupee,
  CalendarDays,
} from "lucide-react";

// ── Types ────────────────────────────────────────────────────────────────
interface Employee {
  id: number;
  name: string;
  mobile: string;
  address: string;
  joiningDate: string;
  monthlySalary: number;
  status: string;
  createdAt: string;
  updatedAt: string;
}

interface AttendanceRow {
  employeeId: number;
  employeeName: string;
  monthlySalary: number;
  attendanceId: number | null;
  absentDays: number[];
  statusJson: Record<string, string>;
}

interface SalaryAdvance {
  id: number;
  employeeId: number;
  employee: { id: number; name: string };
  date: string;
  amount: number;
  notes: string;
  createdAt: string;
}

interface SalaryRow {
  employeeId: number;
  employeeName: string;
  monthlySalary: number;
  presentDays: number;
  absentDays: number;
  perDaySalary: number;
  attendanceSalary: number;
  totalUpad: number;
  finalPayable: number;
}

type ActiveTab = "employees" | "attendance" | "upad" | "salary";

// ── Helpers ──────────────────────────────────────────────────────────────
function toMonthStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatMonth(monthStr: string): string {
  const [year, mon] = monthStr.split("-").map(Number);
  const d = new Date(year, mon - 1, 1);
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

function getDaysInMonth(monthStr: string): number {
  const [year, mon] = monthStr.split("-").map(Number);
  return new Date(year, mon, 0).getDate();
}

function formatCurrency(n: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
}

// ── Component ────────────────────────────────────────────────────────────
export default function EmployeesPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("employees");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // ── Employee state ──
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [empLoading, setEmpLoading] = useState(false);
  const [empSearch, setEmpSearch] = useState("");
  const [empStatusFilter, setEmpStatusFilter] = useState("all");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingEmp, setEditingEmp] = useState<Employee | null>(null);
  const [empForm, setEmpForm] = useState({
    name: "",
    mobile: "",
    address: "",
    joiningDate: toDateStr(new Date()),
    monthlySalary: "",
    status: "Active",
  });

  // ── Attendance state ──
  const [attMonth, setAttMonth] = useState(toMonthStr(new Date()));
  const [attData, setAttData] = useState<AttendanceRow[]>([]);
  const [attLoading, setAttLoading] = useState(false);
  const [attSaving, setAttSaving] = useState(false);
  const [attDirty, setAttDirty] = useState(false);

  // ── Upad state ──
  const [upadMonth, setUpadMonth] = useState(toMonthStr(new Date()));
  const [upadEmployeeFilter, setUpadEmployeeFilter] = useState("");
  const [upadList, setUpadList] = useState<SalaryAdvance[]>([]);
  const [upadLoading, setUpadLoading] = useState(false);
  const [activeEmployees, setActiveEmployees] = useState<Employee[]>([]);
  const [upadForm, setUpadForm] = useState({
    date: toDateStr(new Date()),
    employeeId: "",
    amount: "",
    notes: "",
  });
  const [editingUpad, setEditingUpad] = useState<SalaryAdvance | null>(null);
  const [upadEditForm, setUpadEditForm] = useState({
    date: "",
    employeeId: "",
    amount: "",
    notes: "",
  });

  // ── Salary state ──
  const [salaryMonth, setSalaryMonth] = useState(toMonthStr(new Date()));
  const [salaryData, setSalaryData] = useState<SalaryRow[]>([]);
  const [salaryLoading, setSalaryLoading] = useState(false);

  // ── Export state ──
  const [showExportMenu, setShowExportMenu] = useState<string | null>(null);
  const attExportBtnRef = useRef<HTMLButtonElement>(null);
  const upadExportBtnRef = useRef<HTMLButtonElement>(null);
  const salaryExportBtnRef = useRef<HTMLButtonElement>(null);

  // ── Toast ─────────────────────────────────────────────────────────────
  const showToast = useCallback((message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);



  // ═══════════════════════════════════════════════════════════════════════
  // EMPLOYEES TAB
  // ═══════════════════════════════════════════════════════════════════════
  const fetchEmployees = useCallback(async () => {
    setEmpLoading(true);
    try {
      let url = "/api/employees?";
      if (empSearch) url += `search=${encodeURIComponent(empSearch)}&`;
      if (empStatusFilter !== "all") url += `status=${empStatusFilter}&`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed");
      const data: Employee[] = await res.json();
      setEmployees(data);
    } catch {
      showToast("Failed to load employees", "error");
    } finally {
      setEmpLoading(false);
    }
  }, [empSearch, empStatusFilter, showToast]);

  const fetchActiveEmployees = useCallback(async () => {
    try {
      const res = await fetch("/api/employees?status=Active");
      if (!res.ok) throw new Error("Failed");
      const data: Employee[] = await res.json();
      setActiveEmployees(data);
    } catch {
      // silent fail
    }
  }, []);

  useEffect(() => {
    if (activeTab === "employees") fetchEmployees();
  }, [activeTab, fetchEmployees]);

  useEffect(() => {
    if (activeTab === "upad" || activeTab === "salary") fetchActiveEmployees();
  }, [activeTab, fetchActiveEmployees]);

  const resetEmpForm = () => {
    setEmpForm({
      name: "",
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
    if (!empForm.name.trim()) {
      showToast("Employee name is required", "error");
      return;
    }
    if (empForm.monthlySalary && parseFloat(empForm.monthlySalary) < 0) {
      showToast("Salary cannot be negative", "error");
      return;
    }

    try {
      const payload = {
        name: empForm.name.trim(),
        mobile: empForm.mobile,
        address: empForm.address,
        joiningDate: empForm.joiningDate,
        monthlySalary: empForm.monthlySalary ? parseFloat(empForm.monthlySalary) : 0,
        status: empForm.status,
      };

      let res;
      if (editingEmp) {
        res = await fetch(`/api/employees/${editingEmp.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch("/api/employees", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed");
      }

      showToast(editingEmp ? "Employee updated" : "Employee added", "success");
      resetEmpForm();
      fetchEmployees();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to save";
      showToast(msg, "error");
    }
  };

  const deleteEmployee = async (id: number) => {
    if (!confirm("Delete this employee? This will also delete their attendance and advance records.")) return;
    try {
      const res = await fetch(`/api/employees/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      showToast("Employee deleted", "success");
      fetchEmployees();
    } catch {
      showToast("Failed to delete employee", "error");
    }
  };

  const startEditEmp = (emp: Employee) => {
    setEditingEmp(emp);
    setEmpForm({
      name: emp.name,
      mobile: emp.mobile,
      address: emp.address,
      joiningDate: emp.joiningDate,
      monthlySalary: String(emp.monthlySalary),
      status: emp.status,
    });
    setShowAddForm(true);
  };

  // ═══════════════════════════════════════════════════════════════════════
  // ATTENDANCE TAB
  // ═══════════════════════════════════════════════════════════════════════
  const fetchAttendance = useCallback(async () => {
    setAttLoading(true);
    try {
      const res = await fetch(`/api/employees/attendance?month=${attMonth}`);
      if (!res.ok) throw new Error("Failed");
      const data: AttendanceRow[] = await res.json();
      setAttData(data);
      setAttDirty(false);
    } catch {
      showToast("Failed to load attendance", "error");
    } finally {
      setAttLoading(false);
    }
  }, [attMonth, showToast]);

  useEffect(() => {
    if (activeTab === "attendance") fetchAttendance();
  }, [activeTab, fetchAttendance]);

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
    setAttDirty(true);
  };

  const saveAttendance = async () => {
    setAttSaving(true);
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
      setAttDirty(false);
    } catch {
      showToast("Failed to save attendance", "error");
    } finally {
      setAttSaving(false);
    }
  };

  // ═══════════════════════════════════════════════════════════════════════
  // UPAD TAB
  // ═══════════════════════════════════════════════════════════════════════
  const fetchUpad = useCallback(async () => {
    setUpadLoading(true);
    try {
      let url = `/api/employees/upad?month=${upadMonth}`;
      if (upadEmployeeFilter) url += `&employeeId=${upadEmployeeFilter}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed");
      const data: SalaryAdvance[] = await res.json();
      setUpadList(data);
    } catch {
      showToast("Failed to load advances", "error");
    } finally {
      setUpadLoading(false);
    }
  }, [upadMonth, upadEmployeeFilter, showToast]);

  useEffect(() => {
    if (activeTab === "upad") fetchUpad();
  }, [activeTab, fetchUpad]);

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
      fetchUpad();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to save";
      showToast(msg, "error");
    }
  };

  const startEditUpad = (adv: SalaryAdvance) => {
    setEditingUpad(adv);
    setUpadEditForm({
      date: adv.date,
      employeeId: String(adv.employeeId),
      amount: String(adv.amount),
      notes: adv.notes,
    });
  };

  const saveEditUpad = async () => {
    if (!editingUpad) return;
    if (!upadEditForm.amount || parseFloat(upadEditForm.amount) <= 0) {
      showToast("Amount must be greater than zero", "error");
      return;
    }
    try {
      const res = await fetch(`/api/employees/upad/${editingUpad.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: parseInt(upadEditForm.employeeId),
          date: upadEditForm.date,
          amount: parseFloat(upadEditForm.amount),
          notes: upadEditForm.notes,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      showToast("Advance updated", "success");
      setEditingUpad(null);
      fetchUpad();
    } catch {
      showToast("Failed to update advance", "error");
    }
  };

  const deleteUpad = async (id: number) => {
    if (!confirm("Delete this advance record?")) return;
    try {
      const res = await fetch(`/api/employees/upad/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      showToast("Advance deleted", "success");
      fetchUpad();
    } catch {
      showToast("Failed to delete advance", "error");
    }
  };

  // ── Upad totals by employee ──
  const upadTotals = upadList.reduce<Record<number, number>>((acc, adv) => {
    acc[adv.employeeId] = (acc[adv.employeeId] || 0) + adv.amount;
    return acc;
  }, {});

  // ═══════════════════════════════════════════════════════════════════════
  // SALARY REPORT TAB
  // ═══════════════════════════════════════════════════════════════════════
  const fetchSalaryReport = useCallback(async () => {
    setSalaryLoading(true);
    try {
      const totalDays = getDaysInMonth(salaryMonth);

      // Fetch attendance
      const attRes = await fetch(`/api/employees/attendance?month=${salaryMonth}`);
      if (!attRes.ok) throw new Error("Failed");
      const attRows: AttendanceRow[] = await attRes.json();

      // Fetch upad
      const upadRes = await fetch(`/api/employees/upad?month=${salaryMonth}`);
      if (!upadRes.ok) throw new Error("Failed");
      const upadRows: SalaryAdvance[] = await upadRes.json();

      // Aggregate upad by employee
      const upadMap = new Map<number, number>();
      for (const u of upadRows) {
        upadMap.set(u.employeeId, (upadMap.get(u.employeeId) || 0) + u.amount);
      }

      // Build salary rows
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
    } catch {
      showToast("Failed to generate salary report", "error");
    } finally {
      setSalaryLoading(false);
    }
  }, [salaryMonth, showToast]);

  useEffect(() => {
    if (activeTab === "salary") fetchSalaryReport();
  }, [activeTab, fetchSalaryReport]);

  // ── Export handler ──
  const doExport = (type: string, employeeId?: number) => {
    let month = salaryMonth;
    if (type.includes("attendance")) month = attMonth;
    else if (type.includes("upad")) month = upadMonth;
    let url = `/api/employees/export?type=${type}&month=${month}`;
    if (employeeId) url += `&employeeId=${employeeId}`;
    window.open(url, "_blank");
    setShowExportMenu(null);
  };

  // ── Computed ──
  const totalDaysInAttMonth = getDaysInMonth(attMonth);
  const totalDaysInSalaryMonth = getDaysInMonth(salaryMonth);
  const grandTotalPayable = salaryData.reduce((s, r) => s + r.finalPayable, 0);

  // ── Render ────────────────────────────────────────────────────────────
  return (
    <div className="p-6 md:p-8 max-w-[1600px] mx-auto">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 toast ${
            toast.type === "success" ? "toast-success" : "toast-error"
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-2 h-8 rounded-full bg-gradient-to-b from-violet-400 to-fuchsia-400" />
          <h1 className="text-3xl font-bold text-white">
            <span className="gradient-text">Employee Management</span>
          </h1>
        </div>
        <p className="text-surface-200 ml-5 text-sm">
          Manage employees, attendance, advances &amp; salary
        </p>
      </div>

      {/* ── Tab Navigation ─────────────────────────────────────────── */}
      <div className="glass-card mb-6 overflow-hidden" style={{ transform: "none" }}>
        <div className="flex">
          {([
            { key: "employees" as const, label: "Employees", icon: UserPlus },
            { key: "attendance" as const, label: "Attendance", icon: ClipboardList },
            { key: "upad" as const, label: "Upad", icon: Wallet },
            { key: "salary" as const, label: "Salary Report", icon: BarChart3 },
          ]).map((tab, idx) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 flex items-center justify-center gap-2 py-4 px-4 text-sm font-semibold uppercase tracking-wider transition-all duration-300 border-b-2 ${
                activeTab === tab.key
                  ? "border-brand-500 text-brand-400 bg-brand-500/5"
                  : "border-transparent text-surface-200 hover:text-surface-100 hover:bg-surface-700/30"
              }`}
            >
              <tab.icon size={17} />
              <span className="hidden sm:inline">{tab.label}</span>
              {idx < 3 && <span className="sr-only">, </span>}
            </button>
          ))}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* ═══  TAB 1: EMPLOYEES  ════════════════════════════════════════ */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      {activeTab === "employees" && (
        <div className="animate-fade-in space-y-6">
          {/* Toolbar */}
          <div className="glass-card p-4" style={{ transform: "none" }}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-200" />
                  <input
                    type="text"
                    value={empSearch}
                    onChange={(e) => setEmpSearch(e.target.value)}
                    className="form-input !pl-9 !w-[220px] !rounded-lg !py-2 !text-sm"
                    placeholder="Search employees…"
                  />
                </div>
                <select
                  value={empStatusFilter}
                  onChange={(e) => setEmpStatusFilter(e.target.value)}
                  className="form-input !w-auto !rounded-lg !py-2 !text-sm"
                >
                  <option value="all">All Status</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <button
                onClick={() => {
                  resetEmpForm();
                  setShowAddForm(true);
                }}
                className="btn-primary !py-2"
              >
                <Plus size={16} /> Add Employee
              </button>
            </div>
          </div>

          {/* Add/Edit Form */}
          {showAddForm && (
            <div className="glass-card p-5 animate-fade-in" style={{ transform: "none" }}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <UserPlus size={16} className="text-brand-400" />
                  {editingEmp ? "Edit Employee" : "Add New Employee"}
                </h2>
                <button onClick={resetEmpForm} className="btn-icon !p-1.5">
                  <X size={16} />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="form-label flex items-center gap-1.5">
                    <Users size={13} className="text-brand-400" />
                    Name *
                  </label>
                  <input
                    value={empForm.name}
                    onChange={(e) => setEmpForm((p) => ({ ...p, name: e.target.value }))}
                    className="form-input !rounded-lg !py-2.5"
                    placeholder="Employee name"
                  />
                </div>
                <div>
                  <label className="form-label flex items-center gap-1.5">
                    <Phone size={13} className="text-brand-400" />
                    Mobile
                  </label>
                  <input
                    value={empForm.mobile}
                    onChange={(e) => setEmpForm((p) => ({ ...p, mobile: e.target.value }))}
                    className="form-input !rounded-lg !py-2.5"
                    placeholder="Mobile number"
                  />
                </div>
                <div>
                  <label className="form-label flex items-center gap-1.5">
                    <MapPin size={13} className="text-brand-400" />
                    Address
                  </label>
                  <input
                    value={empForm.address}
                    onChange={(e) => setEmpForm((p) => ({ ...p, address: e.target.value }))}
                    className="form-input !rounded-lg !py-2.5"
                    placeholder="Address"
                  />
                </div>
                <div>
                  <label className="form-label flex items-center gap-1.5">
                    <CalendarDays size={13} className="text-brand-400" />
                    Joining Date
                  </label>
                  <input
                    type="date"
                    value={empForm.joiningDate}
                    onChange={(e) => setEmpForm((p) => ({ ...p, joiningDate: e.target.value }))}
                    className="form-input !rounded-lg !py-2.5 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="form-label flex items-center gap-1.5">
                    <IndianRupee size={13} className="text-brand-400" />
                    Monthly Salary (₹)
                  </label>
                  <input
                    type="number"
                    value={empForm.monthlySalary}
                    onChange={(e) => setEmpForm((p) => ({ ...p, monthlySalary: e.target.value }))}
                    className="form-input !rounded-lg !py-2.5"
                    placeholder="0"
                    min="0"
                  />
                </div>
                <div>
                  <label className="form-label">Status</label>
                  <select
                    value={empForm.status}
                    onChange={(e) => setEmpForm((p) => ({ ...p, status: e.target.value }))}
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

          {/* Employee List */}
          <div className="glass-card overflow-hidden" style={{ transform: "none" }}>
            <div className="flex items-center justify-between p-4 border-b border-surface-500/20">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Users size={16} className="text-brand-400" />
                Employees
                <span className="text-surface-200 text-sm font-normal ml-1">
                  ({employees.length})
                </span>
              </h2>
            </div>
            {empLoading ? (
              <div className="p-12 text-center">
                <Loader2 size={28} className="mx-auto mb-2 text-brand-400 animate-spin" />
                <p className="text-surface-200 text-sm">Loading…</p>
              </div>
            ) : employees.length === 0 ? (
              <div className="p-12 text-center">
                <Users size={36} className="mx-auto mb-2 text-surface-300" />
                <p className="text-surface-200 text-sm">No employees found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table min-w-[800px]">
                  <thead>
                    <tr>
                      <th style={{ width: "5%" }}>#</th>
                      <th style={{ width: "20%" }}>Name</th>
                      <th style={{ width: "12%" }}>Mobile</th>
                      <th style={{ width: "18%" }}>Address</th>
                      <th style={{ width: "10%" }}>Joining</th>
                      <th style={{ width: "12%" }}>Salary</th>
                      <th style={{ width: "10%" }}>Status</th>
                      <th style={{ width: "8%" }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map((emp, i) => (
                      <tr key={emp.id} className="group">
                        <td className="text-surface-300 text-xs">{i + 1}</td>
                        <td className="font-medium">{emp.name}</td>
                        <td className="text-surface-200 text-xs">{emp.mobile || "—"}</td>
                        <td className="text-surface-200 text-xs">{emp.address || "—"}</td>
                        <td className="text-surface-200 text-xs">{formatDisplayDate(emp.joiningDate)}</td>
                        <td className="text-right font-semibold tabular-nums text-emerald-400">
                          {formatCurrency(emp.monthlySalary)}
                        </td>
                        <td>
                          <span
                            className={`badge text-xs ${
                              emp.status === "Active"
                                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                : "bg-red-500/15 text-red-400 border border-red-500/30"
                            }`}
                          >
                            {emp.status}
                          </span>
                        </td>
                        <td>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => startEditEmp(emp)}
                              className="btn-icon !p-1.5 text-blue-400 hover:!text-blue-300"
                              title="Edit"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              onClick={() => deleteEmployee(emp.id)}
                              className="btn-icon !p-1.5 text-red-400 hover:!text-red-300"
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
      )}

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* ═══  TAB 2: ATTENDANCE  ═══════════════════════════════════════ */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      {activeTab === "attendance" && (
        <div className="animate-fade-in space-y-6">
          {/* Month Selector & Actions */}
          <div className="glass-card p-4" style={{ transform: "none" }}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Calendar size={16} className="text-brand-400" />
                <input
                  type="month"
                  value={attMonth}
                  onChange={(e) => setAttMonth(e.target.value)}
                  className="form-input !w-auto !rounded-lg !py-2 !text-sm cursor-pointer"
                />
                <span className="text-base font-medium text-white hidden sm:inline">
                  {formatMonth(attMonth)} ({totalDaysInAttMonth} days)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={saveAttendance}
                  disabled={attSaving || !attDirty}
                  className="btn-primary !py-2 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  {attSaving ? (
                    <><Loader2 size={16} className="animate-spin" /> Saving…</>
                  ) : (
                    <><Save size={16} /> Save Attendance</>
                  )}
                </button>
                <div>
                  <button
                    ref={attExportBtnRef}
                    onClick={() => setShowExportMenu(showExportMenu === "att" ? null : "att")}
                    className="btn-secondary !py-2 cursor-pointer"
                  >
                    <FileDown size={16} /> Export
                    <ChevronDown size={14} />
                  </button>
                  <PortalDropdown
                    isOpen={showExportMenu === "att"}
                    onClose={() => setShowExportMenu(null)}
                    triggerRef={attExportBtnRef}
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

          {/* Attendance Grid */}
          <div className="glass-card overflow-hidden" style={{ transform: "none" }}>
            {attLoading ? (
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
                      {Array.from({ length: totalDaysInAttMonth }, (_, i) => (
                        <th
                          key={i + 1}
                          style={{ minWidth: "36px", padding: "0.5rem 0.25rem" }}
                          className="text-center"
                        >
                          {i + 1}
                        </th>
                      ))}
                      <th style={{ minWidth: "55px" }} className="text-center">P</th>
                      <th style={{ minWidth: "55px" }} className="text-center">A</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attData.map((row) => {
                      const absentSet = new Set(row.absentDays);
                      const presentCount = totalDaysInAttMonth - row.absentDays.length;

                      return (
                        <tr key={row.employeeId}>
                          <td className="sticky left-0 z-10 bg-surface-800/90 backdrop-blur-sm font-medium text-sm whitespace-nowrap">
                            {row.employeeName}
                          </td>
                          {Array.from({ length: totalDaysInAttMonth }, (_, i) => {
                            const day = i + 1;
                            const isAbsent = absentSet.has(day);
                            return (
                              <td
                                key={day}
                                className="text-center !p-0"
                              >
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
      )}

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* ═══  TAB 3: UPAD (Salary Advance)  ═══════════════════════════ */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      {activeTab === "upad" && (
        <div className="animate-fade-in space-y-6">
          {/* Entry Form */}
          <div className="glass-card p-5" style={{ transform: "none" }}>
            <h2 className="text-base font-semibold text-white flex items-center gap-2 mb-4">
              <Wallet size={16} className="text-brand-400" />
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

          {/* Filters */}
          <div className="glass-card p-4" style={{ transform: "none" }}>
            <div className="flex flex-wrap items-center gap-3">
              <Calendar size={16} className="text-surface-200" />
              <input
                type="month"
                value={upadMonth}
                onChange={(e) => setUpadMonth(e.target.value)}
                className="form-input !w-auto !rounded-lg !py-2 !text-sm cursor-pointer"
              />
              <select
                value={upadEmployeeFilter}
                onChange={(e) => setUpadEmployeeFilter(e.target.value)}
                className="form-input !w-auto !rounded-lg !py-2 !text-sm"
              >
                <option value="">All Employees</option>
                {activeEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>
              <span className="text-white font-medium text-sm ml-auto hidden sm:inline">
                {formatMonth(upadMonth)}
              </span>
              <div>
                <button
                  ref={upadExportBtnRef}
                  onClick={() => setShowExportMenu(showExportMenu === "upad" ? null : "upad")}
                  className="btn-secondary !py-2 cursor-pointer"
                >
                  <FileDown size={16} /> Export
                  <ChevronDown size={14} />
                </button>
                <PortalDropdown
                  isOpen={showExportMenu === "upad"}
                  onClose={() => setShowExportMenu(null)}
                  triggerRef={upadExportBtnRef}
                  width={224}
                >
                  <button
                    onClick={() => doExport("upad_all")}
                    className="w-full text-left px-3 py-2 text-sm rounded-lg text-surface-100 hover:bg-surface-600/60 transition-colors cursor-pointer"
                  >
                    All Employees
                  </button>
                  <div className="border-t border-surface-500/30 my-1" />
                  {activeEmployees.map((emp) => (
                    <button
                      key={emp.id}
                      onClick={() => doExport("upad_single", emp.id)}
                      className="w-full text-left px-3 py-2 text-sm rounded-lg text-surface-100 hover:bg-surface-600/60 transition-colors cursor-pointer"
                    >
                      {emp.name}
                    </button>
                  ))}
                </PortalDropdown>
              </div>
            </div>
          </div>

          {/* Upad Totals Summary */}
          {Object.keys(upadTotals).length > 0 && (
            <div className="glass-card p-4" style={{ transform: "none" }}>
              <h3 className="text-sm font-semibold text-surface-100 mb-3">Monthly Upad Summary</h3>
              <div className="flex flex-wrap gap-3">
                {Object.entries(upadTotals).map(([empId, total]) => {
                  const emp = activeEmployees.find((e) => e.id === parseInt(empId));
                  return (
                    <div
                      key={empId}
                      className="px-3 py-2 rounded-lg bg-surface-700/50 border border-surface-500/20"
                    >
                      <span className="text-xs text-surface-200">{emp?.name || `#${empId}`}</span>
                      <div className="text-sm font-semibold text-amber-400 tabular-nums">
                        {formatCurrency(total)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* History Table */}
          <div className="glass-card overflow-hidden" style={{ transform: "none" }}>
            <div className="flex items-center justify-between p-4 border-b border-surface-500/20">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Wallet size={16} className="text-brand-400" />
                Advance History
                <span className="text-surface-200 text-sm font-normal ml-1">({upadList.length})</span>
              </h2>
            </div>
            {upadLoading ? (
              <div className="p-12 text-center">
                <Loader2 size={28} className="mx-auto mb-2 text-brand-400 animate-spin" />
                <p className="text-surface-200 text-sm">Loading…</p>
              </div>
            ) : upadList.length === 0 ? (
              <div className="p-12 text-center">
                <Wallet size={36} className="mx-auto mb-2 text-surface-300" />
                <p className="text-surface-200 text-sm">No advance records for this period</p>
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
                          <tr key={adv.id} className="bg-surface-700/30">
                            <td className="text-surface-300 text-xs">{i + 1}</td>
                            <td>
                              <input
                                type="date"
                                value={upadEditForm.date}
                                onChange={(e) =>
                                  setUpadEditForm((p) => ({ ...p, date: e.target.value }))
                                }
                                className="form-input !py-1.5 !px-2 !text-xs !rounded-lg cursor-pointer"
                              />
                            </td>
                            <td>
                              <select
                                value={upadEditForm.employeeId}
                                onChange={(e) =>
                                  setUpadEditForm((p) => ({ ...p, employeeId: e.target.value }))
                                }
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
                                value={upadEditForm.amount}
                                onChange={(e) =>
                                  setUpadEditForm((p) => ({ ...p, amount: e.target.value }))
                                }
                                className="form-input !py-1.5 !px-2 !text-xs !rounded-lg text-right"
                                min="1"
                              />
                            </td>
                            <td>
                              <input
                                value={upadEditForm.notes}
                                onChange={(e) =>
                                  setUpadEditForm((p) => ({ ...p, notes: e.target.value }))
                                }
                                className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                              />
                            </td>
                            <td>
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={saveEditUpad}
                                  className="btn-icon !p-1.5 text-emerald-400 hover:!text-emerald-300"
                                  title="Save"
                                >
                                  <Check size={14} />
                                </button>
                                <button
                                  onClick={() => setEditingUpad(null)}
                                  className="btn-icon !p-1.5 text-surface-300 hover:!text-red-400"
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
                          <td className="text-surface-300 text-xs">{i + 1}</td>
                          <td className="text-surface-200 text-xs">{formatDisplayDate(adv.date)}</td>
                          <td className="font-medium">{adv.employee.name}</td>
                          <td className="text-right font-semibold tabular-nums text-amber-400">
                            {formatCurrency(adv.amount)}
                          </td>
                          <td className="text-surface-200 text-xs">{adv.notes || "—"}</td>
                          <td>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={() => startEditUpad(adv)}
                                className="btn-icon !p-1.5 text-blue-400 hover:!text-blue-300"
                                title="Edit"
                                disabled={editingUpad !== null}
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                onClick={() => deleteUpad(adv.id)}
                                className="btn-icon !p-1.5 text-red-400 hover:!text-red-300"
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
      )}

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* ═══  TAB 4: SALARY REPORT  ═══════════════════════════════════ */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      {activeTab === "salary" && (
        <div className="animate-fade-in space-y-6">
          {/* Month Selector & Export */}
          <div className="glass-card p-4" style={{ transform: "none" }}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Calendar size={16} className="text-brand-400" />
                <input
                  type="month"
                  value={salaryMonth}
                  onChange={(e) => setSalaryMonth(e.target.value)}
                  className="form-input !w-auto !rounded-lg !py-2 !text-sm cursor-pointer"
                />
                <span className="text-base font-medium text-white hidden sm:inline">
                  {formatMonth(salaryMonth)} ({totalDaysInSalaryMonth} days)
                </span>
              </div>
              <div>
                <button
                  ref={salaryExportBtnRef}
                  onClick={() => setShowExportMenu(showExportMenu === "salary" ? null : "salary")}
                  className="btn-primary !py-2 cursor-pointer"
                >
                  <FileDown size={16} /> Export
                  <ChevronDown size={14} />
                </button>
                <PortalDropdown
                  isOpen={showExportMenu === "salary"}
                  onClose={() => setShowExportMenu(null)}
                  triggerRef={salaryExportBtnRef}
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

          {/* Salary Report Table */}
          <div className="glass-card overflow-hidden" style={{ transform: "none" }}>
            {salaryLoading ? (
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

                {/* Grand Total */}
                <div className="flex items-center justify-end p-4 border-t border-surface-500/20 bg-surface-800/40">
                  <div className="text-right">
                    <span className="text-surface-200 text-sm mr-4">Grand Total Payable:</span>
                    <span className={`text-xl font-bold tabular-nums ${grandTotalPayable >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                      {formatCurrency(grandTotalPayable)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
