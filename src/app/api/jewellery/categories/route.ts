import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireJewelleryAccess } from "@/lib/jewellery/auth-guard";

const DEFAULT_CATEGORIES = [
  "Rings",
  "Chains",
  "Earrings",
  "Bangles",
  "Necklace",
  "Payal",
  "Anklets",
  "Other Items",
];

export async function GET() {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;

  try {
    let cats = await prisma.jewelleryCategory.findMany({
      where: { clerkUserId: auth.clerkUserId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });

    if (cats.length === 0) {
      await prisma.jewelleryCategory.createMany({
        data: DEFAULT_CATEGORIES.map((name, idx) => ({
          clerkUserId: auth.clerkUserId,
          name,
          sortOrder: idx + 1,
          isActive: true,
        })),
      });
      cats = await prisma.jewelleryCategory.findMany({
        where: { clerkUserId: auth.clerkUserId },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      });
    }

    return NextResponse.json(cats);
  } catch (error) {
    console.error("JEWELLERY_CATEGORIES_GET_ERROR:", error);
    return NextResponse.json({ error: "Failed to load categories" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "Category name is required" }, { status: 400 });
    }

    const dup = await prisma.jewelleryCategory.findFirst({
      where: { clerkUserId: auth.clerkUserId, name: { equals: name, mode: "insensitive" } },
    });
    if (dup) {
      return NextResponse.json({ error: `Category "${name}" already exists` }, { status: 409 });
    }

    const created = await prisma.jewelleryCategory.create({
      data: {
        clerkUserId: auth.clerkUserId,
        name,
        imageUrl: body.imageUrl || null,
        sortOrder: Number(body.sortOrder) || 0,
        isActive: body.isActive !== false,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("JEWELLERY_CATEGORIES_POST_ERROR:", error);
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}
