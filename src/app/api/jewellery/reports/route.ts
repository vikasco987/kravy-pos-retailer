import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireJewelleryAccess } from "@/lib/jewellery/auth-guard";
import { roundTo } from "@/lib/jewellery/calculations";

export async function GET(req: NextRequest) {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;
  const clerkUserId = auth.clerkUserId;

  try {
    const { searchParams } = new URL(req.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const metal = (searchParams.get("metal") || "ALL").toUpperCase();

    const dateWhere: any = {};
    if (from) dateWhere.gte = new Date(from);
    if (to) {
      const toDate = new Date(to);
      toDate.setHours(23, 59, 59, 999);
      dateWhere.lte = toDate;
    }

    const estimateWhere: any = { clerkUserId };
    if (from || to) estimateWhere.createdAt = dateWhere;

    const ledgerWhere: any = { clerkUserId };
    if (from || to) ledgerWhere.createdAt = dateWhere;

    const [estimates, ledgerEntries] = await Promise.all([
      prisma.jewelleryEstimate.findMany({
        where: estimateWhere,
        include: {
          items: true,
          exchangeItems: true,
          jamaEntries: true,
        },
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
      prisma.jewelleryLedger.findMany({
        where: ledgerWhere,
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
    ]);

    const filteredEstimates = estimates.filter((est) => {
      if (search) {
        const hay = `${est.billNumber} ${est.customerName} ${est.customerPhone || ""}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      if (metal === "GOLD" || metal === "SILVER") {
        const hasMetalItem = est.items.some((i) => i.metalType === metal);
        const hasMetalEx = est.exchangeItems.some((e) => e.metalType === metal);
        if (!hasMetalItem && !hasMetalEx) return false;
      }
      return true;
    });

    const activeEstimates = filteredEstimates.filter((e) => e.status !== "CANCELLED");

    const summary = {
      totalBills: activeEstimates.length,
      totalSales: roundTo(activeEstimates.reduce((s, e) => s + (e.finalAmount || 0), 0), 2),
      totalGoldSoldFine: roundTo(activeEstimates.reduce((s, e) => s + (e.totalGoldFine || 0), 0), 3),
      totalSilverSoldFine: roundTo(activeEstimates.reduce((s, e) => s + (e.totalSilverFine || 0), 0), 3),
      totalLabourIncome: roundTo(activeEstimates.reduce((s, e) => s + (e.totalLabour || 0), 2), 2),
      totalExchangeGoldFine: roundTo(activeEstimates.reduce((s, e) => s + (e.totalExchangeGoldWeight || 0), 0), 3),
      totalExchangeSilverFine: roundTo(activeEstimates.reduce((s, e) => s + (e.totalExchangeSilverWeight || 0), 0), 3),
      totalExchangeCredit: roundTo(activeEstimates.reduce((s, e) => s + (e.totalExchangeValue || 0), 0), 2),
      totalNetPayable: roundTo(activeEstimates.reduce((s, e) => s + (e.netPayableAmount || e.finalAmount || 0), 0), 2),
      totalPaid: roundTo(activeEstimates.reduce((s, e) => s + (e.paidAmount || 0), 0), 2),
      totalDue: roundTo(activeEstimates.reduce((s, e) => s + (e.remainingDue || 0), 0), 2),
      totalGoldBaki: roundTo(activeEstimates.reduce((s, e) => s + (e.bakiGold || 0), 0), 3),
      totalSilverBaki: roundTo(activeEstimates.reduce((s, e) => s + (e.bakiSilver || 0), 0), 3),
      totalCashBaki: roundTo(activeEstimates.reduce((s, e) => s + (e.bakiCash || 0), 0), 2),
    };

    const exchangeRows = activeEstimates.flatMap((est) =>
      est.exchangeItems
        .filter((ex) => metal === "ALL" || ex.metalType === metal)
        .map((ex) => ({
          ...ex,
          billNumber: est.billNumber,
          customerName: est.customerName,
          customerPhone: est.customerPhone,
        }))
    );

    const labourRows = activeEstimates.flatMap((est) =>
      est.items
        .filter((it) => metal === "ALL" || it.metalType === metal)
        .map((it) => ({
          id: it.id,
          billNumber: est.billNumber,
          createdAt: est.createdAt,
          customerName: est.customerName,
          itemName: it.itemName,
          metalType: it.metalType,
          netWeight: it.netWeight,
          labourType: it.labourType,
          labourRate: it.labourRate,
          labourAmount: it.labourAmount,
          labCharge: it.labCharge,
        }))
    );

    // Customer-wise aggregation
    const customerMap = new Map<string, any>();
    for (const est of activeEstimates) {
      const key = est.partyId || `${est.customerName}_${est.customerPhone || ""}`;
      const existing = customerMap.get(key) || {
        partyId: est.partyId,
        customerName: est.customerName,
        customerPhone: est.customerPhone,
        totalBills: 0,
        totalPurchases: 0,
        totalGoldFine: 0,
        totalSilverFine: 0,
        totalExchangeGold: 0,
        totalExchangeSilver: 0,
        totalExchangeValue: 0,
        totalPaid: 0,
        totalDue: 0,
        lastDate: est.createdAt,
      };
      existing.totalBills += 1;
      existing.totalPurchases = roundTo(existing.totalPurchases + (est.finalAmount || 0), 2);
      existing.totalGoldFine = roundTo(existing.totalGoldFine + (est.totalGoldFine || 0), 3);
      existing.totalSilverFine = roundTo(existing.totalSilverFine + (est.totalSilverFine || 0), 3);
      existing.totalExchangeGold = roundTo(existing.totalExchangeGold + (est.totalExchangeGoldWeight || 0), 3);
      existing.totalExchangeSilver = roundTo(existing.totalExchangeSilver + (est.totalExchangeSilverWeight || 0), 3);
      existing.totalExchangeValue = roundTo(existing.totalExchangeValue + (est.totalExchangeValue || 0), 2);
      existing.totalPaid = roundTo(existing.totalPaid + (est.paidAmount || 0), 2);
      existing.totalDue = roundTo(existing.totalDue + (est.remainingDue || 0), 2);
      customerMap.set(key, existing);
    }

    // Audit history combining estimates and ledger entries
    const auditHistory = [
      ...filteredEstimates.map((est) => ({
        id: est.id,
        date: est.createdAt,
        eventType: est.status === "CANCELLED" ? "ESTIMATE_CANCELLED" : "ESTIMATE_CREATED",
        reference: est.billNumber,
        customerName: est.customerName,
        summary: `Items: ${est.items.length}, Exchange: ${est.exchangeItems.length}, Total: ₹${(est.finalAmount || 0).toFixed(2)}`,
        status: est.status,
      })),
      ...ledgerEntries.map((le) => ({
        id: le.id,
        date: le.createdAt,
        eventType: le.transactionType,
        reference: le.transactionId,
        customerName: le.partyId || "Customer",
        summary: `Au: ${le.goldWeight}g | Ag: ${le.silverWeight}g | Cash: ₹${le.cashAmount}${le.notes ? ` (${le.notes})` : ""}`,
        status: le.direction,
      })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return NextResponse.json({
      summary,
      salesRows: filteredEstimates,
      exchangeRows,
      labourRows,
      customerRows: Array.from(customerMap.values()),
      auditHistory: auditHistory.slice(0, 200),
    });
  } catch (error: any) {
    console.error("JEWELLERY_REPORTS_GET_ERROR:", error);
    return NextResponse.json(
      { error: "Failed to generate jewellery reports" },
      { status: 500 }
    );
  }
}
