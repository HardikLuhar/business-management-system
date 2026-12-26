import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { prisma } from "./prisma";

export const BUSINESS_COOKIE_NAME = "catness_business_id";
export const DEFAULT_BUSINESS_ID = 1; // Catering

export interface BusinessRecord {
  id: number;
  slug: string;
  name: string;
  quotationPrefix: string;
  billPrefix: string;
  isActive: boolean;
}

/** Ensures the default businesses exist (idempotent safety helper). */
export async function listBusinesses(): Promise<BusinessRecord[]> {
  return prisma.business.findMany({
    where: { isActive: true },
    orderBy: { id: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      quotationPrefix: true,
      billPrefix: true,
      isActive: true,
    },
  });
}

/** Reads the requested business ID from explicit value, query param, or cookie. */
export async function resolveBusiness(
  request?: Request | NextRequest,
  explicitBusinessId?: unknown
): Promise<BusinessRecord | null> {
  let raw: string | number | undefined | null = null;

  if (explicitBusinessId !== undefined && explicitBusinessId !== null && explicitBusinessId !== "") {
    raw = String(explicitBusinessId);
  } else if (request) {
    try {
      const url = new URL(request.url);
      raw = url.searchParams.get("businessId");
    } catch {
      raw = null;
    }
    if (!raw && "cookies" in request && typeof request.cookies?.get === "function") {
      raw = request.cookies.get(BUSINESS_COOKIE_NAME)?.value || null;
    }
    if (!raw) {
      raw = request.headers.get("x-business-id");
    }
  }

  if (!raw) {
    try {
      const cookieStore = await cookies();
      raw = cookieStore.get(BUSINESS_COOKIE_NAME)?.value || null;
    } catch {
      raw = null;
    }
  }

  const parsed = raw ? parseInt(String(raw), 10) : DEFAULT_BUSINESS_ID;
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }

  const business = await prisma.business.findUnique({
    where: { id: parsed },
    select: {
      id: true,
      slug: true,
      name: true,
      quotationPrefix: true,
      billPrefix: true,
      isActive: true,
    },
  });

  if (business) return business;

  // If no explicit ID was supplied, fall back to default Catering business if it exists
  if (!raw) {
    return prisma.business.findFirst({
      where: { isActive: true },
      orderBy: { id: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        quotationPrefix: true,
        billPrefix: true,
        isActive: true,
      },
    });
  }

  return null;
}

function nextSequenceNumber(existingNumbers: string[], prefixWithDash: string): string {
  let maxSeq = 0;
  for (const num of existingNumbers) {
    if (!num.startsWith(prefixWithDash)) continue;
    const suffix = num.slice(prefixWithDash.length);
    const match = suffix.match(/^(\d+)$/);
    if (match) {
      const val = parseInt(match[1], 10);
      if (val > maxSeq) maxSeq = val;
    }
  }
  return `${prefixWithDash}${String(maxSeq + 1).padStart(3, "0")}`;
}

/** Generates the next quotation number for a business without altering existing numbers. */
export async function generateNextQuotationNumber(businessId: number): Promise<string> {
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  const prefix = business?.quotationPrefix || (businessId === 2 ? "FH" : "TC");
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const fullPrefix = `${prefix}-${dateStr}-`;

  const existing = await prisma.quotation.findMany({
    where: { quotationNumber: { startsWith: fullPrefix } },
    select: { quotationNumber: true },
  });

  return nextSequenceNumber(
    existing.map((r) => r.quotationNumber),
    fullPrefix
  );
}

/** Generates the next suggested manual bill number for a business without altering existing numbers. */
export async function generateNextBillNumber(businessId: number): Promise<string> {
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  const prefix = business?.billPrefix || (businessId === 2 ? "FH" : "CAT");
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const fullPrefix = `${prefix}-${dateStr}-`;

  const existing = await prisma.bill.findMany({
    where: { billNumber: { startsWith: fullPrefix } },
    select: { billNumber: true },
  });

  return nextSequenceNumber(
    existing.map((r) => r.billNumber),
    fullPrefix
  );
}
