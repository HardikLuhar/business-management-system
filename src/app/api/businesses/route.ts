import { NextRequest, NextResponse } from "next/server";
import { listBusinesses, resolveBusiness } from "@/lib/business";

// GET - list all active businesses and the currently active business
export async function GET(request: NextRequest) {
  try {
    const [businesses, active] = await Promise.all([
      listBusinesses(),
      resolveBusiness(request),
    ]);
    const validActive =
      active && businesses.some((b) => b.id === active.id)
        ? active.id
        : businesses[0]?.id ?? 1;
    return NextResponse.json({
      businesses,
      activeBusinessId: validActive,
    });
  } catch (error) {
    console.error("Failed to fetch businesses:", error);
    return NextResponse.json({ error: "Failed to fetch businesses" }, { status: 500 });
  }
}
