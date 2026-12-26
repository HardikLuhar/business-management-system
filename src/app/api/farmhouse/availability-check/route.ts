import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { checkPropertyAvailability } from "@/lib/farmhouseAvailability";

// GET /api/farmhouse/availability-check?propertyId=1&checkInDate=2027-01-10&checkOutDate=2027-01-12&excludeEventId=
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;

  const propertyId = parseInt(request.nextUrl.searchParams.get("propertyId") || "", 10);
  const checkInDate = request.nextUrl.searchParams.get("checkInDate") || "";
  const checkOutDate = request.nextUrl.searchParams.get("checkOutDate") || checkInDate;
  const excludeEventId =
    parseInt(request.nextUrl.searchParams.get("excludeEventId") || "0", 10) || undefined;

  if (Number.isNaN(propertyId) || !checkInDate) {
    return NextResponse.json({ available: true, conflicts: [] });
  }

  const result = await checkPropertyAvailability({
    propertyId,
    checkInDate,
    checkOutDate,
    excludeEventId,
  });
  return NextResponse.json(result);
}
