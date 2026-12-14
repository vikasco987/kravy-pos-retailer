import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireJewelleryAccess } from "@/lib/jewellery/auth-guard";

export async function GET() {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;

  try {
    const units = await prisma.jewelleryCustomUnit.findMany({
      where: { clerkUserId: auth.clerkUserId },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json(units);
  } catch (error) {
    console.error("JEWELLERY_UNITS_GET_ERROR:", error);
    return NextResponse.json({ error: "Failed to load custom units" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const rawName = String(body?.name || "").trim();
    const rawAbbr = String(body?.abbreviation || "").trim();
    if (!rawName) {
      return NextResponse.json({ error: "Unit name is required" }, { status: 400 });
    }
    const displayName = rawAbbr ? `${rawName.toUpperCase()} (${rawAbbr})` : rawName;

    const existing = await prisma.jewelleryCustomUnit.findFirst({
      where: {
        clerkUserId: auth.clerkUserId,
        name: { equals: displayName, mode: "insensitive" },
      },
    });

    if (existing) {
      return NextResponse.json(existing, { status: 200 });
    }

    const created = await prisma.jewelleryCustomUnit.create({
      data: {
        clerkUserId: auth.clerkUserId,
        name: displayName,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("JEWELLERY_UNITS_POST_ERROR:", error);
    return NextResponse.json({ error: "Failed to save custom unit" }, { status: 500 });
  }
}
