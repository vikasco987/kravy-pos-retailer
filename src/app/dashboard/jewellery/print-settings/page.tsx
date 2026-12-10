"use client";

import React, { useEffect, useState } from "react";
import { Settings, Save, RotateCcw, Printer, CheckCircle2, Bluetooth } from "lucide-react";
import { toast } from "sonner";
import { printJewelleryBluetooth } from "@/lib/jewellery/bluetooth-print";
import {
  JewelleryPrintSettings,
  DEFAULT_JEWELLERY_PRINT_SETTINGS,
  loadJewelleryPrintSettings,
  saveJewelleryPrintSettings,
} from "@/lib/jewellery/print-settings";

const GROUPS: { title: string; items: { key: keyof JewelleryPrintSettings; label: string }[] }[] = [
  {
    title: "Business Header",
    items: [
      { key: "showBusinessName", label: "Show Business Name" },
      { key: "showBusinessAddress", label: "Show Business Address" },
      { key: "showMobile", label: "Show Mobile Number" },
    ],
  },
  {
    title: "Document & Customer Info",
    items: [
      { key: "showDocumentTitle", label: "Show Document Title (Rough Estimate / Final Bill)" },
      { key: "showBillNumber", label: "Show Bill / Estimate Number" },
      { key: "showDate", label: "Show Date" },
      { key: "showCustomerName", label: "Show Customer Name" },
      { key: "showCustomerPhone", label: "Show Customer Mobile" },
    ],
  },
  {
    title: "Metal Rates",
    items: [
      { key: "showGoldRate", label: "Show Gold Bhav" },
      { key: "showSilverRate", label: "Show Silver Bhav" },
    ],
  },
  {
    title: "Item Details",
    items: [
      { key: "showItemName", label: "Show Item Name" },
      { key: "showMetal", label: "Show Metal (Gold / Silver)" },
      { key: "showGrossWeight", label: "Show Gross Weight" },
      { key: "showLessWeight", label: "Show Less Weight" },
      { key: "showNetWeight", label: "Show Net Weight" },
      { key: "showTunch", label: "Show Tunch (%)" },
      { key: "showFineWeight", label: "Show Fine Weight" },
      { key: "showMetalRate", label: "Show Metal Rate" },
      { key: "showLabourAmount", label: "Show Labour Amount" },
      { key: "showLabourRate", label: "Show Labour Rate" },
      { key: "showItemAmount", label: "Show Item Amount" },
    ],
  },
  {
    title: "Totals, Balances & Payment",
    items: [
      { key: "showTotalFine", label: "Show Total Gold & Silver Fine" },
      { key: "showTotalLabour", label: "Show Total Labour / Making" },
      { key: "showOldBalance", label: "Show Old Balance (Gold / Silver / Cash)" },
      { key: "showJamaDetails", label: "Show Jama Details" },
      { key: "showRemainingBaki", label: "Show Remaining Baki (Gold / Silver / Cash)" },
      { key: "showPaymentDetails", label: "Show Payment Mode, Paid & Due" },
      { key: "showThankYou", label: "Show Footer / Thank You Message" },
    ],
  },
];

