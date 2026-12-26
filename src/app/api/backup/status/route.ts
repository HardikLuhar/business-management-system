import { NextRequest, NextResponse } from "next/server";
import { getBackupStatus } from "@/lib/backupService";
import { requirePermission } from "@/lib/rbac";

// GET - Returns backup status summary for dashboard widget (Admin/Owner)
export async function GET(request: NextRequest) {
  const perm = await requirePermission("backup:view", request);
  if (!perm.ok) return perm.response;
  try {
    const status = await getBackupStatus();
    return NextResponse.json(status);
  } catch (error) {
    console.error("[API/Backup/Status] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch backup status" },
      { status: 500 }
    );
  }
}
