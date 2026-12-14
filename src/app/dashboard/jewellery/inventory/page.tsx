"use client";

import React, { useEffect, useState, useMemo } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Package, AlertTriangle, Search, Plus, Minus, Printer, RefreshCw, Settings, Save, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import JewelleryItem360Modal from "@/components/jewellery/JewelleryItem360Modal";
import { MobileBottomSheet } from "@/components/ui/MobileBottomSheet";

const CODE39_MAP: Record<string, string> = {
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn",
  "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw",
  "8": "wnnwnnwnn", "9": "nnwwnnwnn", "A": "wnnnnwnnw", "B": "nnwnnwnnw",
  "C": "wnwnnwnnn", "D": "nnnnwwnnw", "E": "wnnnwwnnn", "F": "nnwnwwnnn",
  "G": "nnnnnwwnw", "H": "wnnnnwwnn", "I": "nnwnnwwnn", "J": "nnnnwwwnn",
  "K": "wnnnnnnww", "L": "nnwnnnnww", "M": "wnwnnnnwn", "N": "nnnnwnnww",
  "O": "wnnnwnnwn", "P": "nnwnwnnwn", "Q": "nnnnnnwww", "R": "wnnnnnwwn",
  "S": "nnwnnnwwn", "T": "nnnnwnwwn", "U": "wwnnnnnnw", "V": "nwwnnnnnw",
  "W": "wwwnnnnnn", "X": "nwnnwnnnw", "Y": "wwnnwnnnn", "Z": "nwwnwnnnn",
  "-": "nwnnnnwnw", ".": "wwnnnnwnn", " ": "nwwnnnwnn", "*": "nwnnwnwnn",
  "$": "nwnwnwnnn", "/": "nwnwnnnwn", "+": "nwnnnwnwn", "%": "nnnwnwnwn",
};

function BarcodeSvg({ value }: { value: string }) {
  const clean = `*${value.toUpperCase().replace(/[^0-9A-Z\-. $/+%]/g, "")}*`;
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  for (const ch of clean) {
    const pattern = CODE39_MAP[ch] || CODE39_MAP["-"];
    for (let i = 0; i < pattern.length; i++) {
      const w = pattern[i] === "w" ? 3 : 1;
      if (i % 2 === 0) bars.push({ x, w });
      x += w;
    }
    x += 1; // inter-character gap
  }
  return (
    <svg viewBox={`0 0 ${x} 36`} className="w-full h-9 mx-auto" preserveAspectRatio="none">
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y={0} width={b.w} height={36} fill="#000" />
      ))}
    </svg>
  );
}

