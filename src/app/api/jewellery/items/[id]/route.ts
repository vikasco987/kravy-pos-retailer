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
    const cleanImages: string[] | undefined = Array.isArray(body.images)
      ? body.images.map((img: unknown) => String(img || "").trim()).filter(Boolean)
      : undefined;
    const nextImageUrl =
      cleanImages !== undefined
        ? cleanImages[0] || null
        : body.imageUrl !== undefined
          ? body.imageUrl || null
          : undefined;

    const updated = await prisma.jewelleryItemMaster.update({
      where: { id },
      data: {
        ...(body.itemName !== undefined && { itemName: String(body.itemName).trim() }),
        ...(body.sku !== undefined && { sku: body.sku ? String(body.sku).trim() : null }),
        ...(body.hsnCode !== undefined && { hsnCode: body.hsnCode ? String(body.hsnCode).trim() : null }),
        ...(body.unit !== undefined && { unit: String(body.unit || "PIECES (Pcs)").trim() || "PIECES (Pcs)" }),
        ...(body.secondaryUnit !== undefined && {
          secondaryUnit: body.secondaryUnit ? String(body.secondaryUnit).trim() : null,
        }),
        ...(body.conversionFactor !== undefined && {
          conversionFactor:
            body.secondaryUnit && body.conversionFactor !== null
              ? Math.max(0.0001, Number(body.conversionFactor) || 0)
              : null,
        }),
        ...(body.barcode !== undefined && { barcode: body.barcode ? String(body.barcode).trim() : null }),
        ...(body.stockQty !== undefined && { stockQty: nextStock }),
        ...(body.location !== undefined && { location: body.location ? String(body.location).trim() : null }),
        ...(body.lowStockThreshold !== undefined && { lowStockThreshold: Math.max(0, Math.floor(Number(body.lowStockThreshold) || 0)) }),
        ...(nextImageUrl !== undefined && { imageUrl: nextImageUrl }),
        ...(cleanImages !== undefined && { images: cleanImages }),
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
        ...(body.taxType !== undefined && {
          taxType: body.taxType === "INCLUSIVE" ? "INCLUSIVE" : "EXCLUSIVE",
        }),
        ...(body.gstPercent !== undefined && {
          gstPercent: Math.max(0, Number(body.gstPercent) || 0),
        }),
        ...(body.salePrice !== undefined && { salePrice: Math.max(0, Number(body.salePrice) || 0) }),
        ...(body.saleTaxType !== undefined && { saleTaxType: body.saleTaxType === "WITH_TAX" ? "WITH_TAX" : "WITHOUT_TAX" }),
        ...(body.saleDiscount !== undefined && { saleDiscount: Math.max(0, Number(body.saleDiscount) || 0) }),
        ...(body.saleDiscountType !== undefined && { saleDiscountType: body.saleDiscountType === "FIXED" ? "FIXED" : "PERCENT" }),
        ...(body.wholesalePrice !== undefined && {
          wholesalePrice: body.wholesalePrice !== null && body.wholesalePrice !== "" ? Math.max(0, Number(body.wholesalePrice) || 0) : null,
        }),
        ...(body.wholesaleTaxType !== undefined && { wholesaleTaxType: body.wholesaleTaxType === "WITH_TAX" ? "WITH_TAX" : "WITHOUT_TAX" }),
        ...(body.minWholesaleQty !== undefined && {
          minWholesaleQty: body.minWholesaleQty !== null && body.minWholesaleQty !== "" ? Math.max(0, Number(body.minWholesaleQty) || 0) : null,
        }),
        ...(body.purchasePrice !== undefined && { purchasePrice: Math.max(0, Number(body.purchasePrice) || 0) }),
        ...(body.purchaseTaxType !== undefined && { purchaseTaxType: body.purchaseTaxType === "WITH_TAX" ? "WITH_TAX" : "WITHOUT_TAX" }),
        ...(body.taxRateLabel !== undefined && { taxRateLabel: String(body.taxRateLabel || "None") }),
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
