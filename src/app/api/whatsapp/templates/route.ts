import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getEffectiveClerkId, getAuthUser } from "@/lib/auth-utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isMongoId(id: string) {
  return /^[0-9a-fA-F]{24}$/.test(id);
}

async function resolvePossibleUserIds(initialId: string, authUser?: any): Promise<string[]> {
  const ids = new Set<string>();
  if (initialId) ids.add(initialId);
  if (authUser?.id) ids.add(authUser.id);
  if (authUser?.businessId) ids.add(authUser.businessId);

  try {
    const userRecord = await prisma.user.findFirst({
      where: isMongoId(initialId)
        ? { OR: [{ id: initialId }, { clerkId: initialId }] }
        : { clerkId: initialId },
      select: { id: true, clerkId: true, ownerId: true },
    });

    if (userRecord) {
      if (userRecord.id) ids.add(userRecord.id);
      if (userRecord.clerkId) ids.add(userRecord.clerkId);
      if (userRecord.ownerId) ids.add(userRecord.ownerId);
    }
  } catch (err) {
    console.error("[resolvePossibleUserIds] Error:", err);
  }

  return Array.from(ids);
}

// Available Meta Approved Templates with configuration
export const AVAILABLE_TEMPLATES = [
  {
    id: "delivery_confirmation_1",
    name: "Digital Bill with PDF Download",
    badge: "Recommended",
    category: "Utility",
    cost: "₹0.15 / msg",
    trigger: "POS Bill Settle & Print",
    description: "Sends an official tax invoice with customer name, restaurant name, total amount, and an interactive 'View Bill' button to download the live PDF invoice.",
    header: "ORDER DETAILS",
    body: "Hello {{1}},\n\nThank you for dining with us at {{2}}! 🍽️\nYour bill #{{3}} is ready.\n\n🧾 Total Amount: ₹{{4}}\n💳 Payment Status: {{5}}\n\nClick below to view or download your detailed tax invoice.",
    footer: "KRAVY BILLING SOFTWARE",
    button: {
      type: "URL",
      label: "View Bill",
      target: "Opens Official PDF Invoice Link"
    },
    sampleData: {
      "{{1}}": "Pavan Sharma",
      "{{2}}": "The Friends Cafe",
      "{{3}}": "INV/2611/0149",
      "{{4}}": "₹499.00",
      "{{5}}": "PAID (UPI)"
    }
  },
  {
    id: "google_review_feedback",
    name: "Google Review & Dining Feedback",
    badge: "Preview / Template Concept",
    category: "Marketing / Review",
    cost: "₹0.80 / msg",
    trigger: "Post Meal / Customer Feedback",
    description: "Sends a warm post-meal thank you message asking customer how was their food, with a 1-tap ⭐ Review on Google button.",
    header: "⭐ HOW WAS YOUR EXPERIENCE?",
    body: "Hello {{1}},\n\nThank you for dining with us at {{2}}! 🍽️\n\nWe hope you loved your food and had a great time with us today.\n\nCould you please take 30 seconds to share your review on Google? Your feedback means the world to our team! ⭐⭐⭐⭐⭐\n\nTap the button below to rate us:",
    footer: "KRAVY DINING EXPERIENCE",
    button: {
      type: "URL",
      label: "⭐ Rate Us on Google",
      target: "Opens Store Google Maps 5-Star Review Page"
    },
    sampleData: {
      "{{1}}": "Pavan Sharma",
      "{{2}}": "The Friends Cafe"
    }
  },
  {
    id: "birthday_wish_sample",
    name: "Birthday Wish & Special Offer",
    badge: "Preview / Sample Template",
    category: "Marketing / Birthday",
    cost: "₹0.80 / msg",
    trigger: "Auto on Customer Birthday",
    description: "Automatically wishes the customer on their birthday with a personalized gift/discount offer to bring them back.",
    header: "🎂 HAPPY BIRTHDAY!",
    body: "Happy Birthday, {{1}}! 🎉\n\nWishing you a wonderful year ahead filled with happiness and great food!\n\nTo celebrate your special day, enjoy {{2}} on your next visit at {{3}}.\n\nShow this message at the counter to claim your birthday treat! 🎁",
    footer: "VALID FOR 7 DAYS • KRAVY CRM",
    button: {
      type: "URL",
      label: "🎉 Claim Birthday Offer",
      target: "Opens Store Menu / Offer Page"
    },
    sampleData: {
      "{{1}}": "Rahul Verma",
      "{{2}}": "20% OFF",
      "{{3}}": "The Friends Cafe"
    }
  },
  {
    id: "anniversary_wish_sample",
    name: "Anniversary Wish & Celebration Offer",
    badge: "Preview / Sample Template",
    category: "Marketing / Anniversary",
    cost: "₹0.80 / msg",
    trigger: "Auto on Customer Anniversary",
    description: "Sends a warm anniversary greeting with a complimentary dessert or dining discount to celebrate with their loved ones.",
    header: "💐 HAPPY ANNIVERSARY!",
    body: "Happy Anniversary, {{1}}! ❤️\n\nCelebrate your special milestone with us at {{2}}!\n\nWe'd love to host you and make your evening memorable with {{3}} on your anniversary dinner.\n\nReserve your table or walk in anytime today! ✨",
    footer: "CELEBRATE WITH KRAVY CRM",
    button: {
      type: "URL",
      label: "🍽️ Book Anniversary Table",
      target: "Opens Store Booking / Menu Page"
    },
    sampleData: {
      "{{1}}": "Amit & Priya",
      "{{2}}": "The Friends Cafe",
      "{{3}}": "Free Dessert + 15% OFF"
    }
  },
  {
    id: "loyalty_points_update",
    name: "Loyalty Points & Rewards Update",
    badge: "Preview / Sample Template",
    category: "Utility / Loyalty",
    cost: "₹0.15 / msg",
    trigger: "After Bill Settlement / Points Earned",
    description: "Notifies the customer of newly earned loyalty points and their total redeemable balance to boost repeat visits.",
    header: "🏆 LOYALTY REWARDS UPDATE",
    body: "Hi {{1}},\n\nYou just earned {{2}} Loyalty Points on your recent visit at {{3}}! 🌟\n\n💰 Total Points Balance: {{4}} pts\n💵 Redeemable Value: ₹{{5}}\n\nRedeem your points on your next order and save instantly!",
    footer: "KRAVY LOYALTY PROGRAM",
    button: {
      type: "URL",
      label: "🎁 View Rewards & Menu",
      target: "Opens Customer Loyalty / Menu Page"
    },
    sampleData: {
      "{{1}}": "Pavan Sharma",
      "{{2}}": "+45",
      "{{3}}": "The Friends Cafe",
      "{{4}}": "320",
      "{{5}}": "160"
    }
  }
];

