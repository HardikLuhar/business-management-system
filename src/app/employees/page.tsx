"use client";

import { useEffect, useState, useCallback } from "react";
import { UserPlus, ClipboardList, Wallet, BarChart3 } from "lucide-react";
import { useToast } from "@/components/Toast";
import { PageHeader, Tabs } from "@/components/ui";
import { EmployeesTab } from "@/components/employees/EmployeesTab";
import { AttendanceTab } from "@/components/employees/AttendanceTab";
import { UpadTab } from "@/components/employees/UpadTab";
import { SalaryTab } from "@/components/employees/SalaryTab";
import { Employee, EmployeeTab } from "@/components/employees/types";

export default function EmployeesPage() {
  const { showToast: globalToast } = useToast();
  const [activeTab, setActiveTab] = useState<EmployeeTab>("employees");
  const [activeEmployees, setActiveEmployees] = useState<Employee[]>([]);

  const showToast = useCallback(
    (message: string, type: "success" | "error") => {
      globalToast(message, type);
    },
    [globalToast]
  );

  useEffect(() => {
    if (activeTab !== "upad" && activeTab !== "salary") return;
    let active = true;
    fetch("/api/employees?status=Active")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: Employee[]) => {
        if (active) setActiveEmployees(Array.isArray(data) ? data : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeTab]);

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-5">
      <PageHeader
        title="Employees"
        description="Manage staff profiles, attendance, advances (upad), and monthly salary."
      />

      <Tabs
        active={activeTab}
        onChange={setActiveTab}
        items={[
          { key: "employees", label: "Employees", icon: <UserPlus size={15} /> },
          { key: "attendance", label: "Attendance", icon: <ClipboardList size={15} /> },
          { key: "upad", label: "Upad", icon: <Wallet size={15} /> },
          { key: "salary", label: "Salary Report", icon: <BarChart3 size={15} /> },
        ]}
      />

      {activeTab === "employees" && <EmployeesTab showToast={showToast} />}
      {activeTab === "attendance" && <AttendanceTab showToast={showToast} />}
      {activeTab === "upad" && <UpadTab activeEmployees={activeEmployees} showToast={showToast} />}
      {activeTab === "salary" && <SalaryTab showToast={showToast} />}
    </div>
  );
}
