"use client";

import React from "react";
import { loadJewelleryTaxSettings, calculateJewelleryGst } from "@/lib/jewellery/tax-settings";
import { loadJewelleryPrintSettings } from "@/lib/jewellery/print-settings";

interface JewelleryPrintProps {
  shopName: string;
  shopPhone?: string;
  shopAddress?: string;
  estimate: {
    billNumber: string;
    createdAt?: string;
    customerName: string;
    customerPhone?: string | null;
    goldRate: number;
    goldRateUnit: string;
    silverRate: number;
    silverRateUnit: string;
    rateSnapshotAt?: string | null;
    openingBalanceDate?: string | null;
    totalGoldFine: number;
    totalSilverFine: number;
    totalLabour: number;
    oldGoldBalance: number;
    oldSilverBalance: number;
    oldCashBalance: number;
    jamaGoldWeight: number;
    jamaSilverWeight: number;
    cashJama: number;
    finalAmount: number;
    bakiGold: number;
    bakiSilver: number;
    bakiCash: number;
    totalExchangeValue?: number;
    netPayableAmount?: number;
    notes?: string | null;
    exchangeItems?: Array<{
      metalType: string;
      itemName: string;
      grossWeight: number;
      lessWeight: number;
      netWeight: number;
      tunch: number;
      fineWeight: number;
      exchangeValue: number;
    }>;
    jamaEntries?: Array<{
      jamaType: string;
      metalType: string;
      itemName?: string | null;
      grossWeight: number;
      lessWeight: number;
      netWeight: number;
      tunch: number;
      fineWeight: number;
    }>;
    items: Array<{
      itemName: string;
      metalType: string;
      grossWeight: number;
      lessWeight: number;
      netWeight: number;
      tunch: number;
      fineWeight: number;
      labourAmount: number;
      labCharge?: number;
      customAmount?: number;
      itemAmount: number;
    }>;
  };
  paperSize?: "58mm" | "80mm" | "A5" | "A4";
}

