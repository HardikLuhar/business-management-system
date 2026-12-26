import { NextRequest, NextResponse } from "next/server";
import { deleteBackupById } from "@/lib/backupService";
import { prisma } from "@/lib/prisma";
import { deleteBackupFromDrive } from "@/lib/googleDriveService";
import { requirePermission } from "@/lib/rbac";

// DELETE - Delete a backup by ID (Admin only)
export async function DELETE(request: NextRequest) {
  const perm = await requirePermission("backup:manage", request);
  if (!perm.ok) return perm.response;
  try {
    const { searchParams } = new URL(request.url);
    const idStr = searchParams.get("id");

    if (!idStr) {
      return NextResponse.json({ error: "Missing backup id" }, { status: 400 });
    }

    const id = parseInt(idStr, 10);
    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid backup id" }, { status: 400 });
    }

    // Check if backup has a cloud file and delete it from Drive first
    const backup = await prisma.backupHistory.findUnique({ where: { id } });
    if (backup?.cloudFileId) {
      await deleteBackupFromDrive(backup.cloudFileId).catch((err) => {
        console.error("[API/Backup/Delete] Failed to delete from Google Drive:", err);
        // Don't fail the local delete if cloud delete fails
      });
    }

    const result = await deleteBackupById(id);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[API/Backup/Delete] Error:", error);
    return NextResponse.json({ error: "Failed to delete backup" }, { status: 500 });
  }
}

