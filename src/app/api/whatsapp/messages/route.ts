import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireJewelleryAccess } from "@/lib/jewellery/auth-guard";

async function resolveBusinessProfileId(clerkUserId: string): Promise<string | null> {
  const profile = await prisma.businessProfile.findFirst({
    where: { userId: clerkUserId },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  return profile?.id || null;
}

export async function GET() {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;

  try {
    const businessProfileId = await resolveBusinessProfileId(auth.clerkUserId);
    if (!businessProfileId) {
      return NextResponse.json({ error: "Business profile not found" }, { status: 404 });
    }

    const messages = await prisma.whatsAppMessage.findMany({
      where: { businessProfileId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json(messages);
  } catch (error) {
    console.error("WHATSAPP_MESSAGES_GET_ERROR:", error);
    return NextResponse.json({ error: "Failed to load WhatsApp messages" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;

  try {
    const businessProfileId = await resolveBusinessProfileId(auth.clerkUserId);
    if (!businessProfileId) {
      return NextResponse.json({ error: "Business profile not found" }, { status: 404 });
    }

    const body = await req.json();

    // Manual Retry for a failed message
    if (body?.action === "RETRY" && body?.messageId) {
      const msg = await prisma.whatsAppMessage.findFirst({
        where: { id: String(body.messageId), businessProfileId },
      });
      if (!msg) {
        return NextResponse.json({ error: "Message not found" }, { status: 404 });
      }
      const updated = await prisma.whatsAppMessage.update({
        where: { id: msg.id },
        data: { status: "PENDING", errorMessage: null },
      });
      return NextResponse.json(updated);
    }

    // Queue outgoing invoice message (idempotent per businessProfileId + invoiceId)
    const invoiceId = String(body?.invoiceId || "").trim();
    const recipientNumber = String(body?.recipientNumber || "").replace(/[^\d+]/g, "");
    if (!invoiceId || recipientNumber.length < 10) {
      return NextResponse.json({ error: "Valid invoiceId and recipientNumber are required" }, { status: 400 });
    }

    const existing = await prisma.whatsAppMessage.findUnique({
      where: { businessProfileId_invoiceId: { businessProfileId, invoiceId } },
    });
    if (existing) {
      return NextResponse.json(existing, { status: 200 });
    }

    const created = await prisma.whatsAppMessage.create({
      data: {
        businessProfileId,
        customerId: body?.customerId ? String(body.customerId) : null,
        invoiceId,
        recipientNumber,
        messageType: String(body?.messageType || "INVOICE_PDF"),
        status: "PENDING",
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("WHATSAPP_MESSAGES_POST_ERROR:", error);
    return NextResponse.json({ error: "Failed to queue WhatsApp message" }, { status: 500 });
  }
}
