import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";
import {
  buildAbsentDaysFromStatus,
  parseAttendanceStatusMap,
} from "@/lib/attendance";

// GET - fetch attendance records for a given month (converts legacy absentDays into statusJson)
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("employees");
  if (!mod.ok) return mod.response;
  try {
    const searchParams = request.nextUrl.searchParams;
    const month = searchParams.get("month");

    if (!month) {
      return NextResponse.json(
        { error: "Month parameter is required (format: YYYY-MM)" },
        { status: 400 }
      );
    }

    const employees = await prisma.employee.findMany({
      where: { status: "Active" },
      orderBy: { name: "asc" },
    });

    const attendances = await prisma.attendance.findMany({
      where: { month },
    });

    const attendanceMap = new Map<
      number,
      { id: number; absentDays: number[]; statusJson: Record<string, string> }
    >();
    for (const att of attendances) {
      const mergedStatus = parseAttendanceStatusMap(att.statusJson, att.absentDays);
      attendanceMap.set(att.employeeId, {
        id: att.id,
        absentDays: buildAbsentDaysFromStatus(mergedStatus),
        statusJson: mergedStatus,
      });
    }

    const result = employees.map((emp) => {
      const att = attendanceMap.get(emp.id);
      return {
        employeeId: emp.id,
        employeeName: emp.name,
        employeeRole: emp.role || "",
        monthlySalary: emp.monthlySalary,
        attendanceId: att?.id || null,
        absentDays: att?.absentDays || [],
        statusJson: att?.statusJson || {},
      };
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Failed to fetch attendance:", error);
    return NextResponse.json({ error: "Failed to fetch attendance" }, { status: 500 });
  }
}

// POST - upsert attendance records for a given month
// Supports statusJson ({ "4": "Absent", "10": "HalfDay", "15": "Leave" }) and legacy absentDays.
export async function POST(request: NextRequest) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("employees");
  if (!mod.ok) return mod.response;
  try {
    const body = await request.json();

    if (!body.month) {
      return NextResponse.json({ error: "Month is required" }, { status: 400 });
    }
    if (!body.records || !Array.isArray(body.records)) {
      return NextResponse.json({ error: "Records array is required" }, { status: 400 });
    }

    const results = [];

    for (const record of body.records) {
      if (!record.employeeId) continue;

      const mergedStatus = parseAttendanceStatusMap(
        record.statusJson || null,
        record.statusJson ? [] : record.absentDays || []
      );
      const absentDays = buildAbsentDaysFromStatus(mergedStatus);

      const attendance = await prisma.attendance.upsert({
        where: {
          employeeId_month: {
            employeeId: record.employeeId,
            month: body.month,
          },
        },
        update: {
          absentDays: JSON.stringify(absentDays),
          statusJson: JSON.stringify(mergedStatus),
        },
        create: {
          employeeId: record.employeeId,
          month: body.month,
          absentDays: JSON.stringify(absentDays),
          statusJson: JSON.stringify(mergedStatus),
        },
      });

      results.push(attendance);
    }

    return NextResponse.json({ count: results.length, records: results }, { status: 200 });
  } catch (error) {
    console.error("Failed to save attendance:", error);
    return NextResponse.json({ error: "Failed to save attendance" }, { status: 500 });
  }
}
