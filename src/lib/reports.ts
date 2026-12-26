import { prisma } from "./prisma";
import { computeBillDues, roundCurrency } from "./billCalculations";
import { parseAttendanceStatusMap, summarizeAttendance } from "./attendance";

export type ReportScope = "catering" | "farmhouse" | "combined";

export interface FinancialReport {
  scope: ReportScope;
  from: string;
  to: string;
  generatedAt: string;
  billing: {
    billCount: number;
    billedAmount: number;
    advancesOnBills: number;
    pendingDues: number;
    paymentsReceivedInPeriod: number;
    paymentCount: number;
    paymentsByMethod: Record<string, number>;
    byBusiness?: {
      catering: { billCount: number; billedAmount: number; pendingDues: number; paymentsReceived: number };
      farmhouse: { billCount: number; billedAmount: number; pendingDues: number; paymentsReceived: number };
    };
  };
  cashBook: {
    entryCount: number;
    income: number;
    expense: number;
    net: number;
    byBusiness?: {
      catering: { income: number; expense: number; net: number };
      farmhouse: { income: number; expense: number; net: number };
    };
  };
  events: {
    total: number;
    cateringCount: number;
    farmhouseCount: number;
  };
  // Strictly excluded from income / billed amount! Shown for visibility only.
  refundableDeposits: {
    collected: number;
    deducted: number;
    refunded: number;
    currentlyHeld: number;
  } | null;
  // Shared across both businesses — ONLY populated when scope === "combined"
  salary: {
    monthsCovered: string[];
    employeeCount: number;
    totalAttendanceSalary: number;
    totalAdvancesPaid: number;
    netSalaryPayable: number;
  } | null;
}

