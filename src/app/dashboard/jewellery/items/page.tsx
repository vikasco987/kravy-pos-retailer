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
  Star,
  GripVertical,
  ChevronDown,
} from "lucide-react";
import { toast } from "sonner";
import { loadJewelleryTaxSettings } from "@/lib/jewellery/tax-settings";
import { MobileBottomSheet } from "@/components/ui/MobileBottomSheet";

const ITEMS_PER_PAGE = 10;
const PREDEFINED_UNITS = [
  "BAGS (Bag)",
  "BOTTLES (Btl)",
  "BOX (Box)",
  "BUNDLES (Bdl)",
  "CANS (Can)",
  "CARTONS (Ctn)",
  "CUBIC METER (Mtq)",
  "DAY (Day)",
  "DOZENS (Dzn)",
  "GRAMMES (Gm)",
  "HOUR (Hur)",
  "KILOGRAMS (Kg)",
  "KILOMETER (Kmt)",
  "LITRE (Ltr)",
  "METERS (Mtr)",
  "MILLILITRE (Ml)",
  "NUMBERS (Nos)",
  "PACKS (Pac)",
  "PAIRS (Prs)",
  "PIECES (Pcs)",
  "QUINTAL (Qtl)",
  "ROLLS (Rol)",
  "SERVICE (Ser)",
  "SET (Set)",
  "SQUARE FEET (Sqf)",
  "SQUARE METERS (Sqm)",
  "TABLETS (Tbs)",
  "TON / METRIC TON (Ton)",
  "UNIT (Unit)",
  "CARAT (Ct)",
  "RATTI (Ratti)",
  "TOLA (Tola)",
  "MILLIGRAM (Mg)",
];

