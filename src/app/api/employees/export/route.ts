import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx-js-style";

// Helper: get days in a month
function getDaysInMonth(month: string): number {
  const [year, mon] = month.split("-").map(Number);
  return new Date(year, mon, 0).getDate();
}

// Helper: format month for display
function formatMonth(month: string): string {
  const [year, mon] = month.split("-").map(Number);
  const d = new Date(year, mon - 1, 1);
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

// GET - export employee data as Excel
// Query params:
//   type=attendance_single|attendance_all|salary_single|salary_all|upad_single|upad_all
//   month=YYYY-MM
//   employeeId=<number> (for single exports)
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const type = searchParams.get("type") || "salary_all";
    const month = searchParams.get("month");
    const employeeId = searchParams.get("employeeId");

    if (!month) {
      return NextResponse.json(
        { error: "Month parameter is required" },
        { status: 400 }
      );
    }

    const totalDays = getDaysInMonth(month);
    const monthDisplay = formatMonth(month);

    // Fetch company name for report header
    const settings = await prisma.companySettings.findFirst();
    const companyName = settings?.companyName || "Toran Caterers";

    // Styles
    const sTitle = {
      font: { name: "Calibri", sz: 16, bold: true, color: { rgb: "1A1A2E" } },
      alignment: { horizontal: "center" as const, vertical: "center" as const },
    };
    const sSubtitle = {
      font: { name: "Calibri", sz: 11, color: { rgb: "555555" } },
      alignment: { horizontal: "center" as const, vertical: "center" as const },
    };
    const sHeader = {
      font: { name: "Calibri", sz: 10, bold: true, color: { rgb: "FFFFFF" } },
      fill: { patternType: "solid" as const, fgColor: { rgb: "1A1A2E" } },
      alignment: { horizontal: "center" as const, vertical: "center" as const, wrapText: true },
      border: { bottom: { style: "thin" as const, color: { rgb: "333333" } } },
    };
    const sData = {
      font: { name: "Calibri", sz: 10 },
      alignment: { vertical: "center" as const },
      border: { bottom: { style: "thin" as const, color: { rgb: "E0E0E0" } } },
    };
    const sDataCenter = {
      font: { name: "Calibri", sz: 10 },
      alignment: { horizontal: "center" as const, vertical: "center" as const },
      border: { bottom: { style: "thin" as const, color: { rgb: "E0E0E0" } } },
    };
    const sAbsent = {
      font: { name: "Calibri", sz: 10, bold: true, color: { rgb: "DC2626" } },
      alignment: { horizontal: "center" as const, vertical: "center" as const },
      fill: { patternType: "solid" as const, fgColor: { rgb: "FEF2F2" } },
      border: { bottom: { style: "thin" as const, color: { rgb: "E0E0E0" } } },
    };
    const sPresent = {
      font: { name: "Calibri", sz: 10, color: { rgb: "16A34A" } },
      alignment: { horizontal: "center" as const, vertical: "center" as const },
      fill: { patternType: "solid" as const, fgColor: { rgb: "F0FDF4" } },
      border: { bottom: { style: "thin" as const, color: { rgb: "E0E0E0" } } },
    };
    const sAmount = {
      font: { name: "Calibri", sz: 10 },
      alignment: { horizontal: "right" as const, vertical: "center" as const },
      border: { bottom: { style: "thin" as const, color: { rgb: "E0E0E0" } } },
    };
    const sTotalLabel = {
      font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "1A1A2E" } },
      fill: { patternType: "solid" as const, fgColor: { rgb: "F3F4F6" } },
      alignment: { horizontal: "right" as const, vertical: "center" as const },
      border: { top: { style: "medium" as const, color: { rgb: "1A1A2E" } } },
    };
    const sTotalValue = {
      font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "1A1A2E" } },
      fill: { patternType: "solid" as const, fgColor: { rgb: "E0E7FF" } },
      alignment: { horizontal: "right" as const, vertical: "center" as const },
      border: { top: { style: "medium" as const, color: { rgb: "1A1A2E" } } },
    };
    const sEmpty = {
      fill: { patternType: "solid" as const, fgColor: { rgb: "F3F4F6" } },
      border: { top: { style: "medium" as const, color: { rgb: "1A1A2E" } } },
    };

    const wb = XLSX.utils.book_new();

    if (type === "attendance_single" || type === "attendance_all") {
      // ─── Attendance Export ────────────────────────────────────────
      const empWhere: Record<string, unknown> = { status: "Active" };
      if (type === "attendance_single" && employeeId) {
        empWhere.id = parseInt(employeeId);
        delete empWhere.status;
      }

      const employees = await prisma.employee.findMany({
        where: empWhere,
        orderBy: { name: "asc" },
      });

      const attendances = await prisma.attendance.findMany({
        where: {
          month,
          employeeId: { in: employees.map((e) => e.id) },
        },
      });

      const attMap = new Map<number, number[]>();
      for (const att of attendances) {
        attMap.set(att.employeeId, JSON.parse(att.absentDays) as number[]);
      }

      const ws: XLSX.WorkSheet = {};
      let maxRow = 0;
      const writeCell = (r: number, c: number, val: string | number, style: Record<string, unknown> = {}, t: "s" | "n" = "s", format?: string) => {
        const cellRef = XLSX.utils.encode_cell({ r, c });
        ws[cellRef] = { v: val, t, s: style, ...(format ? { z: format } : {}) };
        if (r > maxRow) maxRow = r;
      };

      const totalCols = totalDays + 3; // Name + days + Present + Absent

      // Title
      writeCell(0, 0, `${companyName} - Attendance Register`, sTitle);
      for (let c = 1; c < totalCols; c++) writeCell(0, c, "", sTitle);

      // Subtitle
      writeCell(1, 0, monthDisplay, sSubtitle);
      for (let c = 1; c < totalCols; c++) writeCell(1, c, "", sSubtitle);

      // Headers
      writeCell(3, 0, "Employee", sHeader);
      for (let d = 1; d <= totalDays; d++) {
        writeCell(3, d, d, sHeader);
      }
      writeCell(3, totalDays + 1, "Present", sHeader);
      writeCell(3, totalDays + 2, "Absent", sHeader);

      // Data
      let row = 4;
      for (const emp of employees) {
        const absent = attMap.get(emp.id) || [];
        const absentSet = new Set(absent);

        writeCell(row, 0, emp.name, sData);
        for (let d = 1; d <= totalDays; d++) {
          if (absentSet.has(d)) {
            writeCell(row, d, "✗", sAbsent);
          } else {
            writeCell(row, d, "✓", sPresent);
          }
        }
        const presentCount = totalDays - absent.length;
        writeCell(row, totalDays + 1, presentCount, sDataCenter);
        writeCell(row, totalDays + 2, absent.length, sDataCenter);
        row++;
      }

      // Column widths
      const cols: { wpx: number }[] = [{ wpx: 150 }];
      for (let d = 0; d < totalDays; d++) cols.push({ wpx: 28 });
      cols.push({ wpx: 60 }, { wpx: 60 });
      ws["!cols"] = cols;

      // Merges
      ws["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: totalCols - 1 } },
      ];

      ws["!ref"] = `A1:${XLSX.utils.encode_col(totalCols - 1)}${row}`;

      XLSX.utils.book_append_sheet(wb, ws, "Attendance");
    } else if (type === "upad_single" || type === "upad_all") {
      // ─── Upad (Salary Advance) Export ─────────────────────────────
      const advWhere: Record<string, unknown> = {
        date: { startsWith: month },
      };
      if (type === "upad_single" && employeeId) {
        advWhere.employeeId = parseInt(employeeId);
      }

      const advances = await prisma.salaryAdvance.findMany({
        where: advWhere,
        include: { employee: { select: { id: true, name: true } } },
        orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      });

      // For single employee export, get the employee name
      let singleEmployeeName = "";
      if (type === "upad_single" && employeeId) {
        const emp = await prisma.employee.findUnique({
          where: { id: parseInt(employeeId) },
        });
        singleEmployeeName = emp?.name || "";
      }

      const ws: XLSX.WorkSheet = {};
      let maxRow = 0;
      const writeCell = (r: number, c: number, val: string | number, style: Record<string, unknown> = {}, t: "s" | "n" = "s", format?: string) => {
        const cellRef = XLSX.utils.encode_cell({ r, c });
        ws[cellRef] = { v: val, t, s: style, ...(format ? { z: format } : {}) };
        if (r > maxRow) maxRow = r;
      };

      const isAll = type === "upad_all";
      const totalCols = isAll ? 4 : 3; // Employee column only for "all"

      // Title
      const titleText = `${companyName} - Salary Advance / Upad Report`;
      writeCell(0, 0, titleText, sTitle);
      for (let c = 1; c < totalCols; c++) writeCell(0, c, "", sTitle);

      // Subtitle line 1: Month
      const subtitleText = singleEmployeeName
        ? `${singleEmployeeName} — ${monthDisplay}`
        : monthDisplay;
      writeCell(1, 0, subtitleText, sSubtitle);
      for (let c = 1; c < totalCols; c++) writeCell(1, c, "", sSubtitle);

      // Headers (row 3)
      let colIdx = 0;
      if (isAll) {
        writeCell(3, colIdx++, "Employee", sHeader);
      }
      writeCell(3, colIdx++, "Date", sHeader);
      writeCell(3, colIdx++, "Amount", sHeader);
      writeCell(3, colIdx++, "Notes", sHeader);

      // Data
      let row = 4;
      let grandTotal = 0;

      // Format date for display: DD/MM/YYYY
      const fmtDate = (dateStr: string) => {
        const d = new Date(dateStr + "T00:00:00");
        return d.toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        });
      };

      for (const adv of advances) {
        let c = 0;
        if (isAll) {
          writeCell(row, c++, adv.employee.name, sData);
        }
        writeCell(row, c++, fmtDate(adv.date), sDataCenter);
        writeCell(row, c++, adv.amount, sAmount, "n", "#,##0.00");
        writeCell(row, c++, adv.notes || "—", sData);
        grandTotal += adv.amount;
        row++;
      }

      // If no data, write a "No records" row
      if (advances.length === 0) {
        writeCell(row, 0, "No advance records found for this period", sData);
        for (let c = 1; c < totalCols; c++) writeCell(row, c, "", sData);
        row++;
      }

      // Totals row
      row++;
      const totalLabelCol = totalCols - 2;
      const totalValueCol = totalCols - 1;
      for (let c = 0; c < totalLabelCol; c++) writeCell(row, c, "", sEmpty);
      writeCell(row, totalLabelCol, "Total Upad:", sTotalLabel);
      writeCell(row, totalValueCol, Math.round(grandTotal * 100) / 100, sTotalValue, "n", "#,##0.00");

      // Column widths
      if (isAll) {
        ws["!cols"] = [
          { wpx: 160 }, // Employee
          { wpx: 100 }, // Date
          { wpx: 120 }, // Amount
          { wpx: 200 }, // Notes
        ];
      } else {
        ws["!cols"] = [
          { wpx: 100 }, // Date
          { wpx: 120 }, // Amount
          { wpx: 200 }, // Notes
        ];
      }

      // Merges
      ws["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: totalCols - 1 } },
      ];

      ws["!ref"] = `A1:${XLSX.utils.encode_col(totalCols - 1)}${row + 1}`;

      const sheetName = singleEmployeeName
        ? `Upad - ${singleEmployeeName.substring(0, 20)}`
        : "Upad Report";
      XLSX.utils.book_append_sheet(wb, ws, sheetName);
    } else {
      // ─── Salary Report Export ─────────────────────────────────────
      const empWhere: Record<string, unknown> = { status: "Active" };
      if (type === "salary_single" && employeeId) {
        empWhere.id = parseInt(employeeId);
        delete empWhere.status;
      }

      const employees = await prisma.employee.findMany({
        where: empWhere,
        orderBy: { name: "asc" },
      });

      const attendances = await prisma.attendance.findMany({
        where: {
          month,
          employeeId: { in: employees.map((e) => e.id) },
        },
      });

      const advances = await prisma.salaryAdvance.findMany({
        where: {
          date: { startsWith: month },
          employeeId: { in: employees.map((e) => e.id) },
        },
      });

      const attMap = new Map<number, number[]>();
      for (const att of attendances) {
        attMap.set(att.employeeId, JSON.parse(att.absentDays) as number[]);
      }

      const upadMap = new Map<number, number>();
      for (const adv of advances) {
        upadMap.set(adv.employeeId, (upadMap.get(adv.employeeId) || 0) + adv.amount);
      }

      const ws: XLSX.WorkSheet = {};
      let maxRow = 0;
      const writeCell = (r: number, c: number, val: string | number, style: Record<string, unknown> = {}, t: "s" | "n" = "s", format?: string) => {
        const cellRef = XLSX.utils.encode_cell({ r, c });
        ws[cellRef] = { v: val, t, s: style, ...(format ? { z: format } : {}) };
        if (r > maxRow) maxRow = r;
      };

      // Title
      writeCell(0, 0, `${companyName} - Salary Report`, sTitle);
      for (let c = 1; c <= 6; c++) writeCell(0, c, "", sTitle);

      // Subtitle
      writeCell(1, 0, `${monthDisplay} (${totalDays} days)`, sSubtitle);
      for (let c = 1; c <= 6; c++) writeCell(1, c, "", sSubtitle);

      // Headers
      const headers = ["Employee", "Monthly Salary", "Present", "Absent", "Attendance Salary", "Total Upad", "Final Payable"];
      headers.forEach((h, c) => writeCell(3, c, h, sHeader));

      // Data
      let row = 4;
      let grandTotal = 0;

      for (const emp of employees) {
        const absent = attMap.get(emp.id) || [];
        const presentDays = totalDays - absent.length;
        const perDay = emp.monthlySalary / totalDays;
        const attendanceSalary = Math.round(perDay * presentDays * 100) / 100;
        const totalUpad = upadMap.get(emp.id) || 0;
        const finalPayable = Math.round((attendanceSalary - totalUpad) * 100) / 100;
        grandTotal += finalPayable;

        writeCell(row, 0, emp.name, sData);
        writeCell(row, 1, emp.monthlySalary, sAmount, "n", "#,##0.00");
        writeCell(row, 2, presentDays, sDataCenter, "n");
        writeCell(row, 3, absent.length, sDataCenter, "n");
        writeCell(row, 4, attendanceSalary, sAmount, "n", "#,##0.00");
        writeCell(row, 5, totalUpad, sAmount, "n", "#,##0.00");
        writeCell(row, 6, finalPayable, sAmount, "n", "#,##0.00");
        row++;
      }

      // Totals
      row++;
      for (let c = 0; c <= 4; c++) writeCell(row, c, "", sEmpty);
      writeCell(row, 5, "Grand Total:", sTotalLabel);
      writeCell(row, 6, Math.round(grandTotal * 100) / 100, sTotalValue, "n", "#,##0.00");

      // Column widths
      ws["!cols"] = [
        { wpx: 160 },
        { wpx: 110 },
        { wpx: 70 },
        { wpx: 70 },
        { wpx: 120 },
        { wpx: 100 },
        { wpx: 120 },
      ];

      // Merges
      ws["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } },
      ];

      ws["!ref"] = `A1:G${row + 1}`;

      XLSX.utils.book_append_sheet(wb, ws, "Salary Report");
    }

    const excelBuffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    const filename = `Employee_${type}_${month}.xlsx`;

    return new NextResponse(excelBuffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Failed to export employee data:", error);
    return NextResponse.json(
      { error: "Failed to export" },
      { status: 500 }
    );
  }
}
