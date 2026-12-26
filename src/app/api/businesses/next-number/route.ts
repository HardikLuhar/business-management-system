import { NextRequest, NextResponse } from "next/server";
import {
  generateNextBillNumber,
  generateNextQuotationNumber,
  resolveBusiness,
} from "@/lib/business";

// GET - suggest next quotation or bill number for the active business
export async function GET(request: NextRequest) {
  try {
    const business = await resolveBusiness(request);
    if (!business) {
      return NextResponse.json({ error: "Invalid business" }, { status: 400 });
    }
    const type = request.nextUrl.searchParams.get("type") || "bill";
    const nextNumber =
      type === "quotation"
        ? await generateNextQuotationNumber(business.id)
        : await generateNextBillNumber(business.id);

    return NextResponse.json({
      businessId: business.id,
      businessName: business.name,
      nextNumber,
    });
  } catch (error) {
    console.error("Failed to generate next number:", error);
    return NextResponse.json({ error: "Failed to generate next number" }, { status: 500 });
  }
}
