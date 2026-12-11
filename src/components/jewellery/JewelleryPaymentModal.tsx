"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Plus, Trash2, CheckCircle2, Wallet, X, Banknote, Smartphone, CreditCard, Landmark, FileText, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";

export interface PaymentEntryDraft {
  paymentMode: "CASH" | "UPI" | "DEBIT_CARD" | "CREDIT_CARD" | "BANK_TRANSFER" | "CHEQUE" | "OTHER";
  amount: number;
  referenceNumber: string;
  bankName: string;
  chequeNumber: string;
  notes: string;
}

interface JewelleryPaymentModalProps {
  open: boolean;
  onClose: () => void;
  estimateId?: string;
  partyId?: string | null;
  customerName: string;
  customerPhone?: string;
  billAmount: number;
  alreadyPaid?: number;
  title?: string;
  transactionType?: "PAYMENT" | "ADVANCE";
  onSuccess?: (result: any) => void;
}

const MODE_CARDS: { key: PaymentEntryDraft["paymentMode"]; label: string; Icon: any }[] = [
  { key: "CASH", label: "Cash", Icon: Banknote },
  { key: "UPI", label: "UPI", Icon: Smartphone },
  { key: "DEBIT_CARD", label: "Card", Icon: CreditCard },
  { key: "BANK_TRANSFER", label: "Bank", Icon: Landmark },
  { key: "CHEQUE", label: "Cheque", Icon: FileText },
  { key: "OTHER", label: "Other", Icon: MoreHorizontal },
];

