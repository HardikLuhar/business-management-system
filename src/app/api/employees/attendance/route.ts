import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// GET - fetch attendance records for a given month
// Query params: month=YYYY-MM
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const month = searchParams.get("month");

    if (!month) {
      return NextResponse.json(
        { error: "Month parameter is required (format: YYYY-MM)" },
        { status: 400 }
      );
    }

    // Fetch all active employees
    const employees = await prisma.employee.findMany({
      where: { status: "Active" },
      orderBy: { name: "asc" },
    });

    // Fetch attendance records for this month
    const attendances = await prisma.attendance.findMany({
      where: { month },
    });

    // Build a map of employeeId -> attendance record
    const attendanceMap = new Map<number, { id: number; absentDays: number[]; statusJson: Record<string, string> }>();
    for (const att of attendances) {
      attendanceMap.set(att.employeeId, {
        id: att.id,
        absentDays: JSON.parse(att.absentDays) as number[],
        statusJson: JSON.parse(att.statusJson) as Record<string, string>,
      });
    }

    // Combine employees with their attendance data
    const result = employees.map((emp) => {
      const att = attendanceMap.get(emp.id);
      return {
        employeeId: emp.id,
        employeeName: emp.name,
        monthlySalary: emp.monthlySalary,
        attendanceId: att?.id || null,
        absentDays: att?.absentDays || [],
        statusJson: att?.statusJson || {},
      };
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Failed to fetch attendance:", error);
    return NextResponse.json(
      { error: "Failed to fetch attendance" },
      { status: 500 }
    );
  }
}

// POST - upsert attendance records for a given month
// Body: { month: "YYYY-MM", records: [{ employeeId: number, absentDays: number[] }] }
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.month) {
      return NextResponse.json(
        { error: "Month is required" },
        { status: 400 }
      );
    }

    if (!body.records || !Array.isArray(body.records)) {
      return NextResponse.json(
        { error: "Records array is required" },
        { status: 400 }
      );
    }

    const results = [];

    for (const record of body.records) {
      if (!record.employeeId) continue;

      const absentDays = record.absentDays || [];
      // Build statusJson from absentDays for future compatibility
      const statusJson: Record<string, string> = {};
      for (const day of absentDays) {
        statusJson[String(day)] = "Absent";
      }

      const attendance = await prisma.attendance.upsert({
        where: {
          employeeId_month: {
            employeeId: record.employeeId,
            month: body.month,
          },
        },
        update: {
          absentDays: JSON.stringify(absentDays),
          statusJson: JSON.stringify(statusJson),
        },
        create: {
          employeeId: record.employeeId,
          month: body.month,
          absentDays: JSON.stringify(absentDays),
          statusJson: JSON.stringify(statusJson),
        },
      });

      results.push(attendance);
    }

    return NextResponse.json(
      { count: results.length, records: results },
      { status: 200 }
    );
  } catch (error) {
    console.error("Failed to save attendance:", error);
    return NextResponse.json(
      { error: "Failed to save attendance" },
      { status: 500 }
    );
  }
}
