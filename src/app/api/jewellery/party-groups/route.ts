import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireJewelleryAccess } from "@/lib/jewellery/auth-guard";

export async function GET() {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;

  try {
    const groups = await prisma.jewelleryPartyGroup.findMany({
      where: { clerkUserId: auth.clerkUserId },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json(groups);
  } catch (error) {
    console.error("JEWELLERY_PARTY_GROUPS_GET_ERROR:", error);
    return NextResponse.json({ error: "Failed to load party groups" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const rawName = String(body?.name || "").trim();
    if (!rawName) {
      return NextResponse.json({ error: "Group name is required" }, { status: 400 });
    }

    const existing = await prisma.jewelleryPartyGroup.findFirst({
      where: {
        clerkUserId: auth.clerkUserId,
        name: { equals: rawName, mode: "insensitive" },
      },
    });

    if (existing) {
      return NextResponse.json({ error: `Group "${rawName}" already exists` }, { status: 409 });
    }

    const created = await prisma.jewelleryPartyGroup.create({
      data: {
        clerkUserId: auth.clerkUserId,
        name: rawName,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("JEWELLERY_PARTY_GROUPS_POST_ERROR:", error);
    return NextResponse.json({ error: "Failed to create party group" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const id = String(body?.id || "").trim();
    const rawName = String(body?.name || "").trim();
    if (!id || !rawName) {
      return NextResponse.json({ error: "Group id and name are required" }, { status: 400 });
    }

    const existing = await prisma.jewelleryPartyGroup.findFirst({
      where: { id, clerkUserId: auth.clerkUserId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Group not found" }, { status: 404 });
    }

    const dup = await prisma.jewelleryPartyGroup.findFirst({
      where: {
        clerkUserId: auth.clerkUserId,
        name: { equals: rawName, mode: "insensitive" },
        NOT: { id },
      },
    });
    if (dup) {
      return NextResponse.json({ error: `Group "${rawName}" already exists` }, { status: 409 });
    }

    const updated = await prisma.jewelleryPartyGroup.update({
      where: { id },
      data: { name: rawName },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("JEWELLERY_PARTY_GROUPS_PATCH_ERROR:", error);
    return NextResponse.json({ error: "Failed to rename party group" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const id = String(searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Group id is required" }, { status: 400 });
    }

    const existing = await prisma.jewelleryPartyGroup.findFirst({
      where: { id, clerkUserId: auth.clerkUserId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Group not found" }, { status: 404 });
    }

    await prisma.jewelleryPartyGroup.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("JEWELLERY_PARTY_GROUPS_DELETE_ERROR:", error);
    return NextResponse.json({ error: "Failed to delete party group" }, { status: 500 });
  }
}
