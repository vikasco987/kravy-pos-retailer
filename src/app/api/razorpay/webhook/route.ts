import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getPlanFeatures, isLifetimePlan } from "@/lib/subscription-plans";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature");
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET;

    // Optional signature check if secret is configured
    if (webhookSecret && signature) {
      const expectedSignature = crypto
        .createHmac("sha256", webhookSecret)
        .update(rawBody)
        .digest("hex");

      if (expectedSignature !== signature) {
        console.warn("Razorpay Webhook signature mismatch");
        return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
      }
    }

    const eventData = JSON.parse(rawBody);
    const event = eventData.event;
    console.log("Razorpay Webhook received event:", event);

    let planKey = "demo3days";
    let customerId = "";
    let customerName = "Customer";
    let customerPhone = "";
    let customerEmail = "";
    let amount = 1;
    let paymentId = "";
    let shouldActivate = false;

    // 1. Subscription Events
    if (event === "subscription.authenticated" || event === "subscription.activated" || event === "subscription.charged") {
      const sub = eventData.payload?.subscription?.entity;
      const payment = eventData.payload?.payment?.entity;
      
      const notes = sub?.notes || payment?.notes || {};
      planKey = notes.planKey || "demo3days";
      customerId = notes.customerId || "";
      customerName = notes.customerName || payment?.notes?.customerName || "Customer";
      customerPhone = notes.customerPhone || payment?.contact || "";
      customerEmail = notes.customerEmail || payment?.email || "";
      amount = payment ? payment.amount / 100 : (planKey === "demo3days" ? 1 : 2000);
      paymentId = payment?.id || sub?.id || `RZP_SUB_${Date.now()}`;
      shouldActivate = true;
    }

    // 2. Payment Link / Single Order Events
    if (event === "payment_link.paid" || event === "order.paid" || event === "payment.captured") {
      const payment = eventData.payload?.payment?.entity;
      const paymentLink = eventData.payload?.payment_link?.entity;

      const notes = payment?.notes || paymentLink?.notes || {};
      planKey = notes.planKey || "year1";
      customerId = notes.customerId || "";
      customerName = notes.customerName || payment?.notes?.customerName || "Customer";
      customerPhone = notes.customerPhone || payment?.contact || "";
      customerEmail = notes.customerEmail || payment?.email || "";
      amount = payment ? payment.amount / 100 : 0;
      paymentId = payment?.id || `RZP_PAY_${Date.now()}`;
      shouldActivate = true;
    }

    if (shouldActivate) {
      // Find user by customerId or email/phone fallback
      let resolvedUserId = customerId && customerId !== "guest" ? customerId : "";
      let parentBusinessId = "";
      let existingUser: any = null;

      function isValidObjectId(id?: string | null): boolean {
        return typeof id === "string" && /^[0-9a-fA-F]{24}$/.test(id);
      }

      try {
        if (resolvedUserId && isValidObjectId(resolvedUserId)) {
          const staff = await prisma.staff.findUnique({
            where: { id: resolvedUserId },
            select: { id: true, businessId: true }
          });
          if (staff && staff.businessId) {
            parentBusinessId = staff.businessId;
          }
        }

        const candidateKeys = [parentBusinessId, resolvedUserId].filter(Boolean);
        const userOr: any[] = [];
        for (const k of candidateKeys) {
          userOr.push({ clerkId: k });
          if (isValidObjectId(k)) {
            userOr.push({ id: k });
          }
        }

        if (userOr.length > 0) {
          existingUser = await prisma.user.findFirst({
            where: { OR: userOr },
          });
        }
        if (!existingUser && (customerEmail || customerPhone)) {
          existingUser = await prisma.user.findFirst({
            where: {
              OR: [
                ...(customerEmail ? [{ email: customerEmail }] : []),
                ...(customerPhone ? [{ phone: customerPhone }] : []),
              ],
            },
          });
        }
        if (existingUser) {
          resolvedUserId = existingUser.clerkId || existingUser.id;
        }
      } catch (findErr) {
        console.error("Webhook user lookup error:", findErr);
      }

      if (resolvedUserId || existingUser || parentBusinessId) {
        let planDays = 365;
        if (planKey === "demo3days") planDays = 3;
        else if (planKey === "month3") planDays = 90;

        const startDate = new Date();
        const expiryDate: Date | null = isLifetimePlan(planKey)
          ? null
          : new Date(startDate.getTime() + planDays * 24 * 60 * 60 * 1000);
        const planFeatures = getPlanFeatures(planKey);

        // Update BusinessProfile
        const profileConditions: any[] = [];
        if (resolvedUserId) profileConditions.push({ userId: resolvedUserId });
        if (parentBusinessId) profileConditions.push({ userId: parentBusinessId });
        if (existingUser?.id) profileConditions.push({ userId: existingUser.id });
        if (existingUser?.clerkId) profileConditions.push({ userId: existingUser.clerkId });

        let updateCount = 0;
        if (profileConditions.length > 0) {
          const updateRes = await prisma.businessProfile.updateMany({
            where: { OR: profileConditions },
            data: {
              isPremium: true,
              showPremiumPopup: false,
              isFrozen: false,
              trialStartedAt: startDate,
              premiumEndDate: expiryDate,
              whatsappAutoBillEnabled: planFeatures.whatsappAutoBillEnabled,
            },
          });
          updateCount = updateRes.count;
        }

        if (updateCount === 0 && resolvedUserId) {
          await prisma.businessProfile.create({
            data: {
              userId: resolvedUserId,
              businessName: customerName,
              contactPersonName: customerName,
              contactPersonPhone: customerPhone,
              businessEmail: customerEmail,
              isPremium: true,
              showPremiumPopup: false,
              isFrozen: false,
              trialStartedAt: startDate,
              premiumEndDate: expiryDate,
            },
          });
        }

        if (existingUser) {
          const meta = (existingUser.privateMetadata as any) || {};
          await prisma.user.update({
            where: { id: existingUser.id },
            data: {
              privateMetadata: {
                ...meta,
                subscriptionPlanKey: planKey,
                subscriptionAmountPaid: amount,
                hrbookEnabled: planFeatures.hrbookEnabled,
                hrbookStaffLimit: planFeatures.hrbookStaffLimit,
                tableFloorEnabled: planFeatures.tableFloorEnabled,
                kdsEnabled: planFeatures.kdsEnabled,
                qrOrderingEnabled: planFeatures.qrOrderingEnabled,
                crmLoyaltyPartiesEnabled: planFeatures.crmLoyaltyPartiesEnabled,
                expensesAccountingEnabled: planFeatures.expensesAccountingEnabled,
                hotelPmsEnabled: planFeatures.hotelPmsEnabled,
                getrepeatEnabled: planFeatures.getRepeatEnabled,
                automationsEnabled: planFeatures.automationsEnabled,
                billingPosEnabled: true,
                menuCatalogEnabled: true,
                inventoryEnabled: true,
                reportsEnabled: true,
                staffSecurityEnabled: true,
                googleReviewEnabled: true,
                whatsappManualEnabled: true,
                ...(planKey === "demo3days" ? { hasUsedTrial: true, autoPayEnabled: true } : {}),
              },
            },
          });
        }

        // Record SubscriptionOrder
        await prisma.subscriptionOrder.create({
          data: {
            merchantOrderId: paymentId,
            clerkUserId: resolvedUserId || customerId,
            amount,
            paymentStatus: "SUCCESS",
            customer: {
              name: customerName,
              phone: customerPhone,
              email: customerEmail,
            },
            items: [{ name: `Subscription Plan: ${planKey}`, price: amount }],
          },
        });

        console.log(`Successfully activated subscription via webhook for user: ${resolvedUserId || customerId}, plan: ${planKey}`);
      }
    }

    return NextResponse.json({ status: "ok" });
  } catch (error: any) {
    console.error("Razorpay webhook processing error:", error);
    return NextResponse.json({ error: error?.message || "Webhook error" }, { status: 500 });
  }
}
