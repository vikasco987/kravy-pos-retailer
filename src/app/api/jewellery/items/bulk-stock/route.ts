import { NextResponse } from "next/server";
import { getEffectiveClerkId } from "@/lib/auth-utils";
import prisma from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const clerkUserId = await getEffectiveClerkId();
    if (!clerkUserId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const updates = Array.isArray(body?.updates) ? body.updates : [];
    if (updates.length === 0) {
      return NextResponse.json({ error: "No stock updates provided" }, { status: 400 });
    }

    const results: { id: string; ok: boolean; stockQty?: number; error?: string }[] = [];

    for (const u of updates) {
      const id = String(u?.id || "").trim();
      const qty = Math.floor(Number(u?.stockQty));
      if (!id || Number.isNaN(qty) || qty < 0) {
        results.push({ id, ok: false, error: "Invalid ID or negative quantity" });
        continue;
      }

      try {
        const res = await prisma.jewelleryItemMaster.updateMany({
          where: { id, clerkUserId },
          data: { stockQty: qty },
        });
        if (res.count === 0) {
          results.push({ id, ok: false, error: "Item not found or unauthorized" });
        } else {
          results.push({ id, ok: true, stockQty: qty });
        }
      } catch (err: any) {
        results.push({ id, ok: false, error: err?.message || "Update failed" });
      }
    }

    const succeeded = results.filter((r) => r.ok).length;
    const failed = results.length - succeeded;

    return NextResponse.json({
      success: failed === 0,
      succeeded,
      failed,
      results,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Bulk stock update failed" }, { status: 500 });
  }
}