export default function JewelleryInventoryPage() {
  const [items, setItems] = useState<any[]>([]);
  const [item360Id, setItem360Id] = useState<string | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<any | null>(null);
  const [adjustType, setAdjustType] = useState<"INCREASE" | "DECREASE">("INCREASE");
  const [adjustQty, setAdjustQty] = useState("1");
  const [adjustReason, setAdjustReason] = useState("Physical Count Correction");
  const [adjustRemarks, setAdjustRemarks] = useState("");
  const [savingAdjust, setSavingAdjust] = useState(false);
  const [savedStocks, setSavedStocks] = useState<Record<string, number>>({});
  const [draftStocks, setDraftStocks] = useState<Record<string, number>>({});
  const [savingIds, setSavingIds] = useState<Record<string, boolean>>({});
  const [bulkSaving, setBulkSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"ALL" | "LOW" | "OUT" | "IN">("ALL");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [showLowStockWarning, setShowLowStockWarning] = useState(true);
  const [allowZeroStockBilling, setAllowZeroStockBilling] = useState(true);
  const [labelItem, setLabelItem] = useState<any | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("kravy_jewellery_inventory_settings");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.showLowStockWarning === "boolean") setShowLowStockWarning(parsed.showLowStockWarning);
        if (typeof parsed.allowZeroStockBilling === "boolean") setAllowZeroStockBilling(parsed.allowZeroStockBilling);
      }
    } catch {}
    loadItems();
  }, []);

  const saveSettings = (nextWarn: boolean, nextZero: boolean) => {
    setShowLowStockWarning(nextWarn);
    setAllowZeroStockBilling(nextZero);
    try {
      localStorage.setItem(
        "kravy_jewellery_inventory_settings",
        JSON.stringify({ showLowStockWarning: nextWarn, allowZeroStockBilling: nextZero })
      );
      toast.success("Inventory settings saved");
    } catch {}
  };

  const loadItems = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/jewellery/items");
      const data = await res.json();
      const list = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      setItems(list);
      const map: Record<string, number> = {};
      for (const it of list) map[it.id] = Number(it.stockQty || 0);
      setSavedStocks(map);
      setDraftStocks(map);
    } catch {
      toast.error("Failed to load jewellery inventory");
    } finally {
      setLoading(false);
    }
  };

  const setDraftQty = (id: string, nextQty: number) => {
    const qty = Math.max(0, Math.floor(Number.isNaN(nextQty) ? 0 : nextQty));
    setDraftStocks((prev) => ({ ...prev, [id]: qty }));
  };

  const dirtyIds = useMemo(
    () =>
      items
        .map((it) => it.id)
        .filter((id) => (draftStocks[id] ?? 0) !== (savedStocks[id] ?? 0)),
    [items, draftStocks, savedStocks]
  );

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirtyIds.length > 0) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirtyIds.length]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onFocus = () => {
      if (document.visibilityState === "visible") fetchItems();
    };
    window.addEventListener("focus", onFocus);
    let bc: BroadcastChannel | null = null;
    if ("BroadcastChannel" in window) {
      bc = new BroadcastChannel("kravy-jewellery-sync");
      bc.onmessage = () => fetchItems();
    }
    return () => {
      window.removeEventListener("focus", onFocus);
      bc?.close();
    };
  }, []);

  const saveSingleStock = async (id: string) => {
    const qty = Math.max(0, Math.floor(draftStocks[id] ?? 0));
    setSavingIds((prev) => ({ ...prev, [id]: true }));
    try {
      const res = await fetch(`/api/jewellery/items/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stockQty: qty }),
      });
      if (!res.ok) throw new Error("Failed to save stock");
      setSavedStocks((prev) => ({ ...prev, [id]: qty }));
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, stockQty: qty } : it)));
      toast.success("Stock saved");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save stock");
    } finally {
      setSavingIds((prev) => ({ ...prev, [id]: false }));
    }
  };

  const saveAllChanges = async () => {
    if (dirtyIds.length === 0) return;
    setBulkSaving(true);
    try {
      const updates = dirtyIds.map((id) => ({
        id,
        stockQty: Math.max(0, Math.floor(draftStocks[id] ?? 0)),
      }));
      const res = await fetch("/api/jewellery/items/bulk-stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Bulk save failed");

      const okMap: Record<string, number> = {};
      for (const r of data.results || []) {
        if (r.ok) okMap[r.id] = r.stockQty;
      }
      setSavedStocks((prev) => ({ ...prev, ...okMap }));
      setItems((prev) =>
        prev.map((it) => (okMap[it.id] !== undefined ? { ...it, stockQty: okMap[it.id] } : it))
      );

      if (data.failed > 0) {
        toast.error(`${data.succeeded} saved, ${data.failed} failed`);
      } else {
        toast.success(`${data.succeeded} item(s) updated successfully`);
      }
    } catch (err: any) {
      toast.error(err?.message || "Bulk save failed");
    } finally {
      setBulkSaving(false);
    }
  };

  const categories = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of items) {
      const cat = String(it.category || "Other Items").trim() || "Other Items";
      map.set(cat, (map.get(cat) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((it) => {
        if (selectedCategory !== "ALL") {
          const cat = String(it.category || "Other Items").trim() || "Other Items";
          if (cat !== selectedCategory) return false;
        }
        const qty = Number(it.stockQty || 0);
        const thresh = Number(it.lowStockThreshold ?? 5);
        if (filter === "OUT") return qty <= 0;
        if (filter === "LOW") return qty > 0 && qty <= thresh;
        if (filter === "IN") return qty > thresh;
        return true;
      })
      .filter((it) =>
        !q
          ? true
          : (it.itemName || "").toLowerCase().includes(q) ||
            (it.barcode || "").toLowerCase().includes(q) ||
            (it.sku || "").toLowerCase().includes(q)
      );
  }, [items, search, filter]);

  const stats = useMemo(() => {
    let low = 0;
    let out = 0;
    let totalUnits = 0;
    for (const it of items) {
      const qty = Number(it.stockQty || 0);
      const thresh = Number(it.lowStockThreshold ?? 5);
      totalUnits += qty;
      if (qty <= 0) out++;
      else if (qty <= thresh) low++;
    }
    return { total: items.length, low, out, totalUnits };
  }, [items]);

  const handlePrintLabel = (it: any) => {
    setLabelItem(it);
    setTimeout(() => window.print(), 100);
  };

  return (
    <div data-jewellery-page="true" className="w-full min-w-0 p-0 md:p-6 pb-24 md:pb-8 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div className="pl-12 md:pl-0">
          <h1 className="text-xl md:text-2xl font-black text-slate-900 flex items-center gap-2">
            <Package size={20} className="text-amber-600" />
            Jewellery Inventory &amp; Stock
          </h1>
          <p className="text-xs text-slate-500">
            Manage Jewellery stock quantities, low-stock alerts &amp; barcode labels
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {dirtyIds.length > 0 && (
            <button
              type="button"
              disabled={bulkSaving}
              onClick={saveAllChanges}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm disabled:opacity-60"
            >
              <Save size={14} />
              {bulkSaving ? "Saving..." : `Save All Changes (${dirtyIds.length})`}
            </button>
          )}
          <button
            type="button"
            onClick={loadItems}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold hover:bg-slate-50 flex items-center gap-1.5"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-3 print:hidden">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase text-slate-500">Total Items</div>
          <div className="text-xl font-black text-slate-900 mt-1">{stats.total}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase text-slate-500">Total Stock Units</div>
          <div className="text-xl font-black text-indigo-600 mt-1">{stats.totalUnits}</div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase text-amber-800">Low Stock</div>
          <div className="text-xl font-black text-amber-700 mt-1">{stats.low}</div>
        </div>
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase text-rose-700">Out of Stock</div>
          <div className="text-xl font-black text-rose-700 mt-1">{stats.out}</div>
        </div>
      </div>

      {/* Low Stock Settings */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2 text-xs font-black text-slate-800">
          <Settings size={15} className="text-slate-500" /> Inventory &amp; Low Stock Settings
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-700">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showLowStockWarning}
              onChange={(e) => saveSettings(e.target.checked, allowZeroStockBilling)}
              className="rounded"
            />
            Show Low Stock Warning
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={allowZeroStockBilling}
              onChange={(e) => saveSettings(showLowStockWarning, e.target.checked)}
              className="rounded"
            />
            Allow Billing on Zero Stock
          </label>
        </div>
      </div>

      {/* Left Categories + Right Inventory List */}
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4 items-start print:hidden">
        {/* Left Categories Sidebar */}
        <div className="bg-white border border-slate-200 rounded-2xl p-3 space-y-1">
          <div className="px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
            Categories
          </div>
          <button
            type="button"
            onClick={() => setSelectedCategory("ALL")}
            className={`w-full px-3 py-2 rounded-xl text-left text-xs font-bold flex items-center justify-between transition-colors ${
              selectedCategory === "ALL"
                ? "bg-blue-50 text-blue-700 border-l-4 border-blue-600"
                : "text-slate-700 hover:bg-slate-50"
            }`}
          >
            <span>All Categories</span>
            <span className="text-[11px] font-mono opacity-75">{items.length}</span>
          </button>
          <div className="max-h-[420px] overflow-y-auto space-y-0.5">
            {categories.map(([cat, count]) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`w-full px-3 py-2 rounded-xl text-left text-xs font-semibold flex items-center justify-between transition-colors ${
                    active
                      ? "bg-blue-50 text-blue-700 border-l-4 border-blue-600 font-bold"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span className="truncate">{cat}</span>
                  <span className="text-[11px] font-mono opacity-75 ml-2 shrink-0">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Search & Filter + Inventory List */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search item name, barcode, SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-10 pl-8 pr-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {(["ALL", "LOW", "OUT", "IN"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-2 rounded-xl text-xs font-bold ${
                  filter === f ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                {f === "ALL" ? "All" : f === "LOW" ? "Low Stock" : f === "OUT" ? "Out of Stock" : "In Stock"}
              </button>
            ))}
          </div>
        </div>

        {/* Items List */}
        <div className="space-y-2">
          {filtered.map((it) => {
            const qty = draftStocks[it.id] ?? Number(it.stockQty || 0);
            const isDirty = (draftStocks[it.id] ?? 0) !== (savedStocks[it.id] ?? 0);
            const isSavingItem = Boolean(savingIds[it.id]);
            const thresh = Number(it.lowStockThreshold ?? 5);
            const isOut = qty <= 0;
            const isLow = qty > 0 && qty <= thresh;

            return (
              <div
                key={it.id}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border ${
                  isDirty ? "border-amber-300 bg-amber-50/40" : "border-slate-100 bg-slate-50/60"
                }`}
              >
                <div>
                  <div className="font-black text-sm text-slate-900 flex items-center gap-2 flex-wrap">
                    {it.itemName}
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                      {it.metalType}
                    </span>
                    {isDirty && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 font-bold">
                        Unsaved
                      </span>
                    )}
                    {showLowStockWarning && isOut && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold flex items-center gap-1">
                        <AlertTriangle size={10} /> Out of Stock
                      </span>
                    )}
                    {showLowStockWarning && isLow && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold flex items-center gap-1">
                        <AlertTriangle size={10} /> Low Stock
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                    {it.barcode ? `Barcode: ${it.barcode}` : "No Barcode"} {it.sku ? `• SKU: ${it.sku}` : ""} • Tunch: {it.defaultTunch}%
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
                  <div className="px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-black text-slate-800 shrink-0">
                    Stock: {it.stockQty ?? 0}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustTarget(it);
                      setAdjustType("INCREASE");
                      setAdjustQty("1");
                      setAdjustReason("Physical Count Correction");
                      setAdjustRemarks("");
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-1.5 shrink-0"
                  >
                    <SlidersHorizontal size={13} /> Adjust Stock
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePrintLabel(it)}
                    className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 flex items-center gap-1.5 shrink-0"
                  >
                    <Printer size={13} /> Print Label
                  </button>
                  <Link
                    href={`/dashboard/jewellery/inventory/${it.id}`}
                    className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold shrink-0"
                  >
                    History / 360°
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
        </div>
      </div>

      {/* Printable Barcode Label (50mm x 25mm) */}
      {labelItem && typeof document !== "undefined" && createPortal(
        <div id="jewellery-barcode-print-root" className="hidden print:flex flex-col items-center justify-center w-[50mm] h-[25mm] px-2.5 py-1 box-border text-center font-mono bg-white overflow-hidden">
          <style>{`
            @media print {
              @page { size: 50mm 25mm; margin: 0; }
              html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
              body > *:not(#jewellery-barcode-print-root) { display: none !important; }
              #jewellery-barcode-print-root { display: flex !important; }
            }
          `}</style>
          <div className="text-[10px] font-black leading-tight truncate w-full">{labelItem.itemName}</div>
          <div className="text-[8px] leading-tight mb-0.5">
            {labelItem.metalType} • Tunch {labelItem.defaultTunch}%
          </div>
          <BarcodeSvg value={labelItem.barcode || labelItem.sku || labelItem.id.slice(-6)} />
          <div className="text-[9px] font-bold tracking-wider leading-tight mt-0.5">
            {labelItem.barcode || labelItem.sku || labelItem.id.slice(-6)}
          </div>
        </div>,
        document.body
      )}
      <JewelleryItem360Modal itemId={item360Id} onClose={() => setItem360Id(null)} />

      <MobileBottomSheet
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        maxWidthClass="md:max-w-[460px]"
        title="Adjust Stock"
        subtitle={adjustTarget ? `${adjustTarget.itemName} (Current: ${adjustTarget.stockQty ?? 0})` : ""}
        footer={
          <>
            <button
              type="button"
              onClick={() => setAdjustTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={savingAdjust}
              onClick={async () => {
                if (!adjustTarget) return;
                const delta = Math.max(1, Math.floor(Number(adjustQty) || 0));
                if (!delta) {
                  toast.error("Enter a valid quantity");
                  return;
                }
                const current = Number(adjustTarget.stockQty ?? 0);
                const nextStock =
                  adjustType === "INCREASE" ? current + delta : Math.max(0, current - delta);
                setSavingAdjust(true);
                try {
                  const res = await fetch(`/api/jewellery/items/${adjustTarget.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      stockQty: nextStock,
                      reason: `${adjustReason}${adjustRemarks.trim() ? ` - ${adjustRemarks.trim()}` : ""}`,
                    }),
                  });
                  if (res.ok) {
                    toast.success("Stock adjusted & recorded in history");
                    setAdjustTarget(null);
                    loadItems();
                  } else {
                    toast.error("Failed to adjust stock");
                  }
                } catch {
                  toast.error("Network error");
                } finally {
                  setSavingAdjust(false);
                }
              }}
              className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50"
            >
              {savingAdjust ? "Saving..." : "Save Adjustment"}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setAdjustType("INCREASE");
                setAdjustReason("Opening Stock");
              }}
              className={`py-2 rounded-xl text-xs font-bold border ${
                adjustType === "INCREASE"
                  ? "bg-emerald-50 border-emerald-500 text-emerald-700"
                  : "bg-white border-slate-200 text-slate-600"
              }`}
            >
              + Increase Stock
            </button>
            <button
              type="button"
              onClick={() => {
                setAdjustType("DECREASE");
                setAdjustReason("Damage / Broken");
              }}
              className={`py-2 rounded-xl text-xs font-bold border ${
                adjustType === "DECREASE"
                  ? "bg-rose-50 border-rose-500 text-rose-700"
                  : "bg-white border-slate-200 text-slate-600"
              }`}
            >
              - Decrease Stock
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Quantity</label>
            <input
              type="number"
              min="1"
              step="1"
              value={adjustQty}
              onChange={(e) => setAdjustQty(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Reason</label>
            <select
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold"
            >
              {adjustType === "INCREASE" ? (
                <>
                  <option value="Opening Stock">Opening Stock</option>
                  <option value="Purchase / GRN">Purchase / GRN</option>
                  <option value="Sales Return">Sales Return</option>
                  <option value="Karigar / Workshop Return">Karigar / Workshop Return</option>
                  <option value="Physical Count Surplus">Physical Count Surplus</option>
                  <option value="Other">Other</option>
                </>
              ) : (
                <>
                  <option value="Damage / Broken">Damage / Broken</option>
                  <option value="Missing / Theft">Missing / Theft</option>
                  <option value="Purchase Return">Purchase Return</option>
                  <option value="Melting / Refining">Melting / Refining</option>
                  <option value="Physical Count Shortage">Physical Count Shortage</option>
                  <option value="Sample / Display">Sample / Display</option>
                  <option value="Other">Other</option>
                </>
              )}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Remarks (Optional)</label>
            <input
              type="text"
              placeholder="Optional notes..."
              value={adjustRemarks}
              onChange={(e) => setAdjustRemarks(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>
      </MobileBottomSheet>
    </div>
  );
}
