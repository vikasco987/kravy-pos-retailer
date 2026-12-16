"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { toast } from "sonner";
import {
  X,
  Eye,
  Download,
  Printer,
  Bluetooth,
  Edit3,
  History,
  Clock,
  Ban,
  Check,
  ExternalLink,
} from "lucide-react";
import JewelleryPrintTemplate from "./JewelleryPrintTemplate";
import { generateJewelleryA4Pdf } from "@/lib/jewellery/pdf-generator";
import { printJewelleryBluetooth } from "@/lib/jewellery/bluetooth-print";
import { ensurePrinterConnected, isPrinterConnected } from "@/lib/web-bluetooth";

type DrawerTab = "OVERVIEW" | "ITEMS" | "EXCHANGE" | "EDIT_HISTORY" | "TIMELINE";

interface Props {
  estimate: any;
  shopName: string;
  shopAddress?: string | null;
  shopPhone?: string | null;
  onClose: () => void;
  onUpdated: () => void;
}

export default function JewelleryInvoiceDetailsDrawer({
  estimate,
  shopName,
  shopAddress,
  shopPhone,
  onClose,
  onUpdated,
}: Props) {
  const [tab, setTab] = useState<DrawerTab>("OVERVIEW");
  const [showPreview, setShowPreview] = useState(false);
  const [previewPaper, setPreviewPaper] = useState<"A4" | "80mm">("A4");
  const [isEditing, setIsEditing] = useState(false);
  const [editNotes, setEditNotes] = useState(estimate?.notes || "");
  const [editPaid, setEditPaid] = useState(String(estimate.paidAmount || 0));
  const [billPayments, setBillPayments] = useState<any[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(false);

  useEffect(() => {
    if (!estimate?.id) return;
    setLoadingPayments(true);
    fetch(`/api/jewellery/payments?estimateId=${encodeURIComponent(estimate.id)}`)
      .then((r) => r.json())
      .then((d) => setBillPayments((d.transactions || []).slice().reverse()))
      .catch(() => setBillPayments([]))
      .finally(() => setLoadingPayments(false));
  }, [estimate?.id]);
  const [editReason, setEditReason] = useState("");
  const [saving, setSaving] = useState(false);

  const totalExchange = Number(estimate.totalExchangeValue || 0);
  const netPayable = Number(
    estimate.netPayableAmount ?? Math.max(0, (estimate.finalAmount || 0) - totalExchange)
  );
  const paid = Number(estimate.paidAmount || 0);
  const remainingDue = Math.max(0, netPayable - paid);

  const handleDownloadPdf = () => {
    generateJewelleryA4Pdf({
      shopName,
      shopAddress,
      shopPhone,
      estimate: {
        ...estimate,
        totalExchangeValue: totalExchange,
        netPayableAmount: netPayable,
      },
    });
    toast.success(`Downloaded ${estimate.billNumber}.pdf`);
  };

  const handlePrint = (paper: "A4" | "80mm") => {
    setPreviewPaper(paper);
    setShowPreview(true);
    setTimeout(() => window.print(), 150);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editReason.trim()) {
      toast.error("Please enter a reason for this edit");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/jewellery/estimates/${estimate.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: `${editNotes}${editReason ? ` [Edited: ${editReason}]` : ""}`.trim(),
          paidAmount: Number(editPaid) || 0,
        }),
      });
      if (res.ok) {
        toast.success("Invoice updated");
        setIsEditing(false);
        onUpdated();
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to update invoice");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  };

  const handleCancelInvoice = async () => {
    const reason = window.prompt("Enter cancellation reason:");
    if (!reason) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/jewellery/estimates/${estimate.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "CANCELLED",
          notes: `${estimate.notes ? `${estimate.notes} | ` : ""}CANCELLED: ${reason}`,
        }),
      });
      if (res.ok) {
        toast.success("Invoice cancelled");
        onUpdated();
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to cancel invoice");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (!estimate) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [estimate]);

  if (!estimate || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] bg-black/50 flex justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full max-w-4xl h-[100dvh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 md:p-5 border-b border-slate-200 flex items-start justify-between gap-3 bg-slate-50 print:hidden">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-black text-slate-900">{estimate.billNumber}</h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-slate-900 text-white">
                {estimate.paymentStatus || estimate.status}
              </span>
              {estimate.status === "CANCELLED" && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-700">
                  CANCELLED
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {estimate.customerName} {estimate.customerPhone ? `· ${estimate.customerPhone}` : ""} ·{" "}
              {new Date(estimate.createdAt).toLocaleString("en-IN")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-slate-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action Bar */}
        <div className="px-4 md:px-5 py-3 border-b border-slate-200 flex flex-wrap items-center gap-2 bg-white print:hidden">
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
              showPreview ? "bg-slate-900 text-white border-slate-900" : "border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Eye className="w-3.5 h-3.5" /> {showPreview ? "Hide Preview" : "Preview Invoice"}
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
          >
            <Download className="w-3.5 h-3.5" /> Download PDF (A4)
          </button>
          <button
            type="button"
            onClick={() => handlePrint("A4")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
          >
            <Printer className="w-3.5 h-3.5" /> Print A4
          </button>
          <button
            type="button"
            onClick={() => handlePrint("80mm")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700"
          >
            <Printer className="w-3.5 h-3.5" /> Print 3 Inch
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                if (!isPrinterConnected("bill")) {
                  const ok = await ensurePrinterConnected(true, "bill");
                  if (!ok) return;
                }
                await printJewelleryBluetooth({
                  shopName: shopName || "Jewellery Store",
                  shopAddress: shopAddress || "",
                  shopPhone: shopPhone || "",
                  paperWidth: "80mm",
                  isFinalBill: Boolean(estimate.isFinalBill),
                  billNumber: estimate.billNumber,
                  createdAt: estimate.createdAt,
                  customerName: estimate.customerName || "Walk-in Customer",
                  customerPhone: estimate.customerPhone,
                  goldRate: Number(estimate.goldRate || 0),
                  goldRateUnit: estimate.goldRateUnit || "PER_10G",
                  silverRate: Number(estimate.silverRate || 0),
                  silverRateUnit: estimate.silverRateUnit || "PER_KG",
                  totalGoldFine: Number(estimate.totalGoldFine || 0),
                  totalSilverFine: Number(estimate.totalSilverFine || 0),
                  totalMetalValue: Number(estimate.totalMetalValue || 0),
                  totalLabour: Number(estimate.totalLabour || 0),
                  grossTotal: Number(estimate.grossTotal || estimate.finalAmount || 0),
                  totalExchangeValue: Number(estimate.totalExchangeValue || 0),
                  netPayableAmount: Number(estimate.netPayableAmount || estimate.finalAmount || 0),
                  items: estimate.items || [],
                  oldGoldBalance: Number(estimate.oldGoldBalance || 0),
                  oldSilverBalance: Number(estimate.oldSilverBalance || 0),
                  oldCashBalance: Number(estimate.oldCashBalance || 0),
                  jamaGoldWeight: Number(estimate.jamaGoldWeight || 0),
                  jamaSilverWeight: Number(estimate.jamaSilverWeight || 0),
                  cashJama: Number(estimate.cashJama || 0),
                  bakiGold: Number(estimate.bakiGold || 0),
                  bakiSilver: Number(estimate.bakiSilver || 0),
                  bakiCash: Number(estimate.bakiCash || 0),
                  paidAmount: Number(estimate.paidAmount || 0),
                  remainingDue: Number(estimate.remainingDue || 0),
                  paymentStatus: estimate.paymentStatus,
                });
                toast.success("3-Inch Bluetooth bill printed!");
              } catch (err: any) {
                toast.error(err?.message || "Bluetooth print failed");
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
          >
            <Bluetooth className="w-3.5 h-3.5" /> Print 3 Inch (BT)
          </button>
          {estimate.status !== "CANCELLED" && (
            <>
              <button
                type="button"
                onClick={() => setIsEditing((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit Invoice
              </button>
              <button
                type="button"
                onClick={handleCancelInvoice}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 text-xs font-bold text-rose-600 hover:bg-rose-50"
              >
                <Ban className="w-3.5 h-3.5" /> Cancel
              </button>
            </>
          )}
          <Link
            href="/dashboard/jewellery/ledger"
            className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
          >
            Customer 360° <ExternalLink className="w-3 h-3" />
          </Link>
        </div>

        {/* Tabs */}
        {!showPreview && (
          <div className="px-4 md:px-5 pt-3 border-b border-slate-200 flex items-center gap-2 overflow-x-auto print:hidden">
            {(
              [
                { id: "OVERVIEW", label: "Overview" },
                { id: "ITEMS", label: `Items (${estimate.items?.length || 0})` },
                { id: "EXCHANGE", label: `Exchange (${estimate.exchangeItems?.length || 0})` },
                { id: "EDIT_HISTORY", label: "Edit History" },
                { id: "TIMELINE", label: "Timeline" },
              ] as { id: DrawerTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-2 text-xs font-bold border-b-2 whitespace-nowrap transition ${
                  tab === t.id
                    ? "border-slate-900 text-slate-900"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 md:p-5 space-y-5">
          {isEditing && (
            <form
              onSubmit={handleSaveEdit}
              className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3 print:hidden"
            >
              <div className="text-xs font-black uppercase text-amber-800">Edit Invoice &amp; Payment</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Paid Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editPaid}
                    onChange={(e) => setEditPaid(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Reason for Edit *</label>
                  <input
                    type="text"
                    required
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    placeholder="e.g., Received partial cash payment"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Notes</label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1 px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
                >
                  <Check className="w-3.5 h-3.5" /> {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          )}

          {showPreview ? (
            <div className="flex justify-center">
              <JewelleryPrintTemplate
                shopName={shopName}
                shopAddress={shopAddress || undefined}
                shopPhone={shopPhone || undefined}
                paperSize={previewPaper}
                estimate={{
                  ...estimate,
                  totalExchangeValue: totalExchange,
                  netPayableAmount: netPayable,
                }}
              />
            </div>
          ) : tab === "OVERVIEW" ? (() => {
            const gRate =
              estimate.goldRateUnit === "PER_10G"
                ? Number(estimate.goldRate || 0) / 10
                : estimate.goldRateUnit === "PER_KG"
                ? Number(estimate.goldRate || 0) / 1000
                : Number(estimate.goldRate || 0);
            const sRate =
              estimate.silverRateUnit === "PER_10G"
                ? Number(estimate.silverRate || 0) / 10
                : estimate.silverRateUnit === "PER_KG"
                ? Number(estimate.silverRate || 0) / 1000
                : Number(estimate.silverRate || 0);
            const grossBillTotal =
              Number(estimate.totalGoldFine || 0) * gRate +
              Number(estimate.totalSilverFine || 0) * sRate +
              Number(estimate.totalLabour || 0);
            const invoiceTotalDisp = grossBillTotal > 0 ? grossBillTotal : Number(estimate.finalAmount || 0);
            const remDueDisp = Math.max(0, invoiceTotalDisp - totalExchange - paid);
            return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Invoice Total</div>
                  <div className="text-base font-black text-slate-900">₹{invoiceTotalDisp.toFixed(2)}</div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[10px] font-bold uppercase text-emerald-700">Exchange Credit</div>
                  <div className="text-base font-black text-emerald-700">-₹{totalExchange.toFixed(2)}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Amount Paid</div>
                  <div className="text-base font-black text-slate-900">₹{paid.toFixed(2)}</div>
                </div>
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                  <div className="text-[10px] font-bold uppercase text-rose-700">Remaining Due</div>
                  <div className="text-base font-black text-rose-700">₹{remDueDisp.toFixed(2)}</div>
                </div>
              </div>

              {(() => {
                const goldRatePerG =
                  estimate.goldRateUnit === "PER_10G"
                    ? Number(estimate.goldRate || 0) / 10
                    : estimate.goldRateUnit === "PER_KG"
                    ? Number(estimate.goldRate || 0) / 1000
                    : Number(estimate.goldRate || 0);
                const silverRatePerG =
                  estimate.silverRateUnit === "PER_10G"
                    ? Number(estimate.silverRate || 0) / 10
                    : estimate.silverRateUnit === "PER_KG"
                    ? Number(estimate.silverRate || 0) / 1000
                    : Number(estimate.silverRate || 0);
                const goldFine = Number(estimate.totalGoldFine || 0);
                const silverFine = Number(estimate.totalSilverFine || 0);
                const bakiGold = Number(estimate.bakiGold || 0);
                const bakiSilver = Number(estimate.bakiSilver || 0);
                const goldSoldVal = goldFine * goldRatePerG;
                const silverSoldVal = silverFine * silverRatePerG;
                const goldBakiVal = bakiGold * goldRatePerG;
                const silverBakiVal = bakiSilver * silverRatePerG;
                const totalMetalVal = goldSoldVal + silverSoldVal;
                const totalLabour = Number(estimate.totalLabour || 0);
                const grossBill = totalMetalVal + totalLabour;
                return (
                  <div className="border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
                    <div className="font-black uppercase text-slate-700">Metal &amp; Baki Summary</div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Gold Fine Sold / Value</span>
                      <span className="font-bold">{goldFine.toFixed(3)} g / ₹{goldSoldVal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Gold Baki / Value</span>
                      <span className="font-bold text-amber-700">{bakiGold.toFixed(3)} g / ₹{goldBakiVal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Silver Fine Sold / Value</span>
                      <span className="font-bold">{silverFine.toFixed(3)} g / ₹{silverSoldVal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Silver Baki / Value</span>
                      <span className="font-bold">{bakiSilver.toFixed(3)} g / ₹{silverBakiVal.toFixed(2)}</span>
                    </div>
                    <div className="border-t border-slate-100 pt-2 space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Total Metal Value</span>
                        <span className="font-bold">₹{totalMetalVal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Total Labour / Making</span>
                        <span className="font-bold">₹{totalLabour.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between font-black text-slate-900">
                        <span>Gross Bill Amount</span>
                        <span>₹{grossBill.toFixed(2)}</span>
                      </div>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-slate-100">
                      <span className="text-slate-500">Snapshot Rates</span>
                      <span className="font-bold">Gold: ₹{estimate.goldRate} ({estimate.goldRateUnit}) · Silver: ₹{estimate.silverRate} ({estimate.silverRateUnit})</span>
                    </div>
                    {estimate.notes && (
                      <div className="pt-2 border-t border-slate-100">
                        <span className="text-slate-500 block">Notes:</span>
                        <span className="text-slate-800">{estimate.notes}</span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Complete Bill & Payment History Timeline */}
              <div className="border border-slate-200 rounded-2xl p-4 space-y-2.5 text-xs">
                <div className="font-black text-slate-700 uppercase tracking-wider text-[11px]">
                  Bill &amp; Payment History
                </div>
                <div className="space-y-2 border-l-2 border-slate-200 pl-3 ml-1">
                  <div className="rounded-xl bg-blue-50/60 border border-blue-200 p-2.5">
                    <div className="flex justify-between font-bold text-slate-900">
                      <span>Bill Created</span>
                      <span>₹{Math.max(0, invoiceTotalDisp - totalExchange).toFixed(2)}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {new Date(estimate.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} • {new Date(estimate.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                  {loadingPayments ? (
                    <div className="text-slate-400 py-1">Loading payment history...</div>
                  ) : billPayments.length === 0 ? (
                    <div className="text-slate-400 py-1">
                      {estimate.paymentStatus === "PAID"
                        ? "Marked Paid (no separate installment records)"
                        : "No payments recorded against this bill yet."}
                    </div>
                  ) : (
                    billPayments.map((p: any, idx: number) => (
                      <div key={p.id || idx} className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-2.5 space-y-0.5">
                        <div className="flex justify-between font-bold text-slate-900">
                          <span>Payment #{idx + 1} · {p.paymentMode}</span>
                          <span className="text-emerald-700">+₹{Number(p.amount || 0).toFixed(2)}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {new Date(p.transactionDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} • {new Date(p.transactionDate).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} · {p.receiptNumber}
                          {p.referenceNumber ? ` · Ref: ${p.referenceNumber}` : ""}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
            );
          })() : tab === "ITEMS" ? (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-left">
                  <th className="py-2">Item</th>
                  <th className="py-2 text-right">Gross</th>
                  <th className="py-2 text-right">Less</th>
                  <th className="py-2 text-right">Net</th>
                  <th className="py-2 text-right">Tunch</th>
                  <th className="py-2 text-right">Fine</th>
                  <th className="py-2 text-right">Labour</th>
                  <th className="py-2 text-right">Amt</th>
                </tr>
              </thead>
              <tbody>
                {(estimate.items || []).map((it: any, i: number) => (
                  <tr key={i} className="border-b border-slate-100">
                    <td className="py-2 font-bold">{it.itemName} ({it.metalType})</td>
                    <td className="py-2 text-right">{Number(it.grossWeight).toFixed(3)}</td>
                    <td className="py-2 text-right">{Number(it.lessWeight).toFixed(3)}</td>
                    <td className="py-2 text-right">{Number(it.netWeight).toFixed(3)}</td>
                    <td className="py-2 text-right">{it.tunch}%</td>
                    <td className="py-2 text-right font-bold">{Number(it.fineWeight).toFixed(3)}</td>
                    <td className="py-2 text-right">₹{Number(it.labourAmount).toFixed(2)}</td>
                    <td className="py-2 text-right font-bold">₹{Number(it.itemAmount).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : tab === "EXCHANGE" ? (
            (estimate.exchangeItems || []).length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">No old gold/silver exchange items on this invoice.</div>
            ) : (
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 text-left">
                    <th className="py-2">Item</th>
                    <th className="py-2">Metal</th>
                    <th className="py-2 text-right">Net(g)</th>
                    <th className="py-2 text-right">Tunch</th>
                    <th className="py-2 text-right">Fine(g)</th>
                    <th className="py-2 text-right">Rate</th>
                    <th className="py-2 text-right">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {estimate.exchangeItems.map((ex: any, i: number) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="py-2 font-bold">{ex.itemName}</td>
                      <td className="py-2">{ex.metalType}</td>
                      <td className="py-2 text-right">{Number(ex.netWeight).toFixed(3)}</td>
                      <td className="py-2 text-right">{ex.tunch}%</td>
                      <td className="py-2 text-right font-bold">{Number(ex.fineWeight).toFixed(3)}</td>
                      <td className="py-2 text-right">₹{ex.rate} ({ex.rateUnit})</td>
                      <td className="py-2 text-right font-bold text-emerald-700">-₹{Number(ex.exchangeValue).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : tab === "EDIT_HISTORY" ? (
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-start gap-2.5">
                <History className="w-4 h-4 text-slate-500 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">Version 1 — Original Snapshot</div>
                  <div className="text-slate-500">
                    Created: {new Date(estimate.createdAt).toLocaleString("en-IN")} · Last Updated:{" "}
                    {new Date(estimate.updatedAt).toLocaleString("en-IN")}
                  </div>
                  {estimate.notes && <div className="text-slate-700 mt-1">Audit Notes: {estimate.notes}</div>}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl border border-slate-200 flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-slate-500 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">Invoice Created ({estimate.billNumber})</div>
                  <div className="text-slate-500">{new Date(estimate.createdAt).toLocaleString("en-IN")}</div>
                </div>
              </div>
              {(estimate.exchangeItems || []).length > 0 && (
                <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-emerald-600 mt-0.5" />
                  <div>
                    <div className="font-bold text-emerald-900">
                      Exchange Metal Received ({estimate.exchangeItems.length} item(s))
                    </div>
                    <div className="text-emerald-700">Credit Applied: -₹{totalExchange.toFixed(2)}</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
