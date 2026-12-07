import { NextResponse } from "next/server";
import crypto from "crypto";
import Razorpay from "razorpay";
import { prisma } from "@/lib/prisma";
import { getEffectiveClerkId, getAuthUser } from "@/lib/auth-utils";
import { cookies } from "next/headers";
import { getPlanFeatures, isLifetimePlan } from "@/lib/subscription-plans";

function isValidObjectId(id?: string | null): boolean {
  return typeof id === "string" && /^[0-9a-fA-F]{24}$/.test(id);
}

// Shared function to activate subscription in Database
async function activateSubscriptionInDB({
  targetUserId,
  profileId,
  planKey,
  amount,
  paymentId,
  customerName,
  customerPhone,
  customerEmail,
}: {
  targetUserId: string;
  profileId?: string;
  planKey: string;
  amount: number | string;
  paymentId: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
}) {
  let planDays = 365;
  if (planKey === "demo3days") planDays = 3;
  else if (planKey === "month3") planDays = 90;

  const startDate = new Date();
  const expiryDate: Date | null = isLifetimePlan(planKey)
    ? null
    : new Date(startDate.getTime() + planDays * 24 * 60 * 60 * 1000);
  const planFeatures = getPlanFeatures(planKey);

  // Resolve effective target user ID with multiple fallbacks: targetUserId -> session cookie -> user by email/phone
  let cleanUserId = targetUserId && targetUserId !== "guest" ? targetUserId : "";
  let currentAuthUser: any = null;
  try {
    currentAuthUser = await getAuthUser();
    if (!cleanUserId && currentAuthUser) {
      cleanUserId = currentAuthUser.businessId || currentAuthUser.id || "";
    }
  } catch (authErr) {
    console.warn("Could not get auth user in verify:", authErr);
  }

  // If cleanUserId is a staff member or points to staff, resolve the staff's parent businessId
  let parentBusinessId = currentAuthUser?.businessId || "";
  try {
    if (isValidObjectId(cleanUserId)) {
      const staffRecord = await prisma.staff.findUnique({
        where: { id: cleanUserId },
        select: { id: true, businessId: true }
      });
      if (staffRecord && staffRecord.businessId) {
        parentBusinessId = staffRecord.businessId;
      }
    }
  } catch (staffErr) {
    console.warn("Staff lookup check:", staffErr);
  }

  // If still cleanUserId is empty, try finding user by email or phone
  let userRecord: any = null;
  try {
    const searchKeys = [parentBusinessId, cleanUserId].filter(Boolean);
    const userOrConditions: any[] = [];
    for (const key of searchKeys) {
      userOrConditions.push({ clerkId: key });
      if (isValidObjectId(key)) {
        userOrConditions.push({ id: key });
      }
    }
    if (userOrConditions.length > 0) {
      userRecord = await prisma.user.findFirst({
        where: { OR: userOrConditions },
      });
    }

    if (!userRecord && (customerEmail || customerPhone)) {
      userRecord = await prisma.user.findFirst({
        where: {
          OR: [
            ...(customerEmail ? [{ email: customerEmail }] : []),
            ...(customerPhone ? [{ phone: customerPhone }] : []),
          ],
        },
      });
    }

    if (userRecord) {
      cleanUserId = userRecord.clerkId || userRecord.id;
    }
  } catch (uLookupErr) {
    console.error("User lookup error in verify:", uLookupErr);
  }

  if (cleanUserId || profileId || parentBusinessId) {
    try {
      let updatedCount = 0;
      const profileWhereConditions: any[] = [];
      if (profileId) profileWhereConditions.push({ id: profileId });
      if (cleanUserId) profileWhereConditions.push({ userId: cleanUserId });
      if (parentBusinessId) profileWhereConditions.push({ userId: parentBusinessId });
      if (userRecord?.id) profileWhereConditions.push({ userId: userRecord.id });
      if (userRecord?.clerkId) profileWhereConditions.push({ userId: userRecord.clerkId });

      if (profileWhereConditions.length > 0) {
        const res = await prisma.businessProfile.updateMany({
          where: {
            OR: profileWhereConditions,
          },
          data: {
            isPremium: true,
            showPremiumPopup: false,
            isFrozen: false,
            trialStartedAt: startDate,
            premiumEndDate: expiryDate,
            whatsappAutoBillEnabled: planFeatures.whatsappAutoBillEnabled,
          },
        });
        updatedCount = res.count;
      }

      if (updatedCount === 0 && cleanUserId) {
        await prisma.businessProfile.create({
          data: {
            userId: cleanUserId,
            businessName: customerName || "My Restaurant",
            contactPersonName: customerName || "",
            contactPersonPhone: customerPhone || "",
            businessEmail: customerEmail || "",
            isPremium: true,
            showPremiumPopup: false,
            isFrozen: false,
            trialStartedAt: startDate,
            premiumEndDate: expiryDate,
          },
        });
      }
    } catch (dbErr) {
      console.error("DB update error on business profile:", dbErr);
    }

    try {
      const targetUser = userRecord || (cleanUserId ? await prisma.user.findFirst({
        where: {
          OR: [
            { clerkId: cleanUserId },
            ...(isValidObjectId(cleanUserId) ? [{ id: cleanUserId }] : []),
            ...(parentBusinessId ? [{ clerkId: parentBusinessId }] : []),
            ...(isValidObjectId(parentBusinessId) ? [{ id: parentBusinessId }] : [])
          ],
        },
      }) : null);

      if (targetUser) {
        const currentMeta = (targetUser.privateMetadata as any) || {};
        const isTrialPayment = planKey === "demo3days";
        await prisma.user.update({
          where: { id: targetUser.id },
          data: {
            privateMetadata: {
              ...currentMeta,
              subscriptionPlanKey: planKey,
              subscriptionAmountPaid: parseFloat(String(amount)) || 0,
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
              ...(isTrialPayment ? { hasUsedTrial: true, autoPayEnabled: true } : {}),
            },
          },
        });
      }
    } catch (userErr) {
      console.error("Error updating user privateMetadata:", userErr);
    }
  }

  try {
    await prisma.subscriptionOrder.create({
      data: {
        merchantOrderId: paymentId || `RZP_${Date.now()}`,
        clerkUserId: cleanUserId || "guest",
        amount: parseFloat(String(amount)) || 0,
        paymentStatus: "SUCCESS",
        customer: {
          name: customerName || "Customer",
          phone: customerPhone || "",
          email: customerEmail || "",
        },
        items: [{ name: `Subscription Plan: ${planKey}`, price: parseFloat(String(amount)) || 0 }],
      },
    });
  } catch (orderErr) {
    console.error("DB SubscriptionOrder logging error:", orderErr);
  }
}

