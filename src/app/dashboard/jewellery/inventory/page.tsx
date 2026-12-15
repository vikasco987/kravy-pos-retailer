"use client";

import React, { useEffect, useState, useMemo } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Package,
  Search,
  Printer,
  RefreshCw,
  MoreVertical,
  Eye,
  Pencil,
  PlusCircle,
  MinusCircle,
  Trash2,
  Maximize2,
  Minimize2,
  Download,
  ArrowLeft,
  PanelLeftOpen,
  PanelLeftClose,
  Filter,
} from "lucide-react";
import { toast } from "sonner";
import { MobileBottomSheet } from "@/components/ui/MobileBottomSheet";
import { CategoryTabPanel } from "@/components/jewellery/CategoryTabPanel";
import { useSidebar } from "@/components/SidebarContext";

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
    x += 1;
  }
  return (
    <svg viewBox={`0 0 ${x} 36`} className="w-full h-7" preserveAspectRatio="none">
      {bars.map((b, idx) => (
        <rect key={idx} x={b.x} y={0} width={b.w} height={36} fill="#000" />
      ))}
    </svg>
  );
}

export default function JewelleryInventoryPage() {
  const router = useRouter();
  const { collapsed, setCollapsed } = useSidebar();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [fullView, setFullView] = useState(false);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [mainTab, setMainTab] = useState<"PRODUCTS" | "SERVICES" | "CATEGORY" | "UNITS">("PRODUCTS");
  const [categoriesList, setCategoriesList] = useState<any[]>([]);
  const [unitsList, setUnitsList] = useState<any[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [draftCategories, setDraftCategories] = useState<string[]>([]);
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [catFilterSearch, setCatFilterSearch] = useState("");

  // Selected Item Ledger
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerSummary, setLedgerSummary] = useState<any>({});
  const [movements, setMovements] = useState<any[]>([]);
  const [txSearch, setTxSearch] = useState("");
  const [txType, setTxType] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Three-dot menu & Modals
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [viewTarget, setViewTarget] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [labelItem, setLabelItem] = useState<any | null>(null);

  // Adjust Stock (Stock In / Stock Out)
  const [adjustTarget, setAdjustTarget] = useState<any | null>(null);
  const [adjustType, setAdjustType] = useState<"INCREASE" | "DECREASE">("INCREASE");
  const [adjustQty, setAdjustQty] = useState("1");
  const [adjustReason, setAdjustReason] = useState("Opening Stock");
  const [adjustRemarks, setAdjustRemarks] = useState("");
  const [savingAdjust, setSavingAdjust] = useState(false);

  const loadItems = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/jewellery/items");
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : [];
        setItems(list);
        if (list.length > 0 && !selectedId) {
          setSelectedId(list[0].id);
        }
      }
    } catch {
      toast.error("Failed to load inventory");
    } finally {
      setLoading(false);
    }
  };

  const loadLedger = async (id: string) => {
    setLedgerLoading(true);
    try {
      const res = await fetch(`/api/jewellery/items/${id}/movements`);
      if (res.ok) {
        const data = await res.json();
        setLedgerSummary(data.summary || {});
        setMovements(Array.isArray(data.movements) ? data.movements : []);
      }
    } catch {
      toast.error("Failed to load stock history");
    } finally {
      setLedgerLoading(false);
    }
  };

  useEffect(() => {
    setCollapsed(true);
    return () => setCollapsed(false);
  }, [setCollapsed]);

  useEffect(() => {
    loadItems();
    fetch("/api/jewellery/categories").then((r) => (r.ok ? r.json() : [])).then((d) => setCategoriesList(Array.isArray(d) ? d : [])).catch(() => {});
    fetch("/api/jewellery/units").then((r) => (r.ok ? r.json() : [])).then((d) => setUnitsList(Array.isArray(d) ? d : [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (selectedId) {
      loadLedger(selectedId);
    }
  }, [selectedId]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (selectedCategories.length > 0) {
        const cat = String(it.category || "").toLowerCase();
        if (!selectedCategories.some((c) => c.toLowerCase() === cat)) return false;
      }
      if (!q) return true;
      return `${it.itemName || ""} ${it.sku || ""} ${it.barcode || ""} ${it.category || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, search, selectedCategories]);

  const selectedItem = useMemo(
    () => items.find((it) => it.id === selectedId) || null,
    [items, selectedId]
  );

  const filteredMovements = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return movements.filter((m) => {
      if (txType !== "ALL" && m.movementType !== txType) return false;
      if (fromDate && new Date(m.createdAt) < new Date(fromDate)) return false;
      if (toDate && new Date(m.createdAt) > new Date(`${toDate}T23:59:59`)) return false;
      if (q) {
        const hay = `${m.billNumber || ""} ${m.partyName || ""} ${m.reason || ""} ${m.movementType || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [movements, txSearch, txType, fromDate, toDate]);

  const handlePrintLabel = (it: any) => {
    setLabelItem(it);
    setTimeout(() => window.print(), 150);
  };

  const handleExportCsv = () => {
    if (!selectedItem) return;
    const headers = ["Date & Time", "Type", "Invoice/Ref", "Party", "Stock In", "Stock Out", "Balance", "By", "Notes"];
    const rows = filteredMovements.map((m) => {
      const chg = Number(m.quantityChanged || 0);
      return [
        new Date(m.createdAt).toLocaleString("en-IN"),
        m.movementType || "",
        m.billNumber || "",
        m.partyName || "",
        chg > 0 ? chg : 0,
        chg < 0 ? Math.abs(chg) : 0,
        m.stockAfter ?? "",
        m.createdBy || "",
        (m.reason || "").replace(/"/g, '""'),
      ]
        .map((v) => `"${v}"`)
        .join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selectedItem.itemName.replace(/\s+/g, "_")}_stock_history.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openAdjust = (it: any, type: "INCREASE" | "DECREASE") => {
    setAdjustTarget(it);
    setAdjustType(type);
    setAdjustQty("1");
    setAdjustReason(type === "INCREASE" ? "Opening Stock" : "Damage / Broken");
    setAdjustRemarks("");
    setMenuOpenId(null);
  };

  return (
    <div className="-m-4 sm:-m-6 lg:-m-8 w-[calc(100%+2rem)] sm:w-[calc(100%+3rem)] lg:w-[calc(100%+4rem)] h-[100dvh] flex flex-col bg-white print:hidden overflow-hidden">
      {/* Top Business Toolbar */}
      <div className="pl-12 pr-4 py-2 bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            title={collapsed ? "Open Sidebar" : "Close Sidebar"}
            onClick={() => setCollapsed(!collapsed)}
            className="hidden md:flex p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 shrink-0"
          >
            {collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
          </button>
          <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
          <span className="text-sm font-bold text-slate-800 truncate">Kravy Jewellery</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => router.push("/dashboard/jewellery/labels")}
            className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
          >
            <Printer size={13} /> Label Print
          </button>
          <button
            type="button"
            onClick={() => router.push("/dashboard/jewellery/select")}
            className="px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold flex items-center gap-1"
          >
            + Add Sale
          </button>
          <button
            type="button"
            onClick={() => router.push("/dashboard/jewellery/items")}
            className="px-3 py-1.5 rounded-full bg-sky-50 hover:bg-sky-100 text-blue-600 text-xs font-bold flex items-center gap-1"
          >
            + Add Purchase
          </button>
          <button
            type="button"
            title="Add Item"
            onClick={() => router.push("/dashboard/jewellery/items")}
            className="w-7 h-7 rounded-full bg-sky-50 hover:bg-sky-100 text-blue-600 text-sm font-black flex items-center justify-center"
          >
            +
          </button>
        </div>
      </div>

      {/* Horizontal Navigation Tabs */}
      <div className="grid grid-cols-4 border-b border-slate-200 bg-white shrink-0">
        {(["PRODUCTS", "SERVICES", "CATEGORY", "UNITS"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setMainTab(t)}
            className={`py-2.5 text-xs font-black tracking-wide border-b-2 transition-colors ${
              mainTab === t
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-400 hover:text-slate-700"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {mainTab === "SERVICES" && (
        <div className="flex-1 p-6 flex items-center justify-center text-xs text-slate-500">
          Jewellery Services (Polishing, Repairing, Hallmarking) — coming soon.
        </div>
      )}

      {mainTab === "CATEGORY" && (
        <CategoryTabPanel
          items={items}
          categories={categoriesList}
          onRefresh={() => {
            loadItems();
            fetch("/api/jewellery/categories").then((r) => (r.ok ? r.json() : [])).then((d) => setCategoriesList(Array.isArray(d) ? d : [])).catch(() => {});
          }}
        />
      )}

      {mainTab === "UNITS" && (
        <div className="flex-1 p-4 md:p-6 overflow-y-auto">
          <div className="max-w-2xl bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            <div className="px-4 py-2.5 bg-slate-50 text-[11px] font-black uppercase text-slate-500">
              Custom Units
            </div>
            {unitsList.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Standard units (PIECES, GRAMMES, CARAT, TOLA, RATTI) are active. Add custom units from Item Master.
              </div>
            ) : (
              unitsList.map((u) => (
                <div key={u.id} className="px-4 py-2.5 text-xs font-bold text-slate-800">
                  {u.name}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Split Screen (PRODUCTS) */}
      {mainTab === "PRODUCTS" && (
      <div className="flex-1 flex min-h-0 overflow-hidden bg-slate-50/40">
        {/* LEFT PANEL: PRODUCTS */}
        {!fullView && (
          <div
            className={`${
              mobileShowDetail ? "hidden lg:flex" : "flex"
            } w-full lg:w-[310px] xl:w-[340px] bg-white border-r border-slate-200 flex-col shrink-0`}
          >
            <div className="p-3 border-b border-slate-100 flex items-center gap-2">
              <div className="relative flex-1">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search products..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-blue-500"
                />
              </div>
              <button
                type="button"
                title="Filter by Category"
                onClick={() => {
                  setDraftCategories(selectedCategories);
                  setCatFilterSearch("");
                  setFilterModalOpen(true);
                }}
                className={`relative p-2 rounded-xl border text-xs font-bold shrink-0 transition-colors ${
                  selectedCategories.length > 0
                    ? "bg-blue-50 border-blue-500 text-blue-600"
                    : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Filter size={15} />
                {selectedCategories.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-blue-600 text-white text-[9px] font-black flex items-center justify-center">
                    {selectedCategories.length}
                  </span>
                )}
              </button>
            </div>

            <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[10px] font-black uppercase text-slate-400">
              <span>Item</span>
              <span>Qty</span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {loading ? (
                <div className="p-6 text-center text-xs text-slate-400">Loading products...</div>
              ) : filteredItems.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">No products found.</div>
              ) : (
                filteredItems.map((it) => {
                  const isSelected = it.id === selectedId;
                  const qty = Number(it.stockQty ?? 0);
                  const low = qty > 0 && qty <= Number(it.lowStockThreshold ?? 5);
                  return (
                    <div
                      key={it.id}
                      onClick={() => {
                        setSelectedId(it.id);
                        setMobileShowDetail(true);
                        setMenuOpenId(null);
                      }}
                      className={`relative px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        isSelected ? "bg-sky-50/90 border-l-4 border-blue-600" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-900 truncate">{it.itemName}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {it?.metalType || "GOLD"} • {it?.category || "Other"}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`text-xs font-black font-mono ${
                            qty <= 0 ? "text-rose-600" : low ? "text-amber-600" : "text-emerald-600"
                          }`}
                        >
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuOpenId((prev) => (prev === it.id ? null : it.id));
                          }}
                          className="p-1 rounded-lg hover:bg-slate-200/70 text-slate-500"
                        >
                          <MoreVertical size={14} />
                        </button>
                      </div>

                      {menuOpenId === it.id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-3 top-10 z-30 w-44 bg-white border border-slate-200 rounded-xl shadow-xl py-1 text-xs font-semibold text-slate-700"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setViewTarget(it);
                              setMenuOpenId(null);
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                          >
                            <Eye size={13} /> View Item
                          </button>
                          <button
                            type="button"
                            onClick={() => router.push("/dashboard/jewellery/items")}
                            className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                          >
                            <Pencil size={13} /> Edit Item
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handlePrintLabel(it);
                              setMenuOpenId(null);
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                          >
                            <Printer size={13} /> Print Label
                          </button>
                          <button
                            type="button"
                            onClick={() => openAdjust(it, "INCREASE")}
                            className="w-full px-3 py-2 text-left hover:bg-emerald-50 text-emerald-700 flex items-center gap-2"
                          >
                            <PlusCircle size={13} /> Stock In
                          </button>
                          <button
                            type="button"
                            onClick={() => openAdjust(it, "DECREASE")}
                            className="w-full px-3 py-2 text-left hover:bg-rose-50 text-rose-700 flex items-center gap-2"
                          >
                            <MinusCircle size={13} /> Stock Out
                          </button>
                          <div className="my-1 border-t border-slate-100" />
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteTarget(it);
                              setMenuOpenId(null);
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-rose-50 text-rose-600 flex items-center gap-2"
                          >
                            <Trash2 size={13} /> Delete Item
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* RIGHT PANEL: PRODUCT DETAILS & HISTORY */}
        <div
          className={`${
            mobileShowDetail || fullView ? "flex" : "hidden lg:flex"
          } flex-1 flex-col min-w-0 overflow-y-auto p-2 md:p-3 space-y-2.5`}
        >
          {!selectedItem ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
              Select a product from the left list to view details and stock history.
            </div>
          ) : (
            <>
              {/* Mobile Back */}
              <div className="lg:hidden flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setMobileShowDetail(false)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 flex items-center gap-1"
                >
                  <ArrowLeft size={13} /> Back to Products
                </button>
              </div>

              {/* Product Header Card */}
              <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {selectedItem.imageUrl ? (
                      <img
                        src={selectedItem.imageUrl}
                        alt={selectedItem.itemName}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">
                        <Package size={20} />
                      </div>
                    )}
                    <div>
                      <h2 className="text-base font-black text-slate-900">{selectedItem.itemName}</h2>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {selectedItem?.metalType || "GOLD"} • {selectedItem?.defaultTunch ?? 91.6}% • {selectedItem?.category || "Other"}
                        {selectedItem.sku ? ` • SKU: ${selectedItem.sku}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Current Stock</div>
                    <div className="text-xl font-black text-emerald-600">
                      {selectedItem.stockQty ?? 0}{" "}
                      <span className="text-xs font-semibold text-slate-500">{selectedItem.unit || "PCS"}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100">
                  <div className="p-2.5 rounded-xl bg-slate-50">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Opening</div>
                    <div className="text-sm font-black text-slate-800">
                      {selectedItem.openingQty ?? ledgerSummary?.openingStock ?? 0}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50/60">
                    <div className="text-[10px] font-bold uppercase text-emerald-700">Stock In</div>
                    <div className="text-sm font-black text-emerald-700">+{ledgerSummary?.totalStockIn ?? 0}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-rose-50/60">
                    <div className="text-[10px] font-bold uppercase text-rose-700">Stock Out</div>
                    <div className="text-sm font-black text-rose-700">-{ledgerSummary?.totalStockOut ?? 0}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-blue-50/60">
                    <div className="text-[10px] font-bold uppercase text-blue-700">Total Sold</div>
                    <div className="text-sm font-black text-blue-700">{ledgerSummary?.totalSold ?? 0}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-100">
                    <div className="text-[10px] font-bold uppercase text-slate-500">Current</div>
                    <div className="text-sm font-black text-slate-900">{selectedItem.stockQty ?? 0}</div>
                  </div>
                </div>
              </div>

              {/* Transactions Table */}
              <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2.5 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">Transactions</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="Search invoice, party..."
                      value={txSearch}
                      onChange={(e) => setTxSearch(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                    />
                    <select
                      value={txType}
                      onChange={(e) => setTxType(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                    >
                      <option value="ALL">All Types</option>
                      <option value="OPENING_STOCK">Opening Stock</option>
                      <option value="SALE">Sale</option>
                      <option value="PURCHASE">Purchase</option>
                      <option value="MANUAL_STOCK_IN">Stock In</option>
                      <option value="MANUAL_STOCK_OUT">Stock Out</option>
                    </select>
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 text-xs"
                    />
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 text-xs"
                    />
                  </div>
                </div>

                {ledgerLoading ? (
                  <div className="py-10 text-center text-xs text-slate-400">Loading transactions...</div>
                ) : filteredMovements.length === 0 ? (
                  <div className="py-10 text-center space-y-2">
                    <p className="text-xs text-slate-400">No stock movements found for this item.</p>
                    <button
                      type="button"
                      onClick={() => openAdjust(selectedItem, "INCREASE")}
                      className="px-3.5 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
                    >
                      + Add Stock In
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-[10px] font-black uppercase text-slate-400">
                          <th className="py-2 px-2.5 border-r border-slate-200">Date &amp; Time</th>
                          <th className="py-2 px-2.5 border-r border-slate-200">Type</th>
                          <th className="py-2 px-2.5 border-r border-slate-200">Invoice / Ref</th>
                          <th className="py-2 px-2.5 border-r border-slate-200">Party</th>
                          <th className="py-2 px-2.5 border-r border-slate-200 text-right">In (+)</th>
                          <th className="py-2 px-2.5 border-r border-slate-200 text-right">Out (-)</th>
                          <th className="py-2 px-2.5 border-r border-slate-200 text-right">Balance</th>
                          <th className="py-2 px-2.5">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {filteredMovements.map((m) => {
                          const chg = Number(m.quantityChanged || 0);
                          const dt = new Date(m.createdAt);
                          return (
                            <tr key={m.id} className="even:bg-slate-50/60 hover:bg-sky-50/50 transition-colors">
                              <td className="py-2.5 px-3 whitespace-nowrap min-w-[125px] border-r border-slate-200">
                                <div className="font-bold text-slate-800">
                                  {dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {dt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
                                </div>
                              </td>
                              <td className="py-2 px-2.5 font-bold text-slate-800 border-r border-slate-200">{m.movementType}</td>
                              <td className="py-2 px-2.5 font-mono text-slate-600 border-r border-slate-200">{m.billNumber || "-"}</td>
                              <td className="py-2 px-2.5 text-slate-700 border-r border-slate-200">{m.partyName || "-"}</td>
                              <td className="py-2 px-2.5 text-right font-bold text-emerald-600 border-r border-slate-200">
                                {chg > 0 ? `+${chg}` : "-"}
                              </td>
                              <td className="py-2 px-2.5 text-right font-bold text-rose-600 border-r border-slate-200">
                                {chg < 0 ? `-${Math.abs(chg)}` : "-"}
                              </td>
                              <td className="py-2 px-2.5 text-right font-black text-slate-900 border-r border-slate-200">
                                {m.stockAfter ?? "-"}
                              </td>
                              <td className="py-2 px-2.5 text-slate-500 max-w-[180px] truncate" title={m.reason || ""}>
                                {m.reason || "-"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      )}

      {/* View Item Modal */}
      <MobileBottomSheet
        open={Boolean(viewTarget)}
        onClose={() => setViewTarget(null)}
        maxWidthClass="md:max-w-[480px]"
        title={viewTarget?.itemName || "Item Details"}
      >
        {viewTarget && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <div><span className="text-slate-400 block">Category</span><strong>{viewTarget.category}</strong></div>
              <div><span className="text-slate-400 block">Metal / Tunch</span><strong>{viewTarget?.metalType || "GOLD"} • {viewTarget?.defaultTunch ?? 91.6}%</strong></div>
              <div><span className="text-slate-400 block">SKU</span><strong>{viewTarget.sku || "-"}</strong></div>
              <div><span className="text-slate-400 block">Barcode</span><strong>{viewTarget.barcode || "-"}</strong></div>
              <div><span className="text-slate-400 block">Current Stock</span><strong>{viewTarget.stockQty ?? 0} {viewTarget.unit || "PCS"}</strong></div>
              <div><span className="text-slate-400 block">Sale Price</span><strong>₹{Number(viewTarget.salePrice || 0).toLocaleString("en-IN")}</strong></div>
            </div>
          </div>
        )}
      </MobileBottomSheet>

      {/* Delete Confirmation Modal */}
      <MobileBottomSheet
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        maxWidthClass="md:max-w-[400px]"
        title="Delete Item"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={async () => {
                if (!deleteTarget) return;
                setDeleting(true);
                try {
                  const res = await fetch(`/api/jewellery/items/${deleteTarget.id}`, { method: "DELETE" });
                  if (res.ok) {
                    toast.success("Item deleted");
                    setDeleteTarget(null);
                    if (selectedId === deleteTarget.id) setSelectedId(null);
                    loadItems();
                  } else {
                    toast.error("Failed to delete item");
                  }
                } finally {
                  setDeleting(false);
                }
              }}
              className="px-5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold disabled:opacity-50"
            >
              {deleting ? "Deleting..." : "Delete"}
            </button>
          </>
        }
      >
        <p className="text-xs text-slate-600">
          Are you sure you want to delete <strong>{deleteTarget?.itemName}</strong>?
        </p>
      </MobileBottomSheet>

      {/* Stock In / Stock Out Modal */}
      <MobileBottomSheet
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        maxWidthClass="md:max-w-[440px]"
        title={adjustType === "INCREASE" ? "Stock In (Add Stock)" : "Stock Out (Remove Stock)"}
        subtitle={adjustTarget ? `${adjustTarget.itemName} (Current: ${adjustTarget.stockQty ?? 0})` : ""}
        footer={
          <>
            <button
              type="button"
              onClick={() => setAdjustTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={savingAdjust}
              onClick={async () => {
                if (!adjustTarget) return;
                const delta = Math.max(1, Math.floor(Number(adjustQty) || 0));
                const current = Number(adjustTarget.stockQty ?? 0);
                const nextStock = adjustType === "INCREASE" ? current + delta : Math.max(0, current - delta);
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
                    toast.success("Stock updated");
                    setAdjustTarget(null);
                    loadItems();
                    if (selectedId === adjustTarget.id) loadLedger(adjustTarget.id);
                  } else {
                    toast.error("Failed to update stock");
                  }
                } finally {
                  setSavingAdjust(false);
                }
              }}
              className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold disabled:opacity-50"
            >
              {savingAdjust ? "Saving..." : "Save"}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Quantity</label>
            <input
              type="number"
              min="1"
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
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Notes (Optional)</label>
            <input
              type="text"
              placeholder="Optional remarks..."
              value={adjustRemarks}
              onChange={(e) => setAdjustRemarks(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>
      </MobileBottomSheet>

      {/* Filter Products by Category Modal */}
      <MobileBottomSheet
        open={filterModalOpen}
        onClose={() => setFilterModalOpen(false)}
        maxWidthClass="md:max-w-[420px]"
        title="Filter Products"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setDraftCategories([]);
                setSelectedCategories([]);
                setFilterModalOpen(false);
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedCategories(draftCategories);
                setFilterModalOpen(false);
              }}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              Apply Filters
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search category..."
              value={catFilterSearch}
              onChange={(e) => setCatFilterSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl">
            <label className="px-3.5 py-2.5 flex items-center gap-2.5 cursor-pointer hover:bg-slate-50 text-xs font-bold text-slate-800">
              <input
                type="checkbox"
                checked={draftCategories.length === 0}
                onChange={() => setDraftCategories([])}
              />
              <span>All Categories</span>
            </label>
            {categoriesList
              .filter((c) => String(c.name || "").toLowerCase().includes(catFilterSearch.trim().toLowerCase()))
              .map((c) => {
                const checked = draftCategories.includes(c.name);
                return (
                  <label
                    key={c.id}
                    className="px-3.5 py-2.5 flex items-center gap-2.5 cursor-pointer hover:bg-slate-50 text-xs font-semibold text-slate-700"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        setDraftCategories((prev) =>
                          e.target.checked ? [...prev, c.name] : prev.filter((x) => x !== c.name)
                        );
                      }}
                    />
                    <span>{c.name}</span>
                  </label>
                );
              })}
            {categoriesList.filter((c) =>
              String(c.name || "").toLowerCase().includes(catFilterSearch.trim().toLowerCase())
            ).length === 0 && (
              <div className="py-4 text-center text-xs text-slate-400">No matching category found.</div>
            )}
          </div>
        </div>
      </MobileBottomSheet>

      {/* Portal Barcode Print */}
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
            {labelItem?.metalType || "GOLD"} • Tunch {labelItem?.defaultTunch ?? 91.6}%
          </div>
          <BarcodeSvg value={labelItem.barcode || labelItem.sku || labelItem.id.slice(-6)} />
          <div className="text-[9px] font-bold tracking-wider leading-tight mt-0.5">
            {labelItem.barcode || labelItem.sku || labelItem.id.slice(-6)}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
