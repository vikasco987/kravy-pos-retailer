"use client";

import React, { useEffect, useState, useMemo } from "react";
import { Plus, Trash2, Printer, Settings, Save, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  calculateJewelleryItem,
  calculateEstimateSummary,
  JewelleryItemInput,
  JewelleryRateConfig,
  MetalType,
  LabourType,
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
          }}
        />
      </div>
    </div>
  );
}
