"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Search, Gem, Check, ArrowRight, ShoppingBag, X, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useBarcodeScanner } from "@/hooks/useBarcodeScanner";

export default function JewellerySelectPage() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [metalFilter, setMetalFilter] = useState<"ALL" | "GOLD" | "SILVER">("ALL");
  const [activeCategory, setActiveCategory] = useState("All");
  const [selectedParty, setSelectedParty] = useState<any | null>(null);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [parties, setParties] = useState<any[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [newCustName, setNewCustName] = useState("");
  const [newCustPhone, setNewCustPhone] = useState("");
  const [creatingCust, setCreatingCust] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedQtyMap, setSelectedQtyMap] = useState<Record<string, number>>({});

  useEffect(() => {
    fetch("/api/jewellery/items")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        const active = Array.isArray(data) ? data.filter((i: any) => i.isActive !== false) : [];
        setItems(active);
      })
      .catch(() => toast.error("Failed to load jewellery items"))
      .finally(() => setLoading(false));

    try {
      const prev = sessionStorage.getItem("jewellery_selected_items");
      if (prev) {
        const parsed = JSON.parse(prev);
        if (Array.isArray(parsed)) {
          setSelectedIds(parsed.map((p: any) => p.id).filter(Boolean));
        }
      }
    } catch {}
  }, []);

  // Dynamic categories derived from actual active items (no hardcoded dummy categories)
  const dynamicCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const it of items) {
      const cat = (it.category || "Other Items").trim();
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    const list = Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
    return [{ name: "All", count: items.length }, ...list];
  }, [items]);

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        setSelectedQtyMap((q) => {
          const next = { ...q };
          delete next[id];
          return next;
        });
        return prev.filter((x) => x !== id);
      } else {
        setSelectedQtyMap((q) => ({ ...q, [id]: 1 }));
        return [...prev, id];
      }
    });
  };

  const changeQty = (id: string, delta: number) => {
    const cur = selectedQtyMap[id] || 0;
    const next = cur + delta;
    if (next <= 0) {
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      setSelectedQtyMap((q) => {
        const copy = { ...q };
        delete copy[id];
        return copy;
      });
    } else {
      if (!selectedIds.includes(id)) setSelectedIds((prev) => [...prev, id]);
      setSelectedQtyMap((q) => ({ ...q, [id]: next }));
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      const matchesSearch = it.itemName.toLowerCase().includes(search.toLowerCase());
      const matchesMetal = metalFilter === "ALL" || it.metalType === metalFilter;
      const matchesCategory =
        activeCategory === "All" ||
        (it.category || "Other Items").toLowerCase() === activeCategory.toLowerCase();
      return matchesSearch && matchesMetal && matchesCategory;
    });
  }, [items, search, metalFilter, activeCategory]);

  const selectedItems = useMemo(
    () =>
      items
        .filter((it) => selectedIds.includes(it.id))
        .map((it) => ({ ...it, quantity: selectedQtyMap[it.id] || 1 })),
    [items, selectedIds, selectedQtyMap]
  );

  const totalSelectedQty = useMemo(
    () => selectedItems.reduce((s, it) => s + (it.quantity || 1), 0),
    [selectedItems]
  );

  const [navigating, setNavigating] = useState(false);

  useBarcodeScanner((code) => {
    const clean = code.trim().toLowerCase();
    if (!clean) return;
    const match = items.find(
      (it: any) =>
        (it.barcode && String(it.barcode).toLowerCase() === clean) ||
        (it.sku && String(it.sku).toLowerCase() === clean)
    );
    if (!match) {
      toast.error(`Item not found for barcode: ${code}`);
      return;
    }
    setSelectedIds((prev) => [...prev, match.id]);
    toast.success(`Added ${match.itemName} (${code})`);
  });

  const handleNext = () => {
    if (navigating) return;
    if (selectedItems.length === 0) {
      toast.error("Please select at least one Jewellery item");
      return;
    }
    setNavigating(true);
    sessionStorage.setItem("jewellery_selected_items", JSON.stringify(selectedItems));
    router.push("/dashboard/jewellery");
  };

  return (
    <div data-jewellery-page="true" className="flex flex-col h-[calc(100vh-64px)] bg-slate-50">
      {/* Top Bar: Search + Metal Filter */}
      <div className="bg-white border-b border-slate-200 px-3 md:px-4 py-3 flex flex-wrap items-center gap-3 shrink-0">
        <div className="flex items-center gap-2 font-black text-slate-900 text-base mr-2 pl-12 md:pl-0">
          <Gem className="text-amber-500" size={20} />
          <span>Select Jewellery Items</span>
        </div>

        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search size={14} className="absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            placeholder="Search Ring, Chain, Payal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && search.trim()) {
                e.preventDefault();
                const clean = search.trim().toLowerCase();
                const match = items.find(
                  (it: any) =>
                    (it.barcode && String(it.barcode).toLowerCase() === clean) ||
                    (it.sku && String(it.sku).toLowerCase() === clean)
                );
                if (!match) {
                  toast.error(`Item not found for barcode: ${search.trim()}`);
                  return;
                }
                setSelectedIds((prev) => [...prev, match.id]);
                toast.success(`Added ${match.itemName} (${search.trim()})`);
                setSearch("");
              }
            }}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white outline-none"
          />
        </div>

        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          {(["ALL", "GOLD", "SILVER"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMetalFilter(m)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                metalFilter === m ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Categories Sidebar + Item Cards Grid */}
      <div className="flex flex-1 flex-col md:flex-row min-h-0 overflow-hidden">
        {/* Mobile Horizontal Category Bar */}
        <div className="flex md:hidden items-center gap-1.5 overflow-x-auto px-4 py-2.5 bg-white border-b border-slate-200 shrink-0">
          {dynamicCategories.map((cat) => {
            const isActive = activeCategory === cat.name;
            return (
              <button
                key={`mob-${cat.name}`}
                type="button"
                onClick={() => setActiveCategory(cat.name)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                  isActive
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {cat.name} ({cat.count})
              </button>
            );
          })}
        </div>

        {/* Left Category Rail (Dynamic from actual active items) */}
        <aside className="hidden md:block w-52 bg-white border-r border-slate-200 overflow-y-auto p-2 space-y-1 shrink-0">
          {dynamicCategories.map((cat) => {
            const isActive = activeCategory === cat.name;
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => setActiveCategory(cat.name)}
                className={`w-full flex items-center justify-between text-left px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  isActive
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span className="truncate">{cat.name}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                  isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                }`}>
                  {cat.count}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Right Items Grid */}
        <main className="flex-1 overflow-y-auto p-4 pb-40 md:pb-28">
          {loading ? (
            <div className="text-center py-20 text-slate-400 text-sm">Loading Jewellery catalog...</div>
          ) : filteredItems.length === 0 ? (
            <div className="text-center py-20 text-slate-400 text-sm">
              No items found. Add items in <strong>Jewellery Items</strong> first.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
              {filteredItems.map((it) => {
                const isSelected = selectedIds.includes(it.id);
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => toggleItem(it.id)}
                    className={`text-left p-3.5 rounded-2xl border transition-all relative flex flex-col justify-between gap-2 ${
                      isSelected
                        ? "bg-amber-50 border-amber-500 ring-2 ring-amber-400/30 shadow-md"
                        : "bg-white border-slate-200 hover:border-slate-300 shadow-xs"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                          it.metalType === "GOLD"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-200 text-slate-800"
                        }`}
                      >
                        {it.metalType}
                      </span>
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                          isSelected
                            ? "bg-amber-500 border-amber-500 text-white"
                            : "border-slate-300 bg-white"
                        }`}
                      >
                        {isSelected && <Check size={12} strokeWidth={3} />}
                      </div>

                    </div>


                    {/* Top Image Container (object-contain) */}
                    <div className="w-full h-24 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center overflow-hidden">
                      {it.imageUrl ? (
                        <img
                          src={it.imageUrl}
                          alt={it.itemName}
                          loading="lazy"
                          className="w-full h-full object-contain p-1"
                        />
                      ) : (
                        <Gem size={26} className="text-slate-300" />
                      )}
                    </div>


                    <div className="min-w-0">
                      <div className="font-black text-sm text-slate-900 line-clamp-2">{it.itemName}</div>
                      <div className="text-[10px] text-slate-400 font-semibold mt-0.5">
                        {it.category || "Other Items"}
                      </div>

                    </div>


                    {isSelected && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="mt-2 flex items-center justify-between bg-amber-50 border border-amber-200 rounded-xl px-2 py-1"
                      >
                        <button
                          type="button"
                          onClick={() => changeQty(it.id, -1)}
                          className="w-7 h-7 rounded-lg bg-white border border-amber-200 font-black text-sm flex items-center justify-center hover:bg-amber-100"
                        >
                          -
                        </button>
                        <span className="text-xs font-black text-amber-900">
                          Qty: {selectedQtyMap[it.id] || 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => changeQty(it.id, 1)}
                          className="w-7 h-7 rounded-lg bg-white border border-amber-200 font-black text-sm flex items-center justify-center hover:bg-amber-100"
                        >
                          +
                        </button>
                      </div>
                    )}

                    <div className="pt-1.5 flex items-center justify-between">
                      {Number(it.stockQty ?? 0) <= 0 ? (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-rose-100 text-rose-700 border border-rose-200">
                          Out of Stock (0)
                        </span>
                      ) : Number(it.stockQty ?? 0) <= Number(it.lowStockThreshold ?? 5) ? (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-amber-100 text-amber-800 border border-amber-200">
                          Low Stock ({it.stockQty} left)
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Stock: {it.stockQty}
                        </span>
                      )}
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-mono text-slate-600">
                      <span>Tunch: <strong>{Number(it.defaultTunch).toFixed(1)}%</strong></span>
                      <span>
                        Lab: <strong>
                          {it.defaultLabourType === "PER_GRAM"
                            ? `₹${it.defaultLabourRate}/g`
                            : it.defaultLabourType === "PERCENT"
                            ? `${it.defaultLabourRate}%`
                            : `₹${it.defaultLabourRate}`}
                        </strong>
                      </span>
                    </div>

                  </button>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* Floating Bottom Cart Summary & Next Button */}
      <div className="sticky bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200 px-3 md:px-6 py-2.5 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] z-30 flex items-center justify-between gap-2 md:gap-4">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="hidden sm:flex w-9 h-9 rounded-xl bg-amber-100 text-amber-700 items-center justify-center shrink-0">
            <ShoppingBag size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black text-slate-900 truncate">
              {selectedItems.length} {selectedItems.length === 1 ? "Item" : "Items"} ({totalSelectedQty} Qty)
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-500 truncate max-w-[140px] sm:max-w-md">
              {selectedItems.map((i) => i.itemName).join(", ") || "Tap items above"}
            </div>
          </div>
          {selectedItems.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-[11px] font-bold text-rose-500 hover:underline flex items-center gap-0.5 shrink-0"
            >
              <X size={12} /> Clear
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowCustomerModal(true);
              if (parties.length === 0) {
                fetch("/api/parties")
                  .then((r) => (r.ok ? r.json() : []))
                  .then((d) => setParties(Array.isArray(d) ? d : d?.parties || []))
                  .catch(() => {});
              }
            }}
            className="inline-flex items-center gap-1 px-2.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-xs font-bold hover:bg-slate-100"
          >
            <UserPlus size={14} />
            <span className="max-w-[85px] truncate">
              {selectedParty ? selectedParty.name : "Add Customer"}
            </span>
          </button>
          <button
            type="button"
            disabled={navigating}
            onClick={() => {
              if (selectedParty) {
                sessionStorage.setItem("kravy_jewellery_selected_party", JSON.stringify(selectedParty));
              }
              handleNext();
            }}
            className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-black flex items-center gap-2 shadow-lg shrink-0"
          >
            <span>{navigating ? "Opening..." : "Next"}</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      {/* Customer Selection Modal */}
      {showCustomerModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md max-h-[80vh] flex flex-col p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">Select Customer</h3>
              <button type="button" onClick={() => setShowCustomerModal(false)} className="p-1 rounded-lg hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>
            <input
              type="text"
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              placeholder="Search by name or phone..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <div className="flex-1 overflow-y-auto space-y-1.5 min-h-[120px]">
              {parties
                .filter((p) => `${p.name} ${p.phone || ""}`.toLowerCase().includes(customerSearch.toLowerCase()))
                .slice(0, 30)
                .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedParty(p);
                      setShowCustomerModal(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-100 hover:bg-slate-50 text-left"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900">{p.name}</div>
                      <div className="text-[11px] text-slate-500">{p.phone || "No phone"}</div>
                    </div>

                    <span className="text-[11px] font-bold text-indigo-600">Select</span>
                  </button>
                ))}
              {parties.filter((p) => `${p.name} ${p.phone || ""}`.toLowerCase().includes(customerSearch.toLowerCase())).length === 0 && (
                <div className="py-4 text-center text-xs text-slate-500">
                  No matching customer found. Add new below.
                </div>
              )}
            </div>

            {/* Quick Create New Customer */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const name = (newCustName || customerSearch).trim();
                if (!name) return toast.error("Enter customer name");
                setCreatingCust(true);
                try {
                  const res = await fetch("/api/jewellery/parties", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name, phone: newCustPhone.trim() }),
                  });
                  const data = await res.json();
                  if (res.ok && data.party) {
                    setParties((prev) => [data.party, ...prev]);
                    setSelectedParty(data.party);
                    setShowCustomerModal(false);
                    setNewCustName("");
                    setNewCustPhone("");
                    toast.success(`Added & selected ${data.party.name}`);
                  } else {
                    toast.error(data.error || "Failed to add customer");
                  }
                } catch {
                  toast.error("Network error");
                } finally {
                  setCreatingCust(false);
                }
              }}
              className="border-t border-slate-200 pt-3 space-y-2"
            >
              <div className="text-[11px] font-black uppercase text-slate-600">+ Add New Customer</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newCustName || customerSearch}
                  onChange={(e) => setNewCustName(e.target.value)}
                  placeholder="Customer Name *"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <input
                  type="text"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  placeholder="Mobile Number"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={creatingCust}
                className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50"
              >
                {creatingCust ? "Saving..." : "Save & Select Customer"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
