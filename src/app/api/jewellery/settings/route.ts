import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireJewelleryAccess } from "@/lib/jewellery/auth-guard";

export async function GET() {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;
  const clerkUserId = auth.clerkUserId;
  try {

    let settings = await prisma.jewellerySettings.findUnique({
      where: { clerkUserId },
    });

    if (!settings) {
      settings = await prisma.jewellerySettings.create({
        data: {
          clerkUserId,
          goldRate: 0,
          goldRateUnit: "PER_10G",
          silverRate: 0,
          silverRateUnit: "PER_KG",
          weightPrecision: 3,
          defaultPaper: "A5",
        },
      });
    }

    return NextResponse.json(settings);
  } catch (error: any) {
    console.error("JEWELLERY_SETTINGS_GET_ERROR:", error);
    return NextResponse.json(
      { error: "Failed to load jewellery settings" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireJewelleryAccess();
  if (!auth.ok) return auth.response;
  const clerkUserId = auth.clerkUserId;
  try {

    const body = await req.json();
    const {
      goldRate,
      goldRateUnit,
      silverRate,
      silverRateUnit,
      weightPrecision,
      defaultPaper,
      printSettingsJson,
    } = body;

    const updated = await prisma.jewellerySettings.upsert({
      where: { clerkUserId },
      update: {
        ...(goldRate !== undefined && { goldRate: Number(goldRate) || 0 }),
        ...(goldRateUnit && { goldRateUnit }),
        ...(silverRate !== undefined && { silverRate: Number(silverRate) || 0 }),
        ...(silverRateUnit && { silverRateUnit }),
        ...(weightPrecision !== undefined && {
          weightPrecision: Math.min(4, Math.max(2, Number(weightPrecision) || 3)),
        }),
        ...(defaultPaper && { defaultPaper }),
        ...(printSettingsJson !== undefined && { printSettingsJson: String(printSettingsJson) }),
      },
      create: {
        clerkUserId,
        goldRate: Number(goldRate) || 0,
        goldRateUnit: goldRateUnit || "PER_10G",
        silverRate: Number(silverRate) || 0,
        silverRateUnit: silverRateUnit || "PER_KG",
        weightPrecision: Math.min(4, Math.max(2, Number(weightPrecision) || 3)),
        defaultPaper: defaultPaper || "A5",
      },
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    console.error("JEWELLERY_SETTINGS_PUT_ERROR:", error);
    return NextResponse.json(
      { error: "Failed to update jewellery settings" },
      { status: 500 }
    );
  }
}
