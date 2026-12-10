"use client";

import React, { useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, X, ShieldAlert, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import type { DeleteRecordType } from "@/lib/tenant-delete-rbac";

interface DeleteConfirmationModalProps {
  open: boolean;
  onClose: () => void;
  recordId: string;
  recordType: DeleteRecordType;
  recordName: string;
  financialImpact?: string;
  userRole?: string;
  onSuccess?: (result: any) => void;
}

const PRESET_REASONS = [
  "Entered by mistake",
  "Customer cancelled order",
  "Duplicate entry",
  "Wrong weight or rate",
  "Test / dummy record",
];

export default function DeleteConfirmationModal({
  open,
  onClose,
  recordId,
  recordType,
  recordName,
  financialImpact,
  userRole = "OWNER",
  onSuccess,
}: DeleteConfirmationModalProps) {
  const [reason, setReason] = useState(PRESET_REASONS[0]);
  const [customReason, setCustomReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!open || typeof document === "undefined") return null;

  const isFinalBill = recordType === "FINAL_BILL";
  const finalReason = reason === "OTHER" ? customReason.trim() : reason;

  const handleConfirm = async () => {
    if (!finalReason) {
      toast.error("Please provide a reason");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/settings/deleted-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operation: "EXECUTE_DELETE",
          recordId,
          recordType,
          recordName,
          reason: finalReason,
          userRole,
          financialImpact: financialImpact ? { summary: financialImpact } : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Action not permitted");
        return;
      }
      if (data.pendingApproval) {
        toast.success("Cancellation request sent to Manager/Owner for approval");
      } else {
        toast.success(isFinalBill ? "Bill cancelled & logged" : "Record moved to Recovery Center");
      }
      onSuccess?.(data);
      onClose();
    } catch {
      toast.error("Network error");
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[10002] bg-black/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full sm:max-w-md max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden animate-in slide-in-from-bottom sm:zoom-in-95 duration-200">
        <div className="pt-2.5 pb-1 sm:hidden shrink-0">
          <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto" />
        </div>

        <div className="flex items-start justify-between gap-3 px-5 pt-3 sm:pt-5 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle size={18} />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900">
                {isFinalBill ? "Cancel / Void Final Bill" : "Confirm Delete / Archive"}
              </h3>
              <p className="text-xs text-slate-500">{recordName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          {financialImpact && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2 text-amber-900">
              <ShieldAlert size={16} className="shrink-0 mt-0.5 text-amber-600" />
              <div>
                <div className="font-black uppercase text-[10px] tracking-wider">Financial Impact</div>
                <div className="mt-0.5 font-medium">{financialImpact}</div>
              </div>
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 mb-1.5">Select Reason *</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold text-slate-800"
            >
              {PRESET_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
              <option value="OTHER">Other (Specify below)</option>
            </select>
          </div>

          {reason === "OTHER" && (
            <div>
              <label className="block font-bold text-slate-700 mb-1">Custom Reason *</label>
              <input
                type="text"
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Enter reason..."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              />
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 bg-white flex items-center justify-end gap-2 shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirm}
            className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5 disabled:opacity-60"
          >
            <CheckCircle2 size={14} />
            {submitting ? "Processing..." : isFinalBill ? "Confirm Cancel" : "Confirm Delete"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
