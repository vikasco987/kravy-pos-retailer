"use client";

import React, { useEffect, useState } from "react";
import { Bluetooth, Printer, Tag, Power, ZoomIn, ZoomOut, Undo2, Redo2, Eye, EyeOff, RotateCcw, Plus, Copy, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  ensurePrinterConnected,
  disconnectPrinter,
  isPrinterConnected,
  getConnectedPrinterName,
} from "@/lib/web-bluetooth";
import {
  DEFAULT_LABEL_CONFIG,
  DEFAULT_LABEL_ELEMENTS,
  LabelElement,
  LabelPrintConfig,
  LabelPosition,
  computeLabelOriginMm,
  computeRollLayout,
  loadLabelConfig,
  saveLabelConfig,
  printBluetoothLabels,
} from "@/lib/bluetooth-label-print";

const PRESET_SIZES = [
  { label: "50 × 25 mm (Jewellery)", w: 50, h: 25 },
  { label: "40 × 30 mm", w: 40, h: 30 },
  { label: "58 × 40 mm", w: 58, h: 40 },
  { label: "38 × 25 mm", w: 38, h: 25 },
];

export default function BluetoothLabelPrintPage() {
  const [connected, setConnected] = useState(false);
  const [printerName, setPrinterName] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [printing, setPrinting] = useState(false);

  const [cfg, setCfg] = useState<LabelPrintConfig>(DEFAULT_LABEL_CONFIG);
  const [elements, setElements] = useState<LabelElement[]>(DEFAULT_LABEL_ELEMENTS);
  const [selectedElId, setSelectedElId] = useState<string>("el_name");
  const [zoom, setZoom] = useState<number>(1);
  const [history, setHistory] = useState<LabelElement[][]>([]);
  const [redoStack, setRedoStack] = useState<LabelElement[][]>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number; elX: number; elY: number } | null>(null);
  const [items, setItems] = useState<any[]>([]);
  const [selectedMap, setSelectedMap] = useState<Record<string, number>>({});

  useEffect(() => {
    const loaded = loadLabelConfig();
    setCfg(loaded);
    if (loaded.elements && loaded.elements.length > 0) {
      setElements(loaded.elements);
    }
    setConnected(isPrinterConnected("bill"));
    setPrinterName(getConnectedPrinterName("bill"));
    const isRetailer = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("mode") === "retailer";
    fetch(isRetailer ? "/api/items" : "/api/jewellery/items")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => {
        const list = Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : [];
        if (isRetailer) {
          setItems(
            list.map((it: any) => ({
              ...it,
              itemName: it.name || it.itemName || "Item",
              barcode: it.barcode || it.itemCode || it.code || it.sku || it.id?.slice(-8) || "",
              sku: it.sku || it.itemCode || it.code || "",
              salePrice: it.sellingPrice ?? it.price ?? 0,
              metalType: "",
              defaultTunch: null,
            }))
          );
        } else {
          setItems(list);
        }
      })
      .catch(() => {});
  }, []);

  const updateCfg = (patch: Partial<LabelPrintConfig>) => {
    const next = { ...cfg, ...patch, elements };
    setCfg(next);
    saveLabelConfig(next);
  };

  const commitElements = (nextEls: LabelElement[]) => {
    setHistory((h) => [...h.slice(-15), elements]);
    setRedoStack([]);
    setElements(nextEls);
    const nextCfg = { ...cfg, elements: nextEls };
    setCfg(nextCfg);
    saveLabelConfig(nextCfg);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setRedoStack((r) => [...r, elements]);
    setHistory((h) => h.slice(0, -1));
    setElements(prev);
    const nextCfg = { ...cfg, elements: prev };
    setCfg(nextCfg);
    saveLabelConfig(nextCfg);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setHistory((h) => [...h, elements]);
    setRedoStack((r) => r.slice(0, -1));
    setElements(next);
    const nextCfg = { ...cfg, elements: next };
    setCfg(nextCfg);
    saveLabelConfig(nextCfg);
  };

  const selectedEl = elements.find((e) => e.id === selectedElId) || null;

  const handleConnect = async () => {
    setConnecting(true);
    try {
      await ensurePrinterConnected(true, "bill");
      setConnected(isPrinterConnected("bill"));
      setPrinterName(getConnectedPrinterName("bill"));
      toast.success("PeriPeri Bluetooth printer connected");
    } catch (err: any) {
      toast.error(err?.message || "Failed to connect Bluetooth printer");
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    await disconnectPrinter();
    setConnected(false);
    setPrinterName(null);
    toast.success("Printer disconnected");
  };

  const selectedItems = items.filter((it) => (selectedMap[it.id] || 0) > 0);

  const handlePrintBatch = async () => {
    console.log("[LabelPrint] 1. Print button clicked", { selectedCount: selectedItems.length });
    if (selectedItems.length === 0) {
      toast.error("Select at least one product to print labels");
      return;
    }
    setPrinting(true);
    try {
      console.log("[LabelPrint] 2. Checking printer connection...");
      if (!isPrinterConnected("bill")) {
        const connected = await ensurePrinterConnected(true, "bill");
        if (!connected) {
          throw new Error("Printer is not connected. Please select your PeriPeri printer in the Bluetooth popup.");
        }
        setConnected(true);
        setPrinterName(getConnectedPrinterName("bill"));
      }
      console.log("[LabelPrint] 3. Submitting label print job...", {
        items: selectedItems.map((i) => ({ name: i.itemName, barcode: i.barcode, sku: i.sku, copies: selectedMap[i.id] || 1 })),
        cfg: { widthMm: cfg.widthMm, heightMm: cfg.heightMm, columns: cfg.columns, commandMode: cfg.commandMode },
      });
      await Promise.race([
        printBluetoothLabels(
          selectedItems.map((it) => ({
            itemName: it.itemName,
            sku: it.sku,
            barcode: it.barcode,
            price: it.salePrice,
            metalType: it.metalType,
            defaultTunch: it.defaultTunch,
            copies: selectedMap[it.id] || 1,
          })),
          cfg
        ),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Print timed out. Please reconnect the PeriPeri printer and try again.")), 15000)
        ),
      ]);
      console.log("[LabelPrint] 4. Print job submitted successfully");
      toast.success(`Printed labels for ${selectedItems.length} product(s)`);
    } catch (err: any) {
      console.error("[LabelPrint] Print error:", err);
      toast.error(err?.message || "Bluetooth label print failed");
    } finally {
      console.log("[LabelPrint] 5. Resetting printing state");
      setPrinting(false);
    }
  };

  const previewItem = selectedItems[0] || items[0] || {
    itemName: "22K Gold Ring",
    sku: "JWL-001",
    barcode: "JWL10001",
    salePrice: 48500,
    metalType: "GOLD",
    defaultTunch: 91.6,
  };

  return (
    <div className="w-full max-w-6xl mx-auto p-4 md:p-6 pb-24 space-y-5">
      {/* Header & Bluetooth Status */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
            <Tag size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900">Bluetooth Label Printing (PeriPeri)</h1>
            <p className="text-xs text-slate-500">
              Tip: On PeriPeri printer, press <strong>FEED 3 times in 1 second</strong> to switch to Label Mode.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={`px-3 py-1 rounded-full text-xs font-black flex items-center gap-1.5 ${
              connected ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
            }`}
          >
            <Bluetooth size={13} />
            {connected ? `Connected: ${printerName || "PeriPeri"}` : "Disconnected"}
          </span>
          {!connected ? (
            <button
              type="button"
              disabled={connecting}
              onClick={handleConnect}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Bluetooth size={14} /> {connecting ? "Connecting..." : "Connect PeriPeri"}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDisconnect}
              className="px-3.5 py-2 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold flex items-center gap-1.5"
            >
              <Power size={13} /> Disconnect
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr_260px] gap-4">
        {/* Left: Size & Fields Config */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-700">1. Label Size &amp; Mode</h2>

          <div className="grid grid-cols-2 gap-2">
            {PRESET_SIZES.map((s) => {
              const active = cfg.widthMm === s.w && cfg.heightMm === s.h;
              return (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => updateCfg({ widthMm: s.w, heightMm: s.h })}
                  className={`p-2 rounded-xl border text-xs font-bold text-left ${
                    active ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-700"
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>

          {(cfg.widthMm > cfg.rollWidthMm || cfg.heightMm > cfg.rollHeightMm) && (
            <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
              Label size ({cfg.widthMm}×{cfg.heightMm}mm) exceeds Roll size ({cfg.rollWidthMm}×{cfg.rollHeightMm}mm).
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">Width (mm)</label>
              <input
                type="number"
                value={cfg.widthMm}
                onChange={(e) => updateCfg({ widthMm: Number(e.target.value) || 50 })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">Height (mm)</label>
              <input
                type="number"
                value={cfg.heightMm}
                onChange={(e) => updateCfg({ heightMm: Number(e.target.value) || 25 })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">Command</label>
              <select
                value={cfg.commandMode}
                onChange={(e) => updateCfg({ commandMode: e.target.value as any })}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
              >
                <option value="TSPL">TSPL (Label)</option>
                <option value="ESCPOS">ESC/POS</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">Roll Width (mm)</label>
              <input
                type="number"
                value={cfg.rollWidthMm}
                onChange={(e) => updateCfg({ rollWidthMm: Math.max(10, Number(e.target.value) || 50) })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">Roll Height (mm)</label>
              <input
                type="number"
                value={cfg.rollHeightMm}
                onChange={(e) => updateCfg({ rollHeightMm: Math.max(10, Number(e.target.value) || 50) })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
          </div>

          {(cfg.widthMm > cfg.rollWidthMm || cfg.heightMm > cfg.rollHeightMm) && (
            <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
              Label size ({cfg.widthMm}×{cfg.heightMm}mm) exceeds Roll size ({cfg.rollWidthMm}×{cfg.rollHeightMm}mm).
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">Position</label>
              <select
                value={cfg.position}
                onChange={(e) => updateCfg({ position: e.target.value as LabelPosition })}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
              >
                <option value="TOP_LEFT">Top Left</option>
                <option value="TOP_CENTER">Top Center</option>
                <option value="TOP_RIGHT">Top Right</option>
                <option value="CENTER">Center</option>
                <option value="BOTTOM_LEFT">Bottom Left</option>
                <option value="BOTTOM_CENTER">Bottom Center</option>
                <option value="BOTTOM_RIGHT">Bottom Right</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">Barcode Size</label>
              <select
                value={cfg.barcodeScale || 0}
                onChange={(e) => updateCfg({ barcodeScale: Number(e.target.value) || 0 })}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
              >
                <option value={0}>Auto</option>
                <option value={1}>1 (Extra Small)</option>
                <option value={2}>2 (Small)</option>
                <option value={3}>3 (Medium)</option>
                <option value={4}>4 (Large)</option>
                <option value={5}>5 (Extra Large)</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">X Offset (mm)</label>
              <input
                type="number"
                value={cfg.offsetXMm}
                onChange={(e) => updateCfg({ offsetXMm: Number(e.target.value) || 0 })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">Y Offset (mm)</label>
              <input
                type="number"
                value={cfg.offsetYMm}
                onChange={(e) => updateCfg({ offsetYMm: Number(e.target.value) || 0 })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
          </div>

          <h2 className="text-xs font-black uppercase tracking-wider text-slate-700 pt-2 border-t border-slate-100">
            2. Fields to Print
          </h2>
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-slate-700">
            {[
              { key: "showName", label: "Product Name" },
              { key: "showPurity", label: "Metal & Tunch" },
              { key: "showSku", label: "SKU / Code" },
              { key: "showBarcode", label: "Barcode" },
              { key: "showQr", label: "QR Code" },
              { key: "showPrice", label: "Price (₹)" },
            ].map((f) => (
              <label key={f.key} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={(cfg as any)[f.key]}
                  onChange={(e) => updateCfg({ [f.key]: e.target.checked } as any)}
                />
                <span>{f.label}</span>
              </label>
            ))}
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 block mb-1">Custom Text (Optional)</label>
            <input
              type="text"
              placeholder="e.g., Hallmarked 916"
              value={cfg.customText}
              onChange={(e) => updateCfg({ customText: e.target.value })}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
          </div>
        </div>

        {/* Middle: Interactive Drag & Drop Label Designer */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-700 shrink-0">3. Drag &amp; Drop Designer</h2>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const nextY = Math.min(cfg.heightMm - 8, (elements.filter((e) => e.visible).length * 7) % Math.max(12, cfg.heightMm));
                  const newEl: LabelElement = {
                    id: `el_bc_${Date.now()}`,
                    type: "BARCODE",
                    label: `Barcode ${elements.filter((e) => e.type === "BARCODE").length + 1}`,
                    xMm: 2,
                    yMm: nextY,
                    wMm: Math.max(20, cfg.widthMm - 4),
                    hMm: 8,
                    fontSize: 2,
                    bold: false,
                    align: "left",
                    visible: true,
                  };
                  commitElements([...elements, newEl]);
                  setSelectedElId(newEl.id);
                }}
                className="px-2 py-1 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 text-[11px] font-bold flex items-center gap-1"
              >
                <Plus size={12} /> Barcode
              </button>
              <button
                type="button"
                onClick={() => {
                  const newEl: LabelElement = {
                    id: `el_qr_${Date.now()}`,
                    type: "QR",
                    label: `QR ${elements.filter((e) => e.type === "QR").length + 1}`,
                    xMm: Math.max(2, cfg.widthMm - 16),
                    yMm: 2,
                    wMm: 14,
                    hMm: 14,
                    fontSize: 2,
                    bold: false,
                    align: "center",
                    visible: true,
                  };
                  commitElements([...elements, newEl]);
                  setSelectedElId(newEl.id);
                }}
                className="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 text-[11px] font-bold flex items-center gap-1"
              >
                <Plus size={12} /> QR
              </button>
              <button
                type="button"
                onClick={() => {
                  commitElements(DEFAULT_LABEL_ELEMENTS);
                  setZoom(1);
                  toast.success("Reset to original layout");
                }}
                className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-600 hover:bg-slate-50 flex items-center gap-1"
                title="Reset to Original"
              >
                <RotateCcw size={12} /> Reset
              </button>
              <button type="button" onClick={handleUndo} disabled={history.length === 0} className="p-1.5 rounded-lg border border-slate-200 text-slate-600 disabled:opacity-30" title="Undo">
                <Undo2 size={13} />
              </button>
              <button type="button" onClick={handleRedo} disabled={redoStack.length === 0} className="p-1.5 rounded-lg border border-slate-200 text-slate-600 disabled:opacity-30" title="Redo">
                <Redo2 size={13} />
              </button>
              <button type="button" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))} className="p-1.5 rounded-lg border border-slate-200 text-slate-600" title="Zoom Out">
                <ZoomOut size={13} />
              </button>
              <button type="button" onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))} className="p-1.5 rounded-lg border border-slate-200 text-slate-600" title="Zoom In">
                <ZoomIn size={13} />
              </button>
            </div>
          </div>

          <div
            style={{
              backgroundImage: "radial-gradient(#cbd5e1 1px, transparent 1px)",
              backgroundSize: "14px 14px",
            }}
            className="flex flex-col items-center justify-center bg-slate-50 border border-slate-200/80 rounded-xl py-10 px-4 gap-3 overflow-auto select-none"
          >
            <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500 bg-white/90 px-2.5 py-1 rounded-full border border-slate-200 shadow-xs">
              <span>Roll {cfg.rollWidthMm}×{cfg.rollHeightMm}mm</span>
              <span>•</span>
              <span className="text-blue-600 font-bold">
                Label {cfg.widthMm}×{cfg.heightMm}mm ({computeRollLayout(cfg).columns} col{computeRollLayout(cfg).columns > 1 ? "s" : ""})
              </span>
            </div>
            {(() => {
              const layout = computeRollLayout(cfg);
              const pxPerMm = Math.min(6.5, 440 / Math.max(10, layout.totalUsedWidthMm || cfg.widthMm)) * zoom;
              const lw = cfg.widthMm * pxPerMm;
              const lh = cfg.heightMm * pxPerMm;
              return (
                <div className="flex items-start" style={{ gap: `${layout.hGap * pxPerMm}px` }}>
                <div
                  style={{ width: `${lw}px`, height: `${lh}px` }}
                  className="relative bg-white border-2 border-dashed border-blue-400 rounded-md shadow-sm overflow-hidden shrink-0"
                >
                  {elements.filter((el) => el.visible).map((el) => {
                    const isSel = el.id === selectedElId;
                    const textVal =
                      el.type === "NAME"
                        ? previewItem.itemName
                        : el.type === "PURITY"
                          ? `${previewItem.metalType || "GOLD"} ${previewItem.defaultTunch ?? 91.6}%`
                          : el.type === "PRICE"
                            ? `₹${Number(previewItem.salePrice || 0).toLocaleString("en-IN")}`
                            : el.type === "CUSTOM"
                              ? cfg.customText || "Custom Text"
                              : "";
                    return (
                      <div
                        key={el.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedElId(el.id);
                        }}
                        style={{
                          left: el.type === "QR" ? `${el.xMm * pxPerMm}px` : "6px",
                          right: el.type === "QR" ? undefined : "6px",
                          top: `${el.yMm * pxPerMm}px`,
                          width: el.type === "QR" ? `${el.wMm * pxPerMm}px` : undefined,
                          height: `${el.hMm * pxPerMm}px`,
                          fontSize: `${Math.max(8, el.fontSize * 5.5 * zoom)}px`,
                          textAlign: el.type === "QR" ? el.align : "center",
                        }}
                        className={`absolute cursor-pointer px-1 flex items-center justify-center font-mono leading-tight ${
                          el.bold ? "font-black" : "font-semibold"
                        } ${isSel ? "ring-1 ring-blue-600 bg-blue-50/40" : "hover:ring-1 hover:ring-slate-300"}`}
                      >
                        {el.type === "BARCODE" ? (
                          <div className="w-full h-full flex flex-col justify-center bg-white">
                            <div
                              className="flex-1 w-full"
                              style={{
                                backgroundImage:
                                  "repeating-linear-gradient(90deg, #0f172a 0px, #0f172a 2px, transparent 2px, transparent 4px, #0f172a 4px, #0f172a 5px, transparent 5px, transparent 8px, #0f172a 8px, #0f172a 11px, transparent 11px, transparent 13px)",
                              }}
                            />
                            <div className="text-[8px] leading-none pt-0.5 text-center font-mono tracking-wider text-slate-900 truncate">
                              {previewItem.barcode || previewItem.sku || "JWL001"}
                            </div>
                          </div>
                        ) : el.type === "QR" ? (
                          <div className="w-full h-full border border-slate-900 bg-white p-0.5 flex items-center justify-center">
                            <svg viewBox="0 0 24 24" className="w-full h-full text-slate-900" fill="currentColor">
                              <path d="M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm10-2h2v2h-2v-2zm4 0h2v2h-2v-2zm-4 4h2v2h-2v-2zm4 0h2v4h-4v-2h2v-2zm-6 2h2v2h-2v-2z" />
                            </svg>
                          </div>
                        ) : (
                          <span className="truncate w-full">{textVal}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                {Array.from({ length: Math.max(0, layout.columns - 1) }).map((_, colIdx) => (
                  <div
                    key={colIdx}
                    style={{ width: `${lw}px`, height: `${lh}px` }}
                    className="relative bg-white/80 border border-dashed border-slate-300 rounded-md shadow-xs overflow-hidden shrink-0 flex items-center justify-center text-[10px] font-bold text-slate-400"
                  >
                    Col {colIdx + 2} (Next Label)
                  </div>
                ))}
                </div>
              );
            })()}
          </div>

          {/* Selected Element Properties */}
          {selectedEl && (
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-black text-slate-700">{selectedEl.label}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    commitElements(
                      elements.map((e) => (e.id === selectedEl.id ? { ...e, fontSize: Math.max(1, e.fontSize - 1) } : e))
                    )
                  }
                  className="px-2 py-1 rounded border border-slate-200 bg-white font-bold"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() =>
                    commitElements(
                      elements.map((e) => (e.id === selectedEl.id ? { ...e, fontSize: Math.min(4, e.fontSize + 1) } : e))
                    )
                  }
                  className="px-2 py-1 rounded border border-slate-200 bg-white font-bold"
                >
                  A+
                </button>
                <button
                  type="button"
                  onClick={() =>
                    commitElements(elements.map((e) => (e.id === selectedEl.id ? { ...e, bold: !e.bold } : e)))
                  }
                  className={`px-2 py-1 rounded border font-black ${
                    selectedEl.bold ? "bg-blue-600 text-white border-blue-600" : "bg-white border-slate-200"
                  }`}
                >
                  B
                </button>
                <button
                  type="button"
                  onClick={() =>
                    commitElements(elements.map((e) => (e.id === selectedEl.id ? { ...e, visible: !e.visible } : e)))
                  }
                  className="p-1.5 rounded border border-slate-200 bg-white text-slate-600"
                  title={selectedEl.visible ? "Hide" : "Show"}
                >
                  {selectedEl.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                </button>
                <button
                  type="button"
                  title="Duplicate"
                  onClick={() => {
                    const copy: LabelElement = {
                      ...selectedEl,
                      id: `${selectedEl.id}_copy_${Date.now()}`,
                      label: `${selectedEl.label} Copy`,
                      yMm: Math.min(cfg.heightMm - 4, selectedEl.yMm + 8),
                    };
                    commitElements([...elements, copy]);
                    setSelectedElId(copy.id);
                  }}
                  className="p-1.5 rounded border border-slate-200 bg-white text-slate-600"
                >
                  <Copy size={12} />
                </button>
                <button
                  type="button"
                  title="Delete Element"
                  onClick={() => {
                    const remaining = elements.filter((e) => e.id !== selectedEl.id);
                    commitElements(remaining);
                    setSelectedElId(remaining[0]?.id || "");
                  }}
                  className="p-1.5 rounded border border-rose-200 bg-rose-50 text-rose-600"
                >
                  <Trash2 size={12} />
                </button>
              </div>
              {(selectedEl.type === "BARCODE" || selectedEl.type === "QR") && (
                <input
                  type="text"
                  placeholder="Custom barcode/QR value (leave blank for product code)"
                  value={selectedEl.customValue || ""}
                  onChange={(e) =>
                    commitElements(
                      elements.map((el) => (el.id === selectedEl.id ? { ...el, customValue: e.target.value } : el))
                    )
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono mt-1"
                />
              )}
            </div>
          )}

          <button
            type="button"
            disabled={printing || selectedItems.length === 0}
            onClick={handlePrintBatch}
            className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Printer size={15} />
            {printing ? "Printing..." : `Print ${selectedItems.length} Selected Label(s)`}
          </button>
        </div>

        {/* Right: Product Batch Selection */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-700">4. Select Products</h2>
            <span className="text-xs font-bold text-blue-600">{selectedItems.length} selected</span>
          </div>

          <div className="flex-1 max-h-[380px] overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl">
            {items.map((it) => {
              const copies = selectedMap[it.id] || 0;
              return (
                <div key={it.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={copies > 0}
                      onChange={(e) =>
                        setSelectedMap((prev) => ({ ...prev, [it.id]: e.target.checked ? 1 : 0 }))
                      }
                    />
                    <span className="font-semibold text-slate-800 truncate">{it.itemName}</span>
                  </label>
                  {copies > 0 && (
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={copies}
                      onChange={(e) =>
                        setSelectedMap((prev) => ({
                          ...prev,
                          [it.id]: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className="w-14 px-2 py-1 rounded-lg border border-slate-200 text-center font-mono text-xs"
                      title="Copies"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
