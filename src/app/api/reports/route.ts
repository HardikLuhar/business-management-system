import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";
import { buildFinancialReport, type ReportScope } from "@/lib/reports";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// GET /api/reports?scope=catering|farmhouse|combined&from=YYYY-MM-DD&to=YYYY-MM-DD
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

    const report = await buildFinancialReport({ scope, from, to });
    return NextResponse.json(report);
  } catch (error) {
    console.error("[Reports] GET error:", error);
    return NextResponse.json({ error: "Failed to generate report" }, { status: 500 });
  }
}
