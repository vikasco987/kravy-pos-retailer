import { NextResponse } from "next/server";
import { getEffectiveClerkId } from "@/lib/auth-utils";
import prisma from "@/lib/prisma";

const VALID_MODES = ["CASH", "UPI", "DEBIT_CARD", "CREDIT_CARD", "BANK_TRANSFER", "CHEQUE", "OTHER"] as const;

export async function GET(req: Request) {
  try {
    const clerkUserId = await getEffectiveClerkId();
    if (!clerkUserId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const partyId = searchParams.get("partyId");
    const estimateId = searchParams.get("estimateId");
    const paymentMode = searchParams.get("paymentMode");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const where: any = { clerkUserId };
    if (partyId) where.partyId = partyId;
    if (estimateId) where.estimateId = estimateId;
    if (paymentMode && paymentMode !== "ALL") where.paymentMode = paymentMode;
    if (from || to) {
      where.transactionDate = {};
      if (from) where.transactionDate.gte = new Date(from);
      if (to) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        where.transactionDate.lte = end;
      }
    }

    const transactions = await prisma.jewelleryPaymentTransaction.findMany({
      where,
      orderBy: { transactionDate: "desc" },
      take: 500,
    });

    const modeTotals: Record<string, number> = {
      CASH: 0,
      UPI: 0,
      DEBIT_CARD: 0,
      CREDIT_CARD: 0,
      BANK_TRANSFER: 0,
      CHEQUE: 0,
      OTHER: 0,
    };

    let totalCollected = 0;
    let totalAdvance = 0;
    let totalRefund = 0;

    for (const tx of transactions) {
      const amt = Number(tx.amount || 0);
      if (tx.transactionType === "REFUND" || tx.transactionType === "REVERSAL") {
        totalRefund += amt;
        if (modeTotals[tx.paymentMode] !== undefined) {
          modeTotals[tx.paymentMode] -= amt;
        }
      } else {
        totalCollected += amt;
        if (tx.transactionType === "ADVANCE") totalAdvance += amt;
        if (modeTotals[tx.paymentMode] !== undefined) {
          modeTotals[tx.paymentMode] += amt;
        }
      }
    }

    return NextResponse.json({
      transactions,
      summary: {
        totalCollected: Math.round(totalCollected * 100) / 100,
        totalAdvance: Math.round(totalAdvance * 100) / 100,
        totalRefund: Math.round(totalRefund * 100) / 100,
        modeTotals,
      },
    });
  } catch (err: any) {
    console.error("GET /api/jewellery/payments error:", err);
    return NextResponse.json({ error: err?.message || "Failed to load payments" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const clerkUserId = await getEffectiveClerkId();
    if (!clerkUserId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const {
      estimateId,
      partyId,
      customerName,
      customerPhone,
      transactionType = "PAYMENT",
      payments = [],
      markAsFinalBill = true,
      idempotencyKey,
    } = body;

    if (!Array.isArray(payments) || payments.length === 0) {
      return NextResponse.json({ error: "At least one payment entry is required" }, { status: 400 });
    }

    // Idempotency check: prevent duplicate submissions on retries / double-clicks
    if (idempotencyKey) {
      const existing = await prisma.jewelleryPaymentTransaction.findMany({
        where: { clerkUserId, idempotencyKey: String(idempotencyKey) },
        orderBy: { createdAt: "asc" },
      });
      if (existing.length > 0) {
        const existingEstimate = estimateId
          ? await prisma.jewelleryEstimate.findFirst({ where: { id: estimateId, clerkUserId } })
          : null;
        return NextResponse.json({
          success: true,
          duplicate: true,
          transactions: existing,
          estimate: existingEstimate,
        });
      }
    }

    const result = await prisma.$transaction(async (txClient) => {
      const created = [];
      let totalNewPayment = 0;

      for (let i = 0; i < payments.length; i++) {
        const p = payments[i];
        const amt = Math.round((Number(p.amount) || 0) * 100) / 100;
        if (amt <= 0) continue;

        const mode = VALID_MODES.includes(p.paymentMode) ? p.paymentMode : "CASH";
        const receiptNumber = `JWL-PAY-${Date.now().toString().slice(-6)}-${i + 1}`;

        const tx = await txClient.jewelleryPaymentTransaction.create({
          data: {
            clerkUserId,
            partyId: partyId || null,
            customerName: customerName || "Walk-in Customer",
            customerPhone: customerPhone || null,
            estimateId: estimateId || null,
            receiptNumber,
            idempotencyKey: idempotencyKey ? String(idempotencyKey) : null,
            transactionType,
            paymentMode: mode,
            amount: amt,
            referenceNumber: p.referenceNumber || null,
            bankName: p.bankName || null,
            chequeNumber: p.chequeNumber || null,
            clearanceStatus: mode === "CHEQUE" ? (p.clearanceStatus || "PENDING") : "CLEARED",
            notes: p.notes || null,
            transactionDate: p.transactionDate ? new Date(p.transactionDate) : new Date(),
          },
        });
        created.push(tx);
        if (transactionType === "REFUND" || transactionType === "REVERSAL") {
          totalNewPayment -= amt;
        } else {
          totalNewPayment += amt;
        }
      }

      let updatedEstimate = null;
      if (estimateId) {
        const est = await txClient.jewelleryEstimate.findFirst({
          where: { id: estimateId, clerkUserId },
        });
        if (est) {
          const basePayable = Number(est.netPayableAmount || est.finalAmount || est.bakiCash || 0);
          const newPaid = Math.max(0, Math.round((Number(est.paidAmount || 0) + totalNewPayment) * 100) / 100);
          const newDue = Math.max(0, Math.round((basePayable - newPaid) * 100) / 100);
          const paymentStatus = newDue <= 0.5 ? "PAID" : newPaid > 0 ? "PARTIAL" : "UNPAID";

          const nextBakiCash = Math.max(
            0,
            Math.round((Number(est.bakiCash || 0) - Math.min(totalNewPayment, Number(est.bakiCash || 0))) * 100) / 100
          );
          const settleGoldWt = Math.max(0, Number(body.settleGoldWeight || 0));
          const settleSilverWt = Math.max(0, Number(body.settleSilverWeight || 0));
          const nextBakiGold =
            settleGoldWt > 0
              ? Math.max(0, Math.round((Number(est.bakiGold || 0) - settleGoldWt) * 1000) / 1000)
              : body.settleMetal === true
              ? 0
              : Number(est.bakiGold || 0);
          const nextBakiSilver =
            settleSilverWt > 0
              ? Math.max(0, Math.round((Number(est.bakiSilver || 0) - settleSilverWt) * 1000) / 1000)
              : body.settleMetal === true
              ? 0
              : Number(est.bakiSilver || 0);

          updatedEstimate = await txClient.jewelleryEstimate.update({
            where: { id: est.id },
            data: {
              paidAmount: newPaid,
              remainingDue: newDue,
              bakiCash: nextBakiCash,
              bakiGold: nextBakiGold,
              bakiSilver: nextBakiSilver,
              paymentStatus,
              isFinalBill: markAsFinalBill ? true : est.isFinalBill,
              status: paymentStatus === "PAID" && nextBakiGold <= 0.0001 && nextBakiSilver <= 0.0001 ? "SETTLED" : est.status,
            },
          });

          // Explicit FIFO allocation to older unpaid bills only when confirmed via allocationMode
          const settledOldBills: { billNumber: string; allocated: number; remainingDue: number }[] = [];
          const allocMode = String(body.allocationMode || "OLD_FIRST");
          const explicitOldAlloc =
            body.oldBalanceAllocationAmount !== undefined
              ? Math.max(0, Number(body.oldBalanceAllocationAmount) || 0)
              : Number(est.oldCashBalance || 0);

          if (
            allocMode !== "CURRENT_ONLY" &&
            paymentStatus === "PAID" &&
            est.partyId &&
            explicitOldAlloc > 0
          ) {
            let toAllocate = explicitOldAlloc;
            const olderUnpaid = await txClient.jewelleryEstimate.findMany({
              where: {
                clerkUserId,
                partyId: est.partyId,
                id: { not: est.id },
                remainingDue: { gt: 0 },
              },
              orderBy: { createdAt: "asc" },
            });
            for (const oldEst of olderUnpaid) {
              if (toAllocate <= 0.5) break;
              const oldDue = Number(oldEst.remainingDue || 0);
              const settleAmt = Math.min(oldDue, toAllocate);
              const nextOldDue = Math.max(0, Math.round((oldDue - settleAmt) * 100) / 100);
              const nextOldPaid = Math.round((Number(oldEst.paidAmount || 0) + settleAmt) * 100) / 100;
              await txClient.jewelleryEstimate.update({
                where: { id: oldEst.id },
                data: {
                  paidAmount: nextOldPaid,
                  remainingDue: nextOldDue,
                  paymentStatus: nextOldDue <= 0.5 ? "PAID" : "PARTIAL",
                  status: nextOldDue <= 0.5 ? "SETTLED" : oldEst.status,
                },
              });
              settledOldBills.push({
                billNumber: oldEst.billNumber,
                allocated: settleAmt,
                remainingDue: nextOldDue,
              });
              toAllocate = Math.max(0, toAllocate - settleAmt);
            }
          }
          return { created, updatedEstimate, settledOldBills };
        }
      }

      return { created, updatedEstimate };
    });

    return NextResponse.json({
      success: true,
      transactions: result.created,
      estimate: result.updatedEstimate,
      settledOldBills: (result as any).settledOldBills || [],
    });
  } catch (err: any) {
    console.error("POST /api/jewellery/payments error:", err);
    return NextResponse.json({ error: err?.message || "Failed to record payment" }, { status: 500 });
  }
}
