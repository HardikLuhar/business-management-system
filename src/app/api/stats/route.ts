import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const [totalQuotations, totalFoodItems, totalCategories, totalClients, bills] =
      await Promise.all([
        prisma.quotation.count({ where: { deletedAt: null } }),
        prisma.foodItem.count(),
        prisma.category.count(),
        prisma.client.count(),
        prisma.bill.findMany({
          where: { deletedAt: null },
          select: {
            id: true,
            finalAmount: true,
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
      const paid = bill.payments.reduce((sum, p) => sum + p.amount, 0);
      const pending = Math.max(0, bill.finalAmount - paid);
      if (pending > 0.01) {
        pendingDuesTotal += pending;
        pendingBillsCount++;
      }
    }

    const cashBookTotals = await prisma.cashBookDay.aggregate({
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
