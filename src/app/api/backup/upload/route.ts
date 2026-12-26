import { NextRequest, NextResponse } from "next/server";
import { uploadPendingBackups, tryCloudUpload } from "@/lib/googleDriveService";
import { requirePermission } from "@/lib/rbac";

// POST - Manually trigger cloud upload (Admin only)
export async function POST(request: NextRequest) {
  const perm = await requirePermission("backup:manage", request);
  if (!perm.ok) return perm.response;
  try {
    const body = await request.json().catch(() => ({}));
    const { backupId } = body as { backupId?: number };

    if (backupId) {
      // Upload a specific backup
      await tryCloudUpload(backupId);
      return NextResponse.json({
        success: true,
        message: `Cloud upload triggered for backup #${backupId}`,
      });
    } else {
      // Upload all pending backups
      await uploadPendingBackups();
      return NextResponse.json({
        success: true,
        message: "All pending uploads processed",
      });
    }
  } catch (error) {
    console.error("[API/Backup/Upload] Error:", error);
    return NextResponse.json(
      { error: "Failed to upload to cloud" },
      { status: 500 }
    );
  }
}
