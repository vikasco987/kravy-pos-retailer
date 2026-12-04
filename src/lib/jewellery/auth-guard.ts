import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getEffectiveClerkId } from "@/lib/auth-utils";
import { resolveBusinessCategory } from "@/config/business-modules";

export async function requireJewelleryAccess() {
  const clerkUserId = await getEffectiveClerkId();
  if (!clerkUserId) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const profile = await prisma.businessProfile.findFirst({
    where: { userId: clerkUserId },
    select: { id: true, businessType: true, jewelleryManagement: true },
  });

  const category = resolveBusinessCategory(
    profile?.businessType,
    profile?.jewelleryManagement
  );

  if (category !== "jewellery" || !profile?.jewelleryManagement) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Jewellery Management module is not enabled for this business category" },
        { status: 403 }
      ),
    };
  }

  return { ok: true as const, clerkUserId, profile };
}
