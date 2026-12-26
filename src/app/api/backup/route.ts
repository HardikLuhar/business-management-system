import { NextRequest, NextResponse } from "next/server";
import { getBackupHistory, getBackupSettings, updateBackupSettings } from "@/lib/backupService";
import { restartBackupScheduler } from "@/lib/cronService";
import { isGoogleConfigured } from "@/lib/googleDriveService";
import { requirePermission } from "@/lib/rbac";

// GET - Fetch backup history and settings (Admin only)
export async function GET(request: NextRequest) {
  const perm = await requirePermission("backup:manage", request);
  if (!perm.ok) return perm.response;
  try {
    const [history, settings] = await Promise.all([
      getBackupHistory(),
      getBackupSettings(),
    ]);

    // Determine next backup time
    let nextBackup: string | null = null;
    if (settings.backupFrequency !== "manual") {
      const [h, m] = (settings.backupTime || "02:00").split(":").map(Number);
      const now = new Date();
      const next = new Date(now);
      next.setHours(h, m, 0, 0);
      if (next <= now) {
        next.setDate(next.getDate() + (settings.backupFrequency === "weekly" ? 7 : 1));
      }
      nextBackup = next.toISOString();
    }

    return NextResponse.json({
      history,
      settings: {
        cloudEnabled: settings.cloudEnabled,
        cloudProvider: settings.cloudProvider,
        backupFrequency: settings.backupFrequency,
        backupTime: settings.backupTime,
        retainDailyCount: settings.retainDailyCount,
        retainMonthlyCount: settings.retainMonthlyCount,
        hasGoogleDriveToken: !!settings.googleDriveTokens,
        googleConnected: settings.googleConnected,
        connectedEmail: settings.connectedEmail,
        googleDriveFolderId: settings.googleDriveFolderId,
        isGoogleConfigured: isGoogleConfigured(),
      },
      nextBackup,
    });
  } catch (error) {
    console.error("[API/Backup] GET error:", error);
    return NextResponse.json({ error: "Failed to fetch backup data" }, { status: 500 });
  }
}

// POST - Update backup settings (Admin only)
export async function POST(request: NextRequest) {
  const perm = await requirePermission("backup:manage", request);
  if (!perm.ok) return perm.response;
  try {
    const body = await request.json();

    const updateData: Parameters<typeof updateBackupSettings>[0] = {};

    if (typeof body.cloudEnabled === "boolean") updateData.cloudEnabled = body.cloudEnabled;
    if (typeof body.cloudProvider === "string") updateData.cloudProvider = body.cloudProvider;
    if (typeof body.backupFrequency === "string") updateData.backupFrequency = body.backupFrequency;
    if (typeof body.backupTime === "string") updateData.backupTime = body.backupTime;
    if (typeof body.retainDailyCount === "number") updateData.retainDailyCount = body.retainDailyCount;
    if (typeof body.retainMonthlyCount === "number") updateData.retainMonthlyCount = body.retainMonthlyCount;

    const settings = await updateBackupSettings(updateData);

    // Restart the scheduler with new settings
    await restartBackupScheduler();

    return NextResponse.json({
      success: true,
      settings: {
        cloudEnabled: settings.cloudEnabled,
        cloudProvider: settings.cloudProvider,
        backupFrequency: settings.backupFrequency,
        backupTime: settings.backupTime,
        retainDailyCount: settings.retainDailyCount,
        retainMonthlyCount: settings.retainMonthlyCount,
        googleConnected: settings.googleConnected,
        connectedEmail: settings.connectedEmail,
      },
    });
  } catch (error) {
    console.error("[API/Backup] POST error:", error);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}

