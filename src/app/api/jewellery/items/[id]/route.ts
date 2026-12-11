import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireJewelleryAccess } from "@/lib/jewellery/auth-guard";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const existing = await prisma.jewelleryItemMaster.findFirst({
      where: { id, clerkUserId: auth.clerkUserId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    const body = await req.json();
    const nextStock =
      body.stockQty !== undefined ? Math.floor(Number(body.stockQty) || 0) : existing.stockQty;
    const updated = await prisma.jewelleryItemMaster.update({
      where: { id },
      data: {
        ...(body.itemName !== undefined && { itemName: String(body.itemName).trim() }),
        ...(body.sku !== undefined && { sku: body.sku ? String(body.sku).trim() : null }),
        ...(body.barcode !== undefined && { barcode: body.barcode ? String(body.barcode).trim() : null }),
        ...(body.stockQty !== undefined && { stockQty: nextStock }),
        ...(body.lowStockThreshold !== undefined && { lowStockThreshold: Math.max(0, Math.floor(Number(body.lowStockThreshold) || 0)) }),
        ...(body.imageUrl !== undefined && { imageUrl: body.imageUrl || null }),
        ...(body.description !== undefined && { description: body.description ? String(body.description).trim() : null }),
        ...(body.category !== undefined && { category: String(body.category || "Other Items").trim() }),
        ...(body.metalType !== undefined && {
          metalType: body.metalType === "SILVER" ? "SILVER" : "GOLD",
        }),
        ...(body.defaultTunch !== undefined && {
          defaultTunch: Number(body.defaultTunch) || 0,
        }),
        ...(body.defaultLabourType !== undefined && {
          defaultLabourType: body.defaultLabourType,
        }),
        ...(body.defaultLabourRate !== undefined && {
          defaultLabourRate: Math.max(0, Number(body.defaultLabourRate) || 0),
        }),
        ...(body.isActive !== undefined && {
          isActive: Boolean(body.isActive),
        }),
      },
    });

    if (body.stockQty !== undefined && nextStock !== existing.stockQty && (prisma as any).jewelleryStockMovement) {
      const diff = nextStock - (existing.stockQty ?? 0);
      await (prisma as any).jewelleryStockMovement.create({
        data: {
          clerkUserId: auth.clerkUserId,
          itemId: updated.id,
          itemName: updated.itemName,
          movementType: diff > 0 ? "MANUAL_STOCK_IN" : "MANUAL_STOCK_OUT",
          quantityChanged: diff,
          stockBefore: existing.stockQty ?? 0,
          stockAfter: nextStock,
          reason: body.reason || "Manual stock adjustment",
          createdBy: "Inventory",
        },
      });
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error("JEWELLERY_ITEM_PATCH_ERROR:", error);
    return NextResponse.json({ error: "Failed to update item" }, { status: 500 });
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
    const existing = await prisma.jewelleryItemMaster.findFirst({
      where: { id, clerkUserId: auth.clerkUserId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    await prisma.jewelleryItemMaster.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("JEWELLERY_ITEM_DELETE_ERROR:", error);
    return NextResponse.json({ error: "Failed to delete item" }, { status: 500 });
  }
}
