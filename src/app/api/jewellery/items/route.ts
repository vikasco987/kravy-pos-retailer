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
      barcode,
      imageUrl,
      description,
      category = "Other Items",
      metalType = "GOLD",
      defaultTunch = 91.6,
      defaultLabourType = "PER_GRAM",
      defaultLabourRate = 0,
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

    const created = await prisma.jewelleryItemMaster.create({
      data: {
        clerkUserId: auth.clerkUserId,
        itemName: cleanName,
        sku: sku ? String(sku).trim() : null,
        barcode: barcode ? String(barcode).trim() : null,
        imageUrl: imageUrl || null,
        description: description ? String(description).trim() : null,
        category: String(category || "Other Items").trim(),
        metalType: cleanMetal,
        defaultTunch: tunchNum,
        defaultLabourType: defaultLabourType || "PER_GRAM",
        defaultLabourRate: labourNum,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("JEWELLERY_ITEMS_POST_ERROR:", error);
    return NextResponse.json({ error: "Failed to save jewellery item" }, { status: 500 });
  }
}
