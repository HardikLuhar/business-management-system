import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import crypto from "crypto";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";
import { getUploadsDir } from "@/lib/paths";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB

// POST - upload a farmhouse property photo into runtime uploads/ (automatically included in backup & restore)
export async function POST(request: NextRequest) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_properties");
  if (!mod.ok) return mod.response;

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPG, PNG, WebP, or GIF images are allowed." },
        { status: 400 }
      );
    }
    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Photo must be 8 MB or smaller." },
        { status: 400 }
      );
    }

    const uploadsDir = getUploadsDir();
    await mkdir(uploadsDir, { recursive: true });

    const sanitized = path.basename(file.name).replace(/[^a-zA-Z0-9._-]/g, "_");
    const rand = crypto.randomBytes(4).toString("hex");
    const filename = `fh_${Date.now()}_${rand}_${sanitized}`;
    const filepath = path.join(uploadsDir, filename);

    const bytes = await file.arrayBuffer();
    await writeFile(filepath, Buffer.from(bytes));

    return NextResponse.json(
      { filename, url: `/api/uploads/${filename}` },
      { status: 201 }
    );
  } catch (error) {
    console.error("[FarmhousePhotoUpload] error:", error);
    return NextResponse.json({ error: "Failed to upload photo" }, { status: 500 });
  }
}