// 1. POST: Handles In-App modal verification (Signature verification)
export async function POST(req: Request) {
  try {
    const key_secret = process.env.RAZORPAY_KEY_SECRET;

    if (!key_secret) {
      return NextResponse.json(
        { error: "Razorpay Key Secret is missing" },
        { status: 500 }
      );
    }

    const {
      razorpay_order_id,
      razorpay_subscription_id,
      razorpay_payment_id,
      razorpay_signature,
      profileId,
      customerId,
      planKey,
      amount,
      customerName,
      customerPhone,
      customerEmail,
    } = await req.json();

    // Verify Signature
    let signaturePayload = "";
    if (razorpay_subscription_id) {
      signaturePayload = `${razorpay_payment_id}|${razorpay_subscription_id}`;
    } else {
      signaturePayload = `${razorpay_order_id}|${razorpay_payment_id}`;
    }

    const generated_signature = crypto
      .createHmac("sha256", key_secret)
      .update(signaturePayload)
      .digest("hex");

    if (generated_signature !== razorpay_signature) {
      return NextResponse.json(
        { error: "Payment verification failed. Invalid signature." },
        { status: 400 }
      );
    }

    await activateSubscriptionInDB({
      targetUserId: customerId,
      profileId,
      planKey,
      amount,
      paymentId: razorpay_payment_id,
      customerName,
      customerPhone,
      customerEmail,
    });

    // Mark discount token as USED if one was applied
    const { tokenCode } = (await req.clone().json().catch(() => ({}))) || {};
    if (tokenCode) {
      try {
        const fnName = "$runCommandRaw" as keyof typeof prisma;
        await (prisma as any)[fnName]({
          update: "SubscriptionDiscountToken",
          updates: [
            {
              q: { code: String(tokenCode).trim().toUpperCase() },
              u: {
                $set: {
                  isUsed: true,
                  usedAt: new Date(),
                  usedBy: customerId || "user",
                  paymentId: razorpay_payment_id,
                },
              },
              multi: false,
            },
          ],
        });
      } catch (tokErr) {
        console.warn("Could not mark discount token as used:", tokErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Payment verified and subscription activated successfully!",
      paymentId: razorpay_payment_id,
    });
  } catch (error: any) {
    console.error("Razorpay Verification Route Error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to verify Razorpay payment" },
      { status: 500 }
    );
  }
}

