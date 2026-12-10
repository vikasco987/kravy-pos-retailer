"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FileText, StickyNote, QrCode, Stamp, Landmark, PenTool, X, CheckCircle2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { loadJewelleryTaxSettings, saveJewelleryTaxSettings } from "@/lib/jewellery/tax-settings";

export interface ReceiptExtraFeatures {
  terms: string;
  notes: string;
  qrType: "UPI" | "MENU" | "NONE";
  qrValue: string;
  watermarkEnabled: boolean;
  watermarkType: "TEXT" | "IMAGE";
  watermarkText: string;
  watermarkPosition: "DIAGONAL" | "CENTER";
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  ifscCode: string;
  branchName: string;
  upiId: string;
  signatureUrl: string;
  sealUrl: string;
}

const DEFAULT_FEATURES: ReceiptExtraFeatures = {
  terms: "",
  notes: "",
  qrType: "UPI",
  qrValue: "",
  watermarkEnabled: false,
  watermarkType: "TEXT",
  watermarkText: "",
  watermarkPosition: "DIAGONAL",
  bankName: "",
  accountHolder: "",
  accountNumber: "",
  ifscCode: "",
  branchName: "",
  upiId: "",
  signatureUrl: "",
  sealUrl: "",
};

const KEY = "kravy_receipt_extra_features_v1";

type FeatureId = "TERMS" | "NOTES" | "QR" | "WATERMARK" | "BANK" | "SIGNATURE";

