import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { getAppConfig, requireModule } from "@/lib/modules";
import { writeAuditLog } from "@/lib/auditLog";

const DEFAULT_FACILITIES = ["Pool", "Garden", "Parking", "Games", "Kitchen"];

export interface PropertyPhoto {
  filename: string;
  url: string;
  caption?: string;
}

export function parsePhotos(photosJson: string): PropertyPhoto[] {
  try {
    const parsed = JSON.parse(photosJson || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is PropertyPhoto =>
        p && typeof p === "object" && typeof p.filename === "string" && typeof p.url === "string"
    );
  } catch {
    return [];
  }
}

// GET - list farmhouse properties with facilities and active blocked dates
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;

  const cfg = await getAppConfig();
  const canReadProperties =
    cfg.enabledModules.includes("farmhouse_properties") ||
    cfg.enabledModules.includes("farmhouse_facilities") ||
    cfg.enabledModules.includes("farmhouse_availability") ||
    cfg.enabledModules.includes("farmhouse_quotations") ||
    cfg.enabledModules.includes("farmhouse_events");
  if (!canReadProperties) {
    return NextResponse.json(
      { error: "Farmhouse properties module is disabled.", code: "MODULE_DISABLED" },
      { status: 403 }
    );
  }

  try {
    const activeOnly = request.nextUrl.searchParams.get("activeOnly") === "true";
    const properties = await prisma.farmhouseProperty.findMany({
      where: {
        deletedAt: null,
        ...(activeOnly ? { isActive: true } : {}),
      },
      include: {
        facilities: { orderBy: { id: "asc" } },
        blockedDates: {
          where: { deletedAt: null },
          orderBy: { startDate: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      properties: properties.map((p) => ({
        ...p,
        photos: parsePhotos(p.photosJson),
      })),
    });
  } catch (error) {
    console.error("[FarmhouseProperties] GET error:", error);
    return NextResponse.json({ error: "Failed to fetch properties" }, { status: 500 });
  }
}

// POST - create a farmhouse property with default facilities
export async function POST(request: NextRequest) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_properties");
  if (!mod.ok) return mod.response;

  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      return NextResponse.json({ error: "Property name is required." }, { status: 400 });
    }

    const photos: PropertyPhoto[] = Array.isArray(body.photos)
      ? body.photos.filter(
          (p: unknown): p is PropertyPhoto =>
            Boolean(p) &&
            typeof p === "object" &&
            typeof (p as PropertyPhoto).filename === "string" &&
            typeof (p as PropertyPhoto).url === "string"
        )
      : [];

    const incomingFacilities = Array.isArray(body.facilities)
      ? body.facilities
      : DEFAULT_FACILITIES.map((facilityName) => ({
          name: facilityName,
          isAvailable: true,
          extraCharge: 0,
          underMaintenance: false,
          notes: "",
        }));

    const property = await prisma.farmhouseProperty.create({
      data: {
        businessId: 2,
        name,
        address: typeof body.address === "string" ? body.address.trim() : "",
        description: typeof body.description === "string" ? body.description.trim() : "",
        capacity: Math.max(0, parseInt(String(body.capacity ?? 0), 10) || 0),
        pricePerDay: Math.max(0, Number(body.pricePerDay) || 0),
        photosJson: JSON.stringify(photos),
        isActive: body.isActive !== false,
        facilities: {
          create: incomingFacilities
            .filter((f: { name?: string }) => typeof f?.name === "string" && f.name.trim())
            .map((f: {
              name: string;
              isAvailable?: boolean;
              extraCharge?: number;
              underMaintenance?: boolean;
              notes?: string;
            }) => ({
              name: f.name.trim(),
              isAvailable: f.isAvailable !== false,
              extraCharge: Math.max(0, Number(f.extraCharge) || 0),
              underMaintenance: Boolean(f.underMaintenance),
              notes: typeof f.notes === "string" ? f.notes.trim() : "",
            })),
        },
      },
      include: {
        facilities: { orderBy: { id: "asc" } },
        blockedDates: { where: { deletedAt: null }, orderBy: { startDate: "asc" } },
      },
    });

    await writeAuditLog({
      entityType: "FarmhouseProperty",
      entityId: property.id,
      action: "CREATE",
      description: `Created farmhouse property "${property.name}"`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json(
      { property: { ...property, photos: parsePhotos(property.photosJson) } },
      { status: 201 }
    );
  } catch (error) {
    console.error("[FarmhouseProperties] POST error:", error);
    return NextResponse.json({ error: "Failed to create property" }, { status: 500 });
  }
}
