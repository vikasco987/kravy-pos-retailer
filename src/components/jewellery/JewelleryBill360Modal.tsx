"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, CheckCircle2, Clock, Wallet, Printer, ArrowRight } from "lucide-react";

interface JewelleryBill360ModalProps {
  bill: any | null;
  onClose: () => void;
}

export default function JewelleryBill360Modal({ bill, onClose }: JewelleryBill360ModalProps) {
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!bill?.id) return;
    setLoading(true);
    fetch(`/api/jewellery/payments?estimateId=${encodeURIComponent(bill.id)}`)
      .then((r) => r.json())
      .then((d) => setPayments((d.transactions || []).slice().reverse())) // chronological
      .catch(() => setPayments([]))
      .finally(() => setLoading(false));
  }, [bill?.id]);

  if (!bill || typeof document === "undefined") return null;

  const itemsMetal = (bill.items || []).reduce((s: number, it: any) => s + Number(it.metalAmount || 0), 0);
  const itemsLabour = (bill.items || []).reduce((s: number, it: any) => s + Number(it.labourAmount || 0), 0);
  const total = Math.max(
    Number(bill.netPayableAmount || 0),
    Number(bill.finalAmount || 0),
    Number(bill.totalMetalValue || 0) + Number(bill.totalLabour || 0),
    itemsMetal + itemsLabour
  );
  const paid = Number(bill.paidAmount || 0);
  const due = Math.max(0, total - paid);
  const status = due <= 0.5 ? "PAID" : paid > 0 ? "PARTIAL" : "UNPAID";
  const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 1000) / 10) : status === "PAID" ? 100 : 0;

  // Build chronological running balance
  let runningDue = total;
  const timeline = payments.map((p) => {
    const amt = Number(p.amount || 0);
    const before = runningDue;
    const isRev = p.transactionType === "REFUND" || p.transactionType === "REVERSAL";
    runningDue = Math.max(0, Math.round((isRev ? runningDue + amt : runningDue - amt) * 100) / 100);
    return { ...p, before, after: runningDue };
  });

  return createPortal(
    <div
      className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full sm:max-w-4xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in slide-in-from-bottom sm:zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3 shrink-0 bg-slate-50/70">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-black text-slate-900">{bill.billNumber}</h2>
              <span
                className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                  status === "PAID"
                    ? "bg-emerald-100 text-emerald-700"
                    : status === "PARTIAL"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-rose-100 text-rose-700"
                }`}
              >
                {status === "PAID" ? "Paid" : status === "PARTIAL" ? "Partial" : "Due"}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Created: {new Date(bill.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} • {new Date(bill.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} • Customer: {bill.customerName || "Walk-in"}
            </p>
            {(Number(bill.goldRate || 0) > 0 || Number(bill.silverRate || 0) > 0) && (
              <p className="text-[11px] font-bold text-amber-800 mt-1">
                Historical Rate Snapshot:
                {Number(bill.goldRate || 0) > 0 && (bill.items || []).some((it: any) => it.metalType === "GOLD")
                  ? ` Gold ₹${Number(bill.goldRate).toLocaleString("en-IN")}`
                  : ""}
                {Number(bill.silverRate || 0) > 0 && (bill.items || []).some((it: any) => it.metalType === "SILVER")
                  ? ` Silver ₹${Number(bill.silverRate).toLocaleString("en-IN")}`
                  : ""}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold hover:bg-slate-50 hidden sm:flex items-center gap-1"
            >
              <Printer size={13} /> Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-200"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* 4 Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="text-[10px] font-bold uppercase text-slate-500">Total Bill</div>
              <div className="text-base font-black text-slate-900 tabular-nums">₹{total.toFixed(2)}</div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
              <div className="text-[10px] font-bold uppercase text-emerald-700">Total Paid</div>
              <div className="text-base font-black text-emerald-700 tabular-nums">₹{paid.toFixed(2)}</div>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3">
              <div className="text-[10px] font-bold uppercase text-rose-700">Remaining Due</div>
              <div className="text-base font-black text-rose-700 tabular-nums">₹{due.toFixed(2)}</div>
            </div>
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3">
              <div className="text-[10px] font-bold uppercase text-indigo-700">Payments</div>
              <div className="text-base font-black text-indigo-700">{payments.length}</div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-bold text-slate-600">
              <span>Payment Progress</span>
              <span>{pct}% Paid</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>

          {/* Items */}
          <div className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
              Jewellery Items ({bill.items?.length || 0})
            </h3>
            <div className="space-y-1.5">
              {(bill.items || []).map((it: any, idx: number) => (
                <div key={idx} className="rounded-xl border border-slate-200 p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-black text-slate-900">
                      {idx + 1}. {it.itemName} <span className="text-[10px] font-bold text-amber-700">({it.metalType})</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Gross: {Number(it.grossWeight || 0).toFixed(3)}g · Less: {Number(it.lessWeight || 0).toFixed(3)}g · Net: {Number(it.netWeight || 0).toFixed(3)}g · Tunch: {it.tunch}% · Fine: {Number(it.fineWeight || 0).toFixed(3)}g
                    </div>
                  </div>
                  <div className="font-black text-slate-900 shrink-0">₹{Number(it.labourAmount || 0).toFixed(2)}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Complete Payment Timeline */}
          <div className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
              Complete Payment &amp; Settlement Timeline
            </h3>
            <div className="space-y-2 border-l-2 border-slate-200 pl-4 ml-2">
              {/* Bill Created Event */}
              <div className="relative rounded-xl border border-blue-200 bg-blue-50/40 p-3 text-xs">
                <div className="flex justify-between font-bold text-slate-900">
                  <span className="flex items-center gap-1.5">
                    <Clock size={13} className="text-blue-600" /> Bill Created
                  </span>
                  <span>₹{total.toFixed(2)}</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {new Date(bill.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} • {new Date(bill.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>

              {loading ? (
                <div className="text-xs text-slate-400 py-2">Loading payment history...</div>
              ) : timeline.length === 0 ? (
                <div className="text-xs text-slate-400 py-2">
                  {status === "PAID"
                    ? "Marked Paid (no separate installment records linked)"
                    : "No payments recorded against this bill yet."}
                </div>
              ) : (
                timeline.map((p, idx) => (
                  <div key={p.id || idx} className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 text-xs space-y-1">
                    <div className="flex justify-between font-bold text-slate-900">
                      <span className="flex items-center gap-1.5">
                        <Wallet size={13} className="text-emerald-600" />
                        Payment #{idx + 1} · {p.paymentMode}
                      </span>
                      <span className="text-emerald-700 font-black">+₹{Number(p.amount || 0).toFixed(2)}</span>
                    </div>
                    <div className="text-[11px] text-slate-600 flex flex-wrap justify-between gap-2">
                      <span>
                        {new Date(p.transactionDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} • {new Date(p.transactionDate).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} · {p.receiptNumber}
                        {p.referenceNumber ? ` · Ref: ${p.referenceNumber}` : ""}
                      </span>
                      <span className="font-bold flex items-center gap-1">
                        Due: ₹{p.before.toFixed(2)} <ArrowRight size={10} /> ₹{p.after.toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))
              )}

              {status === "PAID" && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-100/60 p-2.5 text-xs font-black text-emerald-800 flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> Fully Paid / Settled
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
