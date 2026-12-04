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
    const partyId = searchParams.get("partyId");

    if (!partyId) {
      return NextResponse.json({ error: "partyId is required" }, { status: 400 });
    }

    const entries = await prisma.jewelleryLedger.findMany({
      where: { clerkUserId, partyId },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    const latest = entries[0];
    const balances = {
      goldBalance: latest?.runningGoldBalance ?? 0,
      silverBalance: latest?.runningSilverBalance ?? 0,
      cashBalance: latest?.runningCashBalance ?? 0,
    };

    return NextResponse.json({ balances, entries });
  } catch (error: any) {
    console.error("JEWELLERY_LEDGER_GET_ERROR:", error);
    return NextResponse.json(
      { error: "Failed to fetch jewellery ledger" },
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
      transactionId,
      transactionType = "JAMA_CREDIT",
      direction = "CREDIT",
      goldWeight = 0,
      silverWeight = 0,
      cashAmount = 0,
      notes,
    } = body;

    if (!partyId || !transactionId) {
      return NextResponse.json(
        { error: "partyId and transactionId are required" },
        { status: 400 }
      );
    }

    // Prevent duplicate ledger entries
    const existing = await prisma.jewelleryLedger.findUnique({
      where: { clerkUserId_transactionId: { clerkUserId, transactionId } },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Duplicate transactionId", entry: existing },
        { status: 409 }
      );
    }

    const entry = await prisma.$transaction(async (tx) => {
      const last = await tx.jewelleryLedger.findFirst({
        where: { clerkUserId, partyId },
        orderBy: { createdAt: "desc" },
      });

      const sign = direction === "CREDIT" ? -1 : 1;
      const runningGoldBalance = roundTo(
        (last?.runningGoldBalance ?? 0) + sign * (Number(goldWeight) || 0),
        3
      );
      const runningSilverBalance = roundTo(
        (last?.runningSilverBalance ?? 0) + sign * (Number(silverWeight) || 0),
        3
      );
      const runningCashBalance = roundTo(
        (last?.runningCashBalance ?? 0) + sign * (Number(cashAmount) || 0),
        2
      );

      return tx.jewelleryLedger.create({
        data: {
          clerkUserId,
          partyId,
          transactionId,
          transactionType,
          direction,
          goldWeight: Number(goldWeight) || 0,
          silverWeight: Number(silverWeight) || 0,
          cashAmount: Number(cashAmount) || 0,
          runningGoldBalance,
          runningSilverBalance,
          runningCashBalance,
          notes: notes || null,
        },
      });
    });

    return NextResponse.json(entry, { status: 201 });
  } catch (error: any) {
    console.error("JEWELLERY_LEDGER_POST_ERROR:", error);
    return NextResponse.json(
      { error: "Failed to record jewellery ledger entry" },
      { status: 500 }
    );
  }
}
