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

    const conn = await prisma.whatsAppConnection.findUnique({
      where: { businessProfileId },
      select: {
        id: true,
        businessProfileId: true,
        phoneNumber: true,
        status: true,
        autoShareInvoices: true,
        qrCode: true,
        qrExpiresAt: true,
        lastConnectedAt: true,
        lastDisconnectedAt: true,
        lastError: true,
        updatedAt: true,
      },
    });

    return NextResponse.json(
      conn || {
        businessProfileId,
        status: "DISCONNECTED",
        autoShareInvoices: false,
        phoneNumber: null,
        qrCode: null,
        qrExpiresAt: null,
        lastConnectedAt: null,
        lastDisconnectedAt: null,
        lastError: null,
      }
    );
  } catch (error) {
    console.error("WHATSAPP_CONNECTION_GET_ERROR:", error);
    return NextResponse.json({ error: "Failed to load WhatsApp connection" }, { status: 500 });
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
    const action = String(body?.action || "").toUpperCase();

    if (action === "CONNECT" || action === "RECONNECT") {
      const updated = await prisma.whatsAppConnection.upsert({
        where: { businessProfileId },
        create: {
          businessProfileId,
          status: "INITIALIZING",
          lastError: null,
        },
        update: {
          status: "INITIALIZING",
          qrCode: null,
          qrExpiresAt: null,
          lastError: null,
        },
      });
      return NextResponse.json(updated);
    }

    if (action === "DISCONNECT") {
      const updated = await prisma.whatsAppConnection.upsert({
        where: { businessProfileId },
        create: {
          businessProfileId,
          status: "DISCONNECTED",
          lastDisconnectedAt: new Date(),
        },
        update: {
          status: "DISCONNECTED",
          qrCode: null,
          qrExpiresAt: null,
          phoneNumber: null,
          encryptedAuthStateReference: null,
          lastDisconnectedAt: new Date(),
        },
      });
      return NextResponse.json(updated);
    }

    if (action === "TOGGLE_AUTO_SHARE") {
      const enabled = Boolean(body?.autoShareInvoices);
      const updated = await prisma.whatsAppConnection.upsert({
        where: { businessProfileId },
        create: {
          businessProfileId,
          status: "DISCONNECTED",
          autoShareInvoices: enabled,
        },
        update: {
          autoShareInvoices: enabled,
        },
      });
      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("WHATSAPP_CONNECTION_POST_ERROR:", error);
    return NextResponse.json({ error: "Failed to update WhatsApp connection" }, { status: 500 });
  }
}
