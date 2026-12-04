"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Search, Gem, Check, ArrowRight, ShoppingBag, X } from "lucide-react";
import { toast } from "sonner";

export default function JewellerySelectPage() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [metalFilter, setMetalFilter] = useState<"ALL" | "GOLD" | "SILVER">("ALL");
  const [activeCategory, setActiveCategory] = useState("All");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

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
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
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
    () => items.filter((it) => selectedIds.includes(it.id)),
    [items, selectedIds]
  );

  const handleNext = () => {
    if (selectedItems.length === 0) {
      toast.error("Please select at least one Jewellery item");
      return;
    }
    sessionStorage.setItem("jewellery_selected_items", JSON.stringify(selectedItems));
    router.push("/dashboard/jewellery");
  };

  return (
    <div className="flex flex-col h-[calc(100vh-64px)] bg-slate-50">
      {/* Top Bar: Search + Metal Filter */}
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex flex-wrap items-center gap-3 shrink-0">
        <div className="flex items-center gap-2 font-black text-slate-900 text-base mr-2">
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
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left Category Rail (Dynamic from actual active items) */}
        <aside className="w-40 md:w-52 bg-white border-r border-slate-200 overflow-y-auto p-2 space-y-1 shrink-0">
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
        <main className="flex-1 overflow-y-auto p-4 pb-28">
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
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-4 py-3 shadow-2xl z-30 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <ShoppingBag size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black text-slate-900">
              {selectedItems.length} {selectedItems.length === 1 ? "Item" : "Items"} Selected
            </div>
            <div className="text-[11px] text-slate-500 truncate max-w-md">
              {selectedItems.map((i) => i.itemName).join(", ") || "Tap items above to select"}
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

        <button
          type="button"
          onClick={handleNext}
          className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black flex items-center gap-2 shadow-lg shrink-0"
        >
          <span>Next</span>
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}
