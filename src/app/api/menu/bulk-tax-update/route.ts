import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getEffectiveClerkId } from "@/lib/auth-utils";

export async function POST(req: NextRequest) {
  try {
    const effectiveId = await getEffectiveClerkId();
    if (!effectiveId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { itemIds, taxStatus, gst, hsnCode, items } = body;

    // Support 1: Array of individual items [{ id, taxStatus, gst, hsnCode }]
    if (Array.isArray(items) && items.length > 0) {
      const updatePromises = items.map((it: any) => {
        const updateData: any = {};
        if (it.taxStatus !== undefined) updateData.taxStatus = it.taxStatus;
        if (it.gst !== undefined) updateData.gst = Number(it.gst);
        if (it.hsnCode !== undefined) updateData.hsnCode = it.hsnCode ? String(it.hsnCode).trim() : null;

        return prisma.item.updateMany({
          where: {
            id: it.id,
            clerkId: effectiveId,
          },
          data: updateData,
        });
      });

      await Promise.all(updatePromises);
      return NextResponse.json({ success: true, count: items.length });
    }

    // Support 2: Bulk update by itemIds
    if (!Array.isArray(itemIds) || itemIds.length === 0) {
      return NextResponse.json({ error: "No items provided" }, { status: 400 });
    }

    // Prepare update data
    const dataToUpdate: any = {};
    if (taxStatus !== undefined) dataToUpdate.taxStatus = taxStatus;
    if (gst !== undefined) dataToUpdate.gst = Number(gst);
    if (hsnCode !== undefined) dataToUpdate.hsnCode = hsnCode ? String(hsnCode).trim() : null;

    if (Object.keys(dataToUpdate).length === 0) {
      return NextResponse.json({ error: "No updates provided" }, { status: 400 });
    }

    // Update all matching items belonging to the current user
    const result = await prisma.item.updateMany({
      where: {
        id: { in: itemIds },
        clerkId: effectiveId,
      },
      data: dataToUpdate,
    });

    return NextResponse.json({ success: true, count: result.count });
  } catch (error) {
    console.error("Bulk Tax Update Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
