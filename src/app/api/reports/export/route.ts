import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx-js-style";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";
import { buildFinancialReport, type ReportScope } from "@/lib/reports";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// GET /api/reports/export?scope=catering|farmhouse|combined&from=YYYY-MM-DD&to=YYYY-MM-DD
// Admin & Owner only.
export async function GET(request: NextRequest) {
  const perm = await requirePermission("reports:view", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("reports");
  if (!mod.ok) return mod.response;

  try {
    const rawScope = (request.nextUrl.searchParams.get("scope") || "combined").toLowerCase();
    const scope: ReportScope =
      rawScope === "catering" || rawScope === "farmhouse" ? rawScope : "combined";

    const now = new Date();
    const defaultFrom = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    const defaultTo = now.toISOString().slice(0, 10);
    const from = request.nextUrl.searchParams.get("from") || defaultFrom;
    const to = request.nextUrl.searchParams.get("to") || defaultTo;

    if (!ISO_DATE.test(from) || !ISO_DATE.test(to) || to < from) {
      return NextResponse.json({ error: "Invalid date range." }, { status: 400 });
    }

    const [report, settings] = await Promise.all([
      buildFinancialReport({ scope, from, to }),
      prisma.companySettings.findFirst(),
    ]);

    const companyName = settings?.companyName || "CatNess";
    const scopeLabel =
      scope === "catering" ? "Catering" : scope === "farmhouse" ? "Farmhouse" : "Combined (Catering + Farmhouse)";

    const sTitle = {
      font: { name: "Calibri", sz: 15, bold: true, color: { rgb: "1A1A2E" } },
      alignment: { horizontal: "center" as const },
    };
    const sSub = {
      font: { name: "Calibri", sz: 10, color: { rgb: "555555" } },
      alignment: { horizontal: "center" as const },
    };
    const sNote = {
      font: { name: "Calibri", sz: 9, italic: true, color: { rgb: "92400E" } },
      fill: { patternType: "solid" as const, fgColor: { rgb: "FFFBEB" } },
    };
    const sSec = {
      font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "FFFFFF" } },
      fill: { patternType: "solid" as const, fgColor: { rgb: "1A1A2E" } },
    };
    const sLabel = {
      font: { name: "Calibri", sz: 10 },
      border: { bottom: { style: "thin" as const, color: { rgb: "E5E7EB" } } },
    };
    const sNum = {
      font: { name: "Calibri", sz: 10, bold: true },
      alignment: { horizontal: "right" as const },
      border: { bottom: { style: "thin" as const, color: { rgb: "E5E7EB" } } },
    };

    const ws: XLSX.WorkSheet = {};
    let r = 0;
    const put = (row: number, col: number, v: string | number, s: Record<string, unknown>, t: "s" | "n" = "s", z?: string) => {
      ws[XLSX.utils.encode_cell({ r: row, c: col })] = { v, t, s, ...(z ? { z } : {}) };
    };
    const addSection = (title: string) => {
      put(r, 0, title, sSec);
      put(r, 1, "", sSec);
      r++;
    };
    const addRow = (label: string, value: number, isCurrency = true) => {
      put(r, 0, label, sLabel);
      put(r, 1, value, sNum, "n", isCurrency ? "#,##0.00" : "#,##0");
      r++;
    };

    put(r, 0, `${companyName} — Financial Report (${scopeLabel})`, sTitle);
    put(r, 1, "", sTitle);
    r++;
    put(r, 0, `Period: ${from} to ${to}`, sSub);
    put(r, 1, "", sSub);
    r++;
    put(
      r,
      0,
      "Note: Bill payments are NOT automatically posted to Cash Book. Do not add them together. Refundable deposits are excluded from income.",
      sNote
    );
    put(r, 1, "", sNote);
    r += 2;

    addSection("Billing & Bill Payments");
    addRow("Bills Count", report.billing.billCount, false);
    addRow("Billed Amount", report.billing.billedAmount);
    addRow("Advances Deducted on Bills", report.billing.advancesOnBills);
    addRow("Bill Payments Received in Period", report.billing.paymentsReceivedInPeriod);
    addRow("Pending Dues (Bills in Range)", report.billing.pendingDues);
    r++;

    addSection("Cash Book (Separate Ledger — Do NOT add to Bill Payments)");
    addRow("Cash Book Entries", report.cashBook.entryCount, false);
    addRow("Cash Book Income", report.cashBook.income);
    addRow("Cash Book Expense", report.cashBook.expense);
    addRow("Cash Book Net (Income - Expense)", report.cashBook.net);
    r++;

    addSection("Events (Excludes Cancelled & Deleted)");
    addRow("Total Events", report.events.total, false);
    if (scope !== "farmhouse") addRow("Catering Events", report.events.cateringCount, false);
    if (scope !== "catering") addRow("Farmhouse Events", report.events.farmhouseCount, false);
    r++;

    if (report.refundableDeposits) {
      addSection("Refundable Security Deposits (EXCLUDED from Income)");
      addRow("Deposits Collected", report.refundableDeposits.collected);
      addRow("Damage Deductions", report.refundableDeposits.deducted);
      addRow("Refunded", report.refundableDeposits.refunded);
      addRow("Currently Held", report.refundableDeposits.currentlyHeld);
      r++;
    }

    if (report.salary) {
      addSection("Shared Staff Salary & Advances (Combined Only)");
      addRow("Active Employees", report.salary.employeeCount, false);
      addRow("Attendance Salary (Leave paid, Half Day 0.5 paid)", report.salary.totalAttendanceSalary);
      addRow("Salary Advances (Upad) Paid in Period", report.salary.totalAdvancesPaid);
      addRow("Net Salary Payable", report.salary.netSalaryPayable);
      r++;
    }

    ws["!cols"] = [{ wpx: 340 }, { wpx: 150 }];
    ws["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 1 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 1 } },
      { s: { r: 2, c: 0 }, e: { r: 2, c: 1 } },
    ];
    ws["!ref"] = `A1:B${r}`;

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Report");
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Report_${scope}_${from}_to_${to}.xlsx"`,
      },
    });
  } catch (error) {
    console.error("[Reports Export] error:", error);
    return NextResponse.json({ error: "Failed to export report" }, { status: 500 });
  }
}
