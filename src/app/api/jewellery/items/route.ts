import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireJewelleryAccess } from "@/lib/jewellery/auth-guard";

export async function GET(req: NextRequest) {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get("search") || "").trim();

    const where: any = { clerkUserId: auth.clerkUserId };
    if (search) {
      where.itemName = { contains: search, mode: "insensitive" };
    }

    const items = await prisma.jewelleryItemMaster.findMany({
      where,
      orderBy: { itemName: "asc" },
      take: 100,
    });

    return NextResponse.json(items);
  } catch (error) {
    console.error("JEWELLERY_ITEMS_GET_ERROR:", error);
    return NextResponse.json({ error: "Failed to load jewellery items" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const {
      itemName,
      sku,
      hsnCode,
      unit = "PIECES (Pcs)",
      secondaryUnit = null,
      conversionFactor = null,
      barcode,
      imageUrl,
      images,
      description,
      category = "Other Items",
      metalType = "GOLD",
      defaultTunch = 91.6,
      defaultLabourType = "PER_GRAM",
      defaultLabourRate = 0,
      taxType = "EXCLUSIVE",
      gstPercent = 3,
      salePrice = 0,
      saleTaxType = "WITHOUT_TAX",
      saleDiscount = 0,
      saleDiscountType = "PERCENT",
      wholesalePrice = null,
      wholesaleTaxType = "WITHOUT_TAX",
      minWholesaleQty = null,
      purchasePrice = 0,
      purchaseTaxType = "WITHOUT_TAX",
      taxRateLabel = "None",
      stockQty = 0,
      openingQty = 0,
      openingPrice = 0,
      openingDate = null,
      location = null,
      lowStockThreshold = 5,
    } = body;

    if (!itemName || !String(itemName).trim()) {
      return NextResponse.json({ error: "Item name is required" }, { status: 400 });
    }
    const cleanName = String(itemName).trim();
    const cleanMetal = metalType === "SILVER" ? "SILVER" : "GOLD";
    const tunchNum = Number(defaultTunch);
    const labourNum = Number(defaultLabourRate);
    if (isNaN(tunchNum) || tunchNum < 0 || tunchNum > 100) {
      return NextResponse.json({ error: "Default Tunch must be between 0 and 100" }, { status: 400 });
    }
    if (isNaN(labourNum) || labourNum < 0) {
      return NextResponse.json({ error: "Labour rate cannot be negative" }, { status: 400 });
    }

    const dup = await prisma.jewelleryItemMaster.findFirst({
      where: {
        clerkUserId: auth.clerkUserId,
        metalType: cleanMetal,
        itemName: { equals: cleanName, mode: "insensitive" },
      },
    });
    if (dup) {
      return NextResponse.json({ error: `"${cleanName}" (${cleanMetal}) already exists` }, { status: 409 });
    }

    const cleanImages: string[] = Array.isArray(images)
      ? images.map((img: unknown) => String(img || "").trim()).filter(Boolean)
      : imageUrl
        ? [String(imageUrl).trim()]
        : [];
    const primaryImageUrl = cleanImages[0] || (imageUrl ? String(imageUrl).trim() : null);

    const cleanOpeningQty = Math.max(0, Number(openingQty) || 0);
    const cleanOpeningPrice = Math.max(0, Number(openingPrice) || 0);
    const initialStockQty = cleanOpeningQty > 0 ? Math.floor(cleanOpeningQty) : Math.max(0, Math.floor(Number(stockQty) || 0));
    const parsedOpeningDate = openingDate ? new Date(openingDate) : null;

    const created = await prisma.jewelleryItemMaster.create({
      data: {
        clerkUserId: auth.clerkUserId,
        itemName: cleanName,
        sku: sku ? String(sku).trim() : null,
        hsnCode: hsnCode ? String(hsnCode).trim() : null,
        unit: String(unit || "PIECES (Pcs)").trim() || "PIECES (Pcs)",
        secondaryUnit: secondaryUnit ? String(secondaryUnit).trim() : null,
        conversionFactor:
          secondaryUnit && conversionFactor !== null && conversionFactor !== undefined
            ? Math.max(0.0001, Number(conversionFactor) || 0)
            : null,
        barcode: barcode ? String(barcode).trim() : null,
        imageUrl: primaryImageUrl,
        images: cleanImages,
        description: description ? String(description).trim() : null,
        category: String(category || "Other Items").trim(),
        metalType: cleanMetal,
        defaultTunch: tunchNum,
        defaultLabourType: defaultLabourType || "PER_GRAM",
        defaultLabourRate: labourNum,
        taxType: taxType === "INCLUSIVE" ? "INCLUSIVE" : "EXCLUSIVE",
        gstPercent: Math.max(0, Number(gstPercent) || 0),
        salePrice: Math.max(0, Number(salePrice) || 0),
        saleTaxType: saleTaxType === "WITH_TAX" ? "WITH_TAX" : "WITHOUT_TAX",
        saleDiscount: Math.max(0, Number(saleDiscount) || 0),
        saleDiscountType: saleDiscountType === "FIXED" ? "FIXED" : "PERCENT",
        wholesalePrice: wholesalePrice !== null && wholesalePrice !== undefined && wholesalePrice !== "" ? Math.max(0, Number(wholesalePrice) || 0) : null,
        wholesaleTaxType: wholesaleTaxType === "WITH_TAX" ? "WITH_TAX" : "WITHOUT_TAX",
        minWholesaleQty: minWholesaleQty !== null && minWholesaleQty !== undefined && minWholesaleQty !== "" ? Math.max(0, Number(minWholesaleQty) || 0) : null,
        purchasePrice: Math.max(0, Number(purchasePrice) || 0),
        purchaseTaxType: purchaseTaxType === "WITH_TAX" ? "WITH_TAX" : "WITHOUT_TAX",
        taxRateLabel: String(taxRateLabel || "None"),
        stockQty: initialStockQty,
        openingQty: cleanOpeningQty,
        openingPrice: cleanOpeningPrice,
        openingDate: parsedOpeningDate && !isNaN(parsedOpeningDate.getTime()) ? parsedOpeningDate : null,
        location: location ? String(location).trim() : null,
        lowStockThreshold: Math.max(0, Math.floor(Number(lowStockThreshold) || 0)),
      },
    });

    if (cleanOpeningQty > 0 && (prisma as any).jewelleryStockMovement) {
      await (prisma as any).jewelleryStockMovement.create({
        data: {
          clerkUserId: auth.clerkUserId,
          itemId: created.id,
          itemName: created.itemName,
          movementType: "OPENING_STOCK",
          quantityChanged: Math.floor(cleanOpeningQty),
          stockBefore: 0,
          stockAfter: initialStockQty,
          reason: `Opening stock @ ₹${cleanOpeningPrice}${location ? ` (${location})` : ""}`,
          createdBy: "Item Master",
        },
      });
    }

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("JEWELLERY_ITEMS_POST_ERROR:", error);
    return NextResponse.json({ error: "Failed to save jewellery item" }, { status: 500 });
  }
}
