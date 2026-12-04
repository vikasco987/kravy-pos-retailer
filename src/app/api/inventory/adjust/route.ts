import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import prisma from "@/lib/prisma";
import { getEffectiveClerkId } from "@/lib/auth-utils";

/**
 * POST /api/inventory/adjust
 * Atomically adjusts stock for an Item and records the adjustment in ActivityLog.
 * Body:
 * {
 *   itemId: string,
 *   type: "IN" | "OUT",
 *   quantity: number,
 *   unitPrice?: number,
 *   reason: string,
 *   notes?: string,
 *   adjustmentDate?: string
 * }
 */
export async function POST(req: Request) {
  try {
    const effectiveId = await getEffectiveClerkId();
    if (!effectiveId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { itemId, type, quantity, unitPrice, reason, notes, adjustmentDate } = body;

    if (!itemId) {
      return NextResponse.json({ error: "Item ID is required" }, { status: 400 });
    }

    const qty = Number(quantity);
    if (isNaN(qty) || qty <= 0) {
      return NextResponse.json({ error: "Quantity must be greater than zero" }, { status: 400 });
    }

    if (type !== "IN" && type !== "OUT") {
      return NextResponse.json({ error: "Invalid adjustment type. Must be IN or OUT" }, { status: 400 });
    }

    // Fetch existing item
    const existing = await prisma.item.findFirst({
      where: { id: itemId, clerkId: effectiveId },
      select: { id: true, name: true, currentStock: true, unit: true, userId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    const previousStock = existing.currentStock != null ? Number(existing.currentStock) : 0;
    const delta = type === "IN" ? qty : -qty;
    const newStock = previousStock + delta;

    // Execute atomic update and log entry
    const updated = await prisma.$transaction(async (tx) => {
      const itemUpdate = await tx.item.update({
        where: { id: existing.id },
        data: {
          currentStock: newStock,
          ...(type === "IN" && unitPrice !== undefined && unitPrice !== null && !isNaN(Number(unitPrice))
            ? { price: Number(unitPrice) }
            : {}),
        },
        select: {
          id: true,
          name: true,
          currentStock: true,
          price: true,
          unit: true,
        },
      });

      // Record adjustment ledger in ActivityLog
      const logMeta = JSON.stringify({
        source: "STOCK_ADJUSTMENT",
        itemId: existing.id,
        itemName: existing.name,
        type, // "IN" | "OUT"
        quantity: qty,
        unit: existing.unit || "Pcs",
        previousStock,
        newStock,
        unitPrice: unitPrice !== undefined && unitPrice !== null ? Number(unitPrice) : null,
        reason: reason || (type === "IN" ? "Stock In" : "Stock Out"),
        notes: notes || "",
        adjustmentDate: adjustmentDate || new Date().toISOString(),
      });

      await tx.activityLog.create({
        data: {
          userId: existing.userId,
          action: `STOCK_${type}`,
          meta: logMeta,
        },
      });

      return itemUpdate;
    });

    try {
      revalidateTag(`menu-${effectiveId}`);
    } catch (e) {}

    return NextResponse.json({
      success: true,
      item: updated,
      previousStock,
      newStock,
    });
  } catch (error: any) {
    console.error("STOCK ADJUSTMENT ERROR:", error);
    return NextResponse.json({ error: error?.message || "Failed to adjust stock" }, { status: 500 });
  }
}

/**
 * GET /api/inventory/adjust?itemId=xyz
 * Returns stock adjustment history for an item.
 */
export async function GET(req: Request) {
  try {
    const effectiveId = await getEffectiveClerkId();
    if (!effectiveId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const itemId = searchParams.get("itemId");

    if (!itemId) {
      return NextResponse.json({ error: "Item ID is required" }, { status: 400 });
    }

    const item = await prisma.item.findFirst({
      where: { id: itemId, clerkId: effectiveId },
      select: { id: true, userId: true },
    });

    if (!item) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    const logs = await prisma.activityLog.findMany({
      where: {
        userId: item.userId,
        action: { in: ["STOCK_IN", "STOCK_OUT", "ORDER_INVENTORY_DEDUCTED", "ORDER_INVENTORY_RESTORED"] },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    // Filter logs for this specific itemId
    const history = logs
      .map((log) => {
        try {
          const meta = log.meta ? JSON.parse(log.meta) : {};
          if (meta.itemId === itemId || (meta.items && meta.items.some((i: any) => i.id === itemId || i.itemId === itemId))) {
            return {
              id: log.id,
              action: log.action,
              createdAt: log.createdAt,
              ...meta,
            };
          }
          return null;
        } catch {
          return null;
        }
      })
      .filter(Boolean);

    return NextResponse.json(history);
  } catch (error: any) {
    console.error("STOCK HISTORY GET ERROR:", error);
    return NextResponse.json({ error: "Failed to fetch stock history" }, { status: 500 });
  }
}
