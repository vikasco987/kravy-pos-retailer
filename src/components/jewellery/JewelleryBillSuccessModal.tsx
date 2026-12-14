"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Printer, Plus, FileText, AlertTriangle, Sparkles, Edit3, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import type { PaymentEntryDraft } from "./JewelleryPaymentModal";

export interface JewelleryBillSuccessData {
  estimate: any;
  customerName: string;
  finalBillAmount: number;
  amountReceived: number;
  remainingDue: number;
  paymentModeLabel: string;
  splitBreakdown?: PaymentEntryDraft[];
  printStatus: "SUCCESS" | "FAILED" | "SKIPPED";
  printError?: string;
}

interface JewelleryBillSuccessModalProps {
  data: JewelleryBillSuccessData | null;
  retryingPrint?: boolean;
  onCreateNewBill: () => void;
  onEditBill?: () => void;
  onViewInvoice: () => void;
  onRetryPrint: () => void;
}

export default function JewelleryBillSuccessModal({
  data,
  retryingPrint = false,
  onCreateNewBill,
  onEditBill,
  onViewInvoice,
  onRetryPrint,
}: JewelleryBillSuccessModalProps) {
  const [sendingWa, setSendingWa] = useState(false);
  const autoSentRef = useRef<string | null>(null);

  useEffect(() => {
    if (!data?.estimate) return;
    const billNo = String(data.estimate.billNumber || "");
    const rawPhone = String(data.estimate.customerPhone || "").replace(/\D/g, "");
    if (!billNo || rawPhone.length < 10 || autoSentRef.current === billNo) return;

    autoSentRef.current = billNo;
    (async () => {
      try {
        const cRes = await fetch("/api/whatsapp/connection");
        if (!cRes.ok) return;
        const cData = await cRes.json();
        if (cData?.status === "CONNECTED" && cData?.autoShareInvoices) {
          await fetch("/api/whatsapp/messages", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              invoiceId: billNo,
              recipientNumber: rawPhone,
              messageType: "INVOICE_PDF",
            }),
          });
        }
      } catch {
        // Non-blocking
      }
    })();
  }, [data]);

  if (!data || typeof document === "undefined") return null;

  const handleWhatsAppShare = async () => {
    const billNo = String(data.estimate?.billNumber || "JWL/BILL");
    const rawPhone = String(data.estimate?.customerPhone || "").replace(/\D/g, "");
    setSendingWa(true);
    try {
      const cRes = await fetch("/api/whatsapp/connection");
      const cData = cRes.ok ? await cRes.json() : null;
      if (cData?.status === "CONNECTED" && rawPhone.length >= 10) {
        const mRes = await fetch("/api/whatsapp/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            invoiceId: billNo,
            recipientNumber: rawPhone,
            messageType: "INVOICE_PDF",
          }),
        });
        if (mRes.ok) {
          toast.success("WhatsApp invoice queued automatically!");
          return;
        }
      }
    } catch {
      // Fallback to wa.me
    } finally {
      setSendingWa(false);
    }

    const msg = `Hello ${data.customerName},\n\nYour Jewellery Invoice ${billNo} is ready.\nFinal Bill: ₹${data.finalBillAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}\n\nThank you for your business!`;
    const waPhone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
    const url = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const isPrintFailed = data.printStatus === "FAILED";

  return createPortal(
    <div className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full sm:max-w-md max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden animate-in slide-in-from-bottom sm:zoom-in-95 duration-200 relative">
        {/* Subtle confetti dots */}
        {!isPrintFailed && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 overflow-hidden">
            <span className="absolute top-4 left-8 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span className="absolute top-6 right-10 w-2 h-2 rounded-full bg-amber-400 animate-bounce" />
            <span className="absolute top-12 left-16 w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
            <span className="absolute top-10 right-20 w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce" />
          </div>
        )}

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
          {/* Animated Icon + Heading */}
          <div className="text-center space-y-2 pt-1">
            <div
              className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto shadow-inner ${
                isPrintFailed
                  ? "bg-amber-100 text-amber-600"
                  : "bg-emerald-100 text-emerald-600 animate-bounce"
              }`}
            >
              {isPrintFailed ? <AlertTriangle size={34} /> : <CheckCircle2 size={36} />}
            </div>

            <div className="flex items-center justify-center gap-1.5">
              {!isPrintFailed && <Sparkles size={16} className="text-emerald-500" />}
              <h3 className="text-lg font-black text-slate-900">
                {isPrintFailed
                  ? "Bill Saved Successfully – Printing Failed"
                  : "Bill Created Successfully!"}
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              {isPrintFailed
                ? data.printError || "Invoice is saved, but printer could not be reached."
                : "Invoice & payment have been saved."}
            </p>
          </div>

          {/* Bill Summary Card */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-semibold">Invoice No.</span>
              <span className="font-black text-slate-900">
                {data.estimate?.billNumber || "JWL/BILL"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-semibold">Customer</span>
              <span className="font-bold text-slate-800">{data.customerName}</span>
            </div>
            <div className="border-t border-slate-200 pt-2 flex items-center justify-between">
              <span className="text-slate-500 font-semibold">Final Bill</span>
              <span className="font-black text-slate-900 text-sm">
                ₹{data.finalBillAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-semibold">Amount Received</span>
              <span className="font-black text-emerald-600">
                ₹{data.amountReceived.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-semibold">Remaining Due</span>
              <span className={`font-black ${data.remainingDue > 0.5 ? "text-rose-600" : "text-slate-700"}`}>
                ₹{data.remainingDue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-semibold">Payment Mode</span>
              <span className="font-bold text-slate-800">{data.paymentModeLabel}</span>
            </div>

            {data.splitBreakdown && data.splitBreakdown.length > 0 && (
              <div className="pt-1.5 border-t border-slate-200 space-y-1">
                <div className="text-[10px] font-black uppercase text-slate-400">
                  Split Breakdown
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {data.splitBreakdown.map((row, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700"
                    >
                      {row.paymentMode}: ₹{Number(row.amount).toLocaleString("en-IN")}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-1.5 border-t border-slate-200 flex items-center justify-between">
              <span className="text-slate-500 font-semibold">Print Status</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  data.printStatus === "SUCCESS"
                    ? "bg-emerald-100 text-emerald-700"
                    : data.printStatus === "FAILED"
                    ? "bg-rose-100 text-rose-700"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                {data.printStatus === "SUCCESS"
                  ? "Printed"
                  : data.printStatus === "FAILED"
                  ? "Print Failed"
                  : "Saved (No Print)"}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="space-y-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              disabled={retryingPrint}
              onClick={onRetryPrint}
              className={`w-full py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-60 ${
                isPrintFailed
                  ? "bg-amber-500 hover:bg-amber-600 text-black"
                  : "bg-blue-600 hover:bg-blue-700 text-white"
              }`}
            >
              <Printer size={14} />
              {retryingPrint ? "Printing..." : isPrintFailed ? "Retry Print" : "Re-Print"}
            </button>

            <button
              type="button"
              disabled={sendingWa}
              onClick={handleWhatsAppShare}
              className="w-full py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <MessageSquare size={14} />
              {sendingWa ? "Sending..." : "Share on WhatsApp"}
            </button>

            <div className="grid grid-cols-3 gap-2">
              {onEditBill && (
                <button
                  type="button"
                  onClick={onEditBill}
                  className="py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center justify-center gap-1"
                >
                  <Edit3 size={13} /> Edit Bill
                </button>
              )}
              <button
                type="button"
                onClick={onViewInvoice}
                className="py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center justify-center gap-1"
              >
                <FileText size={13} /> View / Print
              </button>
              <button
                type="button"
                onClick={onCreateNewBill}
                className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-1"
              >
                <Plus size={13} /> Clear / New
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
