import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getEffectiveClerkId } from "@/lib/auth-utils";
import { BusinessCategory, resolveBusinessCategory } from "@/config/business-modules";

export async function getServerBusinessCategory() {
  const clerkUserId = await getEffectiveClerkId();
  if (!clerkUserId) {
    return null;
  }

  const profile = await prisma.businessProfile.findFirst({
    where: { userId: clerkUserId },
    select: {
      id: true,
      businessType: true,
      jewelleryManagement: true,
    },
  });

  const category = resolveBusinessCategory(
    profile?.businessType,
    profile?.jewelleryManagement
  );

  return {
    clerkUserId,
    category,
    profile,
  };
}

export async function requireCategoryAccess(allowedCategories: BusinessCategory[]) {
  const ctx = await getServerBusinessCategory();
  if (!ctx) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (!allowedCategories.includes(ctx.category)) {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          error: `Access denied. This module is not available for ${ctx.category} businesses.`,
        },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true as const,
    ...ctx,
  };
}
