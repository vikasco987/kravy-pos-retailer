import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireJewelleryAccess } from "@/lib/jewellery/auth-guard";
import {
  calculateJewelleryItem,
  calculateEstimateSummary,
  calculateJamaEntry,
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

    const where: any = { clerkUserId };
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
        include: { items: true, jamaEntries: true },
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
          notes: notes || null,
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

    return NextResponse.json(estimate, { status: 201 });
  } catch (error: any) {
    console.error("JEWELLERY_ESTIMATES_POST_ERROR:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to create jewellery estimate" },
      { status: 500 }
    );
  }
}
