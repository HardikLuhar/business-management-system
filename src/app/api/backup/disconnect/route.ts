import { NextResponse } from "next/server";
import { disconnectGoogleDrive } from "@/lib/googleDriveService";

// POST - Disconnect Google Drive
export async function POST() {
  try {
    await disconnectGoogleDrive();

    return NextResponse.json({
      success: true,
      message: "Google Drive disconnected successfully",
    });
  } catch (error) {
    console.error("[API/Backup/Disconnect] Error:", error);
    return NextResponse.json(
      { error: "Failed to disconnect Google Drive" },
      { status: 500 }
    );
  }
}
