import { NextRequest, NextResponse } from "next/server";
import { deleteBackupById } from "@/lib/backupService";

// DELETE - Delete a backup by ID (passed as query param)
export async function DELETE(request: NextRequest) {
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
