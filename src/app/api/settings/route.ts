import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

// GET company settings
export async function GET() {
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
          gujaratiTyping: false,
        },
      });
    }
    return NextResponse.json(settings);
  } catch {
    return NextResponse.json({ error: "Failed to fetch settings" }, { status: 500 });
  }
}

// PUT (update) company settings
export async function PUT(request: Request) {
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
        ...(body.gujaratiTyping !== undefined
          ? { gujaratiTyping: Boolean(body.gujaratiTyping) }
          : {}),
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
        gujaratiTyping: Boolean(body.gujaratiTyping),
      },
    });
    return NextResponse.json(settings);
  } catch {
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
