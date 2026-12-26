import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";

// GET company settings (readable by all signed-in roles for branding/printing)
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  try {
    let settings = await prisma.companySettings.findFirst();
    if (!settings) {
      settings = await prisma.companySettings.create({
        data: {
          companyName: "My Company",
          address: "",
          contact1: "",
          contact2: "",
          footerText: "",
          terms: "",
          bankName: "",
          accountHolderName: "",
          accountNumber: "",
          ifscCode: "",
          branchName: "",
          upiId: "",
          paymentInstructions: "",
        },
      });
    }
    return NextResponse.json(settings);
  } catch {
    return NextResponse.json({ error: "Failed to fetch settings" }, { status: 500 });
  }
}

// PUT (update) company settings (Admin only)
export async function PUT(request: NextRequest) {
  const perm = await requirePermission("settings:write", request);
  if (!perm.ok) return perm.response;
  try {
    const body = await request.json();
    const settings = await prisma.companySettings.upsert({
      where: { id: 1 },
      update: {
        companyName: body.companyName,
        logo: body.logo,
        address: body.address,
        contact1: body.contact1,
        contact2: body.contact2,
        gst: body.gst,
        footerText: body.footerText,
        terms: body.terms,
        bankName: body.bankName ?? "",
        accountHolderName: body.accountHolderName ?? "",
        accountNumber: body.accountNumber ?? "",
        ifscCode: body.ifscCode ?? "",
        branchName: body.branchName ?? "",
        upiId: body.upiId ?? "",
        signatureImage: body.signatureImage,
        paymentQrCode: body.paymentQrCode,
        paymentInstructions: body.paymentInstructions ?? "",
      },
      create: {
        companyName: body.companyName || "My Company",
        logo: body.logo,
        address: body.address || "",
        contact1: body.contact1 || "",
        contact2: body.contact2 || "",
        gst: body.gst,
        footerText: body.footerText || "",
        terms: body.terms || "",
        bankName: body.bankName || "",
        accountHolderName: body.accountHolderName || "",
        accountNumber: body.accountNumber || "",
        ifscCode: body.ifscCode || "",
        branchName: body.branchName || "",
        upiId: body.upiId || "",
        signatureImage: body.signatureImage,
        paymentQrCode: body.paymentQrCode,
        paymentInstructions: body.paymentInstructions || "",
      },
    });
    return NextResponse.json(settings);
  } catch {
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
