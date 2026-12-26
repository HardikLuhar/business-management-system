import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAppConfig, sanitizeModules } from "@/lib/modules";
import { requirePermission } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/auditLog";

// GET - return app config (enabled businesses, modules, setup status, capacity)
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;

  try {
    const config = await getAppConfig();
    return NextResponse.json(config);
  } catch (error) {
    console.error("[AppConfig] GET error:", error);
    return NextResponse.json({ error: "Failed to load app configuration" }, { status: 500 });
  }
}

async function saveConfig(request: NextRequest, markSetupComplete: boolean) {
  const perm = await requirePermission("settings:write", request);
  if (!perm.ok) return perm.response;

  try {
    const body = await request.json();
    const cateringEnabled = Boolean(body.cateringEnabled);
    const farmhouseEnabled = Boolean(body.farmhouseEnabled);

    if (!cateringEnabled && !farmhouseEnabled) {
      return NextResponse.json(
        { error: "At least one business (Catering or Farmhouse) must be enabled." },
        { status: 400 }
      );
    }

    const enabledModules = sanitizeModules(
      body.enabledModules,
      cateringEnabled,
      farmhouseEnabled
    );

    const rawMax = Number(body.maxCateringEventsPerDay);
    const maxCateringEventsPerDay =
      Number.isFinite(rawMax) && rawMax >= 1 ? Math.floor(rawMax) : 3;

    const current = await getAppConfig();

    const updated = await prisma.$transaction(async (tx) => {
      const cfg = await tx.appConfig.upsert({
        where: { id: 1 },
        update: {
          setupCompleted: markSetupComplete ? true : current.setupCompleted,
          cateringEnabled,
          farmhouseEnabled,
          enabledModulesJson: JSON.stringify(enabledModules),
          maxCateringEventsPerDay,
        },
        create: {
          id: 1,
          setupCompleted: true,
          cateringEnabled,
          farmhouseEnabled,
          enabledModulesJson: JSON.stringify(enabledModules),
          maxCateringEventsPerDay,
        },
      });

      await tx.business.updateMany({
        where: { slug: "catering" },
        data: { isActive: cateringEnabled },
      });
      await tx.business.updateMany({
        where: { slug: "farmhouse" },
        data: { isActive: farmhouseEnabled },
      });

      return cfg;
    });

    await writeAuditLog({
      entityType: "AppConfig",
      entityId: 1,
      action: "UPDATE",
      description: markSetupComplete
        ? `Completed first-time setup (Catering=${cateringEnabled}, Farmhouse=${farmhouseEnabled})`
        : `Updated business & module settings (Catering=${cateringEnabled}, Farmhouse=${farmhouseEnabled}, maxEventsPerDay=${maxCateringEventsPerDay})`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({
      setupCompleted: updated.setupCompleted,
      cateringEnabled: updated.cateringEnabled,
      farmhouseEnabled: updated.farmhouseEnabled,
      enabledModules,
      maxCateringEventsPerDay: updated.maxCateringEventsPerDay,
    });
  } catch (error) {
    console.error("[AppConfig] SAVE error:", error);
    return NextResponse.json({ error: "Failed to save configuration" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return saveConfig(request, true);
}

export async function PUT(request: NextRequest) {
  return saveConfig(request, false);
}
