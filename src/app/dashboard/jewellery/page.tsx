"use client";

import React, { useEffect, useState, useMemo } from "react";
import { Plus, Trash2, Printer, Settings, Save, RefreshCw, Download } from "lucide-react";
import { toast } from "sonner";
import { generateJewelleryA4Pdf } from "@/lib/jewellery/pdf-generator";
import {
  calculateJewelleryItem,
  calculateEstimateSummary,
  calculateExchangeItem,
  JewelleryItemInput,
  JewelleryExchangeInput,
  JewelleryRateConfig,
  MetalType,
  LabourType,
  ExchangeRateUnit,
} from "@/lib/jewellery/calculations";
import JewelleryPrintTemplate from "@/components/jewellery/JewelleryPrintTemplate";
import { useProfileCache } from "@/hooks/useProfileCache";

export default function JewelleryEstimatePage() {
  const { profile } = useProfileCache();
  const [rates, setRates] = useState<JewelleryRateConfig>({
    goldRate: 75000,
    goldRateUnit: "PER_10G",
    silverRate: 90000,
    silverRateUnit: "PER_KG",
    weightPrecision: 3,
  });

  const [partyId, setPartyId] = useState("");
  const [parties, setParties] = useState<any[]>([]);
  const [partySearch, setPartySearch] = useState("");
  const [savedItems, setSavedItems] = useState<any[]>([]);
  const [exchangeItems, setExchangeItems] = useState<JewelleryExchangeInput[]>([]);
  const [showPastBills, setShowPastBills] = useState(false);
  const [pastBills, setPastBills] = useState<any[]>([]);
  const [pastBillsLoading, setPastBillsLoading] = useState(false);
  const [pastBillsSearch, setPastBillsSearch] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [items, setItems] = useState<JewelleryItemInput[]>([
    {
      itemName: "",
      metalType: "GOLD",
      grossWeight: 0,
      lessWeight: 0,
      tunch: 91.6,
      labourType: "PER_GRAM",
      labourRate: 500,
    },
  ]);

  const [oldGoldBalance, setOldGoldBalance] = useState(0);
  const [oldSilverBalance, setOldSilverBalance] = useState(0);
  const [oldCashBalance, setOldCashBalance] = useState(0);
  const [jamaGoldWeight, setJamaGoldWeight] = useState(0);
  const [jamaSilverWeight, setJamaSilverWeight] = useState(0);
  const [cashJama, setCashJama] = useState(0);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedEstimate, setSavedEstimate] = useState<any>(null);
  const [paperSize, setPaperSize] = useState<"58mm" | "80mm" | "A5" | "A4">("A5");

  useEffect(() => {
    fetch("/api/jewellery/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setRates({
            goldRate: data.goldRate || 0,
            goldRateUnit: data.goldRateUnit || "PER_10G",
            silverRate: data.silverRate || 0,
            silverRateUnit: data.silverRateUnit || "PER_KG",
            weightPrecision: data.weightPrecision || 3,
          });
          if (data.defaultPaper) setPaperSize(data.defaultPaper);
        }
      })
      .catch(() => {});

    fetch("/api/parties")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setParties(Array.isArray(data) ? data : data?.parties || []))
      .catch(() => {});

    fetch("/api/jewellery/items")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setSavedItems(Array.isArray(data) ? data.filter((i: any) => i.isActive !== false) : []))
      .catch(() => {});

    try {
      const selectedRaw = sessionStorage.getItem("jewellery_selected_items");
      if (selectedRaw) {
        const parsed = JSON.parse(selectedRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setItems(
            parsed.map((si: any) => ({
              itemName: si.itemName || "",
              metalType: si.metalType === "SILVER" ? "SILVER" : "GOLD",
              grossWeight: 0,
              lessWeight: 0,
              tunch: Number(si.defaultTunch) || 91.6,
              labourType: si.defaultLabourType || "PER_GRAM",
              labourRate: Number(si.defaultLabourRate) || 0,
            }))
          );
          sessionStorage.removeItem("jewellery_selected_items");
        }
      }
    } catch {}
  }, []);

  const handleSelectParty = async (pid: string) => {
    setPartyId(pid);
    if (!pid) {
      setOldGoldBalance(0);
      setOldSilverBalance(0);
      setOldCashBalance(0);
      return;
    }
    const found = parties.find((p) => p.id === pid);
    if (found) {
      setCustomerName(found.name || "");
      setCustomerPhone(found.phone || "");
    }
    try {
      const res = await fetch(`/api/jewellery/ledger?partyId=${pid}`);
      if (res.ok) {
        const data = await res.json();
        setOldGoldBalance(data.balances?.goldBalance ?? 0);
        setOldSilverBalance(data.balances?.silverBalance ?? 0);
        setOldCashBalance(data.balances?.cashBalance ?? 0);
      }
    } catch {}
  };

  const handleSaveMasterItem = async (it: JewelleryItemInput) => {
    if (!it.itemName.trim()) {
      toast.error("Enter item name first");
      return;
    }
    try {
      const res = await fetch("/api/jewellery/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemName: it.itemName,
          metalType: it.metalType,
          defaultTunch: it.tunch,
          defaultLabourType: it.labourType,
          defaultLabourRate: it.labourRate,
        }),
      });
      if (res.ok) {
        const created = await res.json();
        setSavedItems((prev) => [...prev, created]);
        toast.success(`Saved "${created.itemName}" to Item Master`);
      }
    } catch {
      toast.error("Failed to save item");
    }
  };

  const calculatedItems = useMemo(
    () => items.map((it) => calculateJewelleryItem(it, rates)),
    [items, rates]
  );

  const calculatedExchangeItems = useMemo(
    () => exchangeItems.map((ex) => calculateExchangeItem(ex, rates.weightPrecision)),
    [exchangeItems, rates.weightPrecision]
  );

  const totalExchangeValue = useMemo(
    () => Number(calculatedExchangeItems.reduce((s, e) => s + e.exchangeValue, 0).toFixed(2)),
    [calculatedExchangeItems]
  );

  const handleAddExchangeItem = () => {
    setExchangeItems((prev) => [
      ...prev,
      {
        metalType: "GOLD",
        itemName: "Old Gold Ornament",
        grossWeight: 0,
        lessWeight: 0,
        tunch: 91.6,
        rate: rates.goldRate,
        rateUnit: rates.goldRateUnit as ExchangeRateUnit,
        deductionPercent: 0,
        deductionAmount: 0,
      },
    ]);
  };

  const summary = useMemo(
    () =>
      calculateEstimateSummary({
        items: calculatedItems,
        oldGoldBalance,
        oldSilverBalance,
        oldCashBalance,
        jamaGoldWeight,
        jamaSilverWeight,
        cashJama,
        rates,
      }),
    [calculatedItems, oldGoldBalance, oldSilverBalance, oldCashBalance, jamaGoldWeight, jamaSilverWeight, cashJama, rates]
  );

  const netPayableAmount = useMemo(
    () => Number((summary.finalAmount - totalExchangeValue).toFixed(2)),
    [summary.finalAmount, totalExchangeValue]
  );

  const handleSaveRates = async () => {
    try {
      const res = await fetch("/api/jewellery/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...rates, defaultPaper: paperSize }),
      });
      if (res.ok) toast.success("Jewellery rates saved");
    } catch {
      toast.error("Failed to save rates");
    }
  };

  const handleSaveEstimate = async () => {
    if (!customerName.trim()) {
      toast.error("Customer name is required");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/jewellery/estimates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partyId: partyId || null,
          customerName,
          customerPhone,
          ...rates,
          oldGoldBalance,
          oldSilverBalance,
          oldCashBalance,
          jamaGoldWeight,
          jamaSilverWeight,
          cashJama,
          exchangeItems,
          notes,
          items,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSavedEstimate(data);
        toast.success(`Rough Estimate ${data.billNumber} saved!`);
      } else {
        toast.error(data.error || "Failed to save estimate");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  };

  const updateItem = (idx: number, patch: Partial<JewelleryItemInput>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Jewellery Rough Estimate</h1>
          <p className="text-xs text-slate-500">Isolated Gold / Silver weight, Tunch, Labour, Jama &amp; Baki module</p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/dashboard/jewellery/select"
            className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black"
          >
            + Select Items (POS)
          </a>
          <select
            value={paperSize}
            onChange={(e) => setPaperSize(e.target.value as any)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
          >
            <option value="58mm">58mm Thermal</option>
            <option value="80mm">80mm Thermal</option>
            <option value="A5">A5 Estimate</option>
            <option value="A4">A4 Page</option>
          </select>
          <button
            type="button"
            onClick={() => {
              setShowPastBills(true);
              setPastBillsLoading(true);
              fetch("/api/jewellery/estimates?limit=30")
                .then((r) => (r.ok ? r.json() : { estimates: [] }))
                .then((d) => setPastBills(d.estimates || []))
                .finally(() => setPastBillsLoading(false));
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-bold hover:bg-slate-50"
          >
            Past Bills
          </button>
          <button
            type="button"
            onClick={() => {
              generateJewelleryA4Pdf({
                shopName: profile?.businessName || "Jewellery Store",
                shopAddress: profile?.businessAddress,
                shopPhone: profile?.contactPersonPhone,
                estimate: {
                  billNumber: savedEstimate?.billNumber || "JWL/PREVIEW",
                  createdAt: savedEstimate?.createdAt,
                  customerName: customerName || "Walk-in Customer",
                  customerPhone,
                  ...rates,
                  ...summary,
                  oldGoldBalance,
                  oldSilverBalance,
                  oldCashBalance,
                  jamaGoldWeight,
                  jamaSilverWeight,
                  cashJama,
                  totalExchangeValue,
                  netPayableAmount,
                  notes,
                  items: calculatedItems,
                  exchangeItems: calculatedExchangeItems,
                },
              });
              toast.success("A4 PDF downloaded");
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
          >
            <Download size={14} /> Download PDF (A4)
          </button>
          <button
            type="button"
            onClick={() => {
              setPaperSize("A4");
              setTimeout(() => window.print(), 100);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
          >
            <Printer size={14} /> Print A4
          </button>
          <button
            type="button"
            onClick={() => {
              setPaperSize("80mm");
              setTimeout(() => window.print(), 100);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700"
          >
            <Printer size={14} /> Print 3 Inch
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
          >
            <Printer size={14} /> Print Estimate
          </button>
        </div>
      </div>

      {/* Daily Rates Bar */}
      <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
        <div>
          <label className="text-[10px] font-bold uppercase text-amber-800 block mb-1">Gold Rate (₹)</label>
          <input
            type="number"
            value={rates.goldRate}
            onChange={(e) => setRates({ ...rates, goldRate: Number(e.target.value) })}
            className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-sm font-bold"
          />
        </div>
        <div>
          <label className="text-[10px] font-bold uppercase text-amber-800 block mb-1">Gold Unit</label>
          <select
            value={rates.goldRateUnit}
            onChange={(e) => setRates({ ...rates, goldRateUnit: e.target.value as any })}
            className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-bold"
          >
            <option value="PER_10G">Per 10 Gram</option>
          </select>
        </div>
        <div>
          <label className="text-[10px] font-bold uppercase text-slate-700 block mb-1">Silver Rate (₹)</label>
          <input
            type="number"
            value={rates.silverRate}
            onChange={(e) => setRates({ ...rates, silverRate: Number(e.target.value) })}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
          />
        </div>
        <div>
          <label className="text-[10px] font-bold uppercase text-slate-700 block mb-1">Silver Unit</label>
          <select
            value={rates.silverRateUnit}
            onChange={(e) => setRates({ ...rates, silverRateUnit: e.target.value as any })}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
          >
            <option value="PER_KG">Per 1 KG</option>
            <option value="PER_10G">Per 10 Gram</option>
          </select>
        </div>
        <button
          type="button"
          onClick={handleSaveRates}
          className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 h-10"
        >
          <Settings size={14} /> Save Rates
        </button>
      </div>

      {/* Customer Info + Auto-Balance Selector */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div>
          <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Search Existing Customer</label>
          <input
            type="text"
            placeholder="Filter by name/phone..."
            value={partySearch}
            onChange={(e) => setPartySearch(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <div>
          <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Select Customer (Auto-Balance)</label>
          <select
            value={partyId}
            onChange={(e) => handleSelectParty(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold bg-white"
          >
            <option value="">-- Walk-in / New Customer --</option>
            {parties
              .filter((p) => `${p.name} ${p.phone}`.toLowerCase().includes(partySearch.toLowerCase()))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.phone})
                </option>
              ))}
          </select>
        </div>
        <div>
          <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Customer Name (M/S)</label>
          <input
            type="text"
            placeholder="Enter customer name..."
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
          />
        </div>
        <div>
          <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Phone Number</label>
          <input
            type="text"
            placeholder="Optional phone..."
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
          />
        </div>
      </div>

      {/* Items Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 overflow-x-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-700">Estimate Items</h2>
          <button
            type="button"
            onClick={() =>
              setItems((prev) => [
                ...prev,
                {
                  itemName: "",
                  metalType: "GOLD",
                  grossWeight: 0,
                  lessWeight: 0,
                  tunch: 91.6,
                  labourType: "PER_GRAM",
                  labourRate: 500,
                },
              ])
            }
            className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold flex items-center gap-1"
          >
            <Plus size={14} /> Add Item
          </button>
        </div>

        <datalist id="jewellery-item-master-list">
          {savedItems.map((si) => (
            <option key={si.id} value={si.itemName} />
          ))}
        </datalist>

        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
              <th className="py-2 text-left">Item Name</th>
              <th className="py-2">Metal</th>
              <th className="py-2">Gross (g)</th>
              <th className="py-2">Less (g)</th>
              <th className="py-2">Net (g)</th>
              <th className="py-2">Tunch %</th>
              <th className="py-2">Fine (g)</th>
              <th className="py-2">Labour</th>
              <th className="py-2 text-right">Labour Amt</th>
              <th className="py-2">Lab. (₹)</th>
              <th className="py-2">Amt (₹)</th>
              <th className="py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((it, idx) => {
              const calc = calculatedItems[idx];
              const lowerName = (it.itemName || "").toLowerCase();
              const metalMismatch =
                (lowerName.includes("silver") && it.metalType === "GOLD") ||
                (lowerName.includes("gold") && it.metalType === "SILVER");
              const isDuplicate =
                it.itemName.trim() !== "" &&
                items.filter((x) => x.itemName.trim().toLowerCase() === lowerName.trim() && x.metalType === it.metalType).length > 1;
              return (
                <tr key={idx}>
                  <td className="py-2 pr-2">
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        list="jewellery-item-master-list"
                        placeholder="Ring / Chain / Payal"
                        value={it.itemName}
                        onChange={(e) => {
                          const val = e.target.value;
                          const matched = savedItems.find((si) => si.itemName.toLowerCase() === val.toLowerCase());
                          if (matched) {
                            updateItem(idx, {
                              itemName: matched.itemName,
                              metalType: matched.metalType,
                              tunch: matched.defaultTunch,
                              labourType: matched.defaultLabourType,
                              labourRate: matched.defaultLabourRate,
                            });
                          } else {
                            updateItem(idx, { itemName: val });
                          }
                        }}
                        className="w-32 px-2 py-1.5 rounded-lg border border-slate-200 font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveMasterItem(it)}
                        title="Save to Jewellery Item Master"
                        className="px-1.5 py-1 rounded bg-slate-100 hover:bg-amber-100 text-[10px] font-bold text-slate-700"
                      >
                        +Save
                      </button>
                    </div>
                    {metalMismatch && (
                      <div className="text-[9px] font-bold text-amber-600 mt-0.5">
                        ⚠ Name/Metal mismatch ({it.metalType})
                      </div>
                    )}
                    {isDuplicate && (
                      <div className="text-[9px] font-bold text-blue-600 mt-0.5">
                        ℹ Duplicate item row
                      </div>
                    )}
                  </td>
                  <td className="py-2 px-1">
                    <select
                      value={it.metalType}
                      onChange={(e) => updateItem(idx, { metalType: e.target.value as MetalType })}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 font-bold"
                    >
                      <option value="GOLD">Gold</option>
                      <option value="SILVER">Silver</option>
                    </select>
                  </td>
                  <td className="py-2 px-1">
                    <input
                      type="number"
                      step="0.001"
                      value={it.grossWeight}
                      onChange={(e) => updateItem(idx, { grossWeight: Number(e.target.value) })}
                      className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 text-right font-mono"
                    />
                  </td>
                  <td className="py-2 px-1">
                    <input
                      type="number"
                      step="0.001"
                      value={it.lessWeight}
                      onChange={(e) => updateItem(idx, { lessWeight: Number(e.target.value) })}
                      className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 text-right font-mono"
                    />
                  </td>
                  <td className="py-2 px-2 text-right font-mono font-bold">{calc.netWeight.toFixed(rates.weightPrecision)}</td>
                  <td className="py-2 px-1">
                    <input
                      type="number"
                      step="0.1"
                      value={it.tunch}
                      onChange={(e) => updateItem(idx, { tunch: Number(e.target.value) })}
                      className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 text-right font-mono"
                    />
                  </td>
                  <td className="py-2 px-2 text-right font-mono font-black text-amber-700">
                    {calc.fineWeight.toFixed(rates.weightPrecision)}
                  </td>
                  <td className="py-2 px-1 flex items-center gap-1">
                    <select
                      value={it.labourType}
                      onChange={(e) => updateItem(idx, { labourType: e.target.value as LabourType })}
                      className="px-1.5 py-1.5 rounded-lg border border-slate-200 text-[10px] font-bold"
                    >
                      <option value="PER_GRAM">/g</option>
                      <option value="FIXED">₹</option>
                      <option value="PERCENT">%</option>
                    </select>
                    <input
                      type="number"
                      value={it.labourRate}
                      onChange={(e) => updateItem(idx, { labourRate: Number(e.target.value) })}
                      className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 text-right font-mono"
                    />
                  </td>
                  <td className="py-2 px-2 text-right font-mono font-bold">₹{calc.labourAmount.toFixed(2)}</td>
                  <td className="py-2 px-1">
                    <input
                      type="number"
                      min="0"
                      value={it.labCharge || 0}
                      onChange={(e) => updateItem(idx, { labCharge: Number(e.target.value) })}
                      className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 text-right font-mono"
                    />
                  </td>
                  <td className="py-2 px-1">
                    <input
                      type="number"
                      min="0"
                      value={it.customAmount || 0}
                      onChange={(e) => updateItem(idx, { customAmount: Number(e.target.value) })}
                      className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 text-right font-mono"
                    />
                  </td>
                  <td className="py-2 pl-1">
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Old Balance & Jama */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <h3 className="text-xs font-black uppercase text-slate-700">Old Customer Balance</h3>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] font-bold text-slate-500">Old Gold (g)</label>
              <input type="number" step="0.001" value={oldGoldBalance} onChange={(e) => setOldGoldBalance(Number(e.target.value))} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 font-mono text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500">Old Silver (g)</label>
              <input type="number" step="0.001" value={oldSilverBalance} onChange={(e) => setOldSilverBalance(Number(e.target.value))} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 font-mono text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500">Old Cash (₹)</label>
              <input type="number" value={oldCashBalance} onChange={(e) => setOldCashBalance(Number(e.target.value))} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 font-mono text-xs" />
            </div>
          </div>

          <h3 className="text-xs font-black uppercase text-emerald-700 pt-2">Jama Details</h3>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] font-bold text-slate-500">Jama Gold (g)</label>
              <input type="number" step="0.001" value={jamaGoldWeight} onChange={(e) => setJamaGoldWeight(Number(e.target.value))} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 font-mono text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500">Jama Silver (g)</label>
              <input type="number" step="0.001" value={jamaSilverWeight} onChange={(e) => setJamaSilverWeight(Number(e.target.value))} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 font-mono text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500">Cash Jama (₹)</label>
              <input type="number" value={cashJama} onChange={(e) => setCashJama(Number(e.target.value))} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 font-mono text-xs" />
            </div>
          </div>
        </div>

        {/* Remaining Baki Summary */}
        <div className="bg-slate-900 text-white rounded-2xl p-5 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="text-xs font-black uppercase tracking-wider text-amber-400">Remaining Baki (3 Independent Balances)</div>
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="bg-white/10 rounded-xl p-3">
                <div className="text-[10px] text-slate-300">Gold Baki</div>
                <div className="text-lg font-black font-mono text-amber-300">{summary.bakiGold.toFixed(rates.weightPrecision)} g</div>
              </div>
              <div className="bg-white/10 rounded-xl p-3">
                <div className="text-[10px] text-slate-300">Silver Baki</div>
                <div className="text-lg font-black font-mono text-slate-200">{summary.bakiSilver.toFixed(rates.weightPrecision)} g</div>
              </div>
              <div className="bg-white/10 rounded-xl p-3">
                <div className="text-[10px] text-slate-300">Cash Baki</div>
                <div className="text-lg font-black font-mono text-emerald-300">₹{summary.bakiCash.toFixed(2)}</div>
              </div>
            </div>
            <div className="text-xs text-slate-400 pt-2">
              Optional Valuation at Current Bhav: <strong className="text-white">₹{summary.optionalTotalValuationInRupees.toFixed(2)}</strong>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveEstimate}
            className="mt-4 w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-sm flex items-center justify-center gap-2"
          >
            {saving ? <RefreshCw size={16} className="animate-spin" /> : <Save size={16} />}
            Save Rough Estimate
          </button>
        </div>
      </div>

      {/* Old Gold / Silver Exchange Section */}
      <div className="bg-white border border-amber-200 rounded-2xl p-4 space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider text-amber-800">
              Old Gold / Silver Exchange (Submitted Metal)
            </h2>
            <p className="text-[11px] text-slate-500">
              Submitted old metal is valued at the selected rate and deducted from the final bill.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddExchangeItem}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700"
          >
            <Plus size={14} /> Add Old Gold / Silver Exchange
          </button>
        </div>

        {calculatedExchangeItems.length > 0 && (
          <div className="space-y-2">
            {calculatedExchangeItems.map((ex, idx) => (
              <div
                key={idx}
                className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-9 gap-2 items-end bg-amber-50/50 border border-amber-200/80 rounded-xl p-2.5"
              >
                <div className="col-span-2 sm:col-span-2">
                  <label className="text-[10px] font-bold text-slate-500 block">Description</label>
                  <input
                    type="text"
                    value={exchangeItems[idx].itemName}
                    onChange={(e) => {
                      const next = [...exchangeItems];
                      next[idx] = { ...next[idx], itemName: e.target.value };
                      setExchangeItems(next);
                    }}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 block">Metal</label>
                  <select
                    value={exchangeItems[idx].metalType}
                    onChange={(e) => {
                      const metal = e.target.value as MetalType;
                      const next = [...exchangeItems];
                      next[idx] = {
                        ...next[idx],
                        metalType: metal,
                        rate: metal === "GOLD" ? rates.goldRate : rates.silverRate,
                        rateUnit: (metal === "GOLD" ? rates.goldRateUnit : rates.silverRateUnit) as ExchangeRateUnit,
                      };
                      setExchangeItems(next);
                    }}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                  >
                    <option value="GOLD">Gold</option>
                    <option value="SILVER">Silver</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 block">Gross (g)</label>
                  <input
                    type="number"
                    step="0.001"
                    value={exchangeItems[idx].grossWeight}
                    onChange={(e) => {
                      const next = [...exchangeItems];
                      next[idx] = { ...next[idx], grossWeight: Number(e.target.value) };
                      setExchangeItems(next);
                    }}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 block">Less (g)</label>
                  <input
                    type="number"
                    step="0.001"
                    value={exchangeItems[idx].lessWeight}
                    onChange={(e) => {
                      const next = [...exchangeItems];
                      next[idx] = { ...next[idx], lessWeight: Number(e.target.value) };
                      setExchangeItems(next);
                    }}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 block">Tunch %</label>
                  <input
                    type="number"
                    step="0.01"
                    value={exchangeItems[idx].tunch}
                    onChange={(e) => {
                      const next = [...exchangeItems];
                      next[idx] = { ...next[idx], tunch: Number(e.target.value) };
                      setExchangeItems(next);
                    }}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 block">Rate (₹)</label>
                  <input
                    type="number"
                    value={exchangeItems[idx].rate}
                    onChange={(e) => {
                      const next = [...exchangeItems];
                      next[idx] = { ...next[idx], rate: Number(e.target.value) };
                      setExchangeItems(next);
                    }}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold text-slate-500">Fine: {ex.fineWeight.toFixed(3)}g</div>
                  <div className="text-xs font-black text-emerald-700">-₹{ex.exchangeValue.toFixed(2)}</div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setExchangeItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
            <div className="flex justify-between items-center pt-2 border-t border-amber-200 text-xs font-black">
              <span className="text-slate-700">Total Old Gold/Silver Exchange Credit:</span>
              <span className="text-emerald-700">-₹{totalExchangeValue.toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-center text-sm font-black">
              <span className="text-slate-900">Net Payable After Exchange:</span>
              <span className="text-slate-900">₹{netPayableAmount.toFixed(2)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Live Print Preview */}
      <div className="pt-4">
        <JewelleryPrintTemplate
          shopName={profile?.businessName || "Jewellery Store"}
          shopAddress={profile?.businessAddress}
          shopPhone={profile?.contactPersonPhone}
          paperSize={paperSize}
          estimate={{
            billNumber: savedEstimate?.billNumber || "JWL/PREVIEW",
            createdAt: savedEstimate?.createdAt,
            customerName: customerName || "Walk-in Customer",
            customerPhone,
            ...rates,
            ...summary,
            oldGoldBalance,
            oldSilverBalance,
            oldCashBalance,
            jamaGoldWeight,
            jamaSilverWeight,
            cashJama,
            notes,
            items: calculatedItems,
            exchangeItems: calculatedExchangeItems,
            totalExchangeValue,
            netPayableAmount,
          }}
        />
      </div>

      {/* Past Bills Modal */}
      {showPastBills && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">Past Jewellery Bills &amp; Estimates</h3>
              <button
                type="button"
                onClick={() => setShowPastBills(false)}
                className="px-3 py-1 rounded-lg border border-slate-200 text-xs font-bold"
              >
                Close
              </button>
            </div>
            <input
              type="text"
              value={pastBillsSearch}
              onChange={(e) => setPastBillsSearch(e.target.value)}
              placeholder="Search by bill number, customer name, or phone..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <div className="overflow-y-auto flex-1 space-y-2">
              {pastBillsLoading ? (
                <div className="py-8 text-center text-xs text-slate-500">Loading past bills...</div>
              ) : (
                pastBills
                  .filter((b) =>
                    `${b.billNumber} ${b.customerName} ${b.customerPhone || ""}`
                      .toLowerCase()
                      .includes(pastBillsSearch.toLowerCase())
                  )
                  .map((b) => (
                    <div
                      key={b.id}
                      className="border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {b.billNumber} — {b.customerName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {new Date(b.createdAt).toLocaleString("en-IN")} · {b.customerPhone || "No phone"}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right text-xs">
                          <div className="font-bold text-slate-900">Total: ₹{Number(b.finalAmount || 0).toFixed(2)}</div>
                          {Number(b.totalExchangeValue || 0) > 0 && (
                            <div className="text-emerald-700 font-bold">
                              Exchange: -₹{Number(b.totalExchangeValue).toFixed(2)}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSavedEstimate(b);
                            setCustomerName(b.customerName || "");
                            setCustomerPhone(b.customerPhone || "");
                            setShowPastBills(false);
                            toast.success(`Loaded ${b.billNumber} for preview/print`);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
                        >
                          Load / Print
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