export default function JewelleryPrintSettingsPage() {
  const [settings, setSettings] = useState<JewelleryPrintSettings>(DEFAULT_JEWELLERY_PRINT_SETTINGS);
  const [previewFinal, setPreviewFinal] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);

  useEffect(() => {
    setSettings(loadJewelleryPrintSettings());
    fetch("/api/jewellery/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d?.printSettingsJson) {
          const parsed = { ...DEFAULT_JEWELLERY_PRINT_SETTINGS, ...JSON.parse(d.printSettingsJson) };
          setSettings(parsed);
          saveJewelleryPrintSettings(parsed);
        }
      })
      .catch(() => {});
  }, []);

  const toggle = (key: keyof JewelleryPrintSettings) => {
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
    setDirty(true);
  };

  const handleSave = async () => {
    saveJewelleryPrintSettings(settings);
    try {
      await fetch("/api/jewellery/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ printSettingsJson: JSON.stringify(settings) }),
      });
    } catch {}
    setDirty(false);
    toast.success("Jewellery print settings saved");
    setShowSaveSuccess(true);
  };

  const handleReset = async () => {
    if (!confirm("Reset all Jewellery print settings to default (all ON)?")) return;
    setSettings(DEFAULT_JEWELLERY_PRINT_SETTINGS);
    saveJewelleryPrintSettings(DEFAULT_JEWELLERY_PRINT_SETTINGS);
    try {
      await fetch("/api/jewellery/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ printSettingsJson: JSON.stringify(DEFAULT_JEWELLERY_PRINT_SETTINGS) }),
      });
    } catch {}
    setDirty(false);
    toast.success("Reset to default settings");
  };

  return (
    <div data-jewellery-page="true" className="w-full min-w-0 p-0 md:p-6 pb-24 md:pb-8 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="pl-12 md:pl-0">
          <h1 className="text-xl md:text-2xl font-black text-slate-900 flex items-center gap-2">
            <Settings size={20} className="text-amber-600" />
            Jewellery Printing Settings
          </h1>
          <p className="text-xs text-slate-500">
            Choose what appears on your Jewellery Estimate &amp; Final Bill receipts (all fields ON by default)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold hover:bg-slate-50 flex items-center gap-1.5"
          >
            <RotateCcw size={13} /> Reset Default
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Save size={14} /> {dirty ? "Save Changes*" : "Saved"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Toggles */}
        <div className="lg:col-span-7 space-y-3">
          {/* Paper Size & Footer */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-700">Paper &amp; Footer</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Default Paper Size</label>
                <select
                  value={settings.paperSize}
                  onChange={(e) => {
                    setSettings({ ...settings, paperSize: e.target.value as any });
                    setDirty(true);
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                >
                  <option value="58mm">58mm (2 Inch Thermal)</option>
                  <option value="80mm">80mm (3 Inch Thermal)</option>
                  <option value="A5">A5 Page</option>
                  <option value="A4">A4 Page</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Custom Footer Message</label>
                <input
                  type="text"
                  value={settings.customFooterText}
                  onChange={(e) => {
                    setSettings({ ...settings, customFooterText: e.target.value });
                    setDirty(true);
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>
          </div>

          {GROUPS.map((g) => (
            <div key={g.title} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-700">{g.title}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {g.items.map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-100 bg-slate-50/60 cursor-pointer hover:bg-slate-100/70"
                  >
                    <span className="text-xs font-bold text-slate-800">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(settings[item.key])}
                      onChange={() => toggle(item.key)}
                      className="w-4 h-4 accent-amber-600"
                    />
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Right: Live Receipt Preview */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 lg:sticky lg:top-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-600" /> Live Receipt Preview
              </h2>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewFinal(false)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                    !previewFinal ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  Estimate
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewFinal(true)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                    previewFinal ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  Final Bill
                </button>
              </div>
            </div>

            {/* Simulated 58mm / 80mm Thermal Receipt */}
            <div className="mx-auto w-full max-w-[300px] border border-slate-300 bg-white p-3 font-mono text-[11px] text-black space-y-1.5 shadow-sm">
              {settings.showBusinessName && (
                <div className="text-center font-black text-sm">MVF JEWELLERS</div>
              )}
              {settings.showBusinessAddress && (
                <div className="text-center text-[10px]">Main Market, Ara, Bihar - 802301</div>
              )}
              {settings.showMobile && <div className="text-center text-[10px]">Ph: 6200743203</div>}

              {settings.showDocumentTitle && (
                <div className="text-center font-black border-y border-black py-0.5 text-[11px]">
                  {previewFinal ? "FINAL SALES RECEIPT" : "ROUGH ESTIMATE"}
                </div>
              )}

              {(settings.showBillNumber || settings.showDate) && (
                <div className="flex justify-between text-[10px]">
                  <span>{settings.showBillNumber ? "Bill: JWL/0001" : ""}</span>
                  <span>{settings.showDate ? "08/12/2026" : ""}</span>
                </div>
              )}
              {settings.showCustomerName && <div className="text-[10px]">M/S: Rahul Sharma</div>}
              {settings.showCustomerPhone && <div className="text-[10px]">Ph: 9876543210</div>}

              {(settings.showGoldRate || settings.showSilverRate) && (
                <div className="border-y border-dashed border-slate-400 py-1 text-[10px] space-y-0.5">
                  {settings.showGoldRate && <div>Gold Bhav: Rs.75,000 (/10g)</div>}
                  {settings.showSilverRate && <div>Silver Bhav: Rs.90,000 (/kg)</div>}
                </div>
              )}

              {/* Sample Item */}
              <div className="border-b border-dashed border-slate-400 pb-1 space-y-0.5 text-[10px]">
                {(settings.showItemName || settings.showMetal) && (
                  <div className="font-bold flex justify-between">
                    <span>
                      1. {settings.showItemName ? "ASI BARTAN" : "Item"}{" "}
                      {settings.showMetal ? "(S)" : ""}
                    </span>
                    {settings.showLabourAmount && <span>Rs.1200</span>}
                  </div>
                )}
                {(settings.showGrossWeight || settings.showLessWeight) && (
                  <div>
                    {settings.showGrossWeight ? "Gross: 10.000g  " : ""}
                    {settings.showLessWeight ? "Less: 0.500g" : ""}
                  </div>
                )}
                {(settings.showNetWeight || settings.showTunch) && (
                  <div>
                    {settings.showNetWeight ? "Net: 9.500g  " : ""}
                    {settings.showTunch ? "Tunch: 60%" : ""}
                  </div>
                )}
                {settings.showFineWeight && <div className="font-bold">Fine Wt: 5.700g</div>}
                {(settings.showLabourRate || settings.showItemAmount) && (
                  <div className="flex justify-between">
                    <span>{settings.showLabourRate ? "Lab Rate: Rs.0" : ""}</span>
                    <span>{settings.showItemAmount ? "Item Amt: Rs.1200" : ""}</span>
                  </div>
                )}
              </div>

              {settings.showTotalFine && (
                <div className="text-[10px] space-y-0.5">
                  <div className="flex justify-between">
                    <span>Total Gold Fine:</span>
                    <span>0.000g</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Total Silver Fine:</span>
                    <span>5.700g</span>
                  </div>
                </div>
              )}
              {settings.showTotalLabour && (
                <div className="flex justify-between text-[10px]">
                  <span>Total Labour:</span>
                  <span>Rs.1200.00</span>
                </div>
              )}

              {settings.showOldBalance && (
                <div className="text-[10px] border-t border-dashed border-slate-400 pt-1">
                  Old Bal: G:0.000g S:0.000g Rs.0.00
                </div>
              )}
              {settings.showJamaDetails && (
                <div className="text-[10px]">Jama: G:0.000g S:0.000g Rs.0.00</div>
              )}

              {settings.showRemainingBaki && (
                <div className="border-y border-black py-1 text-[10px] font-bold space-y-0.5">
                  <div>REMAINING BAKI:</div>
                  <div className="flex justify-between">
                    <span>Gold Baki:</span>
                    <span>0.000 g</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Silver Baki:</span>
                    <span>5.700 g</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cash Baki:</span>
                    <span>Rs.1200.00</span>
                  </div>
                </div>
              )}

              {previewFinal && settings.showPaymentDetails && (
                <div className="text-[10px] space-y-0.5 border-b border-dashed border-slate-400 pb-1">
                  <div className="font-bold">PAYMENT DETAILS</div>
                  <div>Mode: UPI | Paid: Rs.500.00</div>
                  <div>Due: Rs.700.00 | Status: PARTIAL</div>
                </div>
              )}

              {settings.showThankYou && (
                <div className="text-center text-[10px] pt-1 font-bold">
                  {settings.customFooterText || "Thank You! Visit Again"}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Printer size={14} /> Browser Test
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await printJewelleryBluetooth({
                      shopName: "MVF JEWELLERS",
                      shopAddress: "Main Market, Ara, Bihar - 802301",
                      shopPhone: "6200743203",
                      paperWidth: settings.paperSize === "80mm" ? "80mm" : "58mm",
                      isFinalBill: previewFinal,
                      billNumber: previewFinal ? "JWL-INV-0001" : "JWL-EST-0001",
                      customerName: "Rahul Sharma",
                      customerPhone: "9876543210",
                      goldRate: 75000,
                      goldRateUnit: "PER_10G",
                      silverRate: 90000,
                      silverRateUnit: "PER_KG",
                      items: [
                        {
                          itemName: "ASI BARTAN",
                          metalType: "SILVER",
                          grossWeight: 10,
                          lessWeight: 0.5,
                          netWeight: 9.5,
                          tunch: 60,
                          fineWeight: 5.7,
                          labourAmount: 1200,
                          labCharge: 0,
                          customAmount: 1200,
                        },
                      ],
                      totalGoldFine: 0,
                      totalSilverFine: 5.7,
                      totalLabour: 1200,
                      oldGoldBalance: 0,
                      oldSilverBalance: 0,
                      oldCashBalance: 0,
                      jamaGoldWeight: 0,
                      jamaSilverWeight: 0,
                      cashJama: 0,
                      bakiGold: 0,
                      bakiSilver: 5.7,
                      bakiCash: 1200,
                      paidAmount: previewFinal ? 500 : 0,
                      remainingDue: previewFinal ? 700 : 1200,
                      paymentStatus: previewFinal ? "PARTIAL" : "UNPAID",
                    });
                    toast.success("Bluetooth test receipt printed!");
                  } catch (err: any) {
                    toast.error(err?.message || "Connect Bluetooth printer first");
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Bluetooth size={14} /> Bluetooth Test
              </button>
            </div>
          </div>
        </div>
      </div>

      {showSaveSuccess && (
        <div className="fixed inset-0 z-[10000] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm p-6 text-center space-y-4 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <Save size={28} />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900">Settings Saved Successfully!</h3>
              <p className="text-xs text-slate-500 mt-1">
                Your Jewellery printing format &amp; preferences have been updated.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowSaveSuccess(false);
                if (typeof window !== "undefined") {
                  if (window.history.length > 1) {
                    window.history.back();
                  } else {
                    window.location.href = "/dashboard/jewellery";
                  }
                }
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black"
            >
              Done &amp; Go Back
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
