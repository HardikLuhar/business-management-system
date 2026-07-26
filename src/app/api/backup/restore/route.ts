import { NextRequest, NextResponse } from "next/server";
import { restoreBackup, validateBackup, getBackupDir } from "@/lib/backupService";
import { prisma } from "@/lib/prisma";
import { downloadBackupFromDrive } from "@/lib/googleDriveService";
import path from "path";
import fs from "fs";

// POST - Restore from a backup (by backup history ID or file path)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { backupId, filepath, source } = body as {
      backupId?: number;
      filepath?: string;
      source?: "local" | "cloud";
    };

    let zipPath: string | undefined;

    if (backupId) {
      // Restore from a backup in history
      const backup = await prisma.backupHistory.findUnique({ where: { id: backupId } });
      if (!backup) {
        return NextResponse.json({ error: "Backup not found" }, { status: 404 });
      }

      // Check if local file exists
      if (fs.existsSync(backup.filepath)) {
        zipPath = backup.filepath;
      } else if (backup.cloudFileId && (source === "cloud" || !fs.existsSync(backup.filepath))) {
        // Download from cloud if local file is missing
        try {
          const tempDir = getBackupDir();
          const tempPath = path.join(tempDir, `cloud_restore_${backup.filename}`);
          await downloadBackupFromDrive(backup.cloudFileId, tempPath);
          zipPath = tempPath;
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
    } else if (filepath) {
      zipPath = filepath;
    } else {
      return NextResponse.json(
        { error: "Provide either backupId or filepath" },
        { status: 400 }
      );
    }

    // 1. Validate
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

    // 2. Restore
    const result = await restoreBackup(zipPath);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || "Restore failed" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Backup restored successfully. Please restart the application.",
      metadata: validation.metadata,
    });
  } catch (error) {
    console.error("[API/Backup/Restore] Error:", error);
    return NextResponse.json(
      { error: "Failed to restore backup" },
      { status: 500 }
    );
  }
}