export default function ReceiptFeatureCards() {
  const [data, setData] = useState<ReceiptExtraFeatures>(DEFAULT_FEATURES);
  const [active, setActive] = useState<FeatureId | null>(null);
  const [draft, setDraft] = useState<ReceiptExtraFeatures>(DEFAULT_FEATURES);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setData({ ...DEFAULT_FEATURES, ...JSON.parse(raw) });
    } catch {}
  }, []);

  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [active]);

  const openFeature = (id: FeatureId) => {
    setDraft({ ...data });
    setActive(id);
  };

  const saveFeature = () => {
    if (active === "BANK" && draft.bankName && !draft.accountNumber) {
      toast.error("Please enter Account Number");
      return;
    }
    setData(draft);
    try {
      localStorage.setItem(KEY, JSON.stringify(draft));
      // Also sync Bank Details to Jewellery Tax Settings
      if (active === "BANK") {
        const tax = loadJewelleryTaxSettings();
        saveJewelleryTaxSettings({
          ...tax,
          bankName: draft.bankName,
          accountNumber: draft.accountNumber,
          ifscCode: draft.ifscCode,
          branchName: draft.branchName,
          upiId: draft.upiId,
        });
      }
    } catch {}
    toast.success("Feature details saved");
    setActive(null);
  };

  const isAdded = (id: FeatureId) => {
    if (id === "TERMS") return Boolean(data.terms.trim());
    if (id === "NOTES") return Boolean(data.notes.trim());
    if (id === "QR") return Boolean(data.qrValue.trim());
    if (id === "WATERMARK") return data.watermarkEnabled && Boolean(data.watermarkText.trim());
    if (id === "BANK") return Boolean(data.bankName.trim() && data.accountNumber.trim());
    if (id === "SIGNATURE") return Boolean(data.signatureUrl || data.sealUrl);
    return false;
  };

  const cards: { id: FeatureId; title: string; desc: string; Icon: any; border: string; btn: string; iconBg: string; isNew?: boolean }[] = [
    { id: "TERMS", title: "Terms & Conditions", desc: "Add invoice terms & rules", Icon: FileText, border: "border-emerald-200", btn: "bg-emerald-600 hover:bg-emerald-700", iconBg: "bg-emerald-50 text-emerald-600" },
    { id: "NOTES", title: "Notes", desc: "Add invoice notes or greetings", Icon: StickyNote, border: "border-blue-200", btn: "bg-blue-600 hover:bg-blue-700", iconBg: "bg-blue-50 text-blue-600" },
    { id: "QR", title: "QR Code", desc: "UPI / Invoice QR code", Icon: QrCode, border: "border-rose-200", btn: "bg-rose-500 hover:bg-rose-600", iconBg: "bg-rose-50 text-rose-600", isNew: true },
    { id: "WATERMARK", title: "Watermark", desc: "Protect with custom watermark", Icon: Stamp, border: "border-purple-200", btn: "bg-purple-600 hover:bg-purple-700", iconBg: "bg-purple-50 text-purple-600", isNew: true },
    { id: "BANK", title: "Bank Details", desc: "Bank A/C, IFSC & UPI details", Icon: Landmark, border: "border-amber-200", btn: "bg-amber-500 hover:bg-amber-600", iconBg: "bg-amber-50 text-amber-600" },
    { id: "SIGNATURE", title: "Signature & Seal", desc: "Digital signature & stamp", Icon: PenTool, border: "border-pink-200", btn: "bg-pink-500 hover:bg-pink-600", iconBg: "bg-pink-50 text-pink-600" },
  ];

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-4 shadow-sm">
      <div>
        <h3 className="text-sm font-black uppercase tracking-wider text-slate-800">
          Receipt &amp; Invoice Extra Features
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Tap any card to add or edit Terms, Notes, QR Code, Watermark, Bank Details, or Signature
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {cards.map(({ id, title, desc, Icon, border, btn, iconBg, isNew }) => {
          const added = isAdded(id);
          return (
            <div
              key={id}
              className={`relative rounded-2xl border ${border} bg-white p-3.5 flex flex-col justify-between gap-3 shadow-sm hover:shadow-md transition-shadow`}
            >
              {isNew && !added && (
                <span className="absolute -top-2 right-2 px-2 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black">
                  + NEW
                </span>
              )}
              {added && (
                <span className="absolute -top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-black flex items-center gap-0.5">
                  <CheckCircle2 size={9} /> Added
                </span>
              )}
              <div className="space-y-2">
                <div className={`w-9 h-9 rounded-xl ${iconBg} flex items-center justify-center`}>
                  <Icon size={18} />
                </div>
                <div>
                  <div className="font-black text-xs text-slate-900 leading-tight">{title}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5 leading-snug">{desc}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openFeature(id)}
                className={`w-full py-2 rounded-xl text-white text-[11px] font-bold ${btn}`}
              >
                {added ? "Edit" : `+ ${title.split(" ")[0]}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Bottom Sheet (Mobile) / Centered Modal (Desktop) */}
      {active && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[130] bg-black/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActive(null);
          }}
        >
          <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full sm:max-w-lg max-h-[88dvh] sm:max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in slide-in-from-bottom sm:zoom-in-95 duration-200">
            <div className="pt-2.5 pb-1 sm:hidden shrink-0">
              <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto" />
            </div>
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
              <h3 className="text-base font-black text-slate-900">
                {cards.find((c) => c.id === active)?.title}
              </h3>
              <button type="button" onClick={() => setActive(null)} className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500">
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-3 overflow-y-auto text-xs">
              {active === "TERMS" && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Terms &amp; Conditions</label>
                  <textarea
                    rows={4}
                    placeholder="Write your invoice terms & conditions..."
                    value={draft.terms}
                    onChange={(e) => setDraft({ ...draft, terms: e.target.value })}
                    className="w-full p-3 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              )}

              {active === "NOTES" && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Invoice Notes / Greeting</label>
                  <textarea
                    rows={4}
                    placeholder="Add any additional notes or comments..."
                    value={draft.notes}
                    onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                    className="w-full p-3 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              )}

              {active === "QR" && (
                <div className="space-y-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">QR Type</label>
                    <select
                      value={draft.qrType}
                      onChange={(e) => setDraft({ ...draft, qrType: e.target.value as any })}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 font-bold bg-white"
                    >
                      <option value="UPI">UPI Payment QR</option>
                      <option value="MENU">Online Menu / Website URL</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {draft.qrType === "UPI" ? "UPI ID" : "Website / Menu URL"}
                    </label>
                    <input
                      type="text"
                      placeholder={draft.qrType === "UPI" ? "e.g. shop@upi" : "https://..."}
                      value={draft.qrValue}
                      onChange={(e) => setDraft({ ...draft, qrValue: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>
              )}

              {active === "WATERMARK" && (
                <div className="space-y-3">
                  <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.watermarkEnabled}
                      onChange={(e) => setDraft({ ...draft, watermarkEnabled: e.target.checked })}
                      className="w-4 h-4 accent-purple-600"
                    />
                    Enable Watermark on Invoice
                  </label>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Watermark Text</label>
                    <input
                      type="text"
                      maxLength={50}
                      placeholder="Enter watermark text..."
                      value={draft.watermarkText}
                      onChange={(e) => setDraft({ ...draft, watermarkText: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-1.5 font-bold">
                      <input
                        type="radio"
                        checked={draft.watermarkPosition === "DIAGONAL"}
                        onChange={() => setDraft({ ...draft, watermarkPosition: "DIAGONAL" })}
                      />
                      Diagonal
                    </label>
                    <label className="flex items-center gap-1.5 font-bold">
                      <input
                        type="radio"
                        checked={draft.watermarkPosition === "CENTER"}
                        onChange={() => setDraft({ ...draft, watermarkPosition: "CENTER" })}
                      />
                      Center
                    </label>
                  </div>
                </div>
              )}

              {active === "BANK" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Bank Name *"
                    value={draft.bankName}
                    onChange={(e) => setDraft({ ...draft, bankName: e.target.value })}
                    className="h-10 px-3 rounded-xl border border-slate-200"
                  />
                  <input
                    type="text"
                    placeholder="Account Holder Name"
                    value={draft.accountHolder}
                    onChange={(e) => setDraft({ ...draft, accountHolder: e.target.value })}
                    className="h-10 px-3 rounded-xl border border-slate-200"
                  />
                  <input
                    type="text"
                    placeholder="Account Number *"
                    value={draft.accountNumber}
                    onChange={(e) => setDraft({ ...draft, accountNumber: e.target.value })}
                    className="h-10 px-3 rounded-xl border border-slate-200 font-mono"
                  />
                  <input
                    type="text"
                    placeholder="IFSC Code"
                    value={draft.ifscCode}
                    onChange={(e) => setDraft({ ...draft, ifscCode: e.target.value.toUpperCase() })}
                    className="h-10 px-3 rounded-xl border border-slate-200 font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Branch Name (Optional)"
                    value={draft.branchName}
                    onChange={(e) => setDraft({ ...draft, branchName: e.target.value })}
                    className="h-10 px-3 rounded-xl border border-slate-200"
                  />
                  <input
                    type="text"
                    placeholder="UPI ID (Optional)"
                    value={draft.upiId}
                    onChange={(e) => setDraft({ ...draft, upiId: e.target.value })}
                    className="h-10 px-3 rounded-xl border border-slate-200 font-mono"
                  />
                </div>
              )}

              {active === "SIGNATURE" && (
                <div className="space-y-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Signature Image URL / Data</label>
                    <input
                      type="text"
                      placeholder="Paste signature image URL..."
                      value={draft.signatureUrl}
                      onChange={(e) => setDraft({ ...draft, signatureUrl: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Company Seal Image URL</label>
                    <input
                      type="text"
                      placeholder="Paste company seal image URL..."
                      value={draft.sealUrl}
                      onChange={(e) => setDraft({ ...draft, sealUrl: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-4 border-t border-slate-100 bg-white flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setActive(null)}
                className="flex-1 sm:flex-none h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveFeature}
                className="flex-1 sm:flex-none h-10 px-5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
              >
                Save Details
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
