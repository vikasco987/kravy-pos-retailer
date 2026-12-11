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
    const search = (searchParams.get("search") || "").trim().toLowerCase();

    const [parties, estimates, ledgerEntries] = await Promise.all([
      prisma.party.findMany({
        where: { user: { clerkId: clerkUserId } },
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
      prisma.jewelleryEstimate.findMany({
        where: { clerkUserId, status: { not: "CANCELLED" } },
        include: { items: true, exchangeItems: true },
        orderBy: { createdAt: "desc" },
        take: 1000,
      }),
      prisma.jewelleryLedger.findMany({
        where: { clerkUserId },
        orderBy: { createdAt: "desc" },
        take: 2000,
      }),
    ]);

    const estByParty = new Map<string, any[]>();
    for (const est of estimates) {
      if (!est.partyId) continue;
      const list = estByParty.get(est.partyId) || [];
      list.push(est);
      estByParty.set(est.partyId, list);
    }

    const ledgerByParty = new Map<string, any[]>();
    for (const le of ledgerEntries) {
      const list = ledgerByParty.get(le.partyId) || [];
      list.push(le);
      ledgerByParty.set(le.partyId, list);
    }

    const enriched = parties
      .map((p) => {
        const pEst = estByParty.get(p.id) || [];
        const pLed = ledgerByParty.get(p.id) || [];
        const latestLed = pLed[0];

        const totalBills = pEst.length;
        const totalPurchases = roundTo(pEst.reduce((s, e) => s + (e.finalAmount || 0), 0), 2);
        const totalGoldFine = roundTo(pEst.reduce((s, e) => s + (e.totalGoldFine || 0), 0), 3);
        const totalSilverFine = roundTo(pEst.reduce((s, e) => s + (e.totalSilverFine || 0), 0), 3);
        const totalExchangeValue = roundTo(pEst.reduce((s, e) => s + (e.totalExchangeValue || 0), 0), 2);
        const totalPaid = roundTo(pEst.reduce((s, e) => s + (e.paidAmount || 0), 0), 2);
        const totalDue = roundTo(pEst.reduce((s, e) => s + (e.remainingDue || 0), 0), 2);

        const goldBaki = latestLed?.runningGoldBalance ?? 0;
        const silverBaki = latestLed?.runningSilverBalance ?? 0;
        const cashBaki = latestLed?.runningCashBalance ?? 0;

        const lastTransactionAt =
          latestLed?.createdAt || pEst[0]?.createdAt || p.createdAt;

        return {
          ...p,
          totalBills,
          totalPurchases,
          totalGoldFine,
          totalSilverFine,
          totalExchangeValue,
          totalPaid,
          totalDue,
          goldBaki,
          silverBaki,
          cashBaki,
          lastTransactionAt,
          estimates: pEst,
          ledgerEntries: pLed,
        };
      })
      .filter((p) => {
        if (!search) return true;
        return `${p.name} ${p.phone || ""} ${p.id}`.toLowerCase().includes(search);
      });

    const summary = {
      totalCustomers: enriched.length,
      totalSales: roundTo(enriched.reduce((s, p) => s + p.totalPurchases, 0), 2),
      totalGoldSold: roundTo(enriched.reduce((s, p) => s + p.totalGoldFine, 0), 3),
      totalSilverSold: roundTo(enriched.reduce((s, p) => s + p.totalSilverFine, 0), 3),
      totalExchangeCredit: roundTo(enriched.reduce((s, p) => s + p.totalExchangeValue, 0), 2),
      totalGoldBaki: roundTo(enriched.reduce((s, p) => s + p.goldBaki, 0), 3),
      totalSilverBaki: roundTo(enriched.reduce((s, p) => s + p.silverBaki, 0), 3),
      totalCashBaki: roundTo(enriched.reduce((s, p) => s + p.cashBaki, 0), 2),
    };

    return NextResponse.json({ summary, parties: enriched });
  } catch (error: any) {
    console.error("JEWELLERY_PARTIES_GET_ERROR:", error);
    return NextResponse.json(
      { error: "Failed to load jewellery customers & parties" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;
  const clerkUserId = auth.clerkUserId;

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const phone = String(body.phone || "").trim();
    const address = body.address ? String(body.address).trim() : null;
    const gstin = body.gstin ? String(body.gstin).trim() : null;

    if (!name) {
      return NextResponse.json({ error: "Customer name is required" }, { status: 400 });
    }

    if (phone) {
      const existing = await prisma.party.findFirst({
        where: { user: { clerkId: clerkUserId }, phone },
      });
      if (existing && !body.allowDuplicatePhone) {
        return NextResponse.json(
          { error: `A customer with phone ${phone} already exists (${existing.name}).` },
          { status: 409 }
        );
      }
    }

    const safePhone = phone || `NO-MOBILE-${Date.now().toString(36)}`;
    const created = await prisma.party.create({
      data: {
        user: { connect: { clerkId: clerkUserId } },
        name,
        phone: safePhone,
        address,
      },
    });

    return NextResponse.json({ party: created }, { status: 201 });
  } catch (error: any) {
    console.error("JEWELLERY_PARTIES_POST_ERROR:", error);
    return NextResponse.json(
      { error: "Failed to create jewellery customer" },
      { status: 500 }
    );
  }
}
