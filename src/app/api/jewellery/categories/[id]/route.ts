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
    const existing = await prisma.jewelleryCategory.findFirst({
      where: { id, clerkUserId: auth.clerkUserId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const body = await req.json();
    const updated = await prisma.jewelleryCategory.update({
      where: { id },
      data: {
        ...(body.name !== undefined && { name: String(body.name).trim() }),
        ...(body.imageUrl !== undefined && { imageUrl: body.imageUrl || null }),
        ...(body.sortOrder !== undefined && { sortOrder: Number(body.sortOrder) || 0 }),
        ...(body.isActive !== undefined && { isActive: Boolean(body.isActive) }),
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("JEWELLERY_CATEGORY_PATCH_ERROR:", error);
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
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
    const existing = await prisma.jewelleryCategory.findFirst({
      where: { id, clerkUserId: auth.clerkUserId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    await prisma.jewelleryCategory.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("JEWELLERY_CATEGORY_DELETE_ERROR:", error);
    return NextResponse.json({ error: "Failed to delete category" }, { status: 500 });
  }
}