export default function JewelleryPrintTemplate({
  shopName,
  shopPhone,
  shopAddress,
  estimate,
  paperSize = "A5",
}: JewelleryPrintProps) {
  const dt = estimate.createdAt ? new Date(estimate.createdAt) : new Date();
  const dateStr = dt.toLocaleDateString("en-IN");
  const timeStr = dt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

  const taxSettings = typeof window !== "undefined" ? loadJewelleryTaxSettings() : null;
  const printCfg = typeof window !== "undefined" ? loadJewelleryPrintSettings() : null;
  const gstInfo = taxSettings?.gstEnabled
    ? calculateJewelleryGst(estimate.bakiCash, taxSettings.defaultGstPercent, taxSettings.gstMode)
    : null;

  return (
    <div
      id="jewellery-rough-estimate-print"
      className={`bg-white text-black font-mono mx-auto border border-slate-300 p-4 ${
        paperSize === "58mm"
          ? "max-w-[58mm] text-[10px]"
          : paperSize === "80mm"
          ? "max-w-[80mm] text-[11px]"
          : paperSize === "A4"
          ? "max-w-[210mm] text-xs"
          : "max-w-[148mm] text-xs"
      }`}
    >
      {/* Header */}
      <div className="text-center border-b-2 border-black pb-2 mb-2">
        <div className="text-base font-black uppercase tracking-wide">{shopName}</div>
        {shopAddress && <div className="text-[10px]">{shopAddress}</div>}
        {shopPhone && <div className="text-[10px]">Ph: {shopPhone}</div>}
        <div className="mt-1 font-bold uppercase tracking-widest text-[11px] border-t border-dashed border-black pt-1">
          ROUGH ESTIMATE
        </div>
      </div>

      {/* Bill Meta */}
      <div className="flex justify-between text-[11px] mb-1">
        <span><strong>Bill No:</strong> {estimate.billNumber}</span>
        <span>{dateStr} {timeStr}</span>
      </div>
      <div className="flex justify-between text-[11px] border-b border-black pb-1.5 mb-2">
        <span><strong>M/S:</strong> {estimate.customerName}</span>
        {estimate.customerPhone && !String(estimate.customerPhone).startsWith("NO-MOBILE-") && (
          <span>{estimate.customerPhone}</span>
        )}
      </div>

      {/* Rates */}
      {(printCfg?.showGoldRate !== false || printCfg?.showSilverRate !== false) && (
        <div className="flex justify-between text-[10px] bg-slate-100 px-2 py-1 mb-2 border border-slate-300">
          <span>
            {printCfg?.showGoldRate !== false
              ? `Gold Bhav: ₹${estimate.goldRate} (${estimate.goldRateUnit === "PER_10G" ? "/10g" : "/kg"})`
              : ""}
          </span>
          <span>
            {printCfg?.showSilverRate !== false
              ? `Silver Bhav: ₹${estimate.silverRate} (${estimate.silverRateUnit === "PER_10G" ? "/10g" : "/kg"})`
              : ""}
          </span>
        </div>
      )}

      {/* Items: Stacked receipt layout for 58mm/80mm thermal AND mobile screen preview, 9-column table for sm+ / A4-A5 print */}
      <div className={paperSize === "58mm" || paperSize === "80mm" ? "block border-y border-black py-1 mb-2 space-y-1.5 text-[10px]" : "sm:hidden print:hidden border-y border-black py-1 mb-2 space-y-1.5 text-[10px]"}>
          {estimate.items.map((it, i) => (
            <div key={i} className="border-b border-dashed border-slate-300 pb-1.5 last:border-0 last:pb-0 space-y-0.5">
              <div className="flex justify-between items-baseline gap-2 font-bold">
                <span className="truncate">
                  {i + 1}. {it.itemName?.trim() || "Unnamed Item"} ({it.metalType[0]}) {(it as any).quantity > 1 ? `× ${(it as any).quantity}` : ""}
                </span>
                <span className="shrink-0">₹{((it.itemAmount ?? it.labourAmount) || 0).toFixed(2)}</span>
              </div>
              <div className="flex flex-wrap justify-between gap-x-2 text-[9px] text-slate-700">
                <span>Gross Wt.: {it.grossWeight.toFixed(3)}g</span>
                <span>Less Wt.: {it.lessWeight.toFixed(3)}g</span>
                <span>Net Wt.: {it.netWeight.toFixed(3)}g</span>
              </div>
              <div className="flex justify-between text-[9px] text-slate-700">
                <span>Tunch: {it.tunch}%</span>
                <span className="font-semibold text-black">Fine Wt.: {it.fineWeight.toFixed(3)}g</span>
              </div>
              <div className="flex flex-wrap justify-between gap-x-2 text-[9px] text-slate-700">
                <span>
                  Metal Value: ₹{(it.metalAmount || 0).toFixed(2)}
                  {printCfg?.showMetalRate !== false &&
                    ` (${
                      it.metalType === "GOLD"
                        ? `₹${estimate.goldRate}${estimate.goldRateUnit === "PER_10G" ? "/10g" : "/g"}`
                        : `₹${estimate.silverRate}${estimate.silverRateUnit === "PER_10G" ? "/10g" : "/kg"}`
                    })`}
                </span>
                <span>
                  Labour: ₹{(it.labourAmount || 0).toFixed(2)}
                  {printCfg?.showLabourRate !== false &&
                    ` (${
                      (it as any).labourType === "PER_GRAM"
                        ? `₹${(it as any).labourRate ?? 0}/g`
                        : (it as any).labourType === "PER_10G"
                        ? `₹${(it as any).labourRate ?? 0}/10g`
                        : (it as any).labourType === "PERCENT"
                        ? `${(it as any).labourRate ?? 0}%`
                        : `₹${(it as any).labourRate ?? 0}`
                    })`}
                </span>
              </div>
            </div>
          ))}
      </div>
      {paperSize !== "58mm" && paperSize !== "80mm" && (
        <table className="hidden sm:table print:table w-full table-fixed border-collapse text-[8.5px] sm:text-[9.5px] mb-2">
          <thead>
            <tr className="border-y border-black bg-slate-50 font-bold leading-tight">
              <th className="py-1 px-0.5 text-left w-[20%]">Item</th>
              <th className="py-1 px-0.5 text-right w-[10%]">Gross Wt. (g)</th>
              <th className="py-1 px-0.5 text-right w-[9%]">Less Wt. (g)</th>
              <th className="py-1 px-0.5 text-right w-[10%]">Net Wt. (g)</th>
              <th className="py-1 px-0.5 text-right w-[9%]">Tunch (%)</th>
              <th className="py-1 px-0.5 text-right w-[10%]">Fine Wt. (g)</th>
              {printCfg?.showMetalRate !== false && <th className="py-1 px-0.5 text-right w-[11%]">Metal Rate</th>}
              {printCfg?.showLabourRate !== false && <th className="py-1 px-0.5 text-right w-[10%]">Labour Rate</th>}
              <th className="py-1 px-0.5 text-right w-[11%]">Item Total (₹)</th>
            </tr>
          </thead>
          <tbody>
            {estimate.items.map((it, i) => (
              <tr key={i} className="border-b border-dashed border-slate-300">
                <td className="py-1 px-0.5 font-semibold truncate">
                  {it.itemName?.trim() || "Unnamed Item"} <span className="text-[8px] text-slate-600">({it.metalType[0]}){(it as any).quantity > 1 ? ` ×${(it as any).quantity}` : ""}</span>
                </td>
                <td className="py-1 px-0.5 text-right">{it.grossWeight.toFixed(3)}</td>
                <td className="py-1 px-0.5 text-right">{it.lessWeight.toFixed(3)}</td>
                <td className="py-1 px-0.5 text-right">{it.netWeight.toFixed(3)}</td>
                <td className="py-1 px-0.5 text-right">{it.tunch}%</td>
                <td className="py-1 px-0.5 text-right font-bold">{it.fineWeight.toFixed(3)}</td>
                {printCfg?.showMetalRate !== false && (
                  <td className="py-1 px-0.5 text-right">
                    {it.metalType === "GOLD"
                      ? `₹${estimate.goldRate}${estimate.goldRateUnit === "PER_10G" ? "/10g" : "/g"}`
                      : `₹${estimate.silverRate}${estimate.silverRateUnit === "PER_10G" ? "/10g" : "/kg"}`}
                  </td>
                )}
                {printCfg?.showLabourRate !== false && (
                  <td className="py-1 px-0.5 text-right">
                    {(it as any).labourType === "PER_GRAM"
                      ? `₹${(it as any).labourRate ?? 0}/g`
                      : (it as any).labourType === "PERCENT"
                      ? `${(it as any).labourRate ?? 0}%`
                      : `₹${(it as any).labourRate ?? 0}`}
                  </td>
                )}
                <td className="py-1 px-0.5 text-right font-bold">₹{((it.itemAmount ?? it.labourAmount) || 0).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Multiple Jama Entries Breakdown (Jewar Wapas / Kacha Sona / Jama) */}
      {Array.isArray(estimate.jamaEntries) && estimate.jamaEntries.length > 0 && (
        <div className="mb-2 border border-slate-300 p-1.5 bg-slate-50/70">
          <div className="text-[9px] font-black uppercase mb-1">Jama Details (Jewar Wapas / Kacha Sona)</div>
          <table className="w-full text-[9px] border-collapse">
            <thead>
              <tr className="border-b border-slate-300 text-slate-600">
                <th className="text-left py-0.5">Type</th>
                <th className="text-right py-0.5">Net Wt</th>
                <th className="text-right py-0.5">Tunch</th>
                <th className="text-right py-0.5">Fine Wt</th>
              </tr>
            </thead>
            <tbody>
              {estimate.jamaEntries.map((je, idx) => (
                <tr key={idx}>
                  <td className="py-0.5">{je.jamaType.replace("_", " ")} {je.itemName ? `(${je.itemName})` : ""}</td>
                  <td className="text-right py-0.5">{je.netWeight.toFixed(3)}</td>
                  <td className="text-right py-0.5">{je.tunch}%</td>
                  <td className="text-right py-0.5 font-bold">{je.fineWeight.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Old Gold / Silver Exchange Section */}
      {estimate.exchangeItems && estimate.exchangeItems.length > 0 && (
        <div className="mb-2 border-t border-black pt-1.5">
          <div className="text-[10px] font-black uppercase tracking-wider mb-1 text-amber-800">
            OLD GOLD / SILVER RECEIVED (EXCHANGE)
          </div>
          <table className="w-full text-[9px] border-collapse">
            <thead>
              <tr className="border-b border-slate-300">
                <th className="text-left py-0.5">Item</th>
                <th className="text-right py-0.5">Net(g)</th>
                <th className="text-right py-0.5">Tunch</th>
                <th className="text-right py-0.5">Fine(g)</th>
                <th className="text-right py-0.5">Value</th>
              </tr>
            </thead>
            <tbody>
              {estimate.exchangeItems.map((ex, idx) => (
                <tr key={idx}>
                  <td className="py-0.5">{ex.itemName} ({ex.metalType})</td>
                  <td className="text-right py-0.5">{ex.netWeight.toFixed(3)}</td>
                  <td className="text-right py-0.5">{ex.tunch}%</td>
                  <td className="text-right py-0.5">{ex.fineWeight.toFixed(3)}</td>
                  <td className="text-right py-0.5 font-bold text-emerald-700">-₹{ex.exchangeValue.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Summary & Balances */}
      <div className="border-t border-black pt-1.5 space-y-1 text-[11px]">
        <div className="flex justify-between">
          <span>Current Gold Fine: <strong>{estimate.totalGoldFine.toFixed(3)}g</strong></span>
          <span>Current Silver Fine: <strong>{estimate.totalSilverFine.toFixed(3)}g</strong></span>
        </div>
        <div className="flex justify-between">
          <span>Total Metal Value:</span>
          <strong>₹{estimate.items.reduce((s, it) => s + (it.metalAmount || 0), 0).toFixed(2)}</strong>
        </div>
        <div className="flex justify-between">
          <span>Total Labour / Making:</span>
          <strong>₹{estimate.totalLabour.toFixed(2)}</strong>
        </div>
        <div className="flex justify-between font-bold text-slate-900">
          <span>Gross Bill Amount:</span>
          <strong>₹{(estimate.items.reduce((s, it) => s + (it.metalAmount || 0), 0) + estimate.totalLabour).toFixed(2)}</strong>
        </div>
        {taxSettings?.gstEnabled && gstInfo && (
          <div className="border-t border-dashed border-slate-300 pt-1 space-y-0.5 text-[10px]">
            <div className="flex justify-between text-slate-600">
              <span>HSN Code: <strong>{taxSettings.defaultHsnCode || "7113"}</strong></span>
              <span>
                {taxSettings.gstMode === "IGST"
                  ? `IGST (${gstInfo.igstPercent}%): ₹${gstInfo.igstAmount.toFixed(2)}`
                  : `CGST (${gstInfo.cgstPercent}%): ₹${gstInfo.cgstAmount.toFixed(2)} | SGST (${gstInfo.sgstPercent}%): ₹${gstInfo.sgstAmount.toFixed(2)}`}
              </span>
            </div>
            <div className="flex justify-between font-black text-slate-900">
              <span>Grand Total (Incl. GST):</span>
              <span>₹{gstInfo.grandTotal.toFixed(2)}</span>
            </div>
            {(taxSettings.bankName || taxSettings.accountNumber || taxSettings.upiId) && (
              <div className="pt-1 border-t border-dashed border-slate-300 text-[9px] text-slate-600">
                <strong>Bank Details:</strong>{" "}
                {[
                  taxSettings.bankName,
                  taxSettings.accountNumber ? `A/C: ${taxSettings.accountNumber}` : "",
                  taxSettings.ifscCode ? `IFSC: ${taxSettings.ifscCode}` : "",
                  taxSettings.branchName,
                  taxSettings.upiId ? `UPI: ${taxSettings.upiId}` : "",
                ]
                  .filter(Boolean)
                  .join(" • ")}
              </div>
            )}
          </div>
        )}
        {(estimate.totalExchangeValue ?? 0) > 0 && (
          <div className="flex justify-between text-emerald-700 font-bold">
            <span>Old Gold/Silver Exchange Credit:</span>
            <span>-₹{(estimate.totalExchangeValue ?? 0).toFixed(2)}</span>
          </div>
        )}
        {estimate.netPayableAmount !== undefined && (estimate.totalExchangeValue ?? 0) > 0 && (
          <div className="flex justify-between font-black text-slate-900 border-t border-slate-300 pt-0.5">
            <span>Net Payable After Exchange:</span>
            <span>₹{estimate.netPayableAmount.toFixed(2)}</span>
          </div>
        )}
        {(Number(estimate.oldGoldBalance || 0) !== 0 ||
          Number(estimate.oldSilverBalance || 0) !== 0 ||
          Number(estimate.oldCashBalance || 0) !== 0) && (
          <div className="flex justify-between text-slate-700 border-t border-dashed border-slate-300 pt-1">
            <span>Old Balance {estimate.openingBalanceDate ? `(${new Date(estimate.openingBalanceDate).toLocaleDateString("en-IN")})` : ""}:</span>
            <span>G: {estimate.oldGoldBalance.toFixed(3)}g | S: {estimate.oldSilverBalance.toFixed(3)}g | ₹{estimate.oldCashBalance.toFixed(2)}</span>
          </div>
        )}
        {(Number(estimate.jamaGoldWeight || 0) !== 0 ||
          Number(estimate.jamaSilverWeight || 0) !== 0 ||
          Number(estimate.cashJama || 0) !== 0) && (
          <div className="flex justify-between text-emerald-700">
            <span>Jama Details:</span>
            <span>G: {estimate.jamaGoldWeight.toFixed(3)}g | S: {estimate.jamaSilverWeight.toFixed(3)}g | Cash: ₹{estimate.cashJama.toFixed(2)}</span>
          </div>
        )}
        {(() => {
          const paid = Math.max(0, Number(estimate.paidAmount || 0));
          const labourSettled = Math.min(paid, Number(estimate.bakiCash || 0));
          const remainingForGold = Math.max(0, paid - labourSettled);
          const goldRatePerG =
            estimate.goldRateUnit === "PER_10G"
              ? Number(estimate.goldRate || 0) / 10
              : Number(estimate.goldRate || 0);
          const goldWeightSettled = goldRatePerG > 0 ? remainingForGold / goldRatePerG : 0;
          const adjBakiGold = Math.max(0, Number(estimate.bakiGold || 0) - goldWeightSettled);
          const adjBakiSilver = Math.max(0, Number(estimate.bakiSilver || 0));
          const silverRatePerG =
            estimate.silverRateUnit === "PER_10G"
              ? Number(estimate.silverRate || 0) / 10
              : estimate.silverRateUnit === "PER_KG"
              ? Number(estimate.silverRate || 0) / 1000
              : Number(estimate.silverRate || 0);
          const adjBakiCash = Math.max(0, Number(estimate.bakiCash || 0) - labourSettled);
          const goldHistVal = Math.max(0, adjBakiGold * goldRatePerG);
          const silverHistVal = Math.max(0, adjBakiSilver * silverRatePerG);
          const totalOutstanding = goldHistVal + silverHistVal + adjBakiCash;
          return (
            <div className="border-t-2 border-black pt-1.5 space-y-0.5 text-[11px]">
              <div className="text-[10px] font-black uppercase text-slate-700">Remaining Baki Breakdown</div>
              <div className="flex justify-between">
                <span>Gold Outstanding ({adjBakiGold.toFixed(3)}g):</span>
                <strong>₹{goldHistVal.toFixed(2)}</strong>
              </div>
              <div className="flex justify-between">
                <span>Silver Outstanding ({adjBakiSilver.toFixed(3)}g):</span>
                <strong>₹{silverHistVal.toFixed(2)}</strong>
              </div>
              <div className="flex justify-between">
                <span>Labour / Cash Outstanding:</span>
                <strong>₹{adjBakiCash.toFixed(2)}</strong>
              </div>
              <div className="flex justify-between border-t border-slate-300 pt-0.5 text-xs font-black">
                <span>Total Outstanding Amount:</span>
                <span>₹{totalOutstanding.toFixed(2)}</span>
              </div>
              {remainingForGold > 0 && goldWeightSettled > 0 && (
                <div className="text-[10px] text-slate-600 flex justify-between">
                  <span>Payment Allocation:</span>
                  <span>
                    Labour ₹{labourSettled.toFixed(2)} + Gold ₹{remainingForGold.toFixed(2)} ({goldWeightSettled.toFixed(3)}g)
                  </span>
                </div>
              )}
            </div>
          );
        })()}
        {(estimate.paidAmount !== undefined || estimate.paymentStatus) && (
          <div className="border-t border-dashed border-slate-400 pt-1.5 mt-1 space-y-0.5 text-[11px]">
            {Array.isArray(estimate.payments) && estimate.payments.length > 0 && (
              <div className="flex justify-between text-slate-800 font-bold">
                <span>Payment Mode:</span>
                <span>
                  {estimate.payments
                    .map((p: any) => `${String(p.paymentMode || "").replace("_", " ")}: ₹${Number(p.amount || 0).toFixed(2)}`)
                    .join(" + ")}
                </span>
              </div>
            )}
            <div className="flex justify-between text-emerald-700 font-bold">
              <span>Paid Amount:</span>
              <span>₹{Number(estimate.paidAmount || 0).toFixed(2)}</span>
            </div>
            <div className="flex justify-between font-black text-slate-900">
              <span>
                Current Invoice Due (
                {(() => {
                  const gross =
                    estimate.items.reduce((s, it) => s + (it.metalAmount || 0), 0) +
                    Number(estimate.totalLabour || 0);
                  const paid = Math.max(0, Number(estimate.paidAmount || 0));
                  const rem = Math.max(0, gross - paid);
                  if (rem <= 0.5 && gross > 0) return "PAID";
                  return paid > 0 ? "PARTIAL" : "UNPAID";
                })()}
                ):
              </span>
              <span>
                ₹
                {(() => {
                  const gross =
                    estimate.items.reduce((s, it) => s + (it.metalAmount || 0), 0) +
                    Number(estimate.totalLabour || 0);
                  const paid = Math.max(0, Number(estimate.paidAmount || 0));
                  return Math.max(0, gross - paid).toFixed(2);
                })()}
              </span>
            </div>
          </div>
        )}
      </div>

      {estimate.notes && (
        <div className="mt-2 pt-1 border-t border-dashed border-slate-300 text-[10px] italic">
          Note: {estimate.notes}
        </div>
      )}
    </div>
  );
}