const TAX_RATE_OPTIONS = [
  "None",
  "IGST@0%",
  "GST@0%",
  "IGST@0.25%",
  "GST@0.25%",
  "IGST@3%",
  "GST@3%",
  "IGST@5%",
  "GST@5%",
  "IGST@12%",
  "GST@12%",
  "IGST@18%",
  "GST@18%",
  "IGST@28%",
  "GST@28%",
  "IGST@40%",
  "GST@40%",
  "Exempt",
];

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
  const [hsnCode, setHsnCode] = useState("");
  const [unit, setUnit] = useState("PIECES (Pcs)");
  const [secondaryUnit, setSecondaryUnit] = useState<string>("");
  const [conversionFactor, setConversionFactor] = useState<string>("");
  const [customUnits, setCustomUnits] = useState<string[]>([]);
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [draftBaseUnit, setDraftBaseUnit] = useState("PIECES (Pcs)");
  const [draftSecondaryUnit, setDraftSecondaryUnit] = useState("");
  const [draftConversionFactor, setDraftConversionFactor] = useState("1");
  const [baseUnitSearch, setBaseUnitSearch] = useState("");
  const [secondaryUnitSearch, setSecondaryUnitSearch] = useState("");
  const [newUnitName, setNewUnitName] = useState("");
  const [newUnitAbbr, setNewUnitAbbr] = useState("");
  const [barcode, setBarcode] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [draggedImageIndex, setDraggedImageIndex] = useState<number | null>(null);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Other Items");
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [catSheetOpen, setCatSheetOpen] = useState(false);
  const [draftCategory, setDraftCategory] = useState("Other Items");
  const [catSearch, setCatSearch] = useState("");
  const [addingInlineCat, setAddingInlineCat] = useState(false);
  const [inlineCatName, setInlineCatName] = useState("");
  const [savingInlineCat, setSavingInlineCat] = useState(false);
  const [metalType, setMetalType] = useState<"GOLD" | "SILVER">("GOLD");
  const [defaultTunch, setDefaultTunch] = useState("91.6");
  const [defaultLabourType, setDefaultLabourType] = useState<"PER_GRAM" | "FIXED" | "PERCENT">("PER_GRAM");
  const [defaultLabourRate, setDefaultLabourRate] = useState("500");
  const [gstEnabled, setGstEnabled] = useState(false);
  const [inventoryEnabled, setInventoryEnabled] = useState(false);
  const [taxType, setTaxType] = useState<"INCLUSIVE" | "EXCLUSIVE">("EXCLUSIVE");
  const [gstPercent, setGstPercent] = useState("3");
  const [stockQty, setStockQty] = useState("0");
  const [openingQty, setOpeningQty] = useState("");
  const [openingPrice, setOpeningPrice] = useState("");
  const [openingDate, setOpeningDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState("");
  const [lowStockThreshold, setLowStockThreshold] = useState("5");
  const [activeFormTab, setActiveFormTab] = useState<"PRICING" | "STOCK">("PRICING");
  const [salePrice, setSalePrice] = useState("");
  const [saleTaxType, setSaleTaxType] = useState<"WITHOUT_TAX" | "WITH_TAX">("WITHOUT_TAX");
  const [saleDiscount, setSaleDiscount] = useState("");
  const [saleDiscountType, setSaleDiscountType] = useState<"PERCENT" | "FIXED">("PERCENT");
  const [showWholesale, setShowWholesale] = useState(false);
  const [wholesalePrice, setWholesalePrice] = useState("");
  const [wholesaleTaxType, setWholesaleTaxType] = useState<"WITHOUT_TAX" | "WITH_TAX">("WITHOUT_TAX");
  const [minWholesaleQty, setMinWholesaleQty] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [purchaseTaxType, setPurchaseTaxType] = useState<"WITHOUT_TAX" | "WITH_TAX">("WITHOUT_TAX");
  const [taxRateLabel, setTaxRateLabel] = useState("None");
  const [taxSheetOpen, setTaxSheetOpen] = useState(false);
  const [taxSearch, setTaxSearch] = useState("");
  const [pricingOptionSheet, setPricingOptionSheet] = useState<
    "SALE_TAX" | "SALE_DISC" | "WHOLESALE_TAX" | "PURCHASE_TAX" | null
  >(null);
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
      const taxSettings = loadJewelleryTaxSettings();
      setGstEnabled(Boolean(taxSettings?.gstEnabled));

      const [itemsRes, catsRes, unitsRes, settingsRes] = await Promise.all([
        fetch("/api/jewellery/items"),
        fetch("/api/jewellery/categories"),
        fetch("/api/jewellery/units"),
        fetch("/api/jewellery/settings"),
      ]);
      if (itemsRes.ok) {
        const data = await itemsRes.json();
        setItems(Array.isArray(data) ? data : []);
      }
      if (catsRes.ok) {
        const cData = await catsRes.json();
        setCategories(Array.isArray(cData) ? cData : []);
      }
      if (unitsRes.ok) {
        const uData = await unitsRes.json();
        setCustomUnits(
          Array.isArray(uData)
            ? uData.map((u: any) => String(u?.name || "").trim()).filter(Boolean)
            : []
        );
      }
      if (settingsRes.ok) {
        const sData = await settingsRes.json();
        setInventoryEnabled(sData?.inventoryEnabled !== false);
      } else {
        setInventoryEnabled(true);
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

  const allUnits = useMemo(() => {
    const merged = [...PREDEFINED_UNITS, ...customUnits];
    const seen = new Set<string>();
    return merged.filter((u) => {
      const key = u.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [customUnits]);

  const filteredCategories = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => String(c.name || "").toLowerCase().includes(q));
  }, [categories, catSearch]);

  const handleAddInlineCategory = async () => {
    const clean = inlineCatName.trim();
    if (!clean) {
      toast.error("Category name cannot be empty");
      return;
    }
    if (categories.some((c) => String(c.name || "").toLowerCase() === clean.toLowerCase())) {
      toast.error(`Category "${clean}" already exists`);
      return;
    }
    setSavingInlineCat(true);
    try {
      const res = await fetch("/api/jewellery/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean }),
      });
      const data = await res.json();
      if (res.ok) {
        const savedName = String(data?.name || clean).trim();
        setCategories((prev) => [...prev, data]);
        setCategory(savedName);
        setInlineCatName("");
        setAddingInlineCat(false);
        setCatSearch("");
        setCatDropdownOpen(false);
        toast.success(`Category "${savedName}" added`);
      } else {
        toast.error(data?.error || "Failed to add category");
      }
    } catch {
      toast.error("Network error adding category");
    } finally {
      setSavingInlineCat(false);
    }
  };

  const filteredBaseUnits = useMemo(() => {
    const q = baseUnitSearch.trim().toLowerCase();
    if (!q) return allUnits;
    return allUnits.filter((u) => u.toLowerCase().includes(q));
  }, [allUnits, baseUnitSearch]);

  const filteredSecondaryUnits = useMemo(() => {
    const q = secondaryUnitSearch.trim().toLowerCase();
    if (!q) return allUnits;
    return allUnits.filter((u) => u.toLowerCase().includes(q));
  }, [allUnits, secondaryUnitSearch]);

  const handleAddCustomUnit = async (name: string, abbreviation?: string) => {
    const clean = name.trim();
    const cleanAbbr = (abbreviation || "").trim();
    if (!clean) return;
    try {
      const res = await fetch("/api/jewellery/units", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean, abbreviation: cleanAbbr }),
      });
      if (res.ok) {
        const saved = await res.json();
        const savedName = String(saved?.name || clean).trim();
        setCustomUnits((prev) =>
          prev.some((u) => u.toLowerCase() === savedName.toLowerCase()) ? prev : [...prev, savedName]
        );
        setDraftBaseUnit(savedName);
        setNewUnitName("");
        setNewUnitAbbr("");
        toast.success(`Unit "${savedName}" added`);
      } else {
        toast.error("Failed to save custom unit");
      }
    } catch {
      toast.error("Network error saving unit");
    }
  };

  const openUnitModal = () => {
    setDraftBaseUnit(unit || "PIECES (Pcs)");
    setDraftSecondaryUnit(secondaryUnit || "");
    setDraftConversionFactor(conversionFactor || "1");
    setBaseUnitSearch("");
    setSecondaryUnitSearch("");
    setUnitModalOpen(true);
  };

  const handleSaveUnitModal = () => {
    if (!draftBaseUnit || draftBaseUnit === "None") {
      toast.error("Please select a Base Unit");
      return;
    }
    if (draftSecondaryUnit && draftSecondaryUnit !== "None") {
      const factor = Number(draftConversionFactor);
      if (isNaN(factor) || factor <= 0) {
        toast.error("Conversion factor must be greater than 0");
        return;
      }
      setSecondaryUnit(draftSecondaryUnit);
      setConversionFactor(String(factor));
    } else {
      setSecondaryUnit("");
      setConversionFactor("");
    }
    setUnit(draftBaseUnit);
    setUnitModalOpen(false);
  };

  const handleImagesUpload = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) return;

    setUploadingImage(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const data = await res.json();
        if (res.ok && data.secure_url) {
          uploadedUrls.push(data.secure_url);
        }
      }
      if (uploadedUrls.length > 0) {
        setImages((prev) => [...prev, ...uploadedUrls]);
        toast.success(
          uploadedUrls.length === 1 ? "Image uploaded" : `${uploadedUrls.length} images uploaded`
        );
      } else {
        toast.error("Image upload failed");
      }
    } catch {
      toast.error("Upload error");
    } finally {
      setUploadingImage(false);
    }
  };

  const setPrimaryImage = (idx: number) => {
    setImages((prev) => {
      if (idx <= 0 || idx >= prev.length) return prev;
      const next = [...prev];
      const [picked] = next.splice(idx, 1);
      return [picked, ...next];
    });
  };

  const removeImageAt = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const reorderImages = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    setImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const openAddModal = () => {
    setGstEnabled(Boolean(loadJewelleryTaxSettings()?.gstEnabled));
    setEditingId(null);
    setFormError("");
    setItemName("");
    setSku("");
    setHsnCode("");
    setUnit("PIECES (Pcs)");
    setSecondaryUnit("");
    setConversionFactor("");
    setBarcode("");
    setImages([]);
    setDescription("");
    setCategory(categories[0]?.name || "Other Items");
    setMetalType("GOLD");
    setDefaultTunch("91.6");
    setDefaultLabourType("PER_GRAM");
    setDefaultLabourRate("500");
    setTaxType("EXCLUSIVE");
    setGstPercent("3");
    setStockQty("0");
    setOpeningQty("");
    setOpeningPrice("");
    setOpeningDate(new Date().toISOString().slice(0, 10));
    setLocation("");
    setLowStockThreshold("5");
    setActiveFormTab("PRICING");
    setSalePrice("");
    setSaleTaxType("WITHOUT_TAX");
    setSaleDiscount("");
    setSaleDiscountType("PERCENT");
    setShowWholesale(false);
    setWholesalePrice("");
    setWholesaleTaxType("WITHOUT_TAX");
    setMinWholesaleQty("");
    setPurchasePrice("");
    setPurchaseTaxType("WITHOUT_TAX");
    setTaxRateLabel("None");
    setIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (it: any) => {
    setGstEnabled(Boolean(loadJewelleryTaxSettings()?.gstEnabled));
    setEditingId(it.id);
    setFormError("");
    setItemName(it.itemName || "");
    setSku(it.sku || "");
    setHsnCode(it.hsnCode || "");
    setUnit(it.unit || "PIECES (Pcs)");
    setSecondaryUnit(it.secondaryUnit || "");
    setConversionFactor(it.conversionFactor ? String(it.conversionFactor) : "");
    setBarcode(it.barcode || "");
    const existingImages: string[] = Array.isArray(it.images) && it.images.length > 0
      ? it.images.filter(Boolean)
      : it.imageUrl
        ? [it.imageUrl]
        : [];
    setImages(existingImages);
    setDescription(it.description || "");
    setCategory(it.category || "Other Items");
    setMetalType(it.metalType === "SILVER" ? "SILVER" : "GOLD");
    setDefaultTunch(String(it.defaultTunch ?? 91.6));
    setDefaultLabourType(it.defaultLabourType || "PER_GRAM");
    setDefaultLabourRate(String(it.defaultLabourRate ?? 0));
    setTaxType(it.taxType === "INCLUSIVE" ? "INCLUSIVE" : "EXCLUSIVE");
    setGstPercent(String(it.gstPercent ?? 3));
    setStockQty(String(it.stockQty ?? 0));
    setOpeningQty(String(it.openingQty ?? 0));
    setOpeningPrice(String(it.openingPrice ?? 0));
    setOpeningDate(it.openingDate ? new Date(it.openingDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10));
    setLocation(it.location || "");
    setLowStockThreshold(String(it.lowStockThreshold ?? 5));
    setActiveFormTab("PRICING");
    setSalePrice(it.salePrice ? String(it.salePrice) : "");
    setSaleTaxType(it.saleTaxType === "WITH_TAX" ? "WITH_TAX" : "WITHOUT_TAX");
    setSaleDiscount(it.saleDiscount ? String(it.saleDiscount) : "");
    setSaleDiscountType(it.saleDiscountType === "FIXED" ? "FIXED" : "PERCENT");
    const hasWs = it.wholesalePrice !== null && it.wholesalePrice !== undefined;
    setShowWholesale(hasWs);
    setWholesalePrice(hasWs ? String(it.wholesalePrice) : "");
    setWholesaleTaxType(it.wholesaleTaxType === "WITH_TAX" ? "WITH_TAX" : "WITHOUT_TAX");
    setMinWholesaleQty(it.minWholesaleQty ? String(it.minWholesaleQty) : "");
    setPurchasePrice(it.purchasePrice ? String(it.purchasePrice) : "");
    setPurchaseTaxType(it.purchaseTaxType === "WITH_TAX" ? "WITH_TAX" : "WITHOUT_TAX");
    setTaxRateLabel(it.taxRateLabel || "None");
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
          hsnCode: hsnCode.trim() || null,
          unit: unit.trim() || "PIECES (Pcs)",
          secondaryUnit: secondaryUnit.trim() || null,
          conversionFactor:
            secondaryUnit.trim() && conversionFactor
              ? Math.max(0.0001, Number(conversionFactor) || 0)
              : null,
          barcode: barcode.trim() || null,
          imageUrl: images[0] || null,
          images,
          description: description.trim() || null,
          category,
          metalType,
          defaultTunch: tunchNum,
          defaultLabourType,
          defaultLabourRate: labourNum,
          taxType,
          gstPercent: Math.max(0, Number(gstPercent) || 0),
          salePrice: Math.max(0, Number(salePrice) || 0),
          saleTaxType,
          saleDiscount: Math.max(0, Number(saleDiscount) || 0),
          saleDiscountType,
          wholesalePrice: showWholesale && wholesalePrice !== "" ? Math.max(0, Number(wholesalePrice) || 0) : null,
          wholesaleTaxType,
          minWholesaleQty: showWholesale && minWholesaleQty !== "" ? Math.max(0, Number(minWholesaleQty) || 0) : null,
          purchasePrice: Math.max(0, Number(purchasePrice) || 0),
          purchaseTaxType,
          taxRateLabel,
          stockQty: editingId
            ? Math.max(0, Math.floor(Number(stockQty) || 0))
            : Math.max(0, Math.floor(Number(openingQty) || 0)),
          ...(!editingId && {
            openingQty: Math.max(0, Number(openingQty) || 0),
            openingPrice: Math.max(0, Number(openingPrice) || 0),
            openingDate: openingDate || null,
          }),
          location: location.trim() || null,
          lowStockThreshold: Math.max(0, Math.floor(Number(lowStockThreshold) || 0)),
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

      <MobileBottomSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        mobileFullScreen
        asForm
        onSubmit={handleSave}
        maxWidthClass="md:max-w-[900px]"
        title={editingId ? "Edit Jewellery Item" : "Add Jewellery Item"}
        subtitle="Configure reusable Gold/Silver item defaults for Quick POS & Estimates"
        icon={
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
            <Gem size={20} />
          </div>
        }
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50">
              Cancel
            </button>
            <button type="submit" disabled={saving || uploadingImage} className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm">
              <Check size={14} /> {saving ? "Saving..." : "Save Item"}
            </button>
          </>
        }
      >
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                  {formError}
                </div>
              )}

              {/* Section A: Item Information */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-400">A. Item Information</h3>
                  <span className="text-[11px] font-semibold text-slate-400">{images.length} image{images.length === 1 ? "" : "s"} (drag to reorder)</span>
                </div>
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (e.dataTransfer.files?.length) {
                      handleImagesUpload(e.dataTransfer.files);
                    }
                  }}
                  className="p-3.5 rounded-xl bg-slate-50 border border-dashed border-slate-300 space-y-3"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    {images.map((img, idx) => (
                      <div
                        key={`${img}-${idx}`}
                        draggable
                        onDragStart={() => setDraggedImageIndex(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (draggedImageIndex !== null) {
                            reorderImages(draggedImageIndex, idx);
                            setDraggedImageIndex(null);
                          }
                        }}
                        className={`relative group w-20 h-20 rounded-xl bg-white border overflow-hidden shrink-0 cursor-move ${
                          idx === 0 ? "border-amber-400 ring-2 ring-amber-200" : "border-slate-200"
                        }`}
                      >
                        <img src={img} alt={`Item ${idx + 1}`} className="w-full h-full object-contain" />
                        <div className="absolute top-1 left-1 flex items-center gap-0.5">
                          {idx === 0 ? (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-black uppercase">
                              Primary
                            </span>
                          ) : (
                            <button
                              type="button"
                              title="Set as Primary"
                              onClick={() => setPrimaryImage(idx)}
                              className="p-1 rounded bg-white/90 text-slate-600 hover:text-amber-600 shadow-2xs opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Star size={11} />
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          title="Remove image"
                          onClick={() => removeImageAt(idx)}
                          className="absolute top-1 right-1 p-1 rounded bg-rose-500 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X size={11} />
                        </button>
                        <div className="absolute bottom-1 right-1 p-0.5 rounded bg-black/40 text-white opacity-0 group-hover:opacity-100 pointer-events-none">
                          <GripVertical size={10} />
                        </div>
                      </div>
                    ))}
                    <label className="w-20 h-20 rounded-xl bg-white border border-dashed border-slate-300 hover:border-amber-400 hover:bg-amber-50/40 flex flex-col items-center justify-center gap-1 text-slate-500 cursor-pointer shrink-0">
                      <Upload size={16} />
                      <span className="text-[10px] font-bold text-center px-1">
                        {uploadingImage ? "..." : images.length > 0 ? "+ Add More" : "Upload"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files?.length) handleImagesUpload(e.target.files);
                          e.currentTarget.value = "";
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">HSN Code</label>
                    <input
                      type="text"
                      placeholder="e.g., 7113"
                      value={hsnCode}
                      onChange={(e) => setHsnCode(e.target.value)}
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
                  <div className="relative">
                    <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Category</label>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingInlineCat(false);
                        setCatSearch("");
                        if (typeof window !== "undefined" && window.innerWidth < 768) {
                          setDraftCategory(category);
                          setCatSheetOpen(true);
                        } else {
                          setCatDropdownOpen((o) => !o);
                        }
                      }}
                      className={`w-full px-3 py-2 rounded-xl border text-sm font-bold bg-white flex items-center justify-between text-left transition-colors ${
                        catDropdownOpen || catSheetOpen ? "border-blue-500 ring-2 ring-blue-100" : "border-slate-200"
                      }`}
                    >
                      <span className="truncate">{category || "Select Category"}</span>
                      <ChevronDown size={15} className={`text-slate-400 shrink-0 transition-transform ${catDropdownOpen ? "rotate-180" : ""}`} />
                    </button>

                    {catDropdownOpen && (
                      <div className="hidden md:block absolute z-40 mt-1.5 w-full min-w-[240px] bg-white border border-slate-200 rounded-xl shadow-xl p-2.5 space-y-2">
                        {/* Search Input */}
                        <div className="relative flex items-center">
                          <Search size={14} className="absolute left-2.5 text-slate-400 pointer-events-none" />
                          <input
                            type="text"
                            placeholder="Search Category"
                            value={catSearch}
                            onChange={(e) => setCatSearch(e.target.value)}
                            className="w-full pl-8 pr-7 py-1.5 rounded-full border border-slate-200 text-xs font-semibold focus:outline-none focus:border-blue-400"
                          />
                          {catSearch && (
                            <button
                              type="button"
                              onClick={() => setCatSearch("")}
                              className="absolute right-2 text-slate-400 hover:text-slate-600"
                            >
                              <X size={13} />
                            </button>
                          )}
                        </div>

                        {/* + Add New Category */}
                        {!addingInlineCat ? (
                          <button
                            type="button"
                            onClick={() => {
                              setAddingInlineCat(true);
                              setInlineCatName(catSearch.trim());
                            }}
                            className="w-full px-2 py-1.5 rounded-lg text-left text-xs font-bold text-blue-600 hover:bg-blue-50 flex items-center gap-1.5"
                          >
                            <Plus size={14} /> Add New Category
                          </button>
                        ) : (
                          <div className="p-2 rounded-lg bg-blue-50/60 border border-blue-200 space-y-2">
                            <input
                              type="text"
                              placeholder="Enter category name..."
                              value={inlineCatName}
                              onChange={(e) => setInlineCatName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleAddInlineCategory();
                                }
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-blue-300 bg-white text-xs font-semibold focus:outline-none"
                              autoFocus
                            />
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setAddingInlineCat(false);
                                  setInlineCatName("");
                                }}
                                className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-bold text-slate-600"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={handleAddInlineCategory}
                                disabled={savingInlineCat}
                                className="px-3 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold disabled:opacity-50"
                              >
                                {savingInlineCat ? "Saving..." : "Save"}
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Category List */}
                        <div className="max-h-44 overflow-y-auto divide-y divide-slate-50">
                          {filteredCategories.map((c) => {
                            const selected = category === c.name;
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => {
                                  setCategory(c.name);
                                  setCatDropdownOpen(false);
                                  setCatSearch("");
                                }}
                                className={`w-full px-2.5 py-2 rounded-lg text-left text-xs font-semibold flex items-center gap-2.5 ${
                                  selected ? "bg-slate-100 text-slate-900" : "hover:bg-slate-50 text-slate-700"
                                }`}
                              >
                                <span
                                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                    selected ? "bg-blue-600 border-blue-600 text-white" : "border-slate-400 bg-white"
                                  }`}
                                >
                                  {selected && <Check size={11} />}
                                </span>
                                <span className="truncate">{c.name}</span>
                              </button>
                            );
                          })}
                          {filteredCategories.length === 0 && (
                            <div className="py-3 text-center text-[11px] text-slate-400 font-medium">
                              No matching category found.
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Unit</label>
                    <button
                      type="button"
                      onClick={openUnitModal}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-100 hover:bg-blue-50 hover:border-blue-300 text-xs font-black text-blue-600 flex items-center justify-between text-left transition-colors"
                    >
                      <span className="truncate">
                        {secondaryUnit && conversionFactor
                          ? `${unit} (1=${conversionFactor} ${secondaryUnit})`
                          : unit || "Select Unit"}
                      </span>
                      <ChevronDown size={14} className="text-blue-500 shrink-0 ml-1" />
                    </button>
                  </div>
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

              {/* Vyapar-style Pricing & Stock Tabs */}
              <div className="pt-2 border-t border-slate-100 space-y-3">
                <div className="flex items-center gap-5 border-b border-slate-200">
                  <button
                    type="button"
                    onClick={() => setActiveFormTab("PRICING")}
                    className={`pb-2 text-xs font-bold transition-colors border-b-2 ${
                      activeFormTab === "PRICING"
                        ? "border-rose-500 text-rose-600"
                        : "border-transparent text-slate-400 hover:text-slate-700"
                    }`}
                  >
                    Pricing
                  </button>
                  {inventoryEnabled && (
                    <button
                      type="button"
                      onClick={() => setActiveFormTab("STOCK")}
                      className={`pb-2 text-xs font-bold transition-colors border-b-2 ${
                        activeFormTab === "STOCK"
                          ? "border-rose-500 text-rose-600"
                          : "border-transparent text-slate-400 hover:text-slate-700"
                      }`}
                    >
                      Stock
                    </button>
                  )}
                </div>

                {activeFormTab === "PRICING" && (
                  <div className="space-y-3">
                    {/* Sale Price & Wholesale Price Card */}
                    <div className="p-3.5 md:p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-700">Sale Price</span>
                            {gstEnabled && (
                              <>
                                <select
                                  value={saleTaxType}
                                  onChange={(e) => setSaleTaxType(e.target.value as "WITHOUT_TAX" | "WITH_TAX")}
                                  className="hidden md:block px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 focus:outline-none"
                                >
                                  <option value="WITHOUT_TAX">Without Tax</option>
                                  <option value="WITH_TAX">With Tax</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() => setPricingOptionSheet("SALE_TAX")}
                                  className="md:hidden px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 flex items-center gap-1"
                                >
                                  <span>{saleTaxType === "WITH_TAX" ? "With Tax" : "Without Tax"}</span>
                                  <ChevronDown size={12} className="text-slate-400" />
                                </button>
                              </>
                            )}
                          </div>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="Sale Price"
                            value={salePrice}
                            onChange={(e) => setSalePrice(e.target.value)}
                            className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-sm font-mono focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-700">Discount on Sale Price</span>
                            <select
                              value={saleDiscountType}
                              onChange={(e) => setSaleDiscountType(e.target.value as "PERCENT" | "FIXED")}
                              className="hidden md:block px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 focus:outline-none"
                            >
                              <option value="PERCENT">Percentage (%)</option>
                              <option value="FIXED">Amount (₹)</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => setPricingOptionSheet("SALE_DISC")}
                              className="md:hidden px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 flex items-center gap-1"
                            >
                              <span>{saleDiscountType === "FIXED" ? "Amount (₹)" : "Percentage (%)"}</span>
                              <ChevronDown size={12} className="text-slate-400" />
                            </button>
                          </div>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="Disc. On Sale Price"
                            value={saleDiscount}
                            onChange={(e) => setSaleDiscount(e.target.value)}
                            className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-sm font-mono focus:outline-none"
                          />
                        </div>
                      </div>

                      {!showWholesale ? (
                        <button
                          type="button"
                          onClick={() => setShowWholesale(true)}
                          className="text-xs font-black text-blue-600 hover:text-blue-700 flex items-center gap-1"
                        >
                          <Plus size={14} /> Add Wholesale Price
                        </button>
                      ) : (
                        <div className="pt-3 border-t border-slate-200 space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-black text-slate-800">Wholesale Price</h4>
                            <button
                              type="button"
                              onClick={() => {
                                setShowWholesale(false);
                                setWholesalePrice("");
                                setMinWholesaleQty("");
                              }}
                              className="text-xs font-bold text-slate-500 hover:text-rose-600 flex items-center gap-1"
                            >
                              <X size={13} /> Remove
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-slate-500">
                                  {gstEnabled ? "Tax Type" : "Wholesale Price"}
                                </span>
                                {gstEnabled && (
                                  <>
                                    <select
                                      value={wholesaleTaxType}
                                      onChange={(e) => setWholesaleTaxType(e.target.value as "WITHOUT_TAX" | "WITH_TAX")}
                                      className="hidden md:block px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 focus:outline-none"
                                    >
                                      <option value="WITHOUT_TAX">Without Tax</option>
                                      <option value="WITH_TAX">With Tax</option>
                                    </select>
                                    <button
                                      type="button"
                                      onClick={() => setPricingOptionSheet("WHOLESALE_TAX")}
                                      className="md:hidden px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 flex items-center gap-1"
                                    >
                                      <span>{wholesaleTaxType === "WITH_TAX" ? "With Tax" : "Without Tax"}</span>
                                      <ChevronDown size={12} className="text-slate-400" />
                                    </button>
                                  </>
                                )}
                              </div>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="Wholesale Price"
                                value={wholesalePrice}
                                onChange={(e) => setWholesalePrice(e.target.value)}
                                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-sm font-mono focus:outline-none"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-semibold text-slate-500 block">Min Wholesale Qty ({unit})</span>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                placeholder={`Minimum Wholesale Qty (${unit})`}
                                value={minWholesaleQty}
                                onChange={(e) => setMinWholesaleQty(e.target.value)}
                                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-sm font-mono focus:outline-none"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Purchase Price & Taxes Grid */}
                    <div className={`grid grid-cols-1 ${gstEnabled ? "sm:grid-cols-2" : ""} gap-3`}>
                      <div className="p-3.5 md:p-4 rounded-2xl bg-white border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-xs font-bold text-slate-700">Purchase Price</h4>
                          {gstEnabled && (
                            <>
                              <select
                                value={purchaseTaxType}
                                onChange={(e) => setPurchaseTaxType(e.target.value as "WITHOUT_TAX" | "WITH_TAX")}
                                className="hidden md:block px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 focus:outline-none"
                              >
                                <option value="WITHOUT_TAX">Without Tax</option>
                                <option value="WITH_TAX">With Tax</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => setPricingOptionSheet("PURCHASE_TAX")}
                                className="md:hidden px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 flex items-center gap-1"
                              >
                                <span>{purchaseTaxType === "WITH_TAX" ? "With Tax" : "Without Tax"}</span>
                                <ChevronDown size={12} className="text-slate-400" />
                              </button>
                            </>
                          )}
                        </div>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="Purchase Price"
                          value={purchasePrice}
                          onChange={(e) => setPurchasePrice(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-sm font-mono focus:outline-none"
                        />
                      </div>

                      {gstEnabled && (
                        <div className="p-3.5 md:p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
                          <h4 className="text-xs font-bold text-slate-700">Taxes</h4>
                          <div>
                            <label className="text-[10px] font-bold uppercase text-blue-600 block mb-1">Tax Rate</label>
                            <select
                              value={taxRateLabel}
                              onChange={(e) => {
                                const val = e.target.value;
                                setTaxRateLabel(val);
                                const match = val.match(/(\d+(?:\.\d+)?)%/);
                                if (match) {
                                  setGstPercent(match[1]);
                                } else if (val === "None" || val === "Exempt") {
                                  setGstPercent("0");
                                }
                              }}
                              className="hidden md:block w-full px-3 py-2 rounded-xl border border-blue-400 bg-white text-sm font-bold text-slate-800 focus:outline-none"
                            >
                              {TAX_RATE_OPTIONS.map((rate) => (
                                <option key={rate} value={rate}>{rate}</option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                setTaxSearch("");
                                setTaxSheetOpen(true);
                              }}
                              className="md:hidden w-full px-3 py-2.5 rounded-xl border border-blue-400 bg-white text-sm font-bold text-slate-800 flex items-center justify-between"
                            >
                              <span>{taxRateLabel}</span>
                              <ChevronDown size={15} className="text-slate-400" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeFormTab === "STOCK" && inventoryEnabled && (
                  <div className="space-y-3 p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-400">E. Inventory &amp; Opening Stock</h3>
                      {!editingId && (Number(openingQty) || 0) > 0 && (Number(openingPrice) || 0) > 0 && (
                        <span className="text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                          Opening Stock Value: ₹{((Number(openingQty) || 0) * (Number(openingPrice) || 0)).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      )}
                    </div>

                  {!editingId ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">
                          Opening Quantity ({unit})
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="e.g., 10"
                          value={openingQty}
                          onChange={(e) => setOpeningQty(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">
                          At Price (Cost ₹ / {unit})
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="e.g., 5000"
                          value={openingPrice}
                          onChange={(e) => setOpeningPrice(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">As Of Date</label>
                        <input
                          type="date"
                          value={openingDate}
                          onChange={(e) => setOpeningDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Min Stock To Maintain</label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          placeholder="e.g., 2"
                          value={lowStockThreshold}
                          onChange={(e) => setLowStockThreshold(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Location</label>
                        <input
                          type="text"
                          list="jewellery-locations"
                          placeholder="e.g., Main Counter, Gold Locker, Showroom"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                        />
                        <datalist id="jewellery-locations">
                          <option value="Main Counter" />
                          <option value="Gold Locker" />
                          <option value="Silver Section" />
                          <option value="Showroom" />
                          <option value="Warehouse" />
                        </datalist>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">Current Available Stock</span>
                        <span className="text-sm font-black text-slate-800">{stockQty} {unit}</span>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Min Stock To Maintain</label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={lowStockThreshold}
                          onChange={(e) => setLowStockThreshold(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Location</label>
                        <input
                          type="text"
                          list="jewellery-locations"
                          placeholder="e.g., Main Counter"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                        />
                        <datalist id="jewellery-locations">
                          <option value="Main Counter" />
                          <option value="Gold Locker" />
                          <option value="Silver Section" />
                          <option value="Showroom" />
                          <option value="Warehouse" />
                        </datalist>
                      </div>
                    </div>
                  )}
                </div>
                )}
              </div>
      </MobileBottomSheet>

      {/* Mobile Category Selection Bottom Sheet */}
      <MobileBottomSheet
        open={catSheetOpen}
        onClose={() => setCatSheetOpen(false)}
        zIndexClass="z-[10000]"
        maxWidthClass="md:max-w-[480px]"
        title="Select Category"
        subtitle="Choose a category for this jewellery item."
        footer={
          <>
            <button
              type="button"
              onClick={() => setCatSheetOpen(false)}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-bold hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setCategory(draftCategory);
                setCatSheetOpen(false);
                setCatSearch("");
              }}
              className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black"
            >
              Confirm Category
            </button>
          </>
        }
      >
        <div className="space-y-3">
          {/* Search Input */}
          <div className="relative flex items-center">
            <Search size={15} className="absolute left-3 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search categories..."
              value={catSearch}
              onChange={(e) => setCatSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:border-blue-500"
            />
            {catSearch && (
              <button
                type="button"
                onClick={() => setCatSearch("")}
                className="absolute right-2.5 text-slate-400 hover:text-slate-600"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* + Add New Category */}
          {!addingInlineCat ? (
            <button
              type="button"
              onClick={() => {
                setAddingInlineCat(true);
                setInlineCatName(catSearch.trim());
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-dashed border-blue-300 bg-blue-50/50 text-left text-xs font-black text-blue-600 hover:bg-blue-50 flex items-center gap-2"
            >
              <Plus size={15} /> Add New Category
            </button>
          ) : (
            <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2.5">
              <input
                type="text"
                placeholder="Category Name"
                value={inlineCatName}
                onChange={(e) => setInlineCatName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddInlineCategory();
                  }
                }}
                className="w-full px-3 py-2 rounded-xl border border-blue-300 bg-white text-sm font-semibold focus:outline-none"
                autoFocus
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAddingInlineCat(false);
                    setInlineCatName("");
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddInlineCategory}
                  disabled={savingInlineCat}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  {savingInlineCat ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          )}

          {/* Category List */}
          <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
            {filteredCategories.map((c) => {
              const selected = draftCategory === c.name;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setDraftCategory(c.name)}
                  className={`w-full px-3.5 py-3 text-left text-sm font-semibold flex items-center justify-between transition-colors ${
                    selected ? "bg-blue-50/80 text-blue-900" : "bg-white hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <span className="truncate">{c.name}</span>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      selected ? "bg-blue-600 border-blue-600 text-white" : "border-slate-300 bg-white"
                    }`}
                  >
                    {selected && <Check size={12} />}
                  </span>
                </button>
              );
            })}
            {filteredCategories.length === 0 && (
              <div className="py-6 text-center text-xs text-slate-400 font-medium bg-white">
                No matching category found.
              </div>
            )}
          </div>
        </div>
      </MobileBottomSheet>

      {/* Compact Mobile Pricing Option Sheet */}
      <MobileBottomSheet
        open={pricingOptionSheet !== null}
        onClose={() => setPricingOptionSheet(null)}
        zIndexClass="z-[10000]"
        maxWidthClass="md:max-w-[400px]"
        title={
          pricingOptionSheet === "SALE_DISC"
            ? "Discount Type"
            : pricingOptionSheet === "WHOLESALE_TAX"
              ? "Wholesale Tax Type"
              : pricingOptionSheet === "PURCHASE_TAX"
                ? "Purchase Tax Type"
                : "Sale Tax Type"
        }
      >
        <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
          {pricingOptionSheet === "SALE_DISC"
            ? [
                { label: "Percentage (%)", value: "PERCENT" as const },
                { label: "Amount (₹)", value: "FIXED" as const },
              ].map((opt) => {
                const selected = saleDiscountType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setSaleDiscountType(opt.value);
                      setPricingOptionSheet(null);
                    }}
                    className={`w-full px-4 py-3 text-left text-sm font-semibold flex items-center justify-between ${
                      selected ? "bg-blue-50/80 text-blue-900" : "bg-white text-slate-700"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selected && <Check size={16} className="text-blue-600" />}
                  </button>
                );
              })
            : [
                { label: "Without Tax", value: "WITHOUT_TAX" as const },
                { label: "With Tax", value: "WITH_TAX" as const },
              ].map((opt) => {
                const current =
                  pricingOptionSheet === "WHOLESALE_TAX"
                    ? wholesaleTaxType
                    : pricingOptionSheet === "PURCHASE_TAX"
                      ? purchaseTaxType
                      : saleTaxType;
                const selected = current === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      if (pricingOptionSheet === "WHOLESALE_TAX") setWholesaleTaxType(opt.value);
                      else if (pricingOptionSheet === "PURCHASE_TAX") setPurchaseTaxType(opt.value);
                      else setSaleTaxType(opt.value);
                      setPricingOptionSheet(null);
                    }}
                    className={`w-full px-4 py-3 text-left text-sm font-semibold flex items-center justify-between ${
                      selected ? "bg-blue-50/80 text-blue-900" : "bg-white text-slate-700"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selected && <Check size={16} className="text-blue-600" />}
                  </button>
                );
              })}
        </div>
      </MobileBottomSheet>

      {/* Mobile Tax Rate Selection Bottom Sheet */}
      <MobileBottomSheet
        open={taxSheetOpen}
        onClose={() => setTaxSheetOpen(false)}
        zIndexClass="z-[10000]"
        maxWidthClass="md:max-w-[480px]"
        title="Select Tax Rate"
        subtitle="Choose GST / IGST rate for this item."
      >
        <div className="space-y-3">
          <div className="relative flex items-center">
            <Search size={15} className="absolute left-3 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search tax rates..."
              value={taxSearch}
              onChange={(e) => setTaxSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:border-blue-500"
            />
            {taxSearch && (
              <button
                type="button"
                onClick={() => setTaxSearch("")}
                className="absolute right-2.5 text-slate-400 hover:text-slate-600"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
            {TAX_RATE_OPTIONS.filter((r) => r.toLowerCase().includes(taxSearch.trim().toLowerCase())).map((rate) => {
              const selected = taxRateLabel === rate;
              return (
                <button
                  key={rate}
                  type="button"
                  onClick={() => {
                    setTaxRateLabel(rate);
                    const match = rate.match(/(\d+(?:\.\d+)?)%/);
                    if (match) {
                      setGstPercent(match[1]);
                    } else if (rate === "None" || rate === "Exempt") {
                      setGstPercent("0");
                    }
                    setTaxSheetOpen(false);
                  }}
                  className={`w-full px-3.5 py-3 text-left text-sm font-semibold flex items-center justify-between transition-colors ${
                    selected ? "bg-blue-50/80 text-blue-900" : "bg-white hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <span>{rate}</span>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      selected ? "bg-blue-600 border-blue-600 text-white" : "border-slate-300 bg-white"
                    }`}
                  >
                    {selected && <Check size={12} />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </MobileBottomSheet>

      {/* Compact Mobile Pricing Option Sheet */}
      <MobileBottomSheet
        open={pricingOptionSheet !== null}
        onClose={() => setPricingOptionSheet(null)}
        zIndexClass="z-[10000]"
        maxWidthClass="md:max-w-[400px]"
        title={
          pricingOptionSheet === "SALE_DISC"
            ? "Discount Type"
            : pricingOptionSheet === "WHOLESALE_TAX"
              ? "Wholesale Tax Type"
              : pricingOptionSheet === "PURCHASE_TAX"
                ? "Purchase Tax Type"
                : "Sale Tax Type"
        }
      >
        <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
          {pricingOptionSheet === "SALE_DISC"
            ? [
                { label: "Percentage (%)", value: "PERCENT" as const },
                { label: "Amount (₹)", value: "FIXED" as const },
              ].map((opt) => {
                const selected = saleDiscountType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setSaleDiscountType(opt.value);
                      setPricingOptionSheet(null);
                    }}
                    className={`w-full px-4 py-3 text-left text-sm font-semibold flex items-center justify-between ${
                      selected ? "bg-blue-50/80 text-blue-900" : "bg-white text-slate-700"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selected && <Check size={16} className="text-blue-600" />}
                  </button>
                );
              })
            : [
                { label: "Without Tax", value: "WITHOUT_TAX" as const },
                { label: "With Tax", value: "WITH_TAX" as const },
              ].map((opt) => {
                const current =
                  pricingOptionSheet === "WHOLESALE_TAX"
                    ? wholesaleTaxType
                    : pricingOptionSheet === "PURCHASE_TAX"
                      ? purchaseTaxType
                      : saleTaxType;
                const selected = current === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      if (pricingOptionSheet === "WHOLESALE_TAX") setWholesaleTaxType(opt.value);
                      else if (pricingOptionSheet === "PURCHASE_TAX") setPurchaseTaxType(opt.value);
                      else setSaleTaxType(opt.value);
                      setPricingOptionSheet(null);
                    }}
                    className={`w-full px-4 py-3 text-left text-sm font-semibold flex items-center justify-between ${
                      selected ? "bg-blue-50/80 text-blue-900" : "bg-white text-slate-700"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selected && <Check size={16} className="text-blue-600" />}
                  </button>
                );
              })}
        </div>
      </MobileBottomSheet>

      {/* Vyapar-style Select Unit Modal */}
      <MobileBottomSheet
        open={unitModalOpen}
        onClose={() => setUnitModalOpen(false)}
        zIndexClass="z-[10000]"
        maxWidthClass="md:max-w-[560px]"
        title="Select Unit"
        footer={
          <>
            <button
              type="button"
              onClick={() => setUnitModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-600 text-xs font-bold hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveUnitModal}
              className="px-6 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-black tracking-wide"
            >
              SAVE
            </button>
          </>
        }
      >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-black uppercase text-sky-600 block mb-1.5">
                    BASE UNIT *
                  </label>
                  <select
                    value={draftBaseUnit}
                    onChange={(e) => setDraftBaseUnit(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border-2 border-amber-400 bg-white text-sm font-semibold text-slate-800 focus:outline-none"
                  >
                    <option value="None">None</option>
                    {filteredBaseUnits.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-black uppercase text-sky-600 block mb-1.5">
                    SECONDARY UNIT (OPTIONAL)
                  </label>
                  <select
                    value={draftSecondaryUnit || "None"}
                    onChange={(e) => {
                      const val = e.target.value === "None" ? "" : e.target.value;
                      setDraftSecondaryUnit(val);
                      if (val && (!draftConversionFactor || Number(draftConversionFactor) <= 0)) {
                        setDraftConversionFactor("1");
                      }
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 focus:outline-none"
                  >
                    <option value="None">None</option>
                    {filteredSecondaryUnits.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
              </div>

              {draftSecondaryUnit && draftSecondaryUnit !== "None" && (
                <div className="p-3.5 rounded-xl bg-sky-50/60 border border-sky-200 space-y-2">
                  <label className="text-[11px] font-black uppercase text-sky-700 block">
                    Conversion Rate
                  </label>
                  <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-700">
                    <span>1 {draftBaseUnit} =</span>
                    <input
                      type="number"
                      min="0.0001"
                      step="any"
                      value={draftConversionFactor}
                      onChange={(e) => setDraftConversionFactor(e.target.value)}
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-sky-300 bg-white text-sm font-mono text-slate-900"
                    />
                    <span>{draftSecondaryUnit}</span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Preview: 1 {draftBaseUnit} = {Number(draftConversionFactor) > 0 ? draftConversionFactor : "?"} {draftSecondaryUnit}
                  </p>
                </div>
              )}

              {/* Custom Unit Creation */}
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <span className="text-[10px] font-black uppercase text-slate-400 block">
                  Add Custom Unit
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Unit Name (e.g. TOLA)"
                    value={newUnitName}
                    onChange={(e) => setNewUnitName(e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold"
                  />
                  <input
                    type="text"
                    placeholder="Short (e.g. Tola)"
                    value={newUnitAbbr}
                    onChange={(e) => setNewUnitAbbr(e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddCustomUnit(newUnitName, newUnitAbbr)}
                    disabled={!newUnitName.trim()}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold disabled:opacity-40 flex items-center justify-center gap-1"
                  >
                    <Plus size={13} /> Add Unit
                  </button>
                </div>
              </div>
      </MobileBottomSheet>

      {/* Mobile Category Selection Bottom Sheet */}
      <MobileBottomSheet
        open={catSheetOpen}
        onClose={() => setCatSheetOpen(false)}
        zIndexClass="z-[10000]"
        maxWidthClass="md:max-w-[480px]"
        title="Select Category"
        subtitle="Choose a category for this jewellery item."
        footer={
          <>
            <button
              type="button"
              onClick={() => setCatSheetOpen(false)}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-bold hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setCategory(draftCategory);
                setCatSheetOpen(false);
                setCatSearch("");
              }}
              className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black"
            >
              Confirm Category
            </button>
          </>
        }
      >
        <div className="space-y-3">
          {/* Search Input */}
          <div className="relative flex items-center">
            <Search size={15} className="absolute left-3 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search categories..."
              value={catSearch}
              onChange={(e) => setCatSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:border-blue-500"
            />
            {catSearch && (
              <button
                type="button"
                onClick={() => setCatSearch("")}
                className="absolute right-2.5 text-slate-400 hover:text-slate-600"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* + Add New Category */}
          {!addingInlineCat ? (
            <button
              type="button"
              onClick={() => {
                setAddingInlineCat(true);
                setInlineCatName(catSearch.trim());
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-dashed border-blue-300 bg-blue-50/50 text-left text-xs font-black text-blue-600 hover:bg-blue-50 flex items-center gap-2"
            >
              <Plus size={15} /> Add New Category
            </button>
          ) : (
            <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2.5">
              <input
                type="text"
                placeholder="Category Name"
                value={inlineCatName}
                onChange={(e) => setInlineCatName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddInlineCategory();
                  }
                }}
                className="w-full px-3 py-2 rounded-xl border border-blue-300 bg-white text-sm font-semibold focus:outline-none"
                autoFocus
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAddingInlineCat(false);
                    setInlineCatName("");
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddInlineCategory}
                  disabled={savingInlineCat}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  {savingInlineCat ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          )}

          {/* Category List */}
          <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
            {filteredCategories.map((c) => {
              const selected = draftCategory === c.name;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setDraftCategory(c.name)}
                  className={`w-full px-3.5 py-3 text-left text-sm font-semibold flex items-center justify-between transition-colors ${
                    selected ? "bg-blue-50/80 text-blue-900" : "bg-white hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <span className="truncate">{c.name}</span>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      selected ? "bg-blue-600 border-blue-600 text-white" : "border-slate-300 bg-white"
                    }`}
                  >
                    {selected && <Check size={12} />}
                  </span>
                </button>
              );
            })}
            {filteredCategories.length === 0 && (
              <div className="py-6 text-center text-xs text-slate-400 font-medium bg-white">
                No matching category found.
              </div>
            )}
          </div>
        </div>
      </MobileBottomSheet>

      {/* Compact Mobile Pricing Option Sheet */}
      <MobileBottomSheet
        open={pricingOptionSheet !== null}
        onClose={() => setPricingOptionSheet(null)}
        zIndexClass="z-[10000]"
        maxWidthClass="md:max-w-[400px]"
        title={
          pricingOptionSheet === "SALE_DISC"
            ? "Discount Type"
            : pricingOptionSheet === "WHOLESALE_TAX"
              ? "Wholesale Tax Type"
              : pricingOptionSheet === "PURCHASE_TAX"
                ? "Purchase Tax Type"
                : "Sale Tax Type"
        }
      >
        <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
          {pricingOptionSheet === "SALE_DISC"
            ? [
                { label: "Percentage (%)", value: "PERCENT" as const },
                { label: "Amount (₹)", value: "FIXED" as const },
              ].map((opt) => {
                const selected = saleDiscountType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setSaleDiscountType(opt.value);
                      setPricingOptionSheet(null);
                    }}
                    className={`w-full px-4 py-3 text-left text-sm font-semibold flex items-center justify-between ${
                      selected ? "bg-blue-50/80 text-blue-900" : "bg-white text-slate-700"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selected && <Check size={16} className="text-blue-600" />}
                  </button>
                );
              })
            : [
                { label: "Without Tax", value: "WITHOUT_TAX" as const },
                { label: "With Tax", value: "WITH_TAX" as const },
              ].map((opt) => {
                const current =
                  pricingOptionSheet === "WHOLESALE_TAX"
                    ? wholesaleTaxType
                    : pricingOptionSheet === "PURCHASE_TAX"
                      ? purchaseTaxType
                      : saleTaxType;
                const selected = current === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      if (pricingOptionSheet === "WHOLESALE_TAX") setWholesaleTaxType(opt.value);
                      else if (pricingOptionSheet === "PURCHASE_TAX") setPurchaseTaxType(opt.value);
                      else setSaleTaxType(opt.value);
                      setPricingOptionSheet(null);
                    }}
                    className={`w-full px-4 py-3 text-left text-sm font-semibold flex items-center justify-between ${
                      selected ? "bg-blue-50/80 text-blue-900" : "bg-white text-slate-700"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selected && <Check size={16} className="text-blue-600" />}
                  </button>
                );
              })}
        </div>
      </MobileBottomSheet>

      {/* Mobile Tax Rate Selection Bottom Sheet */}
      <MobileBottomSheet
        open={taxSheetOpen}
        onClose={() => setTaxSheetOpen(false)}
        zIndexClass="z-[10000]"
        maxWidthClass="md:max-w-[480px]"
        title="Select Tax Rate"
        subtitle="Choose GST / IGST rate for this item."
      >
        <div className="space-y-3">
          <div className="relative flex items-center">
            <Search size={15} className="absolute left-3 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search tax rates..."
              value={taxSearch}
              onChange={(e) => setTaxSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:border-blue-500"
            />
            {taxSearch && (
              <button
                type="button"
                onClick={() => setTaxSearch("")}
                className="absolute right-2.5 text-slate-400 hover:text-slate-600"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
            {TAX_RATE_OPTIONS.filter((r) => r.toLowerCase().includes(taxSearch.trim().toLowerCase())).map((rate) => {
              const selected = taxRateLabel === rate;
              return (
                <button
                  key={rate}
                  type="button"
                  onClick={() => {
                    setTaxRateLabel(rate);
                    const match = rate.match(/(\d+(?:\.\d+)?)%/);
                    if (match) {
                      setGstPercent(match[1]);
                    } else if (rate === "None" || rate === "Exempt") {
                      setGstPercent("0");
                    }
                    setTaxSheetOpen(false);
                  }}
                  className={`w-full px-3.5 py-3 text-left text-sm font-semibold flex items-center justify-between transition-colors ${
                    selected ? "bg-blue-50/80 text-blue-900" : "bg-white hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <span>{rate}</span>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      selected ? "bg-blue-600 border-blue-600 text-white" : "border-slate-300 bg-white"
                    }`}
                  >
                    {selected && <Check size={12} />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </MobileBottomSheet>

      {/* Compact Mobile Pricing Option Sheet */}
      <MobileBottomSheet
        open={pricingOptionSheet !== null}
        onClose={() => setPricingOptionSheet(null)}
        zIndexClass="z-[10000]"
        maxWidthClass="md:max-w-[400px]"
        title={
          pricingOptionSheet === "SALE_DISC"
            ? "Discount Type"
            : pricingOptionSheet === "WHOLESALE_TAX"
              ? "Wholesale Tax Type"
              : pricingOptionSheet === "PURCHASE_TAX"
                ? "Purchase Tax Type"
                : "Sale Tax Type"
        }
      >
        <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
          {pricingOptionSheet === "SALE_DISC"
            ? [
                { label: "Percentage (%)", value: "PERCENT" as const },
                { label: "Amount (₹)", value: "FIXED" as const },
              ].map((opt) => {
                const selected = saleDiscountType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setSaleDiscountType(opt.value);
                      setPricingOptionSheet(null);
                    }}
                    className={`w-full px-4 py-3 text-left text-sm font-semibold flex items-center justify-between ${
                      selected ? "bg-blue-50/80 text-blue-900" : "bg-white text-slate-700"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selected && <Check size={16} className="text-blue-600" />}
                  </button>
                );
              })
            : [
                { label: "Without Tax", value: "WITHOUT_TAX" as const },
                { label: "With Tax", value: "WITH_TAX" as const },
              ].map((opt) => {
                const current =
                  pricingOptionSheet === "WHOLESALE_TAX"
                    ? wholesaleTaxType
                    : pricingOptionSheet === "PURCHASE_TAX"
                      ? purchaseTaxType
                      : saleTaxType;
                const selected = current === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      if (pricingOptionSheet === "WHOLESALE_TAX") setWholesaleTaxType(opt.value);
                      else if (pricingOptionSheet === "PURCHASE_TAX") setPurchaseTaxType(opt.value);
                      else setSaleTaxType(opt.value);
                      setPricingOptionSheet(null);
                    }}
                    className={`w-full px-4 py-3 text-left text-sm font-semibold flex items-center justify-between ${
                      selected ? "bg-blue-50/80 text-blue-900" : "bg-white text-slate-700"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selected && <Check size={16} className="text-blue-600" />}
                  </button>
                );
              })}
        </div>
      </MobileBottomSheet>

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
