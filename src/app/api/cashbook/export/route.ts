import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx-js-style";
import { resolveBusiness } from "@/lib/business";
import { requirePermission } from "@/lib/rbac";

// GET - export cash book data for the active business as genuine Excel .xlsx using xlsx-js-style
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  try {
    const business = await resolveBusiness(request);
    if (!business) {
      return NextResponse.json({ error: "Invalid business" }, { status: 400 });
    }

    const searchParams = request.nextUrl.searchParams;
    const range = searchParams.get("range") || "today";
    const date = searchParams.get("date");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    // Determine date range
    let fromDate: string;
    let toDate: string;

    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];

    switch (range) {
      case "today":
        fromDate = todayStr;
        toDate = todayStr;
        break;
      case "selected":
        fromDate = date || todayStr;
        toDate = date || todayStr;
        break;
      case "custom":
        fromDate = startDate || todayStr;
        toDate = endDate || todayStr;
        break;
      case "this_month": {
        const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
        const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        fromDate = firstDay.toISOString().split("T")[0];
        toDate = lastDay.toISOString().split("T")[0];
        break;
      }
      case "last_month": {
        const firstDay = new Date(today.getFullYear(), today.getMonth() - 1, 1);
        const lastDay = new Date(today.getFullYear(), today.getMonth(), 0);
        fromDate = firstDay.toISOString().split("T")[0];
        toDate = lastDay.toISOString().split("T")[0];
        break;
      }
      default:
        fromDate = todayStr;
        toDate = todayStr;
    }

    // Fetch all days in range for the active business with their entries
    const days = await prisma.cashBookDay.findMany({
      where: {
        businessId: business.id,
        date: {
          gte: fromDate,
          lte: toDate,
        },
      },
      include: {
        entries: {
          where: { deletedAt: null, businessId: business.id },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { date: "asc" },
    });

    // Fetch company name for report header
    const settings = await prisma.companySettings.findFirst();
    const companyName = settings?.companyName || "My Company";

    // Build all rows
    const rows: {
      date: string;
      entryType: string;
      description: string;
      paymentMethod: string;
      referenceNumber: string;
      amount: number;
      notes: string;
    }[] = [];

    let grandTotalIncome = 0;
    let grandTotalExpense = 0;

    for (const day of days) {
      for (const entry of day.entries) {
        rows.push({
          date: day.date,
          entryType: entry.entryType,
          description: entry.description,
          paymentMethod: entry.paymentMethod,
          referenceNumber: entry.referenceNumber,
          amount: entry.amount,
          notes: entry.notes,
        });
        if (entry.entryType === "Income") {
          grandTotalIncome += entry.amount;
        } else {
          grandTotalExpense += entry.amount;
        }
      }
    }

    const grandNetAmount = grandTotalIncome - grandTotalExpense;

    // Format date for display
    function formatDate(dateStr: string) {
      const d = new Date(dateStr + "T00:00:00");
      return d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    }

    // Create workbook and sheet
    const wb = XLSX.utils.book_new();
    const ws: XLSX.WorkSheet = {};

    // Styles configuration
    const sTitle = {
      font: { name: "Calibri", sz: 16, bold: true, color: { rgb: "1A1A2E" } },
      alignment: { horizontal: "center", vertical: "center" }
    };
    const sSubtitle = {
      font: { name: "Calibri", sz: 11, color: { rgb: "555555" } },
      alignment: { horizontal: "center", vertical: "center" }
    };
    const sHeader = {
      font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "FFFFFF" } },
      fill: { patternType: "solid", fgColor: { rgb: "1A1A2E" } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: { bottom: { style: "thin", color: { rgb: "333333" } } }
    };
    const sData = {
      font: { name: "Calibri", sz: 11 },
      alignment: { vertical: "center" },
      border: { bottom: { style: "thin", color: { rgb: "E0E0E0" } } }
    };
    const sAmount = {
      font: { name: "Calibri", sz: 11 },
      alignment: { horizontal: "right", vertical: "center" },
      border: { bottom: { style: "thin", color: { rgb: "E0E0E0" } } }
    };
    const sTypeIncome = {
      font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "16A34A" } },
      alignment: { vertical: "center" },
      border: { bottom: { style: "thin", color: { rgb: "E0E0E0" } } }
    };
    const sTypeExpense = {
      font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "DC2626" } },
      alignment: { vertical: "center" },
      border: { bottom: { style: "thin", color: { rgb: "E0E0E0" } } }
    };

    // Totals Styles
    const sTotalLabel = {
      font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "1A1A2E" } },
      fill: { patternType: "solid", fgColor: { rgb: "F3F4F6" } },
      alignment: { horizontal: "right", vertical: "center" },
      border: {
        top: { style: "medium", color: { rgb: "1A1A2E" } },
        bottom: { style: "thin", color: { rgb: "E0E0E0" } }
      }
    };
    const sTotalIncome = {
      font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "16A34A" } },
      fill: { patternType: "solid", fgColor: { rgb: "F0FDF4" } },
      alignment: { horizontal: "right", vertical: "center" },
      border: {
        top: { style: "medium", color: { rgb: "1A1A2E" } },
        bottom: { style: "thin", color: { rgb: "E0E0E0" } }
      }
    };
    const sTotalExpense = {
      font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "DC2626" } },
      fill: { patternType: "solid", fgColor: { rgb: "FEF2F2" } },
      alignment: { horizontal: "right", vertical: "center" },
      border: {
        top: { style: "medium", color: { rgb: "1A1A2E" } },
        bottom: { style: "thin", color: { rgb: "E0E0E0" } }
      }
    };
    const sTotalNet = {
      font: { name: "Calibri", sz: 12, bold: true, color: { rgb: "1A1A2E" } },
      fill: { patternType: "solid", fgColor: { rgb: "E0E7FF" } },
      alignment: { horizontal: "right", vertical: "center" },
      border: {
        top: { style: "medium", color: { rgb: "1A1A2E" } },
        bottom: { style: "medium", color: { rgb: "1A1A2E" } }
      }
    };
    const sEmpty = {
      fill: { patternType: "solid", fgColor: { rgb: "F3F4F6" } },
      border: {
        top: { style: "medium", color: { rgb: "1A1A2E" } },
        bottom: { style: "thin", color: { rgb: "E0E0E0" } }
      }
    };
    const sEmptyNet = {
      fill: { patternType: "solid", fgColor: { rgb: "E0E7FF" } },
      border: {
        top: { style: "medium", color: { rgb: "1A1A2E" } },
        bottom: { style: "medium", color: { rgb: "1A1A2E" } }
      }
    };

    // Helper to write cells
    let maxRow = 0;
    const writeCell = (r: number, c: number, val: string | number, style: Record<string, unknown> = {}, type: "s" | "n" = "s", format?: string) => {
      const cellRef = XLSX.utils.encode_cell({ r, c });
      ws[cellRef] = {
        v: val,
        t: type,
        s: style,
        ...(format ? { z: format } : {})
      };
      if (r > maxRow) maxRow = r;
    };

    // Row 0: Title
    writeCell(0, 0, `${companyName} - ${business.name} Cash Book`, sTitle, "s");
    for (let c = 1; c <= 6; c++) {
      writeCell(0, c, "", sTitle, "s");
    }

    // Row 1: Subtitle
    const subtitleText = `Period: ${formatDate(fromDate)} to ${formatDate(toDate)}`;
    writeCell(1, 0, subtitleText, sSubtitle, "s");
    for (let c = 1; c <= 6; c++) {
      writeCell(1, c, "", sSubtitle, "s");
    }

    // Row 2: Empty Spacer

    // Row 3: Headers
    const headers = ["Date", "Type", "Description", "Payment Method", "Reference No", "Amount (₹)", "Notes"];
    headers.forEach((h, c) => {
      writeCell(3, c, h, sHeader, "s");
    });

    // Data Rows
    let currentRow = 4;
    rows.forEach((r) => {
      writeCell(currentRow, 0, formatDate(r.date), sData, "s");
      writeCell(currentRow, 1, r.entryType, r.entryType === "Income" ? sTypeIncome : sTypeExpense, "s");
      writeCell(currentRow, 2, r.description, sData, "s");
      writeCell(currentRow, 3, r.paymentMethod, sData, "s");
      writeCell(currentRow, 4, r.referenceNumber || "—", sData, "s");
      writeCell(currentRow, 5, r.amount, sAmount, "n", "#,##0.00");
      writeCell(currentRow, 6, r.notes || "—", sData, "s");
      currentRow++;
    });

    // Row Spacer
    currentRow++;

    // Total Income Row
    for (let c = 0; c <= 3; c++) writeCell(currentRow, c, "", sEmpty, "s");
    writeCell(currentRow, 4, "Total Income:", sTotalLabel, "s");
    writeCell(currentRow, 5, grandTotalIncome, sTotalIncome, "n", "#,##0.00");
    writeCell(currentRow, 6, "", sEmpty, "s");
    currentRow++;

    // Total Expense Row
    for (let c = 0; c <= 3; c++) writeCell(currentRow, c, "", sEmpty, "s");
    writeCell(currentRow, 4, "Total Expense:", sTotalLabel, "s");
    writeCell(currentRow, 5, grandTotalExpense, sTotalExpense, "n", "#,##0.00");
    writeCell(currentRow, 6, "", sEmpty, "s");
    currentRow++;

    // Net Amount Row
    for (let c = 0; c <= 3; c++) writeCell(currentRow, c, "", sEmptyNet, "s");
    writeCell(currentRow, 4, "Net Amount:", sTotalLabel, "s");
    writeCell(currentRow, 5, grandNetAmount, sTotalNet, "n", "#,##0.00");
    writeCell(currentRow, 6, "", sEmptyNet, "s");
    currentRow++;

    // Columns configuration
    ws["!cols"] = [
      { wpx: 100 },
      { wpx: 85 },
      { wpx: 220 },
      { wpx: 110 },
      { wpx: 120 },
      { wpx: 120 },
      { wpx: 200 }
    ];

    // Rows configuration
    const rowHeights = [
      { hpx: 35 }, // title
      { hpx: 20 }, // subtitle
      { hpx: 5 },  // spacer
      { hpx: 28 }  // header
    ];
    for (let r = 4; r < currentRow - 3; r++) {
      rowHeights.push({ hpx: 20 }); // data rows
    }
    rowHeights.push({ hpx: 5 });   // spacer before totals
    rowHeights.push({ hpx: 26 });  // total income
    rowHeights.push({ hpx: 26 });  // total expense
    rowHeights.push({ hpx: 28 });  // net amount
    ws["!rows"] = rowHeights;

    // Merges configuration
    ws["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } }, // Title
      { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } }  // Subtitle
    ];

    // Define dimensions of worksheet range
    ws["!ref"] = `A1:G${currentRow}`;

    XLSX.utils.book_append_sheet(wb, ws, "Cash Book");

    // Write to Excel buffer
    const excelBuffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    const filename = `CashBook_${business.slug}_${fromDate}_to_${toDate}.xlsx`;

    return new NextResponse(excelBuffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Failed to export cash book:", error);
    return NextResponse.json(
      { error: "Failed to export cash book" },
      { status: 500 }
    );
  }
}
