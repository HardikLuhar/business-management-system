"use client";

import { useEffect, useState, useCallback } from "react";
import { UserPlus, ClipboardList, Wallet, BarChart3 } from "lucide-react";
import { EmployeesTab } from "@/components/employees/EmployeesTab";
import { AttendanceTab } from "@/components/employees/AttendanceTab";
import { UpadTab } from "@/components/employees/UpadTab";
import { SalaryTab } from "@/components/employees/SalaryTab";
import { Employee, EmployeeTab } from "@/components/employees/types";

export default function EmployeesPage() {
  const [activeTab, setActiveTab] = useState<EmployeeTab>("employees");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [activeEmployees, setActiveEmployees] = useState<Employee[]>([]);

  const showToast = useCallback((message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    if (activeTab !== "upad" && activeTab !== "salary") return;
    let active = true;
    fetch("/api/employees?status=Active")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: Employee[]) => {
        if (active) setActiveEmployees(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeTab]);

  return (
    <div className="p-6 md:p-8 max-w-[1600px] mx-auto">
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 toast ${
            toast.type === "success" ? "toast-success" : "toast-error"
          }`}
        >
          {toast.message}
        </div>
      )}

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

      <div className="glass-card mb-6 overflow-hidden" style={{ transform: "none" }}>
        <div className="flex">
          {(
            [
              { key: "employees" as const, label: "Employees", icon: UserPlus },
              { key: "attendance" as const, label: "Attendance", icon: ClipboardList },
              { key: "upad" as const, label: "Upad", icon: Wallet },
              { key: "salary" as const, label: "Salary Report", icon: BarChart3 },
            ] as const
          ).map((tab, idx) => (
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

      {activeTab === "employees" && <EmployeesTab showToast={showToast} />}
      {activeTab === "attendance" && <AttendanceTab showToast={showToast} />}
      {activeTab === "upad" && <UpadTab activeEmployees={activeEmployees} showToast={showToast} />}
      {activeTab === "salary" && <SalaryTab showToast={showToast} />}
    </div>
  );
}
