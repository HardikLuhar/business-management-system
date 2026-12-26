export type AttendanceStatus = "Present" | "Absent" | "HalfDay" | "Leave";

export const ATTENDANCE_STATUS_CYCLE: AttendanceStatus[] = [
  "Present",
  "Absent",
  "HalfDay",
  "Leave",
];

function isValidStatus(value: unknown): value is AttendanceStatus {
  return (
    value === "Present" ||
    value === "Absent" ||
    value === "HalfDay" ||
    value === "Leave"
  );
}

/**
 * Merges statusJson with legacy absentDays array so older rows
 * with only absentDays convert cleanly to "Absent" entries.
 */
export function parseAttendanceStatusMap(
  statusJsonRaw: string | Record<string, string> | null | undefined,
  absentDaysRaw: string | number[] | null | undefined
): Record<string, AttendanceStatus> {
  const result: Record<string, AttendanceStatus> = {};

  let parsedAbsent: number[] = [];
  if (Array.isArray(absentDaysRaw)) {
    parsedAbsent = absentDaysRaw;
  } else if (typeof absentDaysRaw === "string") {
    try {
      const arr = JSON.parse(absentDaysRaw || "[]");
      if (Array.isArray(arr)) parsedAbsent = arr.map((n) => Number(n)).filter((n) => n > 0);
    } catch {
      parsedAbsent = [];
    }
  }
  for (const day of parsedAbsent) {
    result[String(day)] = "Absent";
  }

  let parsedStatus: Record<string, unknown> = {};
  if (statusJsonRaw && typeof statusJsonRaw === "object") {
    parsedStatus = statusJsonRaw;
  } else if (typeof statusJsonRaw === "string") {
    try {
      const obj = JSON.parse(statusJsonRaw || "{}");
      if (obj && typeof obj === "object" && !Array.isArray(obj)) {
        parsedStatus = obj as Record<string, unknown>;
      }
    } catch {
      parsedStatus = {};
    }
  }

  for (const [dayKey, rawVal] of Object.entries(parsedStatus)) {
    if (rawVal === "Half Day") {
      result[dayKey] = "HalfDay";
    } else if (isValidStatus(rawVal)) {
      if (rawVal === "Present") {
        delete result[dayKey];
      } else {
        result[dayKey] = rawVal;
      }
    }
  }

  return result;
}

/** Keeps Attendance.absentDays synchronized with all "Absent" entries for backward compatibility. */
export function buildAbsentDaysFromStatus(statusMap: Record<string, string>): number[] {
  return Object.entries(statusMap)
    .filter(([, st]) => st === "Absent")
    .map(([d]) => parseInt(d, 10))
    .filter((d) => !Number.isNaN(d) && d > 0)
    .sort((a, b) => a - b);
}

/**
 * Confirmed salary rule:
 *   Present  = 1.0 day paid (0 deducted)
 *   Leave    = 1.0 day paid (0 deducted)
 *   Half Day = 0.5 day paid (0.5 deducted)
 *   Absent   = 0.0 day paid (1.0 deducted)
 */
export function summarizeAttendance(
  statusMap: Record<string, string>,
  totalDays: number
) {
  let absentCount = 0;
  let halfDayCount = 0;
  let leaveCount = 0;

  for (let d = 1; d <= totalDays; d++) {
    const st = statusMap[String(d)];
    if (st === "Absent") absentCount++;
    else if (st === "HalfDay" || st === "Half Day") halfDayCount++;
    else if (st === "Leave") leaveCount++;
  }

  const presentCount = Math.max(0, totalDays - absentCount - halfDayCount - leaveCount);
  const paidDays = Math.max(0, totalDays - absentCount - halfDayCount * 0.5);

  return {
    presentDays: presentCount,
    absentDays: absentCount,
    halfDays: halfDayCount,
    leaveDays: leaveCount,
    paidDays,
  };
}