function getMonthsBetween(from: string, to: string): string[] {
  const [fy, fm] = from.slice(0, 7).split("-").map(Number);
  const [ty, tm] = to.slice(0, 7).split("-").map(Number);
  const months: string[] = [];
  let y = fy;
  let m = fm;
  while (y < ty || (y === ty && m <= tm)) {
    months.push(`${y}-${String(m).padStart(2, "0")}`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
    if (months.length > 60) break; // safety guard
  }
  return months;
}

function getDaysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

export async function buildFinancialReport(params: {
  scope: ReportScope;
  from: string;
  to: string;
}): Promise<FinancialReport> {
  const { scope, from, to } = params;
  const businessIds = scope === "catering" ? [1] : scope === "farmhouse" ? [2] : [1, 2];

  // 1. Bills (exclude soft-deleted)
  const bills = await prisma.bill.findMany({
    where: {
      deletedAt: null,
      businessId: { in: businessIds },
      billDate: { gte: from, lte: to },
    },
    include: {
      payments: { where: { deletedAt: null }, select: { amount: true } },
    },
  });

  let billedAmount = 0;
  let advancesOnBills = 0;
  let pendingDues = 0;
  const billByBiz = {
    1: { billCount: 0, billedAmount: 0, pendingDues: 0, paymentsReceived: 0 },
    2: { billCount: 0, billedAmount: 0, pendingDues: 0, paymentsReceived: 0 },
  };

  for (const b of bills) {
    const dues = computeBillDues({
      finalAmount: b.finalAmount,
      lessAdvance: b.lessAdvance,
      payments: b.payments,
    });
    billedAmount = roundCurrency(billedAmount + b.finalAmount);
    advancesOnBills = roundCurrency(advancesOnBills + b.lessAdvance);
    pendingDues = roundCurrency(pendingDues + dues.pendingAmount);

    const key = b.businessId === 2 ? 2 : 1;
    billByBiz[key].billCount++;
    billByBiz[key].billedAmount = roundCurrency(billByBiz[key].billedAmount + b.finalAmount);
    billByBiz[key].pendingDues = roundCurrency(billByBiz[key].pendingDues + dues.pendingAmount);
  }

  // 2. Bill Payments received in period (separate from Cash Book; exclude soft-deleted payments & bills)
  const payments = await prisma.billPayment.findMany({
    where: {
      deletedAt: null,
      paymentDate: { gte: from, lte: to },
      bill: { deletedAt: null, businessId: { in: businessIds } },
    },
    include: { bill: { select: { businessId: true } } },
  });

  let paymentsReceivedInPeriod = 0;
  const paymentsByMethod: Record<string, number> = {};
  for (const p of payments) {
    paymentsReceivedInPeriod = roundCurrency(paymentsReceivedInPeriod + p.amount);
    const method = p.paymentMethod || "Other";
    paymentsByMethod[method] = roundCurrency((paymentsByMethod[method] || 0) + p.amount);
    const key = p.bill.businessId === 2 ? 2 : 1;
    billByBiz[key].paymentsReceived = roundCurrency(billByBiz[key].paymentsReceived + p.amount);
  }

  // 3. Cash Book entries (NEVER added to bill payments; exclude soft-deleted)
  const cashEntries = await prisma.cashBookEntry.findMany({
    where: {
      deletedAt: null,
      businessId: { in: businessIds },
      cashBookDay: { date: { gte: from, lte: to } },
    },
    select: { businessId: true, entryType: true, amount: true },
  });

  let cbIncome = 0;
  let cbExpense = 0;
  const cbByBiz = {
    1: { income: 0, expense: 0, net: 0 },
    2: { income: 0, expense: 0, net: 0 },
  };
  for (const e of cashEntries) {
    const key = e.businessId === 2 ? 2 : 1;
    if (e.entryType === "Income") {
      cbIncome = roundCurrency(cbIncome + e.amount);
      cbByBiz[key].income = roundCurrency(cbByBiz[key].income + e.amount);
    } else if (e.entryType === "Expense") {
      cbExpense = roundCurrency(cbExpense + e.amount);
      cbByBiz[key].expense = roundCurrency(cbByBiz[key].expense + e.amount);
    }
  }
  cbByBiz[1].net = roundCurrency(cbByBiz[1].income - cbByBiz[1].expense);
  cbByBiz[2].net = roundCurrency(cbByBiz[2].income - cbByBiz[2].expense);

  // 4. Event Counts (exclude soft-deleted & Cancelled)
  let cateringCount = 0;
  if (businessIds.includes(1)) {
    cateringCount = await prisma.cateringEvent.count({
      where: {
        deletedAt: null,
        status: { not: "Cancelled" },
        days: { some: { date: { gte: from, lte: to } } },
      },
    });
  }

  let farmhouseCount = 0;
  if (businessIds.includes(2)) {
    farmhouseCount = await prisma.farmhouseEvent.count({
      where: {
        deletedAt: null,
        status: { not: "Cancelled" },
        checkInDate: { lte: to },
        checkOutDate: { gte: from },
      },
    });
  }

  // 5. Refundable Security Deposits (Farmhouse / Combined — EXCLUDED from income!)
  let refundableDeposits: FinancialReport["refundableDeposits"] = null;
  if (businessIds.includes(2)) {
    const deposits = await prisma.securityDeposit.findMany({
      where: {
        deletedAt: null,
        receivedDate: { gte: from, lte: to },
      },
      select: { depositAmount: true, deductionAmount: true, refundedAmount: true },
    });
    let collected = 0;
    let deducted = 0;
    let refunded = 0;
    let currentlyHeld = 0;
    for (const d of deposits) {
      collected = roundCurrency(collected + d.depositAmount);
      deducted = roundCurrency(deducted + d.deductionAmount);
      refunded = roundCurrency(refunded + d.refundedAmount);
      currentlyHeld = roundCurrency(
        currentlyHeld + Math.max(0, d.depositAmount - d.deductionAmount - d.refundedAmount)
      );
    }
    refundableDeposits = { collected, deducted, refunded, currentlyHeld };
  }

  // 6. Salary & Advances (Shared — ONLY shown in Combined scope!)
  let salary: FinancialReport["salary"] = null;
  if (scope === "combined") {
    const monthsCovered = getMonthsBetween(from, to);
    const activeEmployees = await prisma.employee.findMany({
      where: { status: "Active" },
      select: { id: true, monthlySalary: true },
    });
    const attendances = await prisma.attendance.findMany({
      where: {
        month: { in: monthsCovered },
        employeeId: { in: activeEmployees.map((e) => e.id) },
      },
    });
    const attLookup = new Map<string, { statusJson: string; absentDays: string }>();
    for (const att of attendances) {
      attLookup.set(`${att.employeeId}-${att.month}`, {
        statusJson: att.statusJson,
        absentDays: att.absentDays,
      });
    }

    let totalAttendanceSalary = 0;
    for (const month of monthsCovered) {
      const totalDays = getDaysInMonth(month);
      for (const emp of activeEmployees) {
        const rec = attLookup.get(`${emp.id}-${month}`);
        const statusMap = rec
          ? parseAttendanceStatusMap(rec.statusJson, rec.absentDays)
          : {};
        const summary = summarizeAttendance(statusMap, totalDays);
        totalAttendanceSalary = roundCurrency(
          totalAttendanceSalary + (emp.monthlySalary / totalDays) * summary.paidDays
        );
      }
    }

    const advances = await prisma.salaryAdvance.findMany({
      where: { date: { gte: from, lte: to } },
      select: { amount: true },
    });
    const totalAdvancesPaid = roundCurrency(
      advances.reduce((sum, a) => sum + a.amount, 0)
    );

    salary = {
      monthsCovered,
      employeeCount: activeEmployees.length,
      totalAttendanceSalary,
      totalAdvancesPaid,
      netSalaryPayable: roundCurrency(totalAttendanceSalary - totalAdvancesPaid),
    };
  }

  return {
    scope,
    from,
    to,
    generatedAt: new Date().toISOString(),
    billing: {
      billCount: bills.length,
      billedAmount,
      advancesOnBills,
      pendingDues,
      paymentsReceivedInPeriod,
      paymentCount: payments.length,
      paymentsByMethod,
      ...(scope === "combined"
        ? {
            byBusiness: {
              catering: {
                billCount: billByBiz[1].billCount,
                billedAmount: billByBiz[1].billedAmount,
                pendingDues: billByBiz[1].pendingDues,
                paymentsReceived: billByBiz[1].paymentsReceived,
              },
              farmhouse: {
                billCount: billByBiz[2].billCount,
                billedAmount: billByBiz[2].billedAmount,
                pendingDues: billByBiz[2].pendingDues,
                paymentsReceived: billByBiz[2].paymentsReceived,
              },
            },
          }
        : {}),
    },
    cashBook: {
      entryCount: cashEntries.length,
      income: cbIncome,
      expense: cbExpense,
      net: roundCurrency(cbIncome - cbExpense),
      ...(scope === "combined"
        ? {
            byBusiness: {
              catering: cbByBiz[1],
              farmhouse: cbByBiz[2],
            },
          }
        : {}),
    },
    events: {
      total: cateringCount + farmhouseCount,
      cateringCount,
      farmhouseCount,
    },
    refundableDeposits,
    salary,
  };
}
