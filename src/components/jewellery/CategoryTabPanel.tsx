"use client";

import React, { useMemo, useState } from "react";
import { Search, Plus, MoreVertical, Pencil, Trash2, ArrowRightLeft } from "lucide-react";
import { toast } from "sonner";
import { MobileBottomSheet } from "@/components/ui/MobileBottomSheet";

interface CategoryTabPanelProps {
  items: any[];
  categories: any[];
  onRefresh: () => void;
}

const UNASSIGNED = "__UNASSIGNED__";

export function CategoryTabPanel({ items, categories, onRefresh }: CategoryTabPanelProps) {
  const [catSearch, setCatSearch] = useState("");
  const [selectedCat, setSelectedCat] = useState<string>(categories[0]?.name || UNASSIGNED);
  const [itemSearch, setItemSearch] = useState("");
  const [menuOpenCat, setMenuOpenCat] = useState<string | null>(null);

  // Add / Edit Category Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<any | null>(null);
  const [catNameInput, setCatNameInput] = useState("");
  const [savingCat, setSavingCat] = useState(false);

  // Move To This Category Modal
  const [moveModalOpen, setMoveModalOpen] = useState(false);
  const [moveSearch, setMoveSearch] = useState("");
  const [selectedMoveIds, setSelectedMoveIds] = useState<string[]>([]);
  const [moving, setMoving] = useState(false);

  const catNamesSet = useMemo(
    () => new Set(categories.map((c) => String(c.name || "").toLowerCase())),
    [categories]
  );

  const unassignedItems = useMemo(
    () =>
      items.filter((it) => {
        const c = String(it.category || "").trim();
        return !c || c === "Other Items" || !catNamesSet.has(c.toLowerCase());
      }),
    [items, catNamesSet]
  );

  const filteredCategories = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => String(c.name || "").toLowerCase().includes(q));
  }, [categories, catSearch]);

  const activeCategoryItems = useMemo(() => {
    const base =
      selectedCat === UNASSIGNED
        ? unassignedItems
        : items.filter((it) => String(it.category || "").toLowerCase() === selectedCat.toLowerCase());
    const q = itemSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter((it) => String(it.itemName || "").toLowerCase().includes(q));
  }, [items, unassignedItems, selectedCat, itemSearch]);

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = catNameInput.trim();
    if (!clean) return toast.error("Category name is required");
    setSavingCat(true);
    try {
      const res = await fetch(
        editingCat ? `/api/jewellery/categories/${editingCat.id}` : "/api/jewellery/categories",
        {
          method: editingCat ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: clean }),
        }
      );
      if (res.ok) {
        toast.success(editingCat ? "Category updated" : "Category added");
        setSelectedCat(clean);
        setCatModalOpen(false);
        setEditingCat(null);
        setCatNameInput("");
        onRefresh();
      } else {
        const err = await res.json();
        toast.error(err?.error || "Failed to save category");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (cat: any) => {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    try {
      const res = await fetch(`/api/jewellery/categories/${cat.id}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Category deleted");
        if (selectedCat === cat.name) setSelectedCat(UNASSIGNED);
        onRefresh();
      } else {
        const err = await res.json();
        toast.error(err?.error || "Failed to delete category");
      }
    } catch {
      toast.error("Network error");
    }
  };

  const moveCandidates = useMemo(() => {
    const q = moveSearch.trim().toLowerCase();
    return items.filter((it) => !q || String(it.itemName || "").toLowerCase().includes(q));
  }, [items, moveSearch]);

  const handleConfirmMove = async () => {
    if (selectedMoveIds.length === 0 || selectedCat === UNASSIGNED) return;
    setMoving(true);
    try {
      await Promise.all(
        selectedMoveIds.map((id) =>
          fetch(`/api/jewellery/items/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ category: selectedCat }),
          })
        )
      );
      toast.success(`Moved ${selectedMoveIds.length} item(s) to ${selectedCat}`);
      setMoveModalOpen(false);
      setSelectedMoveIds([]);
      onRefresh();
    } catch {
      toast.error("Failed to move items");
    } finally {
      setMoving(false);
    }
  };

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden bg-slate-50/40">
      {/* LEFT PANEL: CATEGORY LIST */}
      <div className="w-full lg:w-[300px] xl:w-[330px] bg-white border-r border-slate-200 flex flex-col shrink-0">
        <div className="p-3 border-b border-slate-100 flex items-center gap-2">
          <div className="relative flex-1">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search category..."
              value={catSearch}
              onChange={(e) => setCatSearch(e.target.value)}
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold focus:outline-none focus:border-blue-500"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingCat(null);
              setCatNameInput("");
              setCatModalOpen(true);
            }}
            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1 shrink-0"
          >
            <Plus size={13} /> Add Category
          </button>
        </div>

        <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[10px] font-black uppercase text-slate-400">
          <span>Category</span>
          <span>Item</span>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {/* Special system category */}
          <div
            onClick={() => setSelectedCat(UNASSIGNED)}
            className={`px-3 py-2.5 flex items-center justify-between cursor-pointer text-xs ${
              selectedCat === UNASSIGNED ? "bg-sky-50 border-l-4 border-blue-600 font-bold" : "hover:bg-slate-50"
            }`}
          >
            <span className="truncate text-slate-700">Items not in any Category</span>
            <span className="font-mono font-bold text-slate-600">{unassignedItems.length}</span>
          </div>

          {filteredCategories.map((c) => {
            const count = items.filter((it) => String(it.category || "").toLowerCase() === String(c.name || "").toLowerCase()).length;
            const active = selectedCat === c.name;
            return (
              <div
                key={c.id}
                onClick={() => {
                  setSelectedCat(c.name);
                  setMenuOpenCat(null);
                }}
                className={`relative px-3 py-2.5 flex items-center justify-between cursor-pointer text-xs ${
                  active ? "bg-sky-50 border-l-4 border-blue-600 font-bold" : "hover:bg-slate-50"
                }`}
              >
                <span className="truncate text-slate-800">{c.name}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono font-bold text-slate-600">{count}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuOpenCat((p) => (p === c.id ? null : c.id));
                    }}
                    className="p-1 rounded hover:bg-slate-200/70 text-slate-500"
                  >
                    <MoreVertical size={13} />
                  </button>
                </div>

                {menuOpenCat === c.id && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-3 top-9 z-30 w-36 bg-white border border-slate-200 rounded-xl shadow-xl py-1 text-xs font-semibold text-slate-700"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCat(c);
                        setCatNameInput(c.name);
                        setCatModalOpen(true);
                        setMenuOpenCat(null);
                      }}
                      className="w-full px-3 py-1.5 text-left hover:bg-slate-50 flex items-center gap-2"
                    >
                      <Pencil size={12} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleDeleteCategory(c);
                        setMenuOpenCat(null);
                      }}
                      className="w-full px-3 py-1.5 text-left hover:bg-rose-50 text-rose-600 flex items-center gap-2"
                    >
                      <Trash2 size={12} /> Delete
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* RIGHT PANEL: SELECTED CATEGORY */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto p-4 space-y-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black uppercase text-slate-900">
              {selectedCat === UNASSIGNED ? "Items not in any Category" : selectedCat}
            </h2>
            <p className="text-xs text-slate-500 font-semibold">{activeCategoryItems.length} Items</p>
          </div>
          {selectedCat !== UNASSIGNED && (
            <button
              type="button"
              onClick={() => {
                setMoveSearch("");
                setSelectedMoveIds([]);
                setMoveModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <ArrowRightLeft size={13} /> Move To This Category
            </button>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 flex-1">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xs font-black uppercase text-slate-700">Items</h3>
            <div className="relative w-56">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search items..."
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-black uppercase text-slate-400">
                  <th className="py-2 px-3">Name</th>
                  <th className="py-2 px-3 text-right">Quantity</th>
                  <th className="py-2 px-3 text-right">Stock Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {activeCategoryItems.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-slate-400">
                      No items in this category.
                    </td>
                  </tr>
                ) : (
                  activeCategoryItems.map((it) => {
                    const qty = Number(it.stockQty ?? 0);
                    const val = qty * Number(it.openingPrice || it.purchasePrice || 0);
                    return (
                      <tr key={it.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-semibold text-slate-800">{it.itemName}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-emerald-600">{qty}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-600">
                          ₹{val.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add / Edit Category Modal */}
      <MobileBottomSheet
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        asForm
        onSubmit={handleSaveCategory}
        maxWidthClass="md:max-w-[400px]"
        title={editingCat ? "Edit Category" : "Add Category"}
        footer={
          <>
            <button type="button" onClick={() => setCatModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold">
              Cancel
            </button>
            <button type="submit" disabled={savingCat} className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:opacity-50">
              {savingCat ? "Saving..." : "Save"}
            </button>
          </>
        }
      >
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">Category Name *</label>
          <input
            type="text"
            required
            value={catNameInput}
            onChange={(e) => setCatNameInput(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
            autoFocus
          />
        </div>
      </MobileBottomSheet>

      {/* Move To This Category Modal */}
      <MobileBottomSheet
        open={moveModalOpen}
        onClose={() => setMoveModalOpen(false)}
        maxWidthClass="md:max-w-[480px]"
        title={`Move Items to "${selectedCat}"`}
        footer={
          <>
            <button type="button" onClick={() => setMoveModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold">
              Cancel
            </button>
            <button
              type="button"
              disabled={moving || selectedMoveIds.length === 0}
              onClick={handleConfirmMove}
              className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:opacity-50"
            >
              {moving ? "Moving..." : `Confirm Move (${selectedMoveIds.length})`}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <input
            type="text"
            placeholder="Search products..."
            value={moveSearch}
            onChange={(e) => setMoveSearch(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
          />
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl">
            {moveCandidates.map((it) => {
              const checked = selectedMoveIds.includes(it.id);
              return (
                <label key={it.id} className="px-3 py-2 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 text-xs">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        setSelectedMoveIds((prev) =>
                          e.target.checked ? [...prev, it.id] : prev.filter((x) => x !== it.id)
                        );
                      }}
                    />
                    <span className="font-semibold text-slate-800">{it.itemName}</span>
                  </div>
                  <span className="text-[11px] text-slate-400">{it.category}</span>
                </label>
              );
            })}
          </div>
        </div>
      </MobileBottomSheet>
    </div>
  );
}
