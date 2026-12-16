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
        const totalPurchases = roundTo(
          pEst.reduce((s, e) => {
            const itemsMetal = (e.items || []).reduce((sum: number, it: any) => sum + Number(it.metalAmount || 0), 0);
            const itemsLabour = (e.items || []).reduce((sum: number, it: any) => sum + Number(it.labourAmount || 0), 0);
            return (
              s +
              Math.max(
                Number(e.netPayableAmount || 0),
                Number(e.finalAmount || 0),
                Number(e.totalMetalValue || 0) + Number(e.totalLabour || 0),
                itemsMetal + itemsLabour
              )
            );
          }, 0),
          2
        );
        const totalGoldFine = roundTo(pEst.reduce((s, e) => s + (e.totalGoldFine || 0), 0), 3);
        const totalSilverFine = roundTo(pEst.reduce((s, e) => s + (e.totalSilverFine || 0), 0), 3);
        const totalExchangeValue = roundTo(pEst.reduce((s, e) => s + (e.totalExchangeValue || 0), 0), 2);
        const totalPaid = roundTo(pEst.reduce((s, e) => s + (e.paidAmount || 0), 0), 2);
        const totalDue = roundTo(pEst.reduce((s, e) => s + (e.remainingDue || 0), 0), 2);

        const rawGoldBaki = latestLed?.runningGoldBalance ?? 0;
        const rawSilverBaki = latestLed?.runningSilverBalance ?? 0;
        const rawCashBaki = latestLed?.runningCashBalance ?? 0;
        const allBillsSettled = pEst.length > 0 && totalDue <= 0.01;
        const goldBaki = rawGoldBaki;
        const silverBaki = rawSilverBaki;
        const estCashBaki = roundTo(
          pEst.reduce(
            (s, e) =>
              s + Math.max(0, Number(e.bakiCash || 0) - Math.min(Number(e.paidAmount || 0), Number(e.bakiCash || 0))),
            0
          ),
          2
        );
        const cashBaki = allBillsSettled ? 0 : pEst.length > 0 ? Math.min(rawCashBaki, estCashBaki) : rawCashBaki;

        const latestEstWithGold = pEst.find((e) => Number(e.goldRate || 0) > 0);
        const latestEstWithSilver = pEst.find((e) => Number(e.silverRate || 0) > 0);
        const goldRatePerG = latestEstWithGold
          ? latestEstWithGold.goldRateUnit === "PER_10G"
            ? Number(latestEstWithGold.goldRate) / 10
            : Number(latestEstWithGold.goldRate)
          : 0;
        const silverRatePerG = latestEstWithSilver
          ? latestEstWithSilver.silverRateUnit === "PER_KG"
            ? Number(latestEstWithSilver.silverRate) / 1000
            : latestEstWithSilver.silverRateUnit === "PER_10G"
            ? Number(latestEstWithSilver.silverRate) / 10
            : Number(latestEstWithSilver.silverRate)
          : 0;
        const goldPendingValue = roundTo(Math.max(0, goldBaki) * goldRatePerG, 2);
        const silverPendingValue = roundTo(Math.max(0, silverBaki) * silverRatePerG, 2);
        const totalPendingValue = roundTo(goldPendingValue + silverPendingValue + Math.max(0, cashBaki), 2);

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
          goldPendingValue,
          silverPendingValue,
          totalPendingValue,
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
      totalGoldPendingValue: roundTo(enriched.reduce((s, p) => s + (p.goldPendingValue || 0), 0), 2),
      totalSilverPendingValue: roundTo(enriched.reduce((s, p) => s + (p.silverPendingValue || 0), 0), 2),
      totalPendingAmount: roundTo(enriched.reduce((s, p) => s + (p.totalPendingValue || 0), 0), 2),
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

export async function DELETE(req: NextRequest) {
  try {
    const clerkUserId = await requireClerkUserId();
    if (!clerkUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    const partyId = String(body.partyId || "").trim();
    const deleteBills = Boolean(body.deleteBills);
    if (!partyId) {
      return NextResponse.json({ error: "partyId is required" }, { status: 400 });
    }

    const party = await prisma.party.findFirst({
      where: { id: partyId, user: { clerkId: clerkUserId } },
    });
    if (!party) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      if (deleteBills) {
        await tx.jewelleryLedger.deleteMany({ where: { clerkUserId, partyId } });
        await tx.jewelleryEstimate.deleteMany({ where: { clerkUserId, partyId } });
      }
      await tx.party.delete({ where: { id: partyId } });
    });

    return NextResponse.json({ success: true, deleteBills });
  } catch (error: any) {
    console.error("JEWELLERY_PARTIES_DELETE_ERROR:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to delete customer" },
      { status: 500 }
    );
  }
}
