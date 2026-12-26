import { NextRequest, NextResponse } from "next/server";
import { createLocalBackup, applyRetentionPolicy } from "@/lib/backupService";
import { requirePermission } from "@/lib/rbac";

// POST - Create a manual backup (Admin only)
export async function POST(request: NextRequest) {
  const perm = await requirePermission("backup:manage", request);
  if (!perm.ok) return perm.response;
  try {
    const result = await createLocalBackup("Manual");

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || "Backup failed" },
        { status: 500 }
      );
    }

    // Apply retention policy after creating backup
    await applyRetentionPolicy();

    // Cloud upload is handled automatically by backupService after local backup creation.
    // The tryCloudUpload() call in _createZipBackup runs in the background.

    return NextResponse.json({
      success: true,
      filename: result.filename,
      sizeBytes: result.sizeBytes,
    });
  } catch (error) {
    console.error("[API/Backup/Create] Error:", error);
    return NextResponse.json(
      { error: "Failed to create backup" },
      { status: 500 }
    );
  }
}

