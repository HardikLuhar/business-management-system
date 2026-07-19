import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

// GET company settings
export async function GET() {
  try {
    let settings = await prisma.companySettings.findFirst();
    if (!settings) {
      settings = await prisma.companySettings.create({
        data: {
          companyName: "Toran Caterers & Decoration",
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
  } catch (error) {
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
      },
      create: {
        companyName: body.companyName || "Toran Caterers & Decoration",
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
  } catch (error) {
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
