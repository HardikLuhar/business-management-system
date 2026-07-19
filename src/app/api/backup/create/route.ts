import { NextResponse } from "next/server";
import { createLocalBackup, applyRetentionPolicy, getBackupSettings } from "@/lib/backupService";

// POST - Create a manual backup
export async function POST() {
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

    // Check if cloud upload should happen
    const settings = await getBackupSettings();
    let cloudSynced = false;

    if (settings.cloudEnabled && settings.googleDriveTokens && result.filepath) {
      try {
        // Cloud upload will be implemented when Google Drive credentials are configured
        // For now, we log that cloud sync would happen here
        console.log("[API/Backup/Create] Cloud sync placeholder - credentials needed");
        // TODO: Implement actual Google Drive upload
        // const { uploadToGoogleDrive } = await import("@/lib/googleDriveService");
        // await uploadToGoogleDrive(result.filepath!, result.filename!, settings);
        // cloudSynced = true;
      } catch (err) {
        console.error("[API/Backup/Create] Cloud sync failed:", err);
        // Don't fail the backup just because cloud sync failed
      }
    }

    return NextResponse.json({
      success: true,
      filename: result.filename,
      sizeBytes: result.sizeBytes,
      cloudSynced,
    });
  } catch (error) {
    console.error("[API/Backup/Create] Error:", error);
    return NextResponse.json(
      { error: "Failed to create backup" },
      { status: 500 }
    );
  }
}
