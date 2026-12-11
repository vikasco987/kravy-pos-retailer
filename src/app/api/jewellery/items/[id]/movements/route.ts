import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getEffectiveClerkId } from "@/lib/auth-utils";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const clerkUserId = await getEffectiveClerkId();
    if (!clerkUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const item = await prisma.jewelleryItemMaster.findFirst({
      where: { id, clerkUserId },
    });
    if (!item) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    const movements = (prisma as any).jewelleryStockMovement
      ? await (prisma as any).jewelleryStockMovement.findMany({
          where: { clerkUserId, itemId: id },
          orderBy: { createdAt: "desc" },
          take: 300,
        })
      : [];

    const totalIn = movements
      .filter((m) => m.quantityChanged > 0)
      .reduce((s, m) => s + m.quantityChanged, 0);
    const totalOut = movements
      .filter((m) => m.quantityChanged < 0)
      .reduce((s, m) => s + Math.abs(m.quantityChanged), 0);
    const totalSold = movements
      .filter((m) => m.movementType === "SALE_OUT")
      .reduce((s, m) => s + Math.abs(m.quantityChanged), 0);
    const totalReturned = movements
      .filter((m) => m.movementType === "SALES_RETURN" || m.movementType === "BILL_CANCEL_REVERSAL")
      .reduce((s, m) => s + m.quantityChanged, 0);

    const chronological = [...movements].reverse();
    const zeroReached = chronological.find((m) => m.stockAfter === 0);
    const firstNegative = chronological.find((m) => m.stockAfter < 0);
    const negativeBills = movements.filter((m) => m.stockAfter < 0 || m.stockBefore < 0);

    return NextResponse.json({
      item,
      summary: {
        currentStock: item.stockQty ?? 0,
        totalIn,
        totalOut,
        totalSold,
        totalReturned,
        negativeStockQty: (item.stockQty ?? 0) < 0 ? Math.abs(item.stockQty ?? 0) : 0,
        zeroStockReachedAt: zeroReached?.createdAt || null,
        firstNegativeBill: firstNegative?.billNumber || null,
        negativeBillCount: negativeBills.length,
        lastMovementAt: movements[0]?.createdAt || null,
      },
      movements,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to load item stock movements" },
      { status: 500 }
    );
  }
}
