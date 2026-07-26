import { NextResponse } from "next/server";
import { getBackupStatus } from "@/lib/backupService";

// GET - Returns backup status summary for dashboard widget
export async function GET() {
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
