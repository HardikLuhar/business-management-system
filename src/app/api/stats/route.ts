import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];

    const [totalQuotations, totalFoodItems, totalCategories, totalClients, totalBills] =
      await Promise.all([
        prisma.quotation.count(),
        prisma.foodItem.count(),
        prisma.category.count(),
        prisma.client.count(),
        prisma.bill.count(),
      ]);

    // Fetch today's cash book summary
    let cashBookToday = { totalIncome: 0, totalExpense: 0, netAmount: 0 };
    const todayDay = await prisma.cashBookDay.findUnique({
      where: { date: todayStr },
    });
    if (todayDay) {
      cashBookToday = {
        totalIncome: todayDay.totalIncome,
        totalExpense: todayDay.totalExpense,
        netAmount: todayDay.netAmount,
      };
    }

    return NextResponse.json({
      totalQuotations,
      totalFoodItems,
      totalCategories,
      totalClients,
      totalBills,
      cashBookToday,
    });
  } catch {
    return NextResponse.json({
      totalQuotations: 0,
      totalFoodItems: 0,
      totalCategories: 0,
      totalClients: 0,
      totalBills: 0,
      cashBookToday: { totalIncome: 0, totalExpense: 0, netAmount: 0 },
    });
  }
}