// 2. GET: Handles Hosted Payment Link / Razorpay Browser Redirects or Active Polling Check
// e.g. /api/razorpay/verify?subscriptionId=sub_... or /api/razorpay/verify?razorpay_payment_id=...
export async function GET(req: Request) {
  try {
    const key_id = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const key_secret = process.env.RAZORPAY_KEY_SECRET;

    if (!key_id || !key_secret) {
      return NextResponse.json({ error: "Missing Razorpay keys" }, { status: 500 });
    }

    const { searchParams } = new URL(req.url);
    const subscriptionId = searchParams.get("subscriptionId") || searchParams.get("razorpay_subscription_id");
    const paymentId = searchParams.get("paymentId") || searchParams.get("razorpay_payment_id");
    const paymentLinkId = searchParams.get("razorpay_payment_link_id");
    const paymentLinkStatus = searchParams.get("razorpay_payment_link_status");
    const isCallback = searchParams.get("callback") === "true";

    const razorpay = new Razorpay({ key_id, key_secret });

    // Case A: Subscription verification (e.g. 3 Days Trial or 3 Month Plan)
    if (subscriptionId) {
      const sub: any = await razorpay.subscriptions.fetch(subscriptionId);
      // If subscription is authenticated or active or has completed upfront authorization
      const isSubValid = sub && (
        sub.status === "authenticated" || 
        sub.status === "active" || 
        sub.paid_count > 0 ||
        Boolean(sub.auth_transaction_id) ||
        Boolean(sub.token_id)
      );

      if (isSubValid) {
        const notes = sub.notes || {};
        const planKey = searchParams.get("planKey") || notes.planKey || "demo3days";
        let customerId = searchParams.get("customerId") || notes.customerId || "";
        if (!customerId || customerId === "guest") {
          try {
            const authUser = await getAuthUser();
            if (authUser) {
              customerId = authUser.businessId || authUser.id || "";
            }
          } catch(e){}
        }
        const profileId = searchParams.get("profileId") || "";
        const customerName = notes.customerName || "";
        const customerPhone = notes.customerPhone || "";
        const customerEmail = notes.customerEmail || "";
        const amount = searchParams.get("amount") || (planKey === "demo3days" ? 1 : 2000);

        await activateSubscriptionInDB({
          targetUserId: customerId,
          profileId,
          planKey,
          amount,
          paymentId: paymentId || sub.id,
          customerName,
          customerPhone,
          customerEmail,
        });

        if (isCallback) {
          return new Response(
            `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Payment Successful - Kravy POS</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #0f172a; color: #fff; text-align: center; padding: 20px; box-sizing: border-box; }
    .card { background: #1e293b; padding: 32px 24px; border-radius: 20px; max-width: 400px; width: 100%; border: 1px solid #334155; box-shadow: 0 20px 40px rgba(0,0,0,0.5); }
    .icon { width: 56px; height: 56px; background: #10b981; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px; font-size: 28px; }
    h2 { margin: 0 0 8px; font-size: 22px; color: #f8fafc; }
    p { margin: 0 0 24px; color: #94a3b8; font-size: 14px; line-height: 1.5; }
    .btn { display: inline-block; background: #f05638; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 12px; font-weight: 600; font-size: 15px; }
  </style>
  <script>
    try {
      localStorage.removeItem("kravy_business_profile");
      sessionStorage.clear();
    } catch(e){}
    setTimeout(function() {
      window.location.href = "/dashboard?payment=success";
    }, 1200);
  </script>
</head>
<body>
  <div class="card">
    <div class="icon">✓</div>
    <h2>Payment Successful!</h2>
    <p>Your Kravy POS subscription has been activated.<br/>Redirecting to your dashboard...</p>
    <a href="/dashboard?payment=success" class="btn">Open Kravy POS</a>
  </div>
</body>
</html>`,
            { headers: { "Content-Type": "text/html" } }
          );
        }

        return NextResponse.json({
          success: true,
          status: sub.status,
          activated: true,
        });
      }

      return NextResponse.json({
        success: false,
        status: sub?.status || "pending",
        activated: false,
      });
    }

    // Case B: Payment Link or Single Payment verification (1 Year, 2 Year, 3 Year)
    if (paymentId || paymentLinkId) {
      let isPaid = false;
      let notes: any = {};
      let amountPaid = 0;

      if (paymentId) {
        const payment: any = await razorpay.payments.fetch(paymentId);
        if (payment && (payment.status === "captured" || payment.status === "authorized")) {
          isPaid = true;
          notes = payment.notes || {};
          amountPaid = (payment.amount || 0) / 100;
        }
      }

      if (isPaid) {
        const planKey = notes.planKey || "year1";
        const customerId = notes.customerId || "";
        const customerName = notes.customerName || "";
        const customerPhone = notes.customerPhone || "";
        const customerEmail = notes.customerEmail || "";

        await activateSubscriptionInDB({
          targetUserId: customerId,
          planKey,
          amount: amountPaid,
          paymentId: paymentId || `pay_${Date.now()}`,
          customerName,
          customerPhone,
          customerEmail,
        });

        if (isCallback) {
          return new Response(
            `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Payment Successful - Kravy POS</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #0f172a; color: #fff; text-align: center; padding: 20px; box-sizing: border-box; }
    .card { background: #1e293b; padding: 32px 24px; border-radius: 20px; max-width: 400px; width: 100%; border: 1px solid #334155; box-shadow: 0 20px 40px rgba(0,0,0,0.5); }
    .icon { width: 56px; height: 56px; background: #10b981; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px; font-size: 28px; }
    h2 { margin: 0 0 8px; font-size: 22px; color: #f8fafc; }
    p { margin: 0 0 24px; color: #94a3b8; font-size: 14px; line-height: 1.5; }
    .btn { display: inline-block; background: #f05638; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 12px; font-weight: 600; font-size: 15px; }
  </style>
  <script>
    try {
      localStorage.removeItem("kravy_business_profile");
      sessionStorage.clear();
    } catch(e){}
    setTimeout(function() {
      window.location.href = "/dashboard?payment=success";
    }, 1200);
  </script>
</head>
<body>
  <div class="card">
    <div class="icon">✓</div>
    <h2>Payment Successful!</h2>
    <p>Your Kravy POS subscription has been activated.<br/>Redirecting to your dashboard...</p>
    <a href="/dashboard?payment=success" class="btn">Open Kravy POS</a>
  </div>
</body>
</html>`,
            { headers: { "Content-Type": "text/html" } }
          );
        }

        return NextResponse.json({ success: true, activated: true });
      }
    }

    return NextResponse.json({ success: false, error: "No matching payment found" }, { status: 400 });
  } catch (error: any) {
    console.error("GET razorpay/verify error:", error);
    return NextResponse.json({ error: error?.message || "Verification failed" }, { status: 500 });
  }
}
