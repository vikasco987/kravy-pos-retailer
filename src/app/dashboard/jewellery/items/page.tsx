"use client";

import React, { useEffect, useState, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Check,
  Gem,
  Copy,
  Image as ImageIcon,
  FolderOpen,
  Upload,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";

const ITEMS_PER_PAGE = 10;

export default function JewelleryItemsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [metalFilter, setMetalFilter] = useState<"ALL" | "GOLD" | "SILVER">("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [page, setPage] = useState(1);

  // Item Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [itemName, setItemName] = useState("");
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Other Items");
  const [metalType, setMetalType] = useState<"GOLD" | "SILVER">("GOLD");
  const [defaultTunch, setDefaultTunch] = useState("91.6");
  const [defaultLabourType, setDefaultLabourType] = useState<"PER_GRAM" | "FIXED" | "PERCENT">("PER_GRAM");
  const [defaultLabourRate, setDefaultLabourRate] = useState("500");
  const [isActive, setIsActive] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Category Manager Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<any | null>(null);
  const [newCatName, setNewCatName] = useState("");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const [itemsRes, catsRes] = await Promise.all([
        fetch("/api/jewellery/items"),
        fetch("/api/jewellery/categories"),
      ]);
      if (itemsRes.ok) {
        const data = await itemsRes.json();
        setItems(Array.isArray(data) ? data : []);
      }
      if (catsRes.ok) {
        const cData = await catsRes.json();
        setCategories(Array.isArray(cData) ? cData : []);
      }
    } catch {
      toast.error("Failed to load jewellery catalog");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleImageUpload = async (file: File) => {
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (res.ok && data.secure_url) {
        setImageUrl(data.secure_url);
        toast.success("Image uploaded");
      } else {
        toast.error("Image upload failed");
      }
    } catch {
      toast.error("Upload error");
    } finally {
      setUploadingImage(false);
    }
  };

  const openAddModal = () => {
    setEditingId(null);
    setFormError("");
    setItemName("");
    setSku("");
    setImageUrl("");
    setDescription("");
    setCategory(categories[0]?.name || "Other Items");
    setMetalType("GOLD");
    setDefaultTunch("91.6");
    setDefaultLabourType("PER_GRAM");
    setDefaultLabourRate("500");
    setIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (it: any) => {
    setEditingId(it.id);
    setFormError("");
    setItemName(it.itemName || "");
    setSku(it.sku || "");
    setBarcode(it.barcode || "");
    setImageUrl(it.imageUrl || "");
    setDescription(it.description || "");
    setCategory(it.category || "Other Items");
    setMetalType(it.metalType === "SILVER" ? "SILVER" : "GOLD");
    setDefaultTunch(String(it.defaultTunch ?? 91.6));
    setDefaultLabourType(it.defaultLabourType || "PER_GRAM");
    setDefaultLabourRate(String(it.defaultLabourRate ?? 0));
    setIsActive(it.isActive !== false);
    setModalOpen(true);
  };

  const handleDuplicate = async (it: any) => {
    try {
      const res = await fetch("/api/jewellery/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemName: `${it.itemName} (Copy)`,
          sku: it.sku ? `${it.sku}-COPY` : null,
          imageUrl: it.imageUrl,
          description: it.description,
          category: it.category,
          metalType: it.metalType,
          defaultTunch: it.defaultTunch,
          defaultLabourType: it.defaultLabourType,
          defaultLabourRate: it.defaultLabourRate,
        }),
      });
      if (res.ok) {
        toast.success("Item duplicated");
        loadData();
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to duplicate");
      }
    } catch {
      toast.error("Network error");
    }
  };

  const handleToggleActive = async (it: any) => {
    try {
      const res = await fetch(`/api/jewellery/items/${it.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: it.isActive === false }),
      });
      if (res.ok) {
        setItems((prev) =>
          prev.map((x) => (x.id === it.id ? { ...x, isActive: it.isActive === false } : x))
        );
        toast.success(it.isActive === false ? "Item activated" : "Item deactivated");
      }
    } catch {
      toast.error("Failed to update status");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (!itemName.trim()) {
      setFormError("Item name is required.");
      return;
    }
    const tunchNum = Number(defaultTunch);
    const labourNum = Number(defaultLabourRate);
    if (isNaN(tunchNum) || tunchNum < 0 || tunchNum > 100) {
      setFormError("Default Tunch (%) must be between 0 and 100.");
      return;
    }
    if (isNaN(labourNum) || labourNum < 0) {
      setFormError("Labour rate cannot be negative.");
      return;
    }

    setSaving(true);
    try {
      const url = editingId ? `/api/jewellery/items/${editingId}` : "/api/jewellery/items";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemName: itemName.trim(),
          sku: sku.trim() || null,
          barcode: barcode.trim() || null,
          imageUrl: imageUrl || null,
          description: description.trim() || null,
          category,
          metalType,
          defaultTunch: tunchNum,
          defaultLabourType,
          defaultLabourRate: labourNum,
          isActive,
        }),
      });
      if (res.ok) {
        toast.success(editingId ? "Item updated" : "Item added to Master");
        setModalOpen(false);
        loadData();
      } else {
        const err = await res.json();
        setFormError(err.error || "Failed to save item");
      }
    } catch {
      setFormError("Network error while saving item.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}" from Jewellery Item Master?`)) return;
    try {
      const res = await fetch(`/api/jewellery/items/${id}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Item deleted");
        setItems((prev) => prev.filter((i) => i.id !== id));
      }
    } catch {
      toast.error("Failed to delete");
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCatName.trim();
    if (!clean) return;
    if (categories.some((c) => c.name.toLowerCase() === clean.toLowerCase())) {
      toast.error(`Category "${clean}" already exists`);
      return;
    }
    try {
      const res = await fetch("/api/jewellery/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean }),
      });
      if (res.ok) {
        setNewCatName("");
        toast.success("Category added");
        loadData();
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to add category");
      }
    } catch {
      toast.error("Network error");
    }
  };

  const handleSaveEditCategory = async (id: string) => {
    const clean = editingCatName.trim();
    if (!clean) return;
    try {
      const res = await fetch(`/api/jewellery/categories/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean }),
      });
      if (res.ok) {
        setEditingCatId(null);
        toast.success("Category updated");
        loadData();
      }
    } catch {
      toast.error("Failed to update category");
    }
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    const inUseCount = items.filter((it) => (it.category || "Other Items") === name).length;
    if (inUseCount > 0) {
      toast.error(`Cannot delete "${name}" — ${inUseCount} item(s) are assigned to it.`);
      return;
    }
    if (!confirm(`Delete category "${name}"?`)) return;
    try {
      const res = await fetch(`/api/jewellery/categories/${id}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Category deleted");
        setCategories((prev) => prev.filter((c) => c.id !== id));
      }
    } catch {
      toast.error("Failed to delete category");
    }
  };

  const filtered = useMemo(() => {
    return items.filter((it) => {
      const matchesSearch =
        it.itemName.toLowerCase().includes(search.toLowerCase()) ||
        (it.sku || "").toLowerCase().includes(search.toLowerCase()) ||
        (it.barcode || "").toLowerCase().includes(search.toLowerCase());
      const matchesMetal = metalFilter === "ALL" || it.metalType === metalFilter;
      const matchesCat = categoryFilter === "ALL" || it.category === categoryFilter;
      const activeBool = it.isActive !== false;
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && activeBool) ||
        (statusFilter === "INACTIVE" && !activeBool);
      return matchesSearch && matchesMetal && matchesCat && matchesStatus;
    });
  }, [items, search, metalFilter, categoryFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const paginated = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);
  const hasActiveFilters = search || metalFilter !== "ALL" || categoryFilter !== "ALL" || statusFilter !== "ALL";

  const resetFilters = () => {
    setSearch("");
    setMetalFilter("ALL");
    setCategoryFilter("ALL");
    setStatusFilter("ALL");
    setPage(1);
  };

  return (
    <div id="jewellery-items-root" className="w-full min-w-0 p-0 md:p-6 pb-24 md:pb-6 space-y-3 md:space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 md:gap-4">
        <div className="pl-12 md:pl-0">
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2.5 tracking-tight">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
              <Gem size={20} />
            </div>
            Jewellery Item Master
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage reusable Gold &amp; Silver items, images, SKU, categories, Tunch (%) &amp; Labour
          </p>
        </div>
        <div className="w-full sm:w-auto grid grid-cols-2 sm:flex items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setCatModalOpen(true)}
            className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-all"
          >
            <FolderOpen size={15} /> Manage Categories
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
          >
            <Plus size={16} /> Add Jewellery Item
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={14} className="absolute left-3.5 top-3 text-slate-400" />
          <input
            type="text"
            placeholder="Search by item name or SKU..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-slate-900/10 outline-none"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white outline-none"
        >
          <option value="ALL">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.name}>{c.name}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as any);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white outline-none"
        >
          <option value="ALL">All Status</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>

        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          {([
            { key: "ALL", label: `All (${items.length})` },
            { key: "GOLD", label: `Gold (${items.filter((i) => i.metalType === "GOLD").length})` },
            { key: "SILVER", label: `Silver (${items.filter((i) => i.metalType === "SILVER").length})` },
          ] as const).map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => {
                setMetalFilter(m.key);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                metalFilter === m.key ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-1"
          >
            <RotateCcw size={13} /> Clear
          </button>
        )}
      </div>

      {/* Items Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
        {/* Mobile Card List (< 768px) */}
        <div className="md:hidden divide-y divide-slate-100">
          {filtered.map((it) => (
            <button
              key={`mob-${it.id}`}
              type="button"
              onClick={() => setDetailItem(it)}
              className="w-full p-4 flex items-start gap-3 text-left hover:bg-slate-50 active:bg-slate-100 transition"
            >
              <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                {it.imageUrl ? (
                  <img src={it.imageUrl} alt={it.itemName} className="w-full h-full object-cover" />
                ) : (
                  <Gem size={20} className="text-slate-400" />
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-[15px] font-black text-slate-900 break-words leading-snug">
                    {it.itemName}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      it.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {it.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                  <span
                    className={`px-2 py-0.5 rounded-full font-black ${
                      it.metalType === "GOLD" ? "bg-amber-100 text-amber-800" : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {it.metalType}
                  </span>
                  <span className="text-slate-500 font-semibold">{it.category || "Uncategorized"}</span>
                  {it.sku && <span className="text-slate-400 font-mono">· {it.sku}</span>}
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                  <div className="bg-amber-50/80 border border-amber-200/70 rounded-lg px-2 py-1 flex justify-between">
                    <span className="text-amber-800">Tunch</span>
                    <span className="font-black text-amber-900">{Number(it.defaultTunch || 0).toFixed(2)}%</span>
                  </div>
                  <div className="bg-slate-50 border border-slate-200/70 rounded-lg px-2 py-1 flex justify-between">
                    <span className="text-slate-500">Labour</span>
                    <span className="font-black text-slate-900">
                      {it.defaultLabourType === "PERCENT"
                        ? `${it.defaultLabourRate}%`
                        : it.defaultLabourType === "PER_GRAM"
                          ? `₹${it.defaultLabourRate}/g`
                          : `₹${it.defaultLabourRate}`}
                    </span>
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Desktop Table View (>= 768px) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
                <th className="py-3.5 px-4 text-left">Item</th>
                <th className="py-3.5 px-4 text-left">Category</th>
                <th className="py-3.5 px-4 text-left">Metal</th>
                <th className="py-3.5 px-4 text-right">Default Tunch</th>
                <th className="py-3.5 px-4 text-right">Default Labour</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-3.5 px-4"><div className="h-10 w-44 bg-slate-100 rounded-lg" /></td>
                    <td className="py-3.5 px-4"><div className="h-5 w-24 bg-slate-100 rounded" /></td>
                    <td className="py-3.5 px-4"><div className="h-5 w-16 bg-slate-100 rounded-full" /></td>
                    <td className="py-3.5 px-4"><div className="h-5 w-14 bg-slate-100 rounded ml-auto" /></td>
                    <td className="py-3.5 px-4"><div className="h-5 w-20 bg-slate-100 rounded ml-auto" /></td>
                    <td className="py-3.5 px-4"><div className="h-5 w-16 bg-slate-100 rounded-full mx-auto" /></td>
                    <td className="py-3.5 px-4"><div className="h-6 w-20 bg-slate-100 rounded ml-auto" /></td>
                  </tr>
                ))
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center">
                    <div className="flex flex-col items-center gap-2 text-slate-400">
                      <Gem size={32} className="text-slate-300" />
                      <p className="text-sm font-bold text-slate-600">No Jewellery items found</p>
                      <p className="text-xs">Try clearing filters or click &quot;Add Jewellery Item&quot; to create one.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginated.map((it) => (
                  <tr key={it.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {it.imageUrl ? (
                          <img src={it.imageUrl} alt={it.itemName} className="w-10 h-10 rounded-xl object-contain bg-slate-50 border border-slate-200 shrink-0" />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                            <ImageIcon size={16} />
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-slate-900">{it.itemName}</div>
                          {it.sku && <div className="text-[10px] font-mono text-slate-400">SKU: {it.sku}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-semibold">{it.category || "Other Items"}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        it.metalType === "GOLD" ? "bg-amber-100 text-amber-800" : "bg-slate-200 text-slate-800"
                      }`}>
                        {it.metalType}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold">{Number(it.defaultTunch).toFixed(2)}%</td>
                    <td className="py-3 px-4 text-right font-mono">
                      {it.defaultLabourType === "PER_GRAM"
                        ? `₹${it.defaultLabourRate} / g`
                        : it.defaultLabourType === "PERCENT"
                        ? `${it.defaultLabourRate}%`
                        : `₹${it.defaultLabourRate} Fixed`}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(it)}
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-colors ${
                          it.isActive !== false ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {it.isActive !== false ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                      <button type="button" onClick={() => handleDuplicate(it)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100" title="Duplicate">
                        <Copy size={14} />
                      </button>
                      <button type="button" onClick={() => openEditModal(it)} className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100" title="Edit">
                        <Pencil size={14} />
                      </button>
                      <button type="button" onClick={() => handleDelete(it.id, it.itemName)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50" title="Delete">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing {(page - 1) * ITEMS_PER_PAGE + 1}–{Math.min(page * ITEMS_PER_PAGE, filtered.length)} of {filtered.length}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="px-2 font-bold text-slate-700">Page {page} / {totalPages}</span>
              <button
                type="button"
                disabled={page === totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Item Modal (680px SaaS 3-Section Layout) */}
      {/* Full-Screen Mobile Item Details View (Portal) */}
      {detailItem && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[9999] bg-white flex flex-col h-[100dvh]">
          <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between bg-white shrink-0">
            <div>
              <h3 className="text-base font-black text-slate-900">Item Details</h3>
              <p className="text-[11px] text-slate-500">{detailItem.category || "Jewellery Item"}</p>
            </div>
            <button
              type="button"
              onClick={() => setDetailItem(null)}
              className="p-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
            >
              ✕
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                {detailItem.imageUrl ? (
                  <img src={detailItem.imageUrl} alt={detailItem.itemName} className="w-full h-full object-cover" />
                ) : (
                  <Gem size={28} className="text-slate-400" />
                )}
              </div>
              <div className="min-w-0 space-y-1">
                <h2 className="text-lg font-black text-slate-900 break-words">{detailItem.itemName}</h2>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${detailItem.metalType === "GOLD" ? "bg-amber-100 text-amber-800" : "bg-slate-200 text-slate-700"}`}>
                    {detailItem.metalType}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${detailItem.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>
                    {detailItem.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                {detailItem.sku && <div className="text-xs font-mono text-slate-500">SKU: {detailItem.sku}</div>}
              </div>
            </div>

            <div className="border border-slate-200 rounded-2xl p-4 space-y-2.5 text-xs">
              <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">Default Settings</div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Default Tunch</span>
                <span className="font-black text-slate-900">{Number(detailItem.defaultTunch || 0).toFixed(2)}%</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Labour Type</span>
                <span className="font-bold text-slate-900">{detailItem.defaultLabourType}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Default Labour Rate</span>
                <span className="font-black text-slate-900">
                  {detailItem.defaultLabourType === "PERCENT" ? `${detailItem.defaultLabourRate}%` : `₹${detailItem.defaultLabourRate}`}
                </span>
              </div>
            </div>

            {detailItem.description && (
              <div className="border border-slate-200 rounded-2xl p-4 space-y-1 text-xs">
                <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">Description</div>
                <p className="text-slate-700">{detailItem.description}</p>
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 bg-white px-4 pt-3 pb-6 grid grid-cols-3 gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const target = detailItem;
                setDetailItem(null);
                openEditModal(target);
              }}
              className="py-3 rounded-xl bg-slate-900 text-white text-xs font-black"
            >
              Edit Item
            </button>
            <button
              type="button"
              onClick={() => {
                const target = detailItem;
                setDetailItem(null);
                handleDuplicate(target);
              }}
              className="py-3 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-bold"
            >
              Duplicate
            </button>
            <button
              type="button"
              onClick={() => {
                const target = detailItem;
                setDetailItem(null);
                handleDelete(target.id, target.itemName);
              }}
              className="py-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 text-xs font-bold"
            >
              Delete
            </button>
          </div>
        </div>,
        document.body
      )}

      {modalOpen && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4" onClick={() => setModalOpen(false)}>
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-none md:rounded-2xl w-full md:max-w-[680px] h-[100dvh] md:h-auto md:max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                  <Gem size={20} />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900">{editingId ? "Edit Jewellery Item" : "Add Jewellery Item"}</h2>
                  <p className="text-xs text-slate-500">Configure reusable Gold/Silver item defaults for Quick POS &amp; Estimates</p>
                </div>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-6 space-y-5 overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                  {formError}
                </div>
              )}

              {/* Section A: Item Information */}
              <div className="space-y-3">
                <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-400">A. Item Information</h3>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  {imageUrl ? (
                    <img src={imageUrl} alt="Preview" className="w-20 h-20 rounded-xl object-contain bg-white border border-slate-200 shrink-0" />
                  ) : (
                    <div className="w-20 h-20 rounded-xl bg-white flex items-center justify-center text-slate-300 border border-dashed border-slate-300 shrink-0">
                      <ImageIcon size={24} />
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap gap-2">
                      <label className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer flex items-center gap-1.5 shadow-2xs">
                        <Upload size={14} /> {uploadingImage ? "Uploading..." : imageUrl ? "Change Image" : "Upload Item Image"}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleImageUpload(f);
                          }}
                        />
                      </label>
                      {imageUrl && (
                        <button type="button" onClick={() => setImageUrl("")} className="px-3 py-2 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold">
                          Remove
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">PNG, JPG or WEBP. Displayed in Quick POS &amp; Item Master.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Item Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Gold Ring, Silver Payal"
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Item Code / SKU</label>
                    <input
                      type="text"
                      placeholder="e.g., JWL-001"
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Barcode Number (Optional)</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Scan or enter barcode (e.g. JWL10001)"
                        value={barcode}
                        onChange={(e) => setBarcode(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setBarcode(`JWL${Date.now().toString().slice(-6)}`)}
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold shrink-0"
                      >
                        Generate
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                    {categories.length === 0 && <option value="Other Items">Other Items</option>}
                  </select>
                </div>
              </div>

              {/* Section B: Metal & Purity */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-400">B. Metal &amp; Purity</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Metal Type</label>
                    <select
                      value={metalType}
                      onChange={(e) => {
                        const next = e.target.value as "GOLD" | "SILVER";
                        setMetalType(next);
                        if (!editingId) setDefaultTunch(next === "GOLD" ? "91.6" : "70");
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold bg-white"
                    >
                      <option value="GOLD">Gold</option>
                      <option value="SILVER">Silver</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Default Tunch (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={defaultTunch}
                      onChange={(e) => setDefaultTunch(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Section C: Labour & Pricing */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-400">C. Labour &amp; Pricing</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Labour Type</label>
                    <select
                      value={defaultLabourType}
                      onChange={(e) => setDefaultLabourType(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold bg-white"
                    >
                      <option value="PER_GRAM">Per Gram (₹/Gram)</option>
                      <option value="FIXED">Fixed Amount (₹)</option>
                      <option value="PERCENT">Percentage (%)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">
                      Labour Rate ({defaultLabourType === "PER_GRAM" ? "₹/Gram" : defaultLabourType === "FIXED" ? "₹" : "%"})
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={defaultLabourRate}
                      onChange={(e) => setDefaultLabourRate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Description</label>
                  <textarea
                    rows={2}
                    placeholder="Optional item description..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm resize-none"
                  />
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end gap-2.5 shrink-0">
              <button type="button" onClick={() => setModalOpen(false)} className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" disabled={saving || uploadingImage} className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm">
                <Check size={14} /> {saving ? "Saving..." : "Save Item"}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Manage Categories Modal */}
      {catModalOpen && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4" onClick={() => setCatModalOpen(false)}>
          <div className="bg-white rounded-none md:rounded-2xl w-full md:max-w-md h-[100dvh] md:h-auto md:max-h-[85vh] flex flex-col p-5 md:p-6 space-y-4 shadow-2xl border border-slate-200 overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-black text-slate-900">Jewellery Categories</h2>
                <p className="text-[11px] text-slate-500">Add, rename or remove Jewellery categories</p>
              </div>
              <button type="button" onClick={() => setCatModalOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleAddCategory} className="flex gap-2">
              <input
                type="text"
                placeholder="New category name..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold">
                Add
              </button>
            </form>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
              {categories.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">No categories yet. Add one above.</div>
              ) : (
                categories.map((c) => {
                  const count = items.filter((it) => (it.category || "Other Items") === c.name).length;
                  const isEditing = editingCatId === c.id;
                  return (
                    <div key={c.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      {isEditing ? (
                        <div className="flex-1 flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingCatName}
                            onChange={(e) => setEditingCatName(e.target.value)}
                            className="flex-1 px-2 py-1 rounded-lg border border-slate-300 text-xs font-bold"
                          />
                          <button type="button" onClick={() => handleSaveEditCategory(c.id)} className="p-1 text-emerald-600 hover:bg-emerald-50 rounded">
                            <Check size={14} />
                          </button>
                          <button type="button" onClick={() => setEditingCatId(null)} className="p-1 text-slate-400 hover:bg-slate-100 rounded">
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800">{c.name}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500 font-semibold">
                              {count}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCatId(c.id);
                                setEditingCatName(c.name);
                              }}
                              className="p-1 text-slate-500 hover:bg-slate-100 rounded"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCategory(c.id, c.name)}
                              className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
