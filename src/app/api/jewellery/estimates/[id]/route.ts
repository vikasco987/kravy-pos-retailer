import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireJewelleryAccess } from "@/lib/jewellery/auth-guard";
import {
  calculateJewelleryItem,
  calculateEstimateSummary,
  JewelleryRateConfig,
  roundTo,
} from "@/lib/jewellery/calculations";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const estimate = await prisma.jewelleryEstimate.findFirst({
      where: { id, clerkUserId: auth.clerkUserId },
      include: { items: true },
    });

    if (!estimate) {
      return NextResponse.json({ error: "Estimate not found" }, { status: 404 });
    }
    return NextResponse.json(estimate);
  } catch (error) {
    console.error("JEWELLERY_ESTIMATE_GET_ERROR:", error);
    return NextResponse.json({ error: "Failed to fetch estimate" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const existing = await prisma.jewelleryEstimate.findFirst({
      where: { id, clerkUserId: auth.clerkUserId },
      include: { items: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Estimate not found" }, { status: 404 });
    }
    if (existing.status === "CANCELLED") {
      return NextResponse.json({ error: "Cannot edit a cancelled estimate" }, { status: 400 });
    }

    const body = await req.json();
    const rates: JewelleryRateConfig = {
      goldRate: Number(body.goldRate ?? existing.goldRate),
      goldRateUnit: (body.goldRateUnit || existing.goldRateUnit) as any,
      silverRate: Number(body.silverRate ?? existing.silverRate),
      silverRateUnit: (body.silverRateUnit || existing.silverRateUnit) as any,
      weightPrecision: Number(body.weightPrecision ?? 3),
    };

    const itemsInput = Array.isArray(body.items) ? body.items : existing.items;
    const calculatedItems = itemsInput.map((it: any) =>
      calculateJewelleryItem(
        {
          itemName: String(it.itemName || "Item"),
          metalType: it.metalType === "SILVER" ? "SILVER" : "GOLD",
          grossWeight: Number(it.grossWeight) || 0,
          lessWeight: Number(it.lessWeight) || 0,
          tunch: Number(it.tunch) || 100,
          labourType: it.labourType || "PER_GRAM",
          labourRate: Number(it.labourRate) || 0,
          customRate: it.customRate ? Number(it.customRate) : undefined,
        },
        rates
      )
    );

    const jamaGoldWeight = Number(body.jamaGoldWeight ?? existing.jamaGoldWeight);
    const jamaSilverWeight = Number(body.jamaSilverWeight ?? existing.jamaSilverWeight);
    const cashJama = Number(body.cashJama ?? existing.cashJama);

    const summary = calculateEstimateSummary({
      items: calculatedItems,
      oldGoldBalance: Number(body.oldGoldBalance ?? existing.oldGoldBalance),
      oldSilverBalance: Number(body.oldSilverBalance ?? existing.oldSilverBalance),
      oldCashBalance: Number(body.oldCashBalance ?? existing.oldCashBalance),
      jamaGoldWeight,
      jamaSilverWeight,
      cashJama,
      rates,
    });

    const updated = await prisma.$transaction(async (tx) => {
      await tx.jewelleryEstimateItem.deleteMany({ where: { estimateId: id } });
      const est = await tx.jewelleryEstimate.update({
        where: { id },
        data: {
          customerName: body.customerName ?? existing.customerName,
          customerPhone: body.customerPhone ?? existing.customerPhone,
          goldRate: rates.goldRate,
          goldRateUnit: rates.goldRateUnit,
          silverRate: rates.silverRate,
          silverRateUnit: rates.silverRateUnit,
          totalGoldFine: summary.totalGoldFine,
          totalSilverFine: summary.totalSilverFine,
          totalLabour: summary.totalLabour,
          jamaGoldWeight,
          jamaSilverWeight,
          cashJama,
          finalAmount: summary.finalAmount,
          bakiGold: summary.bakiGold,
          bakiSilver: summary.bakiSilver,
          bakiCash: summary.bakiCash,
          notes: body.notes ?? existing.notes,
          items: {
            create: calculatedItems.map((ci: any) => ({
              itemName: ci.itemName,
              metalType: ci.metalType,
              grossWeight: ci.grossWeight,
              lessWeight: ci.lessWeight,
              netWeight: ci.netWeight,
              tunch: ci.tunch,
              fineWeight: ci.fineWeight,
              labourType: ci.labourType,
              labourRate: ci.labourRate,
              labourAmount: ci.labourAmount,
              rateApplied: ci.ratePerGram,
              metalAmount: ci.metalAmount,
              itemAmount: ci.itemAmount,
            })),
          },
        },
        include: { items: true },
      });

      // Reconcile ledger delta if linked to Party
      if (existing.partyId) {
        const prevNetGold = existing.totalGoldFine - existing.jamaGoldWeight;
        const newNetGold = summary.totalGoldFine - jamaGoldWeight;
        const deltaGold = roundTo(newNetGold - prevNetGold, 3);

        const prevNetSilver = existing.totalSilverFine - existing.jamaSilverWeight;
        const newNetSilver = summary.totalSilverFine - jamaSilverWeight;
        const deltaSilver = roundTo(newNetSilver - prevNetSilver, 3);

        const prevNetCash = existing.totalLabour - existing.cashJama;
        const newNetCash = summary.totalLabour - cashJama;
        const deltaCash = roundTo(newNetCash - prevNetCash, 2);

        if (deltaGold !== 0 || deltaSilver !== 0 || deltaCash !== 0) {
          const last = await tx.jewelleryLedger.findFirst({
            where: { clerkUserId: auth.clerkUserId, partyId: existing.partyId },
            orderBy: { createdAt: "desc" },
          });
          await tx.jewelleryLedger.create({
            data: {
              clerkUserId: auth.clerkUserId,
              partyId: existing.partyId,
              estimateId: id,
              transactionId: `EDIT_${id}_${Date.now()}`,
              transactionType: "ADJUSTMENT",
              direction: deltaGold + deltaSilver + deltaCash >= 0 ? "DEBIT" : "CREDIT",
              goldWeight: Math.abs(deltaGold),
              silverWeight: Math.abs(deltaSilver),
              cashAmount: Math.abs(deltaCash),
              runningGoldBalance: roundTo((last?.runningGoldBalance ?? 0) + deltaGold, 3),
              runningSilverBalance: roundTo((last?.runningSilverBalance ?? 0) + deltaSilver, 3),
              runningCashBalance: roundTo((last?.runningCashBalance ?? 0) + deltaCash, 2),
              notes: `Reconciliation for edited ${existing.billNumber}`,
            },
          });
        }
      }

      return est;
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("JEWELLERY_ESTIMATE_PATCH_ERROR:", error);
    return NextResponse.json({ error: "Failed to update estimate" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const existing = await prisma.jewelleryEstimate.findFirst({
      where: { id, clerkUserId: auth.clerkUserId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Estimate not found" }, { status: 404 });
    }
    if (existing.status === "CANCELLED") {
      return NextResponse.json({ error: "Estimate already cancelled" }, { status: 400 });
    }

    const cancelled = await prisma.$transaction(async (tx) => {
      const est = await tx.jewelleryEstimate.update({
        where: { id },
        data: { status: "CANCELLED" },
      });

      if (existing.partyId) {
        const revGold = roundTo(existing.totalGoldFine - existing.jamaGoldWeight, 3);
        const revSilver = roundTo(existing.totalSilverFine - existing.jamaSilverWeight, 3);
        const revCash = roundTo(existing.totalLabour - existing.cashJama, 2);

        const last = await tx.jewelleryLedger.findFirst({
          where: { clerkUserId: auth.clerkUserId, partyId: existing.partyId },
          orderBy: { createdAt: "desc" },
        });

        await tx.jewelleryLedger.create({
          data: {
            clerkUserId: auth.clerkUserId,
            partyId: existing.partyId,
            estimateId: id,
            transactionId: `CANCEL_${id}`,
            transactionType: "ADJUSTMENT",
            direction: "CREDIT",
            goldWeight: Math.abs(revGold),
            silverWeight: Math.abs(revSilver),
            cashAmount: Math.abs(revCash),
            runningGoldBalance: roundTo((last?.runningGoldBalance ?? 0) - revGold, 3),
            runningSilverBalance: roundTo((last?.runningSilverBalance ?? 0) - revSilver, 3),
            runningCashBalance: roundTo((last?.runningCashBalance ?? 0) - revCash, 2),
            notes: `Reversal for cancelled ${existing.billNumber}`,
          },
        });
      }

      return est;
    });

    return NextResponse.json(cancelled);
  } catch (error) {
    console.error("JEWELLERY_ESTIMATE_DELETE_ERROR:", error);
    return NextResponse.json({ error: "Failed to cancel estimate" }, { status: 500 });
  }
}
