import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getEffectiveClerkId } from "@/lib/auth-utils";
import { getRatePerGram } from "@/lib/jewellery/calculations";

function getDateBounds(range: string, customFrom?: string | null, customTo?: string | null) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let from = startOfToday;
  let to = new Date(now.getTime() + 86400000);

  switch (range) {
    case "YESTERDAY": {
      from = new Date(startOfToday.getTime() - 86400000);
      to = startOfToday;
      break;
    }
    case "THIS_WEEK": {
      const day = now.getDay();
      from = new Date(startOfToday.getTime() - day * 86400000);
      break;
    }
    case "THIS_MONTH": {
      from = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    }
    case "LAST_MONTH": {
      from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      to = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    }
    case "THIS_YEAR": {
      from = new Date(now.getFullYear(), 0, 1);
      break;
    }
    case "CUSTOM": {
      if (customFrom) from = new Date(customFrom);
      if (customTo) to = new Date(new Date(customTo).getTime() + 86400000);
      break;
    }
    case "ALL": {
      from = new Date(2000, 0, 1);
      break;
    }
    default:
      break;
  }
  return { from, to, startOfToday };
}

export async function GET(req: NextRequest) {
  try {
    const clerkUserId = await getEffectiveClerkId();
    if (!clerkUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const range = searchParams.get("range") || "THIS_MONTH";
    const metalFilter = (searchParams.get("metal") || "ALL").toUpperCase();
    const customFrom = searchParams.get("from");
    const customTo = searchParams.get("to");

    const { from, to, startOfToday } = getDateBounds(range, customFrom, customTo);

    const [estimates, payments, itemsMaster, parties, settings] = await Promise.all([
      prisma.jewelleryEstimate.findMany({
        where: { clerkUserId, createdAt: { gte: from, lt: to } },
        include: { items: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.jewelleryPaymentTransaction.findMany({
        where: { clerkUserId, transactionDate: { gte: from, lt: to } },
        orderBy: { transactionDate: "desc" },
      }),
      prisma.jewelleryItemMaster.findMany({
        where: { clerkUserId, isActive: true },
      }),
      prisma.party.findMany({
        where: { createdBy: clerkUserId },
      }),
      prisma.jewellerySettings.findUnique({
        where: { clerkUserId },
      }),
    ]);

    let totalSales = 0;
    let totalMetalValue = 0;
    let totalLabour = 0;
    let totalGrossWt = 0;
    let totalNetWt = 0;
    let totalFineWt = 0;
    let goldNetWt = 0;
    let goldFineWt = 0;
    let goldValue = 0;
    let goldTxCount = 0;
    let silverNetWt = 0;
    let silverFineWt = 0;
    let silverValue = 0;
    let silverTxCount = 0;
    let finalBillsCount = 0;
    let roughEstimatesCount = 0;
    let totalReceivables = 0;

    const itemAgg = new Map<string, { itemName: string; metalType: string; qty: number; netWt: number; fineWt: number; totalAmount: number }>();
    const dailyMap = new Map<string, { date: string; sales: number; collections: number; labour: number }>();

    for (const est of estimates) {
      if (est.isFinalBill) finalBillsCount++;
      else roughEstimatesCount++;

      const gRate = getRatePerGram(Number(est.goldRate || 0), (est.goldRateUnit as any) || "PER_10G");
      const sRate = getRatePerGram(Number(est.silverRate || 0), (est.silverRateUnit as any) || "PER_KG");

      let estMetal = 0;
      let estLabour = 0;
      let hasGold = false;
      let hasSilver = false;

      for (const it of est.items || []) {
        if (metalFilter !== "ALL" && it.metalType !== metalFilter) continue;
        const mRate = it.metalType === "GOLD" ? gRate : sRate;
        const mVal = Number(it.fineWeight || 0) * mRate;
        const lVal = Number(it.labourAmount || 0);
        const totVal = mVal + lVal;

        estMetal += mVal;
        estLabour += lVal;
        totalGrossWt += Number(it.grossWeight || 0);
        totalNetWt += Number(it.netWeight || 0);
        totalFineWt += Number(it.fineWeight || 0);

        if (it.metalType === "GOLD") {
          hasGold = true;
          goldNetWt += Number(it.netWeight || 0);
          goldFineWt += Number(it.fineWeight || 0);
          goldValue += mVal;
        } else {
          hasSilver = true;
          silverNetWt += Number(it.netWeight || 0);
          silverFineWt += Number(it.fineWeight || 0);
          silverValue += mVal;
        }

        const key = `${it.itemName}__${it.metalType}`;
        const prev = itemAgg.get(key) || {
          itemName: it.itemName || "Item",
          metalType: it.metalType,
          qty: 0,
          netWt: 0,
          fineWt: 0,
          totalAmount: 0,
        };
        prev.qty += Number((it as any).quantity || 1);
        prev.netWt += Number(it.netWeight || 0);
        prev.fineWt += Number(it.fineWeight || 0);
        prev.totalAmount += totVal;
        itemAgg.set(key, prev);
      }

      if (hasGold) goldTxCount++;
      if (hasSilver) silverTxCount++;

      const estTotal = estMetal + estLabour;
      totalMetalValue += estMetal;
      totalLabour += estLabour;
      totalSales += estTotal;
      totalReceivables += Number(est.remainingDue || 0);

      const dKey = new Date(est.createdAt).toISOString().slice(0, 10);
      const dPrev = dailyMap.get(dKey) || { date: dKey, sales: 0, collections: 0, labour: 0 };
      dPrev.sales += estTotal;
      dPrev.labour += estLabour;
      dailyMap.set(dKey, dPrev);
    }

    let totalCollected = 0;
    let cashCollected = 0;
    let bankUpiCollected = 0;
    for (const p of payments) {
      const amt = Number(p.amount || 0);
      totalCollected += amt;
      if (p.paymentMode === "CASH") cashCollected += amt;
      else bankUpiCollected += amt;

      const dKey = new Date(p.transactionDate).toISOString().slice(0, 10);
      const dPrev = dailyMap.get(dKey) || { date: dKey, sales: 0, collections: 0, labour: 0 };
      dPrev.collections += amt;
      dailyMap.set(dKey, dPrev);
    }

    const todayEstimates = estimates.filter((e) => new Date(e.createdAt) >= startOfToday);
    const todayPayments = payments.filter((p) => new Date(p.transactionDate) >= startOfToday);

    const lowStockItems = itemsMaster.filter(
      (i) => Number(i.stockQty ?? 0) > 0 && Number(i.stockQty ?? 0) <= Number(i.lowStockThreshold ?? 5)
    ).length;
    const outOfStockItems = itemsMaster.filter((i) => Number(i.stockQty ?? 0) <= 0).length;

    return NextResponse.json({
      summary: {
        totalSales,
        totalCollected,
        totalReceivables,
        totalMetalValue,
        totalLabour,
        finalBillsCount,
        roughEstimatesCount,
        totalTransactions: estimates.length,
        totalCustomers: parties.length,
        cashCollected,
        bankUpiCollected,
      },
      weights: {
        totalGrossWt,
        totalNetWt,
        totalFineWt,
        goldNetWt,
        goldFineWt,
        goldValue,
        goldTxCount,
        silverNetWt,
        silverFineWt,
        silverValue,
        silverTxCount,
      },
      inventory: {
        totalItems: itemsMaster.length,
        totalStockUnits: itemsMaster.reduce((s, i) => s + Number(i.stockQty ?? 0), 0),
        lowStockItems,
        outOfStockItems,
      },
      today: {
        sales: todayEstimates.reduce((s, e) => s + Number(e.finalAmount || 0), 0),
        estimatesCount: todayEstimates.length,
        collections: todayPayments.reduce((s, p) => s + Number(p.amount || 0), 0),
        pendingDue: todayEstimates.reduce((s, e) => s + Number(e.remainingDue || 0), 0),
      },
      rates: {
        goldRate: (settings as any)?.goldRate ?? 0,
        goldRateUnit: (settings as any)?.goldRateUnit ?? "PER_10G",
        silverRate: (settings as any)?.silverRate ?? 0,
        silverRateUnit: (settings as any)?.silverRateUnit ?? "PER_KG",
      },
      topItems: Array.from(itemAgg.values())
        .sort((a, b) => b.totalAmount - a.totalAmount)
        .slice(0, 10),
      dailyTrend: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to load Jewellery Dashboard" },
      { status: 500 }
    );
  }
}
