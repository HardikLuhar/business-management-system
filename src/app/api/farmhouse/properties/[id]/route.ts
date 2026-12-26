import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { getAppConfig, requireModule } from "@/lib/modules";
import { writeAuditLog, computeChanges } from "@/lib/auditLog";
import { parsePhotos, type PropertyPhoto } from "../route";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;

  const cfg = await getAppConfig();
  const allowed =
    cfg.enabledModules.includes("farmhouse_properties") ||
    cfg.enabledModules.includes("farmhouse_facilities") ||
    cfg.enabledModules.includes("farmhouse_availability") ||
    cfg.enabledModules.includes("farmhouse_quotations") ||
    cfg.enabledModules.includes("farmhouse_events");
  if (!allowed) {
    return NextResponse.json(
      { error: "Farmhouse properties module is disabled.", code: "MODULE_DISABLED" },
      { status: 403 }
    );
  }

  try {
    const { id } = await params;
    const propertyId = parseInt(id, 10);
    if (Number.isNaN(propertyId)) {
      return NextResponse.json({ error: "Invalid property ID" }, { status: 400 });
    }

    const property = await prisma.farmhouseProperty.findUnique({
      where: { id: propertyId },
      include: {
        facilities: { orderBy: { id: "asc" } },
        blockedDates: {
          where: { deletedAt: null },
          orderBy: { startDate: "asc" },
        },
      },
    });
    if (!property || property.deletedAt) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }

    return NextResponse.json({
      property: { ...property, photos: parsePhotos(property.photosJson) },
    });
  } catch (error) {
    console.error("[FarmhouseProperty] GET error:", error);
    return NextResponse.json({ error: "Failed to load property" }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_properties");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const propertyId = parseInt(id, 10);
    if (Number.isNaN(propertyId)) {
      return NextResponse.json({ error: "Invalid property ID" }, { status: 400 });
    }

    const existing = await prisma.farmhouseProperty.findUnique({
      where: { id: propertyId },
      include: { facilities: true },
    });
    if (!existing || existing.deletedAt) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }

    const body = await request.json();
    const nextName =
      typeof body.name === "string" ? body.name.trim() : existing.name;
    if (!nextName) {
      return NextResponse.json({ error: "Property name cannot be empty." }, { status: 400 });
    }

    let nextPhotosJson = existing.photosJson;
    if (Array.isArray(body.photos)) {
      const sanitizedPhotos: PropertyPhoto[] = body.photos
        .filter(
          (p: unknown): p is PropertyPhoto =>
            Boolean(p) &&
            typeof p === "object" &&
            typeof (p as PropertyPhoto).filename === "string" &&
            typeof (p as PropertyPhoto).url === "string"
        )
        .map((p: PropertyPhoto) => ({
          filename: p.filename,
          url: p.url,
          caption: typeof p.caption === "string" ? p.caption.trim() : "",
        }));
      nextPhotosJson = JSON.stringify(sanitizedPhotos);
    }

    // Optional facilities replacement/upsert
    if (Array.isArray(body.facilities)) {
      const incoming = body.facilities
        .filter((f: { name?: string }) => typeof f?.name === "string" && f.name.trim())
        .map((f: {
          id?: number;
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
        }));

      const seenNames = new Set<string>();
      const deduped = incoming.filter((f: { name: string }) => {
        const key = f.name.toLowerCase();
        if (seenNames.has(key)) return false;
        seenNames.add(key);
        return true;
      });

      await prisma.propertyFacility.deleteMany({ where: { propertyId } });
      if (deduped.length > 0) {
        await prisma.propertyFacility.createMany({
          data: deduped.map((f: {
            name: string;
            isAvailable: boolean;
            extraCharge: number;
            underMaintenance: boolean;
            notes: string;
          }) => ({
            propertyId,
            name: f.name,
            isAvailable: f.isAvailable,
            extraCharge: f.extraCharge,
            underMaintenance: f.underMaintenance,
            notes: f.notes,
          })),
        });
      }
    }

    const updated = await prisma.farmhouseProperty.update({
      where: { id: propertyId },
      data: {
        name: nextName,
        address: typeof body.address === "string" ? body.address.trim() : existing.address,
        description:
          typeof body.description === "string" ? body.description.trim() : existing.description,
        capacity:
          body.capacity !== undefined
            ? Math.max(0, parseInt(String(body.capacity), 10) || 0)
            : existing.capacity,
        pricePerDay:
          body.pricePerDay !== undefined
            ? Math.max(0, Number(body.pricePerDay) || 0)
            : existing.pricePerDay,
        photosJson: nextPhotosJson,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive,
      },
      include: {
        facilities: { orderBy: { id: "asc" } },
        blockedDates: { where: { deletedAt: null }, orderBy: { startDate: "asc" } },
      },
    });

    const changes = computeChanges(
      existing as unknown as Record<string, unknown>,
      updated as unknown as Record<string, unknown>,
      ["name", "address", "capacity", "pricePerDay", "isActive"]
    );
    await writeAuditLog({
      entityType: "FarmhouseProperty",
      entityId: propertyId,
      action: "UPDATE",
      description: `Updated farmhouse property "${updated.name}"`,
      changes,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({
      property: { ...updated, photos: parsePhotos(updated.photosJson) },
    });
  } catch (error) {
    console.error("[FarmhouseProperty] PUT error:", error);
    return NextResponse.json({ error: "Failed to update property" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("delete:any", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_properties");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const propertyId = parseInt(id, 10);
    if (Number.isNaN(propertyId)) {
      return NextResponse.json({ error: "Invalid property ID" }, { status: 400 });
    }

    const existing = await prisma.farmhouseProperty.findUnique({ where: { id: propertyId } });
    if (!existing || existing.deletedAt) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }

    await prisma.farmhouseProperty.update({
      where: { id: propertyId },
      data: { deletedAt: new Date() },
    });

    await writeAuditLog({
      entityType: "FarmhouseProperty",
      entityId: propertyId,
      action: "DELETE",
      description: `Deleted (soft) farmhouse property "${existing.name}"`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[FarmhouseProperty] DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete property" }, { status: 500 });
  }
}
