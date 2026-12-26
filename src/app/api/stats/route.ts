import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { computeBillDues, roundCurrency } from "@/lib/billCalculations";
import { resolveBusiness } from "@/lib/business";

export async function GET(request: NextRequest) {
  try {
    const business = await resolveBusiness(request);
    if (!business) {
      return NextResponse.json({ error: "Invalid business" }, { status: 400 });
    }

    const [totalQuotations, totalFoodItems, totalCategories, totalClients, bills] =
      await Promise.all([
        prisma.quotation.count({
          where: { deletedAt: null, businessId: business.id },
        }),
        prisma.foodItem.count(),
        prisma.category.count(),
        prisma.client.count(),
        prisma.bill.findMany({
          where: { deletedAt: null, businessId: business.id },
          select: {
            id: true,
            finalAmount: true,
            lessAdvance: true,
            payments: {
              where: { deletedAt: null },
              select: { amount: true },
            },
          },
        }),
      ]);

    const totalBills = bills.length;
    let pendingDuesTotal = 0;
    let pendingBillsCount = 0;
    for (const bill of bills) {
      const { pendingAmount } = computeBillDues({
        finalAmount: bill.finalAmount,
        lessAdvance: bill.lessAdvance,
        payments: bill.payments,
      });
      if (pendingAmount > 0.01) {
        pendingDuesTotal = roundCurrency(pendingDuesTotal + pendingAmount);
        pendingBillsCount++;
      }
    }

    const cashBookTotals = await prisma.cashBookDay.aggregate({
      where: { businessId: business.id },
      _sum: {
        totalIncome: true,
        totalExpense: true,
        netAmount: true,
      },
    });
    const cashBookSummary = {
      totalIncome: cashBookTotals._sum.totalIncome || 0,
      totalExpense: cashBookTotals._sum.totalExpense || 0,
      netAmount: cashBookTotals._sum.netAmount || 0,
    };

    return NextResponse.json({
      businessId: business.id,
      businessName: business.name,
      totalQuotations,
      totalFoodItems,
      totalCategories,
      totalClients,
      totalBills,
      pendingDuesTotal: Math.round(pendingDuesTotal * 100) / 100,
      pendingBillsCount,
      cashBookToday: cashBookSummary,
    });
  } catch {
    return NextResponse.json({
      totalQuotations: 0,
      totalFoodItems: 0,
      totalCategories: 0,
      totalClients: 0,
      totalBills: 0,
      pendingDuesTotal: 0,
      pendingBillsCount: 0,
      cashBookToday: { totalIncome: 0, totalExpense: 0, netAmount: 0 },
    });
  }
}