export default function JewelleryPaymentModal({
  open,
  onClose,
  estimateId,
  partyId,
  customerName,
  customerPhone,
  billAmount,
  alreadyPaid = 0,
  title = "Collect Payment",
  transactionType = "PAYMENT",
  onSuccess,
}: JewelleryPaymentModalProps) {
  const [entries, setEntries] = useState<PaymentEntryDraft[]>([
    {
      paymentMode: "CASH",
      amount: Math.max(0, Math.round((billAmount - alreadyPaid) * 100) / 100),
      referenceNumber: "",
      bankName: "",
      chequeNumber: "",
      notes: "",
    },
  ]);
  const [saving, setSaving] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");

  useEffect(() => {
    if (open) {
      setIdempotencyKey(`jwl-pay-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
      const rem = Math.max(0, Math.round((billAmount - alreadyPaid) * 100) / 100);
      setEntries([
        {
          paymentMode: "CASH",
          amount: rem,
          referenceNumber: "",
          bankName: "",
          chequeNumber: "",
          notes: "",
        },
      ]);
    }
  }, [open, billAmount, alreadyPaid]);

  if (!open || typeof document === "undefined") return null;

  const newPaymentTotal = entries.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalReceived = alreadyPaid + newPaymentTotal;
  const remainingDue = Math.max(0, Math.round((billAmount - totalReceived) * 100) / 100);
  const statusLabel =
    transactionType === "ADVANCE"
      ? "ADVANCE"
      : billAmount <= 0
      ? "NO PAYMENT REQUIRED"
      : remainingDue <= 0.5
      ? "PAID"
      : totalReceived > 0
      ? "PARTIALLY PAID"
      : "UNPAID";

  const addRow = () => {
    setEntries((prev) => [
      ...prev,
      {
        paymentMode: "UPI",
        amount: remainingDue,
        referenceNumber: "",
        bankName: "",
        chequeNumber: "",
        notes: "",
      },
    ]);
  };

  const updateRow = (idx: number, patch: Partial<PaymentEntryDraft>) => {
    setEntries((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const removeRow = (idx: number) => {
    if (entries.length === 1) return;
    setEntries((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    const valid = entries.filter((e) => Number(e.amount) > 0);
    if (valid.length === 0) {
      toast.error("Please enter a valid payment amount");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/jewellery/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          estimateId,
          partyId,
          customerName,
          customerPhone,
          transactionType,
          payments: valid,
          markAsFinalBill: transactionType === "PAYMENT",
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save payment");
      toast.success("Payment saved successfully");
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        const bc = new BroadcastChannel("kravy-jewellery-sync");
        bc.postMessage("refresh");
        bc.close();
      }
      onSuccess?.(data);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save payment");
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-[1px] flex items-end sm:items-start sm:pt-[8vh] justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full sm:max-w-lg max-h-[90dvh] sm:max-h-[84vh] flex flex-col shadow-2xl overflow-hidden animate-in slide-in-from-bottom sm:fade-in sm:zoom-in-95 duration-200">
        <div className="pt-2.5 pb-1 sm:hidden shrink-0">
          <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-3 sm:pt-5 pb-3 border-b border-slate-100 shrink-0">
          <div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
              <Wallet size={18} className="text-emerald-600" />
              {title}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{customerName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
          >
            <X size={16} />
          </button>
        </div>

        {/* Summary Banner */}
        {transactionType !== "ADVANCE" && (
          <div className="px-5 py-3 bg-slate-900 text-white grid grid-cols-3 gap-2 text-center shrink-0">
            <div>
              <div className="text-[10px] uppercase text-slate-400 font-bold">Final Bill</div>
              <div className="text-sm font-black tabular-nums">₹{billAmount.toFixed(2)}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-emerald-300 font-bold">Received</div>
              <div className="text-sm font-black tabular-nums text-emerald-300">₹{totalReceived.toFixed(2)}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-amber-300 font-bold">Remaining Due</div>
              <div className="text-sm font-black tabular-nums text-amber-300">₹{remainingDue.toFixed(2)}</div>
            </div>
          </div>
        )}

        {/* Payment Rows */}
        <div className="p-5 space-y-3 overflow-y-auto">
          {entries.map((row, idx) => (
            <div key={idx} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-slate-600">
                  Payment #{idx + 1}
                </span>
                {entries.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeRow(idx)}
                    className="text-rose-600 hover:bg-rose-50 p-1 rounded-lg"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1.5">Select Payment Mode</label>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {MODE_CARDS.map(({ key, label, Icon }) => {
                      const active = row.paymentMode === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => updateRow(idx, { paymentMode: key })}
                          className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border text-[11px] font-bold transition-all ${
                            active
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          <Icon size={15} />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={row.amount}
                    onChange={(e) => updateRow(idx, { amount: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-base font-black text-slate-900"
                  />
                </div>
              </div>

              {(row.paymentMode === "UPI" || row.paymentMode === "BANK_TRANSFER" || row.paymentMode === "DEBIT_CARD" || row.paymentMode === "CREDIT_CARD") && (
                <input
                  type="text"
                  placeholder="Transaction / UPI Reference ID (optional)"
                  value={row.referenceNumber}
                  onChange={(e) => updateRow(idx, { referenceNumber: e.target.value })}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs"
                />
              )}

              {row.paymentMode === "CHEQUE" && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Cheque No."
                    value={row.chequeNumber}
                    onChange={(e) => updateRow(idx, { chequeNumber: e.target.value })}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Bank Name"
                    value={row.bankName}
                    onChange={(e) => updateRow(idx, { bankName: e.target.value })}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                </div>
              )}
            </div>
          ))}

          <button
            type="button"
            onClick={addRow}
            className="w-full py-2.5 rounded-xl border border-dashed border-indigo-300 text-indigo-700 text-xs font-bold hover:bg-indigo-50 flex items-center justify-center gap-1.5"
          >
            <Plus size={14} /> Add Another Payment Mode (Split Payment)
          </button>

          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-100 text-xs font-bold">
            <span className="text-slate-600">Resulting Status:</span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                statusLabel === "PAID"
                  ? "bg-emerald-100 text-emerald-700"
                  : statusLabel === "PARTIALLY PAID"
                  ? "bg-amber-100 text-amber-800"
                  : statusLabel === "ADVANCE"
                  ? "bg-blue-100 text-blue-700"
                  : "bg-rose-100 text-rose-700"
              }`}
            >
              {statusLabel}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-4 border-t border-slate-100 bg-white flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-none h-11 sm:h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSubmit}
            className="flex-1 sm:flex-none h-11 sm:h-10 px-5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-60 flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 size={14} /> {saving ? "Saving..." : "Save Payment"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
