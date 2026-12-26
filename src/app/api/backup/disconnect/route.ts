import { NextRequest, NextResponse } from "next/server";
import { disconnectGoogleDrive } from "@/lib/googleDriveService";
import { requirePermission } from "@/lib/rbac";

// POST - Disconnect Google Drive (Admin only)
export async function POST(request: NextRequest) {
  const perm = await requirePermission("backup:manage", request);
  if (!perm.ok) return perm.response;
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