export async function GET(req: NextRequest) {
  try {
    const authUser = await getAuthUser();
    let clerkId = await getEffectiveClerkId();

    const searchParams = req.nextUrl.searchParams;
    const asUserIdParam = searchParams.get("asUserId");
    const isAdmin = authUser?.role === "ADMIN" || authUser?.type === "ADMIN";

    if (isAdmin && asUserIdParam) {
      clerkId = asUserIdParam;
    }

    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const possibleUserIds = await resolvePossibleUserIds(clerkId, authUser);

    const profile = await prisma.businessProfile.findFirst({
      where: { userId: { in: possibleUserIds } },
      select: {
        id: true,
        businessName: true,
        whatsappAutoBillEnabled: true,
        printSettings: true,
      },
    });

    if (!profile) {
      return NextResponse.json({ error: "Business profile not found" }, { status: 404 });
    }

    const ps = (profile.printSettings as any) || {};
    const selectedTemplateId = ps.whatsappSelectedTemplate || "delivery_confirmation_1";
    const autoSendOnSettle = profile.whatsappAutoBillEnabled === true;

    return NextResponse.json({
      success: true,
      selectedTemplateId,
      autoSendOnSettle,
      templates: AVAILABLE_TEMPLATES,
      businessName: profile.businessName || "My Restaurant",
    });
  } catch (error: any) {
    console.error("[WHATSAPP_TEMPLATES_GET]", error);
    return NextResponse.json({ error: error.message || "Server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authUser = await getAuthUser();
    let clerkId = await getEffectiveClerkId();

    const searchParams = req.nextUrl.searchParams;
    const asUserIdParam = searchParams.get("asUserId");
    const isAdmin = authUser?.role === "ADMIN" || authUser?.type === "ADMIN";

    if (isAdmin && asUserIdParam) {
      clerkId = asUserIdParam;
    }

    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const possibleUserIds = await resolvePossibleUserIds(clerkId, authUser);
    const profile = await prisma.businessProfile.findFirst({
      where: { userId: { in: possibleUserIds } },
    });

    if (!profile) {
      return NextResponse.json({ error: "Business profile not found" }, { status: 404 });
    }

    const body = await req.json();
    const { templateId, autoSendOnSettle } = body;

    const existingPs = (profile.printSettings as any) || {};
    const updatedPs = {
      ...existingPs,
      whatsappSelectedTemplate: templateId || existingPs.whatsappSelectedTemplate || "delivery_confirmation_1",
    };

    const updateData: any = {
      printSettings: updatedPs,
    };

    if (typeof autoSendOnSettle === "boolean") {
      const isAdmin = authUser?.role === "ADMIN" || authUser?.type === "ADMIN";
      if (!isAdmin && profile.whatsappAutoBillEnabled === false && autoSendOnSettle === true) {
        return NextResponse.json({
          error: "WhatsApp Auto-Messaging is disabled by Admin. Please contact support to enable it.",
          code: "AUTO_MESSAGING_DISABLED_BY_ADMIN"
        }, { status: 403 });
      }
      updateData.whatsappAutoBillEnabled = autoSendOnSettle;
    }

    await prisma.businessProfile.update({
      where: { id: profile.id },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      message: "WhatsApp template preferences updated successfully!",
      selectedTemplateId: updatedPs.whatsappSelectedTemplate,
      autoSendOnSettle: updateData.whatsappAutoBillEnabled ?? profile.whatsappAutoBillEnabled,
    });
  } catch (error: any) {
    console.error("[WHATSAPP_TEMPLATES_POST]", error);
    return NextResponse.json({ error: error.message || "Server error" }, { status: 500 });
  }
}
