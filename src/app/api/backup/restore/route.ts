import { NextRequest, NextResponse } from "next/server";
import { restoreBackup, validateBackup, getBackupDir } from "@/lib/backupService";
import { prisma } from "@/lib/prisma";
import { downloadBackupFromDrive } from "@/lib/googleDriveService";
import { requirePermission } from "@/lib/rbac";
import path from "path";
import fs from "fs";

// POST - Restore from a backup (Admin only)
export async function POST(request: NextRequest) {
  const perm = await requirePermission("backup:restore", request);
  if (!perm.ok) return perm.response;
  let tempUploadedZip: string | null = null;

  try {
    const contentType = request.headers.get("content-type") || "";
    let zipPath: string | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file") as File | null;
      if (!file) {
        return NextResponse.json({ error: "No backup ZIP file provided" }, { status: 400 });
      }
      if (!file.name.toLowerCase().endsWith(".zip")) {
        return NextResponse.json({ error: "Only .zip backup files are allowed" }, { status: 400 });
      }
      const backupDir = getBackupDir();
      tempUploadedZip = path.join(backupDir, `uploaded_restore_${Date.now()}.zip`);
      const bytes = await file.arrayBuffer();
      fs.writeFileSync(tempUploadedZip, Buffer.from(bytes));
      zipPath = tempUploadedZip;
    } else {
      const body = await request.json();
      const { backupId, source } = body as {
        backupId?: number;
        source?: "local" | "cloud";
      };

      if (!backupId || typeof backupId !== "number") {
        return NextResponse.json(
          { error: "Provide a valid backupId or upload a .zip backup file" },
          { status: 400 }
        );
      }

      const backup = await prisma.backupHistory.findUnique({ where: { id: backupId } });
      if (!backup) {
        return NextResponse.json({ error: "Backup not found" }, { status: 404 });
      }

      const backupDir = path.resolve(getBackupDir());
      const resolvedLocalPath = backup.filepath ? path.resolve(backup.filepath) : "";
      const isInsideBackupDir =
        resolvedLocalPath.startsWith(backupDir + path.sep) && fs.existsSync(resolvedLocalPath);

      if (isInsideBackupDir && source !== "cloud") {
        zipPath = resolvedLocalPath;
      } else if (backup.cloudFileId && (source === "cloud" || !isInsideBackupDir)) {
        try {
          const safeFilename = path.basename(backup.filename || `backup_${backup.id}.zip`);
          const tempPath = path.join(backupDir, `cloud_restore_${safeFilename}`);
          await downloadBackupFromDrive(backup.cloudFileId, tempPath);
          zipPath = tempPath;
          tempUploadedZip = tempPath;
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : "Download failed";
          return NextResponse.json(
            { error: `Failed to download backup from Google Drive: ${errMsg}` },
            { status: 500 }
          );
        }
      } else {
        return NextResponse.json(
          { error: "Backup file not found locally and no cloud copy available" },
          { status: 404 }
        );
      }
    }

    // 1. Validate ZIP structure, path safety, and SQLite integrity
    const validation = validateBackup(zipPath);
    if (!validation.valid) {
      return NextResponse.json(
        {
          error: "Backup validation failed",
          details: validation.errors,
        },
        { status: 400 }
      );
    }

    // 2. Restore safely (creates pre-restore safety backup first)
    const result = await restoreBackup(zipPath);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || "Restore failed" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Backup restored successfully. Please refresh or restart the application.",
      metadata: validation.metadata,
    });
  } catch (error) {
    console.error("[API/Backup/Restore] Error:", error);
    return NextResponse.json(
      { error: "Failed to restore backup" },
      { status: 500 }
    );
  } finally {
    if (tempUploadedZip && fs.existsSync(tempUploadedZip)) {
      try {
        fs.unlinkSync(tempUploadedZip);
      } catch {
        /* ignore */
      }
    }
  }
}
