"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Banknote,
  Smartphone,
  CreditCard,
  Landmark,
  FileText,
  MoreHorizontal,
  Clock,
  Split,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  Edit3,
} from "lucide-react";
import { toast } from "sonner";
import type { PaymentEntryDraft } from "./JewelleryPaymentModal";

export type InlinePaymentMode =
  | "CASH"
  | "UPI"
  | "DEBIT_CARD"
  | "BANK_TRANSFER"
  | "CHEQUE"
  | "OTHER"
  | "DUE"
  | "SPLIT";

interface JewelleryInlinePaymentProps {
  payableAmount: number;
  selectedMode: InlinePaymentMode;
  onSelectMode: (mode: InlinePaymentMode) => void;
  receivedAmount: number;
  onChangeReceivedAmount: (amount: number) => void;
  splitEntries: PaymentEntryDraft[];
  onChangeSplitEntries: (entries: PaymentEntryDraft[]) => void;
}

const SINGLE_MODES: { key: InlinePaymentMode; label: string; Icon: any }[] = [
  { key: "CASH", label: "Cash", Icon: Banknote },
  { key: "UPI", label: "UPI", Icon: Smartphone },
  { key: "DEBIT_CARD", label: "Card", Icon: CreditCard },
  { key: "BANK_TRANSFER", label: "Bank", Icon: Landmark },
  { key: "CHEQUE", label: "Cheque", Icon: FileText },
  { key: "OTHER", label: "Other", Icon: MoreHorizontal },
];

const SPLIT_MODE_OPTIONS: { key: PaymentEntryDraft["paymentMode"]; label: string; Icon: any }[] = [
  { key: "CASH", label: "Cash", Icon: Banknote },
  { key: "UPI", label: "UPI", Icon: Smartphone },
  { key: "DEBIT_CARD", label: "Card", Icon: CreditCard },
  { key: "BANK_TRANSFER", label: "Bank", Icon: Landmark },
  { key: "CHEQUE", label: "Cheque", Icon: FileText },
  { key: "OTHER", label: "Other", Icon: MoreHorizontal },
];

