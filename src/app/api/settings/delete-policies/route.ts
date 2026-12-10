import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getEffectiveClerkId } from "@/lib/auth-utils";
import { DEFAULT_ROLE_PERMISSIONS } from "@/lib/tenant-delete-rbac";

export async function GET() {
  try {
    const businessOwnerId = await getEffectiveClerkId();
    if (!businessOwnerId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const existing = await prisma.tenantDeletePolicy.findMany({
      where: { businessOwnerId },
      orderBy: { roleName: "asc" },
    });

    if (existing.length === 0) {
      const defaults = Object.entries(DEFAULT_ROLE_PERMISSIONS).map(([roleName, permissions]) => ({
        businessOwnerId,
        roleName,
        permissions,
        requireApprovalForFinalCancel: roleName === "SELLER" || roleName === "CASHIER",
      }));
      return NextResponse.json({ policies: defaults });
    }

    return NextResponse.json({ policies: existing });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load policies" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const businessOwnerId = await getEffectiveClerkId();
    if (!businessOwnerId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const roleName = String(body.roleName || "").trim().toUpperCase();
    const permissions = Array.isArray(body.permissions) ? body.permissions.map(String) : [];
    const requireApprovalForFinalCancel = Boolean(body.requireApprovalForFinalCancel);

    if (!roleName) {
      return NextResponse.json({ error: "roleName is required" }, { status: 400 });
    }

    const updated = await prisma.tenantDeletePolicy.upsert({
      where: {
        businessOwnerId_roleName: {
          businessOwnerId,
          roleName,
        },
      },
      update: {
        permissions,
        requireApprovalForFinalCancel,
      },
      create: {
        businessOwnerId,
        roleName,
        permissions,
        requireApprovalForFinalCancel,
      },
    });

    return NextResponse.json({ policy: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to save policy" }, { status: 500 });
  }
}
