import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireJewelleryAccess } from "@/lib/jewellery/auth-guard";
import {
  calculateJewelleryItem,
  calculateEstimateSummary,
  validateJewelleryItemInput,
  calculateJamaEntry,
  calculateExchangeItem,
  roundTo,
  JewelleryRateConfig,
} from "@/lib/jewellery/calculations";

export async function GET(req: NextRequest) {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;
  const clerkUserId = auth.clerkUserId;
  try {

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit")) || 20));
    const search = (searchParams.get("search") || "").trim();
    const partyId = (searchParams.get("partyId") || "").trim();
    const paymentStatus = (searchParams.get("paymentStatus") || "").trim();
    const hasExchange = searchParams.get("hasExchange") === "true";

    const where: any = { clerkUserId };
    if (partyId) where.partyId = partyId;
    if (paymentStatus) where.paymentStatus = paymentStatus;
    if (hasExchange) where.totalExchangeValue = { gt: 0 };
    if (search) {
      where.OR = [
        { billNumber: { contains: search, mode: "insensitive" } },
        { customerName: { contains: search, mode: "insensitive" } },
        { customerPhone: { contains: search, mode: "insensitive" } },
      ];
    }

    const [estimates, total] = await Promise.all([
      prisma.jewelleryEstimate.findMany({
        where,
        include: { items: true, jamaEntries: true, exchangeItems: true },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.jewelleryEstimate.count({ where }),
    ]);

    return NextResponse.json({
      estimates,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    console.error("JEWELLERY_ESTIMATES_GET_ERROR:", error);
    return NextResponse.json(
      { error: "Failed to fetch jewellery estimates" },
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
    const {
      partyId,
      customerName,
      customerPhone,
      goldRate,
      goldRateUnit,
      silverRate,
      silverRateUnit,
      weightPrecision = 3,
      oldGoldBalance = 0,
      oldSilverBalance = 0,
      oldCashBalance = 0,
      openingBalanceDate,
      jamaGoldWeight = 0,
      jamaSilverWeight = 0,
      cashJama = 0,
      jamaEntries = [],
      exchangeItems = [],
      paidAmount = 0,
      notes,
      items = [],
      transactionId,
    } = body;

    if (!customerName || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Customer name and at least one item are required" },
        { status: 400 }
      );
    }

    const rates: JewelleryRateConfig = {
      goldRate: Number(goldRate) || 0,
      goldRateUnit: goldRateUnit || "PER_10G",
      silverRate: Number(silverRate) || 0,
      silverRateUnit: silverRateUnit || "PER_KG",
      weightPrecision: Number(weightPrecision) || 3,
    };

    for (const it of items) {
      const err = validateJewelleryItemInput(it);
      if (err) {
        return NextResponse.json({ error: err }, { status: 400 });
      }
    }

    // Backend stock validation against JewelleryItemMaster
    const jwlSettings = await prisma.jewellerySettings.findUnique({
      where: { clerkUserId },
    });
    const allowZeroStock = (jwlSettings as any)?.allowZeroStockBilling ?? true;
    if (!allowZeroStock) {
      const masterItems = await prisma.jewelleryItemMaster.findMany({
        where: { clerkUserId, isActive: true },
        select: { id: true, itemName: true, stockQty: true },
      });
      const byName = new Map(masterItems.map((m) => [m.itemName.trim().toLowerCase(), m]));
      for (const it of items) {
        const key = String(it.itemName || "").trim().toLowerCase();
        const match = byName.get(key);
        const reqQty = Math.max(1, Math.floor(Number(it.quantity) || 1));
        if (match && (match.stockQty ?? 0) < reqQty) {
          return NextResponse.json(
            {
              error: `Billing blocked: "${match.itemName}" is out of stock (Available: ${match.stockQty ?? 0}, Requested: ${reqQty}).`,
            },
            { status: 400 }
          );
        }
      }
    }

    const calculatedItems = items.map((it: any) =>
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

    const summary = calculateEstimateSummary({
      items: calculatedItems,
      oldGoldBalance: Number(oldGoldBalance) || 0,
      oldSilverBalance: Number(oldSilverBalance) || 0,
      oldCashBalance: Number(oldCashBalance) || 0,
      jamaGoldWeight: Number(jamaGoldWeight) || 0,
      jamaSilverWeight: Number(jamaSilverWeight) || 0,
      cashJama: Number(cashJama) || 0,
      rates,
    });

    const calculatedJamaEntries = Array.isArray(jamaEntries)
      ? jamaEntries.map((je: any) =>
          calculateJamaEntry(
            {
              jamaType: je.jamaType || "GOLD_JAMA",
              metalType: je.metalType === "SILVER" ? "SILVER" : "GOLD",
              itemName: je.itemName || undefined,
              grossWeight: Number(je.grossWeight) || 0,
              lessWeight: Number(je.lessWeight) || 0,
              tunch: Number(je.tunch) || 100,
              transactionDate: je.transactionDate,
            },
            rates.weightPrecision
          )
        )
      : [];

    const calculatedExchangeItems = Array.isArray(exchangeItems)
      ? exchangeItems.map((ex: any) =>
          calculateExchangeItem(
            {
              metalType: ex.metalType === "SILVER" ? "SILVER" : "GOLD",
              itemName: ex.itemName || "Old Metal",
              grossWeight: Number(ex.grossWeight) || 0,
              lessWeight: Number(ex.lessWeight) || 0,
              tunch: Number(ex.tunch) || 91.6,
              rate: Number(ex.rate) || 0,
              rateUnit: ex.rateUnit || "PER_10G",
              deductionPercent: Number(ex.deductionPercent) || 0,
              deductionAmount: Number(ex.deductionAmount) || 0,
              notes: ex.notes || undefined,
              receivedDate: ex.receivedDate || undefined,
            },
            rates.weightPrecision
          )
        )
      : [];

    const totalExchangeGoldWeight = roundTo(
      calculatedExchangeItems
        .filter((e) => e.metalType === "GOLD")
        .reduce((sum, e) => sum + e.fineWeight, 0),
      rates.weightPrecision
    );
    const totalExchangeSilverWeight = roundTo(
      calculatedExchangeItems
        .filter((e) => e.metalType === "SILVER")
        .reduce((sum, e) => sum + e.fineWeight, 0),
      rates.weightPrecision
    );
    const totalExchangeValue = roundTo(
      calculatedExchangeItems.reduce((sum, e) => sum + e.exchangeValue, 0),
      2
    );
    const netPayableAmount = roundTo(summary.finalAmount - totalExchangeValue, 2);
    const paid = roundTo(Math.max(0, Number(paidAmount) || 0), 2);
    const remainingDue = roundTo(Math.max(0, netPayableAmount - paid), 2);
    const paymentStatus =
      netPayableAmount > 0 && remainingDue <= 0
        ? "PAID"
        : paid > 0 && remainingDue > 0
          ? "PARTIAL"
          : netPayableAmount <= 0
            ? "PAID"
            : "UNPAID";

    const now = new Date();
    const datePart = `${String(now.getDate()).padStart(2, "0")}${String(
      now.getMonth() + 1
    ).padStart(2, "0")}`;
    const randPart = Math.floor(1000 + Math.random() * 9000);
    const billNumber = `JWL/${datePart}-${randPart}`;

    const estimate = await prisma.$transaction(async (tx) => {
      const created = await tx.jewelleryEstimate.create({
        data: {
          clerkUserId,
          billNumber,
          partyId: partyId || null,
          customerName,
          customerPhone: customerPhone || null,
          goldRate: rates.goldRate,
          goldRateUnit: rates.goldRateUnit,
          silverRate: rates.silverRate,
          silverRateUnit: rates.silverRateUnit,
          rateSnapshotAt: now,
          totalGoldFine: summary.totalGoldFine,
          totalSilverFine: summary.totalSilverFine,
          totalLabour: summary.totalLabour,
          openingBalanceDate: openingBalanceDate ? new Date(openingBalanceDate) : null,
          oldGoldBalance: Number(oldGoldBalance) || 0,
          oldSilverBalance: Number(oldSilverBalance) || 0,
          oldCashBalance: Number(oldCashBalance) || 0,
          jamaGoldWeight: Number(jamaGoldWeight) || 0,
          jamaSilverWeight: Number(jamaSilverWeight) || 0,
          cashJama: Number(cashJama) || 0,
          finalAmount: summary.finalAmount,
          bakiGold: summary.bakiGold,
          bakiSilver: summary.bakiSilver,
          bakiCash: summary.bakiCash,
          totalExchangeGoldWeight,
          totalExchangeSilverWeight,
          totalExchangeValue,
          netPayableAmount,
          paidAmount: paid,
          remainingDue,
          paymentStatus,
          notes: notes || null,
          exchangeItems:
            calculatedExchangeItems.length > 0
              ? {
                  create: calculatedExchangeItems.map((ex) => ({
                    clerkUserId,
                    partyId: partyId || null,
                    metalType: ex.metalType,
                    itemName: ex.itemName,
                    grossWeight: ex.grossWeight,
                    lessWeight: ex.lessWeight,
                    netWeight: ex.netWeight,
                    tunch: ex.tunch,
                    fineWeight: ex.fineWeight,
                    rate: ex.rate,
                    rateUnit: ex.rateUnit,
                    deductionPercent: ex.deductionPercent || 0,
                    deductionAmount: ex.deductionApplied,
                    exchangeValue: ex.exchangeValue,
                    notes: ex.notes || null,
                    receivedDate: ex.receivedDate ? new Date(ex.receivedDate) : now,
                  })),
                }
              : undefined,
          items: {
            create: calculatedItems.map((ci) => ({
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
              labCharge: Number(ci.labCharge) || 0,
              customAmount: Number(ci.customAmount) || 0,
              rateApplied: ci.ratePerGram,
              metalAmount: ci.metalAmount,
              itemAmount: ci.itemAmount,
            })),
          },
          jamaEntries: {
            create: calculatedJamaEntries.map((je) => ({
              jamaType: je.jamaType,
              metalType: je.metalType,
              itemName: je.itemName || null,
              grossWeight: je.grossWeight,
              lessWeight: je.lessWeight,
              netWeight: je.netWeight,
              tunch: je.tunch,
              fineWeight: je.fineWeight,
              transactionDate: je.transactionDate ? new Date(je.transactionDate) : now,
            })),
          },
        },
        include: { items: true, jamaEntries: true },
      });

      // Record isolated ledger entry if linked to a customer Party
      if (partyId) {
        const txId = transactionId || `EST_${created.id}`;
        await tx.jewelleryLedger.create({
          data: {
            clerkUserId,
            partyId,
            estimateId: created.id,
            transactionId: txId,
            transactionType: "ESTIMATE_DEBIT",
            direction: "DEBIT",
            goldWeight: summary.totalGoldFine - (Number(jamaGoldWeight) || 0),
            silverWeight: summary.totalSilverFine - (Number(jamaSilverWeight) || 0),
            cashAmount: summary.totalLabour - (Number(cashJama) || 0),
            runningGoldBalance: summary.bakiGold,
            runningSilverBalance: summary.bakiSilver,
            runningCashBalance: summary.bakiCash,
            notes: `Rough Estimate ${billNumber}`,
          },
        });
      }

      return created;
    });

    // Deduct stockQty on matching JewelleryItemMaster items & record immutable JewelleryStockMovement
    for (const it of items) {
      const name = String(it.itemName || "").trim();
      if (!name) continue;
      const reqQty = Math.max(1, Math.floor(Number(it.quantity) || 1));
      const master = await prisma.jewelleryItemMaster.findFirst({
        where: { clerkUserId, itemName: { equals: name, mode: "insensitive" }, isActive: true },
        select: { id: true, itemName: true, stockQty: true },
      });
      if (master) {
        const stockBefore = Number(master.stockQty ?? 0);
        const nextStock = stockBefore - reqQty;
        await prisma.jewelleryItemMaster.update({
          where: { id: master.id },
          data: { stockQty: nextStock },
        });
        if ((prisma as any).jewelleryStockMovement) {
          await (prisma as any).jewelleryStockMovement.create({
            data: {
              clerkUserId,
              itemId: master.id,
              itemName: master.itemName,
              movementType: "SALE_OUT",
              quantityChanged: -reqQty,
              stockBefore,
              stockAfter: nextStock,
              billId: estimate.id,
              billNumber: estimate.billNumber,
              customerName: estimate.customerName || "Walk-in Customer",
              reason: stockBefore <= 0 ? "Zero-stock billing allowed" : "Customer sale",
              createdBy: "POS Billing",
            },
          });
        }
      }
    }

    return NextResponse.json(estimate, { status: 201 });
  } catch (error: any) {
    console.error("JEWELLERY_ESTIMATES_POST_ERROR:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to create jewellery estimate" },
      { status: 500 }
    );
  }
}