export default function JewelleryInlinePayment({
  payableAmount,
  selectedMode,
  onSelectMode,
  receivedAmount,
  onChangeReceivedAmount,
  splitEntries,
  onChangeSplitEntries,
}: JewelleryInlinePaymentProps) {
  const [showSplitSheet, setShowSplitSheet] = useState(false);
  const [draftEntries, setDraftEntries] = useState<PaymentEntryDraft[]>([]);

  const safePayable = Math.max(0, Math.round(payableAmount * 100) / 100);

  const effectiveReceived =
    selectedMode === "DUE"
      ? 0
      : selectedMode === "SPLIT"
      ? splitEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0)
      : Math.max(0, Number(receivedAmount) || 0);

  const remainingDue = Math.max(0, Math.round((safePayable - effectiveReceived) * 100) / 100);
  const statusLabel =
    safePayable <= 0
      ? "PAID"
      : remainingDue <= 0.5
      ? "PAID"
      : effectiveReceived > 0
      ? "PARTIAL"
      : "UNPAID";

  const statusColor =
    statusLabel === "PAID"
      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
      : statusLabel === "PARTIAL"
      ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
      : "bg-rose-500/20 text-rose-300 border-rose-500/30";

  const openSplitModal = () => {
    onSelectMode("SPLIT");
    if (splitEntries.length > 0) {
      setDraftEntries(splitEntries.map((e) => ({ ...e })));
    } else {
      setDraftEntries([
        {
          paymentMode: "CASH",
          amount: safePayable,
          referenceNumber: "",
          bankName: "",
          chequeNumber: "",
          notes: "",
        },
      ]);
    }
    setShowSplitSheet(true);
  };

  useEffect(() => {
    if (selectedMode !== "DUE" && selectedMode !== "SPLIT") {
      // Keep receivedAmount synced if it was full payable and payable changed
      if (receivedAmount > safePayable && safePayable > 0) {
        onChangeReceivedAmount(safePayable);
      }
    }
  }, [safePayable]);

  const draftTotal = draftEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const draftRemaining = Math.max(0, Math.round((safePayable - draftTotal) * 100) / 100);

  const handleConfirmSplit = () => {
    const valid = draftEntries.filter((e) => Number(e.amount) > 0);
    if (valid.length === 0) {
      toast.error("Enter at least one valid payment amount");
      return;
    }
    if (draftEntries.some((e) => Number(e.amount) < 0)) {
      toast.error("Payment amounts cannot be negative");
      return;
    }
    const modes = valid.map((e) => e.paymentMode);
    if (new Set(modes).size !== modes.length) {
      toast.error("Duplicate payment modes are not allowed in split payment");
      return;
    }
    if (draftTotal > safePayable + 0.5) {
      toast.error(`Total split (₹${draftTotal.toLocaleString("en-IN")}) cannot exceed Final Bill (₹${safePayable.toLocaleString("en-IN")})`);
      return;
    }
    onChangeSplitEntries(valid);
    setShowSplitSheet(false);
  };

  const addDraftRow = () => {
    const used = new Set(draftEntries.map((e) => e.paymentMode));
    const nextMode = SPLIT_MODE_OPTIONS.find((m) => !used.has(m.key))?.key || "UPI";
    setDraftEntries((prev) => [
      ...prev,
      {
        paymentMode: nextMode,
        amount: draftRemaining,
        referenceNumber: "",
        bankName: "",
        chequeNumber: "",
        notes: "",
      },
    ]);
  };

  return (
    <div className="mt-4 pt-4 border-t border-slate-800 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
          Payment Mode
        </span>
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${statusColor}`}>
          {statusLabel}
        </span>
      </div>

      {/* Payment Mode Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {SINGLE_MODES.map(({ key, label, Icon }) => {
          const active = selectedMode === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                onSelectMode(key);
                onChangeReceivedAmount(safePayable);
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs font-bold transition-all ${
                active
                  ? "bg-emerald-600 text-white border-emerald-500 shadow-sm"
                  : "bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-800"
              }`}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => {
            onSelectMode("DUE");
            onChangeReceivedAmount(0);
          }}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs font-bold transition-all ${
            selectedMode === "DUE"
              ? "bg-rose-600 text-white border-rose-500 shadow-sm"
              : "bg-slate-800/80 text-rose-300 border-slate-700 hover:bg-slate-800"
          }`}
        >
          <Clock size={14} />
          <span>Due</span>
        </button>

        <button
          type="button"
          onClick={openSplitModal}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs font-bold transition-all ${
            selectedMode === "SPLIT"
              ? "bg-indigo-600 text-white border-indigo-500 shadow-sm"
              : "bg-slate-800/80 text-indigo-300 border-slate-700 hover:bg-slate-800"
          }`}
        >
          <Split size={14} />
          <span>Split</span>
        </button>
      </div>

      {/* Received Amount Input (for single modes) */}
      {selectedMode !== "DUE" && selectedMode !== "SPLIT" && (
        <div className="bg-slate-800/70 border border-slate-700 rounded-xl p-2.5 flex items-center justify-between gap-3">
          <label className="text-xs font-bold text-slate-300 shrink-0">
            Received (₹)
          </label>
          <input
            type="number"
            min={0}
            step="any"
            value={receivedAmount === 0 ? "" : receivedAmount}
            placeholder="0"
            onChange={(e) => {
              const val = Math.max(0, Number(e.target.value) || 0);
              onChangeReceivedAmount(val);
            }}
            className="w-32 sm:w-36 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-600 text-right text-sm font-black text-white focus:outline-none focus:border-emerald-500"
          />
        </div>
      )}

      {/* Split Summary (when Split is selected) */}
      {selectedMode === "SPLIT" && (
        <div className="bg-indigo-950/50 border border-indigo-500/30 rounded-xl p-2.5 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-indigo-300 uppercase">
              Split Breakdown
            </span>
            <button
              type="button"
              onClick={openSplitModal}
              className="text-[11px] font-bold text-indigo-300 hover:text-white flex items-center gap-1"
            >
              <Edit3 size={12} /> Edit Split
            </button>
          </div>
          {splitEntries.length === 0 ? (
            <p className="text-xs text-slate-400">No split rows configured.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {splitEntries.map((e, i) => (
                <span
                  key={i}
                  className="px-2 py-0.5 rounded-lg bg-indigo-900/60 border border-indigo-700/50 text-[11px] font-bold text-indigo-100"
                >
                  {e.paymentMode}: ₹{Number(e.amount).toLocaleString("en-IN")}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Live Payment Summary */}
      <div className="bg-slate-800/60 border border-slate-700/80 rounded-xl p-2.5 grid grid-cols-3 gap-2 text-center">
        <div>
          <div className="text-[10px] uppercase text-slate-400 font-bold">Final Bill</div>
          <div className="text-xs sm:text-sm font-black text-white">
            ₹{safePayable.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase text-emerald-400 font-bold">Received</div>
          <div className="text-xs sm:text-sm font-black text-emerald-400">
            ₹{effectiveReceived.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase text-amber-400 font-bold">Remaining Due</div>
          <div className="text-xs sm:text-sm font-black text-amber-400">
            ₹{remainingDue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
      </div>

      {/* Split Payment Bottom Sheet / Modal */}
      {showSplitSheet &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[10002] bg-black/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowSplitSheet(false);
            }}
          >
            <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full sm:max-w-lg max-h-[90dvh] sm:max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in slide-in-from-bottom sm:fade-in sm:zoom-in-95 duration-200">
              <div className="pt-2.5 pb-1 sm:hidden shrink-0">
                <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto" />
              </div>

              <div className="flex items-center justify-between px-5 pt-3 sm:pt-4 pb-3 border-b border-slate-100 shrink-0">
                <div>
                  <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                    <Split size={18} className="text-indigo-600" />
                    Split Payment
                  </h3>
                  <p className="text-xs text-slate-500">
                    Divide ₹{safePayable.toLocaleString("en-IN")} across multiple modes
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSplitSheet(false)}
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="px-5 py-2.5 bg-slate-900 text-white grid grid-cols-3 gap-2 text-center shrink-0">
                <div>
                  <div className="text-[10px] uppercase text-slate-400 font-bold">Final Bill</div>
                  <div className="text-sm font-black">₹{safePayable.toLocaleString("en-IN")}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-emerald-400 font-bold">Total Received</div>
                  <div className="text-sm font-black text-emerald-400">₹{draftTotal.toLocaleString("en-IN")}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-amber-400 font-bold">Remaining Due</div>
                  <div className="text-sm font-black text-amber-400">₹{draftRemaining.toLocaleString("en-IN")}</div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                {draftEntries.map((entry, idx) => (
                  <div key={idx} className="border border-slate-200 rounded-2xl p-3 space-y-2.5 bg-slate-50/70">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase text-slate-500">
                        Payment #{idx + 1}
                      </span>
                      {draftEntries.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setDraftEntries((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-rose-500 hover:text-rose-700 p-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                      {SPLIT_MODE_OPTIONS.map(({ key, label, Icon }) => {
                        const active = entry.paymentMode === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() =>
                              setDraftEntries((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, paymentMode: key } : r))
                              )
                            }
                            className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border text-[11px] font-bold transition ${
                              active
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <Icon size={14} />
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        Amount (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={entry.amount || ""}
                        placeholder="0"
                        onChange={(e) =>
                          setDraftEntries((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, amount: Math.max(0, Number(e.target.value) || 0) } : r
                            )
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-black text-slate-900"
                      />
                    </div>

                    {entry.paymentMode !== "CASH" && (
                      <input
                        type="text"
                        value={entry.referenceNumber}
                        placeholder="Transaction / UPI Reference ID (optional)"
                        onChange={(e) =>
                          setDraftEntries((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, referenceNumber: e.target.value } : r))
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-700"
                      />
                    )}
                  </div>
                ))}

                <button
                  type="button"
                  onClick={addDraftRow}
                  className="w-full py-2.5 rounded-xl border border-dashed border-indigo-300 text-indigo-700 text-xs font-bold hover:bg-indigo-50 flex items-center justify-center gap-1.5"
                >
                  <Plus size={14} /> Add Another Payment Mode
                </button>
              </div>

              <div className="px-5 py-3.5 border-t border-slate-100 bg-white flex items-center justify-end gap-2 shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  onClick={() => setShowSplitSheet(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSplit}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1.5"
                >
                  <CheckCircle2 size={14} />
                  Confirm Split Payment
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
