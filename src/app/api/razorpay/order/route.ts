import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import prisma from "@/lib/prisma";

const JWT_SECRET = process.env.JWT_SECRET || "kravy_pos_secret_key_123";

export async function POST(req: Request) {
  try {
    const key_id = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const key_secret = process.env.RAZORPAY_KEY_SECRET;

    if (!key_id || !key_secret) {
      return NextResponse.json(
        { error: "Razorpay credentials are not configured on server" },
        { status: 500 }
      );
    }

    const razorpay = new Razorpay({
      key_id,
      key_secret,
    });

    const body = await req.json();
    const { amount, planKey, customerId, customerName, customerPhone, customerEmail, tokenCode } = body;

    let finalAmount = Number(amount);

    // If customer provided a discount token, strictly validate it
    let appliedTokenDoc: any = null;
    if (tokenCode) {
      try {
        const fnName = "$runCommandRaw" as keyof typeof prisma;
        const tokenRes: any = await (prisma as any)[fnName]({
          find: "SubscriptionDiscountToken",
          filter: { code: String(tokenCode).trim().toUpperCase() },
        });
        const token = tokenRes?.cursor?.firstBatch?.[0];
        if (!token) {
          return NextResponse.json({ error: "Invalid discount token code" }, { status: 400 });
        }
        if (token.isUsed) {
          return NextResponse.json({ error: "This discount token has already been used" }, { status: 400 });
        }
        const expiresAt = new Date(token.expiresAt?.$date || token.expiresAt);
        if (new Date() > expiresAt) {
          return NextResponse.json({ error: "This discount token has expired (valid for 15 minutes only)" }, { status: 410 });
        }
        // Apply token agreed price
        if (token.agreedPrice && Number(token.agreedPrice) > 0) {
          finalAmount = Number(token.agreedPrice);
          appliedTokenDoc = token;
        }
      } catch (tokenErr) {
        console.error("Token verification error during order creation:", tokenErr);
      }
    }

    const parsedAmount = finalAmount;
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }

    // Razorpay amount in paise (e.g., ₹1 = 100 paise)
    const amountInPaise = Math.round(parsedAmount * 100);

    const RAZORPAY_3MONTH_PLAN_ID = process.env.RAZORPAY_3MONTH_PLAN_ID || "plan_TzXq8ZMHFIuvhR";

    // All Subscription Plans (3 Month, 1 Year, 2 Year, 3 Year) -> Direct Razorpay Order + Hosted Payment Link (No AutoPay / No Invoicing errors)
    const options = {
      amount: amountInPaise,
      currency: "INR",
      receipt: `ord_${Date.now()}_${(customerId || 'guest').toString().slice(-6)}`,
      notes: {
        planKey: planKey || "custom",
        customerId: customerId || "guest",
        customerName: customerName || "Customer",
        customerPhone: customerPhone || "",
        customerEmail: customerEmail || "",
        tokenCode: appliedTokenDoc?.code || tokenCode || "",
      },
    };

    const order = await razorpay.orders.create(options);

    let shortUrl: string | null = null;
    try {
      const pl = await (razorpay as any).paymentLink.create({
        amount: amountInPaise,
        currency: "INR",
        accept_partial: false,
        description: `Kravy POS Subscription: ${planKey}`,
        customer: {
          name: customerName || "Customer",
          contact: customerPhone || "",
          email: customerEmail || "",
        },
        notify: {
          sms: false,
          email: false,
        },
        reminder_enable: false,
        notes: {
          planKey: planKey || "custom",
          customerId: customerId || "guest",
          orderId: order.id,
        },
        callback_url: `https://billing.kravy.in/api/razorpay/verify?callback=true`,
        callback_method: "get",
      });
      shortUrl = pl.short_url || null;
    } catch (plErr) {
      console.warn("Failed to generate paymentLink for regular order, fallback to standard modal:", plErr);
    }

    return NextResponse.json({
      success: true,
      isSubscription: false,
      orderId: order.id,
      shortUrl,
      amount: order.amount,
      currency: order.currency,
      keyId: key_id,
    });
  } catch (error: any) {
    console.error("Razorpay Order Creation Error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to create Razorpay order" },
      { status: 500 }
    );
  }
}
