import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getEffectiveClerkId } from "@/lib/auth-utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const effectiveId = await getEffectiveClerkId();
    if (!effectiveId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const items = await prisma.item.findMany({
      where: {
        clerkId: effectiveId,
      },
      orderBy: {
        updatedAt: "desc",
      },
      select: {
        id: true,
        name: true,
        price: true,
        sellingPrice: true,
        gst: true,
        taxStatus: true,
        hsnCode: true,
        category: {
          select: {
            id: true,
            name: true
          }
        }
      },
    });

    return NextResponse.json(items);
  } catch (error: any) {
    console.error("TAX_ITEMS_ERROR:", error);
    return NextResponse.json(
      { error: "Failed to fetch tax items" },
      { status: 500 }
    );
  }
}
