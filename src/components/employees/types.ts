export interface Employee {
  id: number;
  name: string;
  role: string;
  mobile: string;
  address: string;
  joiningDate: string;
  monthlySalary: number;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceRow {
  employeeId: number;
  employeeName: string;
  employeeRole?: string;
  monthlySalary: number;
  attendanceId: number | null;
  absentDays: number[];
  statusJson: Record<string, string>;
}

export interface SalaryAdvance {
  id: number;
  employeeId: number;
  employee: { id: number; name: string };
  date: string;
  amount: number;
  notes: string;
  createdAt: string;
}

export interface SalaryRow {
  employeeId: number;
  employeeName: string;
  employeeRole?: string;
  monthlySalary: number;
  presentDays: number;
  absentDays: number;
  halfDays: number;
  leaveDays: number;
  paidDays: number;
  perDaySalary: number;
  attendanceSalary: number;
  totalUpad: number;
  finalPayable: number;
}

export type EmployeeTab = "employees" | "attendance" | "upad" | "salary";

export function toMonthStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatMonth(monthStr: string): string {
  const [year, mon] = monthStr.split("-").map(Number);
  const d = new Date(year, mon - 1, 1);
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export function getDaysInMonth(monthStr: string): number {
  const [year, mon] = monthStr.split("-").map(Number);
  return new Date(year, mon, 0).getDate();
}

export function formatCurrency(n: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
}
