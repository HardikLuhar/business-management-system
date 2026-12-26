import { prisma } from "./prisma";

export interface AvailabilityConflict {
  type: "event" | "blocked";
  id: number;
  label: string;
  startDate: string;
  endDate: string;
  statusOrReason: string;
}

export interface FacilityChoice {
  name: string;
  charge: number;
}

export function calculateStayDays(checkInDate: string, checkOutDate: string): number {
  if (!checkInDate) return 1;
  if (!checkOutDate || checkOutDate <= checkInDate) return 1;
  const start = new Date(checkInDate + "T00:00:00Z");
  const end = new Date(checkOutDate + "T00:00:00Z");
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, diff);
}

export function parseFacilitiesJson(raw: string): FacilityChoice[] {
  try {
    const parsed = JSON.parse(raw || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x === "object" && typeof x.name === "string")
      .map((x) => ({ name: String(x.name), charge: Math.max(0, Number(x.charge) || 0) }));
  } catch {
    return [];
  }
}

export function computeFarmhouseTotals(params: {
  daysCount: number;
  pricePerDay: number;
  facilities: FacilityChoice[];
  extraCharges?: number;
  discountAmount?: number;
  taxPercent?: number;
}) {
  const days = Math.max(1, Math.round(params.daysCount || 1));
  const rate = Math.max(0, Number(params.pricePerDay) || 0);
  const rentAmount = Math.round(days * rate * 100) / 100;
  const facilitiesAmount = Math.round(
    params.facilities.reduce((sum, f) => sum + Math.max(0, Number(f.charge) || 0), 0) * 100
  ) / 100;
  const extraCharges = Math.max(0, Number(params.extraCharges) || 0);
  const gross = rentAmount + facilitiesAmount + extraCharges;
  const discountAmount = Math.min(gross, Math.max(0, Number(params.discountAmount) || 0));
  const taxable = Math.max(0, gross - discountAmount);
  const taxPercent = Math.max(0, Number(params.taxPercent) || 0);
  const taxAmount = Math.round(taxable * (taxPercent / 100) * 100) / 100;
  const totalAmount = Math.round((taxable + taxAmount) * 100) / 100;
  return {
    daysCount: days,
    pricePerDay: rate,
    rentAmount,
    facilitiesAmount,
    extraCharges,
    discountAmount,
    taxPercent,
    taxAmount,
    totalAmount,
  };
}

/**
 * Checks whether a property is free for [checkInDate, checkOutDate] against:
 *  - PropertyBlockedDate (inclusive overlap)
 *  - Confirmed / Checked-in FarmhouseEvent (stay overlap; checkout day allows new check-in)
 */
export async function checkPropertyAvailability(params: {
  propertyId: number;
  checkInDate: string;
  checkOutDate: string;
  excludeEventId?: number;
}): Promise<{ available: boolean; conflicts: AvailabilityConflict[] }> {
  const { propertyId, checkInDate, checkOutDate, excludeEventId } = params;
  const conflicts: AvailabilityConflict[] = [];

  if (!propertyId || !checkInDate || !checkOutDate) {
    return { available: true, conflicts };
  }

  // 1. Blocked dates (inclusive range overlap)
  const blocks = await prisma.propertyBlockedDate.findMany({
    where: {
      propertyId,
      deletedAt: null,
      startDate: { lte: checkOutDate },
      endDate: { gte: checkInDate },
    },
    orderBy: { startDate: "asc" },
  });
  for (const b of blocks) {
    conflicts.push({
      type: "blocked",
      id: b.id,
      label: `Blocked: ${b.reason}`,
      startDate: b.startDate,
      endDate: b.endDate,
      statusOrReason: b.reason,
    });
  }

  // 2. Confirmed / Checked-in events
  const events = await prisma.farmhouseEvent.findMany({
    where: {
      propertyId,
      deletedAt: null,
      status: { in: ["Confirmed", "Checked-in"] },
      ...(excludeEventId ? { id: { not: excludeEventId } } : {}),
      checkInDate: { lte: checkOutDate },
      checkOutDate: { gte: checkInDate },
    },
    include: { client: { select: { name: true } } },
    orderBy: { checkInDate: "asc" },
  });

  const isSameDayBooking = checkInDate === checkOutDate;
  for (const ev of events) {
    const isSameDayEvent = ev.checkInDate === ev.checkOutDate;
    const overlaps =
      isSameDayBooking || isSameDayEvent
        ? checkInDate <= ev.checkOutDate && ev.checkInDate <= checkOutDate
        : checkInDate < ev.checkOutDate && ev.checkInDate < checkOutDate;

    if (overlaps) {
      conflicts.push({
        type: "event",
        id: ev.id,
        label: `${ev.eventNumber} (${ev.client.name})`,
        startDate: ev.checkInDate,
        endDate: ev.checkOutDate,
        statusOrReason: ev.status,
      });
    }
  }

  return { available: conflicts.length === 0, conflicts };
}

export function computeDepositStatus(
  depositAmount: number,
  deductionAmount: number,
  refundedAmount: number
): "Held" | "Partially Refunded" | "Refunded" | "Forfeited" {
  const dep = Math.max(0, depositAmount);
  const ded = Math.max(0, deductionAmount);
  const ref = Math.max(0, refundedAmount);
  if (dep > 0 && ded >= dep && ref === 0) return "Forfeited";
  if (ref + ded >= dep && dep > 0) return "Refunded";
  if (ref > 0 || ded > 0) return "Partially Refunded";
  return "Held";
}
