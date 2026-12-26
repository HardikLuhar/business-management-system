import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/rbac";
import fs from "fs";

// GET - Download a backup file by ID (Admin only)
export async function GET(request: NextRequest) {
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

    const backup = await prisma.backupHistory.findUnique({ where: { id } });
    if (!backup) {
      return NextResponse.json({ error: "Backup not found" }, { status: 404 });
    }

    if (!fs.existsSync(backup.filepath)) {
      return NextResponse.json({ error: "Backup file not found on disk" }, { status: 404 });
    }

    const fileBuffer = fs.readFileSync(backup.filepath);

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${backup.filename}"`,
        "Content-Length": String(fileBuffer.length),
      },
    });
  } catch (error) {
    console.error("[API/Backup/Download] Error:", error);
    return NextResponse.json({ error: "Failed to download backup" }, { status: 500 });
  }
}
